// Synthesize only the fixed examples that are already distributed with the game.
// The source is an MIA_RESULTS file from tests/stages.pw.ts, never learner data.
import { execFileSync as run } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const [report, destination] = process.argv.slice(2);
const lines = JSON.parse(readFileSync("src/lines.json", "utf8"));
for (const c of JSON.parse(readFileSync("src/adventure/chapters.json", "utf8"))) {
  for (const card of c.cards)
    card.lines.forEach((line, i) => (lines["trail-" + c.id + "-" + card.action + "-" + i] = line));
}
const keys = [...new Set(JSON.parse(readFileSync(report, "utf8")).map((r) => r.key))];
if (
  !destination ||
  !keys.length ||
  !keys.every((key) => /^[a-z0-9-]+$/.test(key) && Object.hasOwn(lines, key))
)
  throw Error("Invalid prompt list");
for (const voice of ["samantha", "daniel", "slow", "higher"]) {
  const output = join(destination, voice);
  mkdirSync(output, { recursive: true });
  for (const key of keys) {
    const source = "public/mia/" + key + ".mp3";
    const render = voice === "samantha" || voice === "daniel";
    const synth = join(output, key + ".aiff");
    if (render)
      run("/usr/bin/say", [
        "-v",
        voice === "samantha" ? "Samantha" : "Daniel",
        "-r",
        "145",
        "-o",
        synth,
        lines[key],
      ]);
    const effect =
      voice === "slow"
        ? "atempo=0.79"
        : voice === "higher"
          ? "aresample=44100,asetrate=49392,aresample=44100,atempo=0.93"
          : "anull";
    run("ffmpeg", [
      "-nostdin",
      "-loglevel",
      "error",
      "-y",
      "-i",
      render ? synth : source,
      "-af",
      effect + ",apad=pad_dur=0.05,asetnsamples=n=1152:p=1",
      "-ac",
      "1",
      "-ar",
      "44100",
      "-b:a",
      "96k",
      join(output, key + ".mp3"),
    ]);
    if (render) unlinkSync(synth);
  }
  console.log(voice, keys.length);
}
