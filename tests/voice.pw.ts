import { chromium, test, expect, type Page } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

function checkTraffic(page: Page) {
  const sent: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if ((url.protocol.startsWith("http") && url.hostname !== "127.0.0.1") || request.method() !== "GET")
      sent.push(request.url());
  });
  return sent;
}

test("Real local recognizer via a synthetic Chromium microphone", async ({ baseURL }) => {
  const dir = mkdtempSync(join(tmpdir(), "mia-test-"));
  const input = join(dir, "voice.wav");
  const file = process.env.MIA_FIXTURE || "public/mia/blue-please.mp3";
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-i",
    file,
    "-af",
    "adelay=550:all=1,apad=pad_dur=10",
    "-ar",
    "48000",
    "-ac",
    "1",
    "-c:a",
    "pcm_s16le",
    input,
  ]);
  const browser = await chromium.launch({
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-audio-capture=" + input,
    ],
  });
  try {
    const page = await browser.newPage();
    if (process.env.MIA_TRACE) {
      page.on("console", (e) => console.log(e.type(), e.text().slice(0, 190)));
      page.on("pageerror", (e) => console.log(e));
      page.on("requestfailed", (req) => console.log(req.url(), req.failure()));
    }
    const network = checkTraffic(page);
    await page.addInitScript(() => {
      const tracks: MediaStreamTrack[] = [];
      Object.assign(window, { tracks });
      const mic = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (config) => {
        const stream = await mic(config);
        tracks.push(...stream.getTracks());
        return stream;
      };
    });
    await page.goto(baseURL!);
    await page.getByRole("button", { name: "Record" }).click();
    await expect(page.locator(".talk")).toHaveText("Stop", { timeout: 12000 });
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/talk.png" });
    await expect(page.locator(".wallet")).toHaveText("1", { timeout: 10000 });
    await expect(page.getByAltText("Princess in the blue dress")).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson")!).attempts.at(-1).heard),
    ).toContain("blue");
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!).spoken),
    ).toEqual([]);
    expect(
      await page.evaluate(() => (window as any).tracks.map((x: MediaStreamTrack) => x.readyState)),
    ).toEqual(["ended"]);
    expect(network).toEqual([]);
  } finally {
    await browser.close();
    rmSync(dir, { force: true, recursive: true });
  }
});

test("denied microphone access leaves a playable game", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Record" }).click();
  await expect(page.getByText("Mic off. Tap a picture!")).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Blue", exact: true }).click();
  await expect(page.locator(".wallet")).toHaveText("1");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!).spoken),
  ).toEqual([]);
});
