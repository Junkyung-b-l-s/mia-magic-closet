import { test, expect, type Page } from "@playwright/test";

async function silent(page: Page, wait = false) {
  await page.addInitScript(async (delayed: boolean) => {
    const tracks: MediaStreamTrack[] = [];
    const getUserMedia = () =>
      new Promise<MediaStream>((resolve) => {
        const allow = () => {
          const ctx = new AudioContext();
          const stream = ctx.createMediaStreamDestination().stream;
          const track = stream.getAudioTracks()[0];
          tracks.push(track);
          const end = track.stop.bind(track);
          track.stop = () => {
            end();
            void ctx.close().catch(() => {});
          };
          resolve(stream);
        };
        Object.assign(window, { allow, tracks });
        if (!delayed) allow();
      });
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
  }, wait);
  await page.goto("/");
  await page.getByRole("button", { name: "Mute" }).click();
  await page.getByRole("button", { name: "Record" }).click();
}
const states = (page: Page) =>
  page.evaluate(() => (window as any).tracks?.map((t: MediaStreamTrack) => t.readyState));

test("A late permission reply is released even after Cancel", async ({ page }) => {
  await silent(page, true);
  await page.waitForFunction(() => typeof (window as any).allow === "function");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.evaluate(() => (window as any).allow());
  await expect.poll(() => states(page)).toEqual(["ended"]);
  await expect(page.locator(".wallet")).toHaveText("0");
  expect(await page.evaluate(() => localStorage.getItem("showcase.lesson"))).toBeNull();
  await expect(page.getByRole("button", { name: "My voice" })).toBeDisabled();
});

test("Changing tabs stops the active stream and never automatically restarts it", async ({ page }) => {
  await silent(page);
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 12000 });
  expect(await states(page)).toEqual(["live"]);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("button", { name: "Record" })).toBeVisible();
  expect(await states(page)).toEqual(["ended"]);
  await expect(page.locator(".wallet")).toHaveText("0");
});

test("Silence earns nothing and releases the mic after a single listening window", async ({ page }) => {
  await silent(page);
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 12000 });
  test.setTimeout(40000);
  await page.waitForTimeout(8100);
  expect(await states(page)).toEqual(["live"]);
  await expect(page.locator(".cue")).toHaveText("Ready? Tap the mic to talk.", { timeout: 16500 });
  expect(await states(page)).toEqual(["ended"]);
  await expect(page.locator(".wallet")).toHaveText("0");
  expect(await page.evaluate(() => localStorage.getItem("showcase.lesson"))).toBeNull();
  await page.getByRole("button", { name: "Blue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Record" })).toBeVisible();
});

test("Touch and replay do not prompt for a microphone or download the speech model", async ({
  page,
  baseURL,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (
      r.url().startsWith("http") &&
      (!r.url().startsWith(baseURL!) || r.url().includes("/models/") || r.method() !== "GET")
    )
      sent.push(r.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia() {
          (window as any).asked = true;
          throw new Error("unexpected");
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Blue", exact: true }).click();
  await page.getByRole("button", { name: "Slowly" }).click();
  await expect(page.locator(".reading").first()).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  expect(await page.evaluate(() => !!(window as any).asked)).toBe(false);
  expect(sent).toEqual([]);
});
