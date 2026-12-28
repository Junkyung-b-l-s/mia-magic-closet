import { test, expect } from "@playwright/test";
import { writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { stories } from "../src/stories";
import { ITEMS } from "../src/wardrobe";
import { lineFor, interpret, grammar } from "../src/words";
const lines = JSON.parse(readFileSync("src/lines.json", "utf8"));

test("decode all taught sentences with the real on-device model", async ({ page }) => {
  test.skip(!!process.env.MIA_PREVIEW, "The isolated decoder check loads its TypeScript entry in dev only.");
  test.setTimeout(90000);
  const scripts = stories.flatMap((story) =>
    (["choose", "listen", "wish", "recall"] as const).flatMap((kind) => {
      const pair = kind === "listen" ? story.find : kind === "wish" ? story.wish : story.first;
      return pair.slice(1, kind === "listen" ? 2 : 3).map((id) => {
        const item = ITEMS.find((i) => i.id === id)!;
        const line = lineFor(kind, item);
        expect(lines[line], line).toBeTruthy();
        return { line, kind, id, ids: pair.slice(1), grammar: grammar(pair.slice(1)) };
      });
    }),
  );
  const audit = !!process.env.MIA_CONTRAST;
  const checks: { target: string; matches: boolean; form: string; text: string }[] = JSON.parse(
    readFileSync("docs/english-cases.json", "utf8"),
  ).checks;
  const closet = !!process.env.MIA_CLOSET;
  const all = ITEMS.map((i) => i.id);
  const examples = closet
    ? ITEMS.map((item) => ({
        line: item.id,
        id: item.id,
        kind: "closet",
        ids: all,
        grammar: grammar(all),
      }))
    : audit
      ? checks.map((row, i) => {
          const id = ITEMS.find((x) => x.name === row.target.replace(/^(a|the) /, ""))!.id;
          const pair = stories
            .flatMap((s) => [s.first, s.find, s.wish])
            .find((p) => p.includes(id))!
            .slice(1);
          return { line: String(i), kind: "probe", id, ids: pair, grammar: grammar(pair), ...row };
        })
      : scripts;
  await page.goto("/");
  if (process.env.MIA_CORPUS)
    await page.route("**/mia/*.mp3", async (route) => {
      const name = new URL(route.request().url()).pathname.split("/").pop()!;
      await route.fulfill({
        body: readFileSync(resolve(process.env.MIA_CORPUS!, name)),
        contentType: "audio/mpeg",
      });
    });
  const results = await page.evaluate(async (examples) => {
    const path = "/src/localVoice.ts";
    const { prepare } = await import(path);
    const model = await prepare();
    const ctx = new AudioContext({ sampleRate: 16000 });
    const answers = [];
    for (const row of examples) {
      const array = await (await fetch("/mia/" + row.line + ".mp3")).arrayBuffer();
      const buffer = await ctx.decodeAudioData(array);
      const decoder = new model.KaldiRecognizer(ctx.sampleRate, row.grammar);
      decoder.setWords(true);
      const output = await new Promise<{ text: string; result?: { conf: number; word: string }[] }>(
        (resolve, reject) => {
          decoder.on("result", (event: any) => resolve(event.result));
          decoder.on("error", reject);
          decoder.acceptWaveformFloat(new Float32Array(Math.floor(ctx.sampleRate * 0.22)), ctx.sampleRate);
          decoder.acceptWaveformFloat(buffer.getChannelData(0), ctx.sampleRate);
          decoder.retrieveFinalResult();
        },
      );
      decoder.remove();
      answers.push({
        text: output.text,
        conf: Math.min(...(output.result ?? []).map((entry) => entry.conf)),
        words: output.result,
      });
    }
    await ctx.close();
    return answers;
  }, examples);
  const report = results.map((result, i) => {
    const e = examples[i];
    const m = interpret(e.ids, result.text);
    return {
      expected: lines[e.line],
      line: e.line,
      text: result.text,
      match: m?.item.id === e.id,
      form: m?.form,
      conf: result.conf,
      words: result.words,
    };
  });
  const success = report.filter((r) => r.match && r.form === "sentence" && r.conf >= 0.48);
  console.log("Complete sentences", success.length, "/", report.length);
  for (const row of report.filter((r) => !success.includes(r)))
    console.log(row.line, row.text, row.conf.toFixed(2), row.form);
  if (process.env.MIA_REPORT) writeFileSync(process.env.MIA_REPORT, JSON.stringify(report, null, 2));
  if (closet) {
    expect(report).toHaveLength(50);
    expect(success).toHaveLength(50);
    return;
  }
  if (audit) {
    const falseBonuses = report.filter(
      (r, i) => success.includes(r) && (!checks[i].matches || checks[i].form !== "sentence"),
    );
    const agreements = report.filter((r, i) => {
      const accepted = r.match && r.conf >= 0.48;
      return accepted === checks[i].matches && (!accepted || r.form === checks[i].form);
    });
    console.log("Target and form on accepted targets", agreements.length, "/", checks.length);
    expect(falseBonuses).toEqual([]);
    const withheld = report.filter((r, i) => checks[i].matches && (!r.match || r.conf < 0.48));
    const expected = checks.filter((c) => c.form === "sentence" && c.matches).length;
    expect(success).toHaveLength(expected);
    // A non-sentence may be deferred when the last sound is ambiguous.
    // A mistaken selection or an unearned bonus is a regression.
    expect(agreements.length + withheld.length).toEqual(checks.length);
    expect(withheld.length).toBeLessThanOrEqual(1);
    return;
  }
  expect(report).toHaveLength(42);
  expect(success).toHaveLength(42);
});
