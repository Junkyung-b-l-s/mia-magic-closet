import { colors } from "./coach";
import { closetLines as lines } from "./dialogue";
import { read } from "./saves";
import type { Turn } from "./stories";
import type { Item } from "./wardrobe";
import { cleanText, lineFor, shortName, type Match } from "./words";

export const steps = [0, 1, 2, 3, 4] as const;
export type Step = (typeof steps)[number];
export type Mode = Step | "auto";
export type Adaptation = { step: Step; recent: string[]; settling?: true };
export const stages = [
  { value: "auto", title: "자동", example: "" },
  { value: 0, title: "한 단어", example: "Blue!" },
  { value: 1, title: "짧은 말", example: "I want blue." },
  { value: 2, title: "문장", example: "I want the blue dress." },
  { value: 3, title: "긴 문장", example: "Can I wear the blue dress?" },
  { value: 4, title: "이야기", example: "Can I wear the blue dress to the party?" },
] as const;
export function isStep(n: unknown): n is Step {
  return typeof n === "number" && steps.some((v) => v === n);
}
export function loadMode(): Mode {
  const mode = read<unknown>("speakingStep", "auto");
  return isStep(mode) ? mode : "auto";
}

export function restoreAdaptation(input: unknown, valid: (name: string) => boolean): Adaptation | undefined {
  if (!input || typeof input !== "object") return;
  const data = input as Partial<Adaptation>;
  if (!isStep(data.step) || !Array.isArray(data.recent)) return;
  return {
    step: data.step,
    ...(data.settling === true && data.step < 4 ? { settling: true as const } : {}),
    recent: data.recent.slice(-4).filter((x) => typeof x === "string" && (!x || valid(x))),
  };
}

export function wordClip(item: Item, spoken?: string) {
  const name = shortName(item);
  if (spoken === name + "s" && ["heart", "star", "flower", "pearl", "rainbow"].includes(name)) {
    return spoken === "hearts" ? "magic-hearts" : "word-" + spoken;
  }
  if (name === "pink" || name === "blue") return name;
  if (item.slot === "pet" || item.slot === "magic") return item.id;
  return "word-" + name.replace(/ /g, "-");
}
export function levelClip(kind: Turn["kind"], item: Item, step: Step) {
  if (step === 0) return wordClip(item);
  if (step === 2) return lineFor(kind, item);
  if (step > 2) return (step === 3 ? "long-" : "story-") + lineFor(kind, item);
  const name = shortName(item);
  switch (kind) {
    case "choose":
      return colors.includes(name) ? "short-" + name : item.id;
    case "listen":
      return item.slot === "pet" || name === "castle" ? "short-" + name : item.id;
    case "wish":
      return "short-" + name;
    case "recall":
      return colors.includes(name) ? "color-" + name : "short-" + (item.slot === "wings" ? "" : "my") + name;
  }
}

export const nextStep = (step: Step): Step => steps[step + 1] ?? step;
export const lowerStep = (step: Step): Step => steps[step - 1] ?? step;
export function modelText(kind: Turn["kind"], item: Item, step: Step) {
  return lines[levelClip(kind, item, step)];
}
export function spokenModel(kind: Turn["kind"], answer: Match) {
  const word = answer.word.replace(/^please | please$/g, "");
  return steps.find((s) => cleanText(modelText(kind, answer.item, s) ?? "") === word);
}

// A two-word request can be useful. Repeating the same noun or padding the
// answer with "please" does not make it a longer sentence.
export function reaches(kind: Turn["kind"], answer: Match, step: Step) {
  if (answer.keywordOnly) return false;
  if (!step) return true;
  if (step === 1 && answer.form === "phrase") {
    return new Set(answer.word.split(" ")).size >= 2 && !/\b(please ){2}/.test(answer.word);
  }
  if (answer.form !== "sentence") return false;
  if (step === 1) return true;
  const model = modelText(kind, answer.item, step);
  if (!model) return false;
  const goal = cleanText(model).split(" ").length;
  return answer.word.replace(/^please | please$/g, "").split(" ").length >= goal;
}

// Only completed, reliable turns vote. Empty here means a shorter answer,
// never a skipped scene or a recognizer failure. Retain the v1.2 save format.
export function adapt(
  previous: Adaptation | undefined,
  word: string,
  reached: boolean,
  longer = false,
  canPromote = true,
): Adaptation {
  const { step, recent, settling } = previous ?? { step: 0, recent: [] };
  const window = [...recent, reached ? word : ""].slice(-4);
  const hits = window.filter(Boolean);
  // After a step down, give one set of comfortable answers before going
  // back up. A spontaneous longer answer can show readiness straight away.
  const stay = settling && !(reached && longer);
  if (step > 0 && window.length >= 2 && window.slice(-2).every((v) => !v))
    return { step: lowerStep(step), recent: [], settling: true };
  if ((canPromote || stay) && step < 4 && reached && hits.length >= 3 && new Set(hits).size >= 2)
    return { step: stay ? step : nextStep(step), recent: [] };
  return stay ? { step, recent: window, settling: true } : { step, recent: window };
}

export function progressText(progress?: Adaptation) {
  const recent = progress?.recent ?? [],
    hits = recent.filter(Boolean);
  if (recent.length && !recent[recent.length - 1] && progress?.step)
    return "다음에는 조금 짧은 예문으로 도와줘요.";
  if (progress?.settling) return "방금 길이를 줄였어요. 조금 더 길게 답하면 평소 속도로 다시 올려요.";
  if (progress?.step === 4)
    return "장소나 이유까지 붙이는 단계예요. 짧게 답하기 시작하면 길이도 다시 줄어요.";
  if (hits.length >= 2 && new Set(hits).size === 1) return "이번에는 다른 단어로 말해 봐요.";
  if ((progress?.step ?? 0) >= 2) return "새 문장을 스스로 늘려 말할 때 기본 단계를 올려요.";
  return "최근 네 번 중 목표에 맞게 말한 횟수 " + hits.length + "회";
}
