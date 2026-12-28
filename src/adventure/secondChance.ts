import type { Evidence, Reply } from "./speech";
import { allCards, toolsFor, type Card } from "./world";
import spellings from "./phonics.json" with { type: "json" };

const names = new Set(allCards.map((c) => c.word));
const contrary =
  /(?:^| )(?:no|not|never|cannot|[a-z]+n't|dont|cant|didnt|isnt|wont|doesnt|and|or|wait)(?: |$)/;
const safe = new Set(
  "i it it's my a an the that here is this me to have see need want like found look at there's can we some please more".split(
    " ",
  ),
);
const substitutions: Record<string, string[]> = {
  r: ["w", "l"],
  l: ["w", "r"],
  f: ["p"],
  v: ["b"],
  th: ["t", "f", "s"],
  thv: ["d", "z"],
  sh: ["s"],
  s: ["th", "sh"],
  z: ["s"],
  ch: ["sh", "t"],
  j: ["ch"],
  t: ["d"],
  d: ["t"],
  k: ["g"],
  g: ["k"],
  ng: ["n"],
  b: ["p"],
  p: ["b"],
};
const alternatives = new Map<string, Set<string>>();
function childForms(word: string) {
  if (alternatives.has(word)) return alternatives.get(word)!;
  const out = new Set<string>();
  const tiles = (spellings as Record<string, string[][]>)[word] ?? [];
  let position = 0;
  for (const [letters, phone] of tiles) {
    const replace = (other: string) =>
      out.add(word.slice(0, position) + other + word.slice(position + letters.length));
    for (const sound of substitutions[phone] ?? []) replace(sound + (letters.endsWith("e") ? "e" : ""));
    if (position === 1 && (phone === "r" || phone === "l") && /^[bcdfgpkst]/.test(word)) replace("");
    if (position + letters.length === word.length && word.length >= 4 && /^(s|z|t|d|k|g|r)$/.test(phone))
      replace("");
    position += letters.length;
  }
  alternatives.set(word, out);
  return out;
}
export function distinct(text: string) {
  return !contrary.test(text) && !/\b([a-z']+)\s+\1\b/.test(text);
}
export function blocked(card: Card, text: string, rivals: readonly string[]) {
  if (!distinct(text)) return true;
  const foils = [...(toolsFor[card.action] ?? []), ...rivals];
  return text.split(" ").some((w) => w !== card.word && foils.includes(w));
}

// A game rescue may celebrate an intelligible attempt. Only decide() can
// return evidence for mastery. Store a validated target, never free mic text.
export function assisted(answer: Reply): Reply {
  return { ...answer, keyOnly: true, approx: true };
}
// "I need ... I need a bridge" contains a complete request. Only a
// repeated start may be folded, never another choice or a repeated noun.
export function restarted(
  card: Card,
  text: string,
  match: (line: string) => Reply | undefined,
): Reply | undefined {
  if (!/^[a-z']+(?: [a-z']+){3,15}$/.test(text) || contrary.test(text)) return;
  let line = text.replace(
    /^(i need|i want|i like|i have|i see|i can|can i|can we|we can|we need|i|can|we|let's) \1 /,
    "$1 ",
  );
  if (line === text) {
    line = text.replace(
      /^((?:i|we|can|let's) (?:[a-z']+ )?)(need|want|like|see|can|a|an|the|we|i) \2 /,
      "$1$2 ",
    );
  }
  if (line === text || !distinct(line)) return;
  const words = line.split(" ");
  if (words.length < 3 || words.filter((w) => w === card.word).length !== 1) return;
  const completed = match(line);
  if (completed?.form === "sentence") return assisted(completed);
}
export function almost(
  card: Card,
  input: Evidence,
  rivals: readonly string[],
  match: (line: string) => Reply | undefined,
): Reply | undefined {
  const { tokens, text, confidence } = input;
  if (
    !tokens.length ||
    tokens.length > 16 ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1 ||
    tokens.some((t) => !/^[a-z']+$/.test(t.word) || !Number.isFinite(t.conf) || t.conf < 0 || t.conf > 1) ||
    tokens.map((t) => t.word).join(" ") !== text
  )
    return;
  const words = tokens.map((t) => t.word),
    focus = card.word;
  const mean = tokens.reduce((s, t) => s + t.conf, 0) / tokens.length;
  const hit = words.indexOf(focus);
  if (mean >= 0.5 && hit >= 0 && tokens[hit].conf >= 0.45) {
    const request = restarted(card, text, match);
    if (request) return request;
  }
  if (!distinct(text)) return;
  const exact = match(text);
  if (exact && hit >= 0) {
    // The relative confidence of the weakest article isn't a pronunciation score.
    if (
      tokens.length === 1
        ? tokens[0].conf >= 0.28 && confidence >= 0.28
        : mean >= 0.39 &&
          tokens[hit].conf >= 0.2 &&
          tokens.filter((t) => t.conf < 0.2 && !safe.has(t.word)).length === 0
    )
      return assisted(exact);
    return;
  }
  if (hit !== -1 && (hit !== words.lastIndexOf(focus) || tokens[hit].conf < 0.45)) return;
  // This deletion is only meaningful within the specific command. Preserve
  // standalone contrast words such as "fridge", "crowd" and "night".
  if (focus === "wind" && /^(please )?stop the win( please)?$/.test(text) && mean >= 0.55) {
    const request = match(text.replace(/\bwin\b/, "wind"));
    if (request) return assisted(request);
  }
  if (blocked(card, text, rivals)) return;
  if (hit < 0) {
    const near = words.filter((w) => !names.has(w) && !safe.has(w) && childForms(focus).has(w));
    if (near.length !== 1 || mean < 0.44 || tokens[words.indexOf(near[0])].conf < 0.28) return;
    const target = match(words.map((w) => (w === near[0] ? focus : w)).join(" "));
    if (target) return assisted(target);
    return;
  }
  if (mean < 0.39) return;
  if (text === "i near " + focus && match("i need " + focus))
    return assisted({ form: "word", depth: 0, heard: focus });
  // A real keyword in an unfinished request can stand on its own. Reject
  // extra content words, competing pictures, disjunctions and repeated words.
  const rest = words.filter((w) => w !== focus);
  if (
    rest.length > 0 &&
    rest.length <= 5 &&
    rest.every((w) => safe.has(w)) &&
    (hit === words.length - 1 || (hit === words.length - 2 && words[words.length - 1] === "please"))
  )
    return assisted({ form: "word", depth: 0, heard: focus });
}
