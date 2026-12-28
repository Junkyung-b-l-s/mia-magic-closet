import { answerTrip, begin, getTurn, stories, restoreTrip, type Turn, type Trip } from "./stories";
import { ITEMS, type Item } from "./wardrobe";
import { cleanText, interpret, lineFor, type Form, type Match } from "./words";
import { closetLines as lines } from "./dialogue";
import {
  adapt,
  levelClip,
  isStep,
  reaches,
  spokenModel,
  steps,
  lowerStep,
  restoreAdaptation,
  type Adaptation,
  type Step,
  type Mode,
} from "./levels";
import {
  calibrate,
  previewed,
  planPractice,
  remember,
  restoreGrowth,
  standard,
  sources,
  type Source,
  type Plan,
  type Growth,
  type Take,
} from "./growth";
import { shortName } from "./words";
import { readSound, type SoundNote } from "./phonetics";

export type Attempt = {
  at: number;
  kind: Turn["kind"] | "closet";
  id: string;
  goalId?: string;
  form: Form | "tap";
  heard: string;
  fit: boolean;
  onModel: boolean;
  source?: Source;
  hint: boolean;
  keywordOnly?: boolean;
  step?: Step;
  sound?: SoundNote;
};
type Help = { at: number; kind: Turn["kind"]; reason: "unclear" | "pass" | "pick" };
export type Lesson = {
  trip: Trip;
  editions?: Record<string, number>;
  attempts: Attempt[];
  claimed?: { day: string; ids: string[] };
  practice?: { tries: number; partial: boolean; step?: Step; extra?: boolean; paid?: boolean };
  // A recognition fallback makes only the current scene easier.
  uncertain?: boolean;
  adaptation?: Adaptation;
  growth?: Growth;
  starterGiven?: true;
  help?: Help[];
};
type Outcome = { next: Lesson; result: "model" | "wrong" | "success"; stars: number };
const itemById = (id: string) => ITEMS.find((item) => item.id === id);
const kinds = ["choose", "listen", "wish", "recall", "closet"] as const;
const LIMIT = 300;

export function lessonStart(): Lesson {
  return { trip: begin(), attempts: [] };
}
export function loadLesson(data: unknown): Lesson {
  if (!data || typeof data !== "object") return lessonStart();
  const raw = data as Partial<Lesson>;
  const trip = restoreTrip(raw.trip);
  const attempts: Attempt[] = [];
  if (Array.isArray(raw.attempts)) {
    for (const row of raw.attempts.slice(-LIMIT)) {
      if (!row || !Number.isSafeInteger(row.at) || !kinds.includes(row.kind) || !itemById(row.id)) continue;
      if (typeof row.heard !== "string") continue;
      const result = interpret([row.id], row.heard);
      if (row.form !== "tap" && !result) continue;
      attempts.push({
        at: row.at,
        kind: row.kind,
        id: row.id,
        form: row.keywordOnly && result ? "word" : (result?.form ?? "tap"),
        keywordOnly: row.keywordOnly === true ? true : undefined,
        sound: row.form === "tap" ? undefined : readSound(row.sound),
        step: isStep(row.step) ? row.step : undefined,
        heard: result?.word ?? "",
        fit: row.fit === true,
        onModel: row.onModel === true,
        ...(row.source && sources.includes(row.source) ? { source: row.source } : {}),
        hint: row.hint === true,
        goalId: row.fit !== true && row.goalId && itemById(row.goalId) ? row.goalId : undefined,
      });
    }
  }
  const pending =
    raw.practice && trip.picks.length > 0
      ? {
          tries: raw.practice.tries === 1 ? 1 : 0,
          partial: raw.practice.partial === true,
          step: isStep(raw.practice.step) ? raw.practice.step : undefined,
          extra: raw.practice.extra === true ? true : undefined,
          paid: raw.practice.extra && raw.practice.paid === true ? true : undefined,
        }
      : undefined;
  const claimed =
    raw.claimed && typeof raw.claimed.day === "string" && Array.isArray(raw.claimed.ids)
      ? {
          day: raw.claimed.day.slice(0, 30),
          ids: ITEMS.filter((i) => raw.claimed!.ids.includes(i.id)).map((i) => i.id),
        }
      : undefined;
  const adaptation = restoreAdaptation(raw.adaptation, (w) => ITEMS.some((i) => shortName(i) === w));
  const help = Array.isArray(raw.help)
    ? raw.help
        .slice(-100)
        .filter(
          (a) =>
            a &&
            Number.isSafeInteger(a.at) &&
            kinds.slice(0, 4).includes(a.kind) &&
            ["unclear", "pick", "pass"].includes(a.reason),
        )
        .map(({ at, kind, reason }) => ({ at, kind, reason }))
    : undefined;
  const editions: Record<string, number> = {};
  for (const story of stories) {
    const n = raw.editions?.[story.id];
    if (typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 4) editions[story.id] = n;
  }
  return {
    trip,
    ...(Object.keys(editions).length ? { editions } : {}),
    attempts,
    practice: pending,
    claimed,
    adaptation,
    growth: restoreGrowth(raw.growth, (w) => ITEMS.some((i) => shortName(i) === w)),
    starterGiven: raw.starterGiven === true ? true : undefined,
    help,
    uncertain: raw.uncertain === true || undefined,
  };
}

