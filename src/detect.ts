import "@tensorflow/tfjs-backend-cpu";
import { ready } from "@tensorflow/tfjs-core";
import { load } from "@tensorflow-models/blazeface";
import { align, insideFrame } from "./portrait";

/** No CDN, WebGL or live tracking. Inspect one local still, discard coordinates after fitting. */
export async function detect(source: HTMLCanvasElement) {
  await ready();
  const detector = await load({
    modelUrl: new URL("/vision/model.json", location.href).href,
    maxFaces: 2,
    scoreThreshold: 0.67,
  });
  try {
    if (!source.width) return;
    const input = document.createElement("canvas");
    input.width = input.height = 240;
    input.getContext("2d")!.drawImage(source, 0, 0, 240, 240);
    const faces = await detector.estimateFaces(input, false, false, true);
    input.width = 0;
    if (faces.length > 1) return "many";
    const pts = faces[0]?.landmarks;
    if (!Array.isArray(pts) || !pts.length) return "empty";
    const pose = align(
      pts.map(([x, y]) => ({ x: (x * source.width) / 240, y: (y * source.height) / 240 })),
      source.width,
    );
    return insideFrame(pose, source.width) ? pose : "clipped";
  } finally {
    detector.dispose();
  }
}
