import expansion from "./islands.json" with { type: "json" };
import rescues from "./rescues.json" with { type: "json" };
import chapters from "./chapters.json" with { type: "json" };
import { cleanText } from "../words";
import type { Step } from "../levels";

export type Original = "river" | "trail" | "sky" | "picnic" | "moon" | "bloom";
export type RescueKind = "cave" | "harbor" | "glacier" | "balloon" | "hedges" | "express";
export type NewKind =
  | RescueKind
  | "clinic"
  | "shelter"
  | "market"
  | "kitchen"
  | "studio"
  | "party"
  | "camp"
  | "ocean"
  | "treasure"
  | "winter"
  | "station"
  | "festival";
export type Kind = Original | NewKind;
export const regions = ["Friendship Island", "Storybook Town", "Discovery Coast", "Rescue Valley"];
export const perRegion = 6;
export const wordArt: Record<string, string> = { ...expansion.icons, ...rescues.icons };
export const rescueStart = chapters.length + expansion.books.length;
const later = [...expansion.books, ...rescues.books];
export type Pet = "puppy" | "unicorn" | "bunny" | "kitten";
export type Card = {
  action: string;
  meaning: string;
  lines: string[];
  word: string;
  chapter: Kind;
  scene?: number;
  link?: boolean;
  variant?: number;
};

export type Chapter = {
  id: Kind;
  title: string;
  ko: string;
  guide: Pet;
  start: string;
  end: string;
  timed: boolean;
  rescue?: boolean;
  cards: Card[];
  scenes?: string[];
  badge?: string;
};
// Variants are immutable, shared by reference across the lesson, speech
// and restore paths. Layer zero remains the original word recording.
const turns = new WeakMap<Card, Card[]>();
const extra: Record<string, string[][]> = expansion.alternatives;
export const world: Chapter[] = [...chapters, ...later].map(({ id, guide, cards, ...rest }) => ({
  ...rest,
  ...(rescues.books.some((b) => b.id === id) ? { rescue: true } : {}),
  id: id as Kind,
  guide: guide as Pet,
  cards: cards.map((raw) => {
    const options = "alternatives" in raw ? raw.alternatives : extra[raw.action];
    const base: Card = {
      action: raw.action,
      meaning: raw.meaning,
      lines: raw.lines,
      word: cleanText(raw.lines[0]),
      chapter: id as Kind,
      ...("scene" in raw ? { scene: raw.scene } : {}),
      ...("link" in raw && raw.link ? { link: true } : {}),
    };
    const versions = [
      base,
      ...options.map((alt, i) => ({ ...base, lines: [base.lines[0], ...alt], variant: i + 1 })),
    ];
    versions.forEach((c) => turns.set(c, versions));
    return base;
  }),
}));
export const variantsOf = (card: Card) => turns.get(card) ?? [card];
export const versionOf = (card: Card, variant = 0) => variantsOf(card)[variant] ?? card;
export const allCards = world.flatMap((ch) => ch.cards);
export const dictionary = Array.from(new Set(allCards.map((c) => c.word)));
export const keyOf = (card: Card, step: Step) =>
  "trail-" +
  card.chapter +
  "-" +
  card.action +
  "-" +
  step +
  (step && card.variant ? "-v" + (card.variant + 1) : "");
export const lineIndex: Record<string, string> = Object.fromEntries(
  world.flatMap((ch) => [
    ["trail-" + ch.id + "-start", ch.start],
    ["trail-" + ch.id + "-end", ch.end],
    ...ch.cards.flatMap(variantsOf).flatMap((c) => c.lines.map((text, i) => [keyOf(c, i as Step), text])),
  ]),
);
export const actionCard = (ch: Chapter, action: string) => ch.cards.find((c) => c.action === action);
export const petName = (id: Pet) => id[0].toUpperCase() + id.slice(1);
export const stagesInChapter = 4;
// Pin centres on each painted world map, as percentages of its canvas.
export const pathPins: [number, number][][] = [
  [
    [14, 64],
    [31, 37],
    [58, 26],
    [83, 43],
    [74, 72],
    [40, 73],
  ],
  [
    [17, 59],
    [24, 26],
    [51, 24],
    [82, 30],
    [84, 62],
    [50, 74],
  ],
  [
    [16, 64],
    [23, 30],
    [53, 21],
    [84, 28],
    [81, 68],
    [45, 76],
  ],
  [
    [16, 61],
    [24, 28],
    [55, 23],
    [84, 31],
    [79, 65],
    [46, 76],
  ],
];
export const endings: Record<Kind, string> = {
  ...(Object.fromEntries(later.map((c) => [c.id, c.finish])) as Record<NewKind, string>),
  river: "Puppy is safe!",
  trail: "A magic feather!",
  sky: "Unicorn can fly!",
  picnic: "Lunch for everyone!",
  moon: "Kitten is safe!",
  bloom: "Our garden is in bloom!",
};
export const tasks: Record<Kind, string> = {
  ...(Object.fromEntries(later.map((c) => [c.id, c.task])) as Record<NewKind, string>),
  river: "Help Puppy",
  trail: "Walk with Puppy",
  sky: "Free Unicorn",
  picnic: "Share a picnic",
  moon: "Find Kitten",
  bloom: "Grow a garden",
};
export const directions: Record<Kind, string> = {
  ...(Object.fromEntries(later.map((c) => [c.id, c.scenes[0]])) as Record<NewKind, string>),
  river: "Build a way across",
  trail: "Follow the clues",
  sky: "Light the sky path",
  picnic: "Who is hungry?",
  moon: "Search the mist",
  bloom: "Help the seed grow",
};

