import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";
import { join } from "node:path";
import { world, rescueStart, regions } from "../src/adventure/world";
import { roundOf, cardOf, dragonNames, type Journey } from "../src/adventure/journey";
import type { State } from "../src/wardrobe";
import { charms } from "../src/charms";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
const saved = (page: Page): Promise<Journey> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("showcase.adventure.v1")!));
const purse = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mia-showcase.wardrobe.v1")!));
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "rescue-" + name + ".png") });
};
const shop = (page: Page) => click(page, "Star shop");
async function start(page: Page, chapter = rescueStart, stars = 60, voice?: string[], sound = false) {
  await scriptedMic(page, voice ?? [], 0.44, true);
  await page.addInitScript(
    ({ stars, sound }) => {
      if (!localStorage.getItem("mia-showcase.wardrobe.v1"))
        localStorage.setItem("mia-showcase.wardrobe.v1", JSON.stringify({ stars }));
      localStorage.setItem("showcase.sound", JSON.stringify(sound));
    },
    { stars, sound },
  );
  await page.goto("/?adventure");
  await click(page, regions[3]);
  await expect(page.locator(".q-pin:enabled")).toHaveCount(6);
  if (chapter > rescueStart) await click(page, "Chapter " + (chapter + 1) + " " + world[chapter].title);
}

test("the rescue map, the bag, and all six sets of moving scenery use the right tools", async ({ page }) => {
  test.setTimeout(93000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const missing: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("/mia/")) missing.push(r.url());
  });
  await start(page);
  await shot(page, "map");
  await shop(page);
  await expect(page.locator(".q-supplies article")).toHaveCount(12);
  await expect(page.locator(".q-dragon-shelf button:disabled")).toHaveCount(6);
  await shot(page, "bag");
  await click(page, "Close");
  for (const [i, c] of world.slice(rescueStart).entries()) {
    if (i > 0) {
      await click(page, "Adventure map");
      await click(page, regions[3]);
      const pin = button(page, "Chapter " + (rescueStart + i + 1) + " " + c.title);
      if ((await pin.getAttribute("aria-pressed")) !== "true") await pin.click();
    }
    await click(page, "Play");
    const story = page.locator(".rc-mission");
    await expect(story).toHaveAttribute("data-rescue", c.id);
    await click(page, c.start);
    for (let j = 0; j < 4; j++) {
      await expect(story).toHaveAttribute("data-phase", "" + j);
      await expect(page.locator(".q-puzzle button.q-choice")).toHaveCount(3);
      const card = c.cards.filter((k) => k.scene === j)[(i + j) % 3];
      await expect(button(page, "Use " + card.word)).toBeVisible();
      await page.waitForTimeout(140);
      await shot(page, c.id + "-" + j);
      await click(page, "Use " + card.word);
      await expect(page.locator(".q-wordchip")).toContainText(card.word);
      await click(page, "Next");
      await expect(story).toHaveAttribute("data-action", card.word);
    }
    await expect(page.locator(".q-finale")).toBeVisible();
    await expect(page.locator(".rc-newborn")).toHaveCount(0);
    await shot(page, c.id + "-4");
    expect((await saved(page)).dragons?.length ?? 0).toBe(0);
    expect((await purse(page)).stars).toBe(60);
  }
  expect(missing).toEqual([]);
});

