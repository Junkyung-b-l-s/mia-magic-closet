import { useEffect, useState, type CSSProperties } from "react";
import { DRAWN_ANCHORS, RENDERED_ANCHORS, RENDERED_FIGURE, type Anchor } from "./anchors";
import { ITEMS, type Slot, type State } from "./wardrobe";
import { Face, cutoutStyle } from "./portrait";
import { useContext } from "react";
import type { Custom, Piece } from "./useStudio";
import { Animal } from "./Animal";

const find = (id: string | undefined) => ITEMS.find((i) => i.id === id);

/** Avoid a flash of the drawing while switching between local costumes. */
function useImage(src: string | undefined): boolean {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => setOk(true);
    img.onerror = () => setOk(false);
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);
  return ok;
}

const RAINBOW = ["#ff6b6b", "#ffa94d", "#ffe066", "#69db7c", "#4dabf7", "#b197fc"];

/** Hand-drawn fallback used until a rendered picture exists for the dress. */
function DrawnPrincess({ dressId }: { dressId: string }) {
  const base = find(dressId)?.color ?? "#ff8fc7";
  const wedding = dressId === "dress-wedding";
  const fill = dressId === "dress-rainbow" ? "url(#rainbow)" : "url(#gown)";
  return (
    <svg viewBox="0 0 300 450" role="img" aria-label="Princess" className="layer">
      <defs>
        <linearGradient id="gown" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.35" stopColor={base} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <linearGradient id="rainbow" x1="0" x2="1">
          {RAINBOW.map((c, i) => (
            <stop key={c} offset={i / (RAINBOW.length - 1)} stopColor={c} />
          ))}
        </linearGradient>
        <radialGradient id="skin" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#ffe9d9" />
          <stop offset="1" stopColor="#f7c9a8" />
        </radialGradient>
        <linearGradient id="hair" x1="0" x2="1">
          <stop offset="0" stopColor="#5a3220" />
          <stop offset="0.5" stopColor="#8a5536" />
          <stop offset="1" stopColor="#5a3220" />
        </linearGradient>
      </defs>
      {wedding && (
        <path
          d="M96 70 C40 190 46 330 60 410 L240 410 C254 330 260 190 204 70 Z"
          fill="#ffffff"
          opacity="0.55"
        />
      )}
      <path
        d="M94 116 C80 30 220 30 206 116 C222 180 220 240 206 268 L94 268 C80 240 78 180 94 116 Z"
        fill="url(#hair)"
      />
      <path
        d="M116 196 C92 220 84 250 80 282"
        stroke="url(#skin)"
        strokeWidth="16"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M184 196 C208 220 216 250 220 282"
        stroke="url(#skin)"
        strokeWidth="16"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M120 236 C60 300 34 372 26 420 Q150 446 274 420 C266 372 240 300 180 236 Z"
        fill={fill}
        stroke={wedding ? "#e6dfe8" : "none"}
      />
      <g stroke="#ffffff" strokeOpacity="0.35" strokeWidth="3" fill="none">
        <path d="M128 250 C100 310 84 370 78 426" />
        <path d="M150 248 C150 310 150 370 150 432" />
        <path d="M172 250 C200 310 216 370 222 426" />
      </g>
      <path d="M26 420 Q150 446 274 420 L274 428 Q150 456 26 428 Z" fill="#ffffff" opacity="0.75" />
      <path
        d="M116 180 Q150 196 184 180 L180 240 Q150 252 120 240 Z"
        fill={fill}
        stroke={wedding ? "#e6dfe8" : "none"}
      />
      <path d="M116 180 Q150 196 184 180 L183 192 Q150 208 117 192 Z" fill="#ffffff" opacity="0.6" />
      <g fill="#ffffff">
        {[
          [70, 380],
          [112, 330],
          [150, 300],
          [196, 344],
          [228, 392],
          [92, 410],
          [170, 404],
          [134, 380],
          [206, 300],
          [150, 220],
        ].map(([x, y], i) => (
          <path
            key={i}
            className="glint"
            style={{ animationDelay: `${(i % 5) * 0.3}s` }}
            d={`M${x} ${y - 6} L${x + 2} ${y - 2} L${x + 6} ${y} L${x + 2} ${y + 2} L${x} ${y + 6} L${x - 2} ${y + 2} L${x - 6} ${y} L${x - 2} ${y - 2} Z`}
          />
        ))}
      </g>
      <rect x="140" y="152" width="20" height="34" rx="8" fill="url(#skin)" />
      <ellipse cx="150" cy="112" rx="46" ry="50" fill="url(#skin)" />
      <path d="M102 108 C104 52 196 52 198 108 C178 78 122 78 102 108 Z" fill="url(#hair)" />
      <ellipse cx="132" cy="116" rx="6" ry="8" fill="#3a2a22" />
      <ellipse cx="168" cy="116" rx="6" ry="8" fill="#3a2a22" />
      <circle cx="134" cy="113" r="2.2" fill="#ffffff" />
      <circle cx="170" cy="113" r="2.2" fill="#ffffff" />
      <circle cx="120" cy="134" r="9" fill="#ff9d9d" opacity="0.55" />
      <circle cx="180" cy="134" r="9" fill="#ff9d9d" opacity="0.55" />
      <path
        d="M136 138 Q150 152 164 138"
        stroke="#c0504d"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Simple stand-ins shown until a rendered picture exists for the accessory. */
const GLYPH: Record<string, string> = {
  crown: "👑",
  necklace: "📿",
  wand: "🪄",
  "pet-kitten": "🐱",
  "pet-puppy": "🐶",
  "pet-bunny": "🐰",
  "pet-unicorn": "🦄",
};

function Accessory({ id, anchor, greet }: { id: string; anchor: Anchor; greet?: () => void }) {
  const src = `/outfits/${id}.webp`;
  const ok = useImage(src);
  const item = find(id)!;
  const style: CSSProperties = {
    left: `${anchor.x}%`,
    top: `${anchor.y}%`,
    width: `${anchor.w}%`,
    transform: `translateX(-50%) rotate(${anchor.rotate ?? 0}deg)`,
    zIndex: anchor.behind ? 1 : 3,
  };
  if (ok && item.slot === "pet")
    return (
      <span className="accessory visitor" style={{ ...style, left: "var(--pet-x, " + anchor.x + "%)" }}>
        <Animal id={id} name={item.name} greet={greet} />
      </span>
    );
  if (ok) return <img className="accessory" style={style} src={src} alt={item.name} />;
  if (item.slot === "wings") {
    return (
      <svg className="accessory" style={style} viewBox="0 0 200 120" aria-label={item.name}>
        <g fill={item.color} stroke="#ffffff" strokeWidth="3" opacity="0.85">
          <ellipse cx="55" cy="60" rx="50" ry="56" transform="rotate(-16 55 60)" />
          <ellipse cx="145" cy="60" rx="50" ry="56" transform="rotate(16 145 60)" />
        </g>
      </svg>
    );
  }
  return (
    <span className="accessory glyph" style={style} role="img" aria-label={item.name}>
      {GLYPH[id] ?? GLYPH[item.slot] ?? "✦"}
    </span>
  );
}

function Designed({ piece, anchor }: { piece: Piece; anchor: Anchor }) {
  return (
    <img
      className="accessory designed"
      data-slot={piece.spec.slot}
      src={piece.url}
      alt={"My " + piece.spec.color + " " + piece.spec.slot}
      style={{
        left: anchor.x + "%",
        top: anchor.y + "%",
        width: anchor.w + "%",
        transform: "translateX(-50%)",
        zIndex: anchor.behind ? 1 : 3,
      }}
    />
  );
}
const PLACE_FALLBACK: Record<string, string> = {
  "place-castle": "linear-gradient(#bfe3ff 0%, #e9f6ff 55%, #cdeccf 56%, #a8dba9 100%)",
  "place-garden": "linear-gradient(#cfefff 0%, #e8f9e9 50%, #9ad6a0 51%, #7ccb86 100%)",
  "place-beach":
    "linear-gradient(#8fd6ff 0%, #d7f3ff 45%, #54c5d6 46%, #54c5d6 60%, #ffe6a8 61%, #ffd98a 100%)",
  "place-ballroom": "linear-gradient(#5b3b6e 0%, #8a5a8f 50%, #e8c98a 51%, #f6e3b4 100%)",
  "place-snow": "linear-gradient(#a9c9ef 0%, #e6f2ff 55%, #ffffff 56%, #eaf4ff 100%)",
  "place-rainbow":
    "linear-gradient(#ff9aa2 0%, #ffd59e 18%, #fff5a6 36%, #b5ead7 54%, #a7c7ff 72%, #cbb5ff 86%, #ffffff 100%)",
};

function Magic({ id }: { id: string }) {
  if (id === "magic-rainbow") return <div className="magic rainbow-light" aria-hidden="true" />;
  const symbol = id === "magic-hearts" ? "♥" : "✦";
  return (
    <div className={`magic ${id}`} aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53) % 100}%`,
            animationDelay: `${(i % 6) * 0.35}s`,
          }}
        >
          {symbol}
        </span>
      ))}
    </div>
  );
}

const OVERLAY_SLOTS: Slot[] = ["wings", "necklace", "crown", "wand", "pet"];

/** The stage: a place behind, the princess in her dress, accessories, and magic on top. */
export function Princess({
  wearing,
  greet,
  custom = {},
}: {
  wearing: State["wearing"];
  greet?: (name: string) => void;
  custom?: Custom;
}) {
  const face = useContext(Face);
  const dressId = custom.dress ? "dress-pink" : (wearing.dress ?? "dress-pink");
  const placeId = wearing.place ?? "place-castle";
  const dressSrc = `/outfits/${dressId}.webp`;
  const placeSrc = custom.place?.url ?? `/places/${placeId}.webp`;
  const hasDress = useImage(dressSrc);
  const hasPlace = useImage(placeSrc);
  const anchors = hasDress ? RENDERED_ANCHORS : DRAWN_ANCHORS;
  return (
    <div
      className="stage-frame"
      style={{ background: hasPlace ? `center / cover url(${placeSrc})` : PLACE_FALLBACK[placeId] }}
    >
      <div
        className="figure"
        style={
          hasDress
            ? {
                height: `calc(min(100cqh,165cqw) * ${RENDERED_FIGURE.scale})`,
                top: `calc(min(100cqh,165cqw) * ${(RENDERED_FIGURE.scale - 1) * (1 - RENDERED_FIGURE.originY / 100)})`,
              }
            : undefined
        }
      >
        {OVERLAY_SLOTS.map((slot) => {
          const piece = custom[slot as keyof Custom];
          const id = wearing[slot];
          const anchor = anchors[slot];
          if (hasDress && slot === "crown") return null;
          if (piece && anchor) return <Designed key={slot} piece={piece} anchor={anchor} />;
          const greetPet = slot === "pet" && id && greet ? () => greet(find(id)!.name) : undefined;
          return id && anchor ? <Accessory key={slot} id={id} anchor={anchor} greet={greetPet} /> : null;
        })}
        <div className="body">
          {hasDress ? (
            <>
              <img
                className="layer gown"
                src={custom.dress?.url ?? dressSrc}
                alt={
                  custom.dress
                    ? "Princess in my " + custom.dress.spec.color + " dress"
                    : `Princess in the ${find(dressId)?.name ?? "dress"}`
                }
              />
              <span className="portrait">
                <img className="layer face" src={dressSrc} alt="" />
                {face && <img className="my-face" src={face} style={cutoutStyle} alt="" draggable={false} />}
                {custom.crown ? (
                  <Designed piece={custom.crown} anchor={anchors.crown!} />
                ) : (
                  wearing.crown && <Accessory id={wearing.crown} anchor={anchors.crown!} />
                )}
              </span>
            </>
          ) : (
            <DrawnPrincess dressId={dressId} />
          )}
        </div>
      </div>
      {wearing.magic && <Magic id={wearing.magic} />}
    </div>
  );
}
