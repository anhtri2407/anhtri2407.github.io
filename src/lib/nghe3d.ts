// The Nghê as a small 3D model, drawn as a 2D doodle from any angle (2.5D).
// Body parts are soft volumes (ellipsoids) placed in space; at a given turn angle each one is
// projected to an ellipse, filled and outlined with the brush, and painted far-to-near so near
// parts hide far ones. Eyes, nose, mouth and the jade vân are decals on those surfaces: they
// squash as they turn away and vanish round the back. One model gives a whole sprite turnaround.

import { brush, centre, type Pt } from './brush';
import { spiral } from './nghe';

type V3 = [number, number, number];
type Vol = { c: V3; r: V3; roll?: number };
type Decal = { at: V3; n: V3; kind: 'curl' | 'eye' | 'nose'; size: number; spin?: number };
export type Mark = { d: string; tone: 'fill' | 'ink' | 'jade' | 'tail' | 'paper'; depth: number };

const CX = 150;
const rad = (a: number) => (a * Math.PI) / 180;

const VOLUMES: Record<string, Vol> = {
  torso: { c: [158, 184, 0], r: [42, 28, 25] },
  chest: { c: [116, 138, 0], r: [23, 37, 23], roll: -18 },
  haunchN: { c: [186, 211, 14], r: [28, 27, 12] },
  haunchF: { c: [186, 211, -14], r: [28, 27, 12] },
  legN: { c: [106, 202, 12], r: [9, 34, 9] },
  legF: { c: [106, 202, -12], r: [9, 34, 9] },
  pawN: { c: [108, 236, 13], r: [14, 5, 9] },
  pawF: { c: [108, 236, -13], r: [14, 5, 9] },
  hpawN: { c: [154, 236, 18], r: [15, 5, 8] },
  hpawF: { c: [154, 236, -18], r: [15, 5, 8] },
  head: { c: [102, 86, 0], r: [30, 27, 25] },
  muzzle: { c: [67, 104, 0], r: [20, 12.5, 14], roll: 8 },
};

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const curl = (at: V3, n: V3, size: number, spin = 1): Decal => ({ at, n: norm(n), kind: 'curl', size, spin });

const DECALS: Decal[] = [
  { at: [91, 82, 21], n: norm([-0.35, -0.1, 1]), kind: 'eye', size: 8 },
  { at: [91, 82, -21], n: norm([-0.35, -0.1, -1]), kind: 'eye', size: 8 },
  { at: [48, 102, 0], n: [-1, 0, 0], kind: 'nose', size: 4 },
  curl([108, 58, 0], [0, -1, 0], 7),
  curl([145, 92, 15], [0.4, -0.2, 1], 11),
  curl([150, 114, 17], [0.4, 0, 1], 10.5),
  curl([145, 134, 15], [0.3, 0.2, 1], 9.5),
  curl([145, 92, -15], [0.4, -0.2, -1], 11, -1),
  curl([150, 114, -17], [0.4, 0, -1], 10.5, -1),
  curl([145, 134, -15], [0.3, 0.2, -1], 9.5, -1),
  curl([156, 82, 0], [1, -0.6, 0], 10),
  curl([174, 156, 0], [0.3, -1, 0], 6),
  curl([192, 166, 0], [0.5, -1, 0], 5.5),
  curl([206, 180, 0], [0.8, -0.8, 0], 5),
  curl([188, 212, 26], [0, 0, 1], 10),
  curl([188, 212, -26], [0, 0, -1], 10, -1),
  curl([98, 160, 9], [-1, 0, 0.4], 6),
  curl([98, 160, -9], [-1, 0, -0.4], 6, -1),
  curl([74, 128, 9], [-0.6, 0.8, 0.3], 7),
  curl([74, 128, -9], [-0.6, 0.8, -0.3], 7, -1),
];

const TAIL: V3[] = [[208, 196, 0], [230, 178, 4], [239, 154, 6], [230, 135, 4], [236, 116, 2], [250, 104, 0]];
const EARS: [V3, V3, V3][] = [
  [[120, 64, 14], [132, 40, 16], [140, 66, 12]],
  [[120, 64, -14], [132, 40, -16], [140, 66, -12]],
];

