import { describe, it, expect } from "vitest";
import { itemOf } from "./items";
import {
  currentTurn,
  lessonStart,
  answerLesson,
  loadLesson,
  skipLesson,
  goalStep,
  frame,
  exact,
  assisted,
  promptLine,
  type Lesson,
} from "./lesson";
import { adapt, levelClip, modelText, reaches, steps, type Step, type Mode } from "./levels";
import { begin, stories, nextStory, storyById } from "./stories";
import { interpret, shortName, cleanText } from "./words";
import { ListeningTurn } from "./turn";
import { lines } from "./sound";
import { existsSync } from "node:fs";

function roundTrip(l: Lesson): Lesson {
  return loadLesson(JSON.parse(JSON.stringify(l)));
}
function play(l: Lesson, at: number, spoken: Step, mode: Mode = "auto", choose = 0) {
  const ready = currentTurn(l) ? l : { ...l, trip: begin(nextStory(storyById(l.trip.id)).id, !l.trip.flip) };
  const turn = currentTurn(ready)!;
  const item = itemOf(turn.target ?? turn.ids[choose % 2]);
  const phrase = modelText(turn.kind, item, spoken);
  const match = interpret(turn.ids, phrase)!;
  const answer = answerLesson(ready, item, match, at, mode)!;
  expect(answer.result, phrase).toBe("success");
  expect(answer.next.trip.picks.length, phrase).toBe(ready.trip.picks.length + 1);
  expect(answer.stars, phrase).toBe(match.form === "sentence" ? 2 : 1);
  return answer.next;
}

