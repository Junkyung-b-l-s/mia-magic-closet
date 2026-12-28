import { restoreBag, type Bag } from "./charms";
// Game rules for the dress-up wardrobe. Pure functions only, so the same
// rules run in the UI and tests. Earlier client-tool saves remain readable.

export const SLOTS = ["dress", "crown", "necklace", "wand", "wings", "pet", "place", "magic"] as const;
export type Slot = (typeof SLOTS)[number];

export type Item = {
  id: string;
  slot: Slot;
  /** The English words a child can say to ask for this item. */
  name: string;
  cost: number;
  color: string;
  theme?: string;
};

const item = (id: string, slot: Slot, name: string, cost: number, color: string): Item => ({
  id,
  slot,
  name,
  cost,
  color,
});

export const costumes: Item[] = [
  ["maple", "Maple", 10, "#c96b47"],
  ["coral", "Coral", 12, "#e88978"],
  ["honey", "Honey", 14, "#dca437"],
  ["peacock", "Peacock", 16, "#287e83"],
  ["comet", "Comet", 20, "#584793"],
  ["poppy", "Poppy", 18, "#d6454b"],
  ["orchid", "Orchid", 16, "#bd539c"],
  ["willow", "Willow", 18, "#70ad94"],
].map(([id, theme, price, tint]) => ({
  ...item(
    "dress-" + id,
    "dress",
    String(theme).toLowerCase() + " dress",
    Number(price),
    String(tint),
  ),
  theme: String(theme),
}));

export const ITEMS: Item[] = [
  item("dress-pink", "dress", "pink dress", 0, "#ff8fc7"),
  item("dress-blue", "dress", "blue dress", 2, "#6fb7ff"),
  item("dress-mint", "dress", "green dress", 2, "#8fe0b8"),
  item("dress-cherry", "dress", "flower dress", 3, "#ffc4dc"),
  item("dress-purple", "dress", "purple dress", 3, "#b48cff"),
  item("dress-red", "dress", "red dress", 3, "#e0364f"),
  item("dress-gold", "dress", "gold dress", 4, "#f5c542"),
  item("dress-ocean", "dress", "ocean dress", 4, "#2bb7c9"),
  item("dress-snow", "dress", "snow dress", 4, "#dff3ff"),
  item("dress-hanbok", "dress", "hanbok", 5, "#e86a92"),
  item("dress-wedding", "dress", "wedding dress", 5, "#ffffff"),
  item("dress-rainbow", "dress", "rainbow dress", 6, "#ff8fc7"),

  ...costumes,
  item("crown-silver", "crown", "silver crown", 1, "#dfe6ee"),
  item("crown-flower", "crown", "flower crown", 2, "#ffb3cf"),
  item("crown-gold", "crown", "gold crown", 3, "#f5c542"),
  item("crown-star", "crown", "star crown", 3, "#fff3a6"),
  item("crown-rainbow", "crown", "rainbow crown", 4, "#c9b8ff"),

  item("necklace-pearl", "necklace", "pearl necklace", 1, "#f4efe6"),
  item("necklace-heart", "necklace", "heart necklace", 2, "#e0364f"),
  item("necklace-star", "necklace", "star necklace", 2, "#fff3a6"),
  item("necklace-rainbow", "necklace", "rainbow necklace", 3, "#c9b8ff"),

  item("wand-star", "wand", "star wand", 2, "#ffd95a"),
  item("wand-heart", "wand", "heart wand", 2, "#ff8fc7"),
  item("wand-butterfly", "wand", "butterfly wand", 3, "#b48cff"),
  item("wand-rainbow", "wand", "rainbow wand", 4, "#c9b8ff"),

  item("wings-fairy", "wings", "fairy wings", 3, "#eaf7ff"),
  item("wings-butterfly", "wings", "butterfly wings", 3, "#f0a6e8"),
  item("wings-angel", "wings", "angel wings", 4, "#ffffff"),
  item("wings-rainbow", "wings", "rainbow wings", 5, "#c9b8ff"),

  item("pet-kitten", "pet", "kitten", 3, "#ffffff"),
  item("pet-puppy", "pet", "puppy", 3, "#e9b872"),
  item("pet-bunny", "pet", "bunny", 3, "#f6f1ee"),
  item("pet-unicorn", "pet", "unicorn", 6, "#f3e9ff"),

  item("place-castle", "place", "castle", 0, "#bfe3ff"),
  item("place-garden", "place", "garden", 1, "#b9ecc0"),
  item("place-beach", "place", "beach", 2, "#ffe6a8"),
  item("place-ballroom", "place", "ballroom", 3, "#ffe2a8"),
  item("place-snow", "place", "snow palace", 3, "#dff3ff"),
  item("place-rainbow", "place", "rainbow sky", 4, "#c9b8ff"),

  item("magic-sparkles", "magic", "sparkles", 1, "#fff3a6"),
  item("magic-hearts", "magic", "hearts", 2, "#ff9fb8"),
  item("magic-rainbow", "magic", "rainbow light", 3, "#c9b8ff"),
];

