import { almost, blocked, restarted } from "./secondChance";
import type { Step } from "../levels";
import type { Heard, Token } from "../turn";
import { cleanText } from "../words";
import { allCards, toolsFor, variantsOf, versionOf, type Card } from "./world";

export type Form = "word" | "phrase" | "building" | "sentence";
export type Reply = { heard: string; form: Form; depth: Step; keyOnly?: true; approx?: true };
export type Evidence = Heard & { tokens: Token[] };
const commands = new Set([
  "wood",
  "puppy",
  "cross",
  "lift",
  "wind",
  "fly",
  "star",
  "basket",
  "kitten",
  "moon",
  "seed",
  "sun",
  "grow",
]);
const changes: Record<string, string[]> = {
  bridge: [
    "let's build a bridge",
    "we need a bridge",
    "i want a bridge",
    "build a bridge",
    "i can build a bridge",
    "can i have a bridge",
  ],
  wood: [
    "bring some wood",
    "bring the wood",
    "we need wood",
    "i need wood",
    "i need more wood",
    "we need some wood",
  ],
  rope: ["we need a rope", "i need some rope", "i want a rope", "give me a rope", "tie the rope"],
  puppy: [
    "here puppy",
    "come on puppy",
    "puppy come here",
    "puppy come",
    "i can help puppy",
    "let's help puppy",
    "i want to help puppy",
  ],
  boat: ["we need a boat", "i want a boat", "let's build a boat", "i need the boat"],
  sail: ["we need the sail", "i need a sail", "put up the sail", "let's raise the sail"],
  cross: [
    "we can cross the bridge",
    "let us cross the bridge",
    "i can cross the bridge",
    "let's go over the bridge",
  ],
  ride: [
    "let's take the boat",
    "we can ride in the boat",
    "let's get in the boat",
    "let us ride in the boat",
  ],
  tracks: [
    "follow the tracks",
    "i see tracks",
    "i see the tracks",
    "look at the tracks",
    "i found tracks",
    "let us follow the tracks",
  ],
  lift: [
    "i can lift a feather",
    "lift a feather",
    "i have a feather",
    "use the feather",
    "let's lift the feather",
  ],
  wind: ["stop the wind", "make the wind stop", "the wind is strong", "wind go away"],
  cloud: ["we need a cloud", "i want a cloud", "i see a cloud", "come here cloud"],
  fly: ["i can fly", "we can fly", "fly away", "fly home", "let's fly home", "let us fly", "you can fly"],
  basket: ["open my basket", "i can open the basket", "i have a basket", "let us open the basket"],
  apple: [
    "here is an apple",
    "i have an apple",
    "i can share an apple",
    "take an apple",
    "you can have an apple",
  ],
  bread: ["have bread", "here is some bread", "take some bread", "you can have some bread"],
  water: [
    "here is some water",
    "drink some water",
    "have water",
    "i have water",
    "i have some water",
    "you can have some water",
  ],
  carrot: ["here is a carrot", "i have a carrot", "take a carrot", "you can have a carrot"],
  berries: ["here are some berries", "take some berries", "you can have some berries"],
  light: ["we need light", "i need a light", "i need some light", "turn on the light", "i need more light"],
  behind: ["look behind that tree", "she is behind the tree", "check behind the tree"],
  rock: ["look by that rock", "look behind the rock", "she is by the rock", "look at the rock"],
  under: ["look under that flower", "she is under the flower", "check under the flower"],
  kitten: [
    "i found a kitten",
    "i found the kitten",
    "i see a kitten",
    "come here kitten",
    "kitten come here",
    "i can help kitten",
  ],
  seed: ["plant a seed", "i can plant a seed", "let's plant the seed", "let us plant a seed"],
  pour: [
    "pour some water",
    "pour the water",
    "i need water",
    "we need water",
    "let's pour some water",
    "water the seed",
  ],
  rain: ["we need rain", "here comes the rain", "i see rain", "let it rain"],
  sun: ["here comes the sun", "i see the sun", "we need sun", "the sun is shining"],
  grow: [
    "i see a flower",
    "our flower is growing",
    "the flower is big",
    "the flower is beautiful",
    "look at the flower",
  ],
};
const visible = new Set(["flower", "feather", "tree", "rainbow", "star", "moon", "arch"]);
const simpleNames: Record<string, string[]> = { puppy: ["dog"], kitten: ["cat", "kitty"] };
const nouns = new Set([
  "bridge",
  "boat",
  "rope",
  "puppy",
  "sail",
  "flower",
  "tree",
  "feather",
  "cloud",
  "star",
  "rainbow",
  "basket",
  "apple",
  "carrot",
  "rock",
  "kitten",
  "seed",
  "light",
]);
const chunks: Record<string, string[]> = {
  bridge: ["strong bridge"],
  wood: ["more wood"],
  rope: ["long rope"],
  boat: ["little boat"],
  sail: ["big sail"],
  flower: ["pink flower"],
  lift: ["magic feather"],
  feather: ["magic feather"],
  tree: ["tall tree"],
  cloud: ["soft cloud"],
  wind: ["strong wind"],
  star: ["bright star"],
  rainbow: ["bright rainbow"],
  basket: ["picnic basket"],
  apple: ["red apple"],
  carrot: ["crunchy carrot"],
  water: ["cool water"],
  berries: ["sweet berries"],
  bread: ["fresh bread"],
  light: ["more light"],
  behind: ["behind the tall tree"],
  rock: ["big rock"],
  under: ["under the pink flower"],
  moon: ["bright moon"],
  seed: ["tiny seed"],
  sun: ["warm sun"],
  grow: ["little flower"],
};
function phrases(card: Card) {
  const { word, action } = card;
  const options = new Map<string, Reply>();
  const add = (heard: string, form: Form, depth: Step) => options.set(heard, { heard, form, depth });
  const article = /^[aeiou]/.test(word) ? "an " : "a ";
  const named = nouns.has(word) ? article + word : word;
  for (const n of simpleNames[word] ?? []) add(n, "word", 0);
  if (card.scene === undefined)
    for (const line of ["the " + word, ...(named !== word ? [named] : []), ...(chunks[action] ?? [])])
      add(line, "phrase", 1);
  if (["berries", "water", "wood", "rope", "bread", "light", "rain"].includes(word))
    add("some " + word, "phrase", 1);
  if (visible.has(action)) {
    for (const start of ["i see ", "i found ", "look at ", "there is "]) {
      for (const object of [named, "the " + word]) add(start + object, "sentence", 2);
    }
  }
  for (const s of changes[action] ?? []) add(s, "sentence", s.split(" ").length >= 4 ? 2 : 1);
  if (action === "puppy") {
    add("here puppy", "phrase", 1);
  }
  for (const model of variantsOf(card))
    model.lines.forEach((s, i) =>
      add(
        cleanText(s),
        i === 0 ? "word" : i === 1 && !commands.has(action) ? "phrase" : "sentence",
        i as Step,
      ),
    );
  // One neutral way to name an object is also an appropriate answer for a
  // learner who has not mastered the question yet. Never grant it for verbs.
  if (card.scene !== undefined) {
    const pattern = cleanText(card.lines[1]);
    if (pattern === "a " + word || pattern === "an " + word || pattern === "some " + word) {
      for (const x of [pattern, "the " + word]) {
        if (!options.has(x)) add(x, "phrase", 1);
        for (const starter of ["i see ", "i found ", "i have ", "i need "]) {
          if (!options.has(starter + x)) add(starter + x, "sentence", 2);
        }
      }
    }
  }
  // A missing article is a meaningful attempt. Keep the child's actual
  // wording to model one correction, never promote it to a sentence.
  for (const reply of [...options.values()]) {
    if (reply.form !== "sentence") continue;
    const missing = reply.heard.replace(/ (a|an|the) /, " ");
    if (missing !== reply.heard && missing.split(" ").includes(word) && !options.has(missing)) {
      add(missing, "building", 1);
    }
  }
  return options;
}
const forms = new Map(allCards.map((c) => [c, phrases(c)]));
const getForms = (card: Card) => forms.get(versionOf(card)) ?? phrases(card);