export function nghe3d(turn: number): Mark[] {
  const c = Math.cos(rad(turn));
  const s = Math.sin(rad(turn));
  const proj = ([x, y, z]: V3): Pt => [CX + (x - CX) * c + z * s, y];
  const depth = ([x, , z]: V3) => -(x - CX) * s + z * c;
  const facing = ([x, , z]: V3) => -x * s + z * c;
  const marks: Mark[] = [];
  let seed = 1;

  for (const [name, v] of Object.entries(VOLUMES)) {
    // project the three axes of the ellipsoid, then take the outline ellipse of their spread
    const ro = rad(v.roll ?? 0);
    const axes: V3[] = [
      [v.r[0] * Math.cos(ro), v.r[0] * Math.sin(ro), 0],
      [-v.r[1] * Math.sin(ro), v.r[1] * Math.cos(ro), 0],
      [0, 0, v.r[2]],
    ];
    let a = 0, b = 0, d = 0;
    for (const [x, y, z] of axes) {
      const px = x * c + z * s;
      a += px * px;
      b += px * y;
      d += y * y;
    }
    const tr = (a + d) / 2;
    const det = Math.sqrt(((a - d) / 2) ** 2 + b * b);
    const r1 = Math.sqrt(tr + det);
    const r2 = Math.sqrt(Math.max(1, tr - det));
    const ang = 0.5 * Math.atan2(2 * b, a - d);
    const [cx, cy] = proj(v.c);
    const loop: Pt[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      const k = 1 + 0.025 * Math.sin(t * 3 + seed);
      const ex = Math.cos(t) * r1 * k;
      const ey = Math.sin(t) * r2 * k;
      loop.push([cx + ex * Math.cos(ang) - ey * Math.sin(ang), cy + ex * Math.sin(ang) + ey * Math.cos(ang)]);
    }
    const dz = depth(v.c);
    marks.push({ d: `M${loop.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`, tone: 'fill', depth: dz });
    // outline drawn slightly open, like a hand closing the loop
    const open = loop.slice(4, 76 - 6);
    marks.push({ d: brush(centre({ pts: [...open, ...loop.slice(0, 8)] }), name.startsWith('paw') || name.startsWith('hpaw') ? 4.2 : 5.4, seed++), tone: 'ink', depth: dz + 0.01 });
  }

  for (const ear of EARS) {
    const pts = ear.map(proj);
    const dz = depth(ear[1]) - 2;
    marks.push({ d: `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`, tone: 'fill', depth: dz });
    marks.push({ d: brush(centre({ pts, corners: true }), 5, seed++), tone: 'ink', depth: dz + 0.01 });
  }

  // tail: a red band along a curve in space, then the ink line
  const tail = centre({ pts: TAIL.map(proj) });
  const left: Pt[] = [];
  const right: Pt[] = [];
  tail.forEach(([x, y], i) => {
    const [px, py] = tail[Math.max(0, i - 1)];
    const [qx, qy] = tail[Math.min(tail.length - 1, i + 1)];
    const l = Math.hypot(qx - px, qy - py) || 1;
    const w = 7 * (1 - 0.55 * (i / tail.length));
    left.push([x - ((qy - py) / l) * w, y + ((qx - px) / l) * w]);
    right.push([x + ((qy - py) / l) * w, y - ((qx - px) / l) * w]);
  });
  const tz = depth(TAIL[2]) - 30 * Math.abs(c);
  marks.push({ d: `M${[...left, ...right.reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`, tone: 'tail', depth: tz });
  marks.push({ d: brush(tail, 5.4, seed++), tone: 'ink', depth: tz + 0.01 });
  const tip = proj([254, 96, 0]);
  marks.push({ d: brush(centre({ pts: spiral(tip[0], tip[1], 11, 1.4, 120, -1) }), 4.4, seed++), tone: 'jade', depth: tz + 0.02 });

  for (const dc of DECALS) {
    const f = facing(dc.n);
    if (f < 0.12) continue;
    const [x, y] = proj(dc.at);
    const dz = depth(dc.at) + 0.5;
    // squash along the direction the surface turns away
    const nx = dc.n[0] * c + dc.n[2] * s;
    const ny = dc.n[1];
    const sq = Math.max(0.25, f);
    const ang = Math.atan2(ny, nx);
    const squash = (pts: Pt[]): Pt[] =>
      pts.map(([px, py]) => {
        const lx = px - x;
        const ly = py - y;
        const u = lx * Math.cos(ang) + ly * Math.sin(ang);
        const v = -lx * Math.sin(ang) + ly * Math.cos(ang);
        return [x + u * sq * Math.cos(ang) - v * Math.sin(ang), y + u * sq * Math.sin(ang) + v * Math.cos(ang)];
      });
    if (dc.kind === 'curl') {
      marks.push({ d: brush(centre({ pts: squash(spiral(x, y, dc.size, 1.35, dc.spin === -1 ? 340 : 200, dc.spin ?? -1)) }), 3.6, seed++), tone: 'jade', depth: dz });
    } else if (dc.kind === 'eye') {
      const w = dc.size;
      marks.push({ d: brush(centre({ pts: squash([[x - w, y + 1], [x, y - 4], [x + w, y]]) }), 3.8, seed++), tone: 'ink', depth: dz });
      const p = squash([[x, y + 2]])[0];
      marks.push({ d: brush(centre({ pts: [[p[0] - 2.4, p[1]], [p[0], p[1] - 2.4], [p[0] + 2.4, p[1]], [p[0], p[1] + 2.4], [p[0] - 2.2, p[1] + 0.2]] }), 4.8, seed++), tone: 'ink', depth: dz + 0.01 });
      marks.push({ d: brush(centre({ pts: [[p[0] - 1, p[1] - 1], [p[0] - 0.4, p[1] - 1.6], [p[0] + 0.2, p[1] - 1], [p[0] - 0.9, p[1] - 0.8]] }), 1.8, seed++), tone: 'paper', depth: dz + 0.02 });
    } else {
      marks.push({ d: brush(centre({ pts: [[x - 4, y], [x, y - 3.6], [x + 4, y], [x, y + 3.6], [x - 3.8, y + 0.3]] }), 5.6, seed++), tone: 'ink', depth: dz });
      // a gentle smile just under the nose, curving across the muzzle
      const smile: V3[] = [[60, 113, -10], [55, 116, -4], [53, 115, 0], [55, 116, 4], [60, 113, 10]];
      const visible = smile.filter(([, , z]) => z * c - (60 - CX) * s > -6);
      if (visible.length > 2) marks.push({ d: brush(centre({ pts: visible.map(proj) }), 3.2, seed++), tone: 'ink', depth: dz });
    }
  }
  return marks.sort((m, n) => m.depth - n.depth);
}
