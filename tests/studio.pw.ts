import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const tap = async (p: Page, name: string) => {
  const dialog = p.locator("dialog[open]");
  const inside = dialog.getByRole("button", { name, exact: true });
  return ((await inside.count()) ? inside : button(p, name)).click();
};
async function open(p: Page, stars = 0) {
  if (stars)
    await p.addInitScript((n) => {
      const key = "mia-showcase.wardrobe.v1";
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ stars: n }));
    }, stars);
  await p.goto("/");
  await tap(p, "Magic studio");
}
function watchNetwork(page: Page, baseURL: string) {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL + "/"))) {
      requests.push(r.url());
    }
  });
  return requests;
}
test("The designer accepts a spoken item, shows its sentence and waits for a tap before drawing locally", async ({
  page, baseURL,
}) => {
  test.setTimeout(43000);
  const requests = watchNetwork(page, baseURL!);
  await scriptedMic(page, ["want-gold"]);
  await open(page, 12);
  await tap(page, "Say my idea");
  await expect(page.locator(".design-captions")).toContainText(/gold/i, { timeout: 12000 });
  await expect(page.locator(".talk.listening[data-ready]")).toBeVisible({ timeout: 9000 });
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/saying-idea.png" });
  await tap(page, "Stop");
  await expect(page.locator(".design-line")).toContainText("gold crown");
  await expect(button(page, "My voice")).toBeVisible();
  expect(
    await page.evaluate(() => (window as any).tracks.map((t: MediaStreamTrack) => t.readyState)),
  ).toEqual(["ended"]);
  expect(requests).toEqual([]);
  await tap(page, "Butterflies");
  await tap(page, "Purple");
  await tap(page, "Make it!");
  await expect(button(page, "Keep for 12")).toBeVisible();
  expect(requests).toEqual([]);
  await tap(page, "Keep for 12");
  await expect(page.locator(".world .portrait .designed")).toBeVisible();
  await expect(page.locator(".wallet")).toHaveText("0");
  await page.reload();
  await expect(page.locator(".world .portrait .designed")).toBeVisible();
});
test("Personal fits, scenes and accessories can be combined, kept offline, removed, and replaced by a story", async ({
  page, baseURL,
}) => {
  const requests = watchNetwork(page, baseURL!);
  await open(page, 46);
  await tap(page, "Moons");
  await tap(page, "Make it!");
  await expect(button(page, "Keep for 18")).toBeVisible();
  await tap(page, "Close");
  await expect(page.locator(".open-studio")).toHaveAttribute("data-job", "ready");
  await tap(page, "Magic studio");
  await expect(page.locator(".design-result img")).toBeVisible();
  await tap(page, "Keep for 18");
  await expect(page.getByAltText("Princess in my blue dress")).toBeVisible();
  await tap(page, "My closet");
  await tap(page, "Magic studio");
  await tap(page, "Crown");
  await tap(page, "Purple");
  await tap(page, "Butterflies");
  await tap(page, "Make it!");
  await tap(page, "Keep for 12");
  await tap(page, "Magic studio");
  await tap(page, "Scene");
  await tap(page, "Forest");
  await tap(page, "Pink");
  await tap(page, "Flowers");
  await tap(page, "Make it!");
  await tap(page, "Keep for 16");
  await expect(page.locator(".wallet")).toHaveText("0");
  await page.reload();
  await expect(page.getByAltText("My purple crown")).toBeVisible();
  await expect(page.locator(".world .stage-frame")).toHaveCSS("background-image", /blob:/);
  await expect(page.getByAltText("Princess in my blue dress")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/princess-designs.png" });
  await tap(page, "Pink");
  await expect(page.getByAltText("Princess in the pink dress")).toBeVisible();
  await expect(page.getByAltText("My purple crown")).toBeVisible();
  await tap(page, "Magic studio");
  await tap(page, "My designs 3");
  await tap(page, "Purple crown");
  await tap(page, "Delete");
  await tap(page, "Yes, delete");
  await expect(button(page, "My designs 2")).toBeVisible();
  await tap(page, "Close");
  await page.reload();
  await expect(page.getByAltText("My purple crown")).toHaveCount(0);
  expect(requests).toEqual([]);
});
test("A failed local export or disabled studio cannot spend stars", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
  });
  await open(page);
  await tap(page, "Make it!");
  await expect(page.locator(".send-note")).toContainText("try again");
  await tap(page, "Close");
  await tap(page, "For grown-ups");
  await tap(page, "사용 안 함");
  await tap(page, "Close");
  await page.reload();
  await tap(page, "Magic studio");
  await expect(button(page, "Make it!")).toBeDisabled();
  await tap(page, "Close");
  await tap(page, "Blue");
  await expect(page.locator(".wallet")).toHaveText("1");
});

test("One spoken change can be submitted immediately without discarding the other choices", async ({
  page, baseURL,
}) => {
  const requests = watchNetwork(page, baseURL!);
  await scriptedMic(page, ["blue"]);
  await open(page);
  await tap(page, "Crown");
  await tap(page, "Purple");
  await tap(page, "Hearts");
  await tap(page, "Say my idea");
  await expect(page.locator(".design-line")).toContainText("blue crown with hearts", { timeout: 11000 });
  await expect(page.locator(".talk.listening[data-ready]")).toBeVisible();
  await tap(page, "Stop");
  await expect(button(page, "My voice")).toBeVisible();
  await expect(page.locator(".design-line")).toContainText("blue crown with hearts");
  expect(requests).toEqual([]);
});
