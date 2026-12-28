// Inventory and stars live in one save so an interruption during checkout
// cannot charge a star without putting the new item in the bag.
export const charms = [
  {
    id: "freeze",
    name: "Time crystal",
    title: "시간 수정",
    help: "이번 말이 끝날 때까지 시간을 멈춰요.",
    price: 3,
    color: "#3873c0",
  },
  {
    id: "magnet",
    name: "Star magnet",
    title: "별 자석",
    help: "앞으로 세 문제는 말해서 성공할 때마다 별이 하나 더!",
    price: 2,
    color: "#ac3762",
  },
  {
    id: "shuffle",
    name: "Story cards",
    title: "이야기 카드",
    help: "배우는 단어는 그대로, 다른 예문을 뽑아요.",
    price: 1,
    color: "#7251b3",
  },
  {
    id: "breeze",
    name: "Wind fan",
    title: "바람 부채",
    help: "위험을 밀어내고 최대 20초를 되찾아요.",
    price: 2,
    color: "#008677",
  },
  {
    id: "shield",
    name: "Bubble shield",
    title: "비눗방울 방패",
    help: "시간이 다 되면 한 번만 18초를 더 줘요.",
    price: 4,
    color: "#854cb1",
  },
  {
    id: "glass",
    name: "Star lens",
    title: "별 돋보기",
    help: "이번엔 필요한 그림만 남기고 단어를 들려줘요.",
    price: 1,
    color: "#b6531c",
  },
  {
    id: "feather",
    name: "Easy feather",
    title: "요술 깃털",
    help: "이 장의 남은 문제를 한 단어로 바꿔요.",
    price: 3,
    color: "#b93472",
  },
  {
    id: "prism",
    name: "Rainbow prism",
    title: "무지개 프리즘",
    help: "이 장에서 말로 성공할 때마다 무지개 꽃불이 터져요.",
    price: 2,
    color: "#287db7",
  },
  {
    id: "bell",
    name: "Friend bell",
    title: "친구 종",
    help: "친구가 대신 말하고 한 칸 같이 가요. 별은 쉬어요.",
    price: 2,
    color: "#91621a",
  },
  {
    id: "carpet",
    name: "Flying carpet",
    title: "하늘 양탄자",
    help: "이번 장에서 공주가 양탄자를 타고 날아요.",
    price: 2,
    color: "#78409e",
  },
  {
    id: "berry",
    name: "Heart berry",
    title: "하트 열매",
    help: "구조를 마치면 이 장에서 번 용의 하트가 두 배!",
    price: 3,
    color: "#bf345b",
  },
  {
    id: "shell",
    name: "Echo shell",
    title: "메아리 조개",
    help: "이번 장에서 Echo를 누르면 내 목소리가 귀엽게 변해요.",
    price: 2,
    color: "#227798",
  },
] as const;
export type Charm = (typeof charms)[number]["id"];
export type Bag = Partial<Record<Charm, number>>;
export const limit = 9;
export function restoreBag(raw: unknown): Bag | undefined {
  if (!raw || typeof raw !== "object") return;
  const bag: Bag = {};
  for (const { id } of charms) {
    const n = (raw as Bag)[id];
    if (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= limit) bag[id] = n;
  }
  if (Object.keys(bag).length) return bag;
}
