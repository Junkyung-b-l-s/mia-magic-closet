import { costume, restoreTrip, stories, type Trip, type Turn } from "./stories";
import { initialState, ITEMS, type State } from "./wardrobe";
import { lineFor } from "./words";

export type Page = { id: string; picks: string[]; wearing: State["wearing"] };
const kinds: Turn["kind"][] = ["choose", "listen", "wish", "recall"];

export function reading(page: Page) {
  return page.picks.map((id, i) => {
    const item = ITEMS.find((item) => item.id === id)!;
    return { key: lineFor(kinds[i], item), item };
  });
}

/** Keep the latest ending for each story. A snapshot never unlocks inventory. */
export function remember(book: Page[], trip: Trip, base: State["wearing"]) {
  if (trip.picks.length !== 4) return book;
  const page: Page = { id: trip.id, picks: [...trip.picks], wearing: costume(base, trip) };
  return [page, ...book.filter((p) => p.id !== page.id)].slice(0, stories.length);
}

export function loadBook(value: unknown): Page[] {
  if (!Array.isArray(value)) return [];
  let book: Page[] = [];
  for (const raw of value.slice(0, stories.length).reverse()) {
    const trip = restoreTrip(raw);
    if (trip.picks.length !== 4) continue;
    const base = initialState().wearing;
    for (const { slot, id } of ITEMS) if (raw.wearing?.[slot] === id) base[slot] = id;
    book = remember(book, trip, base);
  }
  return book;
}
