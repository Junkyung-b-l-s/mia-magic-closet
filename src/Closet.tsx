import type { StudioState } from "./useStudio";
import { label, tint } from "./items";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Face } from "./portrait";
import { Icon, Star } from "./Icon";
import { Princess } from "./Princess";
import { Caption, ListeningControls } from "./TalkButton";
import { useTalk } from "./useTalk";
import { Prize } from "./Prize";
import { Replay } from "./Replay";
import { lineFor } from "./words";
import { lines, say } from "./sound";
import type { Match } from "./words";
import { ITEMS, SLOTS, takeOff, unlockItem, wearItem, type Item, type Slot, type State } from "./wardrobe";

const SHELVES: Record<Slot, string> = {
  dress: "Dress",
  crown: "Crown",
  necklace: "Necklace",
  wand: "Wand",
  wings: "Wings",
  pet: "Friend",
  place: "Place",
  magic: "Magic",
};

export function Picture({ item }: { item: Item }) {
  const face = useContext(Face);
  if (face && item.slot === "dress")
    return (
      <svg className="thumb dress" aria-hidden="true" viewBox="0 0 1024 1536">
        <image href={"/outfits/" + item.id + ".webp"} width="1024" height="1536" />
        <image href={face} x="460" y="143" width="112" height="150" />
      </svg>
    );
  if (item.slot === "magic")
    return (
      <span className={"effect-icon " + item.id}>
        <Icon name={item.id === "magic-hearts" ? "heart" : "sparkle"} size={52} />
      </span>
    );
  const src = item.slot === "place" ? "/places/" : "/outfits/";
  return <img className={"thumb " + item.slot} src={src + item.id + ".webp"} alt="" draggable={false} />;
}

