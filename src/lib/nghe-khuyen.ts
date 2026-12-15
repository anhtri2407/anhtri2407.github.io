// Khuyển nghê: the dog-like Nghê of village temples (research notes in AGENTS.md).
// A slim, friendly dog with big ears, big eyes, raised neck, tucked belly, a bell
// collar (lục lạc), a crest (kỳ) along the spine and a tail raised like a ngọc như ý.
// The vân (curls, scrolls or flames, in jade) can be laid out in three ways.

import type { Pt, Stroke } from './brush';
import { dot, spiral } from './nghe';

export type Layout = 'oc' | 'may' | 'lua';
const J = 'jade' as const;

// a cloud scroll: curls in at both ends, opposite ways, joined by a soft curve (mây cuộn)
function scroll(a: Pt, b: Pt, r: number, bend = 0.25): Pt[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const start = spiral(a[0], a[1], r, 1.15, ang + 90, -1).reverse();
  const end = spiral(b[0], b[1], r * 0.8, 1.15, ang - 90, -1);
  const mid: Pt = [(a[0] + b[0]) / 2 - (dy / len) * len * bend, (a[1] + b[1]) / 2 + (dx / len) * len * bend];
  return [...start, mid, ...end];
}

// a flame tuft (chớp lửa): sweeps from its root and flicks into a small hook
function flame(root: Pt, len: number, angle: number, bend = 18): Pt[] {
  const a = (angle * Math.PI) / 180;
  const b = ((angle + bend) * Math.PI) / 180;
  const tip: Pt = [root[0] + Math.cos(b) * len, root[1] + Math.sin(b) * len];
  const mid: Pt = [root[0] + Math.cos(a) * len * 0.55, root[1] + Math.sin(a) * len * 0.55];
  const hook: Pt = [tip[0] + Math.cos(b + 2) * len * 0.18, tip[1] + Math.sin(b + 2) * len * 0.18];
  return [root, mid, tip, hook];
}

// the dog itself, drawn in long continuous strokes like a sitting dog seen from the side:
// one line from the nose over the head, nape and back to the rump; one from the chin down
// the throat and the forechest into the front leg
function base(): Stroke[] {
  return [
    { pts: [[62, 101], [73, 97], [84, 92], [89, 78], [105, 66], [126, 66], [140, 79], [150, 101], [162, 123], [182, 142], [198, 162], [206, 186]] },
    { pts: [[64, 117], [79, 121.5], [96, 124], [105, 137], [101, 153], [96, 169], [97, 191], [99, 213], [97, 236]] },
    { pts: [[62, 101], [57.5, 108], [64, 117]], pen: 4.6 },
    { pts: dot(61, 104, 3.6), pen: 5.6 },
    { pts: [[66, 112.5], [76, 115.5], [86, 113]], pen: 3.2 },
    { pts: [[86, 83], [92, 78], [100, 78.5], [105, 84]], pen: 3.4 },
    { pts: [[88, 86.5], [96, 88.5], [103.5, 85.5]], pen: 2.6 },
    { pts: dot(96, 83.5, 2.6), pen: 4.6 },
    { pts: dot(95, 82.4, 0.9), pen: 2, tone: 'paper' },
    { pts: [[112, 67], [115, 46], [124, 33], [134, 44], [137, 62], [131, 75]] },
    { pts: [[103, 130], [119, 136.5], [143, 127]], pen: 3.2 },
    { pts: [[112, 145], [113, 140], [119, 139], [123, 144], [121, 151], [115, 152], [112, 146]], pen: 3, tone: 'gold' },
    { pts: [[115, 148], [120, 148]], pen: 2.2, tone: 'gold' },
    { pts: [[118, 236], [117, 212], [118, 190], [121, 172], [137, 180], [156, 180], [170, 174]] },
    { pts: [[91, 239], [104, 235], [116, 236], [125, 239]] },
    { pts: [[201, 172], [208, 194], [206, 217], [196, 233], [178, 239.5], [148, 239.5]] },
    { pts: [[167, 178], [181, 192], [187, 212], [181, 229]], pen: 3.8 },
    { pts: [[134, 240], [148, 236], [162, 237.5], [171, 240]] },
    { pts: [[205, 184], [222, 170], [230, 151], [227, 134], [222, 124]] },
  ];
}

