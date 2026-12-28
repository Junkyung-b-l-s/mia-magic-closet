import { test, expect } from "@playwright/test";
import { scriptedMic } from "./fixtures";

test("A spoken wish previews the requested item but cannot spend stars", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await scriptedMic(page, ["want-rainbow", "want-rainbow", "want-blue"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const shot = async (id: string) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/wish-" + id + ".png" });
  };
  await button("My closet").click();
  const dialog = page.locator("dialog");
  const request = async () => {
    await button("Say a wish").click();
    await expect(button("Stop")).toBeVisible();
    await expect(button("Say a wish")).toBeVisible({ timeout: 12000 });
  };
  await request();
  await expect(dialog.getByAltText("Princess in the rainbow dress")).toBeVisible();
  await expect(dialog.locator(".closet-voice .coin")).toHaveText("1");
  await expect(dialog.locator(".wish-heard")).toContainText("I want the rainbow dress");
  await shot("rainbow");
  // A resting pointer on the bottom edge must not start a hover / unhover cycle.
  const wish = button("Say a wish");
  const box = (await wish.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1);
  const heights = await wish.evaluate(async (button) => {
    const positions: number[] = [];
    for (let frame = 0; frame < 6; frame++) {
      await new Promise(requestAnimationFrame);
      positions.push(button.getBoundingClientRect().top);
    }
    return positions;
  });
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.05);
  await request();
  await expect(dialog.locator(".closet-voice .coin")).toHaveText("1");
  await request();
  await expect(dialog.getByAltText("Princess in the blue dress")).toBeVisible();
  await expect(dialog.locator(".closet-voice .coin")).toHaveText("2");
  await expect(dialog.getByRole("button", { name: /Keep for/ })).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!).owned),
  ).not.toContain("dress-blue");
  for (const [width, height] of [
    [320, 568],
    [1120, 780],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(dialog.getByRole("button", { name: /Keep for/ })).toBeInViewport({ ratio: 0.98 });
    await shot("blue-" + width);
  }
  await dialog.getByRole("button", { name: /Keep for/ }).click();
  await button("Close").click();
  await expect(page.locator(".wallet")).toHaveText("0");
  await expect(page.locator(".prompt h2")).toHaveText("Pink or blue?");
  await expect(page.getByAltText("Princess in the blue dress")).toBeVisible();
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(["ended", "ended", "ended"]);
  expect(errors).toEqual([]);
});
