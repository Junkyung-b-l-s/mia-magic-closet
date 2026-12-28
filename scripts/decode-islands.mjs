// Exercise production speech matching and Vosk locally with bundled recordings.
// Records decoder word boundaries for the read-along highlight, one row per clip.
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
// Audit only. A speed change lets the recognizer listen at a second
// pitch without changing the shipped audio. Map offsets back in sync-dialogue.
const ratio = Number(process.env.VOICE_RATIO || "1");
if (!Number.isFinite(ratio) || ratio < 0.65 || ratio > 1.25) throw Error("Bad ratio");
const folder = resolve(process.argv[2]);
const source = resolve(process.env.VOICE_SOURCE || "public/mia");
fs.mkdirSync(folder, { recursive: true });
const port = Number(process.env.VOICE_PORT || 5297);
const server = await createServer({
  configFile: false,
  appType: "custom",
  server: { hmr: false, watch: null, host: "127.0.0.1", port, strictPort: true },
});
server.middlewares.use((req, res, next) => {
  if (req.url === "/") {
    res.setHeader("content-type", "text/html");
    return res.end('<!doctype html><meta charset="utf-8">');
  }
  next();
});
let browser;
const digest = (s) => createHash("sha256").update(s).digest("hex");
try {
  await server.listen();
  const w = await server.ssrLoadModule("/src/adventure/world.ts");
  const s = await server.ssrLoadModule("/src/adventure/speech.ts");
  const filter = process.env.VOICE_KEYS
    ? new Set(fs.readFileSync(process.env.VOICE_KEYS, "utf8").trim().split(/\s+/))
    : undefined;
  const grouped = [
    ["bridge", "boat"],
    ["flower", "tree"],
    ["apple", "carrot", "water"],
    ["bread", "berries", "water"],
    ["rain", "pour"],
    ["sun", "arch"],
  ];
  const sessions = new Map();
  const jobs = [];
  // Decode once per clip and grammar. Re-score cached tokens with the current
  // acceptance rules, which can change independently of the recording.
  function score({ key, path, hash, card, step, phrase }, raw) {
    const session = sessions.get(card.action);
    const tokens = raw.result ?? [];
    const confidence = Math.min(1, ...tokens.map((t) => t.conf));
    const response = session.assess({ text: raw.text, tokens, confidence });
    const model = s.matchLine(card, phrase);
    const row = {
      ...raw,
      key,
      hash,
      step,
      phrase,
      ratio,
      confidence,
      recognized: response?.card === card,
      match: response?.card === card && response?.answer.form === model?.form,
      exact: raw.text === model?.heard,
      canRetry: session.canRetry(raw.text),
    };
    if (Object.keys(row).some((k) => row[k] !== raw[k])) fs.writeFileSync(path, JSON.stringify(row));
    return row;
  }
  for (const ch of w.world)
    for (const c of ch.cards) {
      const opts = ch.rescue
        ? ch.cards.filter((x) => x.scene === c.scene)
        : (grouped
            .filter((g) => g.includes(c.action))
            .map((g) => ch.cards.filter((c) => g.includes(c.action)))
            .find((xs) => xs.length > 1) ?? [c]);
      const session = s.listenFor(opts, 2);
      sessions.set(c.action, session);
      for (const card of w.variantsOf(c))
        for (let step = card.variant ? 1 : 0; step < 5; step++) {
          const key = w.keyOf(card, step);
          if (filter && !filter.has(key)) continue;
          const file = resolve(source, key + ".mp3");
          const path = folder + "/" + key + ".json";
          if (!fs.existsSync(file)) continue;
          const hash =
            digest(fs.readFileSync(file)) + digest(session.grammar) + (ratio === 1 ? "" : ":" + ratio);
          const job = { key, card: c, path, hash, step, phrase: card.lines[step], gram: session.grammar };
          if (fs.existsSync(path)) {
            const prior = JSON.parse(fs.readFileSync(path, "utf-8"));
            if (prior.hash === hash && prior.key === key && prior.phrase === job.phrase) {
              score(job, prior);
              continue;
            }
          }
          jobs.push(job);
        }
    }
  console.log("Read", jobs.length, "bundled examples.");
  if (jobs.length) {
    browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
    const page = await browser.newPage();
    // Use the very bytes we audited even when more assets are being added
    // during a long run and the dev server's public directory cache is stale.
    await page.route("**/mia/*.mp3", async (route) => {
      const name = new URL(route.request().url()).pathname.split("/").pop();
      if (!/^trail-[a-z0-9-]+\.mp3$/.test(name)) throw Error("Unexpected recording");
      await route.fulfill({ path: resolve(source, name), contentType: "audio/mpeg" });
    });
    let n = 0,
      pass = 0,
      exact = 0;
    for (let i = 0; i < jobs.length; i += 30) {
      if (i % 360 === 0) {
        await page.goto("http://127.0.0.1:" + port + "/");
        await page.evaluate(async () => {
          const { prepare } = await import("/src/localVoice.ts");
          window.m = await prepare();
          window.a = new AudioContext({ sampleRate: 16000 });
        });
      }
      const group = jobs.slice(i, i + 30);
      const results = await page.evaluate(
        async (rows) => {
          const ctx = window.a,
            output = [];
          for (const row of rows) {
            const data = await fetch("/mia/" + row.key + ".mp3");
            const audio = await ctx.decodeAudioData(await data.arrayBuffer()).catch((e) => {
              throw Error(row.key + " " + data.status + " " + e.message);
            });
            const decoder = new window.m.KaldiRecognizer(ctx.sampleRate, row.gram);
            decoder.setWords(true);
            const result = await new Promise((resolve, reject) => {
              decoder.on("result", (r) => resolve(r.result));
              decoder.on("error", reject);
              decoder.acceptWaveformFloat(new Float32Array(3520), ctx.sampleRate);
              const raw = audio.getChannelData(0),
                ratio = row.ratio;
              let samples = raw;
              if (ratio !== 1) {
                samples = new Float32Array(Math.floor(raw.length / ratio));
                let peak = 0.001;
                for (const n of raw) peak = Math.max(peak, Math.abs(n));
                const gain = Math.min(6, 0.86 / peak);
                for (let j = 0; j < samples.length; j++) {
                  const pos = j * ratio,
                    a = Math.floor(pos);
                  samples[j] = (raw[a] + (pos - a) * ((raw[a + 1] ?? 0) - raw[a])) * gain;
                }
              }
              decoder.acceptWaveformFloat(samples, ctx.sampleRate);
              decoder.retrieveFinalResult();
            });
            decoder.remove();
            output.push({ ...result, duration: audio.duration });
          }
          return output;
        },
        group.map(({ key, gram }) => ({ key, gram, ratio })),
      );
      for (const [k, r] of results.entries()) {
        const row = score(group[k], r);
        pass += Number(row.match);
        exact += Number(row.exact);
        n++;
      }
      if (n % 120 === 0 || n === jobs.length)
        console.log(n, "/", jobs.length, "correct form", pass, "exact", exact);
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