test("star transactions survive a reload and each of twelve different items has an effect", async ({
  page,
}) => {
  test.setTimeout(55000);
  await start(page, rescueStart, 27);
  await shop(page);
  for (const item of charms) await click(page, "Buy " + item.name + " for " + item.price);
  expect((await purse(page)).stars).toBe(0);
  await expect(page.locator(".q-buy button:enabled")).toHaveCount(0);
  await page.reload();
  await click(page, regions[3]);
  await click(page, "Play");
  await click(page, world[rescueStart].start);
  await expect(page.locator(".q-clock")).toHaveAttribute("data-running", "true");
  await page.waitForTimeout(2150);
  await shop(page);
  const time = roundOf(await saved(page)).remaining;
  await page.waitForTimeout(1240);
  expect(roundOf(await saved(page)).remaining).toEqual(time);
  await shot(page, "loaded");
  await click(page, "Use Wind fan");
  await expect(page.locator(".q-clock")).toContainText("45s");
  await shop(page);
  const line = await page.locator(".q-model").innerText();
  await click(page, "Use Story cards");
  await expect(page.locator(".q-model")).not.toHaveText(line);
  await shop(page);
  await click(page, "Use Star magnet");
  await expect(page.locator(".q-magnet")).toHaveText("×3");
  await shop(page);
  await click(page, "Use Rainbow prism");
  await shop(page);
  await click(page, "Use Bubble shield");
  expect(roundOf(await saved(page)).shield).toBe(true);
  await shop(page);
  await click(page, "Use Time crystal");
  await expect(page.getByRole("timer", { name: "Frozen" })).toBeVisible();
  await page.waitForTimeout(1540);
  await shot(page, "frozen");
  await shop(page);
  await expect(button(page, "Use Time crystal")).toBeDisabled();
  await click(page, "Use Star lens");
  await expect(page.locator(".q-puzzle .q-choice")).toHaveCount(1);
  await shop(page);
  await click(page, "Use Easy feather");
  await expect(page.locator(".q-rungs")).toHaveAccessibleName("Level 1");
  await shop(page);
  await click(page, "Use Flying carpet");
  await expect(page.locator(".q-flying-carpet")).toBeVisible();
  await shop(page);
  await click(page, "Use Heart berry");
  await shop(page);
  await click(page, "Use Echo shell");
  await shot(page, "all");
  await shop(page);
  await click(page, "Use Friend bell");
  await expect(page.locator(".rc-mission")).toHaveAttribute("data-phase", "1");
  await expect(page.locator(".q-puzzle .q-choice")).toHaveCount(3);
  await expect(page.locator(".q-clock")).toHaveAttribute("data-running", "true");
  const game = await saved(page),
    round = roundOf(game);
  expect(round.cursor).toBe(1);
  expect(round.shield).toBeTruthy();
  expect(round.frozen).toBeFalsy();
  expect(round.shortSpell).toBeTruthy();
  expect(round.prism).toBeTruthy();
  expect(round.berry).toBeTruthy();
  expect(round.shell).toBeTruthy();
  expect(round.carpet).toBeTruthy();
  expect((await purse(page)).magnet).toBe(3);
  expect(round.spotlight).toBeFalsy();
  expect(game.journal[0].reply).toBeUndefined();
  expect(game.journal[0].helped).toBe(true);
  expect((await purse(page)).stars).toBe(0);
  expect((await purse(page)).bag).toEqual({});
  await page.reload();
  await click(page, "Continue");
  await expect(page.locator(".q-rungs")).toHaveAccessibleName("Level 1");
  await expect(page.locator(".rc-mission")).toHaveAttribute("data-phase", "1");
});

test("any spoken solution changes the path, pays bonus stars and hatches a saved companion without Next", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await start(page, rescueStart, 4, [
    "trail-bloom-rain-0",
    "trail-river-rope-0",
    "trail-sky-star-0",
    "trail-river-bridge-0",
  ]);
  await click(page, "Play");
  await shop(page);
  for (const tool of ["Star magnet", "Rainbow prism"]) {
    await click(page, "Buy " + tool + " for 2");
    await click(page, "Use " + tool);
    if (tool === "Star magnet") await shop(page);
  }
  const story = page.locator(".rc-mission");
  await expect(page.locator(".q-model")).toContainText(/water/i);
  for (const [i, word] of ["rain", "rope", "star", "bridge"].entries()) {
    await click(page, "Record");
    await expect(page.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 21000 });
    await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 14000 });
    await expect(story).toHaveAttribute("data-phase", String(i + 1));
    await expect(story).toHaveAttribute("data-action", word);
    expect(cardOf(roundOf(await saved(page))).word).toBe(word);
    await expect(page.locator(".q-confetti")).toBeVisible();
    if (i === 0) {
      await expect(page.locator(".flying-gem")).toHaveCount(2);
      if (process.env.SHOTS) {
        await page.evaluate(async () => {
          await new Promise((done) => setTimeout(done, 180));
          const effects = document.querySelectorAll(".prize, .q-confetti");
          effects.forEach((el) =>
            el.getAnimations({ subtree: true }).forEach((a) => {
              // Hold the flight for a still of both gems and the rainbow burst.
              a.pause();
              a.currentTime = 430;
            }),
          );
        });
        await shot(page, "rain-stars");
      }
    }
    expect((await purse(page)).stars).toBe([2, 4, 6, 7][i]);
    await expect(page.locator(".q-reaction")).toHaveCount(0, { timeout: 7000 });
  }
  await expect(page.locator(".q-finale")).toBeVisible();
  await expect(page.locator(".rc-newborn")).toBeVisible();
  await page.waitForTimeout(1090);
  await shot(page, "hatch");
  const game = await saved(page);
  expect(game.dragons).toHaveLength(1);
  expect(game.companion).toBe(game.dragons![0]);
  await page.reload();
  await shop(page);
  await expect(button(page, "Take " + dragonNames[game.companion!])).toHaveAttribute("aria-pressed", "true");
  await click(page, "Close");
  await click(page, "Play");
  await expect(button(page, "Baby dragon")).toBeVisible();
  await shot(page, "companion");
});

