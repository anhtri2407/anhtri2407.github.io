// The hand-drawn Nghê bound to a 2.5D skeleton. The skeleton never shows: it only gives
// every original stroke a depth, by the bone it belongs to. Turning the skeleton slides
// near strokes one way and far strokes the other, so the same hand-drawn lines turn in
// space. Far-side copies (the other ear, legs, mane) are drawn behind the colour block,
// so they peek out only where a real body would let them be seen.

import { brush, centre, type Pt, type Stroke } from './brush';
import { NGHE, face, spiral, type Face } from './nghe';

export type Mark = { d: string; tone: 'fill' | 'tail' | 'ink' | 'jade' | 'paper' };

const CX = 150;
// depth of each original stroke (index in NGHE), by bone; silhouette lines sit on the midline
const Z: Record<number, number> = {
  0: 0, 4: 2, 5: 6, 11: 12, 12: 0, 13: 14,
  14: 6, 15: 6, 16: 12, 17: 12, 18: 12, 19: 8, 20: 8,
  21: 2, 22: 8, 23: 8, 24: 12, 25: 12, 26: 12, 27: 12, 28: 13, 29: 13, 30: 13, 31: 13,
  32: 0, 33: 0, 34: 0, 35: 0, 36: 4, 37: 22, 38: 4, 39: 16, 40: 16, 41: 16,
};
const FACE_Z = 18;
const TAIL_Z = -8;
// the far side: strokes copied to the other side of the body, so a full turn shows both sides
const FAR: [number, number][] = [
  [11, -12], [13, -14], [14, -6], [15, -6], [16, -12], [17, -12], [18, -12], [19, -8], [20, -8], [22, -8], [23, -8],
  [24, -12], [25, -12], [26, -12], [27, -12], [28, -13], [29, -13], [30, -13], [31, -13], [37, -22], [39, -16], [40, -16], [41, -16],
];
// anything this far behind the midline goes under the colour block and is hidden by it
const HIDE = -9;

// half-width of the body at each outline stroke: drawn twice, at +w and -w, so the body has
// real breadth when seen from the front (both copies coincide in the side view)
const THICK: Record<number, number> = {};
// strokes drawn once per side (near / far)
const SIDED: Record<number, number> = { 24: 17, 25: 17, 26: 17, 27: 17, 28: 18, 29: 18, 30: 18, 31: 18, 39: 30, 40: 30, 41: 30, 11: 18, 16: 20, 17: 22, 18: 20, 19: 12, 20: 12, 22: 12, 23: 12, 37: 34, 13: 18, 14: 9, 15: 9 };
// curls on the back of the head, for views from behind
const NAPE: Pt[][] = [spiral(128, 63, 6, 1.3, 200, -1), spiral(139, 76, 7, 1.3, 200, -1)];

type Feature = { pts: Pt[]; pen: number; tone: Mark['tone']; anchor: Pt; z: number; n: [number, number] };

