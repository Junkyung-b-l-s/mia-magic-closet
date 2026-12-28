import { extensions, interpret } from "./words";
import { listeningTimes, speechReadyMs } from "./pacing";

export type Readiness = boolean | "end" | "short" | "wait";
export type Heard = { text: string; confidence: number };
export type Token = { word: string; conf: number; start?: number; end?: number };
export type Segment = { text: string; result?: Token[] };

const join = (left: string, right: string) => {
  // Only restart an exact, repeated opening. Keep all choices and negations.
  if (
    /^(i|i want|i want the|i like|i see|my|my dress|can i|let's go)$/.test(left) &&
    (right + " ").startsWith(left + " ")
  )
    return right;
  return [left, right].filter(Boolean).join(" ");
};

export function caption(text: string) {
  const clean = text
    .replace(/\[unk\]/g, "…")
    .replace(/\b(han|hand|hahn) bo(ck|k)\b/g, "hanbok")
    .replace(/\bi\b/g, "I")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[a-z]/i.test(clean)) return "";
  return clean[0].toUpperCase() + clean.slice(1);
}

/** A recognizer endpoint can be a breath. Keep its words and replace the tentative tail. */
export class ListeningTurn {
  private committed = "";
  private tentative = "";
  private confidence = 1;
  private tokens: Token[] = [];
  private speech = 0;
  get confirmed() {
    return this.tokens;
  }
  private hasContour = false;
  get hasSpeech() {
    return this.hasContour && this.speech >= speechReadyMs;
  }
  private previousHold = 0;
  private voiced = 0;
  private lastVoice = 0;
  private lastChange = 0;
  private hold = 0;
  private floor = 0.001;
  private readonly time;
  constructor(
    private readonly ids: string[],
    private readonly moreTime: boolean,
    private readonly designReady?: (line: string) => Readiness,
    private readonly easy = false,
    private readonly longer = false,
    private readonly rescue = false,
  ) {
    this.time = listeningTimes(moreTime);
  }

  get text() {
    return join(this.committed, this.tentative);
  }

  hear(ms: number, rms: number, duration: number, speechLike = true) {
    this.hasContour ||= speechLike;
    // Track the quiet end of the sound level so a constant fan does not extend every pause.
    const fraction = rms < this.floor ? 0.12 : 0.012;
    this.floor += fraction * (Math.min(rms, 0.045) - this.floor);
    if (rms > 0.003) this.voiced += duration;
    if (rms >= Math.max(0.004, this.floor * 1.85)) {
      this.lastVoice = ms;
      this.speech += duration;
    }
  }

  private update(ms: number) {
    this.lastChange = ms;
    if (this.designReady) {
      const status = this.designReady(this.text);
      this.hold =
        status === "end"
          ? this.time.sentence
          : this.rescue && status === "short" && /^[a-z']+$/.test(this.text) && !this.moreTime
            ? 3150
            : status === true || status === "short"
              ? this.time.short
              : this.time.incomplete;
      return;
    }
    const match = interpret(this.ids, this.text);
    if (this.easy && match && (match.form === "word" || match.form === "phrase"))
      this.hold = this.time.sentence;
    else if (!match || match.form === "building") this.hold = this.time.incomplete;
    else if (match.form !== "sentence") this.hold = this.time.short;
    // "Can I wear the blue dress" is both a complete request and the
    // beginning of a longer one. Leave room for the child to take a breath.
    else if (this.longer && extensions(match.item).some((line) => line.startsWith(this.text + " ")))
      this.hold = this.time.short;
    else this.hold = this.time.sentence;
  }

  partial(ms: number, text: string) {
    text = text.trim();
    if (!text || this.tentative === text) return;
    this.tentative = text;
    this.update(ms);
  }

  segment(ms: number, message: Segment) {
    const chunk = message.text.trim();
    const before = this.text;
    this.tentative = "";
    if (!chunk) {
      this.hold = this.previousHold;
      return;
    }
    const words = message.result?.filter((token) => token.word !== "[unk]") ?? [];
    const score = words.length ? Math.min(...words.map((t) => t.conf)) : 0;
    const next = join(this.committed, chunk);
    this.confidence = next === chunk ? score : Math.min(this.confidence, score);
    this.tokens = [...(next === chunk ? [] : this.tokens), ...(message.result ?? [])];
    this.committed = next;
    // The worker can confirm a partial more than a second after the child
    // stops. Do not start the same pause again on a matching endpoint.
    if (!this.rescue || next !== before || !this.hold) this.update(ms);
    this.previousHold = this.hold;
  }

  due(ms: number) {
    if (ms >= this.time.limit) return true;
    if (this.rescue && !this.hasContour) return ms >= this.time.start;
    if (this.rescue && this.hasSpeech && (!this.text || this.text.includes("[unk]")))
      return ms - Math.max(this.lastVoice, this.lastChange) >= this.time.short;
    if (!this.text) return ms >= this.time.start && ms - this.lastVoice >= 2600;
    // A just-started word can be audible before the recognizer emits its next partial.
    return ms - Math.max(this.lastVoice, this.lastChange) >= this.hold;
  }

  result(): Heard {
    if ((this.rescue && !this.hasContour) || !this.committed || this.voiced < 60)
      return { text: "", confidence: 0 };
    return { text: this.committed, confidence: this.confidence };
  }
}
