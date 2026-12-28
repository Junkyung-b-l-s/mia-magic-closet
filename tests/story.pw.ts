import { test, expect } from "@playwright/test";
import { stories } from "../src/stories";
import { ITEMS } from "../src/wardrobe";
import { shortName } from "../src/words";

const nameOf = (id: string) => shortName(ITEMS.find((item) => item.id === id)!);

for (const [i, story] of stories.entries()) {
  test("Play through " + story.title, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize(i % 2 ? { width: 375, height: 667 } : { width: 1150, height: 768 });
    const shot = async (name: string) => {
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + "/" + story.id + "-" + name + ".png" });
    };
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("Mute").click();
    await button("Choose a story").click();
    if (i === 1 || !i) await shot("shelf");
    await button(story.title).click();
    const tap = async (id: string) => {
      const text = nameOf(id);
      const btn = page.locator(".choice").filter({ hasText: new RegExp("^" + text + "$", "i") });
      await expect(btn).toBeInViewport({ ratio: 0.95 });
      await btn.click();
    };
    await tap(story.first[2]);
    await expect(page.locator(".wallet")).toHaveText("1");
    await page.reload();
    await expect(button("Record")).toBeVisible();
    await expect(button("Record")).toBeInViewport({ ratio: 0.97 });
    await shot("sentence");
    await button("Next").click();
    await tap(story.find[2]);
    await expect(page.locator(".wallet")).toHaveText("1");
    await expect(page.locator(".choice.nudge")).toBeVisible();
    await tap(story.find[1]);
    await button("Next").click();
    await tap(story.wish[2]);
    await button("Next").click();
    await expect(button("Show pictures")).toBeVisible();
    await expect(page.locator(".world .stage-frame")).toHaveCount(0);
    await expect(page.locator(".choice")).toHaveCount(0);
    await shot("remember");
    await button("Show pictures").click();
    await tap(story.first[1]);
    await expect(page.locator(".wallet")).toHaveText("3");
    await tap(story.first[2]);
    await button("Next").click();
    await expect(button("Next story")).toBeVisible();
    await expect(button("Next story")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".wallet")).toHaveText("4");
    await shot("end");
    await page.reload();
    await expect(button("Next story")).toBeVisible();
    await button("Next story").click();
    await expect(page.locator(".chapter")).toContainText(stories[(i + 1) % stories.length].title);
    await expect(page.locator(".wallet")).toHaveText("4");
    expect(errors).toEqual([]);
  });
}
