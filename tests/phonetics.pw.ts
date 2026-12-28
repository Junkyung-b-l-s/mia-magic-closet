import { test, expect, type Page } from "@playwright/test";
import { scriptedMic } from "./fixtures";
import { join } from "node:path";
const b = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const speech = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("showcase.lesson") || "{}").attempts?.[0]);
function probe(page: Page) {
  const external: string[] = [],
    files: string[] = [];
  if (process.env.MIA_TRACE) {
    page.on("worker", (w) => console.log("worker", new URL(w.url()).pathname.slice(0, 80)));
  }
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && (url.hostname !== "127.0.0.1" || r.method() !== "GET"))
      external.push(url.pathname);
    if (url.pathname.includes("/sounds/") || url.pathname.endsWith(".wasm")) files.push(url.pathname);
  });
  page.on("pageerror", (e) => console.log("page error", e.message.slice(0, 180)));
  page.on("console", (c) => {
    if (c.type() === "error") console.log("console", c.text().slice(0, 120));
  });
  return { files, external };
}
test("Bundled phonetic model analyzes the chosen word locally, and Compare plays a slice then Mia", async ({
  page,
}) => {
  test.setTimeout(48000);
  const { files, external } = probe(page);
  await scriptedMic(page, ["want-blue"]);
  await page.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start;
    const played: number[] = [];
    Object.assign(window, { played });
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) played.push(this.buffer.duration);
      return original.apply(this, args);
    };
  });
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".wallet")).toHaveText("2", { timeout: 17000 });
  await expect(b(page, "Compare blue")).toBeVisible();
  await expect
    .poll(async () => (await speech(page))?.sound?.state, { timeout: 14000 })
    .toMatch(/close|compare/);
  console.log("Model assets", files, "note", (await speech(page)).sound);
  await b(page, "My voice").click();
  await expect(b(page, "My voice")).toHaveAttribute("aria-pressed", "true");
  await b(page, "Compare blue").click();
  await expect
    .poll(async () =>
      page.evaluate(() => (window as any).events.filter((e: any) => e.role === "mia").at(-1)?.id),
    )
    .toBe("blue");
  const [recording, word] = await page.evaluate(() => (window as any).played.slice(-2));
  console.log("Full/slice", recording, word);
  expect(word).toBeGreaterThan(0.12);
  expect(word).toBeLessThan(recording * 0.8);
  expect(external).toEqual([]);
  expect((await speech(page)).form).toBe("sentence");
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "compare.png") });
  await b(page, "For grown-ups").click();
  await expect(page.locator(".sound-tip")).toBeVisible();
  await b(page, "blue 발음 듣기").click();
  await expect(page.locator(".wallet")).toHaveText("2");
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "pronunciation.png") });
  await page.reload();
  expect((await speech(page)).sound.state).toMatch(/close|compare/);
  await expect(b(page, "My voice")).toBeDisabled();
  expect(external).toEqual([]);
});
test("Disabling replay keeps both waveform and scoring assets out of the session", async ({ page }) => {
  const { files, external } = probe(page);
  await page.addInitScript(() => localStorage.setItem("showcase.replay", JSON.stringify("off")));
  await scriptedMic(page, ["blue"]);
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".wallet")).toHaveText("1", { timeout: 15000 });
  await expect(b(page, "Bunny")).toBeVisible();
  await expect(b(page, "My voice")).toHaveCount(0);
  expect((await speech(page)).sound).toBeUndefined();
  expect(files).toEqual([]);
  expect(external).toEqual([]);
});
test("A missing model never blocks the story, replay or awards", async ({ page }) => {
  await page.route("**/sounds/**", (r) => r.abort());
  await scriptedMic(page, ["blue"]);
  await page.goto("/");
  await b(page, "Mute").click();
  await b(page, "Record").click();
  await expect(page.locator(".wallet")).toHaveText("1", { timeout: 15000 });
  await expect(b(page, "Bunny")).toBeVisible();
  await expect(b(page, "Compare blue")).toBeVisible();
  expect((await speech(page)).sound).toBeUndefined();
});

test("Two synthetic voices, with and without the L in blue, exercise the local model independently of ASR", async ({
  page,
}) => {
  test.skip(!!process.env.MIA_PREVIEW || process.platform !== "darwin", "Mac speech fixtures and dev module");
  const { execFileSync } = await import("node:child_process");
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const scratch = mkdtempSync(join(tmpdir(), "mia-probe-"));
  try {
    const names = [];
    for (const voice of ["Samantha", "Daniel"])
      for (const word of ["blue", "boo"]) {
        const name = voice + "-" + word;
        const file = join(scratch, name);
        execFileSync("/usr/bin/say", ["-v", voice, "-r", "145", "-o", file + ".aiff", word]);
        execFileSync("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-i",
          file + ".aiff",
          "-ar",
          "16000",
          "-ac",
          "1",
          file + ".wav",
        ]);
        names.push(name);
      }
    await page.route("**/probe/*.wav", (r) =>
      r.fulfill({
        path: join(scratch, new URL(r.request().url()).pathname.split("/").pop()!),
        contentType: "audio/wav",
      }),
    );
    await page.goto("/");
    const notes = await page.evaluate(async (names) => {
      const ctx = new AudioContext({ sampleRate: 16000 });
      const path = "/src/assess.ts",
        { assess, releaseAnalysis } = await import(path);
      const out = [];
      for (const name of names) {
        const buf = await ctx.decodeAudioData(await (await fetch("/probe/" + name + ".wav")).arrayBuffer());
        const sample = {
          clip: { rate: ctx.sampleRate, samples: buf.getChannelData(0) },
          span: { word: "blue", from: 0, to: buf.duration },
        };
        const note = await new Promise<{ state: string; phone?: string }>((resolve) =>
          assess(sample, "blue", resolve),
        );
        out.push({ name, ...note });
      }
      releaseAnalysis();
      await ctx.close();
      return out;
    }, names);
    console.log("Acoustic probes", notes);
    for (const v of notes)
      if (v.name.endsWith("blue")) expect(v.state).toBe("close");
      else {
        expect(v.state).not.toBe("close");
        if (v.phone) expect(v.phone).toBe("l");
      }
    expect(notes.some((v) => v.phone === "l")).toBe(true);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
