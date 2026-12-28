import guide from "./coach.json" with { type: "json" };
const { graded } = guide;
import type { Item } from "./wardrobe";

export const colors = ["pink", "red", "green", "blue", "purple", "gold", "silver", "mint"];
const guides = new Map<string, Map<string, string>>();

/** Expand the reviewed fictional language patterns against the local catalog.
 * # = complete noun, @ = dress or crown, % = shade. No user text is sent. */
export function patterns(item: Item) {
  const existing = guides.get(item.id);
  if (existing) return existing;
  const group = new Set<string>();
  const shade = item.name.split(" ")[0];
  if (item.slot === "wings" || item.id === "magic-hearts" || item.id === "magic-sparkles")
    group.add("many");
  else if (item.slot !== "magic") group.add("single");
  if (item.slot === "pet") group.add("pet");
  if (item.slot === "place") group.add("place");
  if ((item.slot === "dress" || item.slot === "crown") && colors.includes(shade)) group.add("color");
  const output = new Map<string, string>();
  for (const [scope, template, code] of graded) {
    if (!group.has(scope)) continue;
    const phrase = template.replace("#", item.name).replace("@", item.slot).replace("%", shade);
    output.set(phrase.replace("a ocean", "an ocean"), code);
  }
  guides.set(item.id, output);
  return output;
}

const comments: Record<string, string> = {
  missingArticle: "한 개를 가리킬 때는 이름 앞에 a나 the를 붙여요.",
  oneArticle: "a와 the 중 하나만 써요.",
  missingSubject: "처음에 I를 넣어 누가 원하는지 말해요.",
  useI: "내가 원하는 건 I want로 시작해요.",
  baseVerb: "I나 can 뒤에는 동사를 기본형으로 써요.",
  wordOrder: "누가, 무엇을 하는지, 어떤 것을 고르는지 순서대로 말해요.",
  noArticle: "여러 개를 가리키는 말 앞에서는 a를 빼요.",
  addIs: "색을 설명할 땐 이름과 색 사이에 is를 넣어요.",
  verbAgreement: "한 가지의 색을 말할 때는 is가 어울려요.",
  addTo: "가고 싶은 곳은 want to go to the 다음에 말해요.",
  extraVerb: "am을 빼고 I want로 이어 말해요.",
  useA: "첫소리가 자음이라 an 대신 a를 써요.",
  extraIt: "이름을 이미 말했으니 it은 빼도 돼요.",
};
export function tip(item: Item, heard: string) {
  const code = patterns(item).get(heard.replace(/^please /, "").replace(/ please$/, ""));
  if (!code || code === "complete") return;
  if (code === "missingArticle" && item.slot === "place") return "장소 앞에 the를 넣어 봐요.";
  if (code === "addTo" && heard.startsWith("let's")) return "go와 the 사이에 to를 넣어요.";
  if (code === "noArticle" && item.slot === "wings") return "wings는 복수라 앞에 a를 붙이지 않아요.";
  return comments[code];
}
