// Hand-drawn brush strokes, shared by the doodles and the cosmos.
// A stroke is a centre line; the brush starts thin, swells with pressure,
// flicks out to a point, and the hand wobbles a little.

export type Pt = [number, number];
export type Stroke = { pts: Pt[]; corners?: boolean; pen?: number; tone?: 'jade' | 'gold' | 'paper' };

export const wave = (t: number, seed: number) => Math.sin(t * 7.3 + seed) * 0.6 + Math.sin(t * 13.1 + seed * 2.1) * 0.4;

export function ellipseLoop(cx: number, cy: number, rx: number, ry: number, start: number, sweep: number, tilt: number): Pt[] {
  const pts: Pt[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = ((start - sweep * t) * Math.PI) / 180;
    const k = 1 + 0.05 * wave(t, 1.3) - 0.07 * t;
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    const c = Math.cos((tilt * Math.PI) / 180);
    const s = Math.sin((tilt * Math.PI) / 180);
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

export function sine(x0: number, x1: number, y: number, amp: number, waves: number): Pt[] {
  const n = 120;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = amp * (0.75 + 0.35 * wave(t, 0.4));
    return [x0 + (x1 - x0) * t, y + Math.sin(t * waves * Math.PI * 2) * a - t * 2] as Pt;
  });
}

// centre line: Catmull-Rom through the points, or straight bowed segments at corners
export function centre(stroke: Stroke): Pt[] {
  const p = stroke.pts;
  const out: Pt[] = [];
  if (stroke.corners) {
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(6, Math.round(len / 1.5));
      const bow = len * 0.025 * (i % 2 ? 1 : -1);
      for (let j = i ? 1 : 0; j <= n; j++) {
        const t = j / n;
        const off = Math.sin(t * Math.PI) * bow;
        out.push([ax + (bx - ax) * t - ((by - ay) / len) * off, ay + (by - ay) * t + ((bx - ax) / len) * off]);
      }
    }
    return out;
  }
  if (p.length > 30) return p;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(6, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = j / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

export const smooth = (t: number) => t * t * (3 - 2 * t);

export function brush(pts: Pt[], pen: number, seed: number): string {
  const n = pts.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  pts.forEach(([x, y], i) => {
    const t = i / (n - 1);
    const pressure = smooth(Math.min(1, t / 0.14)) * (0.12 + 0.88 * smooth(Math.min(1, (1 - t) / 0.3))) * (0.88 + 0.12 * wave(t, seed));
    const w = Math.max(0.35, pen * pressure) / 2;
    const [px, py] = pts[Math.max(0, i - 1)];
    const [qx, qy] = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(qx - px, qy - py) || 1;
    const nx = -(qy - py) / l;
    const ny = (qx - px) / l;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  });
  const ring = [...left, ...right.reverse()];
  const r = (v: number) => Math.round(v * 10) / 10;
  const mid = (a: Pt, b: Pt) => `${r((a[0] + b[0]) / 2)} ${r((a[1] + b[1]) / 2)}`;
  let d = `M${mid(ring[0], ring[1])}`;
  for (let i = 1; i <= ring.length; i++) {
    const c = ring[i % ring.length];
    d += `Q${r(c[0])} ${r(c[1])} ${mid(c, ring[(i + 1) % ring.length])}`;
  }
  return `${d}Z`;
}
