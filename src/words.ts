import { ITEMS, type Item } from "./wardrobe";
import { closetLines as clips } from "./dialogue";
import type { Turn } from "./stories";
import { colors as colorWords, patterns } from "./coach";

export const formsOfSpeech = ["word", "phrase", "building", "sentence"] as const;
export type Form = (typeof formsOfSpeech)[number];
export type Match = { item: Item; word: string; form: Form; keywordOnly?: boolean };
const aliases: Record<string, string[]> = {
  "pet-bunny": ["rabbit"],
  "pet-puppy": ["dog"],
  "pet-kitten": ["cat", "kitty"],
  "dress-mint": ["mint"],
  "dress-cherry": ["flowers"],
  "dress-rainbow": ["rainbows"],
  "magic-sparkles": ["sparkle"],
  "magic-hearts": ["heart"],
};
export function shortName(item: Item) {
  return item.theme?.toLowerCase() ?? item.name.split(" ")[0];
}

export function lineFor(kind: Turn["kind"], item: Item) {
  switch (kind) {
    case "choose":
      return "want-" + shortName(item).replace(/ /g, "-");
    case "listen":
      return (item.slot === "place" ? "go-" : "see-") + shortName(item);
    case "wish":
      return "like-" + item.id;
    case "recall":
      return "my-" + shortName(item);
  }
}

export const cleanText = (text: string) =>
  text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^a-z' ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// The small English lexicon has both syllables of “hanbok” separately.
// Keep the spelling in the UI and the saved phrase consistent across variants.
const hanbok = ["han bok", "hand bok", "han bock", "hahn bok"];
export function forms(item: Item) {
  const head = shortName(item);
  return [
    ...new Set([
      item.name,
      head,
      ...(aliases[item.id] ?? []),
      ...(["flower", "star", "heart", "pearl", "rainbow"].includes(head) ? [head + "s"] : []),
    ]),
  ];
}

function nounPhrases(item: Item) {
  const head = shortName(item);
  const countable = item.slot !== "wings" && item.slot !== "magic";
  const choices = [item.name];
  if (item.slot === "pet") choices.push(...(aliases[item.id] ?? []), "white " + item.name);
  if (item.name !== head) choices.push(head + " one");
  const noun = choices.flatMap((choice) => [
    "the " + choice,
    "my " + choice,
    countable || choice.endsWith(" one") ? (/^[aeio]/.test(choice) ? "an " : "a ") + choice : choice,
  ]);
  if (colorWords.includes(head)) noun.push(head);
  if (item.slot === "magic") noun.push(item.name);
  return noun;
}

const starters = [
  "i want",
  "i like",
  "i love",
  "i see",
  "i can see",
  "i have",
  "i choose",
  "i pick",
  "i picked",
  "i chose",
  "i want to wear",
  "i would like",
  "i'd like",
  "i had",
  "i wore",
  "it was",
  "it is",
  "it's",
  "this is",
  "that is",
  "here is",
  "can i have",
  "can i wear",
  "give me",
  "i am wearing",
  "i'm wearing",
  "i found",
];
const travel = ["let's go to", "let us go to", "i want to go to", "take me to", "go to", "we are at"];
const contains = (text: string, word: string) => (" " + text + " ").includes(" " + word + " ");

// Some taught descriptions include a place as well as an animal. Bind only
// complete reviewed examples to the intended item, never a loose second noun.
const extended = new Map<string, string[]>();
export function extensions(item: Item) {
  const existing = extended.get(item.id);
  if (existing) return existing;
  const choices = (["choose", "listen", "wish", "recall"] as const)
    .flatMap((kind) => ["long-", "story-"].map((prefix) => clips[prefix + lineFor(kind, item)]))
    .filter(Boolean)
    .map(cleanText)
    .filter((text) => contains(text, item.name));
  extended.set(item.id, choices);
  return choices;
}

function isSentence(item: Item, clean: string) {
  const head = shortName(item);
  const noun = nounPhrases(item);
  if (["heart", "flower", "pearl", "rainbow", "star"].includes(head) && clean === "i like " + head + "s")
    return true;
  const options = item.slot === "place" ? [...starters, ...travel] : starters;
  if (options.some((start) => clean.startsWith(start + " ") && noun.includes(clean.slice(start.length + 1))))
    return true;
  if (colorWords.includes(head)) {
    return ["my", "the", "this", "that"].some((article) =>
      ["is", "was"].some((verb) => clean === [article, item.slot, verb, head].join(" ")),
    );
  }
  return false;
}

const words = new Set([
  ...ITEMS.flatMap((item) => extensions(item).flatMap((phrase) => phrase.split(" "))),
  ...ITEMS.flatMap((item) => [...patterns(item).keys()].flatMap((phrase) => phrase.split(" "))),
  ...ITEMS.flatMap((item) => forms(item).flatMap((part) => part.split(" "))),
  ...[...starters, ...travel].flatMap((phrase) => phrase.split(" ")),
  ..."is am was the a an one my of white please yes some dress wings wand crown necklace how do does this that there he she it are at on can".split(
    " ",
  ),
]);

/** The decoder hears a mix of complete answers, common fragments and alternatives.
 * [unk] lets it decline to force unrelated audio into the nearest taught phrase. */
