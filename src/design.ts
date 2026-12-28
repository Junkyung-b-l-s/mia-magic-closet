import menu from "./designs.json";
import { cleanText } from "./words";
export const slots = ["dress", "crown", "wand", "necklace", "wings", "place"] as const;
export type Kind = (typeof slots)[number];
export type Spec = { slot: Kind; color: string; motif: string; scene: string };
export const { colors, motifs, places } = menu;
export const hues = Object.keys(colors);
export const starter: Spec = { slot: "dress", color: "blue", motif: "stars", scene: "castle" };
export function isSpec(d: Spec) {
  return (
    !!d &&
    slots.includes(d.slot) &&
    hues.includes(d.color) &&
    motifs.includes(d.motif) &&
    places.includes(d.scene)
  );
}
export function designKey(d: Spec) {
  if (!isSpec(d)) throw Error("invalid");
  return "pattern/" + [d.slot, d.color, d.motif, d.slot === "place" ? d.scene : "castle"].join("/");
}
export function line(d: Spec) {
  const name = d.slot === "place" ? d.scene : d.slot;
  const article = d.slot === "wings" || name === "space" ? "" : /^[aeiou]/.test(d.color) ? "an " : "a ";
  if (name === "space") return "I want to see " + d.color + " " + d.motif + " in space.";
  const lead = d.slot === "place" ? "I want to see " : "I want ";
  return lead + article + d.color + " " + name + " with " + d.motif + ".";
}
const singular = [
  "star",
  "heart",
  "flower",
  "butterfly",
  "moon",
  "diamond",
  "snowflake",
  "ribbon",
  "unicorn",
  "rose",
  "pearl",
  "cloud",
  "shell",
  "cherry",
  "cat",
  "bunny",
  "rainbow",
  "dragon",
];
const synonym: Record<string, string> = {
  golden: "gold",
  violet: "purple",
  tiara: "crown",
  gown: "dress",
  dresses: "dress",
  necklaces: "necklace",
  wing: "wings",
  background: "place",
  sea: "ocean",
  woods: "forest",
  snow: "snowflakes",
  jewels: "diamonds",
  bows: "ribbons",
  bow: "ribbons",
  kitty: "cats",
  kittens: "cats",
  kittycat: "cats",
  rabbit: "bunnies",
  kitties: "cats",
};
function words(text: string) {
  return cleanText(text)
    .replace(/\bbutter (flies|fly)\b/g, "butterfly")
    .replace(/\brain bow\b/g, "rainbow")
    .replace(/\bsnow flakes?\b/g, "snowflakes")
    .replace(/\bneck lace\b/g, "necklace")
    .replace(/\bball room\b/g, "ballroom")
    .split(" ")
    .map((w) => synonym[w] ?? w);
}

export function describe(text: string, base: Spec = starter) {
  const spec = { ...base };
  let found = false;
  let hasColor = false;
  let namedSlot = false;
  let withMotif = false;
  for (const word of words(text)) {
    if (word === "with") {
      withMotif = true;
      continue;
    }
    if (slots.includes(word as Kind)) {
      spec.slot = word as Kind;
      namedSlot = found = true;
    } else if (places.includes(word)) {
      spec.slot = "place";
      spec.scene = word;
      namedSlot = found = true;
    } else if (hues.includes(word) && !(word === "rainbow" && (hasColor || withMotif))) {
      spec.color = word;
      hasColor = found = true;
    } else if (motifs.includes(word)) {
      spec.motif = word;
      found = true;
    } else if (singular.includes(word)) {
      spec.motif = motifs[singular.indexOf(word)];
      found = true;
    }
  }
  return { spec, found, namedSlot };
}
const nouns = [...slots, ...places, "gown", "background", "tiara"];
const patterns = [...motifs, ...singular, "snow", "jewels", "bows", "rabbit"];
const beginnings = [
  "i want",
  "i like",
  "i want a",
  "i want an",
  "i want the",
  "i would like a",
  "can i have a",
  "make a",
  "make me a",
  "i want to make a",
  "i want to see",
  "in space",
  "let's go to a",
  "take me to a",
  "can you make a",
  "make",
  "please",
  "with",
  "and",
  "the",
  "my",
  "a",
  "an",
  "magic",
  "sparkly",
  "pretty",
  "little",
  "big",
  "fairy",
  "please make a",
  "for me",
  "[unk]",
];
export const designGrammar = JSON.stringify([
  ...new Set([
    ...beginnings,
    ...Object.keys(synonym),
    ...nouns,
    ...patterns,
    ...hues,
    ...hues.flatMap((color) => nouns.map((n) => color + " " + n)),
    ...patterns.map((p) => "with " + p),
    ...singular.flatMap((m) => slots.map((slot) => m + " " + slot)),
  ]),
]);
export const completeDesign = (text: string) =>
  describe(text).namedSlot &&
  !text.includes("…") &&
  !text.includes("[unk]") &&
  !text.trim().endsWith(" with");
