import { it, expect } from "vitest";
import { describe, designKey, line, slots, hues, motifs, places, starter, designGrammar } from "./design";
import menu from "./designs.json";
it("design requests are limited to four safe catalogue tokens", () => {
  const match = describe("My name is Alice. I want a blue dress with moons please!").spec;
  expect(designKey(match)).toBe("pattern/dress/blue/moons/castle");
  expect(designKey(describe("Can I have a purple butterfly crown?").spec)).toBe(
    "pattern/crown/purple/butterflies/castle",
  );
  expect(designKey(describe("I want a pink forest with flowers.").spec)).toBe(
    "pattern/place/pink/flowers/forest",
  );
  expect(describe("a blue dress with rainbows").spec.motif).toBe("rainbows");
  expect(describe("I want butter").found).toBe(false);
  for (const scene of places) {
    const idea = { ...starter, slot: "place" as const, color: "orange", motif: "rainbows", scene };
    expect(describe(line(idea)).spec).toEqual(idea);
  }
  expect(describe("my name is Alice").found).toBe(false);
  expect(describe("with snow flakes", { ...starter, slot: "wings" }).spec.slot).toBe("wings");
  expect(() => designKey({ ...starter, motif: "ice?name=Jane" })).toThrow();
});
it("phrases and speech vocabulary cover all menu options", () => {
  expect(slots).toEqual(menu.slots);
  const grammar = JSON.parse(designGrammar);
  for (const token of [...slots, ...hues, ...places, ...motifs]) expect(grammar).toContain(token);
  for (const slot of slots)
    for (const color of hues)
      for (const motif of motifs) {
        const spec = { slot, color, motif, scene: "castle" };
        expect(describe(line(spec)).spec).toEqual(spec);
      }
});
