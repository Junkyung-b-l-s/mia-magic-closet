import {
  isStep,
  restoreAdaptation,
  lowerStep,
  nextStep,
  type Adaptation,
  type Mode,
  type Step,
} from "../levels";
import { readSound, type SoundNote } from "../phonetics";
import {
  actionCard,
  allCards,
  dictionary,
  routeFor,
  stagesInChapter,
  world,
  type Card,
  type Chapter,
  perRegion,
  versionOf,
  variantsOf,
} from "./world";
import {
  addSound,
  calibrate,
  previewed,
  planPractice,
  remember,
  restoreGrowth,
  readTake,
  standard,
  type Plan,
  type Growth,
  type Take,
  type Source,
} from "../growth";
import { cleanText } from "../words";
import { matchLine, type Reply } from "./speech";

export type Mark = {
  first?: Take;
  retried?: true;
  goal: Step;
  reply?: Reply;
  at: number;
  sound?: SoundNote;
  helped?: true;
  recalled?: true;
};
export type Round = {
  index: number;
  route: number[];
  versions?: number[];
  marks: Mark[];
  cursor: number;
  remaining: number;
  capacity: number;
  assisted: boolean;
  boost: boolean;
  picked?: true;
  revealed?: true;
  offer?: Plan;
  unclear?: true;
  egg?: number;
  hatched?: true;
  frozen?: true;
  shield?: true;
  shieldSaved?: true;
  shortSpell?: true;
  spotlight?: true;
  prism?: true;
  shell?: true;
  carpet?: true;
  berry?: true;
  shuffled?: true;
  friendHelp?: true;
};
export type JournalEntry = Mark & { index: number; action: string; variant?: number };
export const journalCard = (entry: JournalEntry) =>
  versionOf(actionCard(world[entry.index], entry.action)!, entry.variant);
const journalLimit = 600;
export type Journey = {
  adaptation: Adaptation;
  growth?: Growth;
  visits: number[];
  // How often each action appeared, not a skill score. Includes skips.
  exposures: Record<string, number>;
  seals: number[];
  rounds: (Round | null)[];
  page: number;
  journal: JournalEntry[];
  crossedByBoat: boolean;
  flowerTrail: boolean | null;
  calm: boolean;
  dragons?: number[];
  dragonHearts?: number[];
  companion?: number;
};
export const STORE = "adventure.v1";
export const duration = 45000;
export const interval = 250;
export function fresh(step: Step = 1): Journey {
  return {
    adaptation: { step, recent: [] },
    exposures: {},
    visits: world.map(() => 0),
    seals: world.map(() => 0),
    rounds: world.map(() => null),
    journal: [],
    page: 0,
    crossedByBoat: false,
    flowerTrail: null,
    calm: false,
  };
}
const replace = <T>(a: T[], idx: number, v: T) => a.map((prev, i) => (idx === i ? v : prev));
export const unlocked = (game: Journey, index: number) =>
  index >= 0 &&
  index < world.length &&
  Number.isInteger(index) &&
  (!!world[index].rescue || game.visits.slice(index - (index % perRegion), index).every((n) => n > 0));
export const roundOf = (game: Journey) => game.rounds[game.page]!;
export const cardAt = (round: Round, id: number) =>
  versionOf(world[round.index].cards[id], round.versions?.[id]);