export function restartStory(lesson: Lesson, id: string, flip: boolean, finishedBefore = false): Lesson {
  const editions = { ...lesson.editions, [lesson.trip.id]: lesson.trip.edition ?? 0 };
  const prior = editions[id] ?? (finishedBefore ? 0 : -1);
  const edition = (prior + 1) % 4;
  return {
    ...lesson,
    trip: begin(id, flip, edition),
    editions: { ...editions, [id]: edition },
    practice: undefined,
    uncertain: undefined,
    starterGiven: undefined,
  };
}
export function currentTurn(lesson: Lesson) {
  const { trip, practice } = lesson;
  return getTurn(practice ? { ...trip, picks: trip.picks.slice(0, -1) } : trip);
}

export function lessonPlan(lesson: Lesson, mode: Mode = "auto", now = Date.now()): Plan {
  if (mode !== "auto") return standard(mode);
  const base = lesson.adaptation ?? { step: 0, recent: [] };
  const turn = currentTurn(lesson);
  if (!turn) return standard(base.step);
  const word = shortName(itemById(turn.target ?? turn.ids[0])!);
  const prior = lesson.attempts
    .slice(-64)
    .some((a) => a.fit && a.form !== "tap" && !a.keywordOnly && shortName(itemById(a.id)!) === word);
  const recall = turn.kind === "recall";
  const plan = planPractice(
    base,
    lesson.growth,
    {
      word,
      frame: turn.kind,
      seen: prior,
      story: true,
      transfer: recall,
      probeAllowed:
        recall ||
        (!turn.target &&
          turn.ids.every((id) => lesson.growth?.trials.some((t) => t.word === shortName(itemById(id)!)))),
    },
    now,
  );
  return plan;
}
export function goalStep(lesson: Lesson, mode: Mode = "auto"): Step {
  return lesson.practice?.step ?? lessonPlan(lesson, mode).step;
}
export function spokenDepth(turn: Turn, match: Match): Step {
  return (
    steps
      .slice()
      .reverse()
      .find((s) => reaches(turn.kind, match, s)) ?? 0
  );
}
export function promptLine(lesson: Lesson, mode: Mode = "auto") {
  if (!lesson.practice) return;
  const id = lesson.trip.picks[lesson.trip.picks.length - 1];
  const kind = currentTurn(lesson)!.kind;
  const item = itemById(id)!;
  const step = goalStep(lesson, mode);
  const key = levelClip(kind, item, step);
  const text = lines[key];
  return { key, text, item, kind, step, starter: "starter-" + lineFor(kind, item).split("-")[0] };
}