test("all four world tabs and bag stay reachable in small, tablet and portrait layouts", async ({ page }) => {
  test.setTimeout(62000);
  await start(page);
  for (const [width, height] of [
    [1280, 800],
    [1180, 805],
    [1024, 640],
    [960, 600],
    [800, 1280],
    [640, 360],
    [390, 844],
    [360, 760],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(180);
    await shot(page, "map" + width);
    const bugs = await page.locator(".q-nav").evaluate((nav) => {
      const hs = nav.getBoundingClientRect();
      const boxes = Array.from(nav.querySelectorAll("button,.wallet"))
        .map((el) => [el, el.getBoundingClientRect()] as const)
        .filter(([, box]) => box.width > 0);
      return boxes
        .filter(
          ([el, b], i) =>
            b.left < -0.5 ||
            b.right > innerWidth + 0.5 ||
            b.top < hs.top - 0.5 ||
            b.bottom > hs.bottom + 0.5 ||
            boxes.some(
              ([other, c], j) =>
                i !== j &&
                other !== el &&
                c.right > b.left + 1 &&
                c.left < b.right - 1 &&
                c.top < b.bottom - 1 &&
                c.bottom > b.top + 1,
            ),
        )
        .map(([el, b]) => [el.textContent, b.x, b.width, b.height]);
    });
    expect.soft(bugs, "width " + width).toEqual([]);
    await shop(page);
    await expect(page.locator(".q-shop")).toBeVisible();
    expect
      .soft(
        await page.locator(".q-shop").evaluate((el) => el.scrollWidth - el.clientWidth),
        "shop width " + width,
      )
      .toBeLessThan(2);
    if (width === 800 || width === 390) await shot(page, "shop" + width);
    await click(page, "Close");
  }
});

test("full dragon shelf keeps earned upgrades, chosen companion, shield rescue and saved checkpoints", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("showcase.adventure.v1"))
      localStorage.setItem(
        "showcase.adventure.v1",
        JSON.stringify({ dragons: [1, 4, 3, 2, 5, 0], dragonHearts: [36, 20, 8, 4, 7, 2], companion: 2 }),
      );
  });
  await start(page);
  await shop(page);
  await expect(page.locator(".q-dragon-shelf button:enabled")).toHaveCount(6);
  await expect(page.locator('.q-dragon-shelf .q-hatchling[data-growth="3"]')).toHaveCount(1);
  await click(page, "Take Mango");
  await expect(button(page, "Take Mango")).toHaveAttribute("aria-pressed", "true");
  await shot(page, "dragons");
  await click(page, "Close");
  await click(page, "Play");
  await expect(page.locator(".q-side-dragon .q-hatchling")).toHaveAttribute("data-growth", "3");
  await shot(page, "selected");
  await shop(page);
  await click(page, "Buy Bubble shield for 4");
  await click(page, "Use Bubble shield");
  await click(page, "Adventure map");
  const savedGame = await saved(page);
  const round = roundOf(savedGame);
  expect(round.shield).toBe(true);
  // Simulate returning with one second left. Leave the actual clock and protection logic intact.
  await page.addInitScript(
    (g) => {
      localStorage.setItem("showcase.adventure.v1", JSON.stringify(g));
    },
    {
      ...savedGame,
      rounds: savedGame.rounds.map((x, i) => (i === savedGame.page ? { ...round, remaining: 1000 } : x)),
    },
  );
  await page.reload();
  await click(page, "Continue");
  await click(page, world[rescueStart].start);
  await expect(page.locator(".q-cast")).toHaveText("+18s", { timeout: 5500 });
  expect(roundOf(await saved(page)).shield).toBeUndefined();
});
test("a storage error never spends a star or loses a charm", async ({ page }) => {
  await start(page, rescueStart, 5);
  await click(page, "Play");
  await shop(page);
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === (window as any).deniedKey)
        throw new DOMException("Simulated storage limit", "QuotaExceededError");
      return save.call(this, k, v);
    };
    (window as any).deniedKey = "mia-showcase.wardrobe.v1";
  });
  await click(page, "Buy Time crystal for 3");
  await expect(page.getByRole("alert")).toContainText("저장");
  expect((await purse(page)).stars).toBe(5);
  await page.evaluate(() => {
    (window as any).deniedKey = "showcase.adventure.v1";
  });
  await click(page, "Buy Time crystal for 3");
  expect((await purse(page)).stars).toBe(2);
  await click(page, "Use Time crystal");
  await expect(page.getByRole("alert")).toContainText("저장");
  expect((await purse(page)).bag?.freeze).toBe(1);
  expect(roundOf(await saved(page)).frozen).toBeUndefined();
  await page.evaluate(() => {
    (window as any).deniedKey = "";
  });
  await click(page, "Use Time crystal");
  await expect(page.getByRole("timer", { name: "Frozen" })).toBeVisible();
});

