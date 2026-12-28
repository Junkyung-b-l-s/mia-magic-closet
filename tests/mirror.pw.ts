import { test, expect, type Page } from "@playwright/test";

const btn = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function camera(p: Page) {
  await p.addInitScript(() => {
    const w = window as any;
    w.cameraLog = [];
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async (c: MediaStreamConstraints) => {
          w.cameraLog.push(c);
          if (!c.video || c.audio || w.deny) throw new DOMException("No video", "NotAllowedError");
          const img = new Image();
          img.src = "/outfits/dress-pink.webp";
          await img.decode();
          const v = document.createElement("canvas");
          v.width = v.height = 540;
          const ctx = v.getContext("2d")!;
          const stream = v.captureStream(15);
          const t = (w.videoTrack = stream.getVideoTracks()[0]);
          function frame() {
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, 540, 540);
            if (!w.empty) ctx.drawImage(img, 389, 102, 238, 238, 0, 0, 540, 540);
          }
          frame();
          const id = setInterval(() => (t.readyState === "ended" ? clearInterval(id) : frame()), 65);
          if (w.late) return await new Promise((resolve) => (w.cameraReady = () => resolve(stream)));
          return stream;
        },
      },
    });
  });
  await p.goto("/");
}

test("Opening is optional. A snapshot only activates the front camera and applies to all scenes locally", async ({
  page,
  baseURL,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (
      r.url().startsWith("http") &&
      (!r.url().startsWith(baseURL!) || r.method() !== "GET" || r.url().includes("/_studio/"))
    )
      external.push(r.url());
  });
  await camera(page);
  await btn(page, "Be the princess!").click();
  expect(await page.evaluate(() => (window as any).cameraLog)).toEqual([]);
  await btn(page, "Open camera").click();
  await btn(page, "Take photo").click();
  await expect(btn(page, "Use my face")).toBeVisible({ timeout: 14000 });
  await expect(page.locator(".photo-actions")).toContainText("눈과 입을 맞췄어요");
  expect(await page.evaluate(() => (window as any).videoTrack.readyState)).toBe("ended");
  expect(await page.evaluate(() => (window as any).cameraLog)).toEqual([
    { video: { facingMode: { ideal: "user" }, width: { ideal: 960 }, height: { ideal: 960 } }, audio: false },
  ]);
  const before = await page.getByAltText("My princess").getAttribute("src");
  await page.getByLabel("Face size").press("ArrowRight");
  await expect.poll(() => page.getByAltText("My princess").getAttribute("src")).not.toEqual(before);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/mirror.png" });
  await btn(page, "Use my face").click();
  await expect(page.locator(".world .my-face")).toBeVisible();
  await btn(page, "Blue").click();
  await expect(page.locator(".world .my-face")).toBeVisible();
  await btn(page, "My closet").click();
  await expect(page.locator("dialog .portrait .my-face")).toBeVisible();
  await expect(page.locator('dialog .rack svg.thumb.dress image[y="143"]')).toHaveCount(20);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/face-in-closet.png" });
  expect(await page.evaluate(() => localStorage.getItem("showcase.face"))).toBeNull();
  await page.reload();
  await expect(btn(page, "Magic mirror")).toBeVisible();
  await expect(page.locator(".world .my-face")).toHaveCount(0);
  expect(external).toEqual([]);
});
test("Keeping a masked crop is opt in and can be undone", async ({ page }) => {
  await camera(page);
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await btn(page, "Take photo").click();
  await page.getByRole("checkbox").check();
  await btn(page, "Use my face").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.reload();
  const crop = page.locator(".world .my-face");
  await expect(crop).toBeVisible();
  const dims = await crop.evaluate(async (e) => {
    const i = e as HTMLImageElement;
    await i.decode();
    const canvas = document.createElement("canvas");
    canvas.width = i.naturalWidth;
    canvas.height = i.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(i, 0, 0);
    return [
      i.naturalWidth,
      i.naturalHeight,
      context.getImageData(0, 0, 1, 1).data[3],
      context.getImageData(168, 209, 1, 1).data[3],
    ];
  });
  expect(dims).toEqual([336, 450, 0, 255]);
  await btn(page, "Magic mirror").click();
  await btn(page, "Remove my face").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("showcase.face"))).toBeNull();
  await page.reload();
  await expect(page.locator(".world .my-face")).toHaveCount(0);
});
test("Camera refusal, late permission and leaving the app cannot strand a camera stream", async ({
  page,
}) => {
  await camera(page);
  await page.evaluate(() => ((window as any).deny = true));
  await btn(page, "Be the princess!").click();
  await btn(page, "Open camera").click();
  await expect(page.getByRole("alert")).toContainText("카메라");
  await btn(page, "Play as Mia").click();
  await page.evaluate(() => {
    (window as any).deny = false;
    (window as any).late = true;
  });
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await page.waitForFunction(() => !!(window as any).cameraReady);
  await btn(page, "Maybe later").click();
  await page.evaluate(() => (window as any).cameraReady());
  await expect.poll(() => page.evaluate(() => (window as any).videoTrack.readyState)).toBe("ended");
  await page.evaluate(() => ((window as any).late = false));
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await expect(btn(page, "Take photo")).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).videoTrack.readyState)).toBe("ended");
});
test("No face offers a retake instead of pasting the background", async ({ page }) => {
  await camera(page);
  await page.evaluate(() => ((window as any).empty = true));
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await btn(page, "Take photo").click();
  await expect(btn(page, "Retake")).toBeVisible({ timeout: 14000 });
  await expect(btn(page, "Use my face")).toHaveCount(0);
});

