import { test, expect, type Page } from "@playwright/test";
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

async function trace(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.played = [];
    const stars: Animation[] = [];
    w.awardFrames = () =>
      stars
        .filter((m) => m.playState !== "idle")
        .map((motion) => {
          const track = motion.effect as KeyframeEffect;
          return {
            name: track.target?.className,
            timing: track.getTiming(),
            path: track
              .getKeyframes()
              .map((k) => k.transform)
              .filter(Boolean),
          };
        });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const key = this.src.split("/").pop();
      w.played.push("start " + key);
      this.addEventListener("ended", () => w.played.push("end " + key), { capture: true, once: true });
      return play.call(this);
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const motion = animate.call(this, keyframes, options);
      if (this.closest(".prize") || this.matches(".wallet .coin")) {
        stars.push(motion);
      }
      return motion;
    };
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}
test("A star arcs into the wallet with one full chime before Mia reads the model", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await trace(page);
  await press(page, "Blue");
  await expect(page.locator(".prize .prize-total")).toHaveText("+1");
  await expect(page.locator(".wallet")).toHaveText("1");
  const path = await page.evaluate(
    () => (window as any).awardFrames() as { name: string; timing: EffectTiming; path: string[] }[],
  );
  expect(path.filter((m) => m.name.includes("prize-spark"))).toHaveLength(26);
  expect(path.filter((m) => m.name.includes("coin-shard"))).toHaveLength(10);
  const gem = path.find((m) => m.name.includes("flying-gem"))!;
  expect(gem.path.length).toBeGreaterThan(6);
  expect(gem.path[gem.path.length - 1]).toContain("335deg");
  expect(path.find((m) => m.name === "coin")?.timing.delay).toBeGreaterThan(700);
  if (process.env.SHOTS) {
    await page.waitForTimeout(240);
    await page.screenshot({ path: process.env.SHOTS + "/a-star.png" });
  }
  await expect
    .poll(() => page.evaluate(() => (window as any).played.slice(0, 3)))
    .toEqual(["start prize.mp3", "end prize.mp3", "start blue.mp3"]);
  await expect(page.locator(".prize .prize-total")).toBeHidden();
  await expect(page.locator(".wallet")).toHaveText("1");
});
test("Silent play and reduced motion keep the award without flying confetti", async ({ page }) => {
  await trace(page);
  await press(page, "Mute");
  await press(page, "Blue");
  await expect(page.locator(".prize .prize-total")).toHaveText("+1");
  const state = await page.evaluate(() => ({
    frames: (window as any).awardFrames(),
    played: (window as any).played,
  }));
  expect(state.frames.map((m: any) => m.name)).toEqual(["flying-gem", "prize-total"]);
  expect(new Set(state.frames[0].path).size).toEqual(1);
  expect(state.played).toEqual([]);
  await expect(page.locator(".wallet")).toHaveText("1");
});
