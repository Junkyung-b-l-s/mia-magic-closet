import { expect, test, type Page } from "@playwright/test";
import { costumes, initialState, type State } from "../src/wardrobe";
import { beginRound, cardOf, fresh, roundOf } from "../src/adventure/journey";
import { keyOf, regions } from "../src/adventure/world";
import { scriptedMic } from "./fixtures";

const wallet = "mia-showcase.wardrobe.v1";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const tap = (p: Page, name: string) => button(p, name).click();
async function seed(page: Page, stars: number) {
  await page.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
      localStorage.setItem("showcase.sound", "false");
      localStorage.setItem("showcase.mirrorSeen", "true");
      localStorage.setItem("showcase.speakingStep", "2");
    },
    { key: wallet, state: { ...initialState(), stars } },
  );
}
const read = (p: Page): Promise<State> => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), wallet);
const adventure = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem("showcase.adventure.v1")!));

test("Eight costume previews, one purchase over an earlier story pick, a restart and an adventure", async ({
  page,
}) => {
  await seed(page, 60);
  await page.goto("/");
  await tap(page, "Blue");
  await expect(page.locator(".wallet")).toHaveText("61");
  await tap(page, "My closet");
  const garments = page.locator(".garment[data-theme]");
  await expect(garments).toHaveCount(8);
  for (const item of costumes) {
    const card = page.locator('.garment[data-theme="' + item.theme + '"]');
    await card.click();
    await expect(button(page, "Keep for " + item.cost)).toBeEnabled();
    await expect(page.locator(".mirror .gown")).toHaveAttribute("src", "/outfits/" + item.id + ".webp");
    expect(
      await page
        .locator(".mirror .gown")
        .evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalHeight)),
    ).toBeGreaterThanOrEqual(1400);
    expect((await read(page)).stars).toBe(61);
  }
  await page.locator('.garment[data-theme="Comet"]').click();
  await tap(page, "Keep for 20");
  await tap(page, "Close");
  await expect(page.locator(".world .gown")).toHaveAttribute("src", /dress-comet/);
  await page.reload();
  await expect(page.locator(".world .gown")).toHaveAttribute("src", /dress-comet/);
  expect((await read(page)).stars).toBe(41);
  await tap(page, "Adventure");
  await tap(page, regions[1]);
  await tap(page, "Play");
  await expect(page.locator(".q-hero .gown")).toHaveAttribute("src", /dress-comet/);
  await tap(page, "Next");
  expect((await read(page)).stars).toBe(41);
});
test("Every region can start immediately, and switching worlds retains this particular sentence", async ({
  page,
}) => {
  await seed(page, 0);
  await page.goto("/?adventure");
  for (const region of regions) {
    await tap(page, region);
    const open = region === regions[3] ? 6 : 1;
    await expect(page.locator(".q-pin:enabled")).toHaveCount(open);
    await expect(page.locator(".q-pin:disabled")).toHaveCount(6 - open);
  }
  await tap(page, regions[1]);
  await tap(page, "Play");
  await expect(page.locator(".q-model")).toContainText("doctor");
  await tap(page, "Next");
  const prompt = await page.locator(".q-model").innerText();
  const checkpoint = (await adventure(page)).rounds[6];
  await tap(page, "Adventure map");
  await tap(page, regions[2]);
  await tap(page, "Play");
  await expect(page.locator(".q-model")).toContainText("tent");
  await tap(page, "Next");
  await page.reload();
  await tap(page, regions[1]);
  await tap(page, "Continue");
  await expect(page.locator(".q-model")).toHaveText(prompt);
  expect((await adventure(page)).rounds[6].versions).toEqual(checkpoint.versions);
  expect((await read(page)).stars).toBe(0);
  await tap(page, "Next");
  await tap(page, "Next");
  await tap(page, "Next");
  await expect(page.locator(".q-finale")).toBeVisible();
  await tap(page, "Play again");
  await expect(page.locator(".q-model")).not.toContainText("doctor");
  await expect(page.locator(".q-model")).toContainText("hospital");
});
test("The real offline microphone decodes a new sentence and releases the recording on Next", async ({
  page,
}) => {
  test.setTimeout(53000);
  const card = cardOf(roundOf(beginRound(fresh(2), 6)));
  await seed(page, 0);
  await scriptedMic(page, [keyOf(card, 2)]);
  await page.goto("/?adventure");
  await tap(page, regions[1]);
  await tap(page, "Play");
  await tap(page, "Record");
  await expect(page.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 18000 });
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 16000 });
  await tap(page, "My voice");
  await expect(button(page, "My voice")).toHaveAttribute("aria-pressed", "true");
  await tap(page, "Next");
  await expect(button(page, "My voice")).toBeDisabled();
  const data = await adventure(page);
  expect(data.journal[0]).toMatchObject({
    index: 6,
    action: "clinic-doctor",
    reply: { form: "sentence", depth: 2 },
  });
  expect(
    await page.evaluate(() =>
      (window as any).tracks.every((t: MediaStreamTrack) => t.readyState === "ended"),
    ),
  ).toBeTruthy();
});

