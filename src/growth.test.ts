import { it, describe, expect } from "vitest";
import {
  mix,
  calibrate,
  remember,
  addSound,
  localDay,
  dueForReview,
  skills,
  latest,
  needsSound,
  restoreGrowth,
  showWord,
  payRetry,
  periodStats,
  limit,
  type Take,
} from "./growth";
import {
  fresh,
  beginRound,
  advance,
  award,
  prepareTurn,
  roundOf,
  cardOf,
  recallFor,
  stageFor,
  reveal,
  unclearTurn,
  restoreGame,
  spokenRoute,
  hintStep,
  pick,
  noteAt,
  changeTime,
  type Journey,
} from "./adventure/journey";
import { matchLine } from "./adventure/speech";
import { allCards } from "./adventure/world";
import { wordDeck, reviewTake } from "./reviewWords";
import { levelClip, type Step } from "./levels";
import { loadLesson, lessonStart, answerLesson, assisted, currentTurn, goalStep } from "./lesson";
import { itemOf } from "./items";
import { begin, stories } from "./stories";
import { cleanText, interpret, shortName } from "./words";
import { lines } from "./sound";

const day = (d: number) => new Date(2026, 11, 1 + d, 12).getTime();
const take = (d: number, opts: Partial<Take> = {}): Take => ({
  at: day(d),
  word: "bridge",
  frame: "i need",
  source: "model",
  depth: 2,
  goal: 2,
  task: "practice",
  sentence: true,
  words: 4,
  ...opts,
});
const reload = (g: Journey) => restoreGame(JSON.parse(JSON.stringify(g)));
type Policy = "match" | "echo" | "short" | "word" | "unclear" | "ahead";
function tour(policy: Policy, initial: Step = 2, count = 96) {
  let j = fresh(initial);
  const levels: Step[] = [],
    goals: Step[] = [];
  for (let i = 0; i < count; i++) {
    const at = day(Math.floor(i / 24)) + i * 4000;
    if (i % 4 === 0) j = beginRound(j, Math.floor(i / 4) % 6);
    j = prepareTurn(j, "auto", at);
    if (i % 3 === 0) j = reload(j);
    const r = roundOf(j),
      card = cardOf(r),
      masked = recallFor(j, "auto"),
      goal = stageFor(j, card, "auto");
    goals.push(goal);
    if (policy === "echo" && masked) j = reveal(j);
    if (policy === "unclear") j = reload(unclearTurn(j));
    const depth =
      policy === "short"
        ? 2
        : policy === "word"
          ? 0
          : policy === "ahead"
            ? 4
            : policy === "unclear"
              ? hintStep(goal, 1)
              : goal;
    const reply = matchLine(card, card.lines[depth])!;
    const answer = award(j, goal, reply, at, masked && policy !== "echo" && policy !== "unclear");
    if (i % 4 === 3) expect(reload(answer.game)).toEqual(answer.game);
    j = advance(answer.game, "auto");
    levels.push(j.adaptation.step);
  }
  return { j, levels, goals, history: j.growth?.trials ?? [] };
}
describe("Adaptive speaking across a journey", () => {
  it("does not interpret repeating all the models as independent speech", () => {
    const x = tour("echo");
    expect(new Set(x.levels)).toEqual(new Set([2]));
    expect(x.history.some((t) => t.probe)).toBe(true);
    expect(x.history.every((t) => ["model", "hint"].includes(t.source))).toBe(true);
    expect(x.history.some((t) => t.goal > 2)).toBe(true);
  });
  it("offers a small stretch without the former 3/4 oscillation for 24 correct short sentences", () => {
    const x = tour("short", 2, 24);
    expect(x.j.seals).toEqual([5, 5, 5, 5, 5, 5, ...Array(18).fill(0)]);
    expect(x.levels).toEqual(Array(24).fill(2));
    expect(x.goals).toContain(3);
    expect(x.history.filter((t) => t.sentence)).toHaveLength(24);
  });
  it("starts with a word, reaches all five bands with aided and independent answers, and balances the mix", () => {
    const x = tour("match", 0);
    expect([...new Set(x.levels)]).toEqual([0, 1, 2, 3, 4]);
    expect(mix(x.history)).toEqual({ total: 20, practice: 12, stretch: 5, review: 3 });
    expect(x.history.some((t) => t.source === "picture")).toBe(true);
    expect(x.history.some((t) => t.source === "gap")).toBe(true);
    expect(x.history.some((t) => t.task === "review" && t.delay)).toBe(true);
    expect(x.j.adaptation.step).toBe(4);
    expect(x.goals.every((goal, i) => Math.abs(goal - (x.levels[i - 1] ?? 0)) <= 1)).toBe(true);
  });
  it("does not repeatedly raise the level for naming nouns, and offers short models immediately", () => {
    const x = tour("word", 2),
      old = tour("short", 4, 24);
    expect(x.goals[1]).toBe(1);
    expect(x.levels.slice(9).every((s) => s === 0)).toBe(true);
    expect(x.goals.slice(15)).toContain(1);
    expect(old.levels.slice(-12)).toEqual(Array(12).fill(2));
  });
  it("preserves ability on every ambiguous attempt and retry, including a reload", () => {
    const x = tour("unclear", 2, 24);
    expect(x.j.journal).toHaveLength(24);
    expect(x.history).toHaveLength(0);
    expect(x.j.journal.every((e) => e.retried && e.reply)).toBe(true);
    expect(x.j.adaptation).toEqual({ step: 2, recent: [] });
  });
  it("keeps a first word separate from the eventual two-star sentence and its pronunciation", () => {
    let j = prepareTurn(beginRound(fresh(2), 0), "auto", day(1));
    const c = cardOf(roundOf(j));
    const a = award(j, 2, matchLine(c, "bridge"), day(1));
    const b = award(a.game, 2, matchLine(c, c.lines[4]), day(1) + 1);
    expect(a.gain + b.gain).toBe(2);
    j = advance(reload(b.game), "auto");
    j = noteAt(j, day(1), { state: "close" });
    j = noteAt(j, day(1) + 1, { state: "compare", phone: "b" });
    expect(j.growth?.trials[0]).toMatchObject({
      words: 1,
      depth: 0,
      sentence: false,
      sound: { state: "close" },
    });
    expect(j.journal[0]).toMatchObject({ reply: { depth: 4 }, sound: { state: "compare" } });
    expect(reload(j)).toEqual(j);
    expect(periodStats(j.growth, day(1), 1)).toMatchObject({ count: 1, length: 1, rate: 0 });
  });
  it("hint, tap, elapsed timer and a level change between Record and Next never count as a skill win", () => {
    for (const assist of [reveal, pick, (x: Journey) => changeTime(x, 60000)]) {
      const j = assist(prepareTurn(beginRound(fresh(2), 0), "auto", day(0)));
      const c = cardOf(roundOf(j));
      const finish = advance(award(j, 2, matchLine(c, c.lines[4]), day(0)).game, "auto");
      expect(finish.adaptation).toEqual(j.adaptation);
      expect(finish.growth?.trials[0].source).toBe("hint");
    }
    const j = beginRound(fresh(2), 0),
      card = cardOf(roundOf(j));
    const fixed = award(j, 4, matchLine(card, card.lines[4]), day(0), false, 4);
    expect(advance(fixed.game, "auto").growth).toBeUndefined();
    expect(advance(fixed.game, 4).adaptation).toEqual(j.adaptation);
  });
  it("keeps the first hint across a reload and avoids testing a different spoken route", () => {
    const j = beginRound(fresh(3), 0);
    j.growth = showWord(remember(undefined, take(0)), "bridge", day(8));
    const ready = prepareTurn(reload(j), "auto", day(8));
    expect(recallFor(ready, "auto")).toBe(true);
    const before = cardOf(roundOf(ready));
    const after = advance(award(ready, 3, matchLine(before, before.lines[4]), day(8), true).game, "auto");
    expect(after.journal[0].first?.source).toBe("hint");
    expect(after.journal[0].recalled).toBeUndefined();
    expect(after.adaptation).toEqual(ready.adaptation);
    const chosen = spokenRoute(ready, "boat", 3);
    const target = cardOf(roundOf(chosen));
    expect(target.word).toBe("boat");
    const entry = advance(award(chosen, 3, matchLine(target, target.lines[3]), day(8)).game, "auto")
      .journal[0];
    expect(entry.first).toMatchObject({ task: "practice", goal: 3, word: "boat" });
    expect(entry.first?.probe).toBeUndefined();
  });
  it("an older in-progress mark retains its reward but cannot fabricate a first attempt", () => {
    const j = beginRound(fresh(3), 0);
    roundOf(j).marks = [{ goal: 2, at: day(1), reply: matchLine(cardOf(roundOf(j)), "I need a bridge.") }];
    const after = advance(reload(j), "auto");
    expect(after.journal[0].reply?.depth).toBe(2);
    expect(after.growth).toBeUndefined();
    expect(after.adaptation).toEqual(j.adaptation);
    expect(roundOf(after).cursor).toBe(1);
  });
});

