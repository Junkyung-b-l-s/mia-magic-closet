import { colors, isSpec, motifs, type Spec } from "./design";

// Motifs use the same platform glyphs as the maker's picker. No fonts are downloaded.
export const emblems = [
  "⭐", "💗", "🌸", "🦋", "🌙", "💎", "❄️", "🎀", "🦄",
  "🌹", "🫧", "☁️", "🐚", "🍒", "🐱", "🐰", "🌈", "🐉",
];
const scenery: Record<string, string> = {
  castle: "places/place-castle", beach: "places/place-beach", garden: "places/place-garden",
  forest: "tales/hedges", palace: "places/place-snow", sky: "places/place-rainbow",
  ocean: "tales/harbor", ballroom: "places/place-ballroom", mountain: "tales/glacier",
  waterfall: "tales/river", space: "tales/moon", meadow: "tales/bloom",
};

type Pen = CanvasRenderingContext2D;
function satin(p: Pen, spec: Spec) {
  const gradient = p.createLinearGradient(0, 0, p.canvas.width, p.canvas.height);
  const color = colors[spec.color as keyof typeof colors];
  const stops = spec.color === "rainbow"
    ? ["#fe9aaf", "#ffd582", "#98efc1", "#88d3ff", "#bc98ff", "#f7aad8"]
    : [color, color, "#fff3e5", color, color];
  stops.forEach((value,i) => gradient.addColorStop(i/(stops.length-1),value));
  return gradient;
}

function stamp(p: Pen, spec: Spec, x: number, y: number, size: number, tilt = 0) {
  p.save();
  p.translate(x,y);
  p.rotate(tilt);
  p.shadowColor = "#4c204760";
  p.shadowBlur = size / 14;
  p.shadowOffsetY = size / 22;
  p.font = size + 'px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif';
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.fillStyle = "white";
  p.fillText(emblems[motifs.indexOf(spec.motif)], 0, 0);
  p.restore();
}

function bead(p: Pen,x: number,y: number,r: number,ink: string | CanvasGradient) {
  p.beginPath();
  p.arc(x,y,r,0,Math.PI*2);
  p.fillStyle = ink;
  p.fill();
  p.lineWidth = Math.max(1,r*.1);
  p.strokeStyle = "#ffebac";
  p.stroke();
  p.beginPath();
  p.arc(x-r*.27,y-r*.32,r*.25,0,Math.PI*2);
  p.fillStyle = "#ffffffaa";
  p.fill();
}

function jewel(p: Pen,spec: Spec) {
  const fill = satin(p,spec);
  const enamel = (path: string) => {
    const shape = new Path2D(path);
    p.fillStyle = fill;
    p.fill(shape);
    p.lineJoin = "round";
    p.strokeStyle = "#9f5a30";
    p.lineWidth = 9;
    p.stroke(shape);
    p.strokeStyle = "#ffedac";
    p.lineWidth = 5;
    p.stroke(shape);
  };
  if (spec.slot === "crown") {
    enamel("M36 180 L154 266 256 104 358 266 476 180 438 371 Q256 429 74 371Z");
    enamel("M66 332 Q256 387 446 332 L438 375 Q256 431 74 375Z");
    for(const [x,y] of [[36,180],[154,254],[256,104],[358,254],[476,180]]) bead(p,x,y,21,fill);
    for(const x of [120,256,392]) stamp(p,spec,x,x===256?269:305,x===256?100:56);
  } else if (spec.slot === "wand") {
    p.translate(256,256);
    p.rotate(.21);
    p.translate(-256,-256);
    enamel("M241 116 L271 116 263 484 Q256 496 249 484Z");
    for(let y=204; y<469; y+=33) bead(p,256,y,8,fill);
    for(let i=0;i<8;i++) bead(p,256+74*Math.cos(i*Math.PI/4),103+74*Math.sin(i*Math.PI/4),21,fill);
    bead(p,256,103,69,fill);
    stamp(p,spec,256,105,86);
  } else if (spec.slot === "necklace") {
    for(let n=0;n<27;n++) {
      const t = n*Math.PI/26;
      bead(p,256-227*Math.cos(t),75+195*Math.sin(t),19+6*Math.sin(t),fill);
    }
    bead(p,256,356,91,fill);
    stamp(p,spec,256,352,126);
  } else {
    // Mirrored, veined wings with a clear middle behind the shoulders.
    for(const left of [false,true]) {
      p.save();
      if(left) { p.translate(512,0); p.scale(-1,1); }
      p.globalAlpha = .91;
      enamel("M260 267 C305 112 479 48 496 73 C503 154 461 230 349 266 C445 267 450 410 413 430 C314 426 260 306 260 267Z");
      p.strokeStyle = "#fff8d6";
      p.lineWidth = 4;
      for(const [x,y] of [[468,104],[440,193],[396,299],[394,396]]) {
        p.beginPath(); p.moveTo(265,267); p.quadraticCurveTo(346,253,x,y); p.stroke();
        bead(p,x,y,10,fill);
      }
      stamp(p,spec,383,186,72,-.45);
      stamp(p,spec,354,346,47,.38);
      p.restore();
    }
  }
}

export async function paintLocal(spec: Spec, signal: AbortSignal) {
  if(!isSpec(spec)) throw Error("invalid");
  signal.throwIfAborted();
  const page = document.createElement("canvas");
  const place = spec.slot === "place";
  page.width = place ? 960 : spec.slot === "dress" ? 768 : 512;
  page.height = place ? 1440 : page.width;
  const p = page.getContext("2d")!;
  if(place) {
    const art = new Image();
    art.src = "/" + scenery[spec.scene] + ".webp";
    await art.decode();
    signal.throwIfAborted();
    const scale = Math.max(page.width/art.width,page.height/art.height);
    const w = art.width*scale, h = art.height*scale;
    p.drawImage(art,(page.width-w)/2,(page.height-h)/2,w,h);
    p.globalAlpha = .38;
    p.fillStyle = satin(p,spec);
    p.fillRect(0,0,page.width,page.height);
    p.globalAlpha = 1;
    for (let n=0; n<9; n++) {
      const t = n/8;
      stamp(p,spec,65+830*t,65+84*Math.sin(t*Math.PI),55+15*(n%2), t-.5);
      stamp(p,spec,65+830*t,1380-70*Math.sin(t*Math.PI),65+10*(n%2), .5-t);
    }
  } else if(spec.slot === "dress") {
    p.fillStyle = satin(p,spec);
    p.fillRect(0,0,768,768);
    for(let row=0;row<6;row++) for(let col=0;col<6;col++) {
      const x = col * 128 + (row%2 ? 94 : 34), y = row * 128 + 64;
      stamp(p,spec,x,y,42,row%2 ? .17 : -.17);
      bead(p,x + (row%2 ? -64 : 64),y,5,"#fffcdd");
    }
  } else jewel(p,spec);
  return page;
}
