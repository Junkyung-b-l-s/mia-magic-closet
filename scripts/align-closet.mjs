// Recompute the karaoke overlay from the bundled synthetic wardrobe audio only.
// Requires ffmpeg on PATH. Run from the project root after rendering new speech.
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createScorer } from "pronunciada";

const json = (path) => JSON.parse(fs.readFileSync(path, "utf8"));
const model = (key) => gunzipSync(fs.readFileSync("public/sounds/" + key + ".bin"));
const words = json("public/sounds/lexicon.json");
const script = { ...json("src/lines.json"), ...json("src/new-lines.json") };
const scorer = await createScorer({
  lang: "en", model: model("zipa"), bundle: model("english"),
  locateFile: (file) => resolve("node_modules/pronunciada", file),
});
const output = {};
const keys = new Set([...Object.keys(json("src/timings.json")), ...Object.keys(script).filter(k => k.startsWith("want-"))]);
for (const id of keys) {
  if (!/^[a-z0-9-]+$/.test(id) || !Object.hasOwn(script, id)) throw Error(id);
  const tokens = script[id].toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?/g);
  const data = execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-i", "public/mia/" + id + ".mp3", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]);
  const pcm = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
  let offset = 0;
  const result = scorer.score(pcm, {
    format: "pronunciada-target", lang: "en", version: 1, warnings: [], text: tokens.join(" "),
    words: tokens.map(token => {
      if (!words[token]) throw Error("Missing target " + token);
      const start = offset;
      offset += token.length + 1;
      return { ...words[token], char_span: [start, offset - 1] };
    }),
  });
  const starts = result.words.map(w => Math.round(w.start * 1000));
  if (starts.length !== tokens.length || starts.some((t,i) => !Number.isFinite(t) || t < 0 || t >= pcm.length / 16 || (i && t <= starts[i - 1]))) {
    throw Error("Review alignment for " + id + " " + JSON.stringify(starts));
  }
  if (result.words.some(w => w.omitted)) console.warn("Check skipped phone alignment", id);
  output[id] = starts;
}
fs.writeFileSync("src/timings.json", JSON.stringify(output) + "\n");
console.log(Object.keys(output).length, "aligned prompts");