export function starterFor(turn?: Turn) {
  switch (turn?.kind) {
    case "choose":
      return "starter-want";
    case "listen":
      return itemById(turn.ids[0])?.slot === "place" ? "starter-go" : "starter-see";
    case "wish":
      return "starter-like";
    default:
      return "";
  }
}

export function frame(turn: Turn, step: Step) {
  const kind = turn.kind;
  const item = itemById(turn.target ?? turn.ids[0])!;
  if (step === 0) return { cue: "Say one word or tap", starter: "" };
  if (step === 1) {
    const first = levelClip(kind, item, 1);
    const starter =
      first.startsWith("short-") && kind === "choose"
        ? "starter-want"
        : kind === "wish" && item.slot !== "magic"
          ? "starter-like"
          : "";
    return { cue: starter ? lines[starter] : "Try a short answer", starter };
  }
  const example = lines[levelClip(kind, item, step)];
  // Prompt without naming either choice, especially during hidden recall.
  let starter = starterFor(turn);
  if (step === 2 && kind === "recall")
    starter = turn.question.startsWith("remember-color")
      ? "starter-dress"
      : turn.question.startsWith("remember-crown")
        ? "starter-crown"
        : turn.question.startsWith("remember-dress")
          ? ""
          : "starter-have";
  if (step > 2)
    starter =
      kind === "choose"
        ? "starter-wear"
        : kind === "listen"
          ? item.slot === "pet"
            ? "starter-little"
            : "starter-travel"
          : kind === "wish"
            ? step === 3
              ? "starter-really"
              : "starter-like"
            : "starter-chose";
  let cue = lines[starter] ?? "Do you remember?";
  if (example && (kind !== "recall" || step > 2)) {
    // Only show the frame if both choices share it, never leak a recall answer.
    const scaffold = (target: Item) => {
      const text = lines[levelClip(kind, target, step)];
      return text?.replace(shortName(target), "…");
    };
    const frames = turn.ids.map((id) => scaffold(itemById(id)!));
    if (kind === "listen") cue = scaffold(item) ?? cue;
    else if (frames[0] && frames[0] === frames[1]) cue = frames[0];
    else if (kind === "recall" && step === 3) cue = "I chose …";
  }
  return { cue, starter };
}

export function withStarter(lesson: Lesson, prompt: string[], step?: Step) {
  if (lesson.practice || !prompt.length) return prompt;
  const turn = currentTurn(lesson);
  const starter = step !== undefined && turn ? frame(turn, step).starter : starterFor(turn);
  if (!starter || !turn) return prompt;
  const familiar = lesson.attempts
    .slice(-48)
    .some(
      (a) =>
        a.kind === turn.kind &&
        complete(a) &&
        (step === undefined ||
          (a.step === step &&
            reaches(turn.kind, { item: itemById(a.id)!, word: a.heard, form: "sentence" }, step))) &&
        (turn.kind !== "listen" || itemById(a.id)?.slot === itemById(turn.ids[0])?.slot),
    );
  return familiar ? prompt : [...prompt, starter];
}

/** Highlight only a single unambiguous gap, never a speculative correction. */
export function missingWord(example: string, row?: Attempt) {
  if (!row?.fit || row.form !== "building") return -1;
  const words = cleanText(example).split(" ");
  const reply = row.heard.replace(/^please /, "").replace(/ please$/, "");
  if (words.length !== reply.split(" ").length + 1) return -1;
  return words.findIndex((_word, i) => words.filter((_, j) => i !== j).join(" ") === reply);
}

export function complete(row: Attempt) {
  return row.fit && !row.keywordOnly && row.form === "sentence";
}
export function exact(row: Attempt) {
  if (row.kind === "closet") return false;
  const item = itemById(row.id)!;
  const step = spokenModel(row.kind, { item, word: row.heard, form: "sentence" });
  const example = lines[levelClip(row.kind, item, step !== undefined && step > 2 ? step : 2)];
  return complete(row) && !!example && cleanText(example) === row.heard.replace(/ please$/, "");
}