// Positions in a route are actions, not random words. A boat requires a sail.
// The next walk remembers how the friends actually crossed the river.
export function routeFor(ch: Chapter, visit: number, boat = false, detour = false): number[] {
  const alternate = visit % 2 === 1;
  const other = (visit % 4 === 1 || visit % 4 === 2) !== detour;
  if (ch.scenes) {
    return ch.scenes.map((_, i) => {
      const ids = ch.cards.flatMap((c, j) => (c.scene === i ? [j] : []));
      return ids[visit % ids.length];
    });
  }
  switch (ch.id as Original) {
    case "river":
      return boat ? [4, 1, 5, 3] : [0, 1, 2, 3];
    case "trail":
      return [boat ? 4 : 0, other ? 5 : 1, 2, 3];
    case "sky":
      return [0, ...(alternate ? [4, 5] : [1, 2]), 3];
    case "picnic": {
      const a = other ? 4 : 1,
        b = alternate ? 5 : 3;
      return [
        0,
        ...[
          [a, 2, b],
          [b, a, 2],
          [2, b, a],
          [a, b, 2],
          [b, 2, a],
          [2, a, b],
        ][visit % 6],
      ];
    }
    case "moon":
      return [alternate ? 4 : 0, ...(other ? [2, 5] : [1, 2]), 3];
    case "bloom":
      return [0, other ? 4 : 1, alternate ? 5 : 2, 3];
  }
}

export const toolsFor: Record<string, string[]> = {
  bridge: ["flower", "boat"],
  wood: ["water", "feather"],
  rope: ["apple", "star"],
  puppy: ["kitten", "bunny"],
  boat: ["bridge", "cloud"],
  sail: ["light", "flower"],
  cross: ["rock", "cloud"],
  ride: ["rock", "cloud"],
  flower: ["tree", "feather"],
  tree: ["flower", "seed"],
  tracks: ["rain", "wood"],
  feather: ["rope", "flower"],
  lift: ["flower", "tracks"],
  wind: ["rain", "water"],
  cloud: ["wind", "moon"],
  fly: ["bridge", "boat"],
  star: ["sun", "moon"],
  rainbow: ["wind", "sun"],
  basket: ["light", "rope"],
  apple: ["carrot", "water"],
  bread: ["carrot", "berries"],
  carrot: ["apple", "water"],
  water: ["bread", "carrot"],
  berries: ["bread", "water"],
  light: ["wood", "seed"],
  behind: ["rock", "flower"],
  rock: ["flower", "tree"],
  under: ["rock", "tree"],
  kitten: ["puppy", "bunny"],
  moon: ["star", "sun"],
  seed: ["water", "sun"],
  pour: ["rain", "star"],
  sun: ["rainbow", "moon"],
  grow: ["tree", "rain"],
  rain: ["water", "moon"],
  arch: ["sun", "feather"],
};
for (const ch of world) {
  if (!ch.scenes) continue;
  for (const card of ch.cards) {
    const group = ch.cards.filter((c) => c.scene === card.scene);
    const pos = group.indexOf(card);
    toolsFor[card.action] = group
      .slice(pos + 1)
      .concat(group.slice(0, pos))
      .map((c) => c.word);
  }
}
export function tiles(card: Card, visit: number, round: number) {
  const bank = toolsFor[card.action];
  const b = bank[visit % bank.length],
    c = bank[(visit + 1) % bank.length];
  const options = [card.word, b, c];
  // Six different placements for each repeated encounter. No predictable left answer.
  const i = (visit * 5 + round * 2 + allCards.indexOf(versionOf(card)) * 7 + 1) % 6;
  return [
    [0, 1, 2],
    [1, 0, 2],
    [2, 1, 0],
    [0, 2, 1],
    [1, 2, 0],
    [2, 0, 1],
  ][i].map((j) => options[j]);
}
export const diner = (word: string): Pet | undefined => {
  if (word === "apple" || word === "bread") return "unicorn";
  if (word === "water") return "puppy";
  if (word === "berries" || word === "carrot") return "bunny";
};
