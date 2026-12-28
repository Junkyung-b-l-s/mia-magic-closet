import { colors } from "./coach";
import { cleanText, forms, interpret, shortName, type Match } from "./words";
import type { Heard, Token } from "./turn";
import type { Recording } from "./recording";

export type Comparison = { word: string; from: number; to: number };
export type HeardChoice = { match?: Match; confirm?: string };

export function hearChoice(ids: string[], heard: Heard & { tokens: Token[] }): HeardChoice {
  if (!heard.text) return {};
  const { tokens, text, confidence } = heard;
  const match = interpret(ids, text);
  if (!match) {
    // An unknown sound might be "not". Offer a touch choice, never assume it.
    if (text.includes("[unk]")) {
      const guess = interpret(ids, text.replace(/\[unk\]/g, " "));
      if (guess) return { confirm: guess.item.id };
    }
    return {};
  }
  if (!Number.isFinite(confidence)) return {};
  // Vosk can add a leading article to a single color. Only the color is
  // useful evidence here. Keep complete noun phrases and negation intact.
  if (confidence >= 0.48) {
    const color = shortName(match.item);
    if (colors.includes(color) && match.form === "phrase" &&
        match.word.replace(/^(?:a|an|the) /, "") === color && match.word !== color) {
      return { match: { item: match.item, word: color, form: "word", keywordOnly: true } };
    }
    return { match };
  }
  const names = forms(match.item);
  const anchor = tokens.find((t) => names.includes(t.word) && t.conf >= 0.72);
  const unclear = tokens.filter((t) => !Number.isFinite(t.conf) || t.conf < 0.48);
  const safe = unclear.every((t) => /^(the|a|an|my|i|is|it|it's|was|please)$/.test(t.word));
  if (anchor && unclear.length && safe && tokens.map((t) => t.word).join(" ") === cleanText(text)) {
    return { match: { item: match.item, form: "word", word: anchor.word, keywordOnly: true } };
  }
  return { confirm: match.item.id };
}

/** Word times include the decoder's silent lead-in, but the replay trims the wait. */
export function wordSpan(clip: Recording, tokens: Token[], match: Match): Comparison | undefined {
  return spokenSpan(clip, tokens, shortName(match.item));
}
export function spokenSpan(clip: Recording, tokens: Token[], word: string): Comparison | undefined {
  const hits = tokens.filter((t) => t.word === word || t.word === word + "s");
  if (hits.length !== 1 || hits[0].conf < 0.48) return;
  const { start, end, word: actual } = hits[0];
  const length = clip.samples.length / clip.rate;
  if (tokens.length === 1 && length <= 2.7) return { word: actual, from: 0, to: length };
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    !Number.isFinite(start + end) ||
    end - start < 0.06 ||
    end - start > 2.6
  )
    return;
  const zero = 0.22 + (clip.offset ?? 0);
  const from = Math.max(0, start - zero - 0.075);
  const to = Math.min(length, end - zero + 0.085);
  if (to - from < 0.12) return;
  return { word: actual, from, to };
}