export function grammar(ids: string[]) {
  const items = ITEMS.filter((i) => ids.includes(i.id));
  // Let contradictory replies decode as spoken, so they do not collapse onto one answer.
  const ambiguous =
    items.length === 2
      ? items.flatMap((item, i) => {
          const a = shortName(item),
            b = shortName(items[1 - i]);
          return [
            a + " and " + b,
            a + " or " + b,
            "i want " + a + " and " + b,
            "i want both " + a + " and " + b,
            "not " + a,
            "i don't want the " + item.name,
          ];
        })
      : [];
  const korean = ids.includes("dress-hanbok")
    ? hanbok.flatMap((term) => [term, "i want the " + term, "i want a " + term])
    : [];
  return JSON.stringify([
    ...new Set([
      ...ambiguous,
      ...korean,
      ...items.flatMap((item) => [
        ...forms(item),
        ...nounPhrases(item),
        ...patterns(item).keys(),
        ...extensions(item),
        "i picked the " + item.name,
        "i chose the " + shortName(item) + " one",
        "i want the " + item.name,
        "i like the " + item.name,
        "i have a " + item.name,
        "i want " + item.name,
        "i want " + shortName(item),
        "i like " + shortName(item),
        ...(["heart", "flower", "pearl", "rainbow", "star"].includes(shortName(item))
          ? ["i like " + shortName(item) + "s"]
          : []),
        "it's " + shortName(item),
        "it is " + shortName(item),
        "my " + item.name,
        "my " + item.slot + " is " + shortName(item),
        "i have " + item.name,
        "i see a " + item.name,
        "let's go to the " + item.name,
        shortName(item) + " please",
        "i want a " + item.name,
        "can i have the " + item.name,
        "i can see a " + item.name,
        "i want the " + shortName(item) + " one",
        "it is " + shortName(item),
      ]),
      ...ITEMS.flatMap(forms),
      ...starters,
      ...travel,
      "a",
      "an",
      "my",
      "the",
      "please",
      "i",
      "one",
      "is",
      "was",
      "it",
      "yes",
      "no",
      "never",
      "and",
      "or",
      "i don't know",
      "i don't want",
      "i do not want",
      "don't",
      "not",
      "a blueberry",
      "both",
      "neither",
      "either",
      "not this",
      "hello",
      "bye",
      "stop",
      "help",
      "[unk]",
    ]),
  ]);
}

/** Interpret a single affirmative choice. Only bounded game words can enter the local log. */
export function interpret(ids: string[], input: string): Match | undefined {
  if (input.includes("[unk]") || input.includes("…")) return;
  let text = cleanText(input);
  if (ids.includes("dress-hanbok")) {
    for (const term of hanbok) if (contains(text, term)) text = text.replace(term, "hanbok");
  }
  if (
    !text ||
    /\b(no|not|don't|dont|isn't|isnt|won't|can't|cannot|didn't|never|stop|bye|help|or|and|both|neither|either|without)\b/.test(
      text,
    )
  )
    return;
  const bare = text.replace(/^please /, "").replace(/ please$/, "");
  // "I pick" and "I picked" are both complete. Preserve the actual verb for review.
  const models = ITEMS.filter(
    (item) =>
      ids.includes(item.id) &&
      extensions(item).some(
        (example) =>
          example === bare ||
          (example.startsWith("i chose ") &&
            /^i (pick|picked|choose) /.test(bare) &&
            bare.replace(/^i (pick|picked|choose) /, "i chose ") === example),
      ),
  );
  if (models.length === 1) return { item: models[0], word: text, form: "sentence" };
  const hits = ITEMS.filter((item) => ids.includes(item.id)).flatMap((item) => {
    const form = forms(item).find((word) => contains(text, word));
    return form ? [{ item, form }] : [];
  });
  const exact = hits.filter((hit) => contains(text, hit.item.name));
  const choices = exact.length
    ? exact
    : hits.filter((h) => !hits.some((k) => k !== h && contains(k.form, h.form) && k.form !== h.form));
  if (choices.length !== 1) return;
  const { item, form } = choices[0];
  const objects = ["dress", "crown", "necklace", "wand", "wings", "palace", "sky", "light"];
  if (objects.some((noun) => contains(text, noun) && !contains(item.name, noun))) return;
  // "A blue fairy" does not request a blue dress, even if that is the only blue card.
  if (
    ITEMS.some(
      (other) =>
        other.id !== item.id &&
        shortName(other) !== shortName(item) &&
        contains(text, shortName(other)) &&
        !forms(item).includes(shortName(other)) &&
        !contains(item.name, shortName(other)),
    )
  )
    return;
  const tokens = text.split(" ");
  if (tokens.length > 12 || tokens.some((token) => !words.has(token))) {
    return { item, word: form, form: form.includes(" ") ? "phrase" : "word", keywordOnly: true };
  }
  const grade = patterns(item).get(bare);
  if (grade) return { item, word: text, form: grade === "complete" ? "sentence" : "building" };
  if (isSentence(item, bare)) return { item, word: text, form: "sentence" };
  if (bare === "my " + item.name) return { item, word: text, form: "phrase" };
  if (tokens.length === 1) return { item, word: text, form: "word" };
  const attempting =
    /\b(i|i'd|i'm|it's|my|see|want|like|have|wear|go|let's|is|was|give|take|chose|picked)\b/.test(bare);
  return { item, word: text, form: attempting ? "building" : "phrase" };
}
