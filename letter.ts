import { sfx } from "./music";

// Authored single-stroke handwriting paths in writing order (box ~0..12 wide, 0..18 tall).
// Uppercase and lowercase glyphs for natural dark-ink quill handwriting.
const GLYPHS: Record<string, { w: number; s: [number, number][][] }> = {
  A: { w: 12, s: [[[1, 16], [5.5, 1], [10.5, 16]], [[2.6, 10.5], [8.8, 10]]] },
  B: { w: 11, s: [[[1.5, 1], [1.5, 16]], [[1.5, 1.2], [7.5, 1.5], [9.5, 4.5], [7.5, 7.8], [1.8, 8.2], [8.2, 8.8], [10, 12.5], [7.8, 15.8], [1.5, 16]]] },
  C: { w: 10.5, s: [[[9.5, 3.2], [6.5, 1], [2.8, 2.5], [1.2, 8.5], [2.8, 14.5], [6.8, 16], [9.8, 14]]] },
  D: { w: 11.5, s: [[[1.5, 1], [1.5, 16]], [[1.5, 1.2], [7, 1.8], [10, 5.5], [10, 11.5], [7, 15.5], [1.5, 16]]] },
  E: { w: 10, s: [[[9, 1.5], [1.8, 1.5], [1.5, 16], [9.2, 15.8]], [[1.8, 8.5], [7.6, 8.3]]] },
  F: { w: 9.5, s: [[[8.8, 1.5], [1.8, 1.5], [1.5, 16]], [[1.8, 8.5], [7.2, 8.3]]] },
  G: { w: 11, s: [[[9.5, 3.2], [6.5, 1], [2.5, 2.8], [1.2, 8.8], [2.8, 14.8], [7, 16], [9.8, 13.8], [9.8, 9.2], [6, 9.2]]] },
  H: { w: 11, s: [[[1.5, 1], [1.5, 16]], [[9.5, 1], [9.5, 16]], [[1.6, 8.4], [9.4, 8.1]]] },
  I: { w: 6.5, s: [[[1.2, 1.4], [5.4, 1.4]], [[3.3, 1.4], [3.1, 16]], [[1.2, 16], [5.5, 16]]] },
  J: { w: 9.5, s: [[[2.5, 1.4], [8.5, 1.4]], [[6.6, 1.4], [6.2, 12.8], [4.5, 15.8], [1.8, 15.4], [0.8, 13]]] },
  K: { w: 10.5, s: [[[1.5, 1], [1.5, 16]], [[9.2, 1.4], [1.8, 9], [9.6, 16]]] },
  L: { w: 9.5, s: [[[1.8, 1], [1.5, 16], [9, 15.8]]] },
  M: { w: 13.5, s: [[[1, 16], [2, 1.2], [6.8, 10.2], [11.5, 1.2], [12.5, 16]]] },
  N: { w: 11.5, s: [[[1.5, 16], [1.8, 1.2], [9.8, 15.8], [10, 1.2]]] },
  O: { w: 11.5, s: [[[6, 1], [2.2, 3], [1.2, 8.5], [2.4, 14.2], [6, 16], [9.6, 14], [10.4, 8.5], [9.4, 3], [6, 1]]] },
  P: { w: 10.5, s: [[[1.5, 16], [1.5, 1.2], [7.2, 1.4], [9.5, 4.2], [8.8, 7.6], [6, 9], [1.6, 9]]] },
  Q: { w: 11.5, s: [[[6, 1], [2.2, 3], [1.2, 8.5], [2.4, 14.2], [6, 16], [9.6, 14], [10.4, 8.5], [9.4, 3], [6, 1]], [[7.2, 12.2], [10.8, 16.6]]] },
  R: { w: 11, s: [[[1.5, 16], [1.5, 1.2], [7.2, 1.4], [9.4, 4.2], [8.6, 7.5], [5.8, 8.8], [1.6, 8.8]], [[5.4, 8.8], [9.8, 16]]] },
  S: { w: 10, s: [[[9, 3], [6.5, 1], [3, 1.5], [1.6, 4.2], [3.2, 7.2], [7.5, 9.2], [9.2, 12.2], [7.4, 15.6], [3.4, 16], [1, 14]]] },
  T: { w: 10.5, s: [[[0.8, 1.5], [9.8, 1.2]], [[5.3, 1.4], [4.9, 16]]] },
  U: { w: 11, s: [[[1.6, 1.2], [1.8, 11.8], [3.6, 15.5], [7.4, 15.5], [9.4, 11.8], [9.5, 1.2]]] },
  V: { w: 11, s: [[[1.2, 1.2], [5.5, 16], [9.8, 1.2]]] },
  W: { w: 14, s: [[[1, 1.2], [3.4, 16], [7, 7.2], [10.4, 16], [13, 1.2]]] },
  X: { w: 10.5, s: [[[1.4, 1.4], [9.4, 16]], [[9.2, 1.4], [1.4, 16]]] },
  Y: { w: 10.5, s: [[[1.2, 1.2], [5.3, 8.5], [9.4, 1.2]], [[5.3, 8.5], [5, 16]]] },
  Z: { w: 10, s: [[[1.2, 1.5], [9, 1.4], [1.2, 16], [9.2, 15.8]]] },
  a: { w: 8.6, s: [[[7, 8.5], [4.5, 7], [2, 8.5], [1.2, 12], [2.4, 15.5], [5, 15.8], [7, 13.4], [7.2, 7.8], [7.4, 15.6], [8.4, 15.8]]] },
  b: { w: 8.8, s: [[[1.6, 0.8], [1.6, 15.8]], [[1.8, 9.2], [4.6, 7.2], [7.2, 8.6], [7.8, 12], [6.6, 15.4], [3.8, 16], [1.8, 14.5]]] },
  c: { w: 7.8, s: [[[7, 8.6], [4.6, 7.2], [2, 8.8], [1.2, 12.2], [2.4, 15.4], [5.2, 16], [7.2, 14.4]]] },
  d: { w: 8.8, s: [[[7, 9], [4.5, 7.2], [2, 8.8], [1.2, 12.2], [2.4, 15.5], [5, 15.8], [7, 13.5]], [[7.2, 0.8], [7.2, 15.8]]] },
  e: { w: 8, s: [[[1.5, 11.4], [7, 11.1], [7.2, 8.8], [4.8, 7.2], [2.2, 8.6], [1.2, 12], [2.6, 15.5], [5.6, 16], [7.4, 14.6]]] },
  f: { w: 7, s: [[[6.4, 2.2], [4.6, 1], [3.2, 2.4], [3, 16]], [[1, 7.8], [5.8, 7.6]]] },
  g: { w: 8.6, s: [[[7, 8.6], [4.5, 7.2], [2, 8.8], [1.2, 12], [2.4, 15.2], [5, 15.4], [7, 13.2], [7.2, 7.8], [7, 18.2], [5.2, 20.5], [2.4, 20.2], [1.2, 18.6]]] },
  h: { w: 8.8, s: [[[1.6, 0.8], [1.6, 15.8]], [[1.8, 10.2], [4.2, 7.4], [6.6, 7.8], [7.4, 10.5], [7.4, 15.8]]] },
  i: { w: 4.5, s: [[[2.2, 7.6], [2.2, 15.8]], [[2.1, 4], [2.4, 4.4]]] },
  j: { w: 5.5, s: [[[3.4, 7.6], [3.2, 17.8], [1.8, 20.2], [0.4, 19.6]], [[3.3, 4], [3.6, 4.4]]] },
  k: { w: 8.4, s: [[[1.6, 0.8], [1.6, 15.8]], [[7.2, 7.6], [2, 11.8], [7.6, 15.8]]] },
  l: { w: 4.6, s: [[[2.2, 0.8], [2.1, 15.2], [3.4, 16]]] },
  m: { w: 12.2, s: [[[1.2, 7.6], [1.2, 15.8]], [[1.4, 9.8], [3.6, 7.4], [5.6, 8.2], [6.2, 15.8]], [[6.4, 9.8], [8.6, 7.4], [10.6, 8.2], [11, 15.8]]] },
  n: { w: 8.8, s: [[[1.5, 7.6], [1.5, 15.8]], [[1.7, 9.8], [4.2, 7.4], [6.6, 8], [7.3, 10.8], [7.4, 15.8]]] },
  o: { w: 8.4, s: [[[4.4, 7.2], [1.8, 8.8], [1.2, 12], [2.2, 15.2], [4.6, 16], [7, 14.8], [7.4, 11.6], [6.6, 8.4], [4.4, 7.2]]] },
  p: { w: 8.8, s: [[[1.6, 7.6], [1.6, 20.5]], [[1.8, 9.2], [4.4, 7.2], [7, 8.5], [7.6, 11.8], [6.4, 15.2], [3.8, 15.8], [1.8, 14.2]]] },
  q: { w: 8.8, s: [[[7, 8.8], [4.5, 7.2], [2, 8.8], [1.2, 12], [2.4, 15.2], [5, 15.6], [7, 13.5]], [[7.2, 7.6], [7.2, 20.5]]] },
  r: { w: 6.8, s: [[[1.6, 7.6], [1.6, 15.8]], [[1.8, 10.2], [3.6, 7.6], [6, 7.6]]] },
  s: { w: 7.4, s: [[[6.4, 8.4], [4.4, 7.2], [2, 7.8], [1.4, 9.8], [3, 11.2], [5.8, 12.2], [6.6, 14.2], [5, 15.8], [2.4, 15.8], [1, 14.4]]] },
  t: { w: 6.4, s: [[[3, 2.8], [2.9, 14.4], [4.2, 15.8], [5.6, 15.4]], [[1, 7.6], [5.4, 7.4]]] },
  u: { w: 8.6, s: [[[1.5, 7.6], [1.6, 13.2], [3.2, 15.8], [5.6, 15.6], [7.1, 13], [7.2, 7.6], [7.4, 15.8]]] },
  v: { w: 8.2, s: [[[1.2, 7.6], [4.2, 15.8], [7.2, 7.6]]] },
  w: { w: 11.5, s: [[[1, 7.6], [3, 15.8], [5.8, 9.4], [8.4, 15.8], [10.6, 7.6]]] },
  x: { w: 8, s: [[[1.2, 7.6], [6.8, 15.8]], [[6.8, 7.6], [1.2, 15.8]]] },
  y: { w: 8.4, s: [[[1.4, 7.6], [4.2, 15.2]], [[7.2, 7.6], [3.2, 19.8], [1.4, 20.5]]] },
  z: { w: 7.8, s: [[[1.2, 7.8], [6.8, 7.6], [1.2, 15.8], [7, 15.6]]] },
  "-": { w: 6.5, s: [[[1.2, 11.4], [5.4, 11.2]]] },
  "'": { w: 3.8, s: [[[2, 1.4], [1.4, 5.2]]] },
  " ": { w: 5.5, s: [] },
};

