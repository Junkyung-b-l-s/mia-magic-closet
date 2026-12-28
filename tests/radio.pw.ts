import { test, expect, type Page } from "@playwright/test";
import { join } from "node:path";
import { scriptedMic } from "./fixtures";
import { getTurn, stories } from "../src/stories";
import { frame, lessonPlan, type Lesson } from "../src/lesson";
import { itemOf } from "../src/items";
import { modelText, type Step } from "../src/levels";
import { cleanText } from "../src/words";
const b = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const lesson = (p: Page): Promise<Lesson> =>
  p.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson") || "null"));
const shot = async (p: Page, name: string) => {
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, "radio-" + name + ".png") });
};
const skin = (p: Page, name: string) => b(p, name).evaluate((el) => getComputedStyle(el).backgroundColor);
const ready = (p: Page) => p.locator(".talk.listening[data-ready]");
const size = (p: Page, name: string) => b(p, name).boundingBox();

test("Rescue Radio keeps the same controls from Record to Stop to My voice and freezes the mic on replay", async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 1280, height: 752 });
  await scriptedMic(page, ["story-want-blue", "pet-bunny"], 1.5);
  await page.addInitScript(() => {
    localStorage.setItem("showcase.speakingStep", "4");
    const keep = () => {
      const el = document.querySelector<HTMLElement>(".radio-meter");
      if (el && parseFloat(el.style.getPropertyValue("--volume")) > 0.15) {
        (window as any).lit = Array.from(el.querySelectorAll("i")).filter(
          (i) => parseFloat(getComputedStyle(i).opacity) > 0.3,
        ).length;
      }
      requestAnimationFrame(keep);
    };
    requestAnimationFrame(keep);
  });
  await page.goto("/");
  await expect(page.locator(".radio-row button")).toHaveText(["Listen", "Record", "My voice"]);
  await expect(b(page, "My voice")).toBeDisabled();
  await expect(b(page, "Next")).toBeEnabled();
  await expect(page.locator(".cue")).toHaveText("Can I wear the … dress to the party?");
  expect(await skin(page, "Record")).toBe("rgb(4, 120, 205)");
  expect(await skin(page, "Next")).toBe("rgb(255, 228, 65)");
  await page.evaluate(() => document.fonts.ready);
  const x = (await size(page, "Record"))!;
  await shot(page, "idle");
  await b(page, "Listen").click();
  await expect(b(page, "Listen")).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => page.evaluate(() => (window as any).events.map((e: any) => e.id)))
    .toContain("starter-wear");
  expect(await page.evaluate(() => (window as any).tracks)).toEqual([]);
  await b(page, "Record").click();
  await expect(ready(page)).toBeVisible({ timeout: 15000 });
  const y = (await size(page, "Stop"))!;
  expect(Math.abs(x.x - y.x) + Math.abs(x.y - y.y)).toBeLessThan(2);
  expect(await skin(page, "Stop")).toBe("rgb(231, 44, 75)");
  await expect.poll(() => page.evaluate(() => (window as any).lit ?? 0)).toBeGreaterThan(1);
  await expect(page.locator(".live-words")).toContainText(/blue/i);
  await shot(page, "record");
  await expect(page.locator(".live-words")).toContainText(/party/i);
  await page.waitForTimeout(370);
  await b(page, "Stop").click();
  await expect(page.locator(".wallet")).toHaveText("2");
  await expect(b(page, "My voice")).toBeEnabled();
  await b(page, "My voice").click();
  await expect(b(page, "My voice")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cue")).toHaveText("Your voice!");
  expect(await b(page, "My voice").evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(
    "rgb(255, 245, 135)",
  );
  await shot(page, "mine");
  await page.waitForTimeout(4100);
  await expect(b(page, "My voice")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".cheer")).toBeVisible();
  expect(await page.evaluate(() => (window as any).tracks.map((t: any) => t.readyState))).toEqual(["ended"]);
  expect((await lesson(page)).attempts[0]).toMatchObject({
    heard: "can i wear the blue dress to the party",
    form: "sentence",
  });
  await b(page, "Next").click();
  await expect(b(page, "Bunny")).toBeVisible();
  await b(page, "Clear recording").click();
  await expect(b(page, "My voice")).toBeDisabled();
  await expect(page.locator(".wallet")).toHaveText("2");
});

