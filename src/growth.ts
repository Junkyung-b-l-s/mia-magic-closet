import { adapt, isStep, lowerStep, nextStep, type Step, type Adaptation } from "./levels";
import { readSound, type SoundNote } from "./phonetics";

// One record per completed, unambiguous first take. No text or audio in this ledger.
// "frame" supplies a starter, "gap" withholds a word, "picture" withholds the line.
export const sources = ["model", "hint", "frame", "gap", "picture"] as const;
export type Source = (typeof sources)[number];
const tasks = ["practice", "stretch", "review"] as const;
export type Task = (typeof tasks)[number];
export type Prompt = "model" | "gap" | "picture";
export type Plan = { step: Step; task: Task; prompt: Prompt };
export type Take = {
  at: number;
  word: string;
  frame: string;
  item?: string;
  depth: Step;
  sentence: boolean;
  words: number;
  source: Source;
  task: Task;
  goal: Step;
  probe?: true;
  reviewOnly?: true;
  sound?: SoundNote;
};
export type Trial = Take & { delay?: number; interval: number; peek?: number; retriedAt?: number };
export type Growth = { trials: Trial[] };
export const limit = 1500;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const integer = (n: unknown, max: number) =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
export function localDay(at: number) {
  const date = new Date(at);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}
export const self = (t: Take) => t.source === "picture";
export const recalled = (t: Take) => t.probe && (self(t) || t.source === "gap");
export const assistedTake = (t: Take) => t.source === "hint";
export const expandable = (t: Take) => t.sentence && t.depth >= 3;
export function readTake(input: unknown, valid: (w: string) => boolean): Take | undefined {
  const t = input as Take | undefined;
  if (
    !t ||
    !integer(t.at, 8640000000000000) ||
    !isStep(t.depth) ||
    !isStep(t.goal) ||
    typeof t.word !== "string" ||
    !valid(t.word) ||
    typeof t.frame !== "string" ||
    !/^[a-z ']{1,32}$/.test(t.frame) ||
    typeof t.sentence !== "boolean" ||
    !integer(t.words, 32) ||
    t.words < 1 ||
    !sources.includes(t.source) ||
    !tasks.includes(t.task)
  )
    return;
  const sound = readSound(t.sound);
  return {
    at: t.at,
    word: t.word,
    frame: t.frame,
    ...(typeof t.item === "string" && /^[a-z-]{2,48}$/.test(t.item) ? { item: t.item } : {}),
    depth: t.depth,
    goal: t.goal,
    words: t.words,
    sentence: t.sentence,
    source: t.source,
    task: t.task,
    ...(t.probe === true ? { probe: true } : {}),
    ...(t.reviewOnly === true ? { reviewOnly: true } : {}),
    ...(sound ? { sound } : {}),
  };
}
export function restoreGrowth(value: unknown, valid: (name: string) => boolean): Growth | undefined {
  const raw = (value as Growth | undefined)?.trials;
  if (!Array.isArray(raw)) return;
  const trials: Trial[] = [];
  for (const row of raw.slice(-limit)) {
    const take = readTake(row, valid);
    if (!take || ![1, 3, 7, 14, 28].includes(row.interval)) continue;
    trials.push({
      ...take,
      interval: row.interval,
      ...(integer(row.retriedAt, 8640000000000000) ? { retriedAt: row.retriedAt } : {}),
      ...(integer(row.peek, 8640000000000000) ? { peek: row.peek } : {}),
      ...(integer(row.delay, 36500) ? { delay: row.delay } : {}),
    });
  }
  return trials.length ? { trials } : undefined;
}
export function addSound(growth: Growth | undefined, at: number, sound: SoundNote) {
  if (!growth?.trials.some((t) => t.at === at)) return growth;
  return { trials: growth.trials.map((t) => (t.at === at ? { ...t, sound } : t)) };
}
export function latest(rows: Trial[], word: string) {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].word === word) return rows[i];
}
export function previewed(growth: Growth | undefined, word: string, now: number) {
  const seen = latest(growth?.trials ?? [], word)?.peek;
  return !!seen && localDay(seen) === localDay(now);
}
export function age(t: Take, now: number) {
  return Math.max(0, localDay(now) - localDay(t.at));
}
export function due(t: Trial, now: number) {
  return age(t, now) >= t.interval && (!t.retriedAt || localDay(t.retriedAt) < localDay(now));
}
// Successful retries still earn a star. Save only a daily payout guard,
// never a pronunciation, memory or ability vote for uncertain audio.
export function payRetry(growth: Growth, t: Trial, at: number): Growth {
  return { trials: growth.trials.map((r) => (r === t ? { ...r, retriedAt: at, peek: at } : r)) };
}
export function dueForReview(growth: Growth | undefined, now: number) {
  const last = new Map<string, Trial>();
  for (const t of growth?.trials ?? []) last.set(t.word, t);
  return [...last.values()]
    .filter((t) => due(t, now))
    .sort(
      (a, b) =>
        Number(age(b, now) >= 7) - Number(age(a, now) >= 7) ||
        age(b, now) - b.interval - (age(a, now) - a.interval) ||
        a.at - b.at,
    );
}
// Listening to the answer before reopening a review must not create
// an independent recall, even across a reload.
export function showWord(growth: Growth | undefined, word: string, at: number) {
  if (!growth) return growth;
  const last = latest(growth.trials, word);
  if (!last || age(last, at) === 0 || (last.peek && localDay(last.peek) === localDay(at))) return growth;
  return { trials: growth.trials.map((t) => (t === last ? { ...t, peek: at } : t)) };
}
export function remember(growth: Growth | undefined, take: Take): Growth {
  const rows = growth?.trials ?? [];
  const prior = latest(rows, take.word);
  const heard = prior?.peek;
  const assisted = previewed(growth, take.word, take.at);
  const delay = prior
    ? Math.min(36500, age(heard && !assisted ? { ...prior, at: heard } : prior, take.at))
    : undefined;
  if (assisted && take.probe) take = { ...take, source: "hint" };
  // Same-day repetitions cannot graduate a word. It takes a real recall
  // opportunity on a later date to earn a longer gap.
  let interval = prior?.interval ?? 1;
  if (delay && take.probe) {
    if (!recalled(take)) interval = 1;
    else if (delay >= interval) interval = delay >= 14 ? 28 : delay >= 7 ? 14 : delay >= 3 ? 7 : 3;
  } else if (delay && take.source === "hint") interval = 1;
  const trial: Trial = { ...take, interval, ...(delay !== undefined ? { delay } : {}) };
  return { trials: [...rows, trial].slice(-limit) };
}