interface StrokeSeg {
  pts: [number, number][];
  lens: number[];
  total: number;
}

function smoothPoints(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = i === 1 ? pts[0] : [(pts[i - 1][0] + pts[i][0]) * 0.5, (pts[i - 1][1] + pts[i][1]) * 0.5];
    const p1 = pts[i];
    const p2 = i === pts.length - 2 ? pts[pts.length - 1] : [(pts[i][0] + pts[i + 1][0]) * 0.5, (pts[i][1] + pts[i + 1][1]) * 0.5];
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      out.push([
        mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
        mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
      ]);
    }
  }
  return out;
}

function buildTextStrokes(
  text: string,
  startX: number,
  startY: number,
  scale: number,
  slant = -0.14
): { strokes: StrokeSeg[]; totalLen: number; width: number } {
  const strokes: StrokeSeg[] = [];
  let cursorX = 0;
  let totalLen = 0;

  for (let ci = 0; ci < text.length; ci++) {
    const ch = text[ci];
    const g = GLYPHS[ch] || GLYPHS[ch.toUpperCase()] || GLYPHS[" "];
    const jitterY = ((ci * 7) % 3 - 1) * 0.25;
    for (const raw of g.s) {
      const mapped: [number, number][] = raw.map(([px, py]) => {
        const sx = startX + (cursorX + px + (16 - py) * slant) * scale;
        const sy = startY + (py + jitterY) * scale;
        return [sx, sy];
      });
      const pts = smoothPoints(mapped);
      const lens: number[] = [0];
      let segTotal = 0;
      for (let i = 1; i < pts.length; i++) {
        segTotal += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        lens.push(segTotal);
      }
      if (segTotal > 0.1) {
        strokes.push({ pts, lens, total: segTotal });
        totalLen += segTotal;
      }
    }
    cursorX += g.w + 0.9;
  }

  return { strokes, totalLen, width: cursorX * scale };
}

