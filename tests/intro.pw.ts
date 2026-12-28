import { test, expect, type Page } from "@playwright/test";

const capture = async (page: Page, file: string) => {
  if (process.env.SHOTS) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: process.env.SHOTS + "/" + file + ".png" });
  }
};

test("Start at zero. A try-on is instant, one star, and never a purchase.", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Pink or blue?" })).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("0");
  await page.getByRole("button", { name: "Listen again" }).click();
  await expect(page.getByAltText("Princess in the pink dress")).toBeVisible();
  await capture(page, "first");
  await page.getByRole("button", { name: "Blue", exact: true }).dblclick();
  await expect(page.getByAltText("Princess in the blue dress")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("1");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!).owned),
  ).not.toContain("dress-blue");
  await capture(page, "won");
  await expect(page.locator(".model")).toContainText("Blue!");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kitten", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kitten", exact: true }).click();
  await expect(page.locator(".wallet")).toHaveText("1");
  await page.getByRole("button", { name: "Bunny", exact: true }).click();
  await expect(page.locator(".wallet")).toHaveText("2");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Heart", exact: true })).toBeVisible();
  await capture(page, "bunny");
  await page.getByRole("button", { name: "My closet" }).click();
  await page.getByRole("button", { name: /Blue dress/ }).click();
  await capture(page, "closet");
  await expect(page.locator("dialog .coin").first()).toHaveText("2");
  await page.getByRole("button", { name: /Keep for/ }).click();
  await expect(page.locator(".wallet")).toHaveText("0");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByAltText("Princess in the blue dress")).toBeVisible();
  expect(errors).toEqual([]);
});

test("All shelves allow previews at zero stars. Touch preview does not spend.", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "My closet" }).click();
  const tabs = page.locator(".tabs button");
  await expect(tabs).toHaveCount(8);
  let count = 0;
  for (const tab of await tabs.all()) {
    await tab.click();
    for (const item of await page.locator(".rack button").all()) {
      await item.click();
      count++;
      await expect(item).toHaveAttribute("aria-pressed", "true");
    }
  }
  expect(count).toBe(50);
  await expect(page.locator(".wallet")).toHaveText("0");
  await capture(page, "closet-mobile");
});

test("Both choices and primary action fit the first view", async ({ page }) => {
  await page.goto("/");
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 700],
    [390, 844],
    [430, 932],
    [524, 837],
    [768, 1024],
    [961, 837],
    [1366, 768],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".choice").first()).toBeInViewport({ ratio: 0.98 });
    await expect(page.locator(".activity .talk")).toBeInViewport({ ratio: 0.98, timeout: 600 });
    await expect(page.locator(".activity .cue")).toBeInViewport({ ratio: 0.98, timeout: 900 });
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
    await capture(page, "home-" + width);
  }
});
