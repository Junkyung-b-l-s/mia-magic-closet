import { describe, expect, it } from "vitest";
import { charms, limit, restoreBag, type Charm } from "../charms";
import { initialState, loadState, credit, type State } from "../wardrobe";
import {
  advance,
  award,
  beginRound,
  cardOf,
  changeTime,
  currentMark,
  done,
  dragonNames,
  fresh,
  optionsFor,
  prepareTurn,
  restoreGame,
  roundOf,
  spokenRoute,
  toggleCalm,
  type Journey,
} from "./journey";
import { matchLine, listenFor } from "./speech";
import { world, rescueStart, tiles } from "./world";
import { buy, cast, extraStar, unavailable } from "./inventory";
import { cleanText } from "../words";

const restore = (g: Journey) => restoreGame(JSON.parse(JSON.stringify(g)));
const reload = (s: State) => loadState({ getItem: () => JSON.stringify(s) });
const enter = () => prepareTurn(beginRound(fresh(2), rescueStart), "auto");
const withBag = () =>
  charms.reduce((s: { stars: number } & State, c) => buy(s, c.id), { ...initialState(), stars: 27 });
let tick = 1;
function step(g: Journey, spoken: boolean, level: 0 | 2 = 2) {
  const card = cardOf(roundOf(g)),
    reply = spoken ? matchLine(card, card.lines[level]) : undefined;
  return prepareTurn(advance(award(g, level, reply, ++tick).game, "auto"), "auto");
}
function castFrom(g: Journey, id: Charm) {
  const result = cast(g, withBag(), id, 2);
  expect(result?.state.bag?.[id]).toBeUndefined();
  expect(result?.game).toBeDefined();
  return restore(result!.game);
}
describe("Rescue Valley", () => {
  it("allows each of the 72 visible choices by speech and never grants progress for a tap", () => {
    let total = 0;
    for (let i = rescueStart; i < world.length; i++) {
      let g = beginRound(fresh(2), i);
      for (let scene = 0; scene < 4; scene++) {
        const r = roundOf(g),
          options = optionsFor(r);
        expect(options).toHaveLength(3);
        expect(tiles(cardOf(r), 0, scene).sort()).toEqual(options.map((x) => x.word).sort());
        for (const c of options) {
          const session = listenFor(options, 2);
          for (const line of c.lines) {
            const text = cleanText(line);
            const result = session.assess({
              text,
              confidence: 1,
              tokens: text.split(" ").map((word) => ({ word, conf: 1 })),
            });
            expect(result?.card.action, line).toBe(c.action);
          }
          const changed = spokenRoute(g, c.word, 2);
          expect(currentMark(roundOf(changed))).toBeUndefined();
          expect(cardOf(roundOf(restore(changed))).action).toBe(c.action);
          total++;
        }
        g = step(g, true);
      }
    }
    expect(total).toBe(72);
  });
  it("keeps six hatchlings distinct, including across suspended rescues and saves", () => {
    let g = fresh(2);
    for (let i = rescueStart; i < world.length; i++) g = beginRound(g, i);
    for (let i = rescueStart; i < world.length; i++) {
      const before = g.dragons?.length ?? 0;
      g = beginRound(restore(g), i);
      for (let j = 0; j < 4; j++) g = restore(step(g, j === 1, 0));
      expect(done(roundOf(g))).toBe(true);
      expect(g.dragons).toHaveLength(before + 1);
      expect(roundOf(g).egg).toBe(g.companion);
    }
    expect(g.dragons!.slice().sort()).toEqual(dragonNames.map((_, i) => i));
    const other = g.companion!;
    const previous = g.dragonHearts![other];
    g = beginRound(g, rescueStart);
    for (let i = 0; i < 4; i++) g = restore(step(g, true));
    expect(g.dragons).toHaveLength(6);
    expect(g.companion).toBe(other);
    expect(g.dragonHearts![other]).toBe(previous + 4);
    expect(roundOf(g).hatched).toBeUndefined();
    const before = JSON.stringify(g.dragonHearts);
    g = beginRound(g, rescueStart);
    for (let i = 0; i < 4; i++) g = restore(step(g, false));
    expect(JSON.stringify(g.dragonHearts)).toBe(before);
  });
  it("cannot hatch by skipping, using only a bell, or fabricating a save", () => {
    let g = enter();
    for (let i = 0; i < 4; i++) g = step(castFrom(g, "bell"), false);
    expect(g.dragons).toBeUndefined();
    expect(g.growth).toBeUndefined();
    expect(g.journal.every((m) => !m.reply && m.helped)).toBe(true);
    const a = restore({ ...g, dragons: [-1, 1, 1, 99, 2.6], companion: 2 });
    expect(a.dragons).toEqual([1]);
    expect(a.companion).toBeUndefined();
  });
  it("migrates the saved journey from 18 to 24 without losing the current turn or balance", () => {
    const old = step(beginRound(fresh(2), 0), true);
    const g = restore({
      ...old,
      visits: old.visits.slice(0, 18),
      rounds: old.rounds.slice(0, 18),
      seals: old.seals.slice(0, 18),
    });
    expect(g.visits).toHaveLength(24);
    expect(g.journal[0].action).toBe(old.journal[0].action);
    expect(roundOf(g).cursor).toBe(1);
    expect(reload({ ...initialState(), stars: 83 }).stars).toBe(83);
    expect(reload(initialState()).bag).toBeUndefined();
  });
});
describe("Star shop", () => {
  it("buys stock and debits the same wallet, rejects invalid stock and respects the limit", () => {
    const bag = reload(withBag());
    expect(bag.stars).toBe(0);
    expect(Object.keys(bag.bag!)).toHaveLength(12);
    for (const c of charms) {
      expect(bag.bag![c.id]).toBe(1);
      expect(buy(bag, c.id)).toBe(bag);
    }
    expect(
      restoreBag({ bell: 10, breeze: -1, shield: 1.4, feather: "2", toy: 1, magnet: 0, glass: 9 }),
    ).toEqual({ glass: 9 });
    const lots = { ...initialState(), stars: 100, bag: { prism: limit } };
    expect(buy(lots, "prism")).toBe(lots);
    expect(reload({ ...lots, magnet: 99 }).magnet).toBeUndefined();
  });
  it("prevents irrelevant casts while the clock is off, at full time or after an answer", () => {
    const g = enter(),
      state = withBag();
    expect(cast(g, state, "breeze", 2)).toBeUndefined();
    expect(cast(g, state, "shuffle", 0)).toBeUndefined();
    const current = award(g, 2, undefined, 1).game;
    for (const c of charms) expect(cast(current, state, c.id, 2)).toBeUndefined();
    for (const id of ["freeze", "shield", "breeze"] as const) {
      expect(cast(toggleCalm(g), state, id, 2)).toBeUndefined();
      expect(cast(beginRound(fresh(), 1), state, id, 2)).toBeUndefined();
    }
  });
  it("doubles only spoken hearts for one rescue and preserves the selected magic on reload", () => {
    let game = enter();
    for (const id of ["berry", "shell", "carpet"] as const) {
      game = castFrom(game, id);
      expect(roundOf(game)[id]).toBe(true);
      expect(cast(game, withBag(), id, 2)).toBeUndefined();
    }
    for (const played of [true, false, true, true]) game = step(game, played);
    expect(game.dragonHearts?.[game.companion!]).toEqual(6);
    expect(advance(game, "auto")).toEqual(game);
    game = beginRound(game, rescueStart + 1);
    expect(roundOf(game).berry).toBeUndefined();
    expect(roundOf(game).shell).toBeUndefined();
    expect(roundOf(game).carpet).toBeUndefined();
    const old = beginRound(fresh(), 0);
    expect(cast(old, withBag(), "berry", 2)).toBeUndefined();
  });
  it("holds the clock for one turn, rolls back up to 20 s, rescues once at zero and then continues gently", () => {
    let g = castFrom(changeTime(enter(), 29500), "breeze");
    expect(roundOf(g).remaining).toBe(35500);
    g = castFrom(g, "shield");
    expect(cast(g, withBag(), "shield", 2)).toBeUndefined();
    g = castFrom(g, "freeze");
    expect(changeTime(g, 90000)).toBe(g);
    g = step(g, false);
    expect(roundOf(g).frozen).toBeUndefined();
    g = restore(changeTime(g, 36000));
    expect(roundOf(g)).toMatchObject({ remaining: 18000, assisted: false, shieldSaved: true });
    expect(roundOf(g).shield).toBeUndefined();
    g = restore(changeTime(g, 18000));
    expect(roundOf(g).assisted).toBe(true);
    expect(roundOf(g).cursor).toBe(1);
    expect(roundOf(step(g, true, 0)).cursor).toBe(2);
  });
  it("does not treat assisted voice turns as independent mastery or suppress credit for decoration", () => {
    for (const id of ["glass", "feather", "shuffle", "prism"] as const) {
      const g = castFrom(enter(), id),
        result = step(g, true, 0),
        last = result.journal[0];
      expect(last.reply?.form).toBe("word");
      if (id === "prism") expect(last.first).toBeDefined();
      else expect(last.helped).toBe(true);
      if (id === "feather" || id === "glass") expect(last.first).toBeUndefined();
      expect(unavailable(g, id, withBag(), 2)).not.toBe("");
    }
  });
  it("rotates the sentence exactly once and persists the same noun and variant", () => {
    const g = enter(),
      old = cardOf(roundOf(g)),
      next = castFrom(g, "shuffle"),
      c = cardOf(roundOf(next));
    expect(old.word).toBe(c.word);
    expect(old.lines[2]).not.toBe(c.lines[2]);
    expect(cast(next, withBag(), "shuffle", 2)).toBeUndefined();
    expect(restore(step(next, true)).journal[0].variant).toBe(c.variant);
  });
  it("spends one magnet charge per new success with no free credit for repeats", () => {
    let state: State = cast(enter(), withBag(), "magnet", 2)!.state;
    expect(cast(enter(), { ...state, bag: withBag().bag }, "magnet", 2)).toBeUndefined();
    for (let n = 0; n < 4; n++) {
      expect(extraStar(state, false)).toBe(state);
      state = reload(extraStar(credit(state, "", n, 2), true));
      expect(state.stars).toBe([3, 6, 9, 11][n]);
    }
    expect(state.magnet).toBeUndefined();
  });
});
