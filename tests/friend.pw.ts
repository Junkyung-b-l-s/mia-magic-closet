import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";
import { join } from "node:path";
import type { Journey } from "../src/adventure/journey";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
const saved = (page: Page): Promise<Journey> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("showcase.adventure.v1")!));
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "friend-" + name + ".png") });
};
async function open(page: Page, script: string[], mute = false) {
  await scriptedMic(page, script, 0.44, true);
  if (mute) await page.addInitScript(() => localStorage.setItem("showcase.sound", "false"));
  await page.goto("/?adventure");
  await click(page, "Play");
  await expect(page.locator(".q-model")).toHaveText("I need a bridge.");
}
async function answer(page: Page, auto = false) {
  await click(page, "Record");
  await expect(page.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 23000 });
  if (!auto) {
    await page.waitForTimeout(1650);
    if (await button(page, "Stop").isVisible()) await click(page, "Stop");
  }
}
const logs = (page: Page): Promise<{ time: number; id: string; role: string }[]> =>
  page.evaluate(() => (window as any).events);
test("a single word wins once, keeps the same prompt, finishes the cheers and moves without Next", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, ["trail-river-bridge-0", "trail-river-wood-2"]);
  await click(page, "Easier");
  await click(page, "Easier");
  await expect(page.locator(".q-model")).toHaveText("Bridge!");
  await answer(page, true);
  await expect(page.locator(".quest-stage")).toHaveAttribute("data-voice", "true");
  await expect(page.locator(".quest-stage")).toHaveAttribute("data-pose", "listening");
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 13000 });
  await expect(page.locator(".q-model")).toHaveText("Bridge!");
  await expect(page.locator(".wallet")).toHaveText("1");
  await expect(button(page, "Stay here")).toBeVisible();
  await expect(page.locator(".q-practice")).not.toContainText(/say more|try/i);
  await expect(page.locator(".q-hero .figure")).toHaveCSS("animation-name", /royal-thank-you/);
  await expect(page.locator(".q-friend .animal").first()).toHaveCSS("animation-name", /friend-leap/);
  await shot(page, "cheer");
  await expect(page.locator(".q-wordchip")).toContainText("wood", { timeout: 9800 });
  const history = await logs(page);
  const at = history.findIndex((x) => x.id === "friend-wonderful");
  expect(at).toBeGreaterThan(0);
  expect(history[at + 1].role).toBe("end");
  expect(history.filter((x) => x.role === "input")).toHaveLength(1);
  expect((await saved(page)).journal).toHaveLength(1);
  await expect(button(page, "My voice")).toBeDisabled();
  await answer(page);
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!");
  await expect(page.locator(".wallet")).toHaveText("3");
  await expect(page.locator(".q-wordchip")).toContainText("rope", { timeout: 9800 });
  expect((await saved(page)).journal).toHaveLength(2);
  await expect(button(page, "Record")).toBeVisible();
});
test("Phonics plays ordered phones and the blended word, pauses the clock and never starts the mic by itself", async ({
  page,
}) => {
  test.setTimeout(42000);
  await open(page, ["trail-river-bridge-0"], true);
  await click(page, "Phonics");
  const focus = page.getByRole("dialog", { name: "Sound it out" });
  await expect(focus).toBeVisible();
  await expect(focus.locator(".q-letter")).toHaveText(["b", "r", "i", "dge"]);
  await expect(page.locator(".q-clock")).toHaveAttribute("data-running", "false");
  await expect(focus.locator('.q-letter[aria-pressed="true"]')).toHaveCount(1);
  await shot(page, "phonics");
  await expect(button(page, "Blend sounds")).toBeVisible({ timeout: 8500 });
  let played = (await logs(page)).filter((x) => x.role !== "end");
  expect(played.map((x) => x.id)).toEqual(["b", "r", "i", "j", "trail-river-bridge-0"]);
  await click(page, "Sound 4 dge");
  await expect(button(page, "Blend sounds")).toBeVisible();
  played = (await logs(page)).filter((x) => x.role !== "end");
  expect(played[5].id).toBe("j");
  await click(page, "Blend sounds");
  await click(page, "Stop sounds");
  await click(page, "My turn");
  await expect(focus).toHaveCount(0);
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 24000 });
  await click(page, "Stay here");
  await page.waitForTimeout(2700);
  await expect(page.locator(".q-wordchip")).toContainText("bridge");
  expect((await saved(page)).rounds[0]?.marks[0].first?.source).toBe("hint");
});
test("manual replay and Phonics cancel auto next, restored marks never run timers, Pause can turn auto off", async ({
  page,
}) => {
  test.setTimeout(58000);
  await open(page, ["trail-river-bridge-2", "trail-river-wood-0"], true);
  await answer(page);
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!");
  await click(page, "My voice");
  await expect(button(page, "Stay here")).not.toBeVisible();
  await page.waitForTimeout(2700);
  await expect(page.locator(".q-wordchip")).toContainText("bridge");
  await click(page, "Phonics");
  await click(page, "Close");
  await page.reload();
  await click(page, "Continue");
  await expect(button(page, "Stay here")).toHaveCount(0);
  await click(page, "Pause");
  await click(page, "Auto next");
  await expect(button(page, "Auto next")).toHaveAttribute("aria-pressed", "false");
  await click(page, "Continue");
  await click(page, "Next");
  await answer(page);
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!");
  await page.waitForTimeout(3300);
  await expect(page.locator(".q-wordchip")).toContainText("wood");
  expect(await page.evaluate(() => localStorage.getItem("showcase.adventure.auto"))).toBe("false");
});
test("a voiced miss gets a friendly assisted transition without stars or a learning record", async ({
  page,
}) => {
  test.setTimeout(38000);
  await open(page, ["want-blue"], true);
  await answer(page);
  await expect(page.locator(".q-practice .cue")).toHaveText("Together!", { timeout: 5600 });
  await expect(page.locator(".q-wordchip")).toContainText("wood", { timeout: 7100 });
  const game = await saved(page);
  expect(game.journal[0].reply).toBeUndefined();
  expect(game.journal[0].first).toBeUndefined();
  expect(game.rounds[0]?.offer?.step).toBe(1);
  await expect(page.locator(".wallet")).toHaveText("0");
  await expect(page.locator(".q-hero .figure")).toHaveCSS("animation-name", "none");
});
