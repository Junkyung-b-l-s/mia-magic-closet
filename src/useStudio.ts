import { useCallback, useEffect, useRef, useState } from "react";
import { durableWrite, read, save } from "./saves";
import { isSpec, starter, type Spec, type Kind } from "./design";
import { illustrate } from "./atelier";
import { studioPrices, collected, SLOTS, type State, type Slot } from "./wardrobe";

type Row = { price?: number; id: string; at: number; spec: Spec; image: Blob };
type Stored = Omit<Row, "image"> & { image: Blob | ArrayBuffer; type?: string };
export type Piece = Omit<Row, "image"> & { url: string; temporary?: boolean };
export type Custom = Partial<Record<Kind, Piece>>;
type Worn = Partial<Record<Slot, string>>;
type Job =
  | { kind: "making"; spec: Spec }
  | { kind: "problem"; text: string }
  | { kind: "ready"; id: string; temporary: boolean };

function vault(operation: "get" | "put" | "delete" | "clear", entry?: Stored | string) {
  return new Promise<Stored[]>((resolve, reject) => {
    const open = indexedDB.open("showcase-art", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("designs", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = operation === "get" ? db.transaction("designs", "readonly") : durableWrite(db, "designs");
        const all = tx.objectStore("designs");
        const read = operation === "get" ? all.getAll() : undefined;
        if (operation === "put") all.put(entry);
        if (operation === "delete") all.delete(entry as string);
        if (operation === "clear") all.clear();
        tx.oncomplete = () => {
          resolve(read?.result ?? []);
          db.close();
        };
        tx.onabort = () => {
          reject(tx.error);
          db.close();
        };
      } catch (e) {
        db.close();
        reject(e);
      }
    };
  });
}

export function useStudio(state: State) {
  const [pieces, update] = useState<Piece[]>([]);
  const [worn, putOn] = useState<Worn>(() => {
    const value = read<Worn>("looks", {});
    return typeof value === "object" && !Array.isArray(value) ? value : {};
  });
  const [spec, describe] = useState<Spec>(starter);
  const [job, setJob] = useState<Job>();
  const [enabled, allow] = useState(() => read("allowDesign", true) === true);
  const inFlight = useRef<AbortController>();
  const urls = useRef(new Map<string, string>());
  const revision = useRef(0);
  const piece = useCallback((row: Row) => {
    const url = URL.createObjectURL(row.image);
    urls.current.set(row.id, url);
    return {
      id: row.id,
      at: row.at,
      spec: row.spec,
      url,
      // Designs already saved by 1.5 or earlier have no price.
      ...(row.price === undefined ? {} : { price: studioPrices[row.spec.slot] }),
    };
  }, []);
  useEffect(() => {
    const epoch = revision.current;
    const store = urls.current;
    let disposed = false;
    void vault("get")
      .then((rows) => {
        if (disposed || epoch !== revision.current) return;
        const found = rows
          .filter((r) => isSpec(r.spec))
          .flatMap((r) => {
            if (r.image instanceof Blob) return [{ ...r, image: r.image }];
            if (r.image instanceof ArrayBuffer && (r.type === "image/webp" || r.type === "image/png")) {
              return [{ ...r, image: new Blob([r.image], { type: r.type }) }];
            }
            return [];
          })
          .sort((a, b) => b.at - a.at)
          .map(piece);
        update((previous) => [
          ...previous,
          ...found.filter((p) => !previous.some((prev) => prev.id === p.id)),
        ]);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      inFlight.current?.abort();
      store.forEach((url) => URL.revokeObjectURL(url));
      store.clear();
    };
  }, [piece]);
  function stop() {
    inFlight.current?.abort();
    inFlight.current = undefined;
    setJob(undefined);
  }
  function setEnabled(on: boolean) {
    save("allowDesign", on);
    allow(on);
    if (!on) stop();
  }
  function commit(next: Worn) {
    putOn(next);
    save("looks", next);
  }
  // A deliberate closet choice supersedes a story preview until the next
  // turn involving that slot. Empty string records taking an accessory off.
  function choose(slot: Slot, wallet: State) {
    commit({ ...worn, [slot]: wallet.wearing[slot] ?? "" });
  }
  function wear(p: Piece, wallet: State = state) {
    if (!collected(wallet, p)) return;
    commit({ ...worn, [p.spec.slot]: p.id });
    setJob(undefined);
  }
  function takeOff(...slots: Slot[]) {
    const next = { ...worn };
    for (const slot of slots) delete next[slot];
    commit(next);
  }
  async function make() {
    if (!isSpec(spec) || !enabled || inFlight.current) return;
    const req = (inFlight.current = new AbortController());
    setJob({ kind: "making", spec });
    const timer = setTimeout(() => req.abort(), 109000);
    try {
      const image = await illustrate(spec, req.signal);
      if (req.signal.aborted) throw Error("time");
      const row: Row = {
        id: crypto.randomUUID(),
        at: Date.now(),
        spec,
        image,
        price: studioPrices[spec.slot],
      };
      // WebKit private stores sometimes reject a Blob. Store the same compressed bytes inline.
      const bytes = await image.arrayBuffer();
      if (req.signal.aborted) throw Error("time");
      const temporary = !(await vault("put", { ...row, image: bytes, type: image.type }).then(
        () => true,
        () => false,
      ));
      if (req.signal.aborted || inFlight.current !== req) {
        if (!temporary) void vault("delete", row.id).catch(() => {});
        return;
      }
      const done = { ...piece(row), temporary };
      update((before) => [done, ...before]);
      setJob({ kind: "ready", id: row.id, temporary });
    } catch (e) {
      if (inFlight.current !== req) return;
      setJob({
        kind: "problem",
        text: "We couldn’t finish this picture. Please try again.",
      });
    } finally {
      clearTimeout(timer);
      if (inFlight.current === req) inFlight.current = undefined;
    }
  }
  async function remove(p: Piece) {
    try {
      await vault("delete", p.id);
    } catch {
      return false;
    }
    if (worn[p.spec.slot] === p.id) takeOff(p.spec.slot);
    URL.revokeObjectURL(p.url);
    urls.current.delete(p.id);
    update((old) => old.filter((o) => o.id !== p.id));
    if (job?.kind === "ready" && job.id === p.id) setJob(undefined);
    return true;
  }
  async function reset() {
    stop();
    try {
      await vault("clear");
    } catch {
      return false;
    }
    ++revision.current;
    commit({});
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    describe(starter);
    update([]);
    return true;
  }
  const custom: Custom = {};
  for (const p of pieces) if (worn[p.spec.slot] === p.id && collected(state, p)) custom[p.spec.slot] = p;
  const selected: State["wearing"] = {};
  for (const slot of SLOTS) {
    if (worn[slot] === (state.wearing[slot] ?? "")) selected[slot] = state.wearing[slot];
  }
  return {
    pieces,
    custom,
    selected,
    choose,
    spec,
    describe,
    enabled,
    setEnabled,
    make,
    stop,
    job,
    remove,
    reset,
    takeOff,
    wear,
  };
}
export type StudioState = ReturnType<typeof useStudio>;
