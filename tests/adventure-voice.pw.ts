import { test, expect, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { allCards, keyOf, world } from "../src/adventure/world";
import { matchLine, listenFor } from "../src/adventure/speech";
import { cleanText } from "../src/words";
import { steps } from "../src/levels";

const groups = [
  ["bridge", "boat"],
  ["flower", "tree"],
  ["apple", "carrot", "water"],
  ["bread", "berries", "water"],
  ["rain", "pour"],
  ["sun", "arch"],
];
function session(index: number) {
  const card = allCards[index];
  const ch = world.find((c) => c.id === card.chapter)!;
  const options = ch.rescue
    ? ch.cards.filter((c) => c.scene === card.scene)
    : (groups
        .filter((g) => g.includes(card.action))
        .map((g) => ch.cards.filter((c) => g.includes(c.action)))
        .find((xs) => xs.length > 1) ?? [card]);
  return listenFor(options, 2);
}

async function decode(page: Page, prompts: Array<{ key: string; gram: string }>) {
  await page.goto("/");
  return page.evaluate(async (prompts) => {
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
}

test("Decode every adventure lesson clip through the actual local engine", async ({ page }) => {
  test.skip(!!process.env.MIA_PREVIEW, "direct decoder imports need dev modules");
  test.setTimeout(240000);
  // Regression set for the original recordings. scripts/decode-islands.mjs also covers the expansion and all alternative takes.
  const prompts = allCards
    .filter((c) => c.scene === undefined)
    .flatMap((c, index) =>
      steps.map((step) => ({
        key: keyOf(c, step),
        gram: session(index).grammar,
        phrase: c.lines[step],
        index,
        step,
      })),
    );
  const folder = process.env.MIA_BANK;
  if (folder)
    await page.route("**/mia/*.mp3", async (r) => {
      await r.fulfill({
        path: resolve(folder, new URL(r.request().url()).pathname.split("/").pop()!),
        contentType: "audio/mpeg",
      });
    });
  const outputs = await decode(page, prompts);
  const report = outputs.map((a, i) => {
    const { key, index, step, phrase } = prompts[i];
    const card = allCards[index];
    const confidence = Math.min(1, ...(a.result?.map((t) => t.conf) ?? [0]));
    const result = session(index).assess({ tokens: a.result ?? [], text: a.text, confidence });
    const answer = result?.card === card ? result.answer : undefined;
    return {
      key,
      step,
      phrase,
      pass: !!answer,
      match: answer?.form === matchLine(card, phrase)?.form,
      exact: a.text === cleanText(phrase),
      ...a,
      confidence,
    };
  });
  if (process.env.ADVENTURE_REPORT)
    writeFileSync(process.env.ADVENTURE_REPORT, JSON.stringify(report, null, 2));
  const hits = report.filter((r) => r.pass).length;
  console.log(
    "Matched",
    hits,
    "/ 180, correct form",
    report.filter((r) => r.match).length,
    "exact",
    report.filter((r) => r.exact).length,
  );
  for (const s of report.filter((r) => !r.match || !r.exact))
    console.log(s.key, s.text, s.confidence, s.pass ? "heard" : "confirm");
  expect(report).toHaveLength(180);
  expect(report.filter((r) => r.exact && r.confidence >= 0.48 && !r.match)).toEqual([]);
  expect(hits).toBeGreaterThanOrEqual(160);
});

const contrary: [string, string][] = [
  ["bridge", "I don't want a bridge"],
  ["bridge", "I don't need a boat"],
  ["bridge", "Not the bridge"],
  ["bridge", "No bridge"],
  ["bridge", "A bridge or a boat"],
  ["bridge", "I want a blue dress"],
  ["bridge", "Bridge bridge"],
  ["bridge", "I can see a bird"],
  ["bridge", "I see a tree"],
  ["bridge", "The cat is sleeping"],
  ["wood", "I don't need wood"],
  ["rope", "I need a boat"],
  ["rope", "Not a rope"],
  ["puppy", "No puppy"],
  ["flower", "I do not see a tree"],
  ["flower", "A flower and a tree"],
  ["flower", "I see a train"],
  ["tracks", "Don't follow the tracks"],
  ["feather", "I didn't find a feather"],
  ["lift", "Don't lift the feather"],
  ["wind", "Don't stop the wind"],
  ["cloud", "Not the cloud"],
  ["fly", "We cannot fly"],
  ["fly", "A blue dress"],
  ["fly", "I don't know"],
  ["apple", "I don't want an apple"],
  ["apple", "Some water or a carrot"],
  ["apple", "I need a bridge"],
  ["water", "I don't like water"],
  ["bread", "No bread"],
  ["carrot", "I like my crown"],
  ["light", "No light"],
  ["behind", "Don't look behind the tree"],
  ["rock", "Not the rock"],
  ["kitten", "I cannot find the kitten"],
  ["seed", "I don't want a seed"],
  ["sun", "Not the sun"],
  ["pour", "Don't pour water"],
  ["grow", "The flower isn't growing"],
  ["grow", "I like the blue dress"],
  ["bridge", "I don't need a bridge"],
  ["cloud", "We do not need a cloud"],
];
test("contrast unrelated and negative requests through the live decoder", async ({ page }, info) => {
  test.skip(
    process.platform !== "darwin" || !!process.env.MIA_PREVIEW,
    "fixed local macOS fixtures and development decoder",
  );
  test.setTimeout(250000);
  const cases = contrary.flatMap(([action, text]) =>
    ["Daniel", "Samantha"].map((speaker) => ({ action, text, speaker })),
  );
  const inputs = cases.map(({ action, text, speaker }, n) => {
    const index = allCards.findIndex((c) => c.action === action),
      gram = session(index).grammar;
    const key = "negative-" + n;
    const aiff = info.outputPath(key + ".aiff");
    const sample = process.env.MIA_NEGATIVE_FIXTURES
      ? resolve(process.env.MIA_NEGATIVE_FIXTURES, key + ".mp3")
      : info.outputPath(key + ".mp3");
    if (!existsSync(sample)) {
      execFileSync("/usr/bin/say", ["-v", speaker, "-r", "145", "-o", aiff, text]);
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-y",
        "-i",
        aiff,
        "-ar",
        "44100",
        "-ac",
        "1",
        "-b:a",
        "96k",
        sample,
      ]);
    }
    return { key, gram, index, text, speaker };
  });
  await page.route("**/mia/negative-*.mp3", async (r) =>
    r.fulfill({
      path: resolve(
        process.env.MIA_NEGATIVE_FIXTURES || info.outputDir,
        new URL(r.request().url()).pathname.split("/").pop()!,
      ),
      contentType: "audio/mpeg",
    }),
  );
  const outputs = await decode(page, inputs);
  const rows = outputs.map((o, n) => {
    const { index, text, speaker } = inputs[n];
    const confidence = Math.min(1, ...(o.result?.map((t) => t.conf) ?? [0]));
    const accepted = session(index).assess({ tokens: o.result ?? [], text: o.text, confidence })?.answer;
    return { text, speaker, heard: o.text, accepted, confidence };
  });
  const accepted = rows.filter((r) => r.accepted);
  console.log("Unrelated inputs", rows.length, "accepted", accepted.length);
  if (process.env.ADVENTURE_NEGATIVE)
    writeFileSync(process.env.ADVENTURE_NEGATIVE, JSON.stringify(rows, null, 2));
  expect(accepted).toEqual([]);
});

// The two independent speakers are never bundled in the game. Use the same
// Two independent system voices per scene, then a negative or a foil.
// In Rescue Valley all three visible solutions are valid. Choose a prop
// from another situation as the foil there.
test("Unseen voices and unrelated replies in Town, Coast and Rescue Valley", async ({ page }, info) => {
  test.skip(
    process.platform !== "darwin" || !!process.env.MIA_PREVIEW || !process.env.MIA_NEW_VOICES,
    "optional macOS fixture audit",
  );
  test.setTimeout(330000);
  const jobs = world.slice(6).flatMap((ch) =>
    ch.scenes!.flatMap((_, i) => {
      const c = ch.cards.find((x) => x.scene === i)!;
      const index = allCards.indexOf(c);
      return [
        { index, text: c.lines[2], speaker: "Samantha", goal: true },
        { index, text: c.lines[2], speaker: "Daniel", goal: true },
        {
          index,
          text:
            i % 2
              ? "Not the " + c.word + "."
              : ch.cards.find((x) => (ch.rescue ? x.scene === (i + 2) % 4 : x.scene === i && x !== c))!.word +
                "!",
          speaker: i % 2 ? "Daniel" : "Samantha",
          goal: false,
        },
      ];
    }),
  );
  const dir = resolve(process.env.MIA_NEW_VOICES!);
  const cases = jobs.map((j, n) => {
    const key = "worlds-" + n;
    const sample = resolve(dir, key + ".mp3");
    if (!existsSync(sample)) {
      const aiff = info.outputPath(key + ".aiff");
      execFileSync("/usr/bin/say", ["-v", j.speaker, "-r", "145", "-o", aiff, j.text]);
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-i",
        aiff,
        "-ar",
        "44100",
        "-ac",
        "1",
        "-b:a",
        "96k",
        sample,
      ]);
    }
    return { ...j, key, gram: session(j.index).grammar };
  });
  await page.route("**/mia/worlds-*.mp3", (r) =>
    r.fulfill({
      path: resolve(dir, new URL(r.request().url()).pathname.split("/").pop()!),
      contentType: "audio/mpeg",
    }),
  );
  const results = await decode(page, cases);
  const report = jobs.map((item, n) => {
    const o = results[n];
    const tokens = o.result ?? [],
      confidence = Math.min(1, ...tokens.map((t) => t.conf));
    const result = session(item.index).assess({ text: o.text, tokens, confidence });
    const wrong = !!result && result.card !== allCards[item.index];
    return { ...item, heard: o.text, answer: result?.answer.form ?? "retry", confidence, wrong };
  });
  writeFileSync(resolve(dir, "contrast.json"), JSON.stringify(report, null, 2));
  const bad = report.filter((x) => (!x.goal || x.wrong) && x.answer !== "retry");
  const accepted = report.filter((x) => x.goal && x.answer !== "retry");
  console.log(
    "Independent examples",
    accepted.length,
    "/ 144, sentences",
    accepted.filter((x) => x.answer === "sentence").length,
    "negative or foil accepted",
    bad.length,
    "/ 72",
  );
  expect(report).toHaveLength(216);
  expect(accepted.length).toBeGreaterThanOrEqual(130);
  expect(bad).toEqual([]);
});