export function assisted(lesson: Lesson, reason: Help["reason"], now: number): Lesson {
  const turn = currentTurn(lesson);
  if (!turn) return lesson;
  const entry = { at: now, kind: turn.kind, reason };
  return {
    ...lesson,
    uncertain: reason === "unclear" || lesson.uncertain || undefined,
    help: [...(lesson.help ?? []), entry].slice(-100),
  };
}

// Next is available even before a choice, including when the microphone has failed.
// When Mia chooses, the story still gets a valid page, never an invented voice answer.
export function skipLesson(lesson: Lesson, now: number, mode: Mode = "auto"): Lesson {
  const turn = currentTurn(lesson);
  if (!turn) return lesson;
  const { trip, practice } = lesson;
  if (practice?.extra) return { ...lesson, practice: undefined, uncertain: undefined };
  const picked = turn.target ?? turn.ids[trip.flip ? 1 : 0];
  const after = practice ? trip : answerTrip(trip, picked);
  const next = assisted(lesson, practice ? "pass" : "pick", now);
  return {
    ...next,
    trip: after,
    practice: undefined,
    starterGiven: undefined,
    uncertain: undefined,
    // A skip is not a failed speaking attempt. An explicit request for an
    // easier example is a useful signal, even without a microphone.
    adaptation:
      mode === "auto" &&
      practice &&
      !lesson.uncertain &&
      !practice.tries &&
      practice.step !== undefined &&
      practice.step < lessonPlan(lesson, mode, now).step
        ? adapt(lesson.adaptation, "", false)
        : lesson.adaptation,
  };
}

export function answerLesson(
  lesson: Lesson,
  item: Item,
  match: Match | undefined,
  now: number,
  mode: Mode = "auto",
): Outcome | undefined {
  const turn = currentTurn(lesson);
  if (!turn || !turn.ids.includes(item.id) || (match && match.item.id !== item.id)) return;
  const { practice, trip } = lesson;
  const onModel = !!practice;
  if (onModel && !match) return;
  const fit = onModel
    ? trip.picks[trip.picks.length - 1] === item.id
    : !turn.target || turn.target === item.id;
  const plan = lessonPlan(lesson, mode, now);
  const confirmed =
    !trip.misses && !lesson.uncertain && !match?.keywordOnly && !practice?.extra && !practice?.tries;
  const blank = turn.kind === "recall" && !trip.hint;
  const model = onModel || trip.hint || lesson.starterGiven || previewed(lesson.growth, shortName(item), now);
  const probe =
    blank ||
    (turn.kind === "recall" && plan.task === "review") ||
    (!onModel && !turn.target && plan.prompt === "picture");
  const source: Source = onModel
    ? "model"
    : model
      ? "hint"
      : plan.prompt === "picture" || plan.step === 0
        ? "picture"
        : blank
          ? "gap"
          : "frame";
  const row: Attempt = {
    at: now,
    ...(match && confirmed && fit ? { source } : {}),
    kind: turn.kind,
    id: item.id,
    form: match?.form ?? "tap",
    step: goalStep(lesson, mode),
    keywordOnly: match?.keywordOnly,
    heard: match?.word ?? "",
    fit,
    onModel,
    hint: trip.hint || onModel,
    goalId: fit ? undefined : onModel ? trip.picks[trip.picks.length - 1] : turn.target,
  };
  const attempts = [...lesson.attempts, row].slice(-LIMIT);
  const after = onModel ? trip : answerTrip(trip, item.id);
  const advanced = {
    ...lesson,
    trip: after,
    attempts,
    practice: undefined,
    uncertain: undefined,
    starterGiven: undefined,
  };
  if (!fit) {
    if (onModel)
      return {
        next: {
          ...lesson,
          attempts,
          practice: { ...practice!, tries: 1, step: lowerStep(goalStep(lesson, mode)), partial: false },
        },
        result: "wrong",
        stars: 0,
      };
    return { next: advanced, result: "wrong", stars: 0 };
  }
  if (match) {
    const voted: Take = {
      word: shortName(item),
      item: item.id,
      frame: turn.kind,
      depth: spokenDepth(turn, match),
      words: match.word.split(" ").length,
      source,
      task: plan.task,
      at: now,
      goal: plan.step,
      sentence: match.form === "sentence",
      ...(probe ? { probe: true as const } : {}),
    };
    const canMeasure = mode === "auto" && confirmed;
    const growth = canMeasure ? remember(lesson.growth, voted) : lesson.growth;
    const adaptation = canMeasure && growth ? calibrate(lesson.adaptation, growth, voted) : lesson.adaptation;
    // Completing the meaning advances the story. Grammar controls only the extra star.
    return {
      next: { ...advanced, adaptation, growth },
      result: "success",
      stars: (onModel ? 0 : 1) + (complete(row) && !practice?.paid ? 1 : 0),
    };
  }
  return {
    next: {
      ...advanced,
      uncertain: lesson.uncertain || trip.misses > 0 || undefined,
      practice: { tries: 0, partial: false },
    },
    result: "model",
    stars: 1,
  };
}

