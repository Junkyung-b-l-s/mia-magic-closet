// Audio processing for the recognizer only. Keep quiet consonants audible
// without constantly boosting a fan or pulling down loud vowels.
export class MicLevel {
  // Keep only short RMS measurements from the *unamplified* mic. Speech
  // changes level within a syllable. A fan switching on and settling to
  // one level, or our own gain rising, is not evidence of a spoken attempt.
  private envelope: number[] = [];
  private varied = false;
  constructor(private sampleRate = 48000) {}
  get speechLike() {
    return this.varied;
  }
  private observe(frame: Float32Array) {
    if (this.varied) return;
    const bins = Math.max(1, Math.round((100 * frame.length) / this.sampleRate));
    for (let b = 0; b < bins; b++) {
      const start = Math.floor((b * frame.length) / bins),
        end = Math.floor(((b + 1) * frame.length) / bins);
      let power = 0;
      for (let i = start; i < end; i++) power += frame[i] * frame[i];
      power /= end - start;
      if (power < 0.00085 ** 2) continue;
      this.envelope.push(power);
      if (this.envelope.length > 24) this.envelope.shift();
    }
    if (this.envelope.length < 8) return;
    const levels = this.envelope.slice().sort((a, b) => a - b);
    const high = levels[levels.length - 3];
    if (high > 0.0015 ** 2 && high > levels[2] * 3.1) {
      this.varied = true;
      this.envelope.length = 0;
    }
  }
  private gain = 1;
  private floor = 0.0006;
  process(frame: Float32Array, rms: number) {
    this.observe(frame);
    const audible = rms > Math.max(0.00135, this.floor * 1.85);
    this.floor += (rms < this.floor ? 0.09 : 0.015) * (Math.min(rms, 0.016) - this.floor);
    const target = audible ? Math.max(1, Math.min(3.75, 0.025 / rms)) : 1;
    const start = this.gain;
    let limit = 3.75;
    if (target > 1 || start > 1) {
      for (const value of frame)
        if (Math.abs(value) * limit > 0.95) limit = Math.max(1, 0.95 / Math.abs(value));
    }
    this.gain = Math.min(limit, start + (target - start) * (target > start ? 0.68 : 0.42));
    if (this.gain < 1.01 && start < 1.01) return rms;
    const a = Math.min(limit, start);
    let power = 0;
    for (let i = 0; i < frame.length; i++) {
      frame[i] *= a + ((this.gain - a) * (i + 1)) / frame.length;
      power += frame[i] * frame[i];
    }
    return Math.sqrt(power / frame.length);
  }
}
