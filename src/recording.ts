import { read } from "./saves";
export const replayOptions = [
  { id: "tap", label: "눌러서 듣기" },
  { id: "auto", label: "매번 자동" },
  { id: "off", label: "끄기" },
] as const;
export function replayMode() {
  const choice = read<unknown>("replay", "tap");
  return replayOptions.find((x) => x.id === choice)?.id ?? "tap";
}

export type Recording = { samples: Float32Array; rate: number; offset?: number };
export function waveform({ samples, rate }: Recording) {
  const bars = Array.from({ length: 24 }, (_, i) => {
    let peak = 0;
    for (
      let k = Math.floor((i * samples.length) / 24);
      k < Math.floor(((i + 1) * samples.length) / 24);
      k += 4
    )
      peak = Math.max(peak, Math.abs(samples[k]));
    return Math.sqrt(peak);
  });
  const max = Math.max(0.01, ...bars);
  return { seconds: samples.length / rate, bars: bars.map((p) => Math.round(3 + (p / max) * 20)) };
}

/** Mono PCM from the same local mic. The recognizer takes ownership of its own input buffer. */
export class VoiceTake {
  private frames: Float32Array[] = [];
  private kept = 0;
  private removed = 0;
  private end = 0;
  private voiced = 0;
  private began = false;
  private floor = 0.001;
  constructor(
    private rate: number,
    private onStart: () => void,
  ) {}
  push(samples: Float32Array, rms: number) {
    if (this.kept >= this.rate * 90) return;
    const hot = rms >= Math.max(0.003, this.floor * 1.75);
    this.floor += (rms < this.floor ? 0.12 : 0.008) * (Math.min(rms, 0.04) - this.floor);
    this.frames.push(samples.slice());
    this.kept += samples.length;
    if (hot) {
      this.end = this.kept;
      this.voiced += samples.length;
      if (!this.began && this.voiced >= 0.065 * this.rate) {
        this.began = true;
        this.onStart();
      }
    }
    // Hold just the beginning of the first word during long initial pauses.
    if (!this.began && this.kept - this.end > 0.26 * this.rate) {
      this.voiced = 0;
      this.end = 0;
      while (this.frames.length > 1 && this.kept - this.frames[0].length >= 0.19 * this.rate) {
        const old = this.frames.shift()!;
        this.kept -= old.length;
        this.removed += old.length;
        old.fill(0);
      }
    }
  }
  finish(minimumMs = 65): Recording | undefined {
    if (!this.began || !this.end || this.voiced * 1000 < this.rate * minimumMs) return;
    const samples = new Float32Array(Math.min(this.kept, this.end + Math.round(0.24 * this.rate)));
    let offset = 0;
    for (const f of this.frames) {
      if (offset >= samples.length) break;
      samples.set(f.subarray(0, samples.length - offset), offset);
      offset += f.length;
    }
    const trim = this.removed / this.rate;
    this.clear();
    return { samples, rate: this.rate, offset: trim };
  }
  clear() {
    this.frames.forEach((f) => f.fill(0));
    this.frames = [];
    this.kept = this.end = this.voiced = this.removed = 0;
    this.began = false;
  }
}