// Weighted recent evidence is kept separate for different skills. No score is
// inferred for a skill that has not been observed.
function estimate(rows: Trial[], read: (t: Trial) => number | undefined) {
  let total = 0,
    weight = 0;
  for (const t of rows) {
    const v = read(t);
    if (v === undefined) continue;
    total = total * 0.86 + v;
    weight = weight * 0.86 + 1;
  }
  return weight ? clamp(total / weight) : undefined;
}
export function skills(rows: Trial[]) {
  const recent = rows.slice(-60);
  return {
    vocabulary: estimate(recent, (t) => (t.probe ? Number(!!recalled(t)) : undefined)),
    sentence: estimate(recent, (t) => (t.goal >= 2 || t.sentence ? Number(t.sentence) : undefined)),
    expansion: estimate(recent, (t) => (t.goal >= 3 || expandable(t) ? Number(expandable(t)) : undefined)),
    independent: estimate(recent, (t) =>
      t.probe && t.goal >= 2 ? Number(self(t) && t.sentence) : undefined,
    ),
    retention: estimate(recent, (t) => (t.probe && t.delay ? Number(!!recalled(t)) : undefined)),
    sound: estimate(recent, (t) =>
      !t.sound || t.sound.state === "uncertain" ? undefined : Number(t.sound.state === "close"),
    ),
  };
}
export function needsSound(rows: Trial[], word: string) {
  const notes = rows.filter((t) => t.word === word && t.sound && t.sound.state !== "uncertain").slice(-4);
  return (
    notes[notes.length - 1]?.sound?.state === "compare" &&
    notes.filter((t) => t.sound?.state === "compare").length >= 2
  );
}
export function weightedEase(rows: Trial[], base: Step) {
  const last = rows.filter((t) => !t.reviewOnly).slice(-8);
  const fluency = estimate(last, (t) => {
    if (assistedTake(t)) return 0.36;
    const length = Math.min(t.goal, base);
    if (t.depth < length) return t.sentence ? 0.43 : 0.14;
    if (t.depth > base || self(t)) return 1;
    if (t.source === "gap" || t.source === "frame") return 0.89;
    return 0.76;
  });
  return fluency ?? 0.6;
}
export function mix(rows: Trial[]) {
  const turns = rows.filter((t) => !t.reviewOnly).slice(-20);
  return {
    total: turns.length,
    practice: turns.filter((t) => t.task === "practice").length,
    stretch: turns.filter((t) => t.task === "stretch").length,
    review: turns.filter((t) => t.task === "review").length,
  };
}
export const standard = (step: Step): Plan => ({ step, task: "practice", prompt: "model" });

