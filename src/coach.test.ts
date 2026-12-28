import { it, expect } from "vitest";
import { graded } from "./coach.json";
import { patterns, tip } from "./coach";
import { ITEMS } from "./wardrobe";
import { cleanText, interpret } from "./words";
import { lines } from "./sound";
import { answerLesson, lessonStart, lineForAttempt, loadLesson } from "./lesson";
import { begin } from "./stories";

it("covers every reviewed grammar pattern with at least one actual game item", () => {
  const testItems = ["dress-blue", "pet-unicorn", "wings-butterfly", "place-beach"];
  const seen = new Set<string>();
  for (const id of testItems) {
    const item = ITEMS.find((i) => i.id === id)!;
    for (const [text, grade] of patterns(item)) {
      const match = interpret([item.id], text);
      expect(match?.form, text).toBe(grade === "complete" ? "sentence" : "building");
      expect(!!tip(item, text), text).toBe(grade !== "complete");
      seen.add(grade);
    }
  }
  expect(graded).toHaveLength(67);
  expect([...seen].sort()).toEqual([...new Set(graded.map((r) => r[2]))].sort());
});

it("keeps the correction attached to the item and accepts different correct requests", () => {
  const blue = ITEMS.find((i) => i.id === "dress-blue")!;
  expect(tip(blue, "i want blue dress")).toContain("a나 the");
  expect(tip(blue, "my dress blue")).toContain("is");
  expect(tip(blue, "i blue want")).toContain("순서");
  for (const text of ["May I have the blue dress?", "I like blue best!", "Can I pick the blue dress?"]) {
    expect(interpret(["dress-pink", "dress-blue"], text)?.form, text).toBe("sentence");
    expect(tip(blue, cleanText(text))).toBeUndefined();
  }
});

it("a well formed sentence about the other picture keeps the model of the correct one", () => {
  const answer = interpret(["pet-bunny", "pet-kitten"], "I see a kitten.")!;
  const before = { ...lessonStart(), trip: { ...begin(), picks: ["dress-pink"] } };
  const result = answerLesson(before, answer.item, answer, 2026)!;
  const row = loadLesson(JSON.parse(JSON.stringify(result.next))).attempts[0];
  expect(row.form).toBe("sentence");
  expect(row.fit).toBe(false);
  expect(lines[lineForAttempt(row)]).toBe("I see a bunny!");
  expect(result.stars).toBe(0);
});
