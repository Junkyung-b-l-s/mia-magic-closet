import { type Recording, replayMode } from "./recording";
import type { Comparison } from "./hearing";
import { readSound, type SoundNote } from "./phonetics";

let worker: Worker | undefined;
let timer = 0;
let busy = false;
export type Sample = { clip: Recording; span: Comparison };
export function releaseAnalysis() {
  window.clearTimeout(timer);
  worker?.terminate();
  worker = undefined;
  busy = false;
}
export function cancelAnalysis() {
  if (busy) releaseAnalysis();
}

// Keep the original with Replay. Only a bounded copy enters the offline worker.
export function assess({ clip, span }: Sample, transcript: string, receive: (note: SoundNote) => void) {
  if (
    replayMode() === "off" ||
    document.hidden ||
    typeof Worker === "undefined" ||
    typeof DecompressionStream === "undefined"
  )
    return;
  cancelAnalysis();
  window.clearTimeout(timer);
  const { rate } = clip;
  const short = transcript === span.word || clip.samples.length > 8 * rate;
  const samples = short
    ? clip.samples.slice(Math.floor(span.from * rate), Math.ceil(span.to * rate))
    : clip.samples.slice();
  if (!samples.length || samples.length > 8 * rate) return;
  try {
    const job = (worker ??= new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" }));
    busy = true;
    timer = window.setTimeout(releaseAnalysis, 22000);
    job.onerror = () => {
      if (job === worker) releaseAnalysis();
    };
    job.onmessage = ({ data }) => {
      if (job !== worker) return;
      busy = false;
      const note = readSound(data);
      if (!note) return releaseAnalysis();
      window.clearTimeout(timer);
      timer = window.setTimeout(releaseAnalysis, 30000);
      if (!document.hidden && replayMode() !== "off") receive(note);
    };
    job.postMessage({ samples, rate, line: short ? span.word : transcript, word: span.word }, [
      samples.buffer,
    ]);
  } catch {
    releaseAnalysis();
  }
}
