import type { Recording } from "./recording";
import { prepare } from "./localVoice";
import type { Evidence } from "./adventure/speech";

// A second acoustic view for high, quiet voices. The original is untouched:
// it is what the child hears when tapping My voice. Bound the extra work on
// the tablet, and never ask for another microphone stream.
export const ratio = 0.84;
export function lowerVoice(clip: Recording): Float32Array | undefined {
  const { samples, rate } = clip;
  if (rate < 8000 || rate > 192000 || samples.length < rate * 0.16 || samples.length > rate * 8) return;
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  if (!Number.isFinite(peak) || peak < 0.006) return;
  const gain = Math.min(6, 0.86 / peak);
  const y = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < y.length; i++) {
    const q = i * ratio,
      a = Math.floor(q);
    y[i] = (samples[a] + (q - a) * ((samples[a + 1] ?? 0) - samples[a])) * gain;
  }
  return y;
}
export async function secondListen(
  clip: Recording,
  grammar: string,
  signal: AbortSignal,
): Promise<Evidence | undefined> {
  if (signal.aborted || document.hidden) return;
  const model = await prepare();
  if (signal.aborted || document.hidden) return;
  const samples = lowerVoice(clip);
  if (!samples) return;
  const decoder = new model.KaldiRecognizer(clip.rate, grammar);
  try {
    return await new Promise<Evidence | undefined>((resolve, reject) => {
      const finish = (value?: Evidence) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
        resolve(value);
      };
      const cancel = () => finish();
      const timer = window.setTimeout(cancel, 1900);
      signal.addEventListener("abort", cancel, { once: true });
      decoder.setWords(true);
      decoder.on("error", cancel);
      decoder.on("result", (msg) => {
        if (msg.event !== "result" || signal.aborted || document.hidden) return cancel();
        const tokens = msg.result.result ?? [];
        finish({
          text: msg.result.text.trim(),
          tokens,
          confidence: Math.min(1, ...tokens.map((t) => t.conf)),
        });
      });
      try {
        decoder.acceptWaveformFloat(new Float32Array(Math.round(0.22 * clip.rate)), clip.rate);
        decoder.acceptWaveformFloat(samples, clip.rate);
        decoder.retrieveFinalResult();
      } catch (error) {
        cancel();
        reject(error);
      }
    });
  } finally {
    decoder.remove();
    if (samples.byteLength) samples.fill(0);
  }
}
