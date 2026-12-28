import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Icon } from "../Icon";
import { Guide, Token } from "./Artwork";
import { Dragon } from "./Dragon";
import { King } from "./King";
import { done, heartReward, dragonNames, dragonLevel, type Round } from "./journey";
import { world, type Kind, type Pet } from "./world";

export const heights: Partial<Record<Kind, number>> = {
  cave: 65,
  harbor: 72,
  glacier: 73,
  balloon: 81,
  hedges: 73,
  express: 62,
};
type Moment = {
  n: number;
  risk: number;
  words: string[];
  greet: (pet: Pet) => void;
  dragon: () => void;
  r: Round;
};
const pos = (x: number, y: number, w?: number): CSSProperties => ({
  left: x + "%",
  top: y + "%",
  ...(w ? { width: w + "%" } : {}),
});
const move = (x: number, y: number): CSSProperties => ({ transform: "translate(" + x + "px," + y + "px)" });
function Panel({ children, front = false }: { children: ReactNode; front?: boolean }) {
  return (
    <svg
      viewBox="0 0 1000 420"
      preserveAspectRatio="none"
      className={front ? "rc-panel rc-front" : "rc-panel"}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
function Paint({ id, colors, horizontal = false }: { id: string; colors: string[]; horizontal?: boolean }) {
  return (
    <linearGradient id={"rc-" + id} x2={horizontal ? "1" : "0"} y2={horizontal ? "0" : "1"}>
      {colors.map((stopColor, i) => (
        <stop offset={i / (colors.length - 1)} key={i} stopColor={stopColor} />
      ))}
    </linearGradient>
  );
}
function Tool({
  word,
  x,
  y,
  w = 7,
  extra = "",
}: {
  word: string;
  x: number;
  y: number;
  w?: number;
  extra?: string;
}) {
  return <Token className={"rc-object " + extra} word={word} style={pos(x, y, w)} />;
}
function Pier({ floor = 273, stone = false }: { floor?: number; stone?: boolean }) {
  return (
    <g transform={"translate(0 " + floor + ")"}>
      {stone ? (
        <>
          <path
            d="M0 0L255 -3L240 63L190 90L153 212H0Z"
            stroke="#28234b"
            strokeWidth="4"
            fill="url(#rc-stone)"
          />
          <path d="M3 22L54 13L86 103L123 49L152 16L190 79L137 206L67 213Z" fill="#73385f" opacity=".4" />
          <path d="M182 25l63 -12 -32 50 -19 10Z" fill="#ff9f6f" opacity=".45" />
        </>
      ) : (
        <g stroke="#552b3a" strokeWidth="4">
          {[62, 203].map((x) => (
            <g key={x} transform={"translate(" + x + " 0)"}>
              <rect x="-14" y="-28" width="32" height="168" rx="6" fill="#9b5230" />
              <path d="M-8 -20v152M6 4v98" stroke="#de9049" />
              <path d="M-18 -12h39M-18 -4h39" stroke="#ffdda0" strokeWidth="7" />
              <ellipse cx="2" cy="-28" rx="14" ry="5" fill="#fbbb79" />
            </g>
          ))}
        </g>
      )}
      <rect
        x="-20"
        width="282"
        height="24"
        rx="6"
        stroke="#562546"
        strokeWidth="4"
        fill={stone ? "url(#rc-stone)" : "url(#rc-wood)"}
      />
      <path d="M0 3H257" stroke={stone ? "#e793b7" : "#ffcc7a"} strokeWidth="5" />
      {[24, 102, 168, 225].map((x) => (
        <circle key={x} cx={x} cy="14" r="3" fill="#ffe2a5" />
      ))}
    </g>
  );
}
function Cave({ n, risk, words }: Moment) {
  const safe = n === 4,
    lifted = n >= 2,
    unlocked = n >= 3;
  const kingY = lifted ? 55 : 63 + risk * 6;
  const lava = 81 - risk * 16 + Math.min(n, 3) * 4;
  const x = safe ? 34 : 76;
  const arch = words[3] === "rainbow",
    rungs = words[3] === "ladder";
  return (
    <>
      <Panel>
        <defs>
          <Paint id="molten" colors={["#fff28a", "#ffae0d", "#ff522b", "#de2444", "#a31252"]} />
          <Paint id="heat" colors={["#ff661000", "#ff721888", "#ffe154"]} />
          <Paint id="lock" colors={["#fff699", "#ff991f", "#bc5527"]} />
        </defs>
        <g className="rc-tide" style={move(0, lava * 4.2)} data-height={Math.round(lava)}>
          <rect y="-95" width="1000" height="96" fill="url(#rc-heat)" opacity=".82" />
          <g className="rc-ripples">
            <path
              d="M-110 4Q-50 -14 5 0T120 0T240 0T365 0T490 0T610 0T730 0T855 0T980 0T1100 0V250H-110Z"
              fill="url(#rc-molten)"
              stroke="#fffbc5"
              strokeWidth="7"
            />
            {[0, 1, 2].map((i) => (
              <path
                key={i}
                transform={"translate(" + -17 * i + " " + (15 + i * 30) + ")"}
                d="M-110 0Q-15 -22 110 0T355 0T600 0T845 0T1090 0"
                fill="none"
                stroke={i % 2 ? "#ffdb47" : "#ff792a"}
                strokeWidth="8"
                strokeDasharray="74 29 31 11"
                strokeLinecap="round"
              />
            ))}
          </g>
          {Array.from({ length: 16 }, (_, i) => (
            <g key={i} transform={"translate(" + (220 + ((i * 219) % 810)) + " " + ((29 * i) % 92) + ")"}>
              <circle
                className="rc-bubble"
                style={{ animationDelay: -i * 0.41 + "s" }}
                r={3 + (i % 6)}
                fill="#ffea60"
                stroke="#fffbab"
                strokeWidth="3"
              />
            </g>
          ))}
        </g>
        <Pier stone />
        {[652, 865].map((a) => (
          <g key={a}>
            <path
              d={"M" + a + " -10V" + kingY * 4.2}
              className="rc-chain"
              fill="none"
              stroke="#623149"
              strokeWidth="12"
            />
            <path
              d={"M" + a + " -10V" + kingY * 4.2}
              stroke="#ffd381"
              strokeWidth="8"
              strokeDasharray="9 4"
              fill="none"
              className="rc-chain"
            />
            <circle cx={a} cy="23" r="22" fill="url(#rc-gold)" stroke="#6e2844" strokeWidth="5" />
            <circle cx={a} cy="23" r="10" fill="#523077" stroke="#9a4631" strokeWidth="4" />
          </g>
        ))}
        <g className="rc-lift" style={move(0, kingY * 4.2)}>
          <path d="M644 3H877L856 31H665Z" fill="url(#rc-gold)" stroke="#64303d" strokeWidth="4" />
          <rect
            x="632"
            y="-3"
            width="254"
            height="18"
            rx="8"
            fill="url(#rc-wood)"
            stroke="#782a45"
            strokeWidth="4"
          />
          {[656, 701, 747, 792, 837, 869].map((cx) => (
            <circle key={cx} cx={cx} cy="6" fill="#fff1a7" r="4" />
          ))}
        </g>
        {safe && (
          <g className="rc-spanning">
            {arch ? (
              ["#fa7972", "#ffc639", "#fffc9a", "#6affd7", "#7ec1ff", "#d294fc"].map((c, i) => (
                <path
                  key={i}
                  d={"M240 " + (274 + 6 * i) + "Q430 " + (151 + 6 * i) + " 661 " + (230 + i * 6)}
                  fill="none"
                  stroke={c}
                  strokeWidth="7"
                />
              ))
            ) : (
              <g transform="rotate(-5 240 275)">
                <rect x="231" y="271" width="429" height="18" fill={rungs ? "#2e1b49a3" : "#a05739"} />
                {Array.from({ length: 15 }, (_, i) => (
                  <rect
                    key={i}
                    x={237 + i * 28}
                    y="269"
                    width={rungs ? 9 : 25}
                    height="28"
                    rx="4"
                    fill="url(#rc-wood)"
                  />
                ))}
                <path d="M230 269H656M230 295H656" stroke="#ffde8a" strokeWidth="6" />
                {!rungs && (
                  <path d="M230 273V224Q405 284 652 222V267" stroke="#d8984a" fill="none" strokeWidth="7" />
                )}
              </g>
            )}
          </g>
        )}
        {n >= 1 && words[0] === "rain" && (
          <path
            d="M325 194L266 313M369 202L321 308M423 172L363 301M488 189L425 321M541 210L493 306"
            className="rc-rain"
            stroke="#9fedff"
            strokeWidth="6"
            strokeDasharray="15 14"
            strokeLinecap="round"
          />
        )}
        {n >= 1 && words[0] === "ice" && (
          <g className="rc-pop">
            {[275, 352, 412, 542].map((x, i) => (
              <path
                key={x}
                transform={"translate(" + x + " " + (345 - 20 * (i % 2)) + ")"}
                d="M0 0L-20 -33L2 -67L26 -40L29 -8Z"
                fill="#a2edffbc"
                stroke="white"
                strokeWidth="3"
              />
            ))}
          </g>
        )}
      </Panel>
      <div className="rc-king" style={pos(x, safe ? 63 : kingY)} data-home={safe} aria-label="King">
        <King safe={safe} />
      </div>
      <Panel front>
        <g style={move(0, kingY * 4.2)} className="rc-lift">
          <g className="rc-bars" data-open={unlocked}>
            <path d="M654 -66Q762 -32 866 -66" stroke="#48243a" strokeWidth="14" fill="none" />
            <path
              d="M654 -66Q762 -32 866 -66"
              stroke="#ffa93f"
              strokeDasharray="12 4"
              strokeWidth="9"
              fill="none"
            />
            <path d="M742 -39V-58a17 17 0 1 1 34 0V-39" stroke="#4a2240" strokeWidth="9" fill="none" />
            <rect
              x="731"
              y="-50"
              width="57"
              height="45"
              rx="10"
              fill="url(#rc-lock)"
              stroke="#762944"
              strokeWidth="4"
            />
            <circle cx="759" cy="-32" r="6.5" fill="#552045" />
            <path d="M759 -29v13" stroke="#552045" strokeWidth="6" />
          </g>
        </g>
      </Panel>
      {n > 0 && !safe && <Tool word={words[0]} x={40} y={40} w={10} extra="rc-cool" />}
      {lifted && !safe && (
        <Tool word={words[1]} x={61} y={19} w={6.5} extra={words[1] === "rope" ? "" : "rc-wheel"} />
      )}
      {unlocked && !safe && <Tool word={words[2]} x={76} y={63} w={7} />}
    </>
  );
}

function Harbor({ n, risk, words, greet }: Moment) {
  const home = n === 4,
    boat = n >= 3;
  const x = home ? 33 : boat ? 64 : 76;
  const y = home ? 71 : boat ? 62 : 68 + 4 * risk;
  const tide = 60 + 4 * n - risk * 18;
  return (
    <>
      <Panel>
        <defs>
          <Paint id="blue" colors={["#6cf2e9", "#11a4c8", "#295895", "#293767"]} />
          <Paint id="wet" colors={["#274773", "#67528d00"]} />
          <Paint id="ray" colors={["#fffaa9", "#ffeab066"]} horizontal />
        </defs>
        <rect width="1000" height="320" fill="url(#rc-wet)" className="rc-fade" opacity={!n ? 0.72 : 0} />
        <g className="rc-tide" style={move(0, tide * 4.2)} data-height={Math.round(tide)}>
          <g className="rc-surge">
            <path
              d="M-70 53 Q37 -35 120 15T312 18Q399 66 507 0Q573 -44 632 10Q718 79 802 -21Q922 -150 980 -12Q910 -60 922 2Q964 59 1080 0V258H-70Z"
              fill="url(#rc-blue)"
              stroke="#defeff"
              strokeWidth="8"
            />
            <path
              d="M803 4Q877 -114 949 -43M828 3L849 -16M151 45Q231 72 324 38M460 64Q560 -13 615 23"
              stroke="#c4fffa"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
            />
            {[0, 1, 2].map((i) => (
              <path
                key={i}
                transform={"translate(" + 18 * i + " " + (53 + i * 27) + ")"}
                d="M0 24Q66 -5 119 23T304 11T465 25T625 14T788 30T1001 18"
                stroke="#acffffc7"
                strokeWidth="5"
                fill="none"
                strokeDasharray="84 12 21 14"
              />
            ))}
            {Array.from({ length: 14 }, (_, i) => (
              <circle
                key={i}
                cx={820 + ((61 * i) % 195)}
                cy={-(i % 6) * 15}
                r={2 + (i % 4)}
                fill="#fff"
                className="rc-bubble"
                style={{ animationDelay: -i * 0.17 + "s" }}
              />
            ))}
          </g>
        </g>
        {!n && (
          <g className="rc-rain">
            {Array.from({ length: 34 }, (_, i) => (
              <path
                key={i}
                d={"M" + (130 + ((71 * i) % 970)) + " -70l-106 390"}
                stroke="#d0fafa"
                opacity={0.32 + 0.07 * (i % 5)}
                strokeWidth={1.3 + (i % 3)}
                strokeDasharray={"20 " + (28 + (i % 5) * 14)}
                strokeDashoffset={i * 71}
              />
            ))}
          </g>
        )}
        <Pier floor={299} />
        {n >= 2 && !home && (
          <g className="rc-beacon">
            <path d="M75 147L815 84L841 291Z" fill="url(#rc-ray)" />
            <circle cx="75" cy="147" r="11" fill="white" stroke="#ffde6b" strokeWidth="5" />
          </g>
        )}
        <g className="rc-fade" opacity={boat ? 0 : 1}>
          <g transform={"translate(758 " + y * 4.2 + ")"}>
            <ellipse rx="73" ry="17" fill="#fffcf4" stroke="#ba4823" strokeWidth="5" />
            <ellipse rx="50" ry="8.5" fill="#724945" />
            <path d="M-65 5L-42 2M65 5L42 2M-11 14h23" fill="none" stroke="#fe594f" strokeWidth="10" />
          </g>
        </g>
        <g className="rc-boat" style={move(boat ? (home ? 345 : 640) : 336, boat ? (home ? 297 : 260) : 296)}>
          <g className="rc-bob">
            {words[2] === "sail" && boat && (
              <>
                <path d="M83 -9V-192" stroke="#744348" strokeWidth="8" />
                <path d="M87 -182Q167 -82 143 -44L89 -50Z" fill="#fff3b1" stroke="#ac4560" strokeWidth="4" />
                <path d="M78 -171L41 -157L78 -140Z" fill="#f75768" />
              </>
            )}
            {words[2] === "raft" && boat ? (
              [0, 15, 30].map((i) => (
                <rect
                  key={i}
                  x="-114"
                  y={i - 5}
                  rx="9"
                  width="232"
                  height="17"
                  fill="url(#rc-wood)"
                  stroke="#602c2d"
                  strokeWidth="2"
                />
              ))
            ) : (
              <>
                <path
                  d="M-128 -14Q-100 43 -53 44L88 44L119 -6Z"
                  stroke="#58213c"
                  strokeWidth="4"
                  fill="#dc4856"
                />
                <path d="M-124 -10L120 -1" stroke="#fff6db" strokeWidth="12" strokeLinecap="round" />
                <path d="M-99 17L101 24" stroke="#ffb64a" strokeWidth="6" />
                {[-58, -9, 40, 80].map((cx) => (
                  <circle key={cx} cx={cx} cy="13" r="7" fill="#2a3a69" stroke="#ffe87b" strokeWidth="3" />
                ))}
              </>
            )}
          </g>
        </g>
      </Panel>
      {n > 0 && !home && <Tool x={57} y={29} word={words[0]} w={9} />}
      {n >= 2 && !home && <Tool x={26} y={39} word={words[1]} />}
      {home && <Tool x={42} y={61} word={words[3]} />}
      <Guide
        pet="puppy"
        x={x}
        y={y}
        size={14}
        extra={"rc-puppy " + (home ? "rc-joy" : "rc-float")}
        bubble={home ? "heart" : undefined}
        greet={() => greet("puppy")}
      />
    </>
  );
}

function Glacier({ n, risk, words, greet }: Moment) {
  const safe = n === 4,
    open = n >= 2;
  const x = safe ? 34 : 72;
  return (
    <>
      <Panel>
        <defs>
          <radialGradient id="rc-melt">
            <stop stopColor="#ffbf38" />
            <stop offset=".4" stopColor="#ffe9859c" />
            <stop offset="1" stopColor="#ffad4100" />
          </radialGradient>
          <Paint id="frost" colors={["#fafbff", "#8ceaff", "#538dde", "#6cccec"]} />
        </defs>
        <g className="rc-fade" opacity={n >= 1 ? 0.94 : 0}>
          <circle cx="550" cy="146" r="198" fill="url(#rc-melt)" />
        </g>
        <ellipse cx="720" cy="296" rx="167" ry="25" fill="#5c5dc162" />
        <g transform="translate(720 286)">
          {[-1, 1].map((k) => (
            <g key={k} transform={"scale(" + k + " 1)"}>
              <g
                className="rc-shards"
                style={move(open ? 119 : 0, open ? 84 : -45 * risk)}
                opacity={open ? 0.36 : 0.98}
              >
                <path
                  d="M82 10L75 -92L122 -172L142 -92L119 2Z"
                  stroke="#c5faff"
                  strokeWidth="4"
                  fill="url(#rc-frost)"
                />
                <path
                  d="M97 3L152 -92L182 -118L159 -28L138 16Z"
                  fill="url(#rc-frost)"
                  stroke="white"
                  strokeWidth="3"
                />
                <path d="M116 -157L103 -62L123 -95L111 0L88 -90Z" fill="#fff" opacity=".58" />
              </g>
            </g>
          ))}
          <g opacity={open ? 1 : 0} className="rc-fade">
            <path
              d="M-135 -3Q-54 -32 3 -15Q99 -36 142 -5L88 4Q10 -7 -39 6Z"
              fill="#98e4f3"
              stroke="white"
              strokeWidth="4"
            />
          </g>
        </g>
        <g className="rc-sled" style={move(x * 10, 285)} opacity={safe ? 1 : 0}>
          {words[3] !== "boots" && (
            <>
              <path
                d="M-101 -7Q-99 24 -62 23H87"
                stroke="#883a48"
                strokeWidth="6"
                fill="none"
                strokeLinecap="round"
              />
              <path d="M-51 0V22M55 0V22" stroke="#773e49" strokeWidth="6" />
              <rect
                x="-82"
                width="163"
                height="14"
                fill="url(#rc-wood)"
                y="-5"
                rx="7"
                stroke="#7f3636"
                strokeWidth="3"
              />
            </>
          )}
        </g>
      </Panel>
      <Guide
        pet="kitten"
        x={x}
        y={68}
        size={14}
        extra={safe ? "rc-joy" : "rc-cat"}
        bubble={safe ? "heart" : undefined}
        greet={() => greet("kitten")}
      />
      <Panel front>
        <g
          className="rc-crystal"
          data-open={open}
          style={{
            transform:
              "translate(720px,292px) scale(" + (open ? 0.24 : 0.9 + risk * 0.22 - (n ? 0.08 : 0)) + ")",
          }}
        >
          <path
            d="M-104 0L-125 -133L-89 -207L-16 -246L78 -226L124 -155L107 -8L-23 19Z"
            fill="#83ecff59"
            stroke="#d1ffff"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <path
            d="M-100 -62L-94 -175L-63 -189L-95 -133L-72 -34ZM-16 -242L78 -222L100 -178L-50 -195L-91 -202ZM106 -18L77 -131L122 -155ZM-70 3L-27 -26L59 -11L-21 15Z"
            fill="#efffff98"
          />
          <path
            d="M-58 -145L-34 -179M-59 -123L-32 -155M49 -38L76 -74"
            fill="none"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {n === 1 && (
            <path
              d="M-16 -246L-6 -207L-29 -173L14 -151L0 -111L25 -76L-27 -27L-20 17M23 -77L63 -86L80 -109L109 -99M-94 -148L-80 -182L-27 -173"
              fill="none"
              stroke="#fff"
              strokeWidth="6"
              strokeLinejoin="round"
              className="rc-line"
            />
          )}
        </g>
      </Panel>
      {n > 0 && !safe && <Tool x={51} y={34} word={words[0]} w={13} extra="rc-sun" />}
      {open && !safe && <Tool x={85} y={46} word={words[1]} w={8} />}
      {n >= 3 && <Tool x={x} y={65} word={words[2]} w={8} extra="rc-warm" />}
      {safe && <Tool x={46} y={63} word={words[3]} />}
    </>
  );
}

function Balloon({ n, risk, words, greet }: Moment) {
  const fixed = n >= 1,
    high = n >= 2,
    caught = n >= 3,
    landed = n === 4;
  const x = landed ? 35 : caught ? 56 : high ? 70 : 76 + risk * 4;
  const y = landed ? 79 : high ? 64 : 69 + risk * 12;
  const balloon = move(x * 10, y * 4.2);
  return (
    <>
      <Panel>
        <defs>
          <Paint id="silk" colors={["#a62163", "#ff4670", "#ff9885", "#f43566", "#8b1d58"]} horizontal />
          <Paint id="silk-light" colors={["#d87838", "#fff6ab", "#ffb953"]} horizontal />
          <pattern id="rc-weave" width="26" height="16" patternUnits="userSpaceOnUse">
            <rect width="26" height="16" fill="#af5c38" />
            <path d="M1 3h11M14 11h11M0 11h1M14 3h3" stroke="#ed9a4e" strokeWidth="5" />
          </pattern>
        </defs>
        {landed && (
          <g className="rc-pop">
            <path d="M164 320Q305 293 443 332L367 412L176 443Z" fill="#894457" />
            <ellipse cx="311" cy="331" rx="144" ry="24" fill="#7bbc38" stroke="#a9db4a" strokeWidth="6" />
            {Array.from({ length: 13 }, (_, i) => (
              <circle
                fill={i % 2 ? "#fffaaa" : "#ff8bca"}
                key={i}
                cx={184 + 22 * i}
                cy={333 + 8 * Math.sin(i)}
                r={3 + (i % 4)}
              />
            ))}
          </g>
        )}
        <g style={balloon} className="rc-balloon" data-fixed={fixed} data-caught={caught}>
          <g className="rc-sway">
            <path
              d="M-74 -147L-54 8H53L74 -147M-28 -137L-28 7M28 -137L28 7"
              fill="none"
              stroke="#774059"
              strokeWidth="5"
            />
            <path
              fill="url(#rc-silk)"
              stroke="#8e294c"
              strokeWidth="4"
              d="M-55 -120C-155 -182 -91 -253 0 -253C91 -253 155 -182 55 -120Z"
            />
            <path
              fill="url(#rc-silk-light)"
              d="M-55 -121C-110 -197 -69 -251 0 -251C-38 -239 -47 -180 -30 -120ZM55 -121C110 -197 69 -251 0 -251C38 -239 47 -180 30 -120Z"
            />
            <path fill="#fff" opacity=".6" d="M-86 -195Q-84 -224 -37 -238Q-67 -219 -74 -196Z" />
            <path
              d="M-96 -176Q-75 -150 -48 -151Q-9 -104 27 -145Q61 -133 99 -177"
              stroke="#fff1a8"
              strokeWidth="5"
              fill="none"
            />
            <path d="M-57 -127H58V-111H-57Z" fill="url(#rc-gold)" stroke="#984334" strokeWidth="3" />
            {!fixed && (
              <g>
                <path
                  fill="#482045"
                  stroke="#ffcf8c"
                  strokeWidth="4"
                  d="M-55 -202L-31 -217L-35 -193L-21 -185L-50 -169L-44 -189Z"
                />
                <path
                  d="M-49 -182l-86 4M-51 -195l-87 -23M-49 -188l-103 -11"
                  stroke="#fff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity=".9"
                  className="rc-leak"
                />
              </g>
            )}
          </g>
        </g>
        {caught && (
          <path
            d={"M223 248Q358 369 " + (x * 10 - 37) + " " + (y * 4.2 - 10)}
            className="rc-line"
            fill="none"
            stroke="#ffe385"
            strokeWidth="6"
          />
        )}
      </Panel>
      <Guide
        pet="bunny"
        x={x}
        y={y}
        size={11}
        extra={landed ? "rc-joy" : "rc-float"}
        bubble={landed ? "heart" : undefined}
        greet={() => greet("bunny")}
      />
      <Panel front>
        <g style={balloon} className="rc-balloon">
          <path d="M-62 -19L-45 31H44L62 -19Z" stroke="#71313c" strokeWidth="4" fill="url(#rc-weave)" />
          <rect
            x="-69"
            y="-25"
            width="138"
            height="15"
            rx="6"
            stroke="#8e3b32"
            strokeWidth="3"
            fill="url(#rc-wood)"
          />
          <path d="M-60 -12Q-31 17 0 -11Q30 17 60 -12" stroke="#ffedb5" strokeWidth="5" fill="none" />
          <path
            d="M0 -17L5 -6L17 -5L8 3L11 15L0 9L-11 15L-8 3L-17 -5L-5 -6Z"
            fill="#ffdd54"
            stroke="#b15330"
            strokeWidth="3"
          />
        </g>
      </Panel>
      {fixed && <Tool x={x - 4} y={y - 46} word={words[0]} w={6} extra="rc-plug" />}
      {high && !landed && <Tool x={x + 12} y={y - 40} word={words[1]} w={10} />}
      {caught && !landed && <Tool x={x - 8} y={y + 1} word={words[2]} w={8} />}
      {landed && <Tool x={46} y={71} word={words[3]} w={10} />}
    </>
  );
}

function Hedge({
  x,
  y,
  w,
  h,
  bloom = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  bloom?: boolean;
}) {
  const count = Math.max(1, Math.round(w / 32));
  return (
    <g className="rc-thorns" style={move(x, y)}>
      <rect x="0" y="0" width={w} height={h} rx="15" fill="url(#rc-hedge)" stroke="#14373d" strokeWidth="3" />
      <path
        d={"M0 4q" + w / 2 + " -21 " + w + " 0"}
        stroke="#97c746"
        strokeWidth="11"
        fill="none"
        strokeLinecap="round"
      />
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={"translate(" + ((i + 0.5) * w) / count + " " + (5 + 3 * Math.cos(i * 2)) + ")"}>
          <path d="M0 10Q-27 -18 -4 -19L1 -2Q26 -26 15 -2Z" fill={i % 2 ? "#64bf68" : "#8ad462"} />
          <path d="M0 24l-6 -8q-15 1 -5 9Z" fill="#33764b" />
          {(bloom || i % 2 === 0) && (
            <g className="rc-pop">
              <circle cy="5" r={bloom ? 11 : 7} fill={i % 2 ? "#ff83ba" : "#e64689"} />
              <circle cy="5" r={bloom ? 7 : 4} stroke="#ffcf9b" strokeWidth="3" fill="#db276a" />
            </g>
          )}
        </g>
      ))}
    </g>
  );
}
function Hedges({ n, risk, words, greet }: Moment) {
  const lit = n >= 2,
    unlocked = n >= 3,
    safe = n === 4;
  const narrowing = risk * 50;
  return (
    <>
      <Panel>
        <defs>
          <Paint id="hedge" colors={["#39823e", "#134745", "#102645"]} />
          <radialGradient id="rc-moonlight">
            <stop stopColor="#ffffce" stopOpacity=".86" />
            <stop offset="1" stopColor="#fff8be00" />
          </radialGradient>
        </defs>
        <rect
          className="rc-fade"
          width="1000"
          height="420"
          fill="#090342"
          opacity={lit ? 0 : 0.29 + risk * 0.34}
        />
        {lit && <circle cx="608" cy="98" r="200" fill="url(#rc-moonlight)" />}
        <Hedge x={346} y={221 + narrowing} w={219} h={43} bloom={lit} />
        <Hedge x={507} y={173} w={111} h={57} bloom={lit} />
        <Hedge x={927 - narrowing} y={209} w={164} h={87} bloom={lit} />
        <Hedge x={268} y={353 - narrowing * 0.6} w={362} h={70} bloom={unlocked} />
        {n > 0 && (
          <path
            d="M218 301 Q240 216 298 226L298 298L623 298Q701 285 767 277"
            className="rc-line"
            stroke={lit ? "#fff8ba" : "#f8cd73"}
            strokeWidth="8"
            strokeDasharray="12 12"
            strokeLinecap="round"
            fill="none"
          />
        )}
        <g className="rc-fade" opacity={lit ? 1 : 0}>
          {Array.from({ length: 20 }, (_, i) => (
            <circle
              key={i}
              cx={228 + ((117 * i) % 589)}
              cy={125 + ((43 * i) % 170)}
              r={2 + (i % 5)}
              fill="#fff593"
              className="rc-firefly"
              style={{ animationDelay: -i * 0.28 + "s" }}
            />
          ))}
        </g>
      </Panel>
      <Guide
        pet="unicorn"
        x={safe ? 34 : 76}
        y={safe ? 72 : 66}
        size={17}
        extra={safe ? "rc-joy" : "rc-unicorn"}
        bubble={safe ? "heart" : undefined}
        greet={() => greet("unicorn")}
      />
      <Panel front>
        <Hedge x={845} y={279 - narrowing * 0.45} w={193} h={91} bloom={unlocked} />
        <Hedge x={565} y={279 - narrowing * 0.45} w={96} h={91} bloom={unlocked} />
        <g className="rc-gate" style={move(unlocked ? 68 : 0, unlocked ? 14 : -narrowing * 0.6)}>
          {[-1, 1].map((side) => (
            <g key={side} transform={"translate(" + (753 + side * 99) + " 0) scale(" + -side + " 1)"}>
              <g className="rc-garden-door" data-open={unlocked}>
                <path
                  d="M0 318V226Q51 223 98 181V319Z"
                  fill={words[2] === "door" ? "#6f3542ad" : "#241a552b"}
                  stroke="#683147"
                  strokeWidth="6"
                />
                {[18, 39, 60, 81].map((x) => (
                  <path d={"M" + x + " 316V" + (221 - x * 0.28)} key={x} stroke="#f7b441" strokeWidth="5" />
                ))}
                <path
                  d="M0 315H96V187Q55 224 0 228M0 273Q60 319 77 261Q69 238 46 256Q37 275 61 273M4 318V218"
                  stroke="#ffd473"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="93" cy="262" r="9" fill="#fffcaf" stroke="#bb6723" strokeWidth="3" />
              </g>
              <rect
                x="-12"
                y="187"
                width="24"
                height="151"
                rx="6"
                fill="url(#rc-gold)"
                stroke="#784232"
                strokeWidth="3"
              />
              <path d="M0 200L-17 179L0 152L17 179Z" fill="#ffdf64" stroke="#c06038" strokeWidth="5" />
              <path d="M0 188L-8 178L0 164L8 178Z" fill={lit ? "#fffaca" : "#ec6558"} />
            </g>
          ))}
        </g>
      </Panel>
      {n > 0 && !safe && <Tool x={35} y={44} word={words[0]} w={9} />}
      {lit && !safe && <Tool x={60} y={27} word={words[1]} w={8.5} extra="rc-sun" />}
      {unlocked && !safe && <Tool x={72} y={44} word={words[2]} w={8} />}
      {safe && <Tool x={24} y={27} word={words[3]} w={7} />}
    </>
  );
}