/** The princess always has a dress and a place. Everything else can come off. */
const ALWAYS_ON: Slot[] = ["dress", "place"];

export type SpokenWord = { at: number; word: string };

export type State = {
  stars: number;
  bag?: Bag;
  magnet?: number;
  owned: string[];
  /** Receipts are in the same record as the wallet, never in separate writes. */
  designs?: string[];
  wearing: Partial<Record<Slot, string>>;
  /** Legacy history. Current turns have one record in showcase.lesson. */
  spoken: SpokenWord[];
  lastStarAt: number;
};

export type Result = { state: State; ok: boolean; message: string };

/** One star per answer. A short gap stops a burst of stars for one sentence. */
export const STAR_GAP_MS = 2000;
const MAX_SPOKEN = 200;

export function initialState(): State {
  const free = ITEMS.filter((i) => i.cost === 0);
  const wearing: State["wearing"] = {};
  for (const item of free) wearing[item.slot] = item.id;
  return { stars: 0, owned: free.map((i) => i.id), wearing, spoken: [], lastStarAt: 0 };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Finds the item a spoken phrase refers to. Matches the full name first
 * ("blue dress"), then an unambiguous single word ("crown", "blue").
 */
export function findItem(query: string, items: Item[] = ITEMS): Item | undefined {
  const byId = items.find((i) => i.id === query.trim());
  if (byId) return byId;
  const q = normalize(query);
  if (!q) return undefined;
  const exact = items.find((i) => i.name === q);
  if (exact) return exact;
  // "the rainbow dress please" names one item even though "rainbow" alone names many.
  const contained = items.filter((i) => ` ${q} `.includes(` ${i.name} `));
  if (contained.length > 0) {
    const longest = Math.max(...contained.map((i) => i.name.length));
    const best = contained.filter((i) => i.name.length === longest);
    if (best.length === 1) return best[0];
  }
  const words = q.split(" ");
  const byWord = items.filter((i) => i.name.split(" ").some((w) => words.includes(w)));
  return byWord.length === 1 ? byWord[0] : undefined;
}

export function giveStar(state: State, word: string, now: number): Result {
  if (now - state.lastStarAt < STAR_GAP_MS) {
    return { state, ok: false, message: `Too soon. Stars: ${state.stars}.` };
  }
  const next = credit(state, word, now);
  return { state: next, ok: true, message: `Star given. Stars: ${next.stars}.` };
}

/** A puzzle already has a turn lock, so rapid answers to different puzzles are safe. */
export function credit(state: State, word: string, now: number, amount = 1): State {
  const clean = word.trim().slice(0, 80);
  const spoken = clean ? [...state.spoken, { at: now, word: clean }].slice(-MAX_SPOKEN) : state.spoken;
  return { ...state, stars: state.stars + amount, spoken, lastStarAt: now };
}

export function wearItem(state: State, query: string): Result {
  const item = findItem(query);
  if (!item) return { state, ok: false, message: `No item called "${query}".` };
  if (!state.owned.includes(item.id)) {
    return { state, ok: false, message: `The ${item.name} is locked. It costs ${item.cost} stars.` };
  }
  const next = { ...state, wearing: { ...state.wearing, [item.slot]: item.id } };
  return { state: next, ok: true, message: `Now wearing the ${item.name}.` };
}

export function takeOff(state: State, slot: Slot): State {
  if (ALWAYS_ON.includes(slot)) return state;
  const wearing = { ...state.wearing };
  delete wearing[slot];
  return { ...state, wearing };
}

export function unlockItem(state: State, query: string): Result {
  const item = findItem(query);
  if (!item) return { state, ok: false, message: `No item called "${query}".` };
  if (state.owned.includes(item.id)) return wearItem(state, item.id);
  if (state.stars < item.cost) {
    const need = item.cost - state.stars;
    return {
      state,
      ok: false,
      message: `Not enough stars for the ${item.name}. Need ${need} more.`,
    };
  }
  const bought: State = {
    ...state,
    stars: state.stars - item.cost,
    owned: [...state.owned, item.id],
    wearing: { ...state.wearing, [item.slot]: item.id },
  };
  return {
    state: bought,
    ok: true,
    message: `Unlocked the ${item.name}. Now wearing it. Stars left: ${bought.stars}.`,
  };
}

/** A short text the agent reads to know what the child has and can get. */
export function describeWardrobe(state: State): string {
  const names = (list: Item[]) => list.map((i) => i.name).join(", ") || "nothing";
  const owned = ITEMS.filter((i) => state.owned.includes(i.id));
  const wearing = ITEMS.filter((i) => state.wearing[i.slot] === i.id);
  const locked = ITEMS.filter((i) => !state.owned.includes(i.id));
  const canGet = locked.filter((i) => i.cost <= state.stars);
  const lockedText =
    locked.map((i) => `${i.name} (${i.cost} ${i.cost === 1 ? "star" : "stars"})`).join(", ") || "nothing";
  return [
    `Stars: ${state.stars}.`,
    `Wearing: ${names(wearing)}.`,
    `Has: ${names(owned)}.`,
    `Can unlock now: ${names(canGet)}.`,
    `Locked: ${lockedText}.`,
  ].join(" ");
}

/** Keeps only saved outfits that still exist, sit in their own slot, and are owned. */
function keepWearable(saved: unknown, owned: Set<string>): State["wearing"] {
  const out: State["wearing"] = {};
  if (!saved || typeof saved !== "object") return out;
  for (const [slot, id] of Object.entries(saved as Record<string, unknown>)) {
    const item = ITEMS.find((i) => i.id === id);
    if (item && item.slot === slot && owned.has(item.id)) out[item.slot] = item.id;
  }
  return out;
}

export const studioPrices = { wand: 10, necklace: 10, crown: 12, wings: 14, place: 16, dress: 18 } as const;
export type DesignTicket = { id: string; price?: number; temporary?: boolean };
export const collected = (state: State, ticket: DesignTicket) =>
  ticket.price === undefined || !!state.designs?.includes(ticket.id);
const validDesign = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
export function buyDesign(state: State, ticket: DesignTicket): State {
  const { id, price } = ticket;
  if (
    collected(state, ticket) ||
    ticket.temporary ||
    !validDesign(id) ||
    !Number.isSafeInteger(price) ||
    !price ||
    price < 1 ||
    price > state.stars
  )
    return state;
  return { ...state, stars: state.stars - price, designs: [...(state.designs ?? []), id] };
}

const KEY = "mia-showcase.wardrobe.v1";

export function loadState(storage: Pick<Storage, "getItem"> | undefined): State {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return initialState();
    const saved = JSON.parse(raw) as Partial<State>;
    const base = initialState();
    const known = new Set(ITEMS.map((i) => i.id));
    const owned = Array.isArray(saved.owned) ? saved.owned.filter((id) => known.has(id)) : [];
    const bag = restoreBag(saved.bag);
    const designs = Array.isArray(saved.designs) ? [...new Set(saved.designs.filter(validDesign))] : [];
    return {
      ...(designs.length ? { designs } : {}),
      ...(bag ? { bag } : {}),
      ...(typeof saved.magnet === "number" &&
      Number.isInteger(saved.magnet) &&
      saved.magnet > 0 &&
      saved.magnet <= 3
        ? { magnet: saved.magnet }
        : {}),
      stars:
        Number.isFinite(saved.stars) && (saved.stars as number) >= 0 ? Math.floor(saved.stars as number) : 0,
      owned: Array.from(new Set([...base.owned, ...owned])),
      wearing: { ...base.wearing, ...keepWearable(saved.wearing, new Set([...base.owned, ...owned])) },
      spoken: Array.isArray(saved.spoken) ? saved.spoken.slice(-MAX_SPOKEN) : [],
      lastStarAt: 0,
    };
  } catch {
    return initialState();
  }
}

export function saveState(storage: Pick<Storage, "setItem"> | undefined, state: State): boolean {
  try {
    if (!storage) return false;
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
