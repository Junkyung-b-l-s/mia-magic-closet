import { expect, test } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { scriptedMic } from "./fixtures";

test("From a word to a sentence, then finish the story hands-free", async ({ browser, baseURL }) => {
  test.setTimeout(130000);
  const dir = process.env.MIA_VIDEO;
  const context = await browser.newContext({
    viewport: { width: 1080, height: 790 },
    reducedMotion: "no-preference",
    ...(dir ? { recordVideo: { dir, size: { width: 1080, height: 790 } } } : {}),
  });
  const page = await context.newPage();
  const errors: string[] = [];
  if (process.env.MIA_TRACE)
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 170));
    });
  page.on("pageerror", (error) => errors.push(error.message));
  const external: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(baseURL!)) external.push(r.url());
  });
  await scriptedMic(page, ["blue", "see-bunny", "like-wand-heart", "my-blue"]);
  const shot = async (id: string) => {
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "journey-" + id + ".png") });
  };
  await page.goto(baseURL!);
  await expect(page.getByAltText("Princess in the pink dress")).toBeVisible();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  try {
    if (dir) {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1100);
    }
    await button("Record").click();
    await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 12500 });
    await shot("listen");
    await expect(page.locator(".wallet")).toHaveText("1", { timeout: 12500 });
    await expect(page.locator(".say-more")).toBeVisible();
    await expect(page.locator(".cheer")).toContainText("I want blue.");
    await shot("model");
    await expect(page.locator(".wallet")).toHaveText("3", { timeout: 18000 });
    await expect(page.locator(".cheer")).toBeVisible();
    await shot("sentence");
    await expect(page.locator(".wallet")).toHaveText("5", { timeout: 20000 });
    await expect(page.locator(".mystery")).toBeVisible();
    await expect(page.locator(".wallet")).toHaveText("7", { timeout: 20000 });
    await expect(button("Next story")).toBeVisible();
    await shot("end");
    await page.waitForFunction(() => {
      const events = (window as any).events;
      return events.some((e: { id: string }) => e.id === "party") && events.at(-1)?.role === "end";
    });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson")!));
    expect(saved.attempts.map((a: any) => a.form)).toEqual(["word", "sentence", "sentence", "sentence"]);
    const tracks = await page.evaluate(() =>
      (window as any).tracks.map((x: MediaStreamTrack) => x.readyState),
    );
    expect(tracks).toEqual(Array(4).fill("ended"));
    expect(external).toEqual([]);
    if (dir) {
      await page.waitForTimeout(550);
      await button("My book").click();
      await page.waitForTimeout(550);
      await button("Read to me").click();
      await expect(button("Stop")).toBeVisible();
      await shot("read");
      await expect(button("Read to me")).toBeVisible({ timeout: 18000 });
      await button("Close").click();
      await page.waitForTimeout(390);
    }
    await button("For grown-ups").click();
    await expect(page.getByText("My dress is blue", { exact: true })).toBeVisible();
    await shot("parent");
    if (dir) {
      await page.waitForTimeout(2700);
      await button("Close").click();
      await page.waitForTimeout(860);
    }
    expect(errors).toEqual([]);
  } finally {
    const events = await page.evaluate(() => [
      ...(window as any).events,
      { role: "finish", time: performance.now(), id: "close" },
    ]);
    if (process.env.MIA_TRACE) console.log(errors, (await page.locator(".activity").innerText()).slice(-120));
    if (dir || process.env.MIA_TRACE) console.log(events);
    if (dir) writeFileSync(join(dir, "events.json"), JSON.stringify(events));
    await context.close();
  }
});
