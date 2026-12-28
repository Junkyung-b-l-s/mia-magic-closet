import type { Spec } from "./design";
import { paintLocal } from "./print";

function surface(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true })!;
}
const clamp = (v: number, limit = 1) => Math.max(0, Math.min(v, limit));
async function load(src: string) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}

async function printOnGown(art: CanvasImageSource) {
  // Preserve the illustrated hair, skin and hands. Treat the original pink fabric as
  // the print area, using its light and shadow as a map of folds in the silk.
  const original = await load("/outfits/dress-pink.webp");
  const w = 768,
    h = 1152;
  const paint = surface(w, h);
  paint.drawImage(original, 0, 0, w, h);
  const pix = paint.getImageData(0, 0, w, h);
  const pattern = surface(w, w);
  pattern.drawImage(art, 0, 0, w, w);
  const ink = pattern.getImageData(0, 0, w, w).data;
  const d = pix.data;
  for (let y = 239; y < h; y++) {
    const skirt = clamp((y - 410) / 600);
    const gather = 0.52 + 0.45 * Math.sqrt(skirt);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const r = d[i],
        g = d[i + 1],
        b = d[i + 2];
      // The hot pink of the fabric has blue above green, unlike the warm portrait.
      const coverage = clamp((b - g + 3) / 15) * clamp((r - g + 6) / 19);
      if (!coverage) continue;
      const offset = x - w / 2;
      const u = offset / gather;
      const tx = Math.round(w / 2 + u + 4 * Math.sin(u / 24));
      const ty = Math.round((y - 395) * 0.96 - 38 * skirt * Math.pow(u / 380, 2));
      const j = (((ty + w * 2) % w) * w + ((tx + w * 2) % w)) * 4;
      const shade = clamp(0.95 + (g - 112) * 0.0038 + (r - 230) * 0.003, 1.32);
      const shine = clamp((g - 158) / 91) * 0.76;
      for (let k = 0; k < 3; k++) {
        const thread = ink[j + k] * shade;
        const value = thread * (1 - shine) + 250 * shine;
        d[i + k] = d[i + k] * (1 - coverage) + value * coverage;
      }
    }
  }
  paint.putImageData(pix, 0, 0);
  return paint.canvas;
}

export async function illustrate(spec: Spec, signal: AbortSignal) {
  const print = await paintLocal(spec, signal);
  const canvas = spec.slot === "dress" ? await printOnGown(print) : print;
  signal.throwIfAborted();
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => (out ? resolve(out) : reject(Error("encode"))), "image/webp", 0.91);
  });
}
