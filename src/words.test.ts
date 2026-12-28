import { describe, it, expect } from "vitest";
import { grammar, interpret } from "./words";

describe("short answers", () => {
  const colors = ["dress-pink", "dress-blue"];
  it("accepts a word or a supported sentence", () => {
    expect(interpret(colors, "Blue!")?.item.id).toBe("dress-blue");
    expect(interpret(colors, "I want the pink dress.")?.word).toBe("i want the pink dress");
    expect(interpret(colors, "Blue, please.")?.word).toBe("blue please");
    expect(interpret(["pet-bunny", "pet-kitten"], "rabbit")?.item.id).toBe("pet-bunny");
  });
  it("does not pick when two words, a negative, unrelated speech or noise were heard", () => {
    for (const example of [
      "pink and blue",
      "Don't want blue",
      "not pink",
      "BLUEBERRY",
      "[unk]",
      "dress",
      "purple",
      "I don't know",
    ]) {
      expect(interpret(colors, example)).toBeUndefined();
    }
  });
  it("keeps unrelated speech and names out of saved vocabulary", () => {
    expect(interpret(colors, "i am Alice and i like pink")).toBeUndefined();
    expect(interpret(colors, "Alice likes pink")?.word).toBe("pink");
    expect(JSON.parse(grammar(colors))).toContain("[unk]");
  });
});