export function skinned(turn: number, mood: Face = 'calm'): Mark[] {
  const c = Math.cos((turn * Math.PI) / 180);
  const s = Math.sin((turn * Math.PI) / 180);
  const T = (pts: Pt[], z: number): Pt[] => pts.map(([x, y]) => [CX + (x - CX) * c + z * s, y]);
  const mean = (pts: Pt[]) => pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const depthOf = (pts: Pt[], z: number) => z * c - (mean(pts) - CX) * s;
  const poly = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  const items: { m: Mark; depth: number }[] = [];
  const toneOf = (st: Stroke): Mark['tone'] => (st.tone === 'jade' ? 'jade' : st.tone === 'paper' ? 'paper' : 'ink');
  const add = (st: Stroke, z: number, seed: number, scale = 1.25) =>
    items.push({ m: { d: brush(centre({ ...st, pts: T(st.pts, z) }), (st.pen ?? 5) * scale, seed), tone: toneOf(st) }, depth: depthOf(st.pts, z) });

  // features that face the viewer like decals on a sphere: squash as they turn away, mirror on the far side
  const feature = (f: Feature, seed: number) => {
    for (const side of [1, -1]) {
      const [nx, nz] = [f.n[0], f.n[1] * side];
      const facing = -nx * s + nz * c;
      if (facing < 0.08) continue;
      const k = Math.min(1, Math.max(0.3, facing / Math.hypot(nx, f.n[1]))) * side;
      const [ax, ay] = T([f.anchor], f.z * side)[0];
      const pts = f.pts.map(([x, y]) => [ax + (x - f.anchor[0]) * k, ay + (y - f.anchor[1])] as Pt);
      items.push({ m: { d: brush(centre({ pts }), f.pen, seed + (side > 0 ? 0 : 500)), tone: f.tone }, depth: depthOf([f.anchor], f.z * side) + 1.5 });
    }
  };

  // tail: a red band and its strokes
  const tailIdx = NGHE.map((st, i) => (st.part === 'tail' ? i : -1)).filter((i) => i >= 0);
  const tail = centre({ pts: T(NGHE[42].pts, TAIL_Z) });
  const L: Pt[] = [];
  const R: Pt[] = [];
  tail.forEach(([x, y], i) => {
    const [px, py] = tail[Math.max(0, i - 1)];
    const [qx, qy] = tail[Math.min(tail.length - 1, i + 1)];
    const l = Math.hypot(qx - px, qy - py) || 1;
    const w = 7.5 * (1 - 0.55 * (i / tail.length));
    L.push([x - ((qy - py) / l) * w, y + ((qx - px) / l) * w]);
    R.push([x + ((qy - py) / l) * w, y - ((qx - px) / l) * w]);
  });
  items.push({ m: { d: poly([...L, ...R.reverse()]), tone: 'tail' }, depth: depthOf(NGHE[42].pts, TAIL_Z) - 0.01 });
  tailIdx.forEach((i) => add(NGHE[i], TAIL_Z, i));

  // body strokes: outlines on both edges of the body, sided strokes on each side, the rest on the midline
  const faceIdx = new Set([1, 2, 3, 5, 6, 7, 8, 9, 10]);
  NGHE.forEach((st, i) => {
    if (faceIdx.has(i) || st.part === 'tail') return;
    if (THICK[i]) {
      add(st, THICK[i], i);
      add(st, -THICK[i], i);
    } else if (SIDED[i]) {
      add(st, SIDED[i], i);
      add(st, -SIDED[i], 200 + i);
    } else add(st, Z[i] ?? 0, i);
  });
  NAPE.forEach((pts, k) => {
    add({ pts, pen: 3.4, tone: 'jade' }, 16, 600 + k);
    add({ pts, pen: 3.4, tone: 'jade' }, -16, 610 + k);
  });

  // each front leg has its own colour, so the near one hides the far one
  for (const side of [1, -1]) {
    const z = 17 * side;
    const leg = [...T(NGHE[24].pts, z), ...T(NGHE[28].pts, z + side), ...T([...NGHE[25].pts].reverse(), z)];
    items.push({ m: { d: poly(centre({ pts: [...leg, leg[0], leg[1]] }).slice(0, -8)), tone: 'fill' }, depth: depthOf(NGHE[24].pts, z) - 0.02 });
  }

  // the face: eyes, brow, nostril and mouth as decals on both sides of the head
  const fs = face(mood);
  fs.forEach((st, k) => {
    const isMouth = st.part === 'jaw' || (st.part === 'head' && st.pts[0][1] > 105);
    const anchor: Pt = isMouth ? [79, 119] : st.part === 'eye' ? [97, 85] : [97, 72];
    feature({ pts: st.pts, pen: (st.pen ?? 5) * 1.2, tone: toneOf(st), anchor, z: isMouth ? 7 : 21, n: isMouth ? [-0.8, 0.6] : [-0.42, 0.9] }, 100 + k);
  });
  feature({ pts: NGHE[5].pts, pen: 3.6, tone: 'ink', anchor: [56, 102], z: 6, n: [-0.75, 0.66] }, 90);

  // the colour block: the body outline on each edge, so the block has breadth too
  for (const side of [1, -1]) {
    const P = (i: number) => T(NGHE[i].pts, (THICK[i] ?? SIDED[i] ?? Z[i] ?? 0) * side);
    const rev = (pts: Pt[]) => [...pts].reverse();
    const outline: Pt[] = [
      ...rev(P(0)), ...P(4).slice(1), ...T([[60, 119], [73, 125], [92, 123]], 9 * side),
      ...P(21), ...T([[100, 202], [110, 238], [130, 240]], 17 * side), ...P(39), ...rev(P(36)).slice(1, 4), ...rev(P(32)),
      ...T([[160, 124], [166, 104], [158, 84], [148, 70]], 20 * side),
    ];
    items.push({ m: { d: poly(centre({ pts: [...outline, outline[0], outline[1]] }).slice(0, -8)), tone: 'fill' }, depth: HIDE + side * 0.001 });
    items.push({ m: { d: poly(T(NGHE[11].pts, 18 * side)), tone: 'fill' }, depth: depthOf(NGHE[11].pts, 18 * side) - 0.02 });
  }

  return items.sort((a, b) => a.depth - b.depth).map((x) => x.m);
}
