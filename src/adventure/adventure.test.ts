import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import timings from "./timings.json";
import { steps, type Step } from "../levels";
import { cleanText } from "../words";
import { ListeningTurn } from "../turn";
import { allCards, dictionary, world, lineIndex, keyOf, tiles, variantsOf, type Card } from "./world";
import { decide, listenFor, matchLine, settling, type Evidence } from "./speech";
import {
  advance,
  award,
  beginRound,
  cardOf,
  choosePath,
  currentMark,
  changeTime,
  done,
  fresh,
  merit,
  noteAt,
  optionsFor,
  pick,
  reveal,
  recallFor,
  restoreGame,
  roundOf,
  stageFor,
  toggleCalm,
  unlocked,
  usePower,
  type Journey,
} from "./journey";

let ms = 4100;
const card = (j: Journey) => cardOf(roundOf(j));
function voice(line: string, score = 0.98): Evidence {
  const text = cleanText(line);
  return { text, confidence: score, tokens: text.split(" ").map((word) => ({ word, conf: score })) };
}
function finish(j: Journey, step: Step = 2, skip = false) {
  const c = card(j);
  const reply = skip ? undefined : matchLine(c, c.lines[step]);
  return advance(award(j, stageFor(j, c, "auto"), reply, ++ms).game, "auto");
}
function complete(j: Journey, step: Step = 2) {
  for (let i = 0; i < 4; i++) j = finish(j, step);
  return j;
}
const again = (j: Journey) => restoreGame(JSON.parse(JSON.stringify(j)));
describe("Friendship Island", () => {
  it("keeps all story variants, five stages and teaching audio aligned", () => {
    expect(allCards.length).toBe(429);
    expect(dictionary.length).toBe(330);
    expect(Object.keys(lineIndex)).toHaveLength(7341);
    for (const id in lineIndex) expect(existsSync("public/mia/" + id + ".mp3"), id).toBe(true);
    for (const c of allCards.flatMap(variantsOf)) {
      expect(c.lines).toHaveLength(5);
      expect(new Set(c.lines).size).toBe(5);
      for (const step of steps) {
        const text = c.lines[step],
          reply = decide(c, voice(text));
        expect(cleanText(text).split(" ")).toContain(c.word);
        expect(reply?.depth, text).toBe(step);
        expect(lineIndex[keyOf(c, step)]).toBe(text);
        expect((timings as Record<string, number[]>)[keyOf(c, step)]).toHaveLength(text.split(" ").length);
        if (step >= 2) expect(reply?.form, text).toBe("sentence");
      }
      const t = tiles(c, 0, 0);
      expect(new Set(t).size).toBe(3);
      expect(t).toContain(c.word);
    }
  });
  it("runs both routes and all four seasonal variations with restore on every turn", () => {
    let j = fresh(2);
    const seen = new Set<string>();
    for (let run = 0; run < 4; run++)
      for (let i = 0; i < 6; i++) {
        expect(unlocked(j, i)).toBe(true);
        j = beginRound(j, i);
        for (let k = 0; k < 4; k++) {
          const r = roundOf(j),
            c = card(j);
          seen.add(c.chapter + "/" + c.action);
          expect(again(j)).toEqual(j);
          const all = optionsFor(r);
          for (const choice of all) {
            const other = choosePath(j, choice.word);
            expect(card(again(other))).toBe(choice);
            const result = listenFor(all, 2).assess(voice(choice.lines[2]));
            expect(result?.card).toBe(choice);
          }
          const { game, gain } = award(j, 2, matchLine(c, c.lines[3]), ++ms);
          expect(gain).toBe(2);
          expect(again(game)).toEqual(game);
          j = advance(again(game), "auto");
        }
        expect(done(roundOf(j))).toBe(true);
        expect(merit(roundOf(j))).toMatchObject({ perfect: true, sentences: 4, stars: 8 });
        expect(again(j)).toEqual(j);
        expect(j.seals[i]).toBe(5);
      }
    expect(seen.size).toBe(36);
    expect(j.journal.length).toBe(96);
  });
  it("changes the crossing, later clue and serving order from the child's own requests", () => {
    const j = beginRound(fresh(), 0);
    expect(card(j).word).toBe("bridge");
    const boat = choosePath(j, "boat");
    expect(roundOf(boat).route.map((v) => world[0].cards[v].word)).toEqual(["boat", "wood", "sail", "puppy"]);
    const walk = beginRound(complete(boat), 1);
    expect(card(walk).lines[2]).toBe("Let's ride in the boat.");
    const trail = choosePath(finish(walk), "tree");
    expect(card(trail).word).toBe("tree");
    const sky = beginRound(complete(trail), 2);
    let food = finish(beginRound(complete(sky), 3));
    food = choosePath(food, "carrot");
    expect(card(food).word).toBe("carrot");
    expect(card(again(food)).word).toBe("carrot");
    expect(optionsFor(roundOf(finish(food))).map((x) => x.word)).not.toContain("carrot");
    const moon = finish(beginRound(complete(food), 4));
    expect(card(moon).lines[2]).toBe("Look behind the tree.");
  });
  it("supports words first, gives a single upgrade and never pays for a repeat or tap", () => {
    let j = beginRound(fresh(2), 0);
    const spoken = (state: Journey, level: Step) =>
      award(state, 2, matchLine(card(state), card(state).lines[level]), ++ms);
    j = pick(j);
    expect(roundOf(j).marks).toHaveLength(0);
    let a = spoken(j, 0);
    expect(a.gain).toBe(1);
    a = spoken(again(a.game), 0);
    expect(a.gain).toBe(0);
    a = spoken(a.game, 2);
    expect(a.gain).toBe(1);
    a = spoken(a.game, 4);
    expect(a.gain).toBe(0);
    a = spoken(a.game, 1);
    expect(a.gain).toBe(0);
    expect(currentMark(roundOf(again(a.game)))?.reply?.depth).toBe(4);
    j = advance(a.game, "auto");
    expect(advance(j, "auto")).toBe(j);
    j = finish(j, 2, true);
    // A picked picture and a re-recording do not replace the first word.
    expect(j.adaptation.recent).toEqual([]);
    expect(j.growth?.trials).toHaveLength(1);
    expect(j.growth?.trials[0]).toMatchObject({ word: "bridge", depth: 0, source: "hint" });
    expect(j.journal[1].reply).toBeUndefined();
    j = finish(finish(j));
    expect(merit(roundOf(j))).toEqual({ sentences: 3, perfect: false, stars: 6 });
    expect(j.visits[0]).toBe(1);
    expect(award(j, 2, undefined, ++ms).game).toBe(j);
  });
  it("does not downgrade because of an assist, a partial STT result or fixed mode", () => {
    let j = beginRound(fresh(2), 0);
    j = finish(j, 0, true);
    const a = decide(card(j), {
      text: "i need some wood",
      tokens: voice("i need some wood").tokens.map((t, i) => (i ? t : { ...t, conf: 0.2 })),
      confidence: 0.2,
    });
    expect(a?.keyOnly).toBe(true);
    j = advance(award(j, 2, a, ++ms).game, "auto");
    j = advance(award(j, 2, matchLine(card(j), "rope"), ++ms).game, 2);
    expect(j.adaptation).toEqual({ step: 2, recent: [] });
    j = finish(j, 0);
    expect(j.adaptation.step).toBe(2);
    j = finish(beginRound(j, 1), 0);
    expect(j.adaptation.step).toBe(1);
  });
  it("reaches a longer model, carries knowledge to the walk and preserves it across replay", () => {
    let j = complete(beginRound(fresh(2), 0), 3);
    expect(j.adaptation.step).toBe(3);
    j = beginRound(again(j), 1);
    expect(card(j).word).toBe("bridge");
    expect(stageFor(j, card(j), "auto")).toBe(3);
    j = complete(j, 4);
    expect(j.adaptation.step).toBe(4);
    j = beginRound(again(j), 2);
    expect(stageFor(j, card(j), "auto")).toBe(4);
    j = finish(j, 4);
    expect(stageFor(j, card(j), "auto")).toBe(3);
    expect(stageFor(j, card(j), 0)).toBe(0);
  });
  it("lets an established word come back first in a new setting and reveals it on help", () => {
    const puppy = complete(beginRound(fresh(2), 0));
    const walk = beginRound(puppy, 1);
    expect(recallFor(walk, "auto")).toBe(true);
    expect(recallFor(walk, 3)).toBe(false);
    expect(recallFor(reveal(walk), "auto")).toBe(false);
    expect(recallFor(pick(walk), "auto")).toBe(false);
    const mark = award(walk, 3, matchLine(card(walk), "Bridge"), ++ms, true);
    expect(currentMark(roundOf(mark.game))?.recalled).toBe(true);
    const j = finish(again(mark.game), 3);
    expect(j.journal[j.journal.length - 1]?.recalled).toBe(true);
    expect(recallFor(j, "auto")).toBe(false);
    expect(recallFor(beginRound(complete(beginRound(fresh(2), 0), 0), 1), "auto")).toBe(false);
  });
  it("does not let an uncertain restored word contaminate future interpretations", () => {
    let j = beginRound(fresh(2), 0);
    const weak = { ...matchLine(card(j), "Bridge")!, keyOnly: true as const };
    j = again(award(j, 2, weak, ++ms).game);
    expect(currentMark(roundOf(j))?.reply?.keyOnly).toBe(true);
    expect(matchLine(card(j), "Bridge")?.keyOnly).toBeUndefined();
  });
  it("assists only when required, never times out the picnic and keeps rescued pieces", () => {
    let j = beginRound(fresh(), 0, 10000);
    expect(roundOf(j).remaining).toBe(55000);
    j = changeTime(j, 10000);
    j = usePower(j);
    expect(roundOf(j).remaining).toBe(57000);
    expect(usePower(j)).toBe(j);
    j = finish(j);
    expect(roundOf(j).remaining).toBe(64000);
    j = changeTime(j, 80000);
    expect(roundOf(again(j))).toMatchObject({ remaining: 0, assisted: true, cursor: 1, boost: true });
    j = complete(again(j));
    expect(merit(roundOf(j))).toMatchObject({ sentences: 4, perfect: false });
    expect(j.visits[0]).toBe(1);
    const t = beginRound(j, 1);
    expect(changeTime(t, 90000)).toBe(t);
    const x = beginRound(j, 0);
    expect(roundOf(x).boost).toBe(false);
    const xl = toggleCalm(toggleCalm(x));
    expect(roundOf(xl).assisted).toBe(true);
    expect(again(xl)).toEqual(xl);
    expect(reveal(xl).rounds[0]?.revealed).toBe(true);
  });
  it("keeps separate checkpoints and stable pronunciation hints", () => {
    let j = complete(beginRound(fresh(), 0));
    j = finish(beginRound(j, 1));
    const saved = j.rounds[1],
      at = j.journal[4].at;
    j = beginRound(j, 0);
    j = noteAt(j, at, { state: "close" });
    expect(j.journal[4].sound?.state).toBe("close");
    const resume = beginRound(again(j), 1);
    expect(roundOf(resume)).toEqual(saved);
    expect(card(resume).word).toBe("flower");
  });
  it("repairs nonsensical or out-of-range saves without unlocking later chapters", () => {
    const j = fresh();
    for (const data of [null, [], {}, 1, false, { __proto__: "surprise" }])
      expect(restoreGame(data)).toEqual(j);
    expect(beginRound(j, 5)).toBe(j);
    const bad = {
      ...j,
      visits: [0, 10, 0, 1],
      page: 5,
      rounds: [{ index: 0, route: [0, 1, 2, 2], cursor: 0, marks: [] }],
      journal: [{}, null, "a"],
    };
    expect(restoreGame(bad)).toEqual(j);
    const old = finish(beginRound(j, 0));
    const broken = JSON.parse(JSON.stringify(old));
    broken.rounds[0].marks[0].reply.heard = "do not bring the bridge";
    expect(roundOf(restoreGame(broken))).toBeNull();
  });
});
describe("Speak to change the scene", () => {
  it("does not grant sentence credit to a keyword, stutter, opposition, or doubtful alternate", () => {
    for (const c of allCards.flatMap(variantsOf)) {
      const session = listenFor([c], 2);
      for (const line of [
        "not " + c.word,
        "no " + c.word,
        c.word + " and " + c.word,
        c.word + " " + c.word,
        "please please " + c.word,
        "i don't need " + c.word,
        "umm",
        "[unk] " + c.word,
      ]) {
        expect(session.assess(voice(line)), line).toBeUndefined();
      }
      expect(decide(c, voice(c.lines[2], 0.4))).toBeUndefined();
      expect(decide(c, { ...voice(c.lines[2]), confidence: NaN })).toBeUndefined();
      expect(session.assess(voice(c.word))?.answer.form).toBe("word");
      expect(decide(c, { ...voice(c.word), tokens: [] })).toBeUndefined();
    }
    const orders = listenFor([world[0].cards[0], world[0].cards[4]], 2);
    expect(orders.assess(voice("I need a boat."))?.card.word).toBe("boat");
    expect(orders.assess(voice("A boat and a bridge"))).toBeUndefined();
    expect(orders.assess(voice("I need bridge"))?.answer.form).toBe("building");
    expect(orders.assess(voice("I don't need bridge"))).toBeUndefined();
    expect(orders.assess(voice("Let's build a bridge"))?.answer.form).toBe("sentence");
    expect(orders.assess(voice("bridge, please"))?.answer.form).toBe("word");
    const serving = listenFor(world[3].cards.slice(1, 4), 2);
    expect(serving.assess(voice("have i carrot"))?.answer).toMatchObject({
      heard: "carrot",
      form: "word",
      keyOnly: true,
    });
    expect(serving.assess(voice("have i no carrot"))).toBeUndefined();
    expect(serving.assess(voice("i carrot", 0.41))).toBeUndefined();
    expect(serving.assess(voice("have a carrot"))?.answer.form).toBe("sentence");
  });
  it("allows time for a second clause, also after a decoder endpoint", () => {
    const c: Card = world[0].cards[0];
    const t = new ListeningTurn([], false, (s) => settling(c, 4, s));
    t.hear(1, 0.04, 220);
    const part = (ms: number, line: string) => {
      const { text, tokens } = voice(line);
      t.segment(ms, { text, result: tokens });
    };
    part(20000, "I need");
    expect(t.due(29000)).toBe(false);
    part(29000, "a strong bridge");
    expect(t.due(34000)).toBe(false);
    part(34000, "to help puppy");
    expect(t.due(36300)).toBe(false);
    expect(t.due(36500)).toBe(true);
    expect(decide(c, { ...t.result(), tokens: t.confirmed })?.depth).toBe(4);
    const slow = new ListeningTurn([], true, (s) => settling(c, 3, s));
    expect(slow.due(31999)).toBe(false);
    slow.partial(32000, "i need");
    expect(slow.due(46990)).toBe(false);
  });
});