test("Echo shell changes only the requested playback, leaves My voice intact and never records by itself", async ({
  page,
}) => {
  test.setTimeout(39000);
  await page.addInitScript(() => {
    const sources: { rate: number; length: number }[] = [];
    Object.assign(window, { sources });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      sources.push({ rate: this.playbackRate.value, length: this.buffer!.length });
      return start.apply(this, args);
    };
  });
  await start(page, rescueStart, 2, ["trail-bloom-rain-0"]);
  await click(page, "Play");
  await shop(page);
  await click(page, "Buy Echo shell for 2");
  await click(page, "Use Echo shell");
  await expect(button(page, "Echo")).toHaveCount(0);
  await click(page, "Record");
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 24000 });
  await click(page, "Echo");
  await expect(button(page, "Echo")).toHaveAttribute("aria-pressed", "true");
  await shot(page, "echo");
  await expect(button(page, "Echo")).toHaveAttribute("aria-pressed", "false");
  await click(page, "My voice");
  await expect(button(page, "My voice")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "My voice")).toHaveAttribute("aria-pressed", "false");
  const rows = await page.evaluate(() => (window as any).sources);
  expect(rows).toHaveLength(3);
  expect(rows[1].rate).toBeCloseTo(1.21);
  expect(rows[2].rate).toEqual(1);
  expect(rows[1].length).toEqual(rows[2].length);
  expect((await purse(page)).stars).toBe(1);
  expect(roundOf(await saved(page)).cursor).toBe(0);
  await click(page, "Next");
  await expect(button(page, "Echo")).toHaveCount(0);
  await expect(button(page, "My voice")).toBeDisabled();
});
test("with replay disabled a shell cannot cost stars, capture audio or play a previous take", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("showcase.replay", JSON.stringify("off")));
  await start(page, rescueStart, 5);
  await click(page, "Play");
  await shop(page);
  await expect(button(page, "Buy Echo shell for 2")).toBeDisabled();
  await expect(button(page, "Use Echo shell")).toBeDisabled();
  await click(page, "Close");
  await expect(button(page, "Echo")).toHaveCount(0);
  expect((await purse(page)).stars).toBe(5);
});

test("listening to a spell before buying never spends a star, uses an item or starts the mic", async ({
  page,
}) => {
  test.setTimeout(55000);
  await start(page, rescueStart, 1);
  await click(page, "Play");
  await click(page, world[rescueStart].start);
  await shop(page);
  const initial = roundOf(await saved(page)).remaining;
  for (const item of charms) {
    const name = "Listen to " + item.name;
    await click(page, name);
    await page.waitForFunction(
      (key) =>
        (window as any).events.some((v: { role: string; id: string }) => v.role === "mia" && v.id === key),
      "friend-shop-" + item.id,
      { timeout: 5000 },
    );
    await expect(page.locator(".q-gear > p[role=status]")).toContainText(item.name);
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
    if (item.id === "magnet") {
      await shot(page, "preview");
      await expect(button(page, name)).toHaveAttribute("aria-pressed", "false", { timeout: 9000 });
    } else {
      await click(page, name);
      await expect(button(page, name)).toHaveAttribute("aria-pressed", "false");
    }
  }
  expect((await purse(page)).stars).toBe(1);
  expect((await purse(page)).bag).toBeUndefined();
  expect(roundOf(await saved(page)).remaining).toBe(initial);
  expect(await page.evaluate(() => (window as any).tracks.length)).toBe(0);
  await click(page, "Close");
  await expect(page.locator(".q-clock")).toHaveAttribute("data-running", "true");
});

test("a double tap buys one copy and a later tap can restock", async ({ page }) => {
  await start(page, rescueStart, 8);
  await shop(page);
  const magnet = button(page, "Buy Star magnet for 2");
  await magnet.dblclick();
  expect(await purse(page)).toMatchObject({ stars: 6, bag: { magnet: 1 } });
  await page.waitForTimeout(560);
  await magnet.click();
  expect(await purse(page)).toMatchObject({ stars: 4, bag: { magnet: 2 } });
});