function sampleStrokes(
  strokes: StrokeSeg[],
  dist: number
): { x: number; y: number; dx: number; dy: number } | null {
  let rem = dist;
  for (const st of strokes) {
    if (rem <= st.total || st === strokes[strokes.length - 1]) {
      const d = Math.max(0, Math.min(st.total, rem));
      for (let i = 1; i < st.pts.length; i++) {
        if (d <= st.lens[i] || i === st.pts.length - 1) {
          const span = Math.max(0.0001, st.lens[i] - st.lens[i - 1]);
          const t = (d - st.lens[i - 1]) / span;
          const x = st.pts[i - 1][0] + (st.pts[i][0] - st.pts[i - 1][0]) * t;
          const y = st.pts[i - 1][1] + (st.pts[i][1] - st.pts[i - 1][1]) * t;
          return {
            x,
            y,
            dx: st.pts[i][0] - st.pts[i - 1][0],
            dy: st.pts[i][1] - st.pts[i - 1][1],
          };
        }
      }
    }
    rem -= st.total;
  }
  return null;
}

function drawStrokesPartial(
  ctx: CanvasRenderingContext2D,
  strokes: StrokeSeg[],
  maxDist: number,
  lineWidth: number
) {
  let rem = maxDist;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(42, 22, 12, 0.92)";
  ctx.lineWidth = lineWidth;

  for (const st of strokes) {
    if (rem <= 0) break;
    ctx.beginPath();
    ctx.moveTo(st.pts[0][0], st.pts[0][1]);
    if (rem >= st.total) {
      for (let i = 1; i < st.pts.length; i++) {
        ctx.lineTo(st.pts[i][0], st.pts[i][1]);
      }
      ctx.stroke();
      rem -= st.total;
    } else {
      for (let i = 1; i < st.pts.length; i++) {
        if (rem >= st.lens[i]) {
          ctx.lineTo(st.pts[i][0], st.pts[i][1]);
        } else {
          const span = Math.max(0.0001, st.lens[i] - st.lens[i - 1]);
          const t = Math.max(0, (rem - st.lens[i - 1]) / span);
          ctx.lineTo(
            st.pts[i - 1][0] + (st.pts[i][0] - st.pts[i - 1][0]) * t,
            st.pts[i - 1][1] + (st.pts[i][1] - st.pts[i - 1][1]) * t
          );
          break;
        }
      }
      ctx.stroke();
      rem = 0;
    }
  }
  ctx.restore();
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function easeInOutCubic(t: number) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

// Lazy-loaded image cache (only fetched when the turret room is actually opened)
let assetsPromise: Promise<{
  parchment: HTMLImageElement;
  quill: HTMLImageElement;
  seal: HTMLImageElement;
}> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function loadTurretAssets() {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      loadImage("./turret-parchment.webp"),
      loadImage("./turret-quill.webp"),
      loadImage("./turret-seal.webp"),
    ]).then(([parchment, quill, seal]) => ({ parchment, quill, seal }));
  }
  return assetsPromise;
}

