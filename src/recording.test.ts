import { it, expect } from "vitest";
import { VoiceTake, waveform } from "./recording";

it("prunes long waits and keeps real samples through a mid-sentence pause", () => {
  let starts = 0;
  const rec = new VoiceTake(1000, () => starts++);
  function feed(ms: number, amp = 0) {
    for (let i = 0; i < ms; i += 10) {
      const frame = new Float32Array(10).fill(amp);
      rec.push(frame, Math.abs(amp));
      frame.fill(0);
    }
  }
  feed(11000);
  expect(starts).toBe(0);
  feed(200, 0.5);
  feed(5500);
  feed(400, -0.25);
  feed(8000);
  const clip = rec.finish()!;
  expect(starts).toBe(1);
  expect((clip.offset ?? 0) + clip.samples.indexOf(0.5) / clip.rate).toBeCloseTo(11);
  expect(clip.samples.length).toBeLessThan(6700);
  expect(clip.samples.length).toBeGreaterThan(6500);
  const at = clip.samples.indexOf(0.5);
  expect(clip.samples.indexOf(-0.25) - at).toBe(5700);
  expect(clip.samples.lastIndexOf(-0.25)).toBe(clip.samples.length - 241);
  expect(waveform(clip).bars).toHaveLength(24);
  expect(rec.finish()).toBeUndefined();
});
it("ignores silence and a click, drops cancelled input", () => {
  const rec = new VoiceTake(1000, () => {});
  rec.push(new Float32Array(15), 0.1);
  for (let i = 0; i < 100; i++) rec.push(new Float32Array(50), 0.0002);
  expect(rec.finish()).toBeUndefined();
  rec.push(new Float32Array(400), 0.1);
  rec.clear();
  expect(rec.finish()).toBeUndefined();
});

it("can replay a sustained attempt the decoder missed but not an isolated noise", () => {
  const mic = new VoiceTake(16000, () => {});
  mic.push(new Float32Array(1600).fill(0.05), 0.05);
  expect(mic.finish(200)).toBeUndefined();
  mic.push(new Float32Array(4800).fill(0.08), 0.08);
  expect(mic.finish(200)?.samples.length).toBe(6400);
});
