import { it, expect, describe } from "vitest";
import {
  answerLesson,
  assisted,
  skipLesson,
  lessonStart,
  loadLesson,
  promptLine,
  currentTurn,
  goalStep,
  daily,
  type Lesson,
} from "./lesson";
import { adapt, steps, levelClip, wordClip, restoreAdaptation, type Adaptation } from "./levels";
import { stories, begin } from "./stories";
import { itemOf } from "./items";
import { cleanText, interpret, shortName } from "./words";
import { hearChoice, wordSpan } from "./hearing";
import { ListeningTurn } from "./turn";
import { readSound, soundNote } from "./phonetics";
import { lines } from "./sound";
import timings from "./timings.json";
import { existsSync } from "node:fs";
import type { WordScore } from "pronunciada";
const ids = ["dress-pink", "dress-blue"];
const now = Date.now();
const read = (text: string, conf: Record<string, number> = {}) => {
  const tokens = text.split(" ").map((word) => ({ word, conf: conf[word] ?? 0.92 }));
  return hearChoice(ids, { text, tokens, confidence: Math.min(...tokens.map((t) => t.conf)) });
};
describe("Move on without giving away a sentence", () => {
  it("a spurious article cannot move a color past the one-word step", () => {
    for (const phrase of ["a blue", "the pink"]) {
      const match = read(phrase).match!;
      expect(match).toMatchObject({ form: "word", word: phrase.split(" ")[1], keywordOnly: true });
      const result = answerLesson(lessonStart(), match.item, match, now)!;
      expect(result.stars).toBe(1);
      expect(result.next.adaptation).toBeUndefined();
    }
    expect(read("a blue dress").match?.form).toBe("phrase");
    expect(read("i want the blue dress").match?.form).toBe("sentence");
    expect(read("not a blue dress").match).toBeUndefined();
    expect(read("a blue", { blue: 0.21 })).toEqual({ confirm: "dress-blue" });
  });
  it("a clear word survives a weak article, but receives no sentence bonus", () => {
    const answer = read("i want the blue dress", { the: 0.07 }).match!;
    expect(answer).toMatchObject({ form: "word", word: "blue", keywordOnly: true });
    const a = answerLesson(lessonStart(), answer.item, answer, now)!;
    expect(a.stars).toBe(1);
    expect(currentTurn(a.next)?.kind).toBe("listen");
    expect(a.next.adaptation).toBeUndefined();
    const restored = loadLesson(JSON.parse(JSON.stringify(a.next)));
    expect(restored.attempts[0].keywordOnly).toBe(true);
    expect(daily(restored.attempts, new Date(now)).spoken.length).toBe(0);
  });
  it("retains the meaning of a color after an uncertain contraction", () => {
    expect(read("it's blue", { "it's": 0.45 }).match?.form).toBe("word");
    expect(read("it blue", { it: 0.41 }).match?.form).toBe("word");
    expect(read("it blue").match?.form).not.toBe("sentence");
  });
  it("confirms only on touch when the anchor, intent or unknown word is ambiguous", () => {
    expect(read("i want the blue dress", { blue: 0.23 })).toEqual({ confirm: ids[1] });
    expect(read("i want the blue dress", { want: 0.31 })).toEqual({ confirm: ids[1] });
    expect(read("[unk] blue")).toEqual({ confirm: ids[1] });
    expect(read("blue [unk] pink")).toEqual({});
    for (const s of [
      "i don't want blue",
      "not blue",
      "i can't see blue",
      "blue and pink",
      "blue or pink",
      "blue red",
      "blue crown",
      "neither blue nor pink",
      "never blue",
      "blue …",
      "i want",
      "[unk]",
      "",
    ])
      expect(read(s), s).toEqual({});
  });
  it("permits one pass at any position without earning or attributing a word", () => {
    for (const s of stories)
      for (const flip of [true, false]) {
        let a: Lesson = { ...lessonStart(), trip: begin(s.id, flip) };
        for (let i = 0; i < 4; i++) {
          const turn = currentTurn(a)!;
          a = skipLesson(a, now + i);
          expect(a.trip.picks).toHaveLength(i + 1);
          if (turn.target) expect(a.trip.picks[i]).toBe(turn.target);
          expect(a.attempts).toHaveLength(0);
        }
        expect(currentTurn(a)).toBeUndefined();
        expect(loadLesson(a).trip).toEqual(a.trip);
        expect(a.help?.filter((e) => e.reason === "pick")).toHaveLength(4);
        expect(skipLesson(a, now)).toBe(a);
      }
  });
  it("after a tap one word completes the scene in all modes without another star", () => {
    for (const mode of ["auto", ...steps] as const) {
      const pick = answerLesson(lessonStart(), itemOf(ids[1]), undefined, now, mode)!;
      expect(pick.stars).toBe(1);
      const a = answerLesson(pick.next, itemOf(ids[1]), read("blue").match, now + 1, mode)!;
      expect(a.stars).toBe(0);
      expect(currentTurn(a.next)?.kind).toBe("listen");
      expect(a.next.trip.picks).toHaveLength(1);
      expect(skipLesson(pick.next, now + 1, mode).trip).toEqual(a.next.trip);
    }
  });
  it("advances incomplete grammar while keeping the original bounded transcript", () => {
    const match = read("i want blue dress").match!;
    const next = answerLesson(lessonStart(), match.item, match, now)!;
    expect(next.stars).toBe(1);
    expect(next.next.attempts[0]).toMatchObject({ heard: "i want blue dress", form: "building" });
    expect(next.next.practice).toBeUndefined();
  });
  it("wrong answers give no star and Next finishes the requested selection honestly", () => {
    let lesson = skipLesson(lessonStart(), now);
    const cat = interpret(currentTurn(lesson)!.ids, "kitten")!;
    const answer = answerLesson(lesson, cat.item, cat, now + 1)!;
    expect(answer.result).toBe("wrong");
    expect(answer.stars).toBe(0);
    lesson = skipLesson(answer.next, now + 2);
    expect(lesson.trip.picks[1]).toBe("pet-bunny");
    expect(lesson.attempts).toHaveLength(1);
    expect(lesson.attempts[0].fit).toBe(false);
  });
  it("a restart on the previously mandatory page shows the short cue, with Next", () => {
    const lesson = loadLesson({
      trip: { ...begin(), picks: [ids[1]] },
      practice: { tries: 1, partial: true },
      attempts: [],
    });
    expect(promptLine(lesson)?.key).toBe("blue");
    expect(currentTurn(skipLesson(lesson, now))?.kind).toBe("listen");
  });
});
describe("Pacing", () => {
  it("needs three recent hits on two different words, one vote per completed scene", () => {
    let a: Adaptation | undefined;
    for (let i = 0; i < 4; i++) a = adapt(a, "blue", true);
    expect(a!.step).toBe(0);
    a = adapt(a, "pink", true);
    expect(a).toEqual({ step: 1, recent: [] });
    for (const w of ["blue", "bunny", "star"]) a = adapt(a, w, true);
    expect(a.step).toBe(2);
    a = adapt(a, "blue", false);
    expect(a.step).toBe(2);
    a = adapt(a, "pink", false);
    expect(a).toEqual({ step: 1, recent: [], settling: true });
    a = adapt(a, "pink", false);
    a = adapt(a, "blue", false);
    expect(a.step).toBe(0);
  });
  it("does not lower the saved level for silence, repeated recognition errors or voluntary extra practice", () => {
    let l: Lesson = { ...lessonStart(), adaptation: { step: 2, recent: [] } };
    for (let i = 0; i < 12; i++) l = assisted(l, "unclear", now + i);
    expect(goalStep(l)).toBe(2);
    expect(goalStep(l, 0)).toBe(0);
    const first = answerLesson(l, itemOf(ids[1]), read("blue").match, now + 13)!;
    const extra = { ...first.next, practice: { partial: false, tries: 0, extra: true } };
    expect(skipLesson(extra, now + 14).adaptation).toEqual(first.next.adaptation);
    expect(restoreAdaptation({ step: 5, recent: ["x"] }, () => true)).toBeUndefined();
    expect(restoreAdaptation({ step: 1, recent: ["x", "x", 3, "blue", ""] }, (s) => s === "blue")).toEqual({
      step: 1,
      recent: ["blue", ""],
    });
  });
  it("short grammatical answers keep their stars even when they bring the model back a level", () => {
    const lesson: Lesson = { ...lessonStart(), adaptation: { step: 2, recent: [""] } };
    const result = answerLesson(lesson, itemOf(ids[1]), read("i want blue").match, now)!;
    expect(result.stars).toBe(2);
    expect(result.next.adaptation?.step).toBe(1);
    expect(daily(result.next.attempts, new Date(now)).spoken).toHaveLength(1);
    expect(
      answerLesson(lesson, itemOf(ids[1]), read("i want the blue dress").match, now)!.next.adaptation?.step,
    ).toBe(2);
  });
  it("can end an easy choice promptly and leave a long pause for unfinished openings", () => {
    const t = new ListeningTurn(ids, false, undefined, true);
    t.hear(200, 0.03, 80);
    expect(t.hasSpeech).toBe(false);
    t.hear(300, 0.01, 85);
    expect(t.hasSpeech).toBe(true);
    t.partial(500, "i want");
    expect(t.due(9000)).toBe(false);
    t.partial(9300, "blue");
    expect(t.due(11690)).toBe(false);
    expect(t.due(11700)).toBe(true);
    expect(t.result().text).toBe("");
  });
  it("all 210 stages have a playable clip, transcript, aligned text and an accepted target", () => {
    let count = 0;
    for (const s of stories)
      for (const kind of ["choose", "listen", "wish", "recall"] as const) {
        const pair = kind === "wish" ? s.wish : kind === "listen" ? s.find : s.first;
        for (const id of pair.slice(1, kind === "listen" ? 2 : 3))
          for (const step of steps) {
            const item = itemOf(id),
              key = levelClip(kind, item, step);
            const text = lines[key];
            expect(text, key).toBeTruthy();
            expect(existsSync("public/mia/" + key + ".mp3")).toBe(true);
            expect((timings as Record<string, number[]>)[key], key).toHaveLength(text.split(" ").length);
            const match = interpret(pair.slice(1), text);
            expect(match?.item.id, key).toBe(id);
            expect(cleanText(lines[wordClip(item)])).toBe(shortName(item));
            if (step === 0) expect(match?.form, key).toBe("word");
            if (step === 1) expect(["phrase", "sentence"], key).toContain(match?.form);
            if (step >= 2) expect(match?.form, key).toBe("sentence");
            count++;
          }
      }
    expect(count).toBe(210);
  });
});
describe("Speech comparison", () => {
  it("aligns the focus word to a trimmed take and ignores repeated or uncertain boundaries", () => {
    const data = { rate: 16000, samples: new Float32Array(32000), offset: 7.6 };
    const transcript = read("i want blue").match!;
    const tokens = [
      { word: "want", conf: 0.89, start: 8, end: 8.2 },
      { word: "blue", conf: 0.85, start: 8.4, end: 8.9 },
    ];
    const span = wordSpan(data, tokens, transcript)!;
    expect(span.from).toBeCloseTo(0.505);
    expect(span.to).toBeCloseTo(1.165);
    expect(wordSpan(data, [...tokens, tokens[1]], transcript)).toBeUndefined();
    expect(wordSpan(data, [{ word: "blue", conf: 0.12 }], transcript)).toBeUndefined();
  });
  it("reports a hint without awarding points and abstains when several sounds are uncertain", () => {
    const sound = (scores: number[]) =>
      soundNote({
        text: "blue",
        start: 0,
        end: 0.52,
        omitted: false,
        prob: 0.88,
        phones: scores.map((prob, i) => ({ ipa: ["b", "l", "u"][i], prob })),
      } as WordScore);
    expect(sound([0.96, 0.92, 0.8])).toEqual({ state: "close" });
    expect(sound([0.94, 0.12, 0.84])).toEqual({ state: "compare", phone: "l" });
    expect(sound([0.1, 0.1, 0.13])).toEqual({ state: "uncertain" });
    expect(sound([0.87, NaN, 0.6])).toEqual({ state: "uncertain" });
    expect(readSound({ state: "compare", phone: "__proto__", samples: [1] })).toEqual({
      state: "compare",
      phone: undefined,
    });
    expect(readSound({ state: "wrong" })).toBeUndefined();
  });
});
