import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";
import { join } from "node:path";
const b = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const lesson = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson") || "{}"));
const snap = async (page: Page, id: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, id + ".png") });
};
async function fakeFinal(page: Page, text: string, confidence: Record<string, number> = {}) {
  await scriptedMic(page, ["blue", "blue", "blue"]);
  await page.addInitScript(
    ({ text, confidence }) => {
      class Model {
        on(name: string, done: (e: any) => void) {
          if (name === "load") setTimeout(() => done({ event: "load", result: true }), 5);
        }
        KaldiRecognizer = class {
          events: Record<string, (e: any) => void> = {};
          on(name: string, done: (e: any) => void) {
            this.events[name] = done;
          }
          acceptWaveformFloat() {}
          setWords() {}
          remove() {}
          retrieveFinalResult() {
            const result = text
              ? text.split(" ").map((word) => ({ word, conf: confidence[word] ?? 0.97 }))
              : [];
            this.events.result({ event: "result", result: { text, result } });
          }
        };
      }
      Object.assign(window, { Vosk: { Model } });
    },
    { text, confidence },
  );
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".listening[data-ready]")).toBeEnabled();
  await b(page, "Stop").click();
}
test("Speech with no transcript still enables Stop. A tap continues without misattributed speech", async ({
  page,
}) => {
  await fakeFinal(page, "");
  await expect(page.locator(".cue")).toHaveText("Tap a picture or Next");
  await expect(page.locator(".wallet")).toHaveText("0");
  await expect(b(page, "Next")).toBeEnabled();
  expect((await lesson(page)).help[0].reason).toBe("unclear");
  await snap(page, "unclear");
  await b(page, "Blue").click();
  await expect(page.locator(".wallet")).toHaveText("1");
  await expect(b(page, "Bunny")).toBeVisible();
  await expect(b(page, "Mia’s example")).toBeVisible();
  const l = await lesson(page);
  expect(l.attempts.map((a: any) => a.form)).toEqual(["tap"]);
  expect(l.practice).toBeUndefined();
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(["ended"]);
});
test("An uncertain item needs confirmation. Next skips just this scene", async ({ page }) => {
  await fakeFinal(page, "i want blue", { blue: 0.24 });
  await expect(page.locator(".choice.confirm")).toHaveText("Blue?");
  await snap(page, "confirm");
  await b(page, "Next").click();
  await expect(b(page, "Bunny")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("0");
  expect((await lesson(page)).attempts).toEqual([]);
  expect((await lesson(page)).trip.picks.length).toBe(1);
  await b(page, "Next").click();
  await b(page, "Next").click();
  await expect(b(page, "Show pictures")).toBeVisible();
  await b(page, "Next").click();
  await expect(b(page, "Next story")).toBeVisible();
  expect((await lesson(page)).trip.picks).toHaveLength(4);
  expect((await lesson(page)).attempts).toEqual([]);
});
test("A weak article gives one star for the keyword. A child may leave a voluntary retry", async ({
  page,
}) => {
  await fakeFinal(page, "i want the blue dress", { the: 0.2 });
  await expect(page.locator(".wallet")).toHaveText("1");
  await page.locator(".say-more").click();
  await expect(page.locator(".model")).toHaveText("I want blue.");
  const l = await lesson(page);
  expect(l.attempts[0]).toMatchObject({ keywordOnly: true, form: "word", heard: "blue" });
  await b(page, "Easier").click();
  await expect(page.locator(".model")).toHaveText("Blue!");
  await b(page, "More").click();
  await b(page, "More").click();
  await expect(page.locator(".model")).toHaveText("I want the blue dress.");
  await b(page, "Next").click();
  await expect(b(page, "Bunny")).toBeVisible();
  expect((await lesson(page)).adaptation).toEqual(l.adaptation);
  await expect(page.locator(".wallet")).toHaveText("1");
});
test("Next interrupts a live mic. No delayed reply, bonus or mic restart", async ({ page }) => {
  await scriptedMic(page, ["want-blue", "see-bunny"]);
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".listening[data-ready]")).toBeEnabled({ timeout: 15000 });
  await b(page, "Next").click();
  await expect(b(page, "Bunny")).toBeVisible();
  await page.waitForTimeout(3100);
  expect((await lesson(page)).attempts).toEqual([]);
  expect((await lesson(page)).trip.picks).toHaveLength(1);
  await expect(page.locator(".wallet")).toHaveText("0");
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(["ended"]);
});
test("Level stays after restart. Next is reachable on every page, including while changing length", async ({
  page,
}) => {
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "For grown-ups").click();
  await expect(b(page, "자동")).toHaveAttribute("aria-pressed", "true");
  await b(page, "문장").click();
  await snap(page, "levels");
  await b(page, "Close").click();
  await page.reload();
  await b(page, "Blue").click();
  await expect(page.locator(".model")).toHaveText("I want the blue dress.");
  await b(page, "Easier").click();
  await expect(page.locator(".model")).toHaveText("I want blue.");
  for (const [width, height] of [
    [1280, 752],
    [1024, 592],
    [800, 1232],
    [960, 552],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Easier", "More", "Slowly", "Record", "Next"])
      await expect(b(page, name)).toBeInViewport({ ratio: 0.94 });
    const fit = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(fit, "fit " + width).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 752 });
  await snap(page, "steps");
  await b(page, "Next").click();
  await b(page, "Bunny").click();
  await expect(page.locator(".model")).toHaveText("I see a bunny!");
  await b(page, "For grown-ups").click();
  await b(page, "한 단어").click();
  await b(page, "Close").click();
  await expect(page.locator(".model")).toHaveText("Bunny!");
});
test("One real word advances. A voluntary short sentence gets just one extra star", async ({ page }) => {
  test.setTimeout(39000);
  await scriptedMic(page, ["blue", "short-blue"]);
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".wallet")).toHaveText("1", { timeout: 14000 });
  await page.locator(".say-more").click();
  await expect(page.locator(".model")).toHaveText("I want blue.");
  await expect(page.locator(".talk.listening")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 13000 });
  await expect(b(page, "Bunny")).toBeVisible();
  const l = await lesson(page);
  expect(l.attempts.map((a: any) => [a.form, a.onModel])).toEqual([
    ["word", false],
    ["sentence", true],
  ]);
  expect(l.adaptation.recent).toHaveLength(1);
});