// These are targets for the last 20 spoken scenes. A new word never pretends
// to be review material. Spaced recall gets priority when its day arrives.
type Context = {
  word: string;
  frame: string;
  seen?: boolean;
  transfer?: boolean;
  probeAllowed?: boolean;
  story?: boolean;
  reviewed?: boolean;
};
export function planPractice(
  adaptation: Adaptation,
  growth: Growth | undefined,
  ctx: Context,
  now: number,
): Plan {
  const rows = growth?.trials ?? [],
    base = adaptation.step;
  const previous = latest(rows, ctx.word);
  const familiar = !!previous || !!ctx.seen;
  const ability = skills(rows);
  const path = rows.filter((t) => !t.reviewOnly).slice(-19);
  const quota = mix(path);
  const last = path[path.length - 1];
  const same = rows.filter((t) => t.word === ctx.word).slice(-6);
  const remembered =
    same.some((t) => recalled(t)) || same.filter((t) => t.sentence && !assistedTake(t)).length >= 2;
  const masteredFrame =
    rows.slice(-32).filter((t) => t.frame === ctx.frame && t.sentence && !assistedTake(t)).length >= 2;
  const easy = weightedEase(path, base);
  const short = !!last && (assistedTake(last) || last.depth < Math.min(last.goal, base));
  const waiting = previous && due(previous, now);
  const recentProbe = previous && path.slice(-3).some((t) => t.word === ctx.word && t.probe);
  const stable = easy >= 0.64 && !short && !adaptation.settling;
  let step = base;
  if (!ctx.story && !familiar && base > 2) step = (ability.sentence ?? 0) >= 0.72 && !short ? 3 : 2;
  if (short && base > 0) step = Math.min(step, lowerStep(base)) as Step;
  if (previous && assistedTake(previous) && !ctx.story && step > 2) step = 2;
  const prepared =
    (ability.expansion ?? 1) > 0.35 &&
    step === base &&
    base >= 2 &&
    base < 4 &&
    stable &&
    path.slice(-10).some((t) => t.depth > base && t.sentence && !assistedTake(t));
  const reviewRoom = quota.review < Math.round((quota.total + 1) * 0.15);
  const challengeRoom = quota.stretch < Math.round((quota.total + 1) * 0.25);
  const mayTest = ctx.probeAllowed !== false && !short && !adaptation.settling;
  // Even a beginning speaker can retrieve a single familiar word the next day.
  if (
    mayTest &&
    familiar &&
    !ctx.reviewed &&
    ((waiting && (reviewRoom || !quota.total || age(previous!, now) >= 7)) ||
      (ctx.transfer && reviewRoom && !recentProbe && last?.task !== "review"))
  ) {
    const picture =
      (remembered && (ability.vocabulary ?? 1) >= 0.55 && (ability.retention ?? 1) >= 0.5) || step === 0;
    return { step, task: "review", prompt: picture ? "picture" : "gap" };
  }
  const recovering = path.slice(-4).some((t) => t.task === "stretch" && t.depth < t.goal);
  const ready = stable && path.length >= 2 && last?.task !== "stretch" && challengeRoom && !recovering;
  if (ready) {
    // Change only one demand. On new material, reuse a known frame.
    if (mayTest && familiar && step >= 2 && prepared && previous && previous.depth >= step) {
      return { step: nextStep(step), task: "stretch", prompt: remembered || base >= 3 ? "picture" : "gap" };
    }
    if (step === base && step < 4 && (base < 2 || familiar || ctx.story || (base === 2 && masteredFrame))) {
      return { step: nextStep(step), task: "stretch", prompt: "model" };
    }
    if (mayTest && familiar && step >= 2)
      return { step, task: "stretch", prompt: remembered ? "picture" : "gap" };
  }
  // Comfortable repetitions can fade to a starter and then just the picture.
  if (mayTest && stable && familiar && remembered && (ability.vocabulary ?? 0.7) >= 0.55) {
    const alone = (ability.independent ?? 0) >= 0.62 || same.filter((t) => recalled(t)).length >= 2;
    return { step, task: "practice", prompt: alone || step === 0 ? "picture" : "gap" };
  }
  return standard(step);
}

