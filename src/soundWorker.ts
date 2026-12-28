import { createScorer, type Scorer } from "pronunciada";
import wasm from "pronunciada/pronunciada-module.wasm?url";
import { soundNote, type SoundNote } from "./phonetics";

type Job = { samples: Float32Array; rate: number; line: string; word: string };
async function local(name: string) {
  const r = await fetch("/sounds/" + name, { credentials: "omit", redirect: "error" });
  if (!r.ok || !r.body) throw Error("Missing local sound data");
  return r;
}
async function unpack(file: string) {
  const r = await local(file);
  return new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
async function open() {
  const [model, bundle, words] = await Promise.all([
    unpack("zipa.bin"),
    unpack("english.bin"),
    local("lexicon.json").then((r) => r.json()),
  ]);
  const scorer = await createScorer({
    lang: "en",
    model,
    bundle,
    locateFile: () => new URL(wasm, location.href).href,
  });
  return { scorer, words };
}
let ready: Promise<{ scorer: Scorer; words: Record<string, object> }> | undefined;

// Band-limit before decimation. AudioWorklet inputs are normally 44.1 or 48 kHz.
function mono16(data: Float32Array, rate: number) {
  if (rate === 16000) return data;
  const step = rate / 16000;
  const out = new Float32Array(Math.floor(data.length / step));
  const radius = 16;
  const cutoff = 0.91 / Math.max(step, 1);
  const taps = Array.from({ length: 128 }, (_, phase) => {
    const weights = Float32Array.from({ length: radius * 2 + 1 }, (_, k) => {
      const x = k - radius - phase / 128,
        a = Math.PI * x * cutoff;
      return (a === 0 ? 1 : Math.sin(a) / a) * (0.5 + 0.5 * Math.cos((Math.PI * x) / (radius + 1)));
    });
    const total = weights.reduce((a, b) => a + b, 0);
    return weights.map((x) => x / total);
  });
  for (let i = 0; i < out.length; i++) {
    const pos = i * step,
      j = Math.floor(pos),
      ws = taps[Math.floor((pos - j) * 128)];
    let sum = 0;
    for (let k = 0; k < ws.length; k++) sum += (data[j + k - radius] ?? 0) * ws[k];
    out[i] = sum;
  }
  return out;
}
async function assess({ samples, rate, line, word }: Job): Promise<SoundNote> {
  const uncertain: SoundNote = { state: "uncertain" };
  const terms = line.split(" "),
    idx = terms.indexOf(word);
  if (
    idx === -1 ||
    idx !== terms.lastIndexOf(word) ||
    terms.length > 12 ||
    rate < 8000 ||
    rate > 192000 ||
    samples.length > rate * 8
  )
    return uncertain;
  let peak = 0,
    clipped = 0;
  for (const v of samples) {
    const level = Math.abs(v);
    if (level >= 0.997) clipped++;
    peak = Math.max(peak, level);
  }
  if (!Number.isFinite(peak) || peak < 0.009 || clipped > samples.length * 0.01) return uncertain;
  const { scorer, words } = await (ready ??= open());
  if (!terms.every((w) => Object.prototype.hasOwnProperty.call(words, w))) return uncertain;
  let p = 0;
  const target = {
    format: "pronunciada-target",
    version: 1,
    lang: "en",
    text: line,
    warnings: [],
    words: terms.map((w) => {
      const start = p;
      p += w.length + 1;
      return { ...words[w], char_span: [start, p - 1] };
    }),
  };
  const pcm = mono16(samples, rate);
  try {
    const result = scorer.score(pcm, target);
    if (result.warnings.length || result.words[idx]?.text !== word) return uncertain;
    return soundNote(result.words[idx]);
  } finally {
    pcm.fill(0);
  }
}
self.onmessage = async (event: MessageEvent<Job>) => {
  try {
    self.postMessage(await assess(event.data));
  } catch (error) {
    if (import.meta.env.DEV)
      console.warn("Local sound model unavailable", error instanceof Error ? error.name : "");
    self.postMessage(null);
  } finally {
    event.data.samples.fill(0);
  }
};
