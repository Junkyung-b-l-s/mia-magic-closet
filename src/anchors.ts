import type { Slot } from "./wardrobe";

/**
 * Where each accessory sits on the stage, in percent of the stage frame.
 * `x` is the horizontal center, `y` is the top edge, `w` is the width.
 * One set fits the hand-drawn princess and one fits the rendered pictures,
 * because every rendered dress uses the same pose and framing.
 */
export type Anchor = { x: number; y: number; w: number; rotate?: number; behind?: boolean };
export type AnchorSet = Partial<Record<Slot, Anchor>>;

export const DRAWN_ANCHORS: AnchorSet = {
  wings: { x: 50, y: 22, w: 96, behind: true },
  crown: { x: 50, y: 5, w: 26 },
  necklace: { x: 50, y: 36.5, w: 17 },
  wand: { x: 79, y: 40, w: 15, rotate: 14 },
  pet: { x: 17, y: 76, w: 28 },
};

/**
 * Measured on the 1024x1536 rendered dresses. Each accessory picture is a
 * square. Its center and side, in dress-picture pixels, are:
 * crown (515, 112, 160), necklace (520, 335, 84), wand (795, 625, 360),
 * wings (512, 425, 920), pet (160, 1340, 310).
 */
const square = (cx: number, cy: number, side: number, behind = false): Anchor => ({
  x: (cx / 1024) * 100,
  y: ((cy - side / 2) / 1536) * 100,
  w: (side / 1024) * 100,
  behind,
});

export const RENDERED_ANCHORS: AnchorSet = {
  wings: square(512, 425, 920, true),
  crown: square(515, 112, 160),
  necklace: square(520, 335, 84),
  wand: square(795, 625, 360),
  pet: square(160, 1340, 310),
};

/**
 * The rendered princess is drawn a little smaller than the frame, standing on
 * the ground line of the place picture, so the scenery shows above her.
 */
export const RENDERED_FIGURE = { scale: 0.8, originY: (1450 / 1536) * 100 };