function Rails({ x, w }: { x: number; w: number }) {
  const count = Math.max(1, Math.round(w / 63));
  return (
    <g transform={"translate(" + x + " 260)"}>
      <rect y="9" width={w} height="34" fill="#481f46" stroke="#301a41" strokeWidth="3" />
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={"translate(" + (i * w) / count + " 0)"}>
          <path
            d={"M1 40L" + w / count / 2 + " 11L" + (w / count - 1) + " 40"}
            stroke="#b77246"
            strokeWidth="8"
            fill="none"
          />
          <circle cx={w / count / 2} cy="18" r="4" fill="#ffcf87" />
        </g>
      ))}
      <rect y="6" width={w} height="9" fill="url(#rc-wood)" rx="3" />
      <rect y="0" width={w} height="7" rx="3" fill="#fff1b9" stroke="#7c4252" strokeWidth="2" />
      <rect y="39" width={w} height="7" rx="3" fill="#b8724b" />
    </g>
  );
}
function Train({ n, risk, words, dragon, r }: Moment) {
  const fixed = n >= 2,
    stopped = n >= 3,
    home = n === 4;
  const x = stopped ? 468 : fixed ? 707 - risk * 58 : 834 - risk * 116 - n * 12;
  return (
    <>
      <Panel>
        <defs>
          <Paint id="steel" colors={["#57bec3", "#086977", "#143552", "#18818d"]} />
          <Paint id="ruby" colors={["#ff955c", "#d43355", "#842140"]} />
          <radialGradient id="rc-lamp">
            <stop stopColor="white" />
            <stop offset=".6" stopColor="#ffea89" />
            <stop offset="1" stopColor="#ef8533" />
          </radialGradient>
        </defs>
        {[194, 733, 965].map((x, i) => (
          <g transform={"translate(" + x + " 300)"} key={i}>
            <path
              d="M-53 0Q-21 58 -32 128H34Q19 41 51 0Z"
              fill="url(#rc-stone)"
              stroke="#2b1f46"
              strokeWidth="5"
            />
            <path d="M-21 0V127M16 0V126" fill="none" stroke="#a57375" opacity=".4" strokeWidth="9" />
          </g>
        ))}
        <Rails x={-1} w={345} />
        <Rails x={564} w={440} />
        {fixed ? (
          <g className="rc-build">
            <Rails x={343} w={222} />
          </g>
        ) : (
          <g>
            <path
              d="M343 302L370 354L317 379M563 263L537 346L558 367"
              fill="none"
              stroke="#9c4e44"
              strokeWidth="7"
            />
            <path d="M347 270L377 286M558 272L531 307" stroke="#ffbc66" strokeWidth="8" />
            <path
              d="M397 239L426 211M490 239L457 211M443 217V174"
              stroke="#ffde55"
              strokeWidth="8"
              strokeLinecap="round"
              className="rc-flicker"
            />
          </g>
        )}
        <g className="rc-signal">
          <path d="M289 262V129" fill="none" stroke="#42304d" strokeWidth="15" />
          <rect
            x="264"
            y="104"
            width="50"
            height="86"
            rx="21"
            fill="#374061"
            stroke="#fac870"
            strokeWidth="4"
          />
          <circle
            cx="289"
            cy="129"
            r="16"
            fill={n ? "#ff5341" : "#6d414d"}
            stroke={n ? "#ffcd9c" : "#402d4d"}
            strokeWidth="4"
            className={n === 1 ? "rc-flicker" : ""}
          />
          <circle
            cx="289"
            cy="164"
            r="15"
            fill={!n ? "#56ffac" : "#375168"}
            stroke={!n ? "#c4ffee" : "#382847"}
            strokeWidth="4"
          />
        </g>
        <g className="rc-engine" style={move(x, 235)} data-braking={stopped}>
          <g className="rc-loco">
            {[1, 2, 3, 4].map((i) => (
              <circle
                className="rc-steam"
                key={i}
                cx="-96"
                cy="-130"
                r="11"
                fill="#ffe8cf"
                style={{ animationDelay: -i * 0.79 + "s" }}
              />
            ))}
            <path
              d="M-147 -46L-182 14H-120L-103 -28Z"
              stroke="#6d263c"
              strokeWidth="5"
              fill="url(#rc-ruby)"
            />
            <path d="M-154 10L-133 -20M-173 10L-146 -26" stroke="#fec262" strokeWidth="6" />
            <path
              d="M-114 -73L-124 -128H-69L-81 -73Z"
              fill="url(#rc-steel)"
              stroke="#1e253e"
              strokeWidth="4"
            />
            <rect
              x="-128"
              y="-135"
              width="64"
              height="17"
              rx="5"
              fill="url(#rc-gold)"
              stroke="#682f45"
              strokeWidth="3"
            />
            <rect
              x="-148"
              y="-93"
              width="184"
              height="84"
              rx="30"
              fill="url(#rc-steel)"
              stroke="#331d44"
              strokeWidth="5"
            />
            <path d="M-115 -94V-10M-103 -94V-10M-14 -94V-10" stroke="#ffc456" strokeWidth="7" />
            <path
              d="M1 -39V-168H154V-12H116V-143H23V-39Z"
              fill="url(#rc-ruby)"
              stroke="#631c44"
              strokeWidth="5"
            />
            <path
              d="M-13 -148Q-12 -179 68 -178H152Q162 -178 171 -149Z"
              fill="url(#rc-ruby)"
              stroke="#681f47"
              strokeWidth="5"
            />
            <rect x="-12" y="-153" width="185" height="9" rx="4.5" fill="url(#rc-gold)" />
            <rect
              x="-151"
              y="-30"
              width="326"
              height="31"
              rx="6"
              stroke="#582747"
              strokeWidth="4"
              fill="url(#rc-ruby)"
            />
            <rect
              x="4"
              y="-54"
              width="150"
              height="34"
              rx="8"
              stroke="#61223d"
              strokeWidth="4"
              fill="url(#rc-gold)"
            />
            <circle cx="-145" cy="-67" r="22" fill="url(#rc-lamp)" stroke="#85402a" strokeWidth="5" />
            <path d="M-164 -78L-268 -103V-13L-164 -58Z" fill="#fff3955e" />
            {[-105, -39, 44, 123].map((a, i) => (
              <g key={a} transform={"translate(" + a + " " + (i > 1 ? -11 : -3) + ")"}>
                <g className="rc-wheel">
                  <circle r={i > 1 ? 35 : 27} fill="#1d2340" stroke="#11172f" strokeWidth="5" />
                  <circle r="23" fill="#a8314b" stroke="#eaa54d" strokeWidth="4" />
                  <path d="M0 -22V22M-22 0H22M-15 -15L15 15M15 -15L-15 15" stroke="#ffd16d" strokeWidth="4" />
                  <circle r="8" fill="url(#rc-gold)" stroke="#974042" strokeWidth="3" />
                </g>
              </g>
            ))}
          </g>
        </g>
      </Panel>
      <button
        className="rc-driver"
        onClick={dragon}
        style={pos(home ? 32 : x / 10 + 7, home ? 62 : 44)}
        aria-label="Little engine driver"
      >
        <Dragon which={r.egg} />
      </button>
      {n > 0 && !home && <Tool x={37} y={39} word={words[0]} extra="rc-horn" />}
      {fixed && !home && <Tool x={46} y={67} word={words[1]} />}
      {stopped && !home && <Tool x={68} y={46} word={words[2]} w={9} />}
      {home && <Tool x={25} y={37} word={words[3]} />}
    </>
  );
}
type Signals = { r: Round; greet: Moment["greet"]; dragon: Moment["dragon"] };
const places = {
  cave: Cave,
  harbor: Harbor,
  glacier: Glacier,
  balloon: Balloon,
  hedges: Hedges,
  express: Train,
};
export function Rescue({ r, greet, dragon }: Signals) {
  const ch = world[r.index];
  const n = r.marks.length;
  const words = r.route.map((i) => ch.cards[i].word);
  const risk = n === 4 || r.assisted ? 0 : Math.max(0, Math.min(1, 1 - r.remaining / r.capacity));
  const Location = places[ch.id as keyof typeof places];
  const action = words[n - 1];
  return (
    <>
      <div className="q-scenery rc-scenery" style={{ backgroundImage: "url(/tales/" + ch.id + ".webp)" }} />
      <svg className="rc-colors" width="0" height="0" aria-hidden="true">
        <defs>
          <Paint id="wood" colors={["#fec474", "#be693d", "#813540"]} />
          <Paint id="stone" colors={["#b07794", "#673961", "#322149"]} />
          <Paint id="gold" colors={["#fff3bb", "#ffbe30", "#b45421"]} />
        </defs>
      </svg>
      <div
        className="rc-mission"
        data-rescue={ch.id}
        data-phase={n}
        data-risk={Math.round(100 * risk)}
        data-action={action}
        data-iced={r.frozen || undefined}
      >
        <Location {...{ r, n, words, risk, greet, dragon }} />
        {n > 0 && !done(r) && (
          <div key={n} className="rc-magic" aria-hidden="true">
            <Token word={action} />
            <Icon name="sparkle" size={34} />
            <Icon name="star" size={25} />
          </div>
        )}
      </div>
    </>
  );
}
function CrackedEgg({ wins }: { wins: number }) {
  return (
    <svg viewBox="0 0 86 88" aria-hidden="true">
      <defs>
        <radialGradient id="rc-shell" cx=".31" cy=".21" r=".86">
          <stop stopColor="#fffefb" />
          <stop offset=".5" stopColor="#ffe7a4" />
          <stop offset=".8" stopColor="#ffb0c7" />
          <stop offset="1" stopColor="#a367d4" />
        </radialGradient>
      </defs>
      <ellipse cx="44" cy="78" rx="31" ry="6" fill="#1c0c486b" />
      <path
        d="M43 5C21 5 8 39 9 57C9 89 77 89 77 57C78 38 65 5 43 5Z"
        fill="url(#rc-shell)"
        stroke="#fff9cf"
        strokeWidth="4"
      />
      <circle cx="46" cy="58" r="9" fill="#ac78ed" />
      <circle cx="68" cy="43" r="6" fill="#a581ed" />
      <circle cx="25" cy="39" r="7" fill="#f9a3ce" />
      <path d="M26 25L32 18" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      {[0, 1, 2, 3].slice(0, wins).map((i) => (
        <path
          key={i}
          d={
            [
              "M45 7L37 27L46 32L42 42",
              "M42 42L53 43L50 54L71 64",
              "M42 42L24 53L21 48L10 54",
              "M43 42L42 60L28 70L35 79",
            ][i]
          }
          fill="none"
          stroke="#774084"
          strokeLinejoin="round"
          strokeWidth="4"
        />
      ))}
    </svg>
  );
}
export function Hatch({
  r,
  dragon,
  hearts,
  full,
}: Pick<Signals, "r" | "dragon"> & { hearts?: number[]; full: boolean }) {
  const wins = r.marks.filter((m) => !!m.reply).length;
  const reward = heartReward(r);
  const [show, reveal] = useState(false);
  const obtained = done(r) && wins > 0 && r.egg !== undefined;
  useEffect(() => {
    if (!obtained) {
      reveal(false);
      return;
    }
    const timer = window.setTimeout(() => reveal(true), 700);
    return () => window.clearTimeout(timer);
  }, [obtained]);
  if (r.egg === undefined || (done(r) && !wins)) return null;
  const earned = hearts?.[r.egg] ?? 0;
  const grew = dragonLevel(earned) > dragonLevel(earned - reward);
  if (obtained && show)
    return (
      <button aria-label={"Meet " + dragonNames[r.egg]} className="rc-newborn" onClick={dragon}>
        <Dragon which={r.egg} hearts={earned} />
        <strong>
          {dragonNames[r.egg]}{" "}
          <span>
            +{reward}
            <Icon name="heart" size={18} />
          </span>
        </strong>
        {grew && <b className="rc-bonus">Level up!</b>}
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ rotate: 45 * i + "deg" }} />
        ))}
      </button>
    );
  if (full && !r.hatched)
    return (
      <div key={wins} className="rc-hearts" aria-label={reward + " dragon hearts"}>
        {r.berry && <strong>×2</strong>}
        {[0, 1, 2, 3].map((i) => (
          <span data-filled={i < wins} key={i}>
            <Icon name="heart" size={22} />
          </span>
        ))}
      </div>
    );
  return (
    <div
      key={wins}
      data-hatching={obtained}
      data-wins={wins}
      className="rc-egg"
      role="img"
      aria-label={wins ? "A dragon is hatching" : "Earn a star to hatch a dragon"}
    >
      <CrackedEgg wins={wins} />
      <Icon name="star" size={17} />
    </div>
  );
}
