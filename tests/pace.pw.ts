import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";

async function pausedSpeech(page: Page) {
  await page.addInitScript(() => {
    const getUserMedia = async () => {
      const c = new AudioContext();
      const dest = c.createMediaStreamDestination();
      const parts = await Promise.all(
        ["starter-want", "dress-blue"].map(async (key) => {
          const input = await fetch("/mia/" + key + ".mp3");
          const source = c.createBufferSource();
          source.buffer = await c.decodeAudioData(await input.arrayBuffer());
          source.connect(dest);
          return source;
        }),
      );
      const track = dest.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        void c.close();
      };
      Object.assign(window, { track });
      const first = c.currentTime + 8.4;
      parts[0].start(first);
      parts[1].start(first + parts[0].buffer!.duration + 5.5);
      return dest.stream;
    };
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
  });
}

test("Start after eight seconds and pause mid-sentence while live words stay on screen", async ({ page }) => {
  test.setTimeout(44000);
  await pausedSpeech(page);
  await page.setViewportSize({ width: 1280, height: 750 });
  await page.goto("/");
  await page.getByRole("button", { name: "Mute" }).click();
  await page.getByRole("button", { name: "Record" }).click();
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 13000 });
  const start = Date.now();
  await expect(page.locator(".live-words")).toHaveText("I want", { timeout: 12400 });
  expect(Date.now() - start).toBeGreaterThan(7500);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeEnabled();
  await page.waitForTimeout(3600);
  await expect(page.locator(".live-words")).toHaveText("I want");
  await expect(page.locator(".wallet")).toHaveText("0");
  expect(await page.evaluate(() => localStorage.getItem("showcase.lesson"))).toBeNull();
  expect(await page.evaluate(() => (window as any).track.readyState)).toBe("live");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/pause.png" });
  await expect(page.locator(".live-words")).toContainText(/I want (a |the )?blue dress/i, { timeout: 8500 });
  await expect(page.locator(".wallet")).toHaveText("0");
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeEnabled();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/whole.png" });
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 6800 });
  const attempts = await page.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson")!).attempts);
  expect(attempts).toHaveLength(1);
  expect(attempts[0]).toMatchObject({ id: "dress-blue", form: "sentence" });
  console.log("Single joined answer after a late start and a long pause", attempts[0].heard);
});

test("Stop confirms speech promptly and Cancel discards it without a log", async ({ page }) => {
  await scriptedMic(page, ["want-blue", "want-blue"]);
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Mute").click();
  await button("Record").click();
  await expect(page.locator(".live-words")).toContainText(/blue/, { timeout: 11000 });
  await button("Cancel recording").click();
  await expect(page.locator(".live-words")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("showcase.lesson"))).toBeNull();
  await button("Record").click();
  await expect(page.locator(".live-words")).toContainText("I want the blue dress");
  await button("Stop").click();
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 1800 });
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(["ended", "ended"]);
});

test("Mia slows all audio, remembers the parent setting, and keeps the slow replay slower", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      Object.assign(window, { rate: this.playbackRate, pitch: this.preservesPitch });
      return start.call(this);
    };
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const pace = () => page.evaluate(() => [(window as any).rate, (window as any).pitch]);
  await page.goto("/");
  await button("Listen again").click();
  await expect.poll(pace).toEqual([0.75, true]);
  await button("For grown-ups").click();
  await page.getByRole("button", { name: /더 천천히/ }).click();
  await expect.poll(pace).toEqual([0.65, true]);
  await button("더 길게").click();
  await page.reload();
  await button("For grown-ups").click();
  await expect(button("더 길게")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /더 천천히/ })).toHaveAttribute("aria-pressed", "true");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/pace.png" });
  await button("Close").click();
  await button("Blue").click();
  await expect.poll(pace).toEqual([0.65, true]);
  await button("Slowly").click();
  await expect.poll(pace).toEqual([0.58, true]);
});