// A sentence is an attested way of carrying out this action. Length alone,
// polite filler and repeating the target must never unlock a perfect ending.
export function matchLine(card: Card, text: string): Reply | undefined {
  if (!text || text.includes("[") || text.includes("…")) return;
  const heard = cleanText(text);
  const options = getForms(card);
  const direct = options.get(heard);
  if (direct) return { ...direct };
  const plain = heard.replace(/^please | please$/g, "");
  if (plain !== heard && !plain.includes("please")) {
    const result = options.get(plain);
    if (result) return { ...result, heard };
  }
  // Accept either determiner only when both noun phrases occur in this
  // scene. Do this after decoding to avoid biasing the acoustic vocabulary.
  // Dropping the article, substituting "an" for "a", or changing the verb
  // still cannot turn a fragment into an independent sentence.
  if (card.scene === undefined) return;
  const tokens = plain.split(" ");
  const pos = tokens.indexOf(card.word) - 1;
  if (pos < 0 || !["the", "a", "an", "some"].includes(tokens[pos])) return;
  const attested = (article: string) =>
    variantsOf(card).some((v) =>
      v.lines.some((line) => (" " + cleanText(line) + " ").includes(" " + article + " " + card.word + " ")),
    );
  if (!attested(tokens[pos])) return;
  const alternatives = tokens[pos] === "the" ? ["a", "an", "some"] : ["the"];
  for (const other of alternatives) {
    tokens[pos] = other;
    const equivalent = options.get(tokens.join(" "));
    if (equivalent?.form === "sentence" && attested(other)) return { ...equivalent, heard };
  }
}
export function decide(card: Card, input: Evidence): Reply | undefined {
  const { text, tokens, confidence } = input;
  // A clipped article can sound like a different short function word in the
  // decoder. Give only the isolated noun if it is clearly present. Preserve
  // negation, unknowns and all other content words as reasons to retry.
  if (
    nouns.has(card.word) &&
    tokens.length >= 2 &&
    tokens.length <= 3 &&
    tokens.every((t) => Number.isFinite(t.conf) && t.conf >= 0 && t.conf <= 1) &&
    tokens.map((t) => t.word).join(" ") === text &&
    Number.isFinite(confidence) &&
    tokens[tokens.length - 1].word === card.word &&
    tokens[tokens.length - 1].conf >= 0.72 &&
    /^(have )?(i|at)$/.test(
      tokens
        .slice(0, -1)
        .map((t) => t.word)
        .join(" "),
    )
  ) {
    return { form: "word", depth: 0, heard: card.word, keyOnly: true };
  }
  const answer = matchLine(card, text);
  if (
    !answer ||
    !Number.isFinite(confidence) ||
    !tokens.length ||
    tokens.map((t) => t.word).join(" ") !== answer.heard ||
    tokens.some((t) => !Number.isFinite(t.conf) || t.conf < 0 || t.conf > 1)
  )
    return;
  if (confidence >= 0.48 && tokens.every((t) => t.conf >= 0.48)) return answer;
  // Preserve the word, not a sentence grade, when a small function word was uncertain.
  const shaky = tokens.filter((t) => t.conf < 0.48);
  if (
    shaky.length &&
    shaky.every((t) => /^(i|it|my|the|a|an|some|please|we|is|to)$/.test(t.word)) &&
    tokens.some((t) => t.word === card.word && t.conf >= 0.72)
  ) {
    return { form: "word", depth: 0, heard: card.word, keyOnly: true };
  }
}
// Let the recognizer emit a competing word or a negation even though
// those lines never count as a successful request.
const near: Record<string, string[]> = {
  bridge: ["fridge", "bird", "beach"],
  boat: ["coat", "goat"],
  rope: ["road", "rose"],
  tree: ["train", "three", "tea"],
  flower: ["tower", "shower"],
  tracks: ["trucks"],
  feather: ["weather"],
  wind: ["win"],
  cloud: ["crowd"],
  fly: ["try"],
  star: ["car"],
  rainbow: ["window"],
  basket: ["blanket"],
  apple: ["purple"],
  water: ["daughter"],
  bread: ["red"],
  carrot: ["parrot"],
  light: ["night", "right"],
  kitten: ["kitchen"],
  rock: ["clock"],
  seed: ["sea"],
  rain: ["train"],
  sun: ["song"],
};
function denied(s: string): string[] {
  const line = s.replace(/^please /, "");
  const opposites = [
    ["i need ", "i don't need "],
    ["we need ", "we don't need "],
    ["i see ", "i do not see "],
    ["i found ", "i didn't find "],
    ["we can ", "we cannot "],
    ["i can ", "i can't "],
    ["let's ", "let's not "],
    [" is ", " isn't "],
  ];
  const neg = opposites.find(([prefix]) => line.includes(prefix));
  if (neg) return [line.replace(neg[0], neg[1])];
  if (/^(bring|come|stop|look|lift|open|take|have|use|plant|follow|help|fly|grow) /.test(line))
    return ["don't " + line];
  return [];
}
export function grammarFor(card: Card) {
  const options = [...getForms(card).keys()];
  const distractors = toolsFor[card.action];
  return JSON.stringify([
    ...new Set([
      ...options,
      ...distractors,
      ...variantsOf(card).flatMap((c) => c.lines.flatMap((s) => denied(cleanText(s)))),
      ...(near[card.word] ?? []).flatMap((n) => [
        n,
        cleanText(versionOf(card).lines[2])
          .split(" ")
          .map((w) => (w === card.word ? n : w))
          .join(" "),
      ]),
      "i don't need a " + card.word,
      "we do not need a " + card.word,
      "can't",
      "cannot",
      "don't",
      "didn't",
      "isn't",
      "is not",
      ...distractors.flatMap((foil) => [
        card.word + " and " + foil,
        foil + " or " + card.word,
        "i want " + foil,
      ]),
      "please",
      "no",
      "no " + card.word,
      "not the " + card.word,
      "not " + card.word,
      "i don't want " + card.word,
      "i do not need a " + card.word,
      "don't",
      "stop",
      "wait",
      "i don't know",
      "[unk]",
    ]),
  ]);
}
export function settling(card: Card, step: Step, text: string): "end" | "short" | "wait" {
  const line = matchLine(card, text);
  if (!line) {
    const clean = cleanText(text);
    if (restarted(card, text, (answer) => matchLine(card, answer))) return "short";
    if (
      !text.includes("[") &&
      !text.includes("…") &&
      clean.split(" ").includes(card.word) &&
      !blocked(card, clean, near[card.word] ?? [])
    )
      return "short";
    return "wait";
  }
  if (line.form === "building") return "short";
  if (line.depth < step || (line.form !== "sentence" && step > 0)) return "short";
  // A complete model sentence can be the start of tomorrow's longer
  // challenge. Only wait for that extension when the challenge asks for it.
  if (line.form === "sentence" && cleanText(card.lines[step]) === cleanText(text)) return "end";
  if (
    step >= 2 &&
    variantsOf(card).some((c) => c.lines.some((s) => cleanText(s).startsWith(cleanText(text) + " ")))
  )
    return "short";
  return "end";
}

export function listenFor(cards: Card[], goal: Step) {
  const grammar = JSON.stringify([...new Set(cards.flatMap((c) => JSON.parse(grammarFor(c)) as string[]))]);
  return {
    grammar,
    valid: (text: string) => {
      const outcomes = cards.map((c) => settling(c, goal, text));
      return outcomes.includes("end")
        ? ("end" as const)
        : outcomes.includes("short")
          ? ("short" as const)
          : ("wait" as const);
    },
    canRetry: (text: string) => cards.every((card) => !blocked(card, text, near[card.word] ?? [])),
    assess: (input: Evidence) => {
      let results = cards.map((card) => ({ card, answer: decide(card, input) })).filter((x) => x.answer);
      if (!results.length)
        results = cards
          .map((card) => ({
            card,
            answer: almost(card, input, near[card.word] ?? [], (line) => matchLine(card, line)),
          }))
          .filter((x) => x.answer);
      if (results.length !== 1) return;
      const { card, answer } = results[0];
      return { card, answer: answer! };
    },
  };
}