export interface MurderLetterController {
  confirm(name: string, reducedMotion: boolean, onDone: () => void): void;
  destroy(): void;
}

export function mountMurderLetter(view: HTMLElement): MurderLetterController {
  const canvas = document.createElement("canvas");
  canvas.className = "letterStage";
  canvas.setAttribute("aria-hidden", "true");
  view.append(canvas);

  const ctx = canvas.getContext("2d")!;
  let assets: {
    parchment: HTMLImageElement;
    quill: HTMLImageElement;
    seal: HTMLImageElement;
  } | null = null;
  let raf = 0;
  let destroyed = false;
  let mode: "idle" | "animating" | "staticSealed" = "idle";
  let animStart = 0;
  let targetName = "";
  let doneCb: (() => void) | null = null;
  let firedInk = false;
  let firedFold = false;
  let firedStamp = false;

  // Compute pixel coordinates of turret-clean.webp (1050x700) inside .roomView
  // matching CSS: background: ... url("./turret-clean.webp") center 37% / 135% auto no-repeat
  function getLayout() {
    const w = view.clientWidth || 360;
    const h = view.clientHeight || 460;
    const imgW = w * 1.35;
    const imgH = imgW * (700 / 1050);
    const imgX = (w - imgW) * 0.5;
    const imgY = (h - imgH) * 0.37;
    const px = (nx: number) => imgX + nx * imgW;
    const py = (ny: number) => imgY + ny * imgH;
    return { w, h, imgW, imgH, px, py };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = view.clientWidth || 360;
    const h = view.clientHeight || 460;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawParchmentFill(
    x: number,
    y: number,
    w: number,
    h: number,
    shade = 0
  ) {
    if (assets?.parchment) {
      ctx.drawImage(assets.parchment, x, y, w, h);
    } else {
      ctx.fillStyle = "#d8be8f";
      ctx.fillRect(x, y, w, h);
    }
    // Candlelight gradient (warm amber left -> cool shadow right)
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, "rgba(255, 214, 138, 0.22)");
    grad.addColorStop(0.48, "rgba(180, 140, 82, 0.04)");
    grad.addColorStop(1, "rgba(18, 22, 24, 0.28)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    if (shade > 0) {
      ctx.fillStyle = `rgba(14, 10, 8, ${shade})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  function drawQuill(nibX: number, nibY: number, angleRad: number, lift = 0) {
    if (!assets?.quill) return;
    const { imgW } = getLayout();
    const qW = imgW * 0.21;
    const qH = qW * (424 / 324);

    // Soft contact shadow on parchment/lectern
    ctx.save();
    ctx.translate(nibX + 4 + lift * 10, nibY + 5 + lift * 14);
    ctx.rotate(angleRad);
    ctx.fillStyle = `rgba(10, 6, 4, ${Math.max(0.06, 0.26 - lift * 0.16)})`;
    ctx.beginPath();
    ctx.ellipse(qW * 0.34, -qH * 0.36, qW * 0.16, qH * 0.42, 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Quill image: nib is at (28/324, 405/424) of turret-quill.webp
    ctx.save();
    ctx.translate(nibX, nibY);
    ctx.rotate(angleRad);
    ctx.drawImage(
      assets.quill,
      -qW * (28 / 324),
      -qH * (405 / 424),
      qW,
      qH
    );
    ctx.restore();
  }

  function renderFrame(elapsedSec: number) {
    resize();
    const { w, h, imgW, px, py } = getLayout();
    ctx.clearRect(0, 0, w, h);

    // Lectern parchment / envelope bounds in normalized turret-clean.webp coords
    // Original envelope sits at x: 0.24..0.76, y: 0.395..0.695
    const envL = px(0.245);
    const envR = px(0.755);
    const envT = py(0.395);
    const envB = py(0.695);
    const envW = envR - envL;
    const envH = envB - envT;
    const envCX = (envL + envR) * 0.5;
    const envCY = (envT + envB) * 0.5;

    // Open parchment is slightly taller vertically on the lectern before folding
    const openT = py(0.372);
    const openB = py(0.708);
    const openL = px(0.255);
    const openR = px(0.745);
    const openW = openR - openL;
    const openH = openB - openT;

    // Inkwell mouth position (where quill rests naturally)
    const inkX = px(0.773);
    const inkY = py(0.512);

    // Timing phases (seconds)
    const T_LIFT_END = 0.35;
    const T_WRITE_END = 1.55;
    const T_RETREAT_END = 1.85;
    const T_FOLD_END = 2.45;
    const T_SEAL_END = 2.85;
    const T_HOLD_END = 3.30;

    // Build "To" path in upper-left of open parchment
    const toScale = Math.max(0.75, openW * 0.0074);
    const toStrokes = buildTextStrokes("To", openL + openW * 0.08, openT + openH * 0.14, toScale);

    // Build contestant name path (real spelling!) centered nicely below/after "To"
    const cleanName = targetName || "";
    const maxNameW = openW * 0.74;
    const baseNameScale = Math.max(0.92, openW * 0.0094);
    const probe = buildTextStrokes(cleanName, 0, 0, baseNameScale);
    const nameScale = probe.width > maxNameW ? baseNameScale * (maxNameW / probe.width) : baseNameScale;
    const finalProbe = buildTextStrokes(cleanName, 0, 0, nameScale);
    const nameStartX = envCX - finalProbe.width * 0.46;
    const nameStartY = openT + openH * 0.48;
    const nameStrokes = buildTextStrokes(cleanName, nameStartX, nameStartY, nameScale);

    if (mode === "staticSealed") {
      // Static sealed envelope for prefers-reduced-motion
      drawClosedEnvelope(envL, envT, envW, envH, 1, 1);
      drawQuill(inkX, inkY, 0, 0);
      return;
    }

    const foldT = mode === "animating" ? Math.max(0, Math.min(1, (elapsedSec - T_RETREAT_END) / (T_FOLD_END - T_RETREAT_END))) : 0;
    const sealT = mode === "animating" ? Math.max(0, Math.min(1, (elapsedSec - T_FOLD_END) / (T_SEAL_END - T_FOLD_END))) : 0;

    if (foldT <= 0) {
      // 1. OPEN AGED PARCHMENT SHEET
      drawOpenParchment(openL, openT, openW, openH);
      // Always show "To"
      drawStrokesPartial(ctx, toStrokes.strokes, toStrokes.totalLen, Math.max(1.4, toScale * 1.15));

      // Draw contestant name stroke-by-stroke during writing phase
      if (mode === "animating" && elapsedSec >= T_LIFT_END) {
        const writeP = Math.min(1, (elapsedSec - T_LIFT_END) / (T_WRITE_END - T_LIFT_END));
        drawStrokesPartial(ctx, nameStrokes.strokes, nameStrokes.totalLen * writeP, Math.max(1.6, nameScale * 1.15));
      }
    } else {
      // 2. HINGED FOLDING TRANSITION INTO ENVELOPE
      const pFold = easeInOutCubic(foldT);
      // Interpolate sheet bounds smoothly from open parchment to closed envelope
      const curL = openL + (envL - openL) * pFold;
      const curT = openT + (envT - openT) * pFold;
      const curW = openW + (envW - openW) * pFold;
      const curH = openH + (envH - openH) * pFold;

      // Sub-phases: bottom fold (0..0.42), side wings (0.28..0.64), top flap (0.48..1.0)
      const botP = easeInOutCubic(Math.min(1, foldT / 0.45));
      const sideP = easeInOutCubic(Math.max(0, Math.min(1, (foldT - 0.22) / 0.42)));
      const topP = easeInOutCubic(Math.max(0, Math.min(1, (foldT - 0.45) / 0.55)));

      // Draw base parchment + written text underneath (gradually covered by bottom fold)
      drawOpenParchment(curL, curT, curW, curH);
      if (botP < 0.92) {
        ctx.save();
        ctx.globalAlpha = 1 - botP * 0.85;
        drawStrokesPartial(ctx, toStrokes.strokes, toStrokes.totalLen, Math.max(1.4, toScale * 1.15));
        drawStrokesPartial(ctx, nameStrokes.strokes, nameStrokes.totalLen, Math.max(1.6, nameScale * 1.15));
        ctx.restore();
      }

      // Bottom envelope fold rising up with crease shadow
      if (botP > 0) {
        const foldH = curH * 0.62 * botP;
        const fy = curT + curH - foldH;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(curL, curT + curH);
        ctx.lineTo(curL + curW, curT + curH);
        ctx.lineTo(curL + curW * (1 - 0.03 * botP), fy + foldH * 0.08);
        ctx.lineTo(curL + curW * 0.5, fy);
        ctx.lineTo(curL + curW * (0.03 * botP), fy + foldH * 0.08);
        ctx.closePath();
        ctx.clip();
        drawParchmentFill(curL, curT, curW, curH, 0.06 + 0.1 * (1 - botP));
        ctx.restore();

        // Crease highlight & shadow
        ctx.save();
        ctx.strokeStyle = `rgba(48, 28, 14, ${0.32 * botP})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(curL, curT + curH);
        ctx.lineTo(curL + curW * 0.5, fy);
        ctx.lineTo(curL + curW, curT + curH);
        ctx.stroke();
        ctx.restore();
      }

      // Side triangular folds tucking inward
      if (sideP > 0) {
        const inset = curW * 0.44 * sideP;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(curL, curT);
        ctx.lineTo(curL + inset, curT + curH * 0.52);
        ctx.lineTo(curL, curT + curH);
        ctx.closePath();
        ctx.clip();
        drawParchmentFill(curL, curT, curW, curH, 0.08);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(curL + curW, curT);
        ctx.lineTo(curL + curW - inset, curT + curH * 0.52);
        ctx.lineTo(curL + curW, curT + curH);
        ctx.closePath();
        ctx.clip();
        drawParchmentFill(curL, curT, curW, curH, 0.16);
        ctx.restore();
      }

      // Top triangular envelope flap hinging downward in 3D perspective
      if (topP > 0) {
        // Angle goes from -PI (open upward) to 0 (closed downward onto center)
        const tipY = curT + curH * 0.56 * topP;
        // Cast shadow under descending flap
        ctx.save();
        ctx.fillStyle = `rgba(18, 10, 5, ${0.34 * Math.sin(topP * Math.PI * 0.85)})`;
        ctx.beginPath();
        ctx.moveTo(curL + 3, curT + 4);
        ctx.lineTo(curL + curW - 3, curT + 4);
        ctx.lineTo(curL + curW * 0.5, tipY + 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(curL, curT);
        ctx.lineTo(curL + curW, curT);
        ctx.lineTo(curL + curW * 0.5, tipY);
        ctx.closePath();
        ctx.clip();
        // Lighting shifts from warm highlight while turning to natural settled parchment
        drawParchmentFill(curL, curT, curW, curH, 0.04 * (1 - topP));
        ctx.restore();

        // Crisp folded paper edge
        ctx.save();
        ctx.strokeStyle = `rgba(54, 32, 16, ${0.42 * topP})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(curL, curT);
        ctx.lineTo(curL + curW * 0.5, tipY);
        ctx.lineTo(curL + curW, curT);
        ctx.stroke();
        ctx.restore();
      }

      // 3. BURGUNDY WAX SEAL STAMP
      if (sealT > 0) {
        drawWaxSeal(envCX, envCY + envH * 0.03, imgW * 0.125, sealT);
      }
    }

    // 4. FEATHER QUILL POSITION & MOTION
    if (mode === "idle" || elapsedSec >= T_RETREAT_END) {
      drawQuill(inkX, inkY, 0, 0);
    } else if (elapsedSec < T_LIFT_END) {
      // Lift out of inkwell and arc to start of contestant name
      const t = easeInOutCubic(elapsedSec / T_LIFT_END);
      const firstPt = sampleStrokes(nameStrokes.strokes, 0) || { x: nameStartX, y: nameStartY + 10 };
      const arcLift = Math.sin(t * Math.PI);
      const qx = inkX + (firstPt.x - inkX) * t;
      const qy = inkY + (firstPt.y - inkY) * t - arcLift * (imgW * 0.08);
      const ang = -0.18 * t - 0.12 * arcLift;
      drawQuill(qx, qy, ang, arcLift * 0.85);
    } else if (elapsedSec <= T_WRITE_END) {
      // Writing stroke by stroke: nib stays locked on live ink tip
      const writeP = (elapsedSec - T_LIFT_END) / (T_WRITE_END - T_LIFT_END);
      const pt = sampleStrokes(nameStrokes.strokes, nameStrokes.totalLen * writeP);
      if (pt) {
        const vx = Math.max(-1, Math.min(1, pt.dx * 0.15));
        const bob = Math.sin(elapsedSec * 28) * 0.035;
        drawQuill(pt.x, pt.y, -0.18 + vx * 0.09 + bob, 0.05);
      }
    } else {
      // Retreat smoothly back to inkwell
      const t = easeInOutCubic((elapsedSec - T_WRITE_END) / (T_RETREAT_END - T_WRITE_END));
      const lastPt = sampleStrokes(nameStrokes.strokes, nameStrokes.totalLen) || { x: nameStartX + 40, y: nameStartY + 10 };
      const arcLift = Math.sin(t * Math.PI);
      const qx = lastPt.x + (inkX - lastPt.x) * t;
      const qy = lastPt.y + (inkY - lastPt.y) * t - arcLift * (imgW * 0.07);
      const ang = -0.18 * (1 - t) - 0.08 * arcLift;
      drawQuill(qx, qy, ang, arcLift * 0.75);
    }

    // Trigger subtle Web Audio SFX once at each beat
    if (mode === "animating") {
      if (!firedInk && elapsedSec >= T_LIFT_END + 0.04) {
        firedInk = true;
        sfx("ink");
      }
      if (!firedFold && elapsedSec >= T_RETREAT_END + 0.05) {
        firedFold = true;
        sfx("fold");
      }
      if (!firedStamp && elapsedSec >= T_FOLD_END + 0.08) {
        firedStamp = true;
        sfx("stamp");
      }
      if (elapsedSec >= T_HOLD_END) {
        mode = "staticSealed";
        const cb = doneCb;
        doneCb = null;
        if (cb) cb();
      }
    }
  }

  function drawOpenParchment(x: number, y: number, w: number, h: number) {
    const inset = w * 0.025;
    // Contact shadow on dark wooden lectern
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 9;
    ctx.fillStyle = "#c8ab79";
    ctx.beginPath();
    // Subtle organic perspective trapezoid (slightly narrower at top)
    ctx.moveTo(x + inset, y);
    ctx.lineTo(x + w - inset, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Clipped textured aged parchment
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + inset, y);
    ctx.lineTo(x + w - inset, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.clip();
    drawParchmentFill(x, y, w, h, 0);

    // Subtle aged inner border vignette & paper thickness highlight along bottom edge
    const edgeGrad = ctx.createLinearGradient(x, y, x, y + h);
    edgeGrad.addColorStop(0, "rgba(62, 36, 16, 0.24)");
    edgeGrad.addColorStop(0.06, "rgba(0, 0, 0, 0)");
    edgeGrad.addColorStop(0.94, "rgba(0, 0, 0, 0)");
    edgeGrad.addColorStop(1, "rgba(42, 24, 10, 0.34)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    // Fine warm parchment edge line
    ctx.save();
    ctx.strokeStyle = "rgba(245, 218, 164, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + inset, y);
    ctx.lineTo(x + w - inset, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function drawClosedEnvelope(x: number, y: number, w: number, h: number, foldP: number, sealP: number) {
    drawOpenParchment(x, y, w, h);
    // Envelope diagonal creases
    ctx.save();
    ctx.strokeStyle = "rgba(52, 30, 14, 0.42)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.5, y + h * 0.45);
    ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w * 0.02, y);
    ctx.lineTo(x + w * 0.5, y + h * 0.56);
    ctx.lineTo(x + w * 0.98, y);
    ctx.stroke();
    ctx.restore();

    if (sealP > 0 && foldP > 0) {
      const { imgW } = getLayout();
      drawWaxSeal(x + w * 0.5, y + h * 0.53, imgW * 0.125, sealP);
    }
  }

  function drawWaxSeal(cx: number, cy: number, size: number, t: number) {
    if (!assets?.seal) return;
    const p = easeOutCubic(t);
    // Stamp presses down from slightly larger/elevated to settled flush on the envelope
    const scale = 1.38 - 0.38 * p;
    const alpha = Math.min(1, t * 3.2);
    const r = (size * scale) * 0.5;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 12 * (1.4 - 0.6 * p);
    ctx.shadowOffsetY = 5 * (1.4 - 0.6 * p);
    ctx.drawImage(assets.seal, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }

  function tick(now: number) {
    if (destroyed) return;
    if (mode === "animating") {
      renderFrame((now - animStart) / 1000);
      raf = requestAnimationFrame(tick);
    } else {
      renderFrame(0);
    }
  }

  const ro = new ResizeObserver(() => {
    if (!destroyed && mode !== "animating") renderFrame(0);
  });
  ro.observe(view);

  loadTurretAssets().then((loaded) => {
    if (destroyed) return;
    assets = loaded;
    renderFrame(mode === "animating" ? (performance.now() - animStart) / 1000 : 0);
  }).catch(() => {
    if (!destroyed) renderFrame(0);
  });

  renderFrame(0);

  return {
    confirm(name: string, reducedMotion: boolean, onDone: () => void) {
      targetName = name;
      doneCb = onDone;
      if (reducedMotion) {
        mode = "staticSealed";
        renderFrame(0);
        window.setTimeout(() => {
          if (!destroyed) onDone();
        }, 760);
        return;
      }
      firedInk = false;
      firedFold = false;
      firedStamp = false;
      mode = "animating";
      animStart = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.remove();
    },
  };
}
