import { expect, test } from "@playwright/test";
import { begin } from "../src/stories";

test("The child can reopen the last scene, hear four sentences and turn the page", async ({ page }) => {
  const last = { ...begin(), picks: ["dress-blue", "pet-bunny", "wand-heart", "dress-blue"] };
  const other = {
    ...begin("flight"),
    picks: ["wings-butterfly", "pet-unicorn", "wand-rainbow", "wings-butterfly"],
  };
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(
    ([trip, other]) => {
      localStorage.setItem("showcase.lesson", JSON.stringify({ trip, attempts: [], practice: { tries: 0 } }));
      localStorage.setItem("showcase.book", JSON.stringify([other]));
      localStorage.setItem("showcase.sound", "false");
    },
    [last, other],
  );
  await page.reload();
  await page.evaluate(() => {
    const names: string[] = [];
    Object.assign(window, { names });
    const audio = window.Audio;
    window.Audio = class extends audio {
      constructor() {
        super();
        this.onplaying = () => names.push(this.src.split("/").pop()!);
      }
    } as any;
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const capture = async (id: string) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/book-" + id + ".png" });
  };
  await button("Next").click();
  await button("My book").click();
  await expect(page.locator("dialog .story-lines>button")).toHaveCount(4);
  await expect(page.locator("dialog").getByAltText("Princess in the blue dress")).toBeVisible();
  await button("Read to me").click();
  await expect(page.locator(".reading").first()).toBeVisible();
  await capture("reading");
  await expect(button("Read to me")).toBeVisible({ timeout: 18000 });
  expect(await page.evaluate(() => (window as any).names)).toEqual([
    "want-blue.mp3",
    "see-bunny.mp3",
    "like-wand-heart.mp3",
    "my-blue.mp3",
  ]);
  await button("Next page").click();
  await expect(page.locator("dialog h3")).toHaveText("Rainbow Flight");
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(button("Read to me")).toBeInViewport({ ratio: 1 });
    await capture(String(width));
  }
  await button("Read to me").click();
  await button("Previous page").click();
  await expect(button("Read to me")).toBeVisible();
  await button("Close").click();
  await button("Next story").click();
  await page.reload();
  await button("Choose a story").click();
  await expect(page.locator("dialog .badge")).toHaveCount(2);
  await button("My book").click();
  await expect(page.locator("dialog h3")).toHaveText("Bunny’s Party");
  await button("Close").click();
  await expect(page.locator(".wallet")).toHaveText("0");
  await button("For grown-ups").click();
  await page.getByText("기록과 설정").click();
  await page.getByText("처음부터 다시").click();
  await page.getByText("모두 지우기").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("showcase.book")!))).toEqual([]);
  expect(errors).toEqual([]);
});

test("Small joint motions leave the costume anchored and respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const joint = page.locator(".portrait");
  const base = page.locator(".gown");
  const head = page.locator(".letter .pet-head");
  await expect(joint).toHaveCSS("animation-name", "watch");
  await expect(head).toHaveCSS("animation-name", "curious");
  await expect(page.locator(".letter .ear")).toHaveCSS("animation-name", "twitch");
  await page.evaluate(() => document.fonts.ready);
  const before = await base.boundingBox();
  await page.locator(".world").evaluate((el) => el.setAttribute("data-pose", "listening"));
  await expect(joint).toHaveCSS("rotate", "-2.4deg");
  expect(await base.boundingBox()).toEqual(before);
  await page.locator(".world").evaluate((el) => el.setAttribute("data-pose", "happy"));
  await expect(joint).toHaveCSS("animation-name", "nod");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(joint).toHaveCSS("animation-name", "none");
  await expect(joint).toHaveCSS("rotate", "none");
  await expect(head).toBeHidden();
  await expect(base).toHaveCSS("clip-path", "none");
});
