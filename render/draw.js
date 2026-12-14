// Sumi-e hall. Paper and splatter use a seeded generator so two loads match.
// The combat sim never reads this module.

import { createRng } from "../sim/rng.js";

const PAPER = "#EFE8D8";
const INK = "#1E1C1A";
const SOFT = "#4A4743";
const PALE = "#8C8780";
const MIST = "rgba(47, 74, 107, 0.18)";
const INDIGO = "#2F4A6B";
const VERM = "#A63A24";
const SMOKE_W = 60;
const SMOKE_H = 100;
let lane = { x: 58, w: 273, top: 30, h: 300 };

const SMOKE = {
  rin: "62,106,138",
  bou: "92,90,84",
  oki: "162,73,47",
  tai: "110,90,62",
  kou: "140,135,128",
};

export const YOKAI_H = {
  sumishizuku: 28,
  maihogo: 32,
  shimobai: 36,
  uroomote: 36,
  jinou: 52,
};

export function yokaiHeight(kind, hallH) {
  const base = YOKAI_H[kind] || 28;
  if (hallH < 260) return Math.max(24, Math.round(base * 0.85));
  return base;
}

let splatterShown = 0;
export function splatterCount() {
  return splatterShown;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const smoke = document.createElement("canvas");
  smoke.width = SMOKE_W;
  smoke.height = SMOKE_H;
  const smokeCtx = smoke.getContext("2d", { willReadFrequently: true });
  const blurBuf = new Uint8ClampedArray(SMOKE_W * SMOKE_H * 4);
  let paper = null;
  let view = { w: 540, h: 960, dpr: 1 };

  function resize() {
    const parent = canvas.parentElement;
    const cssW = Math.max(1, parent.clientWidth);
    const cssH = Math.max(1, parent.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view = { w: cssW, h: cssH, dpr };
    if (!paper || paper.width !== canvas.width) paper = makePaper(canvas.width, canvas.height);
  }

  function yPx(simY) {
    return lane.top + (Math.max(0, Math.min(100, simY)) / 100) * lane.h;
  }

  function draw(frame) {
    const { w, h, dpr } = view;
    lane = { x: w * 0.15, w: w * 0.7, top: 30, h: Math.max(40, h - 30 - 62), viewH: h };
    const reduced = frame.reduced;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (paper) ctx.drawImage(paper, 0, 0, w, h);
    else {
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, w, h);
    }
    drawHallScene(ctx);
    drawSoftBands(ctx, frame);
    brushRect(ctx, lane.x, lane.top, lane.w, lane.h);
    drawAltar(ctx, frame);
    for (const censer of frame.censers || []) drawCenser(ctx, censer, yPx(censer.y));

    const font = (px) => `${px}px "Shippori Mincho", serif`;
    ctx.font = font(14);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(frame.entranceLabel || "", lane.x + lane.w / 2, lane.top - 4);

    splatterShown = 0;
    const actors = (frame.actors || []).slice().sort((a, b) => a.y - b.y);
    for (const actor of actors) {
      const y = yPx(actor.y);
      const shown = drawYokai(ctx, actor, y, reduced, font);
      if (shown > splatterShown) splatterShown = shown;
    }

    if (frame.phaseNote) {
      ctx.fillStyle = VERM;
      ctx.font = font(16);
      ctx.textAlign = "center";
      ctx.fillText(frame.phaseNote, lane.x + lane.w / 2, lane.top + 28);
    }
  }

  function paintSmoke(frame, reduced) {
    const g = smokeCtx;
    if (reduced) g.clearRect(0, 0, SMOKE_W, SMOKE_H);
    else {
      g.globalCompositeOperation = "destination-in";
      g.fillStyle = "rgba(0,0,0,0.92)";
      g.fillRect(0, 0, SMOKE_W, SMOKE_H);
      g.globalCompositeOperation = "source-over";
    }
    for (const censer of frame.censers || []) {
      if (!censer.band) continue;
      const look = SMOKE[censer.band.sei] || SMOKE.rin;
      const age = censer.band.age || 0;
      let alpha = censer.band.kind === "okoshi" ? Math.max(0, 0.6 - age / 0.4 * 0.6) : 0.25;
      if (reduced) alpha = censer.band.kind === "okoshi" ? 0.35 : 0.25;
      const y0 = ((yPx(censer.y - censer.band.half) - lane.top) / lane.h) * SMOKE_H;
      const y1 = ((yPx(censer.y + censer.band.half) - lane.top) / lane.h) * SMOKE_H;
      const radius = Math.max(3, look.radius / 4);
      g.fillStyle = look.color;
      g.globalAlpha = alpha;
      for (let y = y0; y <= y1; y += radius * 1.4) {
        g.beginPath();
        g.arc(SMOKE_W / 2, y, radius, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    blur(g, blurBuf);
  }

  return { resize, draw };
}

function blur(ctx, tmp) {
  const image = ctx.getImageData(0, 0, SMOKE_W, SMOKE_H);
  const src = image.data;
  const w = SMOKE_W;
  const h = SMOKE_H;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        let n = 0;
        for (let k = -1; k <= 1; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= w) continue;
          sum += src[(y * w + xx) * 4 + c];
          n += 1;
        }
        tmp[(y * w + x) * 4 + c] = sum / n;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        let n = 0;
        for (let k = -1; k <= 1; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= h) continue;
          sum += tmp[(yy * w + x) * 4 + c];
          n += 1;
        }
        src[(y * w + x) * 4 + c] = sum / n;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

function makePaper(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(w, h);
  const data = image.data;
  const rng = createRng(0xa5e1);
  for (let i = 0; i < w * h; i++) {
    const n = rng.nextInt(13) - 6;
    data[i * 4] = 239 + n;
    data[i * 4 + 1] = 232 + n;
    data[i * 4 + 2] = 216 + n;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const fiber = createRng(0xf1be);
  const count = Math.round(90 * ((w * h) / (390 * 844)));
  ctx.strokeStyle = "#8C7F66";
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const x = fiber.nextInt(w);
    const y = fiber.nextInt(h);
    const len = 8 + fiber.nextInt(33);
    const ang = ((fiber.nextInt(31) - 15) * Math.PI) / 180;
    ctx.globalAlpha = 0.05 + fiber.nextInt(6) / 100;
    ctx.lineWidth = 0.6 + fiber.nextInt(7) / 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5 + 2, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function drawHallScene(ctx) {
  ctx.save();
  ctx.strokeStyle = "rgba(30,28,26,0.16)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const x = lane.x + (lane.w * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x, lane.top);
    ctx.lineTo(x, lane.top + lane.h);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(30,28,26,0.2)";
  for (let y = 8; y < lane.viewH; y += 14) {
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.lineTo(lane.x - 6, y);
    ctx.moveTo(lane.x + lane.w + 6, y);
    ctx.lineTo(lane.x + lane.w + lane.x - 4, y);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = 0.85;
  strokeBroken(ctx, lane.x, lane.top, lane.x, lane.top + lane.h, [0.4]);
  strokeBroken(ctx, lane.x + lane.w, lane.top, lane.x + lane.w, lane.top + lane.h, [0.55]);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  const gate = 22;
  ctx.beginPath();
  ctx.moveTo(lane.x + 8, 6);
  ctx.lineTo(lane.x + lane.w - 8, 6);
  ctx.moveTo(lane.x + 8, gate);
  ctx.lineTo(lane.x + lane.w - 8, gate);
  ctx.moveTo(lane.x + 16, 6);
  ctx.lineTo(lane.x + 16, lane.top);
  ctx.moveTo(lane.x + lane.w - 16, 6);
  ctx.lineTo(lane.x + lane.w - 16, lane.top);
  ctx.stroke();
  ctx.fillStyle = "rgba(47,74,107,0.08)";
  ctx.fillRect(lane.x, lane.top, lane.w, lane.h);
  ctx.restore();
}

function yAt(simY) {
  return lane.top + (Math.max(0, Math.min(100, simY)) / 100) * lane.h;
}

function drawSoftBands(ctx, frame) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(lane.x, lane.top, lane.w, lane.h);
  ctx.clip();
  ctx.filter = "blur(3px)";
  for (const censer of frame.censers || []) {
    if (!censer.band) continue;
    const y0 = yAt(censer.y - censer.band.half);
    const y1 = yAt(censer.y + censer.band.half);
    const rgb = SMOKE[censer.band.sei] || SMOKE.rin;
    const alpha = censer.burning ? 0.34 : 0.18;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.18, `rgba(${rgb},${alpha})`);
    g.addColorStop(0.82, `rgba(${rgb},${alpha})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(lane.x + 4, y0, lane.w - 8, Math.max(4, y1 - y0));
  }
  ctx.filter = "none";
  ctx.restore();
}

function brushRect(ctx, x, y, w, h) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  const gaps = [0.18, 0.62];
  strokeBroken(ctx, x, y, x + w, y, gaps);
  strokeBroken(ctx, x + w, y, x + w, y + h, [0.4]);
  strokeBroken(ctx, x + w, y + h, x, y + h, [0.22, 0.7]);
  strokeBroken(ctx, x, y + h, x, y, [0.55]);
}

function strokeBroken(ctx, x0, y0, x1, y1, gaps) {
  const parts = [0, ...gaps, 1].sort((a, b) => a - b);
  ctx.beginPath();
  for (let i = 0; i < parts.length - 1; i += 2) {
    const a = parts[i];
    const b = parts[i + 1];
    ctx.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a);
    ctx.lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
  }
  ctx.stroke();
}

function drawAltar(ctx, frame) {
  const frameY = lane.top + lane.h + 18;
  const frameH = Math.max(24, lane.viewH - frameY - 6);
  const x = lane.x + 18;
  const frameW = lane.w - 36;
  ctx.save();
  if (frame.altarFlash) {
    ctx.fillStyle = "rgba(47, 74, 107, 0.45)";
    ctx.fillRect(lane.x, frameY - 4, lane.w, frameH + 10);
  }
  ctx.strokeStyle = frame.altarFlash ? INDIGO : INK;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x, frameY, frameW, frameH);
  ctx.beginPath();
  ctx.moveTo(x + 18, frameY + 6);
  ctx.lineTo(x + 18, frameY + frameH - 6);
  ctx.moveTo(x + 28, frameY + 10);
  ctx.quadraticCurveTo(x + 40, frameY + 4, x + 34, frameY + frameH - 8);
  ctx.stroke();
  if (frame.kiDrop) {
    ctx.fillStyle = VERM;
    ctx.font = '16px "Shippori Mincho", serif';
    ctx.textBaseline = "bottom";
    ctx.fillText(frame.kiDrop, lane.x + lane.w / 2, frameY - 20);
  }
  ctx.restore();
}

function drawCenser(ctx, censer, y) {
  const left = censer.side === "right";
  const x = left ? lane.x + lane.w - 18 : lane.x + 4;
  ctx.fillStyle = censer.burning ? VERM : INK;
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x + 14, y - 8);
  ctx.lineTo(x + 12, y + 12);
  ctx.lineTo(x + 2, y + 12);
  ctx.stroke();
  if (censer.burning) {
    ctx.beginPath();
    ctx.arc(x + 7, y - 16, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawYokai(ctx, actor, y, reduced, font) {
  const shift = [0, -1, 1, -0.5, 0.5][(actor.uid || 0) % 5] * lane.w * 0.22;
  const x = lane.x + lane.w / 2 + shift;
  const h = yokaiHeight(actor.kind, lane.viewH);
  const bob = reduced ? 0 : Math.floor((actor.tick || 0) % 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 32, h / 32);
  ctx.globalAlpha = actor.fade == null ? 1 : Math.max(0.15, actor.fade);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.8;
  paintBody(ctx, actor.kind, actor.phase || 0, bob);
  ctx.restore();
  let drops = 0;
  if (actor.endKind === "purify" && actor.age > 0 && actor.age < 0.7) {
    drops = drawSplatter(ctx, x, y - h * 0.4, actor.uid || 1, actor.age, reduced);
  }
  if (actor.slow) {
    ctx.strokeStyle = "#6E5A3E";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4);
    ctx.lineTo(x + 10, y + 4);
    ctx.stroke();
  }
  if (actor.dmg) {
    ctx.fillStyle = VERM;
    ctx.font = font(14);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(actor.dmg, x, y - h * 0.7);
  }
  return drops;
}

function drawSplatter(ctx, x, y, uid, age, reduced) {
  const rng = createRng(((uid * 131) >>> 0) || 1);
  const n = 10 + rng.nextInt(5);
  ctx.save();
  ctx.fillStyle = INK;
  if (reduced) {
    ctx.globalAlpha = Math.max(0, 0.5 * (1 - age / 0.7));
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + age * 14, 6 + age * 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return 0;
  }
  let shown = 0;
  for (let i = 0; i < n; i++) {
    const ang = (rng.next() / 4294967296) * Math.PI * 2;
    const speed = 40 + rng.nextInt(71);
    const radius = 1 + rng.nextInt(3);
    const dist = Math.min(28, speed * age * Math.max(0, 1 - age * 1.1));
    if (dist < 0.4) continue;
    ctx.globalAlpha = Math.max(0, 0.85 * (1 - age / 0.6));
    ctx.beginPath();
    ctx.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, radius, 0, Math.PI * 2);
    ctx.fill();
    shown += 1;
  }
  ctx.globalAlpha = Math.max(0, 0.45 * (1 - age / 0.5));
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return shown;
}

function eye(ctx, x, y, r) {
  ctx.fillStyle = "#F7F4EC";
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.3, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function paintBody(ctx, kind, phase, bob) {
  const hop = bob ? (bob % 2 ? -3 : 2) : 0;
  ctx.save();
  if (kind === "maihogo") {
    ctx.rotate(((bob % 2 ? 1 : -1) * (bob ? 8 : 0) * Math.PI) / 180);
    ctx.fillStyle = "#F7F4EC";
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(10, -16);
    ctx.lineTo(14, -6);
    ctx.lineTo(8, 12);
    ctx.lineTo(-10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = SOFT;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-2, -2);
    ctx.moveTo(2, 2);
    ctx.lineTo(6, 4);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(-1, -4);
    ctx.moveTo(2, -6);
    ctx.lineTo(5, -4);
    ctx.moveTo(-2, 4);
    ctx.lineTo(4, 4);
    ctx.stroke();
  } else if (kind === "shimobai") {
    ctx.fillStyle = "#4A4743";
    ctx.strokeStyle = "#BEB8AE";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(-3, -14);
    ctx.quadraticCurveTo(0, -18, 4, -14);
    ctx.lineTo(5, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#F7F4EC";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.lineTo(0, -8);
    ctx.moveTo(1, -8);
    ctx.lineTo(4, -6);
    ctx.moveTo(-1, 2);
    ctx.lineTo(3, 2);
    ctx.stroke();
  } else if (kind === "uroomote") {
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.quadraticCurveTo(-14, 0, 0, -2);
    ctx.quadraticCurveTo(14, 0, 12, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F7F4EC";
    ctx.beginPath();
    ctx.ellipse(0, -10, 6, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#BEB8AE";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.quadraticCurveTo(-2, -13, -1, -12);
    ctx.moveTo(1, -12);
    ctx.quadraticCurveTo(2, -13, 3, -12);
    ctx.stroke();
  } else if (kind === "jinou") {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-16, 14);
    ctx.quadraticCurveTo(-18, -2, -4, -12);
    ctx.quadraticCurveTo(8, -16, 14, -2);
    ctx.lineTo(14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#F7F4EC";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-2, -3);
    ctx.moveTo(3, -4);
    ctx.lineTo(7, -3);
    ctx.stroke();
    ctx.fillStyle = "#C0462E";
    ctx.beginPath();
    ctx.arc(2, 2, phase ? 3.4 : 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (phase) {
      ctx.strokeStyle = "#C0462E";
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-2, 8);
      ctx.moveTo(4, -4);
      ctx.lineTo(10, 6);
      ctx.stroke();
    }
  } else {
    ctx.translate(0, hop);
    ctx.fillStyle = "#2F4A6B";
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(10, -4, 8, 4);
    ctx.lineTo(-8, 4);
    ctx.quadraticCurveTo(-10, -4, 0, -16);
    ctx.fill();
    eye(ctx, -3.2, -1, 1.6);
    eye(ctx, 3.2, -1, 1.6);
    ctx.strokeStyle = "#F7F4EC";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.quadraticCurveTo(0, 3.2, 2, 2);
    ctx.stroke();
  }
  ctx.restore();
}

function silhouette(ctx, kind, phase, bob) {
  const hop = bob ? (bob % 2 ? -3 : 2) : 0;
  ctx.beginPath();
  if (kind === "maihogo") {
    ctx.rotate(((bob % 2 ? 1 : -1) * (bob ? 8 : 0) * Math.PI) / 180);
    ctx.translate(0, -14);
    ctx.moveTo(-16, -6);
    ctx.quadraticCurveTo(-8, -12, 0, -4);
    ctx.quadraticCurveTo(6, 2, 14, -2);
    ctx.lineTo(10, 8);
    ctx.quadraticCurveTo(2, 4, -6, 10);
    ctx.lineTo(-14, 2);
    ctx.quadraticCurveTo(-18, -2, -16, -6);
    ctx.moveTo(8, -2);
    ctx.lineTo(16, 6);
  } else if (kind === "shimobai") {
    ctx.moveTo(-3, -32);
    ctx.lineTo(-4, 16);
    ctx.moveTo(2, -30);
    ctx.lineTo(3, 16);
    ctx.moveTo(-5, -28);
    ctx.lineTo(4, -28);
  } else if (kind === "uroomote") {
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-16, 18, 0, 18);
    ctx.quadraticCurveTo(16, 18, 14, 4);
    ctx.quadraticCurveTo(8, -6, 0, -2);
    ctx.quadraticCurveTo(-8, -6, -14, 4);
  } else if (kind === "jinou") {
    ctx.moveTo(-18, -4);
    ctx.quadraticCurveTo(-20, 16, -6, 20);
    ctx.lineTo(8, 18);
    ctx.quadraticCurveTo(18, 14, 14, 0);
    ctx.quadraticCurveTo(10, -16, 0, -12);
    ctx.quadraticCurveTo(-8, -18, -18, -4);
  } else {
    ctx.save();
    ctx.translate(0, hop);
    ctx.scale(1, hop < 0 ? 1.15 : 0.9);
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(-10, -8, -8, 2);
    ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(10, -8, 0, -16);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(8, 2);
  }
  if (kind !== "uroomote" && kind !== "sumishizuku") ctx.fill();
  ctx.stroke();
  if (kind === "shimobai") {
    ctx.strokeStyle = "#BEB8AE";
    ctx.stroke();
  }
  if (kind === "uroomote") {
    ctx.beginPath();
    ctx.ellipse(0, -12, 7, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (kind === "jinou") {
    ctx.fillStyle = "#C0462E";
    ctx.beginPath();
    ctx.arc(-2, 2, phase ? 4.5 : 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (phase) {
      ctx.strokeStyle = "#C0462E";
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.lineTo(-4, 6);
      ctx.moveTo(4, -6);
      ctx.lineTo(10, 4);
      ctx.stroke();
    }
  }
}
