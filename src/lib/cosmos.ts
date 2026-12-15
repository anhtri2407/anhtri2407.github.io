// A hand-drawn universe, computed at build time from a fixed seed.
// Depth comes from drawing, not from effects: three layers (far, middle, near)
// get smaller, fainter and bluer with distance; planets hide what passes behind
// them and their rings wrap round the front; hatching gives them a round side.

import { brush, centre, type Pt } from './brush';

export type Mark = ({ d: string; twinkle?: number; at?: [number, number, number] } | { circle: [number, number, number]; paper?: boolean }) & { o?: number };
export type Layer = { depth: number; tone: 'sky' | 'ocean' | 'cobalt'; marks: Mark[] };
export type Scene = { back: Layer[]; front: Layer[]; planet: [number, number] };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rad = (a: number) => (a * Math.PI) / 180;

function ellipse(cx: number, cy: number, rx: number, ry: number, tilt: number, a0: number, a1: number, wobble = 0, seed = 0): Pt[] {
  const n = Math.max(24, Math.round((Math.abs(a1 - a0) / 360) * (rx + ry) * 0.9));
  const c = Math.cos(rad(tilt));
  const s = Math.sin(rad(tilt));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = rad(a0 + (a1 - a0) * t);
    // the hand wobbles with the angle, so dashes of one orbit share the same gentle drift
    const k = 1 + wobble * (Math.sin(a * 3 + seed) * 0.6 + Math.sin(a * 5 + seed * 1.7) * 0.4);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    return [cx + x * c - y * s, cy + x * s + y * c] as Pt;
  });
}

const stroke = (pts: Pt[], pen: number, seed: number, corners = false): Mark => ({ d: brush(centre({ pts, corners }), pen, seed) });

function sparkle(x: number, y: number, s: number, pen: number, seed: number, twinkle = 0): Mark {
  const k = 0.2;
  const pts: Pt[] = [[0, -1], [k, -k], [1, 0], [k, k], [0, 1], [-k, k], [-1, 0], [-k, -k], [0.04, -1.02]].map(([a, b]) => [x + a * s, y + b * s]);
  const d = brush(centre({ pts, corners: true }), pen, seed);
  return twinkle ? { d, twinkle, at: [x, y, s] } : { d };
}

// split a polyline wherever `hide` is true, keeping runs long enough to draw
function runs(pts: Pt[], hide: (p: Pt) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of pts) {
    if (hide(p)) {
      if (cur.length > 3) out.push(cur);
      cur = [];
    } else cur.push(p);
  }
  if (cur.length > 3) out.push(cur);
  return out;
}

function planet(cx: number, cy: number, r: number, pen: number, seed: number, ring?: { k: number; tilt: number; flat: number }): Mark[] {
  const out: Mark[] = [];
  const rings = ring ? [1, 0.84] : [];
  const light: Pt = [Math.cos(rad(40)), Math.sin(rad(40))]; // light from the upper left, shade to the lower right
  // the planet's shadow falls on the far ring just behind its shaded side
  const shadowed = ([x, y]: Pt) => {
    const dx = x - cx;
    const dy = y - cy;
    return Math.hypot(dx, dy) < r * 1.45 && dx * light[0] + dy * light[1] > r * 0.15;
  };
  for (const [i, m] of rings.entries()) {
    const back = ellipse(cx, cy, r * ring!.k * m, r * ring!.k * m * ring!.flat, ring!.tilt, 182, 358, 0.012, seed + i);
    for (const part of runs(back, shadowed)) out.push(stroke(part, pen * (i ? 0.62 : 0.85), seed + i));
  }
  out.push({ circle: [cx, cy, r], paper: true });
  out.push(stroke(ellipse(cx, cy, r, r, 0, 200, 200 + 372, 0.025, seed), pen, seed + 3));
  const t: Pt = [-light[1], light[0]];
  for (let d = r * 0.36; d < r * 0.95; d += r * 0.16) {
    const half = Math.sqrt(r * r - d * d) * 0.8;
    const bx = cx + light[0] * d;
    const by = cy + light[1] * d;
    out.push(stroke([[bx - t[0] * half, by - t[1] * half], [bx + t[0] * half * 0.9, by + t[1] * half * 0.9]], pen * 0.48, seed + d));
  }
  for (const [i, m] of rings.entries())
    out.push(stroke(ellipse(cx, cy, r * ring!.k * m, r * ring!.k * m * ring!.flat, ring!.tilt, -2, 182, 0.012, seed + i), pen * (i ? 0.7 : 0.95), seed + 9 + i));
  return out;
}

// a comet heading away from us: its tail opens towards the viewer and closes on a small, far head
function comet(head: Pt, near: Pt, spread: number, pen: number, seed: number): Mark[] {
  const [hx, hy] = head;
  const dx = near[0] - hx;
  const dy = near[1] - hy;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const out: Mark[] = [stroke(ellipse(hx, hy, pen * 1.6, pen * 1.6, 0, 0, 380, 0.03, seed), pen * 0.7, seed)];
  for (const [i, k] of [-1, 0, 1].entries()) {
    const ex = near[0] + nx * spread * k;
    const ey = near[1] + ny * spread * k;
    const mx = hx + dx * 0.5 + nx * spread * k * 0.35 + nx * len * 0.04;
    const my = hy + dy * 0.5 + ny * spread * k * 0.35 + ny * len * 0.04;
    out.push(stroke([[hx + dx * 0.04, hy + dy * 0.04], [mx, my], [ex, ey]], pen * (k ? 0.75 : 1), seed + i));
  }
  return out;
}