// The visible band changes slowly. Only a harder reply, including an extension
// beyond the example, proves readiness above the short-sentence band.
export function calibrate(previous: Adaptation | undefined, growth: Growth, t: Take) {
  if (t.reviewOnly || assistedTake(t)) return previous;
  const base = previous?.step ?? 0;
  if (t.goal < base && t.depth >= t.goal && t.depth < base) return previous;
  const rows = growth.trials.filter((r) => !r.reviewOnly).slice(-8);
  const evidence = rows.filter((r) => r.depth > base && r.sentence && !assistedTake(r));
  const independently = evidence.filter(
    (r) =>
      self(r) ||
      r.depth > r.goal ||
      (base === 2 &&
        (r.source === "gap" ||
          (r.source === "frame" && rows.some((x) => x.source === "gap" && x.depth >= base && x.sentence)))),
  );
  const ready =
    base < 2
      ? rows.some((r) => r.depth > base && !assistedTake(r))
      : base < 4 &&
        independently.length > 0 &&
        (base === 2 || new Set(evidence.map((r) => r.word)).size >= 2);
  // A challenge is optional. Answering at the established level never
  // pushes the baseline down. A short answer on a recall probe earns help.
  if ((t.task !== "practice" || t.probe) && t.depth < base) return previous;
  return adapt(previous, t.word, t.depth >= base, t.depth > base, ready);
}

export const sourceText: Record<Source, string> = {
  picture: "예문 없이",
  gap: "빈칸 완성",
  frame: "문장 시작 힌트",
  model: "예문 보고",
  hint: "도움받고",
};
export function periodStats(growth: Growth | undefined, now: number, days: number, offset = 0) {
  const day = localDay(now) - offset;
  const trials = (growth?.trials ?? []).filter((t) => localDay(t.at) <= day && localDay(t.at) > day - days);
  // Report the first attempt only. A later supported repetition never
  // changes the result of a recall test, or the first sentence length.
  const turns = trials.filter((t) => !t.reviewOnly);
  const probes = trials.filter((t) => t.probe && t.delay && t.delay >= 7);
  const alone = turns.filter((t) => self(t) && t.sentence);
  const full = turns.filter((t) => t.sentence);
  const long = turns.filter(expandable);
  const voice = turns.filter((t) => t.sound && t.sound.state !== "uncertain");
  const ratio = (count: number, n: number) => (n ? Math.round((100 * count) / n) : undefined);
  return {
    count: turns.length,
    words: new Set(trials.map((t) => t.word)).size,
    sentences: full.length,
    independent: alone.length,
    expanded: long.length,
    sounds: voice.length,
    close: voice.filter((t) => t.sound?.state === "close").length,
    tested: probes.length,
    retrieved: probes.filter(recalled).length,
    guided: turns.filter((t) => t.source === "model" || t.source === "hint").length,
    length: turns.length
      ? Math.round((turns.reduce((n, t) => n + t.words, 0) / turns.length) * 10) / 10
      : undefined,
    rate: ratio(full.length, turns.length),
    free: ratio(alone.length, turns.length),
    memory: ratio(probes.filter(recalled).length, probes.length),
  };
}
