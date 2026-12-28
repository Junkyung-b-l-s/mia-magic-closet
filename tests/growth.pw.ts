import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";
import { fresh, beginRound, type Journey } from "../src/adventure/journey";
import { remember, type Take } from "../src/growth";
import { lessonStart } from "../src/lesson";
const day = (ago: number) => new Date(Date.now() - ago * 86400000).setHours(12, 0, 0, 0);
const example = (d: number, word = "bridge"): Take => ({
  word,
  frame: "i need",
  goal: 2,
  depth: 2,
  at: day(d),
  words: 4,
  sentence: true,
  task: "practice",
  source: "model",
});
const b = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const press = async (p: Page, name: string) => b(p, name).click();
const game = (p: Page): Promise<Journey> => p.evaluate(() => JSON.parse(localStorage["showcase.adventure.v1"]));
async function begin(p: Page, clips: string[], state = fresh(2), withCloset = false) {
  const lesson = lessonStart();
  if (withCloset) {
    lesson.adaptation = { step: 2, recent: [] };
    lesson.growth = remember(undefined, { ...example(7, "blue"), frame: "choose", item: "dress-blue" });
  }
  await scriptedMic(p, clips, 0.44, true);
  await p.addInitScript(
    ({ state, lesson }) => {
      if (localStorage.getItem("showcase.adventure.v1")) return;
      localStorage.setItem("showcase.sound", "false");
      localStorage.setItem("showcase.mirrorSeen", "true");
      localStorage.setItem("showcase.adventure.v1", JSON.stringify(state));
      localStorage.setItem("showcase.lesson", JSON.stringify(lesson));
    },
    { state, lesson },
  );
  await p.goto("/?adventure");
}
async function say(p: Page, word?: string) {
  await press(p, "Record");
  await expect(p.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 22000 });
  if (word) await expect(p.locator(".live-words")).toContainText(new RegExp(word, "i"), { timeout: 11000 });
  await p.waitForTimeout(word ? 680 : 2200);
  if (await b(p, "Stop").isVisible()) await press(p, "Stop");
  await expect(b(p, "Record")).toBeVisible({ timeout: 8000 });
}
test("two voiced recognition failures followed by the shortened models keep the established band through a reload", async ({
  page: p,
}) => {
  test.setTimeout(75000);
  await begin(p, [
    "trail-trail-flower-0",
    "trail-river-bridge-1",
    "trail-river-rope-0",
    "trail-river-wood-1",
  ]);
  await press(p, "Play");
  await expect(p.locator(".q-model")).toHaveText("I need a bridge.");
  await say(p);
  await expect(p.locator(".q-model")).toHaveText("A bridge, please.");
  await press(p, "Adventure map");
  await press(p, "Continue");
  await expect(p.locator(".q-model")).toHaveText("A bridge, please.");
  await say(p, "please");
  await press(p, "Next");
  await say(p);
  await expect(p.locator(".q-model")).toHaveText("Bring wood!");
  await say(p, "wood");
  await press(p, "Next");
  await expect(p.locator(".wallet")).toHaveText("3");
  await p.reload();
  await press(p, "Continue");
  const g = await game(p);
  expect(g.adaptation).toEqual({ step: 2, recent: [] });
  expect(g.journal.map((m) => m.retried)).toEqual([true, true]);
  expect(g.growth).toBeUndefined();
  await expect(p.locator(".q-model")).toHaveText("I need a rope.");
});
test("the six modeled answers with a requested reveal cannot rush up two bands", async ({ page: p }) => {
  test.setTimeout(85000);
  await begin(
    p,
    [
      "river-bridge-2",
      "river-wood-2",
      "river-rope-3",
      "river-puppy-2",
      "trail-cross-2",
      "trail-flower-1",
    ].map((x) => "trail-" + x),
  );
  await press(p, "Play");
  for (const [i, w] of ["bridge", "wood", "rope", "puppy", "bridge", "flower"].entries()) {
    if (i === 4) {
      await press(p, "Walk with Puppy");
      await expect(p.locator(".q-model")).toHaveAttribute("data-prompt", "gap");
      await press(p, "Hear the example");
    }
    await say(p, w);
    await press(p, "Next");
  }
  const g = await game(p);
  expect(g.adaptation.step).toBe(2);
  expect(g.growth?.trials.map((x) => x.source)).toEqual([
    "model",
    "model",
    "model",
    "model",
    "hint",
    "model",
  ]);
  expect(g.growth?.trials[2]).toMatchObject({ goal: 3, task: "stretch" });
  expect(g.journal.every((e) => !e.recalled)).toBe(true);
});
test("review in both worlds distinguishes recall from a hint, never pays twice and preserves a pending rescue", async ({
  page: p,
}) => {
  test.setTimeout(95000);
  const seeded = beginRound(fresh(2), 0);
  seeded.growth = remember(undefined, example(8));
  await begin(
    p,
    ["trail-river-bridge-0", "trail-river-bridge-2", "trail-river-bridge-2", "want-blue"],
    seeded,
    true,
  );
  await press(p, "My words");
  const journal = p.locator(".q-journal");
  await expect(journal.locator(".g-call")).toContainText("2개");
  await journal.locator(".g-call button").click();
  await expect(p.locator(".g-questions")).not.toContainText(/bridge/i);
  await say(p, "bridge");
  await expect(p.locator(".q-review .wallet")).toHaveText("1");
  await expect(p.locator(".q-review .cue")).toContainText("Wonderful!");
  await expect(p.locator(".g-answer")).toContainText("Bridge");
  await press(p, "Stay here");
  await say(p, "bridge");
  await expect(p.locator(".q-review .wallet")).toHaveText("2");
  await press(p, "My voice");
  await expect(b(p, "My voice")).toHaveAttribute("aria-pressed", "true");
  await say(p, "bridge");
  await expect(p.locator(".q-review .wallet")).toHaveText("2");
  await press(p, "Next");
  await press(p, "Hear the answer");
  await expect(p.locator(".g-answer")).toContainText("I want the blue dress.");
  await press(p, "Close");
  await p.reload();
  await press(p, "My words");
  await journal.locator(".g-call button").click();
  await say(p, "dress");
  await expect(p.locator(".q-review .wallet")).toHaveText("4");
  await press(p, "Next");
  await expect(journal.locator(".g-call")).toHaveCount(0);
  await press(p, "보호자");
  await expect(p.locator('[data-metric="memory"] strong')).toHaveText("100%");
  await expect(p.locator('[data-metric="length"] strong')).toHaveText("-");
  await press(p, "28일");
  await expect(p.locator('[data-metric="length"] strong')).toHaveText("4.0단어");
  const updated = await game(p);
  expect(updated.adaptation).toEqual(seeded.adaptation);
  expect(updated.rounds).toEqual(seeded.rounds);
  expect(updated.journal).toHaveLength(0);
  expect(updated.growth?.trials).toHaveLength(2);
  expect(updated.growth?.trials[1]).toMatchObject({
    source: "picture",
    task: "review",
    reviewOnly: true,
    depth: 0,
    words: 1,
    sentence: false,
    delay: 8,
  });
  await press(p, "Close");
  await press(p, "Back to closet");
  await press(p, "For grown-ups");
  await expect(p.locator('[data-metric="memory"] strong')).toHaveText("0%");
  await expect(p.locator(".length-card strong")).toContainText("자동 3/5");
});
test("a familiar picture fades to a blank, then a model, without spending rescue time", async ({
  page: p,
}) => {
  test.setTimeout(48000);
  const seeded = fresh(2);
  seeded.growth = remember(remember(undefined, example(12)), example(8));
  await begin(p, [], seeded);
  await p.clock.install({ time: new Date() });
  await press(p, "Play");
  await expect(p.locator(".q-model")).toHaveAttribute("data-prompt", "picture");
  await expect(p.locator(".q-model")).not.toContainText(/bridge/i);
  await expect(p.locator(".q-clock")).toHaveAttribute("data-running", "false");
  await p.clock.fastForward("00:06");
  await p.clock.fastForward("00:10");
  await expect(p.locator(".q-model")).toHaveAttribute("data-prompt", "gap");
  await expect(p.locator(".q-model")).toHaveText("I need a ?");
  await p.clock.fastForward("00:10");
  await expect(p.locator(".q-model")).toHaveAttribute("data-prompt", "model");
  await expect(p.locator(".q-model")).toHaveText("I need a bridge.");
  expect((await game(p)).rounds[0]?.remaining).toBe(45000);
  await press(p, "Next");
  expect((await game(p)).growth).toEqual(seeded.growth);
});