// an orbit seen at an angle: thick and close at the bottom, thin, faint and broken at the back
function orbit(cx: number, cy: number, rx: number, ry: number, tilt: number, pen: number, seed: number, hidden: (p: Pt) => boolean): { back: Mark[]; front: Mark[] } {
  const r = rng(seed);
  const back: Mark[] = [];
  const front: Mark[] = [];
  let a = 0;
  while (a < 360) {
    const near = (Math.sin(rad(a)) + 1) / 2; // 0 at the far side, 1 nearest
    const dash = 5 + 16 * near + r() * 4;
    const pts = ellipse(cx, cy, rx, ry, tilt, a, a + dash, 0.012, seed);
    const isFront = Math.sin(rad(a + dash / 2)) > 0.05;
    const weight = pen * (0.35 + 1.15 * near ** 1.4);
    for (const part of isFront ? [pts] : runs(pts, hidden)) {
      (isFront ? front : back).push({ ...stroke(part, weight, seed + a), o: 0.35 + 0.65 * near });
    }
    a += dash + (9 - 6 * near) + r() * 3;
  }
  return { back, front };
}

export function cosmos(w: number, h: number, seed: number): Scene {
  const portrait = h > w;
  const u = Math.min(w, h) / 1000;
  const P = (x: number, y: number): Pt => [x * w, y * h];
  // where the name sits, in this drawing's units
  const name = portrait ? { x0: 0.2, x1: 0.8, y0: 0.465, y1: 0.535 } : { x0: 0.24, x1: 0.76, y0: 0.4, y1: 0.6 };
  const behindName = ([x, y]: Pt) => x > name.x0 * w && x < name.x1 * w && y > name.y0 * h && y < name.y1 * h;

  const far: Mark[] = [];
  const mid: Mark[] = [];
  const near: Mark[] = [];
  const top: Mark[] = [];

  // the orbit wraps the name: its far half passes behind the letters, its near half in front
  const o = portrait
    ? { cx: 0.5 * w, cy: 0.515 * h, rx: 0.35 * w, ry: 0.075 * h, tilt: -8 }
    : { cx: 0.5 * w, cy: 0.54 * h, rx: 0.37 * w, ry: 0.17 * h, tilt: -6 };
  const ring = orbit(o.cx, o.cy, o.rx, o.ry, o.tilt, 3.4 * u, 41, behindName);
  mid.push(...ring.back);
  top.push(...ring.front);

  // one ringed planet up close; a moon half hidden behind it; the same kind of planet, tiny and far away
  const [px, py] = portrait ? P(0.3, 0.27) : P(0.17, 0.3);
  const pr = (portrait ? 74 : 84) * u;
  far.push(...planet(...(portrait ? P(0.8, 0.31) : P(0.8, 0.2)), 10 * u, 1.5 * u, 21, { k: 1.85, tilt: -18, flat: 0.28 }));

  // a comet flying off into the distance
  mid.push(...comet(portrait ? P(0.64, 0.76) : P(0.76, 0.76), portrait ? P(0.86, 0.88) : P(0.88, 0.9), 40 * u, 3.6 * u, 61));

  // stars in three sizes, one per depth, plus a little far dust
  near.push(sparkle(...(portrait ? P(0.82, 0.38) : P(0.66, 0.2)), 22 * u, 5.4 * u, 99, 2.6));
  mid.push(sparkle(...(portrait ? P(0.16, 0.66) : P(0.44, 0.86)), 12 * u, 3 * u, 98, 3.4));
  far.push(sparkle(...(portrait ? P(0.6, 0.35) : P(0.9, 0.42)), 6 * u, 1.5 * u, 97, 1.9));
  far.push(sparkle(...(portrait ? P(0.2, 0.84) : P(0.08, 0.66)), 5 * u, 1.4 * u, 96));
  const r = rng(seed);
  for (let i = 0, tries = 0; i < (portrait ? 9 : 14) && tries < 400; tries++) {
    const p = P(r(), r());
    const nearSomething = behindName(p) || p[1] < h * (portrait ? 0.22 : 0.12) || Math.hypot(p[0] - px, p[1] - py) < pr * 2.4;
    if (nearSomething) continue;
    far.push({ circle: [p[0], p[1], (0.8 + r() * 1.2) * u * 1.4], o: 0.7 });
    i++;
  }

  return {
    back: [
      { depth: 0.15, tone: 'sky', marks: far },
      { depth: 0.4, tone: 'ocean', marks: mid },
      { depth: 0.8, tone: 'cobalt', marks: near },
    ],
    front: [{ depth: 0.4, tone: 'ocean', marks: top }],
    planet: [px / w, py / h],
  };
}