describe("Recall, reporting and review", () => {
  it("schedules after 1, 3, 7 and 14 calendar days and does not accelerate for same-day repeats", () => {
    let g = remember(undefined, take(0));
    expect(dueForReview(g, day(0))).toEqual([]);
    for (const [at, delay] of [
      [1, 3],
      [4, 7],
      [11, 14],
      [25, 28],
    ]) {
      expect(dueForReview(g, day(at))).toHaveLength(1);
      const review = take(at, { source: "picture", task: "review", probe: true, reviewOnly: true });
      g = remember(g, review);
      g = remember(g, { ...review, at: day(at) + 4000 });
      expect(latest(g.trials, "bridge")?.interval).toBe(delay);
      expect(dueForReview(g, day(at) + 540000)).toHaveLength(0);
      expect(dueForReview(g, day(at + delay - 1))).toEqual([]);
    }
    expect(periodStats(g, day(11), 7)).toMatchObject({
      retrieved: 1,
      tested: 1,
      memory: 100,
      count: 0,
      length: undefined,
    });
    expect(localDay(day(1)) - localDay(day(0))).toBe(1);
  });
  it("requires an actual delayed probe, accounts for hints and bounds stored data", () => {
    let g = remember(undefined, take(0));
    expect(periodStats(g, day(7), 7).memory).toBeUndefined();
    const before = showWord(g, "bridge", day(7))!;
    const restored = restoreGrowth(JSON.parse(JSON.stringify(before)), (w) => w === "bridge");
    g = remember(restored, take(7, { task: "review", probe: true, source: "picture" }));
    expect(g.trials[1]).toMatchObject({ source: "hint", delay: 7, interval: 1 });
    expect(periodStats(g, day(8), 7)).toMatchObject({ memory: 0, free: 0, length: 4 });
    const credited = payRetry(g, g.trials[1], day(8));
    expect(dueForReview(credited, day(8))).toHaveLength(0);
    expect(dueForReview(credited, day(9))).toHaveLength(1);
    expect(credited.trials.length).toBe(2);
    expect(periodStats(credited, day(9), 1).memory).toBeUndefined();
    const long = { trials: Array(limit + 1).fill(g.trials[0]) };
    expect(remember(long, take(11)).trials).toHaveLength(limit);
    expect(
      restoreGrowth(
        {
          trials: [
            {},
            null,
            { ...g.trials[0], at: NaN },
            { ...g.trials[0], source: "guess" },
            { ...g.trials[0], frame: "1?" },
          ],
        },
        () => true,
      ),
    ).toBeUndefined();
  });
  it("distinguishes completing a supplied starter from making a sentence from a picture", () => {
    const base = remember(undefined, take(0));
    const gap = remember(base, take(7, { word: "bridge", source: "gap", probe: true }));
    const free = remember(gap, take(8, { word: "wood", source: "picture", probe: true, words: 6, depth: 3 }));
    const g = remember(free, take(8, { word: "rope", sentence: false, words: 2, depth: 1, source: "hint" }));
    expect(periodStats(g, day(8), 7)).toMatchObject({
      count: 3,
      words: 3,
      rate: 67,
      length: 4,
      free: 33,
      memory: 100,
      expanded: 1,
    });
    expect(periodStats(g, day(8), 7, 7)).toMatchObject({ count: 1, free: 0, memory: undefined });
    expect(periodStats(g, day(8), 1)).toMatchObject({ count: 2, length: 4 });
    expect(periodStats(g, day(8), 28).count).toBe(4);
    expect(skills(g.trials).retention).toBe(1);
  });
  it("suggests a repeated sound without ever changing difficulty", () => {
    const a = remember(remember(undefined, take(1)), take(2));
    const b = addSound(addSound(a, day(1), { state: "compare", phone: "b" }), day(2), {
      state: "compare",
      phone: "b",
    })!;
    expect(needsSound(b.trials, "bridge")).toBe(true);
    expect(needsSound(b.trials, "wood")).toBe(false);
    expect(skills(b.trials).sound).toBe(0);
    expect(calibrate({ step: 2, recent: ["bridge"] }, b, take(2))).toEqual(
      calibrate({ step: 2, recent: ["bridge"] }, a, take(2)),
    );
    expect(needsSound(addSound(b, day(2), { state: "close" })!.trials, "bridge")).toBe(false);
  });
  it("builds valid picture-only reviews for every adventure and each reachable wardrobe choice", () => {
    for (const c of allCards) {
      const g = remember(undefined, take(0, { word: c.word }));
      const deck = wordDeck(g, undefined, 2, 2, day(8));
      expect(deck).toHaveLength(1);
      expect(deck[0].word).toBe(c.word);
      expect(lines[deck[0].example]).toBeTruthy();
      const text = cleanText(lines[deck[0].example]);
      const r = deck[0].assess({
        text,
        confidence: 0.99,
        tokens: text.split(" ").map((word) => ({ word, conf: 0.99 })),
      })!;
      expect(r.form).toBe("sentence");
      expect(reviewTake(deck[0], r, false, day(8))).toMatchObject({
        reviewOnly: true,
        probe: true,
        source: "picture",
      });
    }
    for (const story of stories) {
      let l = { ...lessonStart(), trip: begin(story.id) };
      for (let k = 0; k < 4; k++) {
        const turn = currentTurn(l)!;
        for (const id of turn.target ? [turn.target] : turn.ids) {
          const item = itemOf(id),
            word = shortName(item);
          const g = remember(undefined, take(0, { word, item: item.id, frame: turn.kind }));
          const [card] = wordDeck(undefined, g, 2, 2, day(1));
          expect(card.item?.id).toBe(id);
          expect(card.example).toBe(levelClip(turn.kind, item, 2));
          const text = cleanText(lines[card.example]);
          const reply = card.assess({
            text,
            confidence: 1,
            tokens: text.split(" ").map((word) => ({ word, conf: 1 })),
          });
          expect(reply?.form, card.example).toBe("sentence");
        }
        const item = itemOf(turn.target ?? turn.ids[0]);
        l = answerLesson(l, item, interpret(turn.ids, shortName(item)), day(0))!.next;
      }
    }
  });
  it("preserves wardrobe progress, excludes unreliable retry, and never treats copied sentences as independent", () => {
    let l = lessonStart();
    const item = itemOf("dress-blue");
    const match = interpret(["dress-pink", "dress-blue"], "I want the blue dress")!;
    l = assisted(l, "unclear", day(0));
    l = answerLesson(l, item, match, day(0))!.next;
    expect(l.growth).toBeUndefined();
    for (let i = 0; i < 32; i++) {
      if (!currentTurn(l)) l = { ...l, trip: begin(stories[Math.floor(i / 4) % 6].id) };
      const turn = currentTurn(l)!;
      const x = itemOf(turn.target ?? turn.ids[0]);
      l = answerLesson(l, x, undefined, day(i))!.next;
      const spoken = interpret(turn.ids, lines[levelClip(turn.kind, x, goalStep(l))])!;
      l = loadLesson(JSON.parse(JSON.stringify(answerLesson(l, x, spoken, day(i) + 1)!.next)));
    }
    expect(l.growth?.trials.every((t) => t.source === "model")).toBeTruthy();
    expect(l.adaptation?.step).toBeLessThanOrEqual(2);
    expect(periodStats(l.growth, day(32), 28).free).toBe(0);
  });
});
