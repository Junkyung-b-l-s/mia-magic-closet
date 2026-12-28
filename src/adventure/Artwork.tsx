import { useId, type CSSProperties } from "react";
import { Icon } from "../Icon";
import { Animal } from "../Animal";
import type { Pet } from "./world";
import { petName, wordArt } from "./world";

const sheets: Record<string, [string, number]> = Object.fromEntries(
  [
    ["tools", "bridge|wood|rope|boat|sail|flower|tracks|feather|tree"],
    ["skyline", "wind|cloud|fly|star|rainbow|light|moon|sun|rain"],
    ["food", "basket|apple|water|carrot|bread|berries|rock|seed|sprout"],
  ].flatMap(([sheet, words]) => words.split("|").map((word, i) => [word, [sheet, i] as [string, number]])),
);

export function Token({
  word,
  className = "",
  style,
}: {
  word: string;
  className?: string;
  style?: CSSProperties;
}) {
  const src = sheets[word];
  if (!src)
    return (
      <img
        alt=""
        aria-hidden="true"
        className={"q-token " + className}
        style={style}
        data-art={word}
        src={wordArt[word] ? "/tales/words/" + wordArt[word] + ".svg" : "/outfits/pet-" + word + ".webp"}
        draggable={false}
      />
    );
  const [name, i] = src;
  return (
    <span
      className={"q-token " + className}
      aria-hidden="true"
      data-art={word}
      style={{
        backgroundImage: "url(/tales/sheet-" + name + ".webp)",
        backgroundPosition: (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%",
        ...style,
      }}
    />
  );
}
export function Guide({
  pet,
  x,
  y,
  size = 15,
  greet,
  extra = "",
  bubble,
  style,
}: {
  pet: Pet;
  x: number;
  y: number;
  size?: number;
  greet?: () => void;
  extra?: string;
  bubble?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={"q-friend " + extra}
      data-pet={pet}
      style={{ left: x + "%", top: y + "%", width: size + "%", ...style }}
    >
      <span className="q-shadow" />
      <Animal id={"pet-" + pet} name={petName(pet)} greet={greet} />
      {bubble && (
        <span className="q-thought" aria-hidden="true">
          {bubble === "heart" ? <Icon name="heart" /> : bubble === "?" ? "?" : <Token word={bubble} />}
        </span>
      )}
    </div>
  );
}
export function Compass({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="q-compass">
      <circle cx="32" cy="32" r="28" fill="#ffd77d" stroke="#88492c" strokeWidth="3" />
      <circle cx="32" cy="32" r="23" fill="#344783" stroke="#ffffdf" strokeWidth="2" />
      <path d="M32 9 35 27 54 32 36 36 32 55 28 36 10 32 28 28Z" fill="#a5f2e6" />
      <path d="M47 14 28 26 18 49 39 37Z" fill="#fff5c5" />
      <path d="M47 14 27 26 39 38Z" fill="#ff746a" />
      <circle cx="32" cy="32" r="4.5" fill="#f2ac3d" stroke="white" strokeWidth="2" />
    </svg>
  );
}
export function Hourglass() {
  return (
    <svg
      viewBox="0 0 26 30"
      width="22"
      height="24"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M5 4h16q0 7-7 11 7 4 7 11H5q0-7 7-11-7-4-7-11Z"
        fill="#fff9d9"
        stroke="#713d2e"
        strokeWidth="2"
      />
      <path d="M8 8h10l-5 6zM6 25l7-6 7 6" fill="#ed8d32" />
      <path d="M4 3h18M4 27h18" stroke="#743b35" strokeWidth="5" />
      <path d="M4 2.5h18M4 26.5h18" stroke="#ffbe45" strokeWidth="2.5" />
    </svg>
  );
}
export function Bridge({ pieces }: { pieces: number }) {
  const ref = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 600 185" className="q-bridge" aria-hidden="true">
      <defs>
        <linearGradient id={ref + "plank"} x2="0%" y2="100%">
          <stop stopColor="#ffe7a3" />
          <stop offset=".6" stopColor="#e7a350" />
          <stop offset="1" stopColor="#c47838" />
        </linearGradient>
        <linearGradient id={ref + "post"} x2="100%" y2="0%">
          <stop stopColor="#8e4826" />
          <stop offset=".4" stopColor="#e49747" />
          <stop offset="1" stopColor="#80402a" />
        </linearGradient>
        <clipPath id={ref + "open"}>
          <rect x="0" y="0" height="185" width={[0, 200, 400, 600, 600][pieces]} />
        </clipPath>
      </defs>
      <path
        d="M12 111Q300 34 588 111L596 148Q300 71 4 148Z"
        fill="#fffbea44"
        stroke="#fffef8"
        strokeWidth="4.5"
        strokeDasharray="10 10"
      />
      <g clipPath={"url(#" + ref + "open)"} stroke="#753827" strokeWidth="3" strokeLinejoin="round">
        <path d="M5 138Q300 58 595 138L595 152Q300 73 5 152Z" fill="#8b452b" />
        {Array.from({ length: 18 }, (_, i) => {
          const offset = 38 * ((i - 8.5) / 8.5) ** 2;
          return (
            <g
              key={i}
              transform={
                "translate(" +
                (9 + i * 32.5) +
                " " +
                (64 + offset) +
                ") rotate(" +
                (i - 8.5) * 1.68 +
                " 14 24)"
              }
            >
              <path d="M0 0h31l3 46q-16 4-35 0z" fill={"url(#" + ref + "plank)"} />
              <path d="M0 40h33l1 7q-14 4-35 0Z" fill="#b6612e" strokeWidth="1.3" />
              <path d="M9 5v19m14-10v20" stroke="#bc6b30" strokeWidth="1.4" />
              <circle cx="15" cy="34" r="2.2" fill="#704024" stroke="none" />
            </g>
          );
        })}
        {[18, 200, 400, 582].map((x, i) => (
          <g key={x} transform={"translate(" + x + " " + (i === 0 || i === 3 ? 42 : 7) + ")"}>
            <rect x="-8" y="6" width="16" height="80" rx="5" fill={"url(#" + ref + "post)"} />
            <ellipse cx="0" cy="5" rx="11" ry="4" fill="#ffc778" />
            <path d="M-11 18h22m-22 6h22m-22 6h22" stroke="#fadb8f" strokeWidth="4" />
          </g>
        ))}
        <path d="M18 66Q110 85 200 31Q300 80 400 31Q490 85 582 66" fill="none" strokeWidth="11" />
        <path
          d="M18 64Q110 83 200 29Q300 78 400 29Q490 83 582 64"
          fill="none"
          strokeWidth="6"
          stroke="#ffd484"
        />
      </g>
    </svg>
  );
}
export function MagicArch({ pieces }: { pieces: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="q-magic-arch" viewBox="0 0 650 228" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <rect width={[0, 168, 348, 650, 650][pieces]} height="228" />
        </clipPath>
      </defs>
      <path
        d="M20 190Q320 -100 630 190"
        stroke="#fffbdb"
        fill="none"
        strokeWidth="5"
        strokeDasharray="9 15"
      />
      <g clipPath={"url(#" + id + ")"} strokeWidth="10" fill="none">
        {["#fff5dc", "#ff839f", "#ffbf6e", "#ffea90", "#84ebb0", "#a6eaff", "#b9a3ff", "#ffe2f3"].map(
          (clr, i) => (
            <path
              key={clr}
              d="M20 160Q320 -128 630 160"
              stroke={clr}
              transform={"translate(0 " + i * 9 + ")"}
            />
          ),
        )}
      </g>
    </svg>
  );
}
export function Glimmers({ count = 15, celebrate = false }: { count?: number; celebrate?: boolean }) {
  return (
    <div className={"q-glimmers" + (celebrate ? " celebrate" : "")} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={{
            left: 3 + ((i * 23.7) % 94) + "%",
            top: 8 + ((i * 32.9) % 83) + "%",
            animationDelay: -i * 0.71 + "s",
            animationDuration: 2 + (i % 5) * 0.68 + "s",
            width: ((i % 3) + 1) * 0.37 + "%",
          }}
        />
      ))}
    </div>
  );
}
