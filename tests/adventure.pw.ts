import { test, expect, type Page } from "@playwright/test";
import { join } from "node:path";
import { scriptedMic } from "./fixtures";
import { world, keyOf } from "../src/adventure/world";
import { beginRound, fresh, type Journey } from "../src/adventure/journey";

const btn = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const click = (p: Page, label: string) => btn(p, label).click();
const read = (p: Page): Promise<Journey> =>
  p.evaluate(() => JSON.parse(localStorage.getItem("showcase.adventure.v1")!));
const shot = async (p: Page, name: string) => {
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, "island-" + name + ".png") });
};
const localOnly = (p: Page) => {
  const requests: string[] = [];
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith("http") && (u.hostname !== "127.0.0.1" || r.method() !== "GET"))
      requests.push(u.pathname);
  });
  return requests;
};
async function open(p: Page) {
  await p.setViewportSize({ width: 1280, height: 752 });
  await p.goto("/?adventure");
  await click(p, "Play");
  await expect(p.locator(".q-model")).toContainText("bridge");
}
async function speak(p: Page, word: string, stars: number) {
  await click(p, "Record");
  await expect(p.locator(".talk.listening")).toBeVisible({ timeout: 24000 });
  const label = p.locator(".live-words");
  await expect(label).toContainText(new RegExp(word, "i"), { timeout: 15000 });
  await expect(p.locator('.q-clock[data-running="true"]')).toHaveCount(0);
  await p.waitForTimeout(760);
  if (await btn(p, "Stop").isVisible()) await btn(p, "Stop").click();
  await expect(p.locator(".wallet")).toHaveText(String(stars), { timeout: 6500 });
  await expect(p.locator(".q-reaction")).toBeVisible();
  await expect(btn(p, "My voice")).toBeEnabled();
}
test("a real spoken choice can switch the rescue, keep a take, progress on one word and upgrade only once", async ({
  page,
}) => {
  test.setTimeout(110000);
  const traffic = localOnly(page);
  await scriptedMic(page, [
    "trail-river-boat-0",
    "trail-river-boat-2",
    "trail-river-boat-2",
    "trail-river-wood-2",
    "trail-river-sail-2",
    "trail-river-puppy-2",
  ]);
  await open(page);
  await speak(page, "boat", 1);
  await expect(page.locator(".q-model")).toContainText("I need a boat");
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!");
  await expect(btn(page, "Stay here")).toBeVisible();
  await click(page, "My voice");
  await expect(btn(page, "My voice")).toHaveAttribute("aria-pressed", "true");
  await shot(page, "mine");
  await expect(btn(page, "My voice")).toHaveAttribute("aria-pressed", "false");
  await speak(page, "boat", 2);
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!");
  await expect(page.locator(".q-heard")).toHaveText("I need a boat");
  await shot(page, "win");
  await click(page, "Stay here");
  await expect
    .poll(async () => (await read(page)).rounds[0]?.marks[0].sound?.state, { timeout: 20000 })
    .toMatch(/close|compare|uncertain/);
  await click(page, "Compare boat");
  await expect(btn(page, "Compare boat")).toHaveAttribute("aria-pressed", "true");
  await expect(btn(page, "Compare boat")).toHaveAttribute("aria-pressed", "false", { timeout: 8500 });
  await speak(page, "boat", 2);
  await click(page, "Next");
  await expect(btn(page, "My voice")).toBeDisabled();
  for (const [word, total] of [
    ["wood", 4],
    ["sail", 6],
    ["puppy", 8],
  ] as const) {
    await speak(page, word, total);
    if (word === "puppy") await shot(page, "home");
    await click(page, "Next");
  }
  await expect(page.locator(".q-final-copy")).toContainText("Wonderful!");
  await expect(page.locator(".q-final-copy")).toContainText("Puppy is safe!");
  await shot(page, "perfect");
  const data = await read(page);
  expect(data.seals[0]).toBe(5);
  expect(data.journal).toHaveLength(4);
  expect(data.journal.map((j) => j.action)).toEqual(["boat", "wood", "sail", "puppy"]);
  expect(data.adaptation.step).toBe(2);
  expect(data.growth?.trials[0]).toMatchObject({ word: "boat", depth: 0, sentence: false });
  expect(data.journal[0].reply?.form).toBe("sentence");
  expect(JSON.stringify(data)).not.toContain("samples");
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(Array(6).fill("ended"));
  await click(page, "Walk with Puppy");
  await expect(page.locator(".q-model [data-gap]")).toBeVisible();
  await shot(page, "missing");
  await click(page, "Hear the word");
  await expect(page.locator(".q-model")).toContainText("Boat!");
  await click(page, "Next");
  await click(page, "Use tree");
  await expect(page.locator(".q-model")).toContainText("tree");
  await click(page, "Next");
  await click(page, "Adventure map");
  await click(page, "My words");
  await click(page, "보호자");
  await expect(page.locator(".q-grown")).toContainText("문장으로 답한 장면 4개");
  await shot(page, "parent");
  expect(traffic).toEqual([]);
});
test("tap, drag, voice and Next can finish chapters without losing a previous wardrobe", async ({ page }) => {
  test.setTimeout(60000);
  const prior = {
    stars: 186,
    owned: ["crown-gold", "wings-fairy", "wand-star", "dress-rainbow", "pet-unicorn"],
    wearing: {
      dress: "dress-rainbow",
      crown: "crown-gold",
      wings: "wings-fairy",
      wand: "wand-star",
      pet: "pet-unicorn",
    },
    spoken: [],
  };
  const traffic = localOnly(page);
  await page.addInitScript((prior) => {
    if (!localStorage.getItem("mia-showcase.wardrobe.v1")) {
      localStorage.setItem("mia-showcase.wardrobe.v1", JSON.stringify(prior));
      localStorage.setItem("showcase.sound", "false");
      localStorage.setItem("showcase.mirrorSeen", "true");
    }
  }, prior);
  await page.setViewportSize({ width: 1280, height: 752 });
  await page.goto("/");
  await click(page, "Adventure");
  await expect(btn(page, "Chapter 2 The Secret Trail")).toBeDisabled();
  await shot(page, "map");
  await click(page, "Play");
  await expect(page.locator(".q-clock")).toContainText("55s");
  await click(page, "Magic help");
  await expect(page.locator(".q-clock")).toContainText(/6[567]s/);
  await expect(page.locator(".q-hero .gown")).toHaveAttribute("src", "/outfits/dress-rainbow.webp");
  await expect(page.locator(".q-hero img[alt='gold crown']")).toBeVisible();
  await shot(page, "familiar");
  const token = await btn(page, "Use bridge").boundingBox();
  await page.mouse.move(token!.x + token!.width / 2, token!.y + token!.height / 2);
  await page.mouse.down();
  await page.mouse.move(590, 290, { steps: 15 });
  await page.mouse.up();
  await expect(page.locator(".q-picked")).toBeVisible();
  await click(page, "Next");
  await click(page, "Use water");
  await expect(page.locator(".q-choice.no")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("186");
  await click(page, "Use wood");
  await click(page, "Next");
  await page.reload();
  await click(page, "Continue");
  await expect(page.locator(".q-model")).toContainText("rope");
  await click(page, "Pause");
  await click(page, "Timer on");
  await click(page, "Continue");
  await expect(page.locator(".q-clock")).toHaveText("Together");
  await click(page, "Next");
  await click(page, "Next");
  await expect(page.locator(".q-final-copy")).toContainText("Team rescue");
  await click(page, "Walk with Puppy");
  await expect(page.locator(".q-model")).toContainText("cross the bridge");
  await click(page, "Next");
  await click(page, "Use tree");
  await expect(page.locator(".q-model")).toContainText("tree");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Pause");
  await click(page, "No timer");
  await click(page, "Continue");
  await click(page, "Free Unicorn");
  await expect(btn(page, "Cloud 1")).toBeVisible({ timeout: 6000 });
  await click(page, "Peek");
  await click(page, "Use feather");
  await expect(page.locator(".q-picked")).toBeVisible();
  for (let i = 0; i < 4; i++) await click(page, "Next");
  await click(page, "Share a picnic");
  await click(page, "Next");
  await click(page, "Give carrot to Bunny");
  await expect(page.locator(".q-model")).toContainText("carrot");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Find Kitten");
  await click(page, "Next");
  await expect(page.locator(".q-model")).toContainText("behind the tree");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Grow a garden");
  await click(page, "Next");
  await click(page, "Use rain");
  await expect(page.locator(".q-model")).toContainText("rain");
  await click(page, "Next");
  await click(page, "Use rainbow");
  await click(page, "Next");
  await click(page, "Next");
  await expect(page.locator(".q-stem")).toHaveCount(5);
  await expect(page.locator(".q-seals .i-star")).toHaveCount(0);
  expect((await read(page)).journal.filter((j) => j.reply)).toHaveLength(0);
  expect((await read(page)).visits).toEqual([1, 1, 1, 1, 1, 1, ...Array(world.length - 6).fill(0)]);
  await click(page, "Help Puppy feel better");
  await expect(page.locator(".q-model")).toContainText(/doctor/i);
  await click(page, "Adventure map");
  await click(page, "Friendship Island");
  await click(page, "Play again");
  await expect(page.locator(".q-model")).toContainText("boat");
  await click(page, "Adventure map");
  await click(page, "Back to closet");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!))).toEqual(
    prior,
  );
  expect(traffic).toEqual([]);
});
test("timer stops during the lesson and on pause, expiry leaves the bridge intact", async ({ page }) => {
  test.setTimeout(33000);
  const data = beginRound(fresh(3), 0);
  data.rounds[0]!.remaining = 2800;
  await page.addInitScript((saved) => {
    localStorage.setItem("showcase.adventure.v1", JSON.stringify(saved));
  }, data);
  await page.goto("/?adventure");
  await click(page, "Continue");
  await click(page, "Next");
  await expect(page.locator(".q-clock")).toHaveAttribute("data-running", "false");
  await click(page, "Pause");
  const remaining = (await read(page)).rounds[0]!.remaining;
  await page.waitForTimeout(3300);
  expect((await read(page)).rounds[0]!.remaining).toBe(remaining);
  await click(page, "Continue");
  await expect(page.locator(".q-clock")).toHaveText("Together", { timeout: 7000 });
  expect((await read(page)).rounds[0]!.marks.length).toBe(1);
  await expect(page.locator(".q-rescuer")).toBeVisible();
  await expect(page.locator(".q-model")).toContainText("Wood!");
  await click(page, "Next");
  await click(page, "Next");
  await click(page, "Next");
  await expect(page.locator(".q-final-copy")).toContainText("Team rescue");
  expect((await read(page)).seals[0]).toBe(0);
});
test("an unrelated recording can be reviewed and passed without a star or ability vote", async ({ page }) => {
  test.setTimeout(50000);
  await scriptedMic(page, ["want-blue"]);
  await open(page);
  await click(page, "Record");
  await expect(page.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(2700);
  await click(page, "Stop");
  await expect(btn(page, "My voice")).toBeEnabled();
  await expect(page.locator(".wallet")).toHaveText("0");
  await click(page, "Next");
  const data = await read(page);
  expect(data.adaptation.recent).toEqual([]);
  expect(data.journal[0].reply).toBeUndefined();
  await expect(page.locator(".q-model")).toContainText("wood");
});
test("every chapter has playable large and compact layouts at all five lengths", async ({ page }) => {
  test.setTimeout(420000);
  const sizes = [
    [1280, 752],
    [1232, 800],
    [800, 1232],
    [960, 600],
    [768, 1024],
    [390, 844],
    [360, 740],
    [844, 390],
  ];
  await page.addInitScript(() => {
    localStorage.setItem("showcase.sound", "false");
    localStorage.removeItem("showcase.adventure.v1");
  });
  const errors: string[] = [];
  // Use a fresh layout for each size. WebKit can batch media queries across back-to-back rotations.
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/?adventure");
    await click(page, "Play");
    await expect(page.locator(".q-model")).toContainText("bridge");
    for (const [chIndex, ch] of world.entries()) {
      for (const step of [0, 1, 2, 3, 4]) {
        const buttons = page.locator(".q-ladder");
        if (!step)
          while (await buttons.locator('button[aria-label="Easier"]').isEnabled())
            await click(page, "Easier");
        else await click(page, "More");
        const first = ch.cards[0];
        expect(keyOf(first, 0)).toContain(ch.id);
        const issue = await page.evaluate(async () => {
          // WebKit reports the new window size before the first media-query layout.
          await new Promise<void>((ready) =>
            requestAnimationFrame(() => requestAnimationFrame(() => ready())),
          );
          await document.fonts.ready;
          const items = Array.from(
            document.querySelectorAll<HTMLElement>(
              ".q-choice,.radio-key,.q-ladder button,.q-wordchip,.q-nav button,.q-model",
            ),
          );
          const result: string[] = [];
          for (const el of items) {
            const b = el.getBoundingClientRect();
            const label = el.getAttribute("aria-label") || el.textContent?.trim();
            if (b.left < -2 || b.right > innerWidth + 2 || b.top < -2 || b.bottom > innerHeight + 3)
              result.push(label + " outside " + Math.round(b.bottom));
            if (
              el.matches(":enabled") &&
              getComputedStyle(el).pointerEvents !== "none" &&
              !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
            )
              result.push(label + " covered");
          }
          if (document.documentElement.scrollWidth > innerWidth + 2) result.push("horizontal scroll");
          return result;
        });
        if (issue.length) errors.push([ch.id, step, width, height, issue].join("/"));
      }
      for (let i = 0; i < 4; i++) await click(page, "Next");
      await expect(page.locator(".q-finale")).toBeVisible();
      await expect(page.locator(".q-practice,.radio-deck")).toHaveCount(0);
      if (chIndex < world.length - 1) await page.locator(".q-onward .q-go").click();
    }
  }
  expect(errors).toEqual([]);
});
test("speaking all 24 scenes builds six gold seals and recalls words in new contexts", async ({ page }) => {
  test.setTimeout(215000);
  const traffic = localOnly(page);
  const entries = [
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 3],
    ],
    [
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
    [
      [0, 4],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
    [
      [0, 3],
      [3, 3],
      [1, 3],
      [2, 3],
    ],
    [
      [0, 3],
      [5, 4],
      [2, 3],
      [3, 3],
    ],
    [
      [0, 3],
      [1, 4],
      [2, 3],
      [3, 4],
    ],
  ] as const;
  const seq = entries.flatMap((stages, i) =>
    stages.map(([id, step]) => ({ card: world[i].cards[id], step })),
  );
  await scriptedMic(
    page,
    seq.map((x) => keyOf(x.card, x.step)),
  );
  await page.addInitScript(() => {
    localStorage.setItem("showcase.sound", "false");
  });
  await open(page);
  for (const [i, { card, step }] of seq.entries()) {
    const ch = Math.floor(i / 4),
      scene = i % 4;
    if ([4, 17, 21].includes(i)) await expect(page.locator(".q-model")).toHaveAttribute("data-prompt", "gap");
    if (i === 23) await expect(page.locator(".q-model")).toHaveAttribute("data-prompt", "picture");
    const record = btn(page, "Record");
    await record.click();
    await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 24000 });
    const last = card.lines[step]
      .split(" ")
      .pop()!
      .replace(/[^a-z]/gi, "");
    await expect(page.locator(".live-words")).toContainText(new RegExp("\\b" + last + "\\b", "i"), {
      timeout: 13000,
    });
    await page.waitForTimeout(690);
    if (await btn(page, "Stop").isVisible()) await btn(page, "Stop").click();
    await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 5000 });
    await expect(page.locator(".wallet")).toHaveText(String((i + 1) * 2));
    const r = (await read(page)).rounds[ch]!;
    expect(world[ch].cards[r.route[scene]].action).toBe(card.action);
    expect(r.marks[scene].reply?.depth).toBe(step);
    await click(page, "Next");
    if (scene === 3) {
      await expect(page.locator(".q-final-copy")).toContainText("Wonderful!");
      await expect(page.locator(".q-seals .i-star")).toHaveCount(4);
      await shot(page, "gold-" + ch);
      if (ch < 5) await page.locator(".q-onward .q-go").click();
    }
  }
  const result = await read(page);
  expect(result.adaptation.step).toBe(4);
  expect(result.seals).toEqual([5, 5, 5, 5, 5, 5, ...Array(world.length - 6).fill(0)]);
  expect(result.journal.filter((m) => m.recalled)).toHaveLength(4);
  expect(result.journal).toHaveLength(24);
  expect(
    await page.evaluate(() =>
      (window as any).tracks.every((t: MediaStreamTrack) => t.readyState === "ended"),
    ),
  ).toBeTruthy();
  await page.reload();
  await expect(page.locator(".q-map")).toHaveAttribute("data-region", "1");
  await click(page, "Friendship Island");
  await expect(page.locator(".q-stamp.gold")).toHaveCount(6);
  await shot(page, "gold-map");
  await click(page, "My words");
  await expect(page.locator(".q-words article")).toHaveCount(19);
  await click(page, "보호자");
  await expect(page.locator(".q-grown")).toContainText("문장으로 답한 장면 24개");
  await expect(page.locator(".q-grown")).toContainText("먼저 말한 장면 4개");
  await shot(page, "gold-log");
  expect(traffic).toEqual([]);
});
