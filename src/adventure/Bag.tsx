import { useRef, useState } from "react";
import { replayMode } from "../recording";
import { charms, limit, type Charm } from "../charms";
import type { Step } from "../levels";
import type { State } from "../wardrobe";
import { Sheet } from "../Closet";
import { Icon, Star } from "../Icon";
import { buy, unavailable } from "./inventory";
import { dragonNames, dragonLevel, fullNest, milestones, type Journey } from "./journey";
import { Dragon } from "./Dragon";
import cues from "./cues.json";

const drawings: Record<Charm, string> = {
  carpet:
    "M6 24 36 9l18 24-30 14Z M16 26 33 18l11 12-17 9ZM9 28l-5 4M14 36l-5 4M20 43l-5 4M36 9l6-3M45 18l5-4M51 26l5-3",
  berry:
    "M28 19Q7 12 10 32Q13 45 30 54Q49 44 51 30Q51 13 32 19M30 20Q14 21 14 6Q27 6 30 20Q28 7 44 6Q43 17 30 20M22 30v2M37 29v2M30 39v2",
  shell:
    "M18 44Q1 32 7 20Q8 15 16 15Q19 7 25 11Q31 4 36 11Q44 7 47 16Q53 14 54 23Q57 33 42 44L44 51H16Z M18 44H42M25 42 15 21M30 42V16M35 42 46 21",
  magnet: "M9 13h12v19a9 9 0 1 0 18 0V13h12v19a21 21 0 1 1-42 0ZM10 23h10M40 23h10M26 8l6 6-6 4 6 6",
  shuffle: "M25 16h25v35H25ZM18 44l-10-29 24-7 2 7M37 24v18M30 33h14",
  prism: "M7 46a23 23 0 1 1 46 0M15 46a15 15 0 1 1 30 0M23 46a7 7 0 1 1 14 0M41 6v13M34 12h14",
  freeze:
    "M30 6v48M10 18l40 24M10 42l40-24M23 11l7 7 7-7M23 49l7-7 7 7M11 26l9-2-2-10M42 46l-2-10 9-2M12 34l8 2-2 10M42 14l-2 10 9 2",
  breeze: "M8 21h24a8 8 0 1 0-8-8M6 31h40a7 7 0 1 0-7-7M16 40h16a7 7 0 1 1-7 7",
  shield: "M30 7Q41 15 51 15Q51 42 30 53Q9 42 9 15Q20 15 30 7ZM19 29l8 8 15-16",
  glass: "M35 36l16 16M42 24a18 18 0 1 1-36 0 18 18 0 0 1 36 0ZM24 15v18M15 24h18",
  feather: "M10 51 39 22M18 43Q12 20 36 11L53 7 48 25 37 30h8Q37 44 18 43Z",
  bell: "M10 42q7-5 7-19a13 13 0 1 1 26 0q0 14 7 19ZM25 49q5 7 10 0M30 6v4M6 23q0-8 5-12M54 23q0-8-5-12",
};
export function CharmIcon({ id }: { id: Charm }) {
  return (
    <svg viewBox="0 0 64 64" className="q-talisman" aria-hidden="true">
      <g
        transform="translate(2 2)"
        fill="none"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={drawings[id]} />
      </g>
    </svg>
  );
}
export function Satchel({ open, count }: { open: () => void; count: number }) {
  return (
    <button className="q-shopping" aria-label="Star shop" onClick={open}>
      <svg
        viewBox="0 0 48 48"
        width={32}
        height={32}
        aria-hidden="true"
        stroke="#6d3625"
        strokeWidth="2.3"
        strokeLinejoin="round"
      >
        <path d="M15 19V13a9 9 0 1 1 18 0v6" strokeWidth="4" fill="none" />
        <path d="M7 14H41L45 39Q44 44 38 44H10Q4 44 4 39Z" fill="#f29645" />
        <path d="M7 13Q24 9 41 13L43 23Q24 32 5 23Z" fill="#ffe09a" />
        <path d="M24 18l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffdd36" />
      </svg>
      <span>Shop</span>
      {count > 0 && <b aria-label={count + " items"}>{count}</b>}
    </button>
  );
}
export function Bag({
  state,
  game,
  update,
  use,
  close,
  choose,
  step = 0,
  preview,
  audio,
}: {
  preview: (id: Charm) => void;
  audio: string;
  step?: Step;
  state: State;
  game: Journey;
  update: (value: State) => boolean;
  use?: (id: Charm) => boolean;
  close: () => void;
  choose: (n: number) => void;
}) {
  const [bought, tick] = useState<Charm>();
  const lastPurchase = useRef<{ id: Charm; at: number }>();
  const [failed, fail] = useState(false);
  const listening = charms.find((item) => audio === "friend-shop-" + item.id);
  return (
    <Sheet
      name="q-shop"
      title="Star shop"
      close={close}
      tools={
        <span className="wallet" aria-label="Available stars">
          <Star count={state.stars} />
        </span>
      }
    >
      <div className="q-gear">
        {failed && (
          <p className="q-purchase-failed" lang="ko" role="alert">
            저장할 수 없어서 별과 아이템을 그대로 뒀어요. 기기 용량을 확인해 주세요.
          </p>
        )}
        <p lang={listening && !failed ? "en" : "ko"} role="status">
          {failed
            ? ""
            : listening
              ? cues[`friend-shop-${listening.id}`]
              : bought
                ? charms.find((c) => c.id === bought)!.title + " 구입! 가방에 넣었어요."
                : use
                  ? "그림을 누르면 영어로 들려줘요. Buy로 사고 Use로 꺼내 써요."
                  : "그림을 누르면 영어로 들려줘요. 가방에 담아 두면 모험 중에 쓸 수 있어요."}
        </p>
        <div className="q-supplies">
          {charms.map((item) => {
            const count = state.bag?.[item.id] ?? 0,
              block = unavailable(game, item.id, state, step);
            const disabledEcho = item.id === "shell" && replayMode() === "off";
            return (
              <article key={item.id} data-tool={item.id} style={{ color: item.color }}>
                <div className="q-tool-face">
                  <button
                    type="button"
                    className="q-hear-spell"
                    aria-label={"Listen to " + item.name}
                    aria-pressed={listening?.id === item.id}
                    onClick={() => {
                      fail(false);
                      tick(undefined);
                      preview(item.id);
                    }}
                  >
                    <CharmIcon id={item.id} />
                    <span>
                      <Icon name="sound" size={15} />
                    </span>
                  </button>
                  <div>
                    <h3>{item.name}</h3>
                    <b lang="ko">{item.title}</b>
                  </div>
                  <span
                    key={count}
                    className={bought === item.id ? "q-changed" : undefined}
                    aria-label={count + " in bag"}
                  >
                    ×{count}
                  </span>
                </div>
                <p lang="ko">{disabledEcho ? "다시 듣기를 켜면 사용할 수 있어요." : item.help}</p>
                <div className="q-buy">
                  <button
                    aria-label={"Buy " + item.name + " for " + item.price}
                    disabled={disabledEcho || state.stars < item.price || count >= limit}
                    onClick={() => {
                      // A second tap on the same moving counter should not spend twice.
                      const previous = lastPurchase.current;
                      const at = performance.now();
                      if (previous?.id === item.id && at - previous.at < 500) return;
                      const next = buy(state, item.id);
                      if (next !== state) {
                        const ok = update(next);
                        fail(!ok);
                        if (ok) {
                          lastPurchase.current = { id: item.id, at };
                          tick(item.id);
                        }
                      }
                    }}
                  >
                    <Icon name="star" size={15} />
                    {item.price} <span>Buy</span>
                  </button>
                  {use && (
                    <button
                      aria-label={"Use " + item.name}
                      disabled={!count || !!block}
                      onClick={() => {
                        if (!use(item.id)) fail(true);
                      }}
                    >
                      {block || "Use"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <div className="q-dragon-shelf">
          <h3>
            Baby dragons{" "}
            <small>
              {game.dragons?.length ?? 0} / {dragonNames.length}
            </small>
          </h3>
          <p lang="ko">
            {fullNest(game)
              ? "함께 갈 용을 골라요. 구출을 마치면 말한 만큼 하트가 쌓여요."
              : "구조 모험에서 말로 별을 얻고 구출을 마치면 아기 용이 태어나요."}{" "}
            하트 8개는 목도리, 20개는 왕관, 36개는 반짝이!
          </p>
          <div>
            {dragonNames.map((name, i) => {
              const owned = game.dragons?.includes(i);
              const hearts = game.dragonHearts?.[i] ?? 0,
                level = dragonLevel(hearts);
              return (
                <button
                  key={name}
                  disabled={!owned}
                  aria-label={"Take " + name}
                  aria-pressed={game.companion === i}
                  onClick={() => choose(i)}
                >
                  {owned ? (
                    <Dragon which={i} hearts={hearts} />
                  ) : (
                    <span className="q-egg" aria-hidden="true">
                      ?
                    </span>
                  )}
                  <small>{name}</small>
                  {owned && (
                    <span className="q-hearts" aria-label={hearts + " hearts"}>
                      <Icon name="heart" size={14} />
                      {hearts}
                      {level < milestones.length ? " / " + milestones[level] : ""}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
