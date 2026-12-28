import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { levelClip, steps } from "../src/levels";
import { stories } from "../src/stories";
import { itemOf } from "../src/items";
import { cleanText, grammar, interpret } from "../src/words";
import { hearChoice } from "../src/hearing";
import lines from "../src/lines.json" with { type: "json" };

test("Real Vosk understands all five levels for every story", async ({ page }) => {
  test.skip(!!process.env.MIA_PREVIEW, "isolated decoder needs Vite module");
  test.setTimeout(180000);
  const prompts = stories.flatMap((s) =>
    (["choose", "listen", "wish", "recall"] as const).flatMap((kind) => {
      const pair = kind === "listen" ? s.find : kind === "wish" ? s.wish : s.first;
      const ids = pair.slice(1);
      return (kind === "listen" ? [ids[0]] : ids).flatMap((id) =>
        steps.map((step) => {
          const key = levelClip(kind, itemOf(id), step);
          return {
            id,
            ids,
            step,
            kind,
            key,
            phrase: (lines as Record<string, string>)[key],
            gram: grammar(ids),
          };
        }),
      );
    }),
  );
  const folder = process.env.MIA_BANK;
  if (folder)
    await page.route("**/mia/*.mp3", async (r) => {
      await r.fulfill({
        path: resolve(folder, new URL(r.request().url()).pathname.split("/").pop()!),
        contentType: "audio/mpeg",
      });
    });
  await page.goto("/");
  const outputs = await page.evaluate(async (prompts) => {
    const path = "/src/localVoice.ts";
    const { prepare } = await import(path);
    const model = await prepare(),
      ctx = new AudioContext({ sampleRate: 16000 });
    const outputs = [];
    for (const s of prompts) {
      const array = await (await fetch("/mia/" + s.key + ".mp3")).arrayBuffer();
      const audio = await ctx.decodeAudioData(array);
      const r = new model.KaldiRecognizer(ctx.sampleRate, s.gram);
      r.setWords(true);
      type Token = { word: string; conf: number; start: number; end: number };
      const answer = await new Promise<{ text: string; result?: Token[] }>((resolve, reject) => {
        r.on("result", (msg: { result: { text: string; result?: Token[] } }) => resolve(msg.result));
        r.on("error", reject);
        r.acceptWaveformFloat(new Float32Array(3520), ctx.sampleRate);
        r.acceptWaveformFloat(audio.getChannelData(0), ctx.sampleRate);
        r.retrieveFinalResult();
      });
      r.remove();
      outputs.push(answer);
    }
    await ctx.close();
    return outputs;
  }, prompts);
  const report = outputs.map((a, i) => {
    const { id, key, ids, step, kind, phrase } = prompts[i];
    const direct = interpret(ids, a.text);
    const confidence = Math.min(1, ...(a.result?.map((t) => t.conf) ?? [0]));
    const { match: m } = hearChoice(ids, { tokens: a.result ?? [], text: a.text, confidence });
    const match = !!m && m.item.id === id;
    const previous = !!direct && direct.item.id === id && confidence >= 0.48;
    const correctForm = !!m && m.form === interpret(ids, phrase)?.form;
    return {
      id,
      key,
      step,
      kind,
      phrase,
      match,
      previous,
      correctForm,
      exact: a.text === cleanText(phrase),
      form: m?.form,
      ...a,
      confidence,
    };
  });
  expect(report).toHaveLength(210);
  if (process.env.MIA_RESULTS) writeFileSync(process.env.MIA_RESULTS, JSON.stringify(report, null, 2));
  for (const step of steps) {
    const rows = report.filter((r) => r.step === step);
    console.log(
      step,
      "match",
      rows.filter((r) => r.match).length,
      "form",
      rows.filter((r) => r.correctForm && r.match).length,
      "exact",
      rows.filter((r) => r.exact).length,
    );
  }
  for (const r of report.filter((r) => !r.match || !r.correctForm || !r.exact))
    console.log(r.key, r.text, r.confidence, r.form);
  expect(report.filter((r) => !r.match).map((x) => x.key)).toEqual([]);
  // The decoder can drop a function word. Progress and grammar are tested separately.
  expect(report.filter((r) => r.exact && !r.correctForm).map((x) => x.key)).toEqual([]);
  expect(report.filter((r) => r.exact).length).toBeGreaterThanOrEqual(200);
});
test("Singular and plural comparison buttons speak the corresponding sound", async ({ page }) => {
  test.skip(!!process.env.MIA_PREVIEW, "dev module");
  const examples = ["star", "flower", "rainbow", "pearl", "heart"].flatMap((x) => [
    ["word-" + x, x],
    [x === "heart" ? "magic-hearts" : "word-" + x + "s", x + "s"],
  ]);
  await page.goto("/");
  const result = await page.evaluate(async (list) => {
    const path = "/src/localVoice.ts";
    const { prepare } = await import(path);
    const model = await prepare(),
      ctx = new AudioContext({ sampleRate: 16000 });
    const out = [];
    for (const [key] of list) {
      const buf = await ctx.decodeAudioData(await (await fetch("/mia/" + key + ".mp3")).arrayBuffer());
      const grammar = JSON.stringify([...list.map((v) => v[1]), "like", "i", "[unk]"]);
      const r = new model.KaldiRecognizer(ctx.sampleRate, grammar);
      out.push(
        await new Promise<string>((resolve, reject) => {
          r.on("result", (m: { result: { text: string } }) => resolve(m.result.text));
          r.on("error", reject);
          r.acceptWaveformFloat(new Float32Array(3520), ctx.sampleRate);
          r.acceptWaveformFloat(buf.getChannelData(0), ctx.sampleRate);
          r.retrieveFinalResult();
        }),
      );
      r.remove();
    }
    await ctx.close();
    return out;
  }, examples);
  expect(result).toEqual(examples.map((e) => e[1]));
});