async function suppliedAnswers(page: Page) {
  // Feed the recognizer's final event only. Real model recognition is covered
  // separately by stages, journey and the first test in this file.
  await scriptedMic(page, Array(50).fill("blue"), 0.14);
  await page.addInitScript(() => {
    class Model {
      on(name: string, done: (m: any) => void) {
        if (name === "load") setTimeout(() => done({ event: "load", result: true }), 12);
      }
      KaldiRecognizer = class {
        events: Record<string, (e: any) => void> = {};
        on(name: string, done: (m: any) => void) {
          this.events[name] = done;
        }
        setWords() {}
        remove() {}
        acceptWaveformFloat() {}
        retrieveFinalResult() {
          const text = (window as any).answer;
          const result = text.split(" ").map((word: string) => ({ word, conf: 0.96 }));
          this.events.result({ event: "result", result: { text, result } });
        }
      };
    }
    Object.assign(window, { Vosk: { Model } });
  });
  await page.goto("/");
  await b(page, "Mute").click();
}
async function speak(page: Page, words: string) {
  await page.evaluate((text) => {
    (window as any).answer = text;
  }, cleanText(words));
  await b(page, "Record").click();
  await expect(ready(page)).toBeVisible();
  await b(page, "Stop").click();
  await expect(page.locator(".cheer")).toBeVisible();
}
test("29 scenes, five automatic targets, shorter replies, recovery and restarts", async ({ page }) => {
  test.setTimeout(110000);
  await suppliedAnswers(page);
  let stars = 0;
  const seen: number[] = [];
  for (let n = 0; n < 29; n++) {
    if (n === 0) await page.reload();
    if (await b(page, "Next story").isVisible()) await b(page, "Next story").click();
    await expect(b(page, "Record")).toBeVisible();
    const before = await lesson(page);
    const turn = getTurn(
      before?.trip ?? { id: stories[0].id, picks: [], flip: false, hint: false, misses: 0 },
    )!;
    const plan = before ? lessonPlan(before) : { step: 0 as const, prompt: "model" };
    await expect(page.locator(".cue")).toHaveText(
      plan.prompt === "picture" ? "Try it on your own!" : frame(turn, plan.step).cue,
    );
    const actual: Step =
      n < 16 ? (Math.min(4, Math.floor(n / 3) + 1) as Step) : n < 18 ? 1 : n === 18 ? 4 : n <= 20 ? 3 : 0;
    const item = itemOf(turn.target ?? turn.ids[0]);
    const words = modelText(turn.kind, item, actual);
    await speak(page, words);
    const after = await lesson(page);
    // These two one-word replies were prompted by recall blanks. Choosing
    // to finish a blank must not count as a failed sentence on a normal turn.
    if (n === 23 || n === 27) {
      expect(after.growth?.trials.slice(-1)[0]).toMatchObject({
        task: "practice",
        source: "gap",
        depth: 0,
        probe: true,
        word: n === 23 ? "flower" : "pink",
      });
      expect(after.adaptation).toEqual(before.adaptation);
    }
    seen.push(after.adaptation!.step);
    const attempt = after.attempts.slice(-1)[0];
    expect(attempt.heard).toBe(cleanText(words));
    stars += attempt.form === "sentence" ? 2 : 1;
    await expect(page.locator(".wallet")).toHaveText(String(stars));
    await b(page, "Next").click();
    if ([2, 5, 8, 11, 15, 17, 20, 28].includes(n)) {
      await page.reload();
      expect((await lesson(page)).adaptation).toEqual(after.adaptation);
      await b(page, "For grown-ups").click();
      await expect(page.locator(".length-card strong")).toHaveText(
        "자동 " + (after.adaptation!.step + 1) + "/5",
      );
      await shot(page, "automatic-" + (n + 1));
      await b(page, "Close").click();
    }
  }
  expect(seen).toEqual([
    0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 3, 3, 3, 4, 4, 3, 3, 3, 2, 2, 2, 1,
  ]);
  expect((await lesson(page)).attempts).toHaveLength(29);
  expect((await lesson(page)).trip.id).toBe(stories[1].id);
  console.log("Steps after each scene", seen.map((s) => s + 1).join(" "), "stars", stars);
});
test("A short sentence keeps its stars, an optional expansion cannot pay twice", async ({ page }) => {
  await suppliedAnswers(page);
  await page.evaluate(() => {
    localStorage.setItem(
      "showcase.lesson",
      JSON.stringify({ trip: { id: "party", picks: [] }, attempts: [], adaptation: { step: 3, recent: [] } }),
    );
  });
  await page.reload();
  await speak(page, "I want blue");
  await expect(page.locator(".wallet")).toHaveText("2");
  await expect(page.locator(".cheer h2")).toHaveText("I want the blue dress.");
  await expect(page.locator(".cheer .cue")).toHaveText("Say more");
  await speak(page, "I want the blue dress");
  await expect(page.locator(".wallet")).toHaveText("2");
  expect((await lesson(page)).adaptation).toEqual({ step: 3, recent: [""] });
  await b(page, "Next").click();
  await speak(page, "Bunny");
  await b(page, "Next").click();
  await expect(page.locator(".wallet")).toHaveText("3");
  expect((await lesson(page)).adaptation?.step).toBe(2);
  await expect(b(page, "Star")).toBeVisible();
});