/** A free request can earn one star per item per day. Repetition still previews it. */
export function makeWish(lesson: Lesson, match: Match, now: number) {
  const row: Attempt = {
    kind: "closet",
    at: now,
    id: match.item.id,
    heard: match.word,
    form: match.form,
    fit: true,
    hint: false,
    onModel: false,
  };
  const day = new Date(now).toDateString();
  const ids = lesson.claimed?.day === day ? lesson.claimed.ids : [];
  const stars = complete(row) && !ids.includes(row.id) ? 1 : 0;
  const claimed = { day, ids: stars ? [...ids, row.id] : ids };
  return { next: { ...lesson, attempts: [...lesson.attempts, row].slice(-LIMIT), claimed }, stars };
}
export function daily(attempts: Attempt[], now: Date) {
  const today = attempts.filter((e) => new Date(e.at).toDateString() === now.toDateString());
  const voice = today.filter((a) => a.form !== "tap");
  const spoken = voice.filter(complete);
  return {
    today,
    voice,
    spoken,
    first: spoken.filter((a) => !a.onModel).length,
    modeled: spoken.filter((a) => a.onModel).length,
    recalled: spoken.filter((a) => a.kind === "recall" && !a.hint).length,
    taps: today.length - voice.length,
    exact: spoken.filter(exact).length,
  };
}
export function shortSentence(row: Attempt) {
  return (
    row.kind !== "closet" &&
    complete(row) &&
    !exact(row) &&
    cleanText(lines[levelClip(row.kind, itemById(row.id)!, 1)] ?? "") === row.heard.replace(/ please$/, "")
  );
}
export function wordForAttempt(row: Attempt) {
  const head = shortName(itemById(row.id)!);
  return row.heard.split(" ").includes(head + "s") ? head + "s" : head;
}
export function lineForAttempt(row: Attempt) {
  if (row.kind === "closet") return row.id;
  const item = itemById(row.goalId ?? row.id)!;
  if (row.fit && complete(row)) {
    const actual = spokenModel(row.kind, { item, word: row.heard, form: "sentence" });
    if (actual !== undefined) return levelClip(row.kind, item, actual);
  }
  if (
    row.step !== undefined &&
    row.step > 2 &&
    row.form !== "word" &&
    lines[levelClip(row.kind, item, row.step)]
  )
    return levelClip(row.kind, item, row.step);
  if (shortSentence(row) || (row.fit && row.form === "word" && row.step !== undefined))
    return levelClip(row.kind, item, 1);
  return lineFor(row.kind, item);
}
