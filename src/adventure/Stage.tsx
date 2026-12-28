import { useEffect, useState, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { caption } from "../turn";
import type { Reply } from "./speech";
import { Rescue, heights, Hatch } from "./Rescue";
import { Dragon } from "./Dragon";
import { Mission } from "./Mission";
import "./friends.css";
import { Princess } from "../Princess";
import { Icon } from "../Icon";
import type { Custom } from "../useStudio";
import type { State } from "../wardrobe";
import { Guide, Token, Bridge, MagicArch, Glimmers } from "./Artwork";
import { cardOf, currentMark, done, merit, type Round } from "./journey";
import { world, tiles, diner, petName, type Pet, type Card } from "./world";

type SceneProps = {
  r: Round;
  companion?: number;
  hearts?: number[];
  nestFull: boolean;
  dragon: () => void;
  lastTake?: Reply | null;
  visit: number;
  wardrobe: State;
  custom: Custom;
  pose: string;
  responding?: boolean;
  select: (word: string) => void;
  hint: boolean;
  wrong?: string;
  disabled: boolean;
  help: () => void;
  greet: (pet: Pet) => void;
};
const place = (left: number, top: number, width: number): CSSProperties => ({
  left: left + "%",
  top: top + "%",
  width: width + "%",
});

function River({
  r,
  n,
  boat,
  tension,
  greet,
}: {
  r: Round;
  n: number;
  boat: boolean;
  tension: number;
  greet: (p: Pet) => void;
}) {
  const rescue = n === 4;
  return (
    <>
      <div className="q-current" style={{ height: 14 + 24 * tension + "%" }}>
        <svg viewBox="0 0 1600 70" preserveAspectRatio="none">
          <path
            d="M0 20Q100 -10 200 20T400 20T600 20T800 20T1000 20T1200 20T1400 20T1600 20V70H0Z"
            fill="#32d8ec"
            stroke="#efffff"
            strokeWidth="5"
          />
        </svg>
      </div>
      {boat ? (
        <div className={"q-ferry" + (rescue ? " across" : "")} data-built={n}>
          {n >= 3 && <Token word="sail" className="q-sail" />}
          {n >= 2 && <Token word="wood" className="q-lumber" />}
          <Token word="boat" />
        </div>
      ) : (
        <Bridge pieces={n} />
      )}
      <Guide
        pet="puppy"
        x={rescue ? 29 : 83}
        y={rescue ? 61 : 64}
        size={12.8}
        bubble={rescue ? "heart" : cardOf(r).word === "puppy" ? "?" : undefined}
        extra={rescue ? "q-homecoming" : ""}
        greet={() => greet("puppy")}
      />
    </>
  );
}
function Picnic({
  r,
  n,
  select,
  active,
  greet,
  wrong,
  hint,
  disabled,
}: Pick<SceneProps, "r" | "select" | "greet" | "wrong" | "hint" | "disabled"> & {
  n: number;
  active: boolean;
}) {
  const ch = world[r.index],
    card = cardOf(r);
  const lunch = r.route.slice(1).map((i) => ch.cards[i].word);
  return (
    <>
      {n > 0 && <Token word="basket" className="q-prop q-basket open" style={place(33, 69, 14)} />}
      {(["unicorn", "puppy", "bunny"] as Pet[]).map((pet, i) => {
        const x = 46 + 18 * i,
          food = lunch.find((x) => diner(x) === pet)!,
          fed = n > lunch.indexOf(food) + 1;
        return (
          <div key={pet}>
            <Guide
              pet={pet}
              x={x}
              y={65 + (i === 1 ? 4 : 0)}
              size={pet === "unicorn" ? 17 : 14}
              bubble={fed ? "heart" : undefined}
              greet={!active ? () => greet(pet) : undefined}
            />
            {fed && <Token className="q-prop q-treat" word={food} style={place(x, 76, 8)} />}
            {active && !fed && (!r.spotlight || food === card.word) && (
              <button
                key={food}
                className={
                  "q-order q-choice" +
                  (wrong === food ? " no" : "") +
                  (hint && card.word === food ? " right" : "")
                }
                disabled={disabled}
                style={{ left: x + "%", top: (i === 1 ? 29 : 22) + "%" }}
                aria-label={"Give " + food + " to " + petName(pet)}
                onClick={() => select(food)}
              >
                <Token word={food} />
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
function Garden({ n, words, greet }: { n: number; words: string[]; greet: (p: Pet) => void }) {
  return (
    <>
      {n === 1 && <Token className="q-prop" word="seed" style={place(50, 66, 6)} />}
      {n >= 2 && n !== 4 && (
        <Token
          className="q-prop q-shoot"
          word="sprout"
          style={place(50, n === 2 ? 62 : 56, n === 2 ? 11 : 18)}
        />
      )}
      {n === 2 &&
        Array.from({ length: 6 }, (_, i) => (
          <Token
            key={i}
            className="q-prop q-drop"
            word="water"
            style={{ ...place(44 + i * 2.4, 40 + ((i * 3) % 8), 2.6), animationDelay: -i * 0.24 + "s" }}
          />
        ))}
      {n >= 3 && <Token className="q-prop q-day" word={words[2]} style={place(60, 18, 12)} />}
      {n === 4 && (
        <div className="q-garland">
          {[34, 42, 50, 58, 66].map((x, i) => (
            <div
              className="q-stem"
              key={i}
              style={{ left: x + "%", height: [22, 32, 42, 30, 21][i] + "%", animationDelay: i * 0.12 + "s" }}
            >
              <Token word="flower" style={{ filter: "hue-rotate(" + (i - 2) * 57 + "deg)" }} />
            </div>
          ))}
        </div>
      )}
      <Guide pet="kitten" x={73} y={68} size={14} greet={() => greet("kitten")} />
      <Guide pet="bunny" x={87} y={70} size={12} greet={() => greet("bunny")} />
      {n >= 1 && <Guide pet="puppy" x={27} y={73} size={12} greet={() => greet("puppy")} />}
      {n === 4 && (
        <Guide pet="unicorn" x={81} y={47} size={15} bubble="heart" greet={() => greet("unicorn")} />
      )}
    </>
  );
}

// Dragging a piece into the story and tapping it are equivalent. Keep the
// generous drop zone well away from the microphone controls.
function PieceButton({
  word,
  label,
  choice,
  look,
  disabled,
  select,
  children,
  draggable,
}: {
  word: string;
  label: string;
  choice: string;
  look: CSSProperties;
  disabled: boolean;
  select: (word: string) => void;
  children: ReactNode;
  draggable: boolean;
}) {
  const start = useRef<{ x: number; y: number; id: number }>();
  const dragged = useRef(false);
  const [delta, move] = useState<[number, number]>();
  function begin(e: PointerEvent<HTMLButtonElement>) {
    if (!draggable || !e.isPrimary || e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    const p = start.current;
    if (!p || p.id !== e.pointerId) return;
    const x = e.clientX - p.x,
      y = e.clientY - p.y;
    if (!dragged.current && Math.hypot(x, y) < 9) return;
    dragged.current = true;
    move([x, y]);
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    if (!start.current || start.current.id !== e.pointerId) return;
    start.current = undefined;
    move(undefined);
    if (!dragged.current || e.type === "pointercancel") return;
    const zone = e.currentTarget.closest(".quest-stage")?.getBoundingClientRect();
    if (
      zone &&
      e.clientX >= zone.left &&
      e.clientX <= zone.right &&
      e.clientY >= zone.top &&
      e.clientY <= zone.top + 0.72 * zone.height
    )
      select(word);
  }
  return (
    <button
      aria-label={label}
      className={choice}
      disabled={disabled}
      data-drag={delta ? "moving" : draggable ? "ready" : undefined}
      onPointerDown={begin}
      onPointerMove={drag}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(e) => {
        if (!dragged.current || e.detail === 0) select(word);
        dragged.current = false;
      }}
      style={
        delta ? { ...look, transform: "translate(" + delta[0] + "px," + delta[1] + "px) scale(1.07)" } : look
      }
    >
      {children}
    </button>
  );
}

function Puzzle({
  r,
  card,
  visit,
  hint,
  disabled,
  wrong,
  select,
}: { card: Card } & Pick<SceneProps, "r" | "visit" | "hint" | "disabled" | "wrong" | "select">) {
  const [peek, setPeek] = useState(true);
  const sky = card.chapter === "sky",
    walk = card.chapter === "trail",
    night = card.chapter === "moon";
  const items = r.spotlight ? [card.word] : tiles(card, visit, r.cursor);
  useEffect(() => {
    if (!sky || hint || !peek) return;
    const t = window.setTimeout(() => setPeek(false), 3600);
    return () => clearTimeout(t);
  }, [sky, hint, peek]);
  const hide = sky && !peek && !hint;
  return (
    <div
      className={"q-puzzle " + card.chapter}
      role="group"
      aria-label={
        sky ? "Remember the cloud" : night ? "Search by lantern" : walk ? "Find a clue" : "Choose a picture"
      }
    >
      {items.map((word, i) => {
        const [x, y] = r.spotlight
          ? [50, 82]
          : walk
            ? [
                [45, 21],
                [66, 19],
                [86, 41],
              ][i]
            : night
              ? [
                  [38, 51],
                  [57, 60],
                  [78, 44],
                ][i]
              : card.chapter === "bloom"
                ? [
                    [37, 87],
                    [50, 86],
                    [63, 87],
                  ][i]
                : card.chapter === "picnic"
                  ? [
                      [35, 85],
                      [51, 85],
                      [67, 85],
                    ][i]
                  : sky
                    ? [
                        [34, 76],
                        [50, 70],
                        [66, 76],
                      ][i]
                    : [
                        [35, 83],
                        [50, 83],
                        [65, 83],
                      ][i];
        return (
          <PieceButton
            word={word}
            label={hide ? "Cloud " + (i + 1) : "Use " + word}
            key={word}
            choice={
              "q-choice" +
              (wrong === word ? " no" : "") +
              (hint && word === card.word ? " right" : "") +
              (hide ? " hidden" : "")
            }
            select={select}
            disabled={disabled}
            draggable={!sky && !walk && !night}
            look={{ left: x + "%", top: y + "%", animationDelay: i * 0.1 + "s" }}
          >
            {sky && <Token className="q-cloud-bed" word="cloud" />}
            {hide ? <span className="q-question">?</span> : <Token word={word} />}
          </PieceButton>
        );
      })}
      {hide && (
        <button className="q-look" onClick={() => setPeek(true)}>
          <Icon name="repeat" size={17} />
          Peek
        </button>
      )}
    </div>
  );
}

export function Scene(props: SceneProps) {
  const { r, wardrobe, custom, pose, hint, wrong, select, visit, disabled, greet } = props;
  const ch = world[r.index],
    card = cardOf(r),
    n = r.marks.length,
    mark = currentMark(r);
  const tally = merit(r);
  const feedback = props.lastTake === undefined ? mark?.reply : props.lastTake;
  const words = r.route.map((i) => ch.cards[i].word);
  const end = done(r);
  const win = n === 4;
  const tension = win
    ? 0
    : Math.max(
        0.03,
        r.assisted ? 0.14 : Math.min(1, 1 - r.remaining / r.capacity + 0.25 - tally.sentences * 0.08),
      );
  const heroX = ch.id === "trail" ? 12 + n * 8 : 16;
  const heroY =
    heights[ch.id] ?? (ch.id === "river" ? 61 : ch.id === "sky" ? 60 : ch.id === "trail" ? 74 : 70);
  const menu = !mark && !end;
  const activePicnic = ch.id === "picnic" && r.cursor > 0 && menu;
  return (
    <div
      className={"quest-stage qs-" + ch.id}
      data-pose={disabled ? pose : mark || end ? "happy" : pose}
      data-voice={props.responding || undefined}
      data-moment={end ? "safe" : mark && feedback ? "cheer" : r.picked ? "picked" : undefined}
      data-cleared={win || undefined}
      aria-label={ch.title}
    >
      {ch.rescue ? (
        <Rescue r={r} greet={greet} dragon={props.dragon} />
      ) : ch.scenes ? (
        <>
          <div
            className="q-scenery m-back"
            style={{
              backgroundImage: "url(/tales/duo-" + Math.floor((r.index - 6) / 2) + ".webp)",
              backgroundPosition: r.index % 2 ? "bottom" : "top",
            }}
          />
          <Mission r={r} tension={tension} greet={greet} />
        </>
      ) : (
        <div className="q-scenery" style={{ backgroundImage: "url(/tales/" + ch.id + ".webp)" }} />
      )}
      {ch.id === "river" && <River r={r} n={n} boat={r.route[0] === 4} tension={tension} greet={greet} />}
      {ch.id === "sky" && (
        <>
          <div className="q-breeze" style={{ opacity: n >= 2 ? 0.08 : 0.26 + tension * 0.63 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ top: 14 + i * 12 + "%", animationDelay: -i * 1.13 + "s" }} />
            ))}
          </div>
          <MagicArch pieces={n} />
          <Guide
            pet="unicorn"
            x={win ? 37 : 83}
            y={win ? 54 : 62}
            size={19}
            bubble={win ? "heart" : undefined}
            extra={win ? "q-flight" : ""}
            greet={() => greet("unicorn")}
          />
          <Guide pet="puppy" x={26} y={66} size={12} greet={props.help} />
        </>
      )}
      {ch.id === "trail" && (
        <>
          {Array.from({ length: 4 }, (_, i) => (
            <Token
              key={i}
              word="tracks"
              className={"q-prop q-tracks" + (i < n ? " lit" : "")}
              style={place(36 + i * 12, 72, 7)}
            />
          ))}
          <Guide
            pet="puppy"
            x={heroX + 16}
            y={75}
            size={15}
            bubble={mark || end ? words[n - 1] : undefined}
            greet={props.help}
          />
          {win && <Token className="q-prop q-feather" word="feather" style={place(80, 45, 15)} />}
        </>
      )}
      {ch.id === "picnic" && <Picnic {...props} n={n} active={activePicnic} />}
      {ch.id === "moon" && (
        <>
          <Guide
            pet="kitten"
            x={win ? 38 : 77}
            y={win ? 68 : 60}
            size={15}
            extra={n < 3 ? "q-hidden-kitten" : ""}
            bubble={win ? "heart" : undefined}
            greet={n >= 3 ? () => greet("kitten") : undefined}
          />
          <div
            className="q-mist"
            style={{ opacity: win ? 0 : Math.min(0.93, 0.75 + 0.25 * tension - 0.19 * n) }}
          />
          <Guide pet="unicorn" x={24} y={73} size={13} greet={props.help} />
          {n >= 1 && <Token word={words[0]} className="q-prop q-lantern" style={place(28, 34, 8)} />}
          {n >= 2 && <Token word="tracks" className="q-prop q-marks" style={place(51, 68, 9)} />}
          {n >= 3 && <Token word="tracks" className="q-prop q-marks" style={place(66, 61, 8)} />}
        </>
      )}
      {ch.id === "bloom" && <Garden n={n} words={words} greet={greet} />}
      <div className="q-hero" data-carpet={r.carpet} style={{ left: heroX + "%", top: heroY + "%" }}>
        <span className="q-shadow" />
        {r.carpet && <FlyingCarpet />}
        {mark && feedback && (
          <span aria-hidden="true" key={mark.at} className="q-wish">
            <Icon name="sparkle" size={23} />
            <Icon name="star" size={30} />
            <Icon name="sparkle" size={21} />
          </span>
        )}
        <Princess
          wearing={{ ...wardrobe.wearing, pet: undefined, place: undefined, magic: undefined }}
          custom={{ ...custom, place: undefined }}
        />
      </div>
      {props.companion !== undefined && !(end && ch.rescue) && (
        <button className="q-side-dragon" onClick={props.dragon} aria-label="Baby dragon" disabled={disabled}>
          <Dragon which={props.companion} hearts={props.hearts?.[props.companion]} />
        </button>
      )}
      {ch.rescue && <Hatch r={r} dragon={props.dragon} hearts={props.hearts} full={props.nestFull} />}
      {r.friendHelp && mark && !end && (
        <Guide pet={ch.guide} x={43} y={68} size={14} extra="rc-summoned" bubble={card.word} />
      )}
      <Glimmers count={win ? 42 : 14} celebrate={win} />
      {menu && (ch.scenes || ["river", "bloom", "picnic"].includes(ch.id)) && (
        <div className="q-drop-zone" aria-hidden="true">
          <Icon name="sparkle" size={32} />
        </div>
      )}
      {menu && r.picked && (
        <div className="q-picked" key={"selection-" + card.action}>
          <Token word={card.word} />
          <Icon name="mic" size={20} />
        </div>
      )}
      {menu && r.assisted && ch.id === "river" && (
        <Guide pet="bunny" x={6} y={66} size={10} extra="q-rescuer" bubble="heart" />
      )}
      {menu && !activePicnic && (
        <Puzzle key={"puzzle-" + r.cursor} {...{ r, card, hint, visit, disabled, select, wrong }} />
      )}
      {mark && feedback && !feedback.keyOnly && !disabled && (
        <div className="q-heard" aria-label="Heard" role="status">
          <Icon name="mic" size={18} />
          {caption(feedback.heard)}
        </div>
      )}
      {mark && !disabled && (
        <div className={"q-reaction" + (feedback ? " big" : "")} key={card.action + mark.at}>
          <Icon name={feedback ? "sparkle" : "heart"} size={24} />
          {feedback ? "Wonderful!" : "Together!"}
        </div>
      )}
    </div>
  );
}

function FlyingCarpet() {
  return (
    <svg className="q-flying-carpet" viewBox="0 0 260 76" aria-hidden="true">
      <defs>
        <linearGradient id="rug-silk" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#d879ff" />
          <stop offset=".54" stopColor="#8a52c5" />
          <stop offset="1" stopColor="#572f99" />
        </linearGradient>
        <linearGradient id="rug-trim" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff9a2" />
          <stop offset="1" stopColor="#ef8a27" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="#ffc85c" strokeWidth="4" strokeLinecap="round">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${32 - i * 2} ${18 + i * 4}q-5 6-15 1M${226 + i * 2} ${12 + i * 4}q7 4 16-2`} />
        ))}
      </g>
      <path fill="#563180" stroke="#391d53" strokeWidth="4" d="M30 16Q143 39 229 10L244 42Q116 83 17 49Z" />
      <path
        fill="url(#rug-silk)"
        stroke="url(#rug-trim)"
        strokeWidth="5"
        d="M30 16Q136 36 229 10L242 39Q128 78 18 46Z"
      />
      <path fill="none" stroke="#e0acff" strokeWidth="2" d="M36 23 28 42Q135 68 232 35L224 17" />
      <path fill="none" stroke="#62e7ef" strokeWidth="3" d="M33 32Q116 57 226 26" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <g
          key={i}
          transform={`translate(${45 + 28 * i} ${44 - (i - 3) ** 2 * 0.98 - i}) rotate(${13 - i * 5})`}
        >
          <path fill="url(#rug-trim)" d="M0-10 12 0 0 10-12 0Z" />
          <path fill="#30d9db" d="M0-6 6 0 0 6-6 0Z" />
        </g>
      ))}
      <path
        fill="#fff9c1"
        d="M16 1Q17 12 27 13Q17 14 16 25Q14 14 4 13Q15 12 16 1M232 43Q234 56 247 57Q235 59 232 72Q230 59 217 57Q230 55 232 43Z"
      />
    </svg>
  );
}
