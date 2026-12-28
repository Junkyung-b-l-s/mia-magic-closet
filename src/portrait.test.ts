import { it, expect } from "vitest";
import { align, guide, insideFrame } from "./portrait";
it("uses the eyes even in a mirrored, slightly tilted shot", () => {
  const p = align(
    [
      { x: 310, y: 209 },
      { x: 220, y: 195 },
      { x: 263, y: 245 },
      { x: 255, y: 286 },
    ],
    500,
  );
  expect(p.x).toBe(265);
  expect(p.y).toBe(202);
  expect(p.angle).toBeCloseTo(0.154, 2);
  expect(p.sx).toBeCloseTo(0.483, 2);
  expect(p.sy).toBeCloseTo(0.518, 2);
});
it("does not magnify an invalid automatic detection", () => {
  expect(align(Array(5).fill({ x: 10, y: 30 }), 400)).toEqual(guide(400));
});
it("recognizes when the visible camera square cuts across either eye", () => {
  const neutral = guide(640);
  expect(insideFrame(neutral, 640)).toBe(true);
  expect(insideFrame({ ...neutral, x: 65 }, 640)).toBe(false);
  expect(insideFrame({ ...neutral, x: 605 }, 640)).toBe(false);
});

import { validCrop } from "./faceStore";

it("does not import a URL, foreign format or oversized legacy crop", () => {
  expect(validCrop("data:image/webp;base64,YWJjZA==")).toBe("data:image/webp;base64,YWJjZA==");
  expect(validCrop("data:image/png;base64,YWJjZA==")).toBe("data:image/png;base64,YWJjZA==");
  for (const src of [
    "data:image/svg+xml;base64,YWJjZA==",
    "https://example.org/photo.png",
    "data:image/png;base64," + "W".repeat(600000),
    null,
    0,
    {},
  ]) {
    expect(validCrop(src)).toBeUndefined();
  }
});