const tone = (s: Stroke[]): Stroke[] => s.map((x) => ({ ...x, tone: J }));

// A · Phật ốc: snail-shell curls in tidy rows, shrinking along the spine
function oc(): Stroke[] {
  return tone([
    ...[[92, 74], [103, 68]].map(([x, y]) => ({ pts: spiral(x, y, 4.6, 1.3, 200, -1), pen: 3 })),
    ...[[153, 78], [164, 98], [175, 118]].map(([x, y]) => ({ pts: spiral(x, y, 8, 1.35, 200, -1), pen: 3.8 })),
    ...[[136, 96], [141, 115]].map(([x, y]) => ({ pts: spiral(x, y, 5.8, 1.3, 200, -1), pen: 3.3 })),
    ...[[191, 134, 6.4], [205, 150, 5.8], [214, 168, 5.2], [219, 186, 4.6]].map(([x, y, r]) => ({ pts: spiral(x, y, r, 1.3, 200, -1), pen: 3.2 })),
    { pts: spiral(108, 160, 4.6, 1.3, 300, -1), pen: 3 },
    { pts: spiral(190, 210, 9, 1.4, 200, -1), pen: 3.6 },
    { pts: spiral(173, 227, 5, 1.3, 200, -1), pen: 3 },
    { pts: spiral(231, 121, 9.5, 1.4, 160, -1), pen: 3.8 },
    { pts: spiral(245, 112, 7, 1.35, 100, -1), pen: 3.4 },
    { pts: spiral(239, 98, 5.6, 1.3, 40, -1), pen: 3.2 },
  ]);
}

// B · Mây như ý: flowing cloud scrolls; the tail ends in a ruyi cloud
function may(): Stroke[] {
  return tone([
    { pts: scroll([90, 70], [126, 60], 5, 0.18), pen: 3 },
    { pts: scroll([140, 80], [150, 116], 7, -0.28), pen: 3.6 },
    { pts: scroll([132, 100], [140, 132], 6, -0.28), pen: 3.4 },
    { pts: scroll([158, 120], [192, 154], 6, -0.22), pen: 3.4 },
    { pts: scroll([196, 162], [205, 184], 4.5, -0.25), pen: 3 },
    { pts: scroll([104, 160], [114, 168], 4, 0.3), pen: 2.8 },
    { pts: scroll([180, 204], [200, 220], 7, 0.3), pen: 3.4 },
    { pts: scroll([224, 130], [246, 118], 8, -0.35), pen: 3.8 },
    { pts: scroll([246, 118], [236, 100], 6, -0.35), pen: 3.4 },
    { pts: scroll([122, 192], [126, 204], 3.5, 0.3), pen: 2.6 },
  ]);
}

// C · Chớp lửa: flame tufts at the nape, along the crest, at elbows and hocks, a flame fan for a tail
function lua(): Stroke[] {
  return tone([
    ...[[140, 78, 26, -30], [146, 96, 28, -18], [148, 116, 26, -6], [144, 134, 22, 6]].map(([x, y, l, a]) => ({ pts: flame([x, y], l, a), pen: 3.6 })),
    ...[[160, 118, 18], [174, 133, 16], [187, 148, 14], [198, 164, 12]].map(([x, y, l]) => ({ pts: flame([x, y], l, -70, 25), pen: 3.2 })),
    { pts: flame([119, 190], 16, 10, 25), pen: 3.2 },
    { pts: flame([206, 214], 18, -10, 30), pen: 3.4 },
    { pts: flame([206, 226], 14, 10, 30), pen: 3 },
    ...[[232, 134, 26, -60], [234, 142, 26, -25], [233, 154, 22, 5]].map(([x, y, l, a]) => ({ pts: flame([x, y], l, a, 22), pen: 3.6 })),
    { pts: spiral(110, 162, 5, 1.3, 300, -1), pen: 3 },
  ]);
}

export const khuyen = (layout: Layout): Stroke[] => [...base(), ...({ oc, may, lua })[layout]()];
