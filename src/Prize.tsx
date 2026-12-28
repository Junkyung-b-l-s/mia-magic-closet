import { useLayoutEffect, useRef } from "react";
import "./prize.css";

function Jewel() {
  return (
    <svg viewBox="0 0 100 100" className="star-gem" aria-hidden="true">
      <path
        d="M50 5 Q54 5 65 31 L94 35 Q99 36 95 42 L74 61 L79 90 Q79 97 71 93 L50 81 L25 94 Q19 96 20 89 L25 61 5 41 Q0 36 7 35 L35 31 Q47 4 50 5Z"
        fill="#ffbf14"
        stroke="#fff9d0"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M50 6 L50 50 36 32Z M5 37 50 50 26 60Z M22 92 50 50 50 79Z M77 92 50 50 74 60Z M94 37 50 50 64 32Z"
        fill="#ffeb67"
      />
      <path d="M50 79 50 51 77 92Z M26 60 50 50 22 92Z M75 60 50 50 94 37Z" fill="#f2920c" />
      <path d="M50 9 54 22 50 45 39 33Z M10 38 36 34 46 47Z" fill="#fffaca" />
      <path d="M58 38Q61 47 69 47Q60 48 58 57Q57 48 48 47Q56 47 58 38Z" fill="white" />
    </svg>
  );
}

const point = (x: number, y: number, scale = 1, rotate = 0) =>
  "translate(-50%,-50%) translate(" + x + "px," + y + "px) scale(" + scale + ") rotate(" + rotate + "deg)";
export function Prize({ count, closet = false }: { count: number; closet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const start = document
      .querySelector(closet ? "dialog.closet .mirror" : ".world, .quest-stage")
      ?.getBoundingClientRect();
    const wallet = document.querySelector(closet ? "dialog.closet .closet-voice .coin" : ".wallet .coin");
    if (!start || !wallet) return;
    const end = wallet.getBoundingClientRect();
    const cx = start.left + start.width * 0.5,
      cy = start.top + start.height * 0.59;
    const size = Math.min(closet ? 84 : 134, Math.max(56, Math.min(start.width, start.height) * 0.285));
    const dx = end.left + end.width * 0.28 - cx,
      dy = end.top + end.height * 0.5 - cy;
    box.style.left = cx + "px";
    box.style.top = cy + "px";
    box.style.fontSize = size + "px";
    const animations: Animation[] = [];
    const run = (el: Element, frames: Keyframe[], duration: number, delay = 0, easing = "linear") => {
      const motion = el.animate(frames, { duration, delay, fill: "both", easing });
      animations.push(motion);
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stars = Array.from(box.querySelectorAll(".flying-gem"));
    stars.forEach((el, i) => {
      const x = (i - (count - 1) / 2) * size * 0.86,
        y = count === 1 ? 0 : count === 3 && i === 1 ? -size * 0.38 : -size * 0.08;
      const angle = count === 3 ? (i - 1) * 14 : i === 1 ? 10 : -10;
      if (reduce) {
        const transform = point(x, y, 0.82, angle);
        run(
          el,
          [
            { transform, opacity: 1, offset: 0 },
            { transform, opacity: 1, offset: 0.83 },
            { transform, opacity: 0 },
          ],
          1200,
        );
        return;
      }
      const bend = Math.min(start.height * 0.4, 150);
      run(
        el,
        [
          { transform: point(0, 22, 0.07, -110), opacity: 0, offset: 0 },
          { transform: point(x, y, 1.16, angle), opacity: 1, offset: 0.25 },
          { transform: point(x, y, 0.95, angle - 3), offset: 0.36 },
          { transform: point(x, y - 10, 1, angle), offset: 0.5 },
          {
            transform: point(x + (dx - x) * 0.14, y + (dy - y) * 0.42 - bend * 0.34, 0.84, 50),
            offset: 0.65,
          },
          {
            transform: point(x + (dx - x) * 0.55, y + (dy - y) * 0.82 - bend * 0.33, 0.59, 156),
            offset: 0.83,
          },
          { transform: point(dx, dy, 22 / size, 290), opacity: 1, offset: 0.96 },
          { transform: point(dx, dy, 10 / size, 335), opacity: 0 },
        ],
        850,
        78 * i,
      );
    });
    run(
      box.querySelector(".prize-total")!,
      [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.71 }, { opacity: 0 }],
      1060,
    );
    if (!reduce) {
      run(
        box.querySelector(".sun-dust")!,
        [
          { opacity: 0, transform: point(0, 0, 0.1) },
          { opacity: 1, offset: 0.29 },
          { opacity: 0, transform: point(0, 0, 1.24, 43) },
        ],
        930,
      );
      box.querySelectorAll(".prize-spark").forEach((el, i) => {
        const theta = i * 2.4;
        const radius = size * (0.94 + (i % 7) * 0.177);
        const x = Math.cos(theta) * radius,
          y = Math.sin(theta) * radius;
        run(
          el,
          [
            { transform: point(0, 0, 0), opacity: 0 },
            { opacity: 1, offset: 0.2 },
            { transform: point(x * 0.77, y * 0.8, 1.13, 85), opacity: 1, offset: 0.61 },
            { transform: point(x, y + 26, 0.17, 206), opacity: 0 },
          ],
          630 + (i % 5) * 83,
          (i % 6) * 32,
          "ease-out",
        );
      });
      run(
        wallet,
        [
          { transform: "scale(1)" },
          { transform: "scale(1.55) rotate(-10deg)", filter: "drop-shadow(0 0 8px #ffb400)", offset: 0.29 },
          { transform: "scale(.96) rotate(4deg)", offset: 0.72 },
          { transform: "scale(1)" },
        ],
        406,
        787,
      );
      box.querySelectorAll(".coin-shard").forEach((el, i) => {
        const a = (i * Math.PI) / 5;
        run(
          el,
          [
            { transform: point(dx, dy, 0.2), opacity: 0 },
            { opacity: 1, offset: 0.24 },
            { transform: point(dx + Math.cos(a) * 46, dy + Math.sin(a) * 46, 0.93, 120), opacity: 0 },
          ],
          400,
          788 + 12 * (i % 3),
        );
      });
    }
    const hide = setTimeout(() => {
      box.hidden = true;
    }, 1270);
    return () => {
      clearTimeout(hide);
      animations.forEach((a) => a.cancel());
    };
  }, [count, closet]);
  return (
    <div className="prize" ref={ref} aria-hidden="true">
      <i className="sun-dust" />
      {Array.from({ length: 26 }, (_, i) => (
        <i className="prize-spark" key={i} />
      ))}
      {Array.from({ length: count }, (_, i) => (
        <span className="flying-gem" key={i}>
          <Jewel />
        </span>
      ))}
      <b className="prize-total">+{count}</b>
      {Array.from({ length: 10 }, (_, i) => (
        <i className="coin-shard" key={i} />
      ))}
    </div>
  );
}
