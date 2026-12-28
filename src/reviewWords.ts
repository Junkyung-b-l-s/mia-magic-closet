import { age, dueForReview, type Growth, type Trial, type Take } from "./growth";
import { levelClip, wordClip, type Step } from "./levels";
import { ITEMS, type Item } from "./wardrobe";
import { lines } from "./sound";
import { shortName, grammar, interpret } from "./words";
import { type Turn } from "./stories";
import { hearChoice } from "./hearing";
import { spokenDepth } from "./lesson";
import { allCards, keyOf, type Card } from "./adventure/world";
import { listenFor, type Evidence, type Reply } from "./adventure/speech";
import { frameOf } from "./adventure/journey";

type Location = "closet" | "island";
export type ReviewCard = {
  from: Location;
  prior: Trial;
  step: Step;
  word: string;
  wordKey: string;
  example: string;
  sentence: string;
  grammar: string;
  valid: (text: string) => "short" | "wait" | "end";
  assess: (input: Evidence) => Reply | undefined;
  canRetry?: (text: string) => boolean;
  card?: Card;
  item?: Item;
};
function scene(t: Trial, base: Step): ReviewCard | undefined {
  const word = t.word;
  const card =
    allCards.find((c) => c.word === word && frameOf(c) === t.frame) ?? allCards.find((c) => c.word === word);
  if (!card) return;
  const step = Math.min(2, base) as Step;
  const lesson = listenFor([card], step);
  return {
    from: "island",
    prior: t,
    card,
    word,
    step,
    wordKey: keyOf(card, 0),
    example: keyOf(card, step),
    sentence: keyOf(card, 2),
    grammar: lesson.grammar,
    valid: lesson.valid,
    canRetry: lesson.canRetry,
    assess: (input) => lesson.assess(input)?.answer,
  };
}
function wardrobe(t: Trial, base: Step): ReviewCard | undefined {
  const word = t.word;
  const item = ITEMS.find((i) => i.id === t.item && shortName(i) === word);
  if (!item || !["listen", "choose", "recall", "wish"].includes(t.frame)) return;
  const step = Math.min(2, base) as Step;
  const kind = t.frame as Turn["kind"];
  const example = levelClip(kind, item, step);
  const sentence = levelClip(kind, item, 2);
  if (!lines[example] || !lines[wordClip(item)] || !lines[sentence]) return;
  const ids = [item.id];
  return {
    from: "closet",
    prior: t,
    item,
    word,
    step,
    wordKey: wordClip(item),
    example,
    sentence,
    grammar: grammar(ids),
    valid(text) {
      const a = interpret(ids, text);
      return !a ? "wait" : a.form === "sentence" ? "end" : "short";
    },
    assess(input) {
      const m = hearChoice(ids, input).match;
      if (m && !m.keywordOnly)
        return {
          heard: m.word,
          form: m.form,
          depth: spokenDepth({ kind, ids: [item.id, item.id], question: "" }, m),
        };
    },
  };
}
export function wordDeck(
  island: Growth | undefined,
  closet: Growth | undefined,
  base: Step,
  other: Step,
  now: number,
) {
  const choices = [
    ...dueForReview(island, now).map((t) => scene(t, base)),
    ...dueForReview(closet, now).map((t) => wardrobe(t, other)),
  ]
    .filter((t): t is ReviewCard => !!t)
    .sort((a, b) => age(b.prior, now) - age(a.prior, now));
  return choices.filter((t, i) => choices.findIndex((c) => c.word === t.word) === i).slice(0, 3);
}
export function reviewTake(c: ReviewCard, r: Reply, help: boolean, at: number): Take {
  return {
    at,
    word: c.word,
    frame: c.prior.frame,
    ...(c.item ? { item: c.item.id } : {}),
    goal: c.step,
    depth: r.depth,
    words: r.heard.split(" ").length,
    sentence: r.form === "sentence",
    source: help ? "hint" : "picture",
    task: "review",
    probe: true,
    reviewOnly: true,
  };
}