export function Sheet({
  title,
  close,
  children,
  tools,
  name,
  busy = false,
}: {
  busy?: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
  tools?: ReactNode;
  name: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      lang={name === "parent" ? "ko" : "en"}
      aria-labelledby="sheet-title"
      className={"sheet " + name}
      aria-busy={busy}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet-inner">
        <header>
          <h2 id="sheet-title">{title}</h2>
          {tools}
          <button className="round" aria-label="Close" onClick={close} disabled={busy}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

const catalog = ITEMS.map((item) => item.id);

export function Closet({
  studio,
  create,
  state,
  update,
  close,
  sound,
  wish,
}: {
  studio: StudioState;
  create: () => void;
  state: State;
  update: (state: State) => boolean;
  close: () => void;
  sound: boolean;
  wish: (answer: Match) => number;
}) {
  const talk = useTalk();
  const [result, show] = useState<{ text: string; earned: number }>();
  const [shelf, setShelf] = useState<Slot>("dress");
  const [tryOn, preview] = useState<Item>();
  const [failed, error] = useState(false);
  const wearing = tryOn ? { ...state.wearing, [tryOn.slot]: tryOn.id } : state.wearing;
  const canBuy = tryOn && tryOn.cost <= state.stars;
  const rack = useRef<HTMLDivElement>(null);
  const active = talk.phase !== "idle";
  function ask() {
    if (active) {
      talk.discard();
      return;
    }
    show(undefined);
    void talk.ask(
      ["starter-want"],
      catalog,
      sound,
      (item, match) => {
        talk.stop();
        const earned = wish(match);
        if (earned) talk.award();
        setShelf(item.slot);
        preview(state.owned.includes(item.id) ? undefined : item);
        show({ text: label(match.word), earned });
        void talk.speak(item.id, sound);
        requestAnimationFrame(() =>
          rack.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" }),
        );
      },
      {
        closet: true,
        example: (item) => {
          const key = lineFor("choose", item);
          return lines[key]?.toLowerCase().includes(item.name) ? key : item.id;
        },
      },
    );
  }
  function clear() {
    error(false);
    talk.discard();
    show(undefined);
  }
  function apply(item: Item, next: State) {
    if (!update(next)) {
      error(true);
      return;
    }
    studio.choose(item.slot, next);
    preview(undefined);
  }
  function tap(item: Item) {
    clear();
    void say(item.id, sound);
    if (!state.owned.includes(item.id)) {
      preview(tryOn === item ? undefined : item);
      return;
    }
    apply(
      item,
      !(item.slot in studio.custom) && state.wearing[item.slot] === item.id
        ? takeOff(state, item.slot)
        : wearItem(state, item.id).state,
    );
  }
  return (
    <Sheet
      tools={
        talk.review ? (
          <Replay talk={talk} />
        ) : (
          <button
            className="workshop-link"
            data-job={studio.job?.kind}
            aria-label="Magic studio"
            onClick={create}
          >
            <Icon name={studio.job?.kind === "ready" ? "star" : "wand"} size={19} />
            Create
          </button>
        )
      }
      title="My closet"
      name="closet"
      close={close}
    >
      {result?.earned ? <Prize key={state.lastStarAt} count={result.earned} closet /> : null}
      <div className="fitting">
        <div className="look">
          <div className="mirror" data-pose={result?.earned ? "happy" : talk.phase}>
            <Princess
              wearing={wearing}
              custom={tryOn ? { ...studio.custom, [tryOn.slot]: undefined } : studio.custom}
            />
          </div>
          <div className="fitting-info" aria-live="polite">
            <div className="closet-voice">
              {talk.phase === "listening" ? (
                <ListeningControls talk={talk} compact />
              ) : (
                <button
                  className="wish"
                  aria-pressed={active}
                  aria-label={active ? "Cancel" : "Say a wish"}
                  onClick={ask}
                >
                  <Icon name={active ? "stop" : "mic"} size={19} />
                  {active ? "Cancel" : "Say a wish"}
                </button>
              )}
              <Star count={state.stars} />
            </div>
            {(active || talk.notice || result) && (
              <span className="wish-heard">
                {!!result?.earned && (
                  <span className="wish-star">
                    <Icon name="star" size={16} /> +1
                  </span>
                )}
                {talk.live ? (
                  <Caption text={talk.live} />
                ) : (
                  talk.notice || (result ? "“" + result.text + "”" : "I want...")
                )}
              </span>
            )}
            {failed && (
              <span role="alert" lang="ko">
                저장 공간을 확인해 주세요. 별은 그대로예요.
              </span>
            )}
            {tryOn ? (
              <>
                {!result && <strong>{tryOn.theme ?? label(tryOn.name)}</strong>}
                {canBuy ? (
                  <button
                    className="primary small"
                    onClick={() => {
                      clear();
                      apply(tryOn, unlockItem(state, tryOn.id).state);
                    }}
                  >
                    Keep for <Star count={tryOn.cost} />
                  </button>
                ) : (
                  <span>
                    {tryOn.cost - state.stars} more {tryOn.cost - state.stars === 1 ? "star" : "stars"}
                  </span>
                )}
              </>
            ) : (
              !result && !active && !talk.notice && <span>Try anything on!</span>
            )}
          </div>
        </div>
        <div className="shop">
          <nav className="tabs" aria-label="Closet shelves">
            {SLOTS.map((slot) => (
              <button
                key={slot}
                aria-pressed={shelf === slot}
                onClick={() => {
                  clear();
                  setShelf(slot);
                  preview(undefined);
                  rack.current?.scrollTo(0, 0);
                }}
              >
                {SHELVES[slot]}
                {ITEMS.some(
                  (i) => i.slot === slot && !state.owned.includes(i.id) && state.stars >= i.cost,
                ) && <i />}
              </button>
            ))}
          </nav>
          <div className="rack" ref={rack}>
            {ITEMS.filter((i) => i.slot === shelf)
              .sort((a, b) => Number(!!b.theme) - Number(!!a.theme))
              .map((item) => {
                const owned = state.owned.includes(item.id);
                return (
                  <button
                    className="garment"
                    data-theme={item.theme}
                    key={item.id}
                    style={tint(item)}
                    aria-pressed={!!(tryOn || !(shelf in studio.custom)) && wearing[shelf] === item.id}
                    onClick={() => tap(item)}
                  >
                    <Picture item={item} />
                    <span>{item.theme ?? label(item.name)}</span>
                    {!owned ? <Star count={item.cost} /> : <Icon name="check" size={18} />}
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
