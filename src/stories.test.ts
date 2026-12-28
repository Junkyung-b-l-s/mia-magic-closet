import { describe, test, expect } from "vitest";
import { stories, answerTrip, begin, getTurn, restoreTrip, narration, costume } from "./stories";
import { initialState, ITEMS } from "./wardrobe";
import { interpret, shortName } from "./words";
import { lines } from "./sound";
import { lessonStart, restartStory, skipLesson, loadLesson } from "./lesson";
import { existsSync } from "node:fs";

describe("story paths", () => {
  test.each(stories)("both directions, both choices, hint, recall and save for $title", (story) => {
    for (const flip of [false, true])
      for (const i of [1, 2] as const)
        for (const j of [1, 2] as const) {
          let trip = begin(story.id, flip);
          for (const id of [story.first[i], story.find[1], story.wish[j], story.first[i]]) {
            const turn = getTurn(trip)!;
            for (const clip of narration(trip)) expect(lines[clip]).toBeTruthy();
            expect(turn.ids).toContain(id);
            for (const option of turn.ids) {
              const item = ITEMS.find((x) => x.id === option)!;
              expect(interpret(turn.ids, shortName(item))?.item.id).toBe(option);
            }
            if (turn.target) {
              expect(turn.target).toBe(id);
              const wrong = answerTrip(
                trip,
                turn.ids.find((f) => f !== id)!,
              );
              expect(wrong.picks).toEqual(trip.picks);
              expect(wrong.hint).toBe(true);
            }
            expect(answerTrip(trip, "nonsense")).toBe(trip);
            trip = answerTrip(trip, id);
            expect(restoreTrip(JSON.parse(JSON.stringify(trip)))).toEqual(trip);
          }
          expect(getTurn(trip)).toBeUndefined();
          expect(answerTrip(trip, story.first[i])).toBe(trip);
          expect(lines[story.id]).toBeTruthy();
          const wearing = Object.values(costume(initialState().wearing, trip));
          expect(wearing).toEqual(
            expect.arrayContaining([story.scene, story.first[i], story.guest, story.wish[j]]),
          );
        }
  });
  test("a corrupt save stops at the last legal turn", () => {
    expect(restoreTrip({ id: "party", picks: ["dress-pink", "pet-kitten", "wand-heart"] }).picks).toEqual([
      "dress-pink",
    ]);
    expect(restoreTrip({ id: "unseen", picks: [1, 2] })).toEqual(begin());
  });
  test("audio files exist for all words and prompts", () => {
    for (const item of ITEMS) expect(lines[item.id]).toBeTruthy();
    for (const id of Object.keys(lines)) expect(existsSync("public/mia/" + id + ".mp3"), id).toBe(true);
  });
});

test("the same story has four complete prompt sets, including after changing books and reloading", () => {
  let game = lessonStart();
  const seen = new Map<string, Set<string>>();
  for (let loop = 0; loop < 4; loop++) {
    for (const story of stories) {
      if (game.trip.id !== story.id || game.trip.picks.length) game = restartStory(game, story.id, false);
      for (let i = 0; i < 4; i++) {
        const q = getTurn(game.trip)!.question;
        const slot = story.id + "-" + i;
        const prior = seen.get(slot) ?? new Set();
        expect(lines[q], q).toBeTruthy();
        expect(prior.has(lines[q]), q).toBe(false);
        prior.add(lines[q]);
        seen.set(slot, prior);
        game = loadLesson(JSON.parse(JSON.stringify(skipLesson(game, Date.now(), 2))));
      }
      expect(game.trip.picks).toHaveLength(4);
    }
  }
  expect([...seen.values()].every((set) => set.size === 4)).toBe(true);
});