describe("Ongoing speaking practice", () => {
  it("steps up from a word in three different stories, down after short answers, and recovers after a restart", () => {
    let lesson = lessonStart();
    const levels: number[] = [];
    for (let i = 0; i < 12; i++) {
      lesson = roundTrip(play(lesson, i, Math.min(4, Math.floor(i / 3) + 1) as Step));
      levels.push(lesson.adaptation!.step);
    }
    expect(levels).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4]);
    expect(lesson.trip.id).toBe("ball");
    for (let i = 12; i < 16; i++) lesson = play(lesson, i, 4);
    expect(lesson.adaptation?.step).toBe(4);
    lesson = play(lesson, 16, 1);
    expect(lesson.adaptation?.step).toBe(4);
    lesson = roundTrip(play(lesson, 17, 1));
    expect(lesson.adaptation?.step).toBe(3);
    expect(lesson.adaptation?.settling).toBe(true);
    for (let i = 18; i < 21; i++) lesson = roundTrip(play(lesson, i, i === 18 ? 4 : 3));
    expect(lesson.adaptation?.step).toBe(4);
    for (let i = 21; i < 33; i++) lesson = roundTrip(play(lesson, i, 0));
    expect(lesson.adaptation?.step).toBe(0);
    expect(lesson.attempts).toHaveLength(33);
  });
  it("gives extra space after a step down without locking the child there", () => {
    let a = adapt({ step: 2, recent: [""] }, "bunny", false);
    expect(a.step).toBe(1);
    for (const name of ["blue", "bunny", "heart"]) a = adapt(a, name, true);
    expect(a).toEqual({ step: 1, recent: [] });
    for (const name of ["green", "beach", "star"]) a = adapt(a, name, true);
    expect(a).toEqual({ step: 2, recent: [] });
  });
  it("all five steps are distinct, ordered and playable on both branches of every story", () => {
    for (const story of stories)
      for (const flip of [false, true])
        for (const pick of [0, 1]) {
          let lesson = { ...lessonStart(), trip: begin(story.id, flip) };
          for (let s = 0; s < 4; s++) {
            const turn = currentTurn(lesson)!;
            const item = itemOf(turn.target ?? turn.ids[pick]);
            let last = 0;
            for (const step of steps) {
              const cue = frame(turn, step);
              const key = levelClip(turn.kind, item, step),
                model = lines[key];
              const match = interpret(turn.ids, model)!;
              expect(match?.item.id, key).toBe(item.id);
              expect(reaches(turn.kind, match, step), key).toBe(true);
              expect(cleanText(model).split(" ").length, key).toBeGreaterThan(last);
              last = cleanText(model).split(" ").length;
              if (cue.starter)
                expect(existsSync("public/mia/" + cue.starter + ".mp3"), key + " " + cue.starter).toBe(true);
              expect(cue.cue).toBeTruthy();
              for (const id of turn.ids)
                expect(cleanText(cue.cue).split(" "), cue.cue).not.toContain(shortName(itemOf(id)));
              const tapped = answerLesson(lesson, item, undefined, 1, step)!.next;
              expect(promptLine(tapped, step)?.text).toBe(model);
              const repeated = answerLesson(tapped, item, match, 2, step)!;
              if (step >= 2) expect(exact(repeated.next.attempts.slice(-1)[0]), key).toBe(true);
            }
            lesson = play(lesson, s, 1, "auto", pick);
          }
        }
  });
  it("unreliable recognition, technical fallbacks, wrong choices, taps, skips and extra attempts cannot lower or raise a level", () => {
    const original = { step: 3 as Step, recent: ["blue", "pink", ""] };
    let lesson: Lesson = { ...lessonStart(), adaptation: original };
    const item = itemOf("dress-blue"),
      match = interpret(["dress-blue"], "blue")!;
    expect(answerLesson(lesson, item, { ...match, keywordOnly: true }, 1)!.next.adaptation).toEqual(original);
    const first = answerLesson(lesson, item, undefined, 2)!.next;
    expect(skipLesson(first, 3).adaptation).toEqual(original);
    const trouble = roundTrip(assisted(first, "unclear", 4));
    trouble.practice!.step = 0;
    expect(skipLesson(trouble, 5).adaptation).toEqual(original);
    expect(answerLesson(trouble, item, match, 6)!.next.adaptation).toEqual(original);
    lesson = skipLesson(lesson, 7);
    const wrong = interpret(["pet-kitten"], "kitten")!;
    const l = answerLesson(lesson, wrong.item, wrong, 8)!.next;
    expect(play(l, 9, 0).adaptation).toEqual(original);
    expect(play(l, 9, 4).adaptation).toEqual(original);
    const extra = roundTrip({
      ...first,
      practice: { extra: true, partial: false, tries: 0, step: 4, paid: true },
    });
    const paid = answerLesson(
      extra,
      item,
      interpret([item.id], "Can I wear the blue dress to the party?"),
      10,
    )!;
    expect(paid.stars).toBe(0);
    expect(paid.next.adaptation).toEqual(original);
  });
  it("two deliberate choices of Easier can shorten the next model, even without a mic", () => {
    let lesson: Lesson = { ...lessonStart(), adaptation: { step: 3, recent: [] } };
    for (const id of ["dress-blue", "pet-bunny"]) {
      lesson = answerLesson(lesson, itemOf(id), undefined, 2)!.next;
      lesson.practice!.step = 2;
      lesson = roundTrip(skipLesson(lesson, 3));
    }
    expect(goalStep(lesson)).toBe(2);
  });
  it("manual mode keeps the automatic history intact across story changes", () => {
    let lesson: Lesson = { ...lessonStart(), adaptation: { step: 3, recent: ["red", "beach"] } };
    for (let i = 0; i < 20; i++) {
      const mode = steps[i % 5];
      lesson = roundTrip(play(lesson, i, i % 2 ? 4 : 0, mode));
      expect(goalStep(lesson, mode)).toBe(mode);
      expect(lesson.adaptation).toEqual({ step: 3, recent: ["red", "beach"] });
    }
    const first = play(lesson, 20, 4);
    // One fresh extension cannot unlock the final band after a fixed-level block.
    expect(first.adaptation?.step).toBe(3);
    expect(first.growth?.trials).toHaveLength(1);
    expect(play(first, 21, 4).adaptation?.step).toBe(4);
  });
  it("keeps the verb the decoder heard, and never turns a shorter or contradictory reply into an exact repeat", () => {
    const ids = ["dress-blue", "dress-pink"];
    for (const verb of ["chose", "picked", "pick", "choose"]) {
      const spoken = "i " + verb + " the blue dress for the party";
      const m = interpret(ids, spoken)!;
      expect(m.word).toBe(spoken);
      expect(m.form).toBe("sentence");
      expect(reaches("recall", m, 4)).toBe(true);
    }
    expect(reaches("choose", interpret(ids, "Blue blue")!, 1)).toBe(false);
    expect(reaches("choose", interpret(ids, "I want the blue dress please")!, 3)).toBe(false);
    for (const s of [
      "Can I wear the blue dress or the pink dress?",
      "I chose the blue dress and pink",
      "I didn't choose the blue dress",
      "I chose [unk] blue",
      "Can I wear blue wings?",
      "not blue",
    ]) {
      expect(interpret(ids, s), s).toBeUndefined();
    }
    expect(
      interpret(["pet-bunny", "pet-kitten"], "I see the bunny and kitten in the garden"),
    ).toBeUndefined();
  });
  it("a child can add a place after a pause at a complete request", () => {
    for (const long of [false, true]) {
      const t = new ListeningTurn(["dress-pink", "dress-blue"], long, undefined, false, true);
      t.hear(500, 0.03, 280);
      t.segment(1000, { text: "can i wear the blue dress" });
      expect(t.due(1000 + (long ? 8400 : 5100))).toBe(false);
      t.segment(10000, { text: "to the party" });
      expect(t.text).toBe("can i wear the blue dress to the party");
      expect(t.due(10000 + (long ? 4200 : 2400))).toBe(true);
    }
  });
});
