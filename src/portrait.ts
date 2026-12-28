import { createContext } from "react";
export const Face = createContext<string | undefined>(undefined);
export const cutoutStyle = { left: "44.921875%", top: "9.309896%", width: "10.9375%", height: "9.765625%" };

export type Point = { x: number; y: number };
export type Pose = { x: number; y: number; angle: number; sx: number; sy: number };
export type Adjust = { x: number; y: number; rotate: number; zoom: number };
export const initial: Adjust = { x: 0, y: 0, rotate: 0, zoom: 1 };
export function guide(side: number): Pose {
  return { x: side * 0.5, y: side * 0.453, sx: 45 / (side * 0.216), sy: 45 / (side * 0.216), angle: 0 };
}
/** Map the two eyes and mouth onto the painted head, in the artwork's 1024x1536 space. */
export function align(points: Point[], side: number) {
  if (points.length < 4) return guide(side);
  const [a, b] = points.slice(0, 2).sort((a, b) => a.x - b.x);
  const mouth = points[3];
  const x = (a.x + b.x) * 0.5,
    y = (a.y + b.y) * 0.5;
  const gap = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const drop = Math.cos(angle) * (mouth.y - y) - Math.sin(angle) * (mouth.x - x);
  if (![gap, drop, angle].every(Number.isFinite) || gap < side * 0.043 || drop < side * 0.027)
    return guide(side);
  const sx = 44 / gap;
  const sy = Math.min(sx * 1.18, Math.max(sx * 0.85, 44 / drop));
  return { x, y, sx, sy, angle };
}

/** Do not paste a rectangle across the painted eyes if part of the face is outside the frame. */
export function insideFrame(pose: Pose, width: number) {
  const cos = Math.cos(pose.angle),
    sin = Math.sin(pose.angle);
  return [
    [-46, 0],
    [46, 0],
    [0, -52],
    [0, 68],
    [-36, 34],
    [36, 34],
  ].every(([x, y]) => {
    const u = pose.x + (x * cos) / pose.sx - (y * sin) / pose.sy;
    const v = pose.y + (x * sin) / pose.sx + (y * cos) / pose.sy;
    return u >= 0 && u < width && v >= 0 && v < width;
  });
}

/** One frozen mirror image. Never serialize or store the camera frame. */
export function freeze(video: HTMLVideoElement) {
  const side = Math.min(video.videoWidth, video.videoHeight);
  if (!side) throw Error("not ready");
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(840, side);
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(
    video,
    (video.videoWidth - side) / 2,
    (video.videoHeight - side) / 2,
    side,
    side,
    0,
    0,
    c.width,
    c.height,
  );
  return c;
}

const ratio = 3,
  w = 112 * ratio,
  h = 150 * ratio;
let mask: HTMLCanvasElement | undefined;
function feather() {
  if (mask) return mask;
  mask = document.createElement("canvas");
  mask.width = w;
  mask.height = h;
  const pen = mask.getContext("2d")!;
  // Concentric contours give a soft edge even in WebViews without CanvasFilter.
  const path = new Path2D(
    "M9 71 C19 51 32 46 35 25 C44 9 60 6 73 23 C80 36 88 49 104 61 C103 110 84 134 57 142 C29 137 10 111 9 71Z",
  );
  pen.translate(56 * ratio, 74 * ratio);
  for (let i = 0; i < 30; i++) {
    const s = ratio * (1.056 - i * 0.0108);
    pen.save();
    pen.scale(s, s);
    pen.translate(-56, -74);
    pen.globalAlpha = Math.min(1, (i + 1) ** 2 * 0.0018);
    pen.fill(path);
    pen.restore();
  }
  return mask;
}

export function composite(source: HTMLCanvasElement, pose: Pose, adjust: Adjust) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const pen = c.getContext("2d")!;
  pen.save();
  pen.scale(ratio, ratio);
  pen.translate(56 + adjust.x, 67 + adjust.y);
  pen.rotate((adjust.rotate * Math.PI) / 180);
  pen.scale(pose.sx * adjust.zoom, pose.sy * adjust.zoom);
  pen.rotate(-pose.angle);
  pen.translate(-pose.x, -pose.y);
  pen.filter = "brightness(1.035) saturate(1.07)";
  pen.drawImage(source, 0, 0);
  pen.restore();
  pen.globalCompositeOperation = "source-atop";
  const warm = pen.createRadialGradient(
    56 * ratio,
    72 * ratio,
    22 * ratio,
    56 * ratio,
    72 * ratio,
    69 * ratio,
  );
  warm.addColorStop(0, "#ffb7880b");
  warm.addColorStop(1, "#ffb5834b");
  pen.fillStyle = warm;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = "destination-in";
  pen.drawImage(feather(), 0, 0);
  return c;
}
