// Sumi-e board. Logical size is 540×960. The host scales that sheet to the window.
// Paper grain is painted once. Smoke lives on a quarter-resolution buffer.

const PAPER = "#EFE8D8";
const INK = "#1E1C1A";
const SOFT = "#4A4743";
const PALE = "#8C8780";
const MIST = "rgba(47, 74, 107, 0.18)";
const INDIGO = "#2F4A6B";
const VERM = "#A63A24";
const LANE_X = 150;
const LANE_W = 240;
const LANE_TOP = 108;
const LANE_H = 400;
const SMOKE_W = LANE_W / 4;
const SMOKE_H = LANE_H / 4;

const SMOKE = {
  rin: { color: "rgba(140, 135, 128, 0.55)", radius: 22 },
  bou: { color: "rgba(92, 90, 84, 0.7)", radius: 8 },
  oki: { color: "rgba(30, 28, 26, 0.8)", radius: 11 },
  tai: { color: "rgba(110, 90, 62, 0.65)", radius: 16 },
  kou: { color: "rgba(190, 184, 174, 0.45)", radius: 14 },
};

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
    return LANE_TOP + (Math.max(0, Math.min(100, simY)) / 100) * LANE_H;
  }

  function draw(frame) {
    const { w, h, dpr } = view;
    const reduced = frame.reduced;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (paper) ctx.drawImage(paper, 0, 0, w, h);
    else {
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, w, h);
    }
    brushRect(ctx, 10, 10, w - 20, h - 20);

    ctx.save();
    ctx.beginPath();
    ctx.rect(LANE_X, LANE_TOP, LANE_W, LANE_H);
    ctx.clip();
    ctx.fillStyle = MIST;
    ctx.fillRect(LANE_X, LANE_TOP, LANE_W, LANE_H);
    paintSmoke(frame, reduced);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(smoke, LANE_X, LANE_TOP, LANE_W, LANE_H);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(smoke, LANE_X, LANE_TOP, LANE_W, LANE_H);
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();

    brushRect(ctx, LANE_X, LANE_TOP, LANE_W, LANE_H);
    drawAltar(ctx, frame);
    for (const censer of frame.censers || []) drawCenser(ctx, censer, yPx(censer.y));

    const font = (px) => `${px}px "Shippori Mincho", serif`;
    ctx.font = font(13);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(frame.entranceLabel || "", LANE_X + LANE_W / 2, LANE_TOP - 4);

    const actors = (frame.actors || []).slice().sort((a, b) => a.y - b.y);
    for (const actor of actors) drawYokai(ctx, actor, yPx(actor.y), reduced, font);

    if (frame.phaseNote) {
      ctx.fillStyle = VERM;
      ctx.font = font(16);
      ctx.textAlign = "center";
      ctx.fillText(frame.phaseNote, LANE_X + LANE_W / 2, LANE_TOP + 28);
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
      const y0 = ((yPx(censer.y - censer.band.half) - LANE_TOP) / LANE_H) * SMOKE_H;
      const y1 = ((yPx(censer.y + censer.band.half) - LANE_TOP) / LANE_H) * SMOKE_H;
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
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  let n = 0x1a0a5e;
  for (let i = 0; i < w * h; i += 11) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const o = i * 4;
    const v = 180 + (n % 24);
    data[o] = v;
    data[o + 1] = v - 6;
    data[o + 2] = v - 12;
    data[o + 3] = 16;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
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
  const x = LANE_X + 36;
  const y = LANE_TOP + LANE_H - 70;
  ctx.save();
  if (frame.altarFlash) {
    ctx.fillStyle = "rgba(47, 74, 107, 0.45)";
    ctx.fillRect(LANE_X, y - 8, LANE_W, 78);
  }
  ctx.strokeStyle = frame.altarFlash ? INDIGO : INK;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x, y, LANE_W - 72, 46);
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 8);
  ctx.lineTo(x + 18, y + 38);
  ctx.moveTo(x + 28, y + 14);
  ctx.quadraticCurveTo(x + 40, y + 8, x + 34, y + 28);
  ctx.moveTo(LANE_X + LANE_W - 70, y + 36);
  ctx.quadraticCurveTo(LANE_X + LANE_W - 54, y + 10, LANE_X + LANE_W - 40, y + 34);
  ctx.stroke();
  ctx.fillStyle = "#F7F4EC";
  ctx.font = '13px "Shippori Mincho", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(frame.altarLabel || "", LANE_X + LANE_W / 2, y + 23);
  if (frame.kiDrop) {
    ctx.fillStyle = VERM;
    ctx.font = '18px "Shippori Mincho", serif';
    ctx.fillText(frame.kiDrop, LANE_X + LANE_W / 2, y - 8);
  }
  ctx.restore();
}

function drawCenser(ctx, censer, y) {
  const left = censer.side === "right";
  const x = left ? LANE_X + LANE_W - 18 : LANE_X + 4;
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
  const x = LANE_X + LANE_W / 2;
  const bob = reduced ? 0 : Math.floor((actor.tick || 0) % 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = actor.fade == null ? 1 : actor.fade;
  ctx.fillStyle = actor.kind === "uroomote" ? "#F7F4EC" : INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  silhouette(ctx, actor.kind, actor.phase || 0, bob);
  ctx.restore();
  if (actor.dot) {
    ctx.fillStyle = VERM;
    ctx.beginPath();
    ctx.arc(x, y - 8, 3, 0, Math.PI * 2);
    ctx.fill();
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
    ctx.fillText(actor.dmg, x, y - 30);
  }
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
