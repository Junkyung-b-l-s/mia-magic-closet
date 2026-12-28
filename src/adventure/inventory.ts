import { replayMode } from "../recording";
import { charms, limit, type Charm } from "../charms";
import { saveState, type State } from "../wardrobe";
import type { Step } from "../levels";
import { STORE, cardOf, currentMark, done, roundOf, updateRound, type Journey } from "./journey";
import { variantsOf, world } from "./world";

export function buy(state: State, id: Charm): State {
  const item = charms.find((c) => c.id === id);
  const have = state.bag?.[id] ?? 0;
  if (id === "shell" && replayMode() === "off") return state;
  if (!item || !Number.isSafeInteger(state.stars) || state.stars < item.price || have >= limit) return state;
  return { ...state, stars: state.stars - item.price, bag: { ...state.bag, [id]: have + 1 } };
}
function anotherVersion(game: Journey, step: Step) {
  const card = cardOf(roundOf(game));
  const options = variantsOf(card);
  const start = card.variant ?? 0;
  for (let i = 1; i < options.length; i++) {
    const idx = (i + start) % options.length;
    if (options[idx].lines[step] !== card.lines[step]) return idx;
  }
}
export function unavailable(game: Journey, id: Charm, state: State, step: Step) {
  const r = roundOf(game);
  if (!r || done(r) || currentMark(r) || r.friendHelp) return "다음 문제에";
  if (["freeze", "shield", "breeze"].includes(id)) {
    if (!world[r.index].timed || r.assisted || game.calm) return "시간 제한 없음";
    if (r.frozen) return "시간 멈춤";
    if (id === "shield" && r.shield) return "방어 중";
    if (id === "breeze" && r.capacity - r.remaining < 1000) return "시간 충분";
  }
  if (id === "feather" && (r.shortSpell || (r.cursor === 3 && step === 0))) return "한 단어";
  if (id === "glass" && r.spotlight) return "사용 중";
  if (id === "magnet" && state.magnet) return "남은 별 " + state.magnet;
  if (id === "berry" && (!world[r.index].rescue || r.egg === undefined)) return "구조 모험에서";
  if (id === "shell" && replayMode() === "off") return "다시 듣기 꺼짐";
  if ((id === "prism" || id === "carpet" || id === "berry" || id === "shell") && r[id]) return "사용 중";
  if (id === "shuffle") {
    if (r.shuffled) return "다음 문제에";
    if (step === 0 || anotherVersion(game, step) === undefined) return "다른 문장 없음";
  }
  return "";
}
export function cast(game: Journey, state: State, id: Charm, step: Step) {
  const n = state.bag?.[id] ?? 0;
  if (!Number.isInteger(n) || n < 1 || !charms.some((c) => c.id === id) || unavailable(game, id, state, step))
    return;
  const next = { ...roundOf(game) };
  if (["glass", "feather", "bell", "shuffle"].includes(id)) next.revealed = true;
  switch (id) {
    case "freeze":
      next.frozen = true;
      break;
    case "breeze":
      next.remaining = Math.min(next.capacity, next.remaining + 20000);
      break;
    case "shield":
      next.shield = true;
      break;
    case "glass":
      next.spotlight = true;
      break;
    case "feather":
      next.shortSpell = true;
      break;
    case "magnet":
      state = { ...state, magnet: 3 };
      break;
    case "carpet":
    case "berry":
    case "shell":
    case "prism":
      next[id] = true;
      break;
    case "shuffle": {
      const idx = next.route[next.cursor];
      const version = anotherVersion(game, step);
      if (version === undefined) return;
      next.versions = world[next.index].cards.map((_, i) =>
        i === idx ? version : (next.versions?.[i] ?? 0),
      );
      next.shuffled = true;
      break;
    }
    case "bell":
      next.friendHelp = true;
      break;
  }
  const bag = { ...state.bag };
  if (n === 1) delete bag[id];
  else bag[id] = n - 1;
  return { game: updateRound(game, next), state: { ...state, bag } };
}

// A magnet pays at most once on a new spoken success. Neither pressing Next
// nor upgrading a previous word to a sentence spends another charge.
export function extraStar(state: State, freshAnswer: boolean) {
  if (!freshAnswer || !state.magnet) return state;
  return { ...state, stars: state.stars + 1, magnet: state.magnet > 1 ? state.magnet - 1 : undefined };
}

// The shop only tells a child that an item is theirs after the wallet has
// saved. Restore its prior contents if the round does not fit in storage.
export function pay(db: Pick<Storage, "setItem"> | undefined, prior: State, next: State, game?: Journey) {
  if (!db || prior === next || !saveState(db, next)) return false;
  if (game) {
    try {
      db.setItem("showcase." + STORE, JSON.stringify(game));
    } catch {
      saveState(db, prior);
      return false;
    }
  }
  return true;
}
export const stock = (state: State) => charms.reduce((n, c) => n + (state.bag?.[c.id] ?? 0), 0);
