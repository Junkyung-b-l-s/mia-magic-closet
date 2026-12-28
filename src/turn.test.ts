import { describe, it, expect } from "vitest";
import { caption, ListeningTurn } from "./turn";
import { interpret } from "./words";

const ids = ["dress-pink", "dress-blue"];
const speech = (text: string, conf = 0.96) => ({
  text,
  result: text.split(" ").map((word) => ({ word, conf })),
});
function start(long = false) {
  const turn = new ListeningTurn(ids, long);
  turn.hear(350, 0.035, 130);
  return turn;
}

describe("One answer across breaths", () => {
  it("waits quietly, and a voice at the deadline has time to form a word", () => {
    const turn = new ListeningTurn(ids, false);
    expect(turn.due(21990)).toBe(false);
    expect(turn.due(22000)).toBe(true);
    turn.hear(21998, 0.017, 110);
    expect(turn.due(22010)).toBe(false);
    turn.segment(22400, speech("i want"));
    expect(turn.due(32300)).toBe(false);
    expect(turn.due(32400)).toBe(true);
  });
  it("replaces incomplete live guesses without logging or repeating them", () => {
    const turn = start();
    turn.partial(750, "i");
    turn.partial(900, "i want");
    turn.partial(1050, "i want the pink");
    expect(turn.text).toBe("i want the pink");
    expect(turn.result().text).toBe("");
    turn.segment(1250, speech("i want"));
    turn.partial(7000, "the blue");
    expect(turn.text).toBe("i want the blue");
    turn.segment(8900, speech("the blue dress"));
    expect(turn.text).toBe("i want the blue dress");
    expect(turn.due(11290)).toBe(false);
    expect(turn.due(11300)).toBe(true);
    expect(interpret(ids, turn.result().text)?.form).toBe("sentence");
  });
  it("allows a short choice to grow before settling, even when the decoder is delayed", () => {
    const turn = start();
    turn.segment(1300, speech("blue"));
    expect(turn.due(6490)).toBe(false);
    turn.hear(6400, 0.023, 170);
    expect(turn.due(6650)).toBe(false);
    turn.segment(7810, speech("dress please"));
    expect(turn.result().text).toBe("blue dress please");
    expect(turn.due(13010)).toBe(true);
  });
  it("starts a repeated opening once, preserving any low-confidence word that remains", () => {
    const turn = start();
    turn.segment(900, speech("i want", 0.25));
    turn.segment(3400, speech("i want the blue", 0.9));
    turn.segment(4200, speech("dress", 0.43));
    expect(turn.result()).toEqual({ text: "i want the blue dress", confidence: 0.43 });
  });
  it("keeps negation, unknown words and conflicting items across boundaries", () => {
    for (const first of ["not", "i don't want", "pink", "[unk]"]) {
      const turn = start();
      turn.segment(1000, speech(first));
      turn.segment(2700, speech("i want the blue dress"));
      expect(interpret(ids, turn.result().text)).toBeUndefined();
    }
  });
  it("supports the longer setting for both the first word and a sentence start", () => {
    const turn = start(true);
    expect(turn.due(31000)).toBe(false);
    turn.segment(31350, speech("i want"));
    expect(turn.due(46000)).toBe(false);
    turn.segment(46100, speech("a blue dress"));
    expect(turn.due(50299)).toBe(false);
    expect(turn.due(50300)).toBe(true);
  });
  it("holds through repeated breaths, with an upper bound for noisy rooms", () => {
    const turn = start();
    for (let ms = 400; ms < 65000; ms += 2000) {
      turn.hear(ms, 0.08, 80);
      expect(turn.due(ms)).toBe(false);
    }
    expect(turn.due(65000)).toBe(true);
    expect(turn.result().text).toBe("");
  });
  it("retains the final words after an empty flush and never treats silence as words", () => {
    const turn = start();
    turn.segment(950, speech("blue"));
    turn.segment(5400, { text: "" });
    expect(turn.result().text).toBe("blue");
    const quiet = new ListeningTurn(ids, false);
    quiet.segment(1200, speech("pink"));
    expect(quiet.result().text).toBe("");
  });
  it("does not put speech model markers on screen", () => {
    expect(caption("[unk]")).toBe("");
    expect(caption("can i have [unk]")).toBe("Can I have …");
    expect(caption("i want a han bok")).toBe("I want a hanbok");
  });
});
