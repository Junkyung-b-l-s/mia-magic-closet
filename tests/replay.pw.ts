import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";

async function setup(page: Page, mode: string, phrases = ["want-blue", "pet-bunny"]) {
  await scriptedMic(page, phrases, mode === "tap" ? 2.8 : 0.44);
  await page.addInitScript((mode) => {
    localStorage.setItem("showcase.replay", JSON.stringify(mode));
    const w = window as any;
    w.takes = [];
    const begin = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (
        this.buffer &&
        this.buffer.duration > 0.35 &&
        w.tracks?.length &&
        w.tracks.every((t: MediaStreamTrack) => t.readyState === "ended")
      ) {
        const samples = this.buffer.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < samples.length; i += 10) peak = Math.max(peak, Math.abs(samples[i]));
        w.takes.push({
          seconds: this.buffer.duration,
          rate: this.playbackRate.value,
          peak,
          tracks: w.tracks.length,
          ms: performance.now(),
        });
      }
      return begin.apply(this, args);
    };
  }, mode);
  await page.goto("/");
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const takes = (page: Page) => page.evaluate(() => (window as any).takes);
test("Manual comparison cancels the next mic, keeps natural speed and earns no repeat stars", async ({
  page,
}) => {
  test.setTimeout(41000);
  await setup(page, "tap");
  await button(page, "Mute").click();
  await button(page, "Record").click();
  const me = button(page, "My voice");
  await expect(me).toBeEnabled({ timeout: 12000 });
  expect(await takes(page)).toHaveLength(0);
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 6000 });
  await me.click();
  await expect(me).toHaveAttribute("aria-pressed", "true");
  const [take] = await takes(page);
  expect(take.tracks).toBe(2);
  expect(take.rate).toBe(1);
  expect(take.peak).toBeGreaterThan(0.01);
  expect(take.seconds).toBeGreaterThan(0.8);
  expect(take.seconds).toBeLessThan(3.5);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/my-turn.png" });
  await button(page, "Mia’s example").click();
  await expect
    .poll(() => page.evaluate(() => (window as any).events.filter((e: any) => e.role === "mia").at(-1)?.id))
    .toBe("want-blue");
  await me.click();
  expect(await takes(page)).toHaveLength(2);
  await expect(page.locator(".wallet")).toHaveText("2");
  const storage = await page.evaluate(() => Object.values(localStorage).join(""));
  expect(storage.length).toBeLessThan(4000);
  expect(storage).not.toContain("audio/");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(me).toBeDisabled();
  await expect(page.locator(".wallet")).toHaveText("2");
});
test("Auto mode plays once before Mia after a scored sentence, then yields to the next question", async ({
  page,
}) => {
  test.setTimeout(39000);
  await setup(page, "auto");
  await button(page, "Record").click();
  await expect(button(page, "My voice")).toHaveAttribute("aria-pressed", "true", { timeout: 21500 });
  await expect(page.locator(".wallet")).toHaveText("2");
  const [take] = await takes(page);
  expect(take.tracks).toBe(1);
  await expect(button(page, "My voice")).toHaveAttribute("aria-pressed", "false");
  await expect
    .poll(() => page.evaluate(() => (window as any).events.filter((e: any) => e.role === "mia").at(-1)?.id))
    .toBe("want-blue");
  const ms = await page.evaluate(
    () => (window as any).events.filter((e: any) => e.role === "mia").at(-1).time,
  );
  expect(ms - take.ms).toBeGreaterThan(take.seconds * 1000 - 150);
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 11500 });
  await expect(button(page, "My voice")).toBeDisabled({ timeout: 4000 });
  expect(await takes(page)).toHaveLength(1);
});
test("An adult can disable recordings while keeping voice answers", async ({ page }) => {
  await setup(page, "tap");
  await button(page, "For grown-ups").click();
  await button(page, "끄기").click();
  await button(page, "Close").click();
  await button(page, "Mute").click();
  await button(page, "Record").click();
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 13500 });
  await expect(button(page, "My voice")).toHaveCount(0);
  expect(await takes(page)).toHaveLength(0);
});
test("Closet offers the latest wish once and drops it on changing shelves", async ({ page }) => {
  await setup(page, "tap");
  await button(page, "Mute").click();
  await button(page, "My closet").click();
  await button(page, "Say a wish").click();
  await expect(button(page, "My voice")).toBeVisible({ timeout: 12500 });
  await button(page, "My voice").click();
  expect(await takes(page)).toHaveLength(1);
  await button(page, "Crown").click();
  await expect(button(page, "My voice")).toHaveCount(0);
  await expect(page.locator(".closet-voice .coin")).toHaveText("1");
});
