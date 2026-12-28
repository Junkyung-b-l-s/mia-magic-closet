import type { WordScore } from "pronunciada";

const cues: Record<string, string> = {
  b: "두 입술을 붙였다가 열어요.",
  p: "두 입술을 떼며 바람을 살짝 내보내요.",
  l: "혀끝을 윗니 바로 뒤에 살짝 대요.",
  ɹ: "혀끝이 입천장에 닿지 않게 살짝 뒤로 당겨요.",
  f: "윗니를 아랫입술에 살짝 대고 바람을 내보내요.",
  v: "윗니를 아랫입술에 대고 목을 울려요.",
  k: "혀 뒤를 올렸다 살짝 떼요.",
  ŋ: "혀 뒤를 올리고 코로 소리를 내요.",
  n: "혀끝을 윗니 뒤에 대고 코로 소리를 내요.",
  s: "이를 살짝 모으고 가늘게 바람을 내보내요.",
  z: "이를 살짝 모으고 목을 울려요.",
  w: "입술을 작게 모았다가 펴요.",
  m: "입술을 붙인 채 코로 소리를 내요.",
  t: "혀끝을 윗니 뒤에 붙였다 가볍게 떼요.",
  d: "혀끝을 윗니 뒤에서 떼면서 목을 울려요.",
  h: "입을 열고 숨을 부드럽게 내쉬어요.",
  u: "입술을 둥글게 모아 봐요.",
  ɪ: "입꼬리에 힘을 빼고 짧게 내요.",
};
export type SoundNote = { state: "close" | "compare" | "uncertain"; phone?: string };
export function cue(phone?: string) {
  return phone && Object.prototype.hasOwnProperty.call(cues, phone) ? cues[phone] : undefined;
}
export function readSound(raw: unknown): SoundNote | undefined {
  const a = raw as Partial<SoundNote> | undefined;
  if (a?.state === "close" || a?.state === "uncertain") return { state: a.state };
  if (a?.state === "compare")
    return { state: "compare", phone: typeof a.phone === "string" && cue(a.phone) ? a.phone : undefined };
}

// Acoustic evidence is a listening prompt, never a gate or a correctness grade.
export function soundNote(w?: WordScore): SoundNote {
  const uncertain: SoundNote = { state: "uncertain" };
  if (
    !w ||
    !Number.isFinite(w.prob) ||
    !(w.end - w.start >= 0.1 && w.end - w.start < 2.7) ||
    w.phones.length < 2
  )
    return uncertain;
  const sorted = w.phones.slice().sort((a, b) => a.prob - b.prob);
  if (sorted.some((x) => !Number.isFinite(x.prob))) return uncertain;
  const [first, second] = sorted;
  if (!w.omitted && w.prob >= 0.8 && first.prob >= 0.57) return { state: "close" };
  if (
    first.prob < 0.44 &&
    second.prob - first.prob >= 0.17 &&
    sorted[sorted.length - 1].prob >= 0.62 &&
    cue(first.ipa)
  )
    return { state: "compare", phone: first.ipa };
  if (w.omitted || w.prob < 0.3 || sorted[sorted.length - 1].prob < 0.5) return uncertain;
  return { state: "compare" };
}