test("All story questions leave room for the illustrations and the radio on tablets and phones", async ({
  page,
}) => {
  test.setTimeout(155000);
  await page.goto("/");
  await b(page, "Mute").click();
  const sizes = [
    [1280, 752],
    [960, 552],
    [800, 1232],
    [1024, 592],
    [600, 976],
    [768, 1024],
    [1366, 768],
    [1180, 690],
    [320, 568],
    [390, 844],
    [844, 390],
    [720, 360],
    [1024, 600],
    [640, 360],
    [360, 740],
    [912, 600],
    [1280, 800],
    [800, 1280],
    [1440, 900],
    [1200, 760],
    [712, 1138],
    [1220, 696],
    [960, 540],
    [1536, 816],
    [1238, 760],
  ];
  const problems: string[] = [];
  const titles = new Set<string>();
  for (let i = 0; i < stories.length * 4; i++) {
    if (i && i % 4 === 0) await b(page, "Next story").click();
    const title = page.locator(".prompt h2");
    await expect(title).toBeVisible();
    titles.add(await title.innerText());
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(
        ([w, h]) => matchMedia("(width: " + w + "px) and (height: " + h + "px)").matches,
        [width, height],
      );
      const error = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const find = (css: string) => document.querySelector<HTMLElement>(css)!;
        const box = (css: string) => find(css).getBoundingClientRect();
        const h = box(".prompt h2"),
          before = box(".progress").width ? box(".progress") : box(".chapter");
        const option = box(".choices > button"),
          label = box(".radio-deck .cue");
        const button = box(".radio-deck .skip");
        const invalid =
          h.top - before.bottom < 2 ||
          option.top - h.bottom < 2 ||
          label.top - option.bottom < 1 ||
          button.bottom > Math.min(innerHeight, box(".storybook").bottom) - 3 ||
          (find(".choice .sample") && box(".choice .sample").height < 24) ||
          find(".prompt h2").scrollWidth > find(".prompt h2").clientWidth + 1 ||
          option.height < 40 ||
          document.documentElement.scrollWidth > innerWidth + 1;
        return invalid
          ? [
              find(".prompt h2").innerText,
              Math.round(h.top - before.bottom),
              Math.round(option.top - h.bottom),
              Math.round(label.top - option.bottom),
              Math.round(innerHeight - button.bottom),
              Math.round(option.height),
              find(".choice .sample")?.clientHeight,
            ].join("/")
          : null;
      });
      if (error) problems.push(width + "x" + height + " " + error);
      if ((i === 5 || i === 12 || i === 19) && width === 1280 && height === 752)
        await shot(page, "layout-" + i);
    }
    await b(page, "Next").click();
  }
  console.log(
    "Radio layout",
    titles.size,
    "distinct prompts",
    sizes.length * stories.length * 4,
    "scenes and sizes",
  );
  expect(problems).toEqual([]);
});
