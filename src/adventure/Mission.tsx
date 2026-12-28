import type { CSSProperties } from "react";
import { Guide, Token } from "./Artwork";
import type { Round } from "./journey";
import { world, type Pet } from "./world";
import "./mission.css";

function Part({
  word,
  x,
  y,
  w,
  look = "",
  turn = 0,
}: {
  word: string;
  x: number;
  y: number;
  w: number;
  look?: string;
  turn?: number;
}) {
  return (
    <Token
      className={"q-prop m-piece " + look}
      word={word}
      style={{ left: x + "%", top: y + "%", width: w + "%", rotate: turn + "deg" }}
    />
  );
}
function Dust({ shape, n }: { shape: string; n: number }) {
  return (
    <div className={"m-dust " + shape}>
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 17 + 2) % 100) + "%",
            width: 0.4 + (i % 4) * 0.46 + "cqw",
            animationDelay: (-(i * 3.54) % 11) + "s",
            animationDuration: 4 + (i % 5) + "s",
          }}
        />
      ))}
    </div>
  );
}
function Chest({ count }: { count: number }) {
  return (
    <div className="m-chest" data-open={count === 4}>
      <div className="m-lid" />
      <div className="m-gems">
        <Token word="gem" />
        <Token word="crown" />
        <Token word="gold" />
      </div>
      <div className="m-case">
        {[1, 2, 3, 4].map((i) => (
          <Token key={i} word={i <= count ? "key" : "lock"} />
        ))}
      </div>
    </div>
  );
}
function CampStars({ count }: { count: number }) {
  const dots = [
    [29, 20],
    [42, 35],
    [54, 16],
    [68, 29],
  ];
  return (
    <>
      <svg className="m-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={dots.map((d) => d.join(",")).join(" ")} stroke="#fffada9c" strokeDasharray="1 1" />
        <polyline
          points={dots
            .slice(0, count)
            .map((d) => d.join(","))
            .join(" ")}
          stroke="#fff9a2"
        />
      </svg>
      {dots.map(([x, y], i) => (
        <Part key={i} x={x} y={y} w={6} word="star" look={count > i ? "m-shine" : "m-dim"} />
      ))}
    </>
  );
}
function Painting({ n, words }: { n: number; words: string[] }) {
  return (
    <div className="m-card" style={{ "--paper": n >= 2 ? words[1] : "#9c79e4" } as CSSProperties}>
      <div />
      {n >= 1 && <Token className="m-brush" word={words[0]} />}
      {n >= 3 && <Token className="m-drawing" word={words[2]} />}
      {n >= 4 && <Token className="m-sticker" word={words[3]} />}
    </div>
  );
}
function Table({ n, words, theme }: { n: number; words: string[]; theme: string }) {
  const kitchen = theme === "kitchen";
  return (
    <>
      {kitchen && <div className="m-table" />}
      {!kitchen && <Part word="cart" x={51} y={47} w={15} />}
      {words.slice(0, n).map((word, i) => (
        <Part
          key={word}
          word={word}
          x={kitchen ? 36 + i * 9.5 : 45 + i * 3.5}
          y={kitchen ? 49 : 31 - (i % 2) * 5}
          w={kitchen ? 8.5 : 6.2}
          turn={kitchen ? 0 : i * 9 - 12}
          look="m-hop"
        />
      ))}
      {kitchen && n > 1 && (
        <div className="m-steam">
          <i />
          <i />
          <i />
        </div>
      )}
    </>
  );
}
export function Mission({ r, tension, greet }: { r: Round; tension: number; greet: (p: Pet) => void }) {
  const ch = world[r.index],
    n = r.marks.length,
    win = n === 4;
  const words = r.route.map((id) => ch.cards[id].word);
  const pet = ch.guide;
  const effect = n > 0 && !!r.marks[n - 1].reply;
  const pose =
    ch.id === "shelter"
      ? win
        ? 84
        : 77
      : ch.id === "ocean"
        ? 81
        : ch.id === "winter"
          ? 77 - n * 9
          : win
            ? 72
            : 80;
  return (
    <>
      <div className="m-layer" data-stage={n} aria-hidden="true">
        {ch.id === "clinic" && (
          <>
            <div className="m-health">
              {[1, 2, 3, 4].map((i) => (
                <Token key={i} word="heart" className={n >= i ? "m-hop" : "m-dim"} />
              ))}
            </div>
            <Part word="bed" x={51} y={54} w={19} />
            {n >= 1 && <Part word={words[0]} x={38} y={46} w={7} look="m-hop" />}
            {n >= 3 && <Part word={words[2]} x={62} y={45} w={7} look="m-hop" />}
          </>
        )}
        {ch.id === "shelter" && (
          <>
            <div className="m-fence" style={{ left: win ? "95%" : 78 + tension * 6 + "%" }}>
              <span />
              <span />
              <span />
            </div>
            {words.slice(0, n).map((w, i) => (
              <Part key={w} word={w} x={30 + i * 12} y={56 - (i % 2) * 12} w={10} look="m-hop" />
            ))}
          </>
        )}
        {(ch.id === "market" || ch.id === "kitchen") && <Table n={n} words={words} theme={ch.id} />}
        {ch.id === "studio" && <Painting n={n} words={words} />}
        {ch.id === "party" && (
          <>
            <div className="m-table" />
            <Part word="cake" x={49} y={46} w={10} />
            {Array.from({ length: n }, (_, i) => (
              <Part
                key={i}
                word="balloon"
                x={32 + i * 11}
                y={28 - (i % 2) * 8}
                w={8}
                look="m-float"
                turn={i % 2 ? 15 : -12}
              />
            ))}
            {n >= 3 && <Part word={words[2]} x={38} y={49} w={7} />}
            {win && <Part word={words[3]} x={61} y={48} w={8} look="m-hop" />}
          </>
        )}
        {ch.id === "camp" && (
          <>
            <CampStars count={n} />
            <Dust shape="fireflies" n={13} />
          </>
        )}
        {ch.id === "ocean" && (
          <>
            <Dust shape="bubbles" n={22} />
            <Part word="dolphin" w={12} x={31 + n * 5} y={48 - n * 4} look="m-swim" />
            <Part word="dolphin" w={16} x={68} y={26} look={win ? "m-family" : "m-far"} />
            {[0, 1, 2, 3].map(
              (i) =>
                i >= n && (
                  <Part
                    word="coral"
                    key={i}
                    x={41 + i * 8}
                    y={58 - i * 4}
                    w={9 + tension * 3}
                    look="m-reef"
                  />
                ),
            )}
          </>
        )}
        {ch.id === "treasure" && <Chest count={n} />}
        {ch.id === "winter" && (
          <>
            <div className="m-drift" style={{ height: 34 - n * 8 + "%", opacity: win ? 0 : 0.97 }} />
            <Dust shape="flurry" n={win ? 0 : 28 - n * 6} />
            {n >= 2 && <Part word={words[1]} x={28} y={55} w={7} />}
          </>
        )}
        {ch.id === "station" && (
          <>
            <div className="m-track" />
            <div className="m-train" style={{ left: (win ? 47 : 32 + n * 4) + "%" }}>
              <Token word="train" />
              {words.slice(0, n).map((w) => (
                <div key={w}>
                  <Token word={w} />
                </div>
              ))}
            </div>
          </>
        )}
        {ch.id === "festival" && (
          <>
            {Array.from({ length: n }, (_, i) => (
              <div className="m-beam" key={i} style={{ left: 23 + i * 15 + "%", animationDelay: -i + "s" }} />
            ))}
            {n >= 1 && <Part word={words[0]} x={43} y={48} w={11} look="m-hop" />}
            {n >= 2 && <Part word={words[1]} x={57} y={47} w={11} look="m-hop" />}
            {win && <Dust shape="fireflies" n={36} />}
          </>
        )}
      </div>
      <Guide
        pet={pet}
        x={pose}
        y={ch.id === "ocean" ? 80 : win ? 69 : 67}
        size={ch.id === "shelter" ? 12 : win ? 20 : 17}
        extra={ch.id === "ocean" ? "m-bubble-pet" : win ? "q-homecoming" : ""}
        bubble={win ? "heart" : effect && r.marks[r.cursor] ? words[n - 1] : undefined}
        greet={() => greet(pet)}
      />
    </>
  );
}
