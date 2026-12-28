import type { CSSProperties } from "react";
import { ITEMS, type Item } from "./wardrobe";

export function itemOf(id: string): Item {
  return ITEMS.find((item) => item.id === id)!;
}
export const label = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const tint = (item: Item) => ({ "--tint": item.color }) as CSSProperties;
