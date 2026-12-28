import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MicLevel } from "../mic";
import { lowerVoice, ratio } from "../secondListen";
import { ListeningTurn } from "../turn";
import { narrationRate, lines } from "../sound";
import { allCards, world } from "./world";
import units from "./phonics.json" with { type: "json" };
import { listenFor, decide, type Evidence } from "./speech";
import { advance, award, beginRound, fresh, restoreGame, roundOf, prepareTurn, currentMark } from "./journey";

const input = (text: string, score = 0.98): Evidence => ({
  text,
  confidence: score,
  tokens: text.split(" ").map((word) => ({ word, conf: score })),
});
const bridge = world[0].cards[0];
const cards = listenFor([bridge, world[0].cards[4]], 2);
describe("One turn, two acoustic views", () => {
  it("keeps a soft keyword or close sound moving without making a mastery claim", () => {
    for (const text of ["bwidge", "bidge", "i need a bwidge", "i like my bridge", "i see my bridge"]) {
      const a = cards.assess(input(text))!;
      expect(a.card.word).toBe("bridge");
      expect(a.answer.keyOnly, text).toBe(true);
      expect(a.answer.approx).toBe(true);
    }
    for (const [word, heard] of [
      ["rabbit", "wabbit"],
      ["cloud", "cwoud"],
      ["rainbow", "wainbow"],
      ["tracks", "twacks"],
      ["flower", "fwower"],
    ]) {
      const item = allCards.find((c) => c.word === word)!;
      expect(listenFor([item], 2).assess(input(heard))?.answer, heard).toMatchObject({
        form: "word",
        keyOnly: true,
        heard: word,
      });
    }
    const weak = input("i need a bridge");
    weak.tokens[3].conf = weak.confidence = 0.31;
    expect(decide(bridge, weak)).toBeUndefined();
    expect(cards.assess(weak)?.answer).toMatchObject({ form: "sentence", keyOnly: true });
    expect(cards.assess(input("bridge", 0.31))?.answer).toMatchObject({ keyOnly: true });
    expect(cards.assess(input("i need a bridge"))?.answer.keyOnly).toBeUndefined();
  });
  it("welcomes one restart followed by a complete request without inflating mastery", () => {
    for (const line of [
      "i i need a bridge",
      "i need i need a bridge",
      "i need need a bridge",
      "i need a a bridge",
    ]) {
      expect(cards.valid(line), line).toBe("short");
      expect(cards.assess(input(line))?.answer, line).toMatchObject({
        form: "sentence",
        keyOnly: true,
        approx: true,
        heard: "i need a bridge",
      });
    }
    for (const line of [
      "i i bridge",
      "i i need a fridge",
      "i i need a bridge or boat",
      "i i need a bridge bridge",
      "i need i need",
      "i i don't need a bridge",
      "i i i need a bridge",
      "i need a bridge and a bridge",
    ]) {
      expect(cards.assess(input(line)), line).toBeUndefined();
    }
    expect(cards.assess(input("i need i need a bridge", 0.15))).toBeUndefined();
  });
  it("keeps refusals, other objects, repeats, tiny evidence and silence out of the star path", () => {
    for (const text of [
      "i want a fridge",
      "i need a beach",
      "i can see a bird",
      "i see a coat",
      "not the bwidge",
      "i can't build a bwidge",
      "no bridge",
      "i don't need bridge",
      "i do not need a boat",
      "bridge bridge",
      "bridge or boat",
      "a bridge and a boat",
      "please please bridge",
      "i need a bridge [unk]",
      "[unk] bridge",
      "umm",
      "[unk]",
      "",
    ]) {
      expect(cards.assess(input(text)), text).toBeUndefined();
    }
    for (const text of [
      "i want a fridge",
      "a bridge or a boat",
      "don't",
      "no bridge",
      "not a boat",
      "bridge bridge",
    ])
      expect(cards.canRetry(text), text).toBe(false);
    for (const n of [Number.NaN, -1, 0, 0.12, Infinity])
      expect(cards.assess(input("bridge", n))).toBeUndefined();
    expect(cards.assess({ text: "bridge", confidence: 0.9, tokens: [] })).toBeUndefined();
    expect(cards.assess({ ...input("i need a boat"), text: "i need a bridge" })).toBeUndefined();
  });
  it("restores the assisted award only once and gives the next turn an easier prompt", () => {
    const j = prepareTurn(beginRound(fresh(2), 0), "auto");
    const near = cards.assess(input("i need a bwidge"))!.answer;
    const first = award(j, 2, near, 3100, true, "auto");
    expect(first.gain).toBe(2);
    const restored = restoreGame(JSON.parse(JSON.stringify(first.game)));
    const mark = currentMark(roundOf(restored));
    expect(mark?.reply).toEqual(near);
    expect(mark?.first).toBeUndefined();
    expect(mark?.recalled).toBeUndefined();
    const again = award(restored, 2, near, 3200);
    expect(again.gain).toBe(0);
    const next = prepareTurn(advance(again.game, "auto"), "auto");
    expect(roundOf(next).offer?.step).toBe(1);
    expect(next.adaptation).toEqual(j.adaptation);
    expect(next.growth).toEqual(j.growth);
    expect(next.journal[0].helped).toBe(true);
  });
  it("never modifies a replay and will not magnify an empty room", () => {
    const mic = new MicLevel();
    const word = new Float32Array(2048).fill(0.0025);
    const gain = mic.process(word, 0.0025);
    expect(gain).toBeGreaterThan(0.004);
    for (let i = 0; i < 20; i++) expect(mic.process(new Float32Array(2048), 0)).toBe(0);
    expect(lowerVoice({ samples: new Float32Array(16000), rate: 16000 })).toBeUndefined();
    const samples = Float32Array.from({ length: 32000 }, (_, i) => 0.02 * Math.sin(i * 0.23));
    const copy = samples.slice();
    const second = lowerVoice({ samples, rate: 16000 })!;
    expect(second).toHaveLength(Math.floor(samples.length / ratio));
    expect(samples.every((v, i) => v === copy[i])).toBe(true);
    expect(Math.max(...second)).toBeLessThanOrEqual(0.86);
    const loud = new Float32Array(2048).fill(0.004);
    loud[120] = 0.999;
    mic.process(loud, 0.004);
    expect(Math.max(...loud)).toBeLessThanOrEqual(1);
  });
  it("waits through steady room noise even when automatic gain grows", () => {
    for (const rate of [16000, 44100, 48000]) {
      const mic = new MicLevel(rate);
      const timer = new ListeningTurn([], false, cards.valid, false, false, true);
      const ms = (2048 * 1000) / rate;
      for (let now = 0; now < 14000; now += ms) {
        const f = Float32Array.from(
          { length: 2048 },
          (_, i) => 0.009 * Math.sin((2 * Math.PI * (i + (now * rate) / 1000) * 121) / rate),
        );
        const gain = mic.process(f, 0.0064);
        timer.hear(now, gain, ms, mic.speechLike);
      }
      timer.partial(2400, "[unk]");
      expect(mic.speechLike).toBe(false);
      expect(timer.hasSpeech).toBe(false);
      expect(timer.due(14700)).toBe(false);
      for (let n = 0; n < 6; n++) {
        const f = Float32Array.from({ length: 2048 }, (_, i) => (n % 2 ? 0.003 : 0.014) * Math.sin(i * 0.13));
        const gain = mic.process(f, 0.007);
        timer.hear(14600 + n * ms, gain, ms, mic.speechLike);
      }
      expect(mic.speechLike).toBe(true);
      expect(timer.hasSpeech).toBe(true);
    }
  });
  it("does not restart the pause for an already heard noun and still waits for a second clause", () => {
    const turn = new ListeningTurn([], false, cards.valid, false, false, true);
    turn.hear(430, 0.04, 255);
    turn.partial(1050, "bridge");
    turn.segment(2180, { text: "bridge", result: [{ word: "bridge", conf: 0.97 }] });
    expect(turn.due(4150)).toBe(false);
    expect(turn.due(4230)).toBe(true);
    const patient = new ListeningTurn([], true, cards.valid, false, false, true);
    patient.partial(2300, "bridge");
    expect(patient.due(10500)).toBe(false);
    const sentence = new ListeningTurn([], false, cards.valid, false, false, true);
    sentence.partial(1300, "i need");
    expect(sentence.due(10900)).toBe(false);
    sentence.partial(11000, "i need a bridge");
    sentence.hear(13000, 0.08, 280);
    expect(sentence.due(14500)).toBe(false);
  });
  it("gives a full displayed sentence a cheer sooner and waits for unfinished longer goals", () => {
    const rope = allCards.find((c) => c.chapter === "cave" && c.word === "rope")!;
    expect(listenFor([rope], 2).valid("pull the rope")).toBe("end");
    expect(listenFor([rope], 4).valid("pull the rope")).toBe("short");
    const prompt = listenFor([bridge], 2);
    for (const patient of [false, true]) {
      const turn = new ListeningTurn([], patient, prompt.valid, false, false, true);
      turn.hear(400, 0.03, 255);
      turn.partial(650, "i need");
      expect(turn.due(10000)).toBe(false);
      turn.partial(10600, "i need a bridge");
      expect(turn.due(12900)).toBe(false);
      expect(turn.due(13100)).toBe(!patient);
      expect(turn.due(14900)).toBe(true);
    }
  });
  it("gives a real pause to an unclear word without leaving the mic open for the initial wait", () => {
    for (const longer of [false, true]) {
      const timer = new ListeningTurn([], longer, cards.valid, false, false, true);
      expect(timer.due(14000)).toBe(false);
      timer.hear(14010, 0.055, 310);
      timer.partial(14300, "[unk]");
      expect(timer.due(19000)).toBe(false);
      expect(timer.due(19800)).toBe(!longer);
      expect(timer.due(23000)).toBe(true);
    }
  });
});
describe("Phonics and complete performances", () => {
  it("has a sound group for every letter and an offline recording for every group", () => {
    const files = new Set<string>();
    const words = new Set(allCards.map((c) => c.word));
    expect(words).toEqual(new Set(Object.keys(units)));
    for (const [word, pieces] of Object.entries(units)) {
      expect(pieces.map((p) => p[0]).join("")).toBe(word);
      for (const [, key] of pieces) files.add(key);
    }
    expect(units.bridge.map((t) => t[0])).toEqual(["b", "r", "i", "dge"]);
    expect(units.sheep.map((t) => t[0])).toEqual(["sh", "ee", "p"]);
    expect(units.boat.map((t) => t[0])).toEqual(["b", "oa", "t"]);
    for (const key of files)
      expect(readFileSync("public/sounds/phonics/" + key + ".mp3").length, key).toBeGreaterThan(700);
  });
  it("uses the recorded pace for adventure without changing the closet", () => {
    expect(narrationRate("trail-river-bridge-2", 0.75)).toBe(1);
    expect(narrationRate("friend-wonderful", 0.75)).toBe(1);
    expect(narrationRate("trail-sky-start", 0.65)).toBeLessThan(1);
    expect(narrationRate("phonics-oo", 0.65)).toBe(1);
    expect(narrationRate("want-blue", 0.75)).toBe(0.75);
    expect(lines["friend-wonderful"]).toBe("Wonderful!");
  });
});
