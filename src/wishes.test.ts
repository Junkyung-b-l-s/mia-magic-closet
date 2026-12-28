import { expect, it } from "vitest";
import { interpret } from "./words";
import { ITEMS } from "./wardrobe";
import { makeWish, lessonStart, loadLesson } from "./lesson";
const all = ITEMS.map((i) => i.id);

it("every item can be requested by its full name", () => {
  for (const item of ITEMS) {
    const text = "I want the " + item.name;
    expect(interpret(all, text), text).toMatchObject({ form: "sentence", item });
  }
});
it("declines a vague, competing or out-of-story wish", () => {
  for (const request of [
    "Rainbow!",
    "I like the star",
    "the rainbow dress and the blue dress",
    "I don't want the flower dress",
    "No thanks",
    "Gold!",
  ]) {
    expect(interpret(all, request), request).toBeUndefined();
  }
  expect(interpret(["dress-blue", "dress-pink"], "I want a blue crown")).toBeUndefined();
  expect(interpret(["crown-gold", "crown-silver"], "I want a gold dress")).toBeUndefined();
});
it("only a full request earns one daily wish bonus and never advances the story", () => {
  const time = +new Date(2026, 11, 21, 10, 0);
  const start = lessonStart();
  const short = makeWish(start, interpret(all, "rainbow dress")!, time);
  expect(short.stars).toBe(0);
  const ask = interpret(all, "May I have the rainbow dress?")!;
  const spoken = makeWish(short.next, ask, time + 5000);
  expect(spoken.stars).toBe(1);
  expect(spoken.next.trip).toBe(start.trip);
  const restored = loadLesson(spoken.next);
  expect(makeWish(restored, ask, time + 7000).stars).toBe(0);
  expect(makeWish({ ...restored, attempts: [] }, ask, time + 8000).stars).toBe(0);
  expect(makeWish(restored, ask, time + 86400000).stars).toBe(1);
});
