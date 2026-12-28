import { test, expect } from "@playwright/test";
import { begin } from "../src/stories";
import { cleanText } from "../src/words";

test("Show one correction at a time and separate a wrong choice from bad grammar", async ({ page }) => {
  const now = Date.now();
  const attempt = (text: string, kind: string, id: string, goalId?: string) => ({
    kind,
    id,
    goalId,
    at: now,
    fit: !goalId,
    heard: cleanText(text),
    form: "phrase",
    hint: false,
    onModel: false,
  });
  const attempts = [
    attempt("Blue please", "choose", "dress-blue"),
    attempt("I want blue dress", "choose", "dress-blue"),
    attempt("I really like the blue dress", "choose", "dress-blue"),
    attempt("I see a kitten", "listen", "pet-kitten", "pet-bunny"),
    attempt("My dress blue", "recall", "dress-blue"),
  ];
  await page.goto("/");
  await page.evaluate((data) => localStorage.setItem("showcase.lesson", JSON.stringify(data)), {
    trip: { ...begin(), picks: ["dress-blue", "pet-bunny", "wand-heart", "dress-blue"] },
    practice: { tries: 0, step: 2 },
    attempts,
  });
  await page.reload();
  await expect(page.locator(".model")).toContainText("My dress is blue");
  await expect(page.locator(".follow [data-gap]")).toHaveText("is");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/gap.png" });
  await page.getByRole("button", { name: "For grown-ups" }).click();
  await expect(page.locator(".numbers b")).toHaveText(["1", "4", "0"]);
  await expect(page.locator(".recents li").nth(0)).toContainText("사이에 is");
  await expect(page.locator(".recents li").nth(1)).toContainText("I see a bunny");
  await expect(page.locator(".recents li").nth(1)).toContainText("문장, 다른 선택");
  await expect(page.locator(".recents li").nth(3)).toContainText("a나 the");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/review.png" });
  await page.setViewportSize({ width: 320, height: 568 });
  expect(await page.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator(".model")).toBeVisible();
});

test("Existing stars, outfit and the current turn survive a broken browser save", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("showcase.lesson", "{broken");
    localStorage.setItem("showcase.book", "null");
    localStorage.setItem(
      "mia-showcase.wardrobe.v1",
      JSON.stringify({
        owned: ["dress-rainbow", "pet-unicorn", "crown-gold"],
        stars: 6,
        wearing: { pet: "pet-unicorn", crown: "crown-gold", dress: "dress-rainbow" },
      }),
    );
  });
  await page.reload();
  await expect(page.locator(".wallet")).toHaveText("6");
  await expect(page.getByAltText("Princess in the rainbow dress")).toBeVisible();
  await expect(page.locator(".portrait .accessory")).toHaveAttribute("alt", "gold crown");
  await expect(page.getByRole("button", { name: "Say hello to the unicorn" })).toBeVisible();
  await expect(page.locator(".prompt h2")).toHaveText("Pink or blue?");
  await page.getByRole("button", { name: "Say hello to the unicorn" }).click();
  await expect(page.locator(".pet-unicorn[data-greeted]")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("6");
});

test("Family photo invite leaves the pet free to tap after an update", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "mia-showcase.wardrobe.v1",
      JSON.stringify({ owned: ["pet-unicorn"], wearing: { pet: "pet-unicorn" } }),
    ),
  );
  await page.goto("/");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [720, 1024],
    [1180, 805],
    [1138, 640],
    [1320, 732],
  ]) {
    await page.setViewportSize({ width, height });
    const pet = page.getByRole("button", { name: "Say hello to the unicorn" });
    await pet.click({ trial: true, timeout: 2000 });
    const friend = await pet.boundingBox();
    const invitation = await page.locator(".mirror-hello").boundingBox();
    expect(friend!.x + friend!.width).toBeLessThan(invitation!.x);
  }
});