test("Insufficient stars never unlock a generated image, even after reopening the shelf", async ({
  page,
}) => {
  await seed(page, 7);
  await page.goto("/");
  await tap(page, "Magic studio");
  await tap(page, "Make it!");
  await expect(button(page, "Keep for 18")).toBeDisabled();
  await expect(page.locator(".design-price")).toContainText("11 more stars");
  await tap(page, "Play to earn stars");
  await page.reload();
  await tap(page, "Magic studio");
  await tap(page, "My designs 1");
  await expect(page.locator(".design-tag")).toContainText("18");
  await page.locator(".design-shelf button").click();
  await expect(button(page, "Keep for 18")).toBeDisabled();
  expect((await read(page)).stars).toBe(7);
  expect((await read(page)).designs).toBeUndefined();
});
test("The original unpriced 1.5.0 shelf stays wearable offline at zero stars", async ({ page }) => {
  await seed(page, 0);
  await page.goto("/");
  await page.evaluate(async () => {
    const bytes = await (await fetch("/outfits/crown-gold.webp")).arrayBuffer();
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("showcase-art", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("designs", { keyPath: "id" });
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("designs", "readwrite");
        tx.objectStore("designs").put({
          id: crypto.randomUUID(),
          at: Date.now(),
          spec: { slot: "crown", color: "gold", motif: "stars", scene: "castle" },
          image: bytes,
          type: "image/webp",
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      };
      open.onerror = () => reject(open.error);
    });
  });
  await page.reload();
  await tap(page, "Magic studio");
  await tap(page, "My designs 1");
  await tap(page, "Gold crown");
  await tap(page, "Wear it!");
  await expect(page.getByAltText("My gold crown")).toBeVisible();
  await page.reload();
  await expect(page.getByAltText("My gold crown")).toBeVisible();
  expect((await read(page)).stars).toBe(0);
});
test("A failed local write keeps both the balance and the preview", async ({ page }) => {
  await seed(page, 40);
  await page.goto("/");
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      write.call(this, k, v);
    };
  }, wallet);
  await tap(page, "My closet");
  await page.locator('.garment[data-theme="Maple"]').click();
  await tap(page, "Keep for 10");
  await expect(page.locator("dialog [role=alert]")).toBeVisible();
  expect((await read(page)).stars).toBe(40);
  await page.locator("dialog").getByRole("button", { name: "Magic studio", exact: true }).click();
  await tap(page, "Crown");
  await tap(page, "Make it!");
  await tap(page, "Keep for 12");
  await expect(page.locator("dialog [role=alert]")).toContainText("still have your stars");
  expect((await read(page)).stars).toBe(40);
});
