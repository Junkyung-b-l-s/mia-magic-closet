import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { cleanText } from "../words";
import { steps } from "../levels";
import {
  advance,
  award,
  beginRound,
  cardOf,
  fresh,
  journalCard,
  restoreGame,
  roundOf,
  unlocked,
  type Journey,
} from "./journey";
import { matchLine } from "./speech";
import { allCards, dictionary, variantsOf, world, wordArt } from "./world";

const current = (g: Journey) => cardOf(roundOf(g));
const reload = (g: Journey) => restoreGame(JSON.parse(JSON.stringify(g)));
function respond(g: Journey, at: number, skip = false) {
  const card = current(g);
  const a = award(g, 2, skip ? undefined : matchLine(card, card.lines[2]), at, false, 2);
  if (a.gain !== (skip ? 0 : 2)) throw new Error(card.action + " star mismatch");
  return advance(a.game, 2);
}

describe("More stories after the island", () => {
  it("accepts natural determiner choices and keeps missing articles as partial credit", () => {
    const ingredient = allCards.find((c) => c.action === "kitchen-mushroom")!;
    for (const text of ["Add a mushroom.", "Add the mushroom!", "Please add a mushroom."]) {
      expect(matchLine(ingredient, text)).toMatchObject({
        heard: cleanText(text),
        form: "sentence",
        depth: 2,
      });
    }
    expect(matchLine(ingredient, "Add mushroom")?.form).toBe("building");
    expect(matchLine(ingredient, "Add an mushroom")).toBeUndefined();
    expect(matchLine(ingredient, "Don't add a mushroom")).toBeUndefined();
    expect(matchLine(ingredient, "Add the mushroom twice")).toBeUndefined();
    expect(
      matchLine(
        allCards.find((c) => c.action === "studio-house")!,
        "Draw house",
      )?.form,
    ).toBe("building");
  });
  it("gives every situation four independent readings at every level above single words", () => {
    expect(new Set(Object.values(wordArt)).size).toBe(Object.keys(wordArt).length);
    const sentences = new Set<string>();
    const lexicon = JSON.parse(readFileSync("public/sounds/lexicon.json", "utf8"));
    for (const c of allCards) {
      const variants = variantsOf(c);
      for (const step of steps) {
        const texts = variants.map((v) => cleanText(v.lines[step]));
        expect(new Set(texts).size, c.action + " / " + step).toBe(step === 0 ? 1 : 4);
        if (step >= 2) texts.forEach((t) => sentences.add(t));
      }
      expect(lexicon[c.word]?.text).toBe(c.word);
      if (wordArt[c.word])
        expect(existsSync("public/tales/words/" + wordArt[c.word] + ".svg"), c.word).toBe(true);
    }
    expect(sentences.size).toBe(5148);
    expect(new Set(allCards.map((c) => c.action)).size).toBe(allCards.length);
  });
  it("cycles every version and spaces new goals in 32 complete trips", () => {
    let g = fresh(2);
    const targets: string[] = [],
      seen = new Set(),
      offered = new Set();
    let transfers = 0;
    for (let lap = 0; lap < 32; lap++) {
      for (let index = 0; index < world.length; index++) {
        g = beginRound(g, index);
        for (let scene = 0; scene < 4; scene++) {
          const c = current(g);
          if (index >= 6) {
            expect(c.scene).toBe(scene);
            expect(targets.slice(-6)).not.toContain(c.word);
            if (c.link && targets.includes(c.word)) transfers++;
          }
          targets.push(c.word);
          if (lap < 4) expect(offered.has(c.lines[2]), c.lines[2]).toBe(false);
          offered.add(c.lines[2]);
          seen.add(c);
          g = respond(g, 1000 * targets.length);
        }
      }
      if (lap === 6) expect(new Set(targets).size).toBe(dictionary.length);
    }
    expect(transfers).toBeGreaterThan(20);
    expect(offered.size).toBe(429 * 4);
    expect(seen.size).toBe(429 * 4);
    expect(g.journal.length).toBe(600);
    const restored = reload(g);
    expect(restored.exposures).toEqual(g.exposures);
    expect(restored.journal.map(journalCard)).toEqual(g.journal.map(journalCard));
    expect(restored.seals).toEqual(Array(24).fill(5));
  });
  it("keeps partial sentences on restart, even after visiting another world", () => {
    let g = fresh(2);
    expect([0, 6, 12].map((i) => unlocked(g, i))).toEqual([true, true, true]);
    expect([1, 7, 13].some((i) => unlocked(g, i))).toBe(false);
    g = respond(beginRound(g, 6), 101, true);
    const pending = current(g);
    g = respond(beginRound(g, 12), 102);
    expect(g.journal[0].reply).toBeUndefined();
    expect(g.exposures["clinic-doctor"]).toBe(1);
    g = beginRound(reload(g), 6);
    expect(current(g)).toBe(pending);
    const broken = structuredClone(g);
    broken.exposures["clinic-doctor"] = -5;
    broken.exposures["ghost"] = 6;
    broken.rounds[6]!.route.reverse();
    const restored = reload(broken);
    expect(restored.rounds[6]).toBeNull();
    expect(restored.rounds[12]?.cursor).toBe(1);
    expect(restored.exposures["clinic-doctor"]).toBeUndefined();
    expect(restored.exposures["ghost"]).toBeUndefined();
  });
  it("upgrades the six-chapter journal without replaying the first model", () => {
    let g = beginRound(fresh(2), 0);
    const old = current(g);
    for (let i = 0; i < 4; i++) g = respond(g, i + 1);
    const previous = {
      ...g,
      exposures: undefined,
      rounds: g.rounds.slice(0, 6).map((r) => (r ? { ...r, versions: undefined } : null)),
      visits: g.visits.slice(0, 6),
      seals: g.seals.slice(0, 6),
    };
    const restored = restoreGame(previous);
    expect(restored.seals[0]).toBe(5);
    expect(restored.exposures.bridge).toBe(1);
    expect(journalCard(restored.journal[0])).toBe(old);
    expect(current(beginRound(restored, 0, 0, false)).lines[2]).not.toBe(old.lines[2]);
    expect(unlocked(restored, 6)).toBe(true);
  });
});