test("An upgrade imports just the old crop. A late WebView write after deletion cannot restore it", async ({
  page,
}) => {
  await camera(page);
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await btn(page, "Take photo").click();
  await expect(btn(page, "Use my face")).toBeEnabled();
  const uri = await page.getByAltText("My princess").getAttribute("src");
  await btn(page, "Close").click();
  await page.evaluate(async (src) => {
    localStorage.setItem("showcase.face", JSON.stringify(src));
    await new Promise<void>((resolve, reject) => {
      const del = indexedDB.deleteDatabase("showcase-portrait");
      del.onsuccess = () => resolve();
      del.onerror = () => reject(del.error);
    });
  }, uri);
  await page.reload();
  const face = page.locator(".world .my-face");
  await expect(face).toBeVisible();
  expect(await face.getAttribute("src")).toBe(uri);
  expect(await page.evaluate(() => localStorage.getItem("showcase.face"))).toBeNull();
  await btn(page, "Magic mirror").click();
  await btn(page, "Remove my face").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.evaluate((src) => localStorage.setItem("showcase.face", JSON.stringify(src)), uri);
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("showcase.face"))).toBeNull();
  await expect(btn(page, "Magic mirror")).toBeVisible();
  await expect(face).toHaveCount(0);
  await btn(page, "Magic mirror").click();
  await expect(btn(page, "Play as Mia")).toBeVisible();
});

test("On a storage error deletion is not reported as done. Retry clears the saved crop", async ({ page }) => {
  await camera(page);
  await btn(page, "Magic mirror").click();
  await btn(page, "Open camera").click();
  await btn(page, "Take photo").click();
  await page.getByRole("checkbox").check();
  await btn(page, "Use my face").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await btn(page, "Magic mirror").click();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof original>) {
      const req = original.apply(this, args);
      if (this.transaction.db.name === "showcase-portrait") {
        this.transaction.abort();
        IDBObjectStore.prototype.put = original;
      }
      return req;
    };
  });
  await btn(page, "Remove my face").click();
  await expect(page.getByRole("alert")).toContainText("지우지 못했어요");
  await expect(page.getByAltText("My princess")).toBeVisible();
  await btn(page, "Remove my face").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.reload();
  await btn(page, "Magic mirror").click();
  await expect(btn(page, "Play as Mia")).toBeVisible();
});
