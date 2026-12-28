import { expect, it } from "vitest";
import {
  answerLesson,
  daily,
  exact,
  lessonStart,
  loadLesson,
  promptLine,
  missingWord,
  withStarter,
} from "./lesson";
import { ITEMS } from "./wardrobe";
import { interpret } from "./words";

const ids = ["dress-pink", "dress-blue"];
const blue = ITEMS.find((i) => i.id === ids[1])!;
const talk = (s: string) => interpret(ids, s)!;
const now = Date.now();

it("a word moves on immediately, and an optional sentence can add just one bonus", () => {
  const a = answerLesson(lessonStart(), blue, talk("blue"), now)!;
  expect(a.stars).toBe(1);
  expect(a.result).toBe("success");
  expect(promptLine(a.next)).toBeUndefined();
  expect(a.next.trip.picks).toEqual(["dress-blue"]);
  const extra = { ...a.next, practice: { tries: 0, partial: false, step: 1 as const, extra: true } };
  expect(promptLine(extra)?.text).toBe("I want blue.");
  const b = answerLesson(extra, blue, talk("blue please"), now + 1)!;
  expect(b.result).toBe("success");
  expect(b.stars).toBe(0);
  expect(b.next.practice).toBeUndefined();
  const c = answerLesson(extra, blue, talk("I want the blue dress"), now + 2)!;
  expect(c.stars).toBe(1);
  expect(c.next.practice).toBeUndefined();
  expect(c.next.adaptation).toEqual(a.next.adaptation);
  expect(answerLesson(c.next, blue, talk("I want blue"), now + 3)).toBeUndefined();
  expect(daily(c.next.attempts, new Date(now))).toMatchObject({ modeled: 1, first: 0, exact: 1, taps: 0 });
});
it("a direct alternative skips imitation, and stays separate from an exact repeat", () => {
  const a = answerLesson(lessonStart(), blue, talk("I want blue"), now)!;
  expect(a.stars).toBe(2);
  expect(a.result).toBe("success");
  expect(exact(a.next.attempts[0])).toBe(false);
  expect(a.next.practice).toBeUndefined();
  expect(daily(a.next.attempts, new Date(now))).toMatchObject({ modeled: 0, first: 1, exact: 0, taps: 0 });
});
it("does not award a bonus for the wrong word, incomplete sentence, or touch", () => {
  let lesson = answerLesson(lessonStart(), blue, undefined, now)!.next;
  const pink = talk("I want the pink dress.");
  let r = answerLesson(lesson, pink.item, pink, now)!;
  expect(r.stars).toBe(0);
  lesson = r.next;
  r = answerLesson(lesson, blue, talk("I want blue dress"), now)!;
  expect(r.stars).toBe(0);
  expect(daily(r.next.attempts, new Date(now)).spoken).toHaveLength(0);
  expect(daily(r.next.attempts, new Date(now)).taps).toBe(1);
  expect(loadLesson(JSON.parse(JSON.stringify(r.next)))).toEqual(r.next);
});
it("starts with one word on touch and accepts it even when a full sentence was shown", () => {
  const b = answerLesson(lessonStart(), blue, undefined, now)!;
  expect(promptLine(b.next)?.text).toBe("Blue!");
  expect(promptLine(b.next, 1)?.text).toBe("I want blue.");
  expect(promptLine(b.next, 2)?.text).toBe("I want the blue dress.");
  const c = answerLesson(b.next, blue, talk("blue"), now + 1, 2)!;
  expect(c.next.practice).toBeUndefined();
  expect(c.stars).toBe(0);
});
it("keeps non-today entries out of today, even across a date boundary", () => {
  const a = answerLesson(lessonStart(), blue, talk("I like blue."), +new Date(2026, 10, 8, 23, 59))!;
  expect(daily(a.next.attempts, new Date(2026, 10, 9)).voice).toHaveLength(0);
});
it("a spoken cue fades after a complete answer without taking away a new frame", () => {
  const start = lessonStart();
  expect(withStarter(start, ["pink-blue"])).toEqual(["pink-blue", "starter-want"]);
  const { next } = answerLesson(start, blue, talk("I want the blue dress."), now)!;
  expect(withStarter(next, ["find-bunny"])).toEqual(["find-bunny", "starter-see"]);
  expect(withStarter({ ...start, attempts: next.attempts }, ["pink-blue"])).toEqual(["pink-blue"]);
  const recall = { ...next, trip: { ...next.trip, picks: ["dress-blue", "pet-bunny", "wand-heart"] } };
  expect(withStarter(recall, ["hide", "remember-color"])).toEqual(["hide", "remember-color"]);
});
it("underlines a single missing word only when every other word aligns", () => {
  const { next } = answerLesson(lessonStart(), blue, talk("I want blue dress"), now)!;
  const row = next.attempts[0];
  expect(missingWord("I want the blue dress.", row)).toBe(2);
  expect(missingWord("I like the blue dress.", row)).toBe(-1);
  expect(missingWord("I want the blue dress.", { ...row, fit: false })).toBe(-1);
});
