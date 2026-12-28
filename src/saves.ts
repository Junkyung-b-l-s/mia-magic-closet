import { loadState, saveState, type State } from "./wardrobe";

export function durableWrite(db: IDBDatabase, store: string) {
  try {
    return db.transaction(store, "readwrite", { durability: "strict" });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return db.transaction(store, "readwrite");
  }
}

export function storage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(storage()?.getItem("showcase." + key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T) {
  try {
    storage()?.setItem("showcase." + key, JSON.stringify(value));
  } catch {
    /* session only */
  }
}

export function wardrobe() {
  return loadState(storage());
}
export function storeWardrobe(state: State) {
  return saveState(storage(), state);
}
