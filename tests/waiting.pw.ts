import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { scriptedMic } from "./fixtures";

const press = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("showcase.adventure.v1")!));
async function play(page: Page, route: string) {
  await scriptedMic(page, [route]);
  await page.addInitScript(() => localStorage.setItem("showcase.sound", "false"));
  await page.goto("/?adventure");
  await press(page, "Play");
  await press(page, "Record");
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 25000 });
}

test("a steady fan cannot start a rescue or end another child's wait", async ({ page }) => {
  test.setTimeout(49000);
  // Fixed white noise, about -44 dBFS. Do not open a physical microphone.
  const count = 16000 * 13;
  const wav = Buffer.alloc(44 + 2 * count);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(count * 2, 40);
  let x = 7;
  for (let j = 0; j < count; j++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    wav.writeInt16LE(Math.round((x / 2 ** 32 - 0.5) * 688), 44 + j * 2);
  }
  await page.route("**/mia/test-fan.mp3", (route) => route.fulfill({ body: wav, contentType: "audio/wav" }));
  await play(page, "test-fan");
  await page.waitForTimeout(10600);
  await expect(page.locator(".talk.listening")).toBeVisible({ timeout: 500 });
  await expect(page.locator(".wallet")).toHaveText("0");
  expect((await saved(page)).journal.length).toBe(0);
  await press(page, "Next");
  expect((await saved(page)).journal[0].reply).toBeUndefined();
});

test("quiet, high-pitched I need, a full pause, then a bwidge still completes a single sentence", async ({
  page,
}, info) => {
  test.skip(process.platform !== "darwin", "Uses local macOS synthetic speech.");
  test.setTimeout(50000);
  const files = ["I need", "a bwidge"].map((text, index) => {
    const f = info.outputPath("line-" + index + ".aiff");
    execFileSync("/usr/bin/say", ["-v", "Samantha", "-r", "140", "-o", f, text]);
    return f;
  });
  const clip = info.outputPath("soft.mp3");
  execFileSync("ffmpeg", [
    "-nostdin",
    "-v",
    "error",
    "-y",
    "-i",
    files[0],
    "-i",
    files[1],
    "-filter_complex",
    "[0:a]aresample=24000,apad=pad_dur=5.6[a];[1:a]aresample=24000[b];[a][b]concat=n=2:v=0:a=1,asetrate=28800,aresample=24000,atempo=.86,volume=.08[out]",
    "-map",
    "[out]",
    "-b:a",
    "64k",
    clip,
  ]);
  await page.route("**/mia/test-quiet.mp3", (route) =>
    route.fulfill({ path: clip, contentType: "audio/mpeg" }),
  );
  await play(page, "test-quiet");
  await expect(page.locator(".live-words")).toContainText(/need/i, { timeout: 5000 });
  await page.waitForTimeout(4100);
  await expect(page.locator(".talk.listening")).toBeVisible();
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 13700 });
  await expect(page.locator(".wallet")).toHaveText("2");
  await expect(page.locator(".q-wordchip")).toContainText("wood");
  const g = await saved(page);
  expect(g.journal).toHaveLength(1);
  expect(g.journal[0].reply.form).toBe("sentence");
  expect(
    await page.evaluate(() =>
      (window as any).tracks.every((t: MediaStreamTrack) => t.readyState === "ended"),
    ),
  ).toBe(true);
});

test("a first try with a repeated start still earns just one celebration", async ({ page }, info) => {
  test.skip(process.platform !== "darwin", "Uses local macOS synthetic speech.");
  test.setTimeout(45000);
  const speech = info.outputPath("restart.aiff");
  const clip = info.outputPath("restart.mp3");
  execFileSync("/usr/bin/say", ["-v", "Samantha", "-r", "138", "-o", speech, "I need. I need a bridge."]);
  execFileSync("ffmpeg", [
    "-nostdin",
    "-v",
    "error",
    "-y",
    "-i",
    speech,
    "-af",
    "aresample=24000,asetrate=27840,aresample=24000,atempo=.92,volume=.34",
    "-b:a",
    "64k",
    clip,
  ]);
  await page.route("**/mia/restart.mp3", (route) => route.fulfill({ path: clip, contentType: "audio/mpeg" }));
  await play(page, "restart");
  await expect(page.locator(".q-reaction")).toHaveText("Wonderful!", { timeout: 16500 });
  await expect(page.locator(".wallet")).toHaveText("2");
  await expect(page.locator(".q-wordchip")).toContainText("wood");
  const { journal } = await saved(page);
  expect(journal).toHaveLength(1);
  expect(journal[0].reply.form).toBe("sentence");
  if (journal[0].reply.approx) expect(journal[0].first).toBeUndefined();
});
