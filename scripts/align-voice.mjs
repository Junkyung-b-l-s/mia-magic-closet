// Optional second check for teaching audio. Use only packaged voice assets.
// node scripts/align-voice.mjs <sync report> <alignment folder>
import fs from "node:fs";
import { resolve, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createScorer } from "pronunciada";
const dir = resolve(process.argv[3]);
fs.mkdirSync(dir, { recursive: true });
const issues = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).issues;
const get = (k) => gunzipSync(fs.readFileSync("public/sounds/" + k + ".bin"));
const words = JSON.parse(fs.readFileSync("public/sounds/lexicon.json", "utf8"));
const script = JSON.parse(
  execFileSync("python3", ["-c", "from narrate import dialogue;import json;print(json.dumps(dialogue()))"], {
    cwd: "scripts",
    encoding: "utf8",
    maxBuffer: 4000000,
  }),
);
let scorer,
  count = 0;
for (const [id, issue] of Object.entries(issues)) {
  if (!["different reading", "invalid timing", "retake", "stale alignment"].includes(issue)) continue;
  const phrase = script[id];
  if (!phrase || !/^trail-[a-z0-9-]+$/.test(id)) throw Error(id);
  const path = "public/mia/" + id + ".mp3";
  const hash = createHash("sha256").update(fs.readFileSync(path)).digest("hex");
  const out = join(dir, id + ".json");
  if (fs.existsSync(out)) {
    const last = JSON.parse(fs.readFileSync(out, "utf8"));
    if (last.hash === hash && last.phrase === phrase) continue;
  }
  scorer ??= await createScorer({
    lang: "en",
    model: get("zipa"),
    bundle: get("english"),
    locateFile: (k) => resolve("node_modules/pronunciada", k),
  });
  const b = execFileSync(
    "ffmpeg",
    ["-loglevel", "error", "-nostdin", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
    { maxBuffer: 2000000 },
  );
  const pcm = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const line = phrase
    .toLowerCase()
    .replace(/’/g, "'")
    .match(/[a-z]+(?:'[a-z]+)?/g)
    .join(" ");
  let p = 0;
  const target = {
    format: "pronunciada-target",
    version: 1,
    lang: "en",
    text: line,
    warnings: [],
    words: line.split(" ").map((w) => {
      const start = p;
      p += w.length + 1;
      if (!words[w]) throw Error(w);
      return { ...words[w], char_span: [start, p - 1] };
    }),
  };
  const result = scorer.score(pcm, target);
  fs.writeFileSync(out, JSON.stringify({ ...result, phrase, hash }));
  count++;
}
console.log(count, "new alignments");
