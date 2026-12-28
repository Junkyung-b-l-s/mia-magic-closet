import { ITEMS, type State } from "./wardrobe";

type Pair = [string, string];
export type Story = {
  id: string;
  title: string;
  guest: string;
  scene: string;
  reward: string;
  first: [string, ...Pair];
  find: [string, ...Pair];
  wish: [string, ...Pair];
  recall: string;
};

export const stories: Story[] = [
  {
    id: "party",
    title: "Bunny’s Party",
    guest: "pet-bunny",
    scene: "place-garden",
    reward: "magic-hearts",
    first: ["pink-blue", "dress-pink", "dress-blue"],
    find: ["find-bunny", "pet-bunny", "pet-kitten"],
    wish: ["star-heart", "wand-star", "wand-heart"],
    recall: "remember-color",
  },
  {
    id: "picnic",
    title: "Puppy’s Picnic",
    guest: "pet-puppy",
    scene: "place-beach",
    reward: "magic-sparkles",
    first: ["red-green", "dress-red", "dress-mint"],
    find: ["find-beach", "place-beach", "place-snow"],
    wish: ["flower-star", "crown-flower", "crown-star"],
    recall: "remember-color",
  },
  {
    id: "ball",
    title: "Kitten’s Ball",
    guest: "pet-kitten",
    scene: "place-ballroom",
    reward: "magic-sparkles",
    first: ["gold-silver", "crown-gold", "crown-silver"],
    find: ["find-kitten", "pet-kitten", "pet-puppy"],
    wish: ["pearl-heart", "necklace-pearl", "necklace-heart"],
    recall: "remember-crown",
  },
  {
    id: "flight",
    title: "Rainbow Flight",
    guest: "pet-unicorn",
    scene: "place-rainbow",
    reward: "magic-rainbow",
    first: ["fairy-butterfly", "wings-fairy", "wings-butterfly"],
    find: ["find-unicorn", "pet-unicorn", "pet-bunny"],
    wish: ["rainbow-star", "wand-rainbow", "wand-star"],
    recall: "remember-wings",
  },
  {
    id: "snow",
    title: "A Snowy Wish",
    guest: "pet-bunny",
    scene: "place-snow",
    reward: "wings-angel",
    first: ["snow-purple", "dress-snow", "dress-purple"],
    find: ["find-snow", "place-snow", "place-garden"],
    wish: ["hearts-sparkles", "magic-hearts", "magic-sparkles"],
    recall: "remember-dress",
  },
  {
    id: "key",
    title: "The Secret Door",
    guest: "pet-unicorn",
    scene: "place-castle",
    reward: "magic-rainbow",
    first: ["flower-rainbow", "dress-cherry", "dress-rainbow"],
    find: ["find-castle", "place-castle", "place-beach"],
    wish: ["star-heart", "necklace-star", "necklace-heart"],
    recall: "remember-dress",
  },
];
export const storyById = (id: string) => stories.find((s) => s.id === id) ?? stories[0];
export const nextStory = (story: Story) => stories[(stories.indexOf(story) + 1) % stories.length];

export type Trip = {
  edition?: number;
  id: string;
  picks: string[];
  hint: boolean;
  misses: number;
  flip: boolean;
};
export type Turn = {
  kind: "choose" | "listen" | "wish" | "recall";
  question: string;
  ids: Pair;
  target?: string;
};
export const begin = (id = stories[0].id, flip = false, edition = 0): Trip => ({
  ...(Number.isInteger(edition) && edition >= 1 && edition <= 3 ? { edition } : {}),
  id,
  picks: [],
  hint: false,
  misses: 0,
  flip,
});

export function getTurn(trip: Trip): Turn | undefined {
  const s = storyById(trip.id);
  const prompt = (key: string) => (trip.edition ? key + "-v" + (trip.edition + 1) : key);
  switch (trip.picks.length) {
    case 0:
      return { kind: "choose", question: prompt(s.first[0]), ids: [s.first[1], s.first[2]] };
    case 1:
      return {
        kind: "listen",
        question: prompt(s.find[0]),
        target: s.find[1],
        ids: trip.flip ? [s.find[1], s.find[2]] : [s.find[2], s.find[1]],
      };
    case 2:
      return { kind: "wish", question: prompt(s.wish[0]), ids: [s.wish[1], s.wish[2]] };
    case 3:
      return {
        kind: "recall",
        question: prompt(s.recall),
        ids: trip.flip ? [s.first[1], s.first[2]] : [s.first[2], s.first[1]],
        target: trip.picks[0],
      };
  }
}

export function answerTrip(trip: Trip, id: string): Trip {
  const turn = getTurn(trip);
  if (!turn || !turn.ids.includes(id)) return trip;
  if (turn.target && turn.target !== id) return { ...trip, hint: true, misses: trip.misses + 1 };
  return { ...trip, picks: [...trip.picks, id], hint: false, misses: 0 };
}

export function restoreTrip(input: unknown): Trip {
  if (!input || typeof input !== "object") return begin();
  const raw = input as Partial<Trip>;
  if (!stories.some((s) => s.id === raw.id) || !Array.isArray(raw.picks)) return begin();
  let trip = begin(raw.id, raw.flip === true, raw.edition);
  for (const pick of raw.picks.slice(0, 4)) {
    const next = answerTrip(trip, pick);
    if (next.picks.length === trip.picks.length) break;
    trip = next;
  }
  return {
    ...trip,
    hint: raw.hint === true,
    misses: Number.isInteger(raw.misses) ? Math.max(0, Math.min(raw.misses!, 2)) : 0,
  };
}

export function costume(baseline: State["wearing"], trip: Trip): State["wearing"] {
  const s = storyById(trip.id);
  const outfit = { ...baseline };
  const wear = (id: string) => {
    const item = ITEMS.find((i) => i.id === id);
    if (item) outfit[item.slot] = item.id;
  };
  for (const pick of trip.picks) wear(pick);
  if (trip.picks.length >= 2) {
    wear(s.scene);
    wear(s.guest);
  }
  if (trip.picks.length >= 4) wear(s.reward);
  return outfit;
}
export function narration(trip: Trip) {
  const turn = getTurn(trip);
  if (!turn) return [trip.id];
  if (turn.kind === "choose") return [trip.id + "-intro", turn.question];
  if (turn.kind === "recall") return ["hide", turn.question];
  return [turn.question];
}