export const cardOf = (round: Round) => cardAt(round, round.route[Math.min(round.cursor, 3)]);
// Choose one action per story beat. Prefer the least used props. Introduce
// one familiar word in a different context on a spaced visit, and let even
// a child who skips practice reach every prop in the deck.
function nextRoute(game: Journey, ch: Chapter, count: number, boat: boolean) {
  if (!ch.scenes) return routeFor(ch, count, boat);
  const recent = new Set(game.journal.slice(-6).map((e) => journalCard(e).word));
  const known = new Set(
    game.journal
      .filter((e) => !!e.reply && !e.reply.keyOnly && world[e.index] !== ch)
      .map((e) => journalCard(e).word),
  );
  const first = world.indexOf(ch);
  const handoff = (count + first) % stagesInChapter;
  return ch.scenes.map((_, i) => {
    const bank = ch.cards.filter((c) => c.scene === i);
    const uses = (c: Card) => game.exposures[c.action] ?? 0;
    const spaced = bank.filter((c) => !recent.has(c.word));
    const options = spaced.length ? spaced : bank;
    const fewest = Math.min(...options.map(uses));
    const fresh = options.filter((c) => uses(c) === fewest);
    const transfer = fresh.find((c) => c.link && i === handoff && known.has(c.word));
    const best = transfer ?? fresh.find((c) => !c.link) ?? fresh[0];
    return ch.cards.indexOf(best);
  });
}
function variations(game: Journey, ch: Chapter) {
  // Round checkpoints include every available choice, so switching a route
  // or reloading never rerolls the example. Stagger sentence patterns across
  // a chapter, cycle by actual encounters rather than global visit count.
  return ch.cards.map(
    (c, i) =>
      ((game.exposures[c.action] ?? 0) + (c.scene === undefined ? 0 : c.scene + i)) % variantsOf(c).length,
  );
}
export const done = (round: Round) => round.cursor >= stagesInChapter;
export const currentMark = (round: Round): Mark | undefined => round.marks[round.cursor];
export function updateRound(game: Journey, r: Round): Journey {
  return { ...game, rounds: replace(game.rounds, r.index, r) };
}
export const dragonNames = ["Mango", "Plum", "Mochi", "Pepper", "Mint", "Sunny"];
export const milestones = [8, 20, 36] as const;
export const dragonLevel = (hearts: number) => milestones.filter((n) => hearts >= n).length;
export function fullNest(game: Journey) {
  return game.dragons?.length === dragonNames.length;
}
function surprise(game: Journey) {
  if (fullNest(game) && game.companion !== undefined) return game.companion;
  const all = dragonNames.map((_, i) => i);
  const missing = all.filter((i) => !game.dragons?.includes(i));
  const options = missing.length ? missing : all.filter((i) => i !== game.companion);
  return options[Math.floor(Math.random() * options.length)];
}
export function beginRound(game: Journey, index: number, bonus = 0, branch?: boolean) {
  if (!unlocked(game, index)) return game;
  const ch = world[index],
    prior = game.rounds[index];
  if (prior && !done(prior)) return { ...game, page: index };
  const count = game.visits[index];
  const boat = index === 0 ? (branch ?? count % 2 === 1) : game.crossedByBoat;
  const capacity = duration + Math.max(0, Math.min(15000, bonus));
  const route = nextRoute(game, ch, count, boat);
  if (ch.id === "moon" && game.flowerTrail !== null) {
    route[1] = game.flowerTrail ? 5 : 1;
    route[2] = 2;
  }
  const round: Round = {
    ...(ch.rescue ? { egg: surprise(game) } : {}),
    index,
    cursor: 0,
    route,
    versions: variations(game, ch),
    marks: [],
    capacity,
    remaining: capacity,
    assisted: game.calm && ch.timed,
    boost: false,
  };
  return updateRound({ ...game, page: index }, round);
}
export function frameOf(card: Card) {
  // Only common starters carry across nouns. Do not assume knowing a noun
  // means the child knows an unrelated action involving it.
  const line = cleanText(card.lines[2]);
  return (
    /^(i need|we need|i see|i found|let's|have|look|come|i can|we can) /.exec(line)?.[1] ??
    card.action.replace(/-/g, " ")
  );
}
export function planFor(game: Journey, card: Card, mode: Mode, now = Date.now()): Plan {
  if (mode !== "auto") return standard(mode);
  const r = roundOf(game);
  if (r?.offer && cardOf(r) === card) return r.offer;
  // A hard-to-hear turn is a reason to offer a shorter model next time.
  // Do not change the stored level or mark it as an independent response.
  const last = game.journal[game.journal.length - 1];
  if (last && (last.reply?.keyOnly || (!last.reply && last.retried))) {
    const two = game.journal[game.journal.length - 2];
    const again = two && (two.reply?.keyOnly || (!two.reply && two.retried));
    return standard(again ? 0 : lowerStep(last.goal));
  }
  const old = game.journal.filter(
    (e) => e.reply && !e.reply.keyOnly && actionCard(world[e.index], e.action)?.word === card.word,
  );
  const transfer = old.some((e) => e.index !== r?.index && e.reply?.form === "sentence" && !e.helped);
  const hasProbe =
    r && (r.marks.filter((m) => m.first?.probe).length >= 2 || r.marks[r.cursor - 1]?.first?.probe);
  const reviewed = r?.marks.some((m) => m.first?.task === "review");
  return planPractice(
    game.adaptation,
    game.growth,
    {
      word: card.word,
      frame: frameOf(card),
      seen: !!old.length,
      transfer,
      reviewed,
      probeAllowed: !hasProbe && !(r?.assisted && !game.calm),
    },
    now,
  );
}
export const stageFor = (game: Journey, card: Card, mode: Mode) => planFor(game, card, mode).step;
// Freeze the task on entry, including across pause, midnight and app restarts.
export function prepareTurn(game: Journey, mode: Mode, now = Date.now()): Journey {
  const r = roundOf(game);
  if (!r || done(r) || currentMark(r) || mode !== "auto" || r.offer) return game;
  return updateRound(game, { ...r, offer: planFor(game, cardOf(r), mode, now) });
}
export function recallFor(game: Journey, mode: Mode) {
  const r = roundOf(game);
  return (
    !!r &&
    mode === "auto" &&
    !done(r) &&
    !currentMark(r) &&
    !r.picked &&
    !r.revealed &&
    !r.unclear &&
    !r.shortSpell &&
    !r.spotlight &&
    (!r.assisted || game.calm) &&
    planFor(game, cardOf(r), mode).prompt !== "model"
  );
}
export function unclearTurn(game: Journey): Journey {
  const r = roundOf(game);
  if (!r || done(r) || currentMark(r) || r.unclear) return game;
  return updateRound(game, { ...r, unclear: true, revealed: true });
}
export const hintStep = (base: Step, attempts: number) =>
  attempts > 1 ? 0 : attempts ? lowerStep(base) : base;
export const upgrade = (mark: Mark): Step =>
  mark.reply?.form === "sentence" ? nextStep(mark.reply.depth) : 2;
export function changeTime(game: Journey, elapsed: number) {
  const r = roundOf(game);
  if (
    !r ||
    r.assisted ||
    r.frozen ||
    done(r) ||
    currentMark(r) ||
    !world[r.index].timed ||
    game.calm ||
    elapsed <= 0 ||
    !Number.isFinite(elapsed)
  )
    return game;
  const remaining = Math.max(0, r.remaining - elapsed);
  if (!remaining && r.shield)
    return updateRound(game, { ...r, remaining: 18000, shield: undefined, shieldSaved: true });
  return updateRound(game, { ...r, remaining, assisted: !remaining });
}
export function toggleCalm(game: Journey): Journey {
  const calm = !game.calm;
  // A safety net lasts for this rescue. Turning the clock back on is for the next one.
  return {
    ...game,
    calm,
    rounds: calm
      ? game.rounds.map((r) => (r && !done(r) && world[r.index].timed ? { ...r, assisted: true } : r))
      : game.rounds,
  };
}
export function usePower(game: Journey) {
  const r = roundOf(game);
  if (!r || r.boost || done(r) || currentMark(r)) return game;
  return updateRound(game, {
    ...r,
    boost: true,
    capacity: r.assisted ? r.capacity : r.capacity + 12000,
    remaining: r.assisted ? r.remaining : r.remaining + 12000,
    revealed: true,
  });
}
export function reveal(game: Journey) {
  const r = roundOf(game);
  return !r || done(r) || r.revealed ? game : updateRound(game, { ...r, revealed: true });
}
// Some moments are genuine choices. The spoken answer can choose a route or a
// picnic guest without a preceding tap. Consequences carry to later chapters.
export function optionsFor(r: Round): Card[] {
  const ch = world[r.index],
    base = cardOf(r);
  if (done(r) || currentMark(r)) return [base];
  if (ch.rescue)
    return [
      base,
      ...ch.cards.flatMap((c, i) => (c.scene === r.cursor && c.word !== base.word ? [cardAt(r, i)] : [])),
    ];
  let choices: number[] = [];
  switch (ch.id) {
    case "river":
      if (!r.cursor) choices = [0, 4];
      break;
    case "trail":
      if (r.cursor === 1) choices = [1, 5];
      break;
    case "picnic":
      if (r.cursor > 0) choices = r.route.slice(r.cursor);
      break;
    case "bloom":
      if (r.cursor === 1) choices = [1, 4];
      else if (r.cursor === 2) choices = [2, 5];
      break;
  }
  return [base, ...choices.map((id) => cardAt(r, id)).filter((x) => x !== base)];
}
export function choosePath(game: Journey, word: string) {
  const r = roundOf(game);
  if (!r || done(r) || currentMark(r)) return game;
  const card = optionsFor(r).find((c) => c.word === word);
  if (!card || card === cardOf(r)) return game;
  const chapter = world[r.index],
    id = chapter.cards.indexOf(versionOf(card)),
    route = r.route.slice();
  if (chapter.id === "river")
    return updateRound(game, {
      ...r,
      offer: undefined,
      route: routeFor(chapter, game.visits[0], word === "boat"),
    });
  const previous = route.indexOf(id);
  if (previous >= 0) route[previous] = route[r.cursor];
  route[r.cursor] = id;
  return updateRound(game, { ...r, offer: undefined, route });
}
// Saying "boat" at a bridge prompt does not test recall of either noun.
// Keep the actual difficulty that was presented when recording a free choice.
export function spokenRoute(game: Journey, word: string, step: Step) {
  const next = choosePath(game, word);
  if (next === game) return game;
  return updateRound(next, { ...roundOf(next), offer: standard(step) });
}
export function pick(game: Journey) {
  const r = roundOf(game);
  return !r || done(r) || r.picked || currentMark(r) ? game : updateRound(game, { ...r, picked: true });
}
export function worth(mark?: Mark) {
  return !mark?.reply ? 0 : mark.reply.form === "sentence" ? 2 : 1;
}
export function merit(r: Round) {
  const sentences = r.marks.filter((m) => m.reply?.form === "sentence").length;
  const perfect = sentences === 4 && !r.assisted;
  return { sentences, perfect, stars: r.marks.reduce((n, m) => n + worth(m), 0) };
}
export function award(
  game: Journey,
  goal: Step,
  answer: Reply | undefined,
  at: number,
  recalled = false,
  mode: Mode = "auto",
) {
  const r = roundOf(game);
  if (!r || done(r)) return { game, gain: 0 };
  const last = currentMark(r);
  const card = cardOf(r);
  const offer = r.offer ?? standard(goal);
  const assisted =
    r.picked ||
    r.revealed ||
    r.shortSpell ||
    r.spotlight ||
    (r.assisted && !game.calm) ||
    previewed(game.growth, card.word, at);
  const blind = recalled && !assisted && !r.unclear;
  const source: Source = assisted
    ? "hint"
    : blind
      ? offer.prompt === "picture"
        ? "picture"
        : "gap"
      : "model";
  // A second take can earn a star, but cannot replace the first take's
  // learning evidence. Nothing is inferred from a pre-update saved mark.
  const first: Take | undefined = last
    ? last.first
    : answer &&
        mode === "auto" &&
        !answer.keyOnly &&
        !r.unclear &&
        !r.shortSpell &&
        !r.spotlight &&
        !r.friendHelp
      ? {
          at,
          word: card.word,
          frame: frameOf(card),
          depth: answer.depth,
          words: answer.heard.split(" ").length,
          sentence: answer.form === "sentence",
          source,
          task: offer.task,
          goal,
          ...(offer.prompt !== "model" || blind ? { probe: true as const } : {}),
        }
      : undefined;
  const mark: Mark = {
    ...(first ? { first } : {}),
    ...(last?.retried || r.unclear ? { retried: true as const } : {}),
    goal: last?.goal ?? goal,
    at,
    reply: answer,
    ...(last?.recalled || (!last && blind && answer && !answer.keyOnly) ? { recalled: true as const } : {}),
    ...(last?.helped || assisted || r.unclear || !answer || answer.keyOnly ? { helped: true as const } : {}),
  };
  const gain = worth(mark) - worth(last);
  if (
    last &&
    (gain < 0 ||
      (gain === 0 && (!answer || (last.reply && !last.reply.keyOnly && last.reply.depth >= answer.depth))))
  )
    return { game, gain: 0 };
  const marks = [...r.marks.slice(0, r.cursor), mark];
  const extra = answer?.form === "sentence" && gain > 0 && !r.assisted ? 7000 : 0;
  const next = { ...r, remaining: Math.min(r.capacity, r.remaining + extra), marks };
  return { game: updateRound(game, next), gain };
}
export function noteAt(game: Journey, at: number, sound: SoundNote) {
  const r = roundOf(game);
  if (!r) return game;
  const annotate = <T extends Mark>(m: T) => {
    if (m.at !== at && m.first?.at !== at) return m;
    return {
      ...m,
      ...(m.at === at && m.reply ? { sound } : {}),
      ...(m.first?.at === at ? { first: { ...m.first, sound } } : {}),
    };
  };
  return updateRound(
    { ...game, growth: addSound(game.growth, at, sound), journal: game.journal.map(annotate) },
    { ...r, marks: r.marks.map(annotate) },
  );
}
export const heartReward = (r: Round) => r.marks.filter((m) => m.reply).length * (r.berry ? 2 : 1);
export function advance(game: Journey, mode: Mode) {
  const r = roundOf(game);
  if (!r || done(r) || !currentMark(r)) return game;
  const mark = currentMark(r)!,
    card = cardOf(r);
  const first = mode === "auto" ? mark.first : undefined;
  const growth = first ? remember(game.growth, first) : game.growth;
  const adaptation =
    first && growth ? (calibrate(game.adaptation, growth, first) ?? game.adaptation) : game.adaptation;
  const entry = {
    ...mark,
    index: r.index,
    action: card.action,
    ...(card.variant ? { variant: card.variant } : {}),
  };
  const exposures = {
    ...game.exposures,
    [card.action]: Math.min(999999, (game.exposures[card.action] ?? 0) + 1),
  };
  const next: Round = {
    ...r,
    cursor: r.cursor + 1,
    frozen: undefined,
    spotlight: undefined,
    shuffled: undefined,
    friendHelp: undefined,
    offer: undefined,
    unclear: undefined,
    picked: undefined,
    revealed: undefined,
  };
  let updated = updateRound(
    { ...game, growth, adaptation, exposures, journal: [...game.journal, entry].slice(-journalLimit) },
    next,
  );
  if (done(next)) {
    const { sentences, perfect } = merit(next);
    const count = game.visits[r.index];
    const hearts = heartReward(next);
    if (next.egg !== undefined && hearts) {
      // A child may have started several rescues before finishing one.
      // Until the nest is full give a new friend. Then grow the chosen one.
      const chosen = fullNest(updated)
        ? (updated.companion ?? next.egg)
        : updated.dragons?.includes(next.egg)
          ? surprise(updated)
          : next.egg;
      const hatched = !updated.dragons?.includes(chosen);
      const dragonHearts = dragonNames.map((_, i) =>
        Math.min(999999, (updated.dragonHearts?.[i] ?? 0) + (i === chosen ? hearts : 0)),
      );
      updated = updateRound(
        {
          ...updated,
          dragons: [...new Set([...(updated.dragons ?? []), chosen])],
          companion: chosen,
          dragonHearts,
        },
        { ...next, egg: chosen, ...(hatched ? { hatched: true as const } : {}) },
      );
    }
    updated = {
      ...updated,
      visits: replace(game.visits, r.index, Math.min(999999, count + 1)),
      seals: replace(game.seals, r.index, Math.max(game.seals[r.index], perfect ? 5 : sentences)),
      crossedByBoat: r.index === 0 ? r.route[0] === 4 : game.crossedByBoat,
      flowerTrail: r.index === 1 ? r.route[1] === 1 : game.flowerTrail,
    };
  }
  return updated;
}

const natural = (n: unknown, max: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max;
function restoreMark(m: Partial<Mark> | null, card: Card): Mark | undefined {
  if (!m || !isStep(m.goal) || !Number.isSafeInteger(m.at) || m.at! < 0) return;
  const a = m.reply;
  const reply = typeof a?.heard === "string" && a.heard.length < 120 ? matchLine(card, a.heard) : undefined;
  if (a && !reply) return;
  if (reply && a?.keyOnly) {
    if (reply.form !== "word" && a.approx !== true) return;
    reply.keyOnly = true;
    if (a.approx === true) reply.approx = true;
  }
  const first = readTake(m.first, (w) => w === card.word);
  return {
    ...(first && reply && !reply.keyOnly && first.at <= m.at! ? { first } : {}),
    ...(m.retried === true ? { retried: true as const } : {}),
    goal: m.goal,
    at: m.at!,
    reply,
    sound: reply && !reply.keyOnly ? readSound(m.sound) : undefined,
    ...(m.recalled === true && reply && !reply.keyOnly ? { recalled: true as const } : {}),
    ...(m.helped || !reply || reply.keyOnly ? { helped: true as const } : {}),
  };
}
function restoreRound(
  input: Round | null | undefined,
  ch: Chapter,
  index: number,
  visits: number,
  calm: boolean,
): Round | null {
  if (
    !input ||
    input.index !== index ||
    !natural(input.cursor, 4) ||
    !Array.isArray(input.route) ||
    input.route.length !== 4 ||
    !input.route.every((n) => natural(n, ch.cards.length - 1)) ||
    !Array.isArray(input.marks) ||
    input.marks.length < input.cursor ||
    input.marks.length > Math.min(input.cursor + 1, 4)
  )
    return null;
  const visit = visits - Number(done(input));
  if (visit < 0) return null;
  const standard = routeFor(ch, visit, input.route[0] === 4);
  const route = input.route.slice();
  const allowed = () => {
    if (ch.scenes) return route.every((id, i) => ch.cards[id].scene === i);
    if (ch.id === "picnic")
      return route[0] === 0 && route.slice().sort().join() === standard.slice().sort().join();
    if (ch.id === "moon")
      return (
        route[0] === standard[0] && route[3] === 3 && ["1,2", "2,5", "5,2"].includes(route.slice(1, 3).join())
      );
    if (ch.id === "trail")
      return route[0] === standard[0] && [1, 5].includes(route[1]) && route[2] === 2 && route[3] === 3;
    if (ch.id === "bloom")
      return route[0] === 0 && [1, 4].includes(route[1]) && [2, 5].includes(route[2]) && route[3] === 3;
    return standard.every((v, i) => v === route[i]);
  };
  if (!allowed()) return null;
  const versions = ch.cards.map((_, i) => {
    const choice = input.versions?.[i];
    return natural(choice, 3) ? choice : 0;
  });
  const marks: Mark[] = [];
  for (const [i, m] of input.marks.entries()) {
    const restored = restoreMark(m, versionOf(ch.cards[route[i]], versions[route[i]]));
    if (!restored) return null;
    marks.push(restored);
  }
  const capacity = natural(input.capacity, 72000) && input.capacity >= duration ? input.capacity : duration;
  const remaining = natural(input.remaining, capacity) ? input.remaining : 0;
  const assisted = ch.timed && (input.assisted === true || remaining === 0 || (calm && !done(input)));
  return {
    index,
    cursor: input.cursor,
    route,
    versions,
    marks,
    remaining,
    capacity,
    assisted,
    boost: input.boost === true,
    ...(ch.rescue && natural(input.egg, dragonNames.length - 1) ? { egg: input.egg } : {}),
    ...(ch.rescue && input.hatched === true && done(input) ? { hatched: true as const } : {}),
    ...(input.frozen === true && ch.timed && !assisted ? { frozen: true as const } : {}),
    ...(input.shield === true && ch.timed && !assisted ? { shield: true as const } : {}),
    ...(input.shieldSaved === true ? { shieldSaved: true as const } : {}),
    ...(input.shortSpell === true ? { shortSpell: true as const } : {}),
    ...(input.prism === true ? { prism: true as const } : {}),
    ...(input.carpet === true ? { carpet: true as const } : {}),
    ...(input.shell === true ? { shell: true as const } : {}),
    ...(input.berry === true && ch.rescue ? { berry: true as const } : {}),
    ...(input.shuffled === true ? { shuffled: true as const } : {}),
    ...(input.spotlight === true ? { spotlight: true as const } : {}),
    ...(input.friendHelp === true ? { friendHelp: true as const } : {}),
    ...(input.offer &&
    isStep(input.offer.step) &&
    ["practice", "stretch", "review"].includes(input.offer.task) &&
    ["model", "picture", "gap"].includes(input.offer.prompt)
      ? { offer: { step: input.offer.step, task: input.offer.task, prompt: input.offer.prompt } }
      : {}),
    ...(input.unclear === true ? { unclear: true as const } : {}),
    ...(input.picked === true ? { picked: true as const } : {}),
    ...(input.revealed === true ? { revealed: true as const } : {}),
  };
}
export function restoreGame(input: unknown, initial: Step = 1): Journey {
  const data = input as Partial<Journey> | null;
  const game = fresh(initial);
  if (!data || typeof data !== "object") return game;
  game.adaptation =
    restoreAdaptation(data.adaptation, (word) => dictionary.includes(word)) ?? game.adaptation;
  game.growth = restoreGrowth(data.growth, (w) => dictionary.includes(w));
  game.calm = data.calm === true;
  if (Array.isArray(data.dragons)) {
    game.dragons = [...new Set(data.dragons.filter((n) => natural(n, dragonNames.length - 1)))];
    if (Array.isArray(data.dragonHearts)) {
      game.dragonHearts = dragonNames.map((_, i) => {
        const n = data.dragonHearts?.[i];
        return game.dragons!.includes(i) && natural(n, 999999) ? n : 0;
      });
    }
    if (data.companion !== undefined && game.dragons.includes(data.companion))
      game.companion = data.companion;
  }
  for (const [i, ch] of world.entries()) {
    if (!unlocked(game, i)) continue;
    const count = data.visits?.[i],
      best = data.seals?.[i];
    if (natural(count, 999999)) game.visits[i] = count;
    if (count && natural(best, 5)) game.seals[i] = best;
    game.rounds[i] = restoreRound(data.rounds?.[i], ch, i, game.visits[i], game.calm);
  }
  if (natural(data.page, world.length - 1) && unlocked(game, data.page)) game.page = data.page;
  game.flowerTrail = game.visits[1] && typeof data.flowerTrail === "boolean" ? data.flowerTrail : null;
  game.crossedByBoat = game.visits[0] > 0 && data.crossedByBoat === true;
  const current = !!data.exposures && typeof data.exposures === "object" && !Array.isArray(data.exposures);
  if (current)
    for (const card of allCards) {
      const n = data.exposures?.[card.action];
      if (n && natural(n, 999999)) game.exposures[card.action] = n;
    }
  if (Array.isArray(data.journal)) {
    for (const entry of data.journal.slice(-journalLimit)) {
      if (!entry || !unlocked(game, entry.index)) continue;
      const card = actionCard(world[entry.index], entry.action);
      const mark = card && restoreMark(entry, card);
      if (mark) {
        if (!current) game.exposures[entry.action] = (game.exposures[entry.action] ?? 0) + 1;
        game.journal.push({
          ...mark,
          index: entry.index,
          action: entry.action,
          ...(natural(entry.variant, 3) && entry.variant ? { variant: entry.variant } : {}),
        });
      }
    }
  }
  return game;
}
