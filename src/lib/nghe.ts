// The Nghê of the village temple, drawn as brush strokes. Each stroke belongs to a
// part of a small 2.5D rig (see nghe-rig.ts): parts sit at different depths, so when
// the Nghê turns they slide past each other and the flat drawing reads as a body in space.
// Body lines are cobalt; its vân (curls and flames) are jade green.

import { centre, ellipseLoop, type Pt, type Stroke } from './brush';

export type Part = 'head' | 'eye' | 'jaw' | 'ear' | 'mane' | 'body' | 'legNear' | 'tail';
export type NgheStroke = Stroke & { part: Part };

export function spiral(cx: number, cy: number, r: number, turns = 1.4, start = 0, dir = 1): Pt[] {
  const n = Math.round(40 * turns);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = ((start + dir * t * turns * 360) * Math.PI) / 180;
    const rr = r * (1 - 0.82 * t);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });
}

export const dot = (x: number, y: number, r = 1.6): Pt[] => [[x - r, y], [x, y - r], [x + r, y], [x, y + r], [x - r * 0.9, y + 0.2]];

export const NGHE_BOX: [number, number] = [300, 280];
export const NGHE_PEN = 5;

// depth of each part (positive = towards the viewer) and the point it turns around
export const RIG: Record<Part, { z: number; pivot: Pt }> = {
  tail: { z: -26, pivot: [214, 196] },
  body: { z: 0, pivot: [160, 238] },
  mane: { z: 6, pivot: [148, 110] },
  legNear: { z: 18, pivot: [110, 176] },
  head: { z: 14, pivot: [128, 120] },
  ear: { z: 0, pivot: [134, 62] },
  eye: { z: 0, pivot: [98, 85] },
  jaw: { z: 0, pivot: [96, 117] },
};

export const NGHE: NgheStroke[] = [
  { part: 'head', pts: [[70, 92], [76, 72], [96, 58], [122, 56], [142, 64]] },
  { part: 'head', pts: [[84, 79], [94, 71], [109, 73]], pen: 4.4 },
  { part: 'eye', pts: ellipseLoop(98, 85, 8, 7, 200, 380, 0), pen: 3.6 },
  { part: 'eye', pts: dot(100, 85, 2.2), pen: 4.4 },
  { part: 'head', pts: [[70, 92], [56, 94], [48, 104], [54, 112], [68, 112]] },
  { part: 'head', pts: spiral(56, 102, 4.5, 1.1, 200, -1), pen: 3 },
  { part: 'head', pts: [[68, 112], [81, 116], [97, 114]] },
  { part: 'head', corners: true, pts: [[78, 114], [80, 122], [84, 115]], pen: 3.4 },
  { part: 'jaw', pts: [[60, 124], [74, 134], [97, 128]] },
  { part: 'jaw', corners: true, pts: [[71, 129], [74, 121], [78, 130]], pen: 3.4 },
  { part: 'jaw', pts: [[80, 122], [88, 124], [91, 130]], pen: 3.4 },
  { part: 'ear', corners: true, pts: [[124, 58], [136, 40], [143, 63]] },
  { part: 'head', pts: spiral(108, 50, 8, 1.3, 120, -1), pen: 3.6, tone: 'jade' },
  { part: 'head', pts: spiral(95, 66, 8, 1.2, 160, -1), pen: 3.4, tone: 'jade' },
  { part: 'jaw', pts: spiral(72, 142, 9, 1.3, 260, -1), pen: 3.8, tone: 'jade' },
  { part: 'jaw', pts: spiral(91, 148, 8, 1.3, 250, -1), pen: 3.6, tone: 'jade' },
  { part: 'mane', pts: spiral(151, 82, 14, 1.35, 200, -1), tone: 'jade' },
  { part: 'mane', pts: spiral(161, 109, 13, 1.35, 210, -1), tone: 'jade' },
  { part: 'mane', pts: spiral(155, 135, 12, 1.35, 200, -1), tone: 'jade' },
  { part: 'mane', pts: spiral(135, 98, 8.5, 1.3, 190, -1), pen: 3.8, tone: 'jade' },
  { part: 'mane', pts: spiral(139, 122, 8, 1.3, 190, -1), pen: 3.8, tone: 'jade' },
  { part: 'body', pts: [[97, 130], [94, 150], [98, 172]] },
  { part: 'body', pts: spiral(110, 160, 8, 1.3, 300, -1), pen: 3.6, tone: 'jade' },
  { part: 'body', pts: spiral(115, 183, 7, 1.3, 300, -1), pen: 3.4, tone: 'jade' },
  { part: 'legNear', pts: [[98, 172], [100, 202], [98, 236]] },
  { part: 'legNear', pts: [[122, 176], [122, 206], [124, 236]] },
  { part: 'legNear', pts: [[122, 192], [134, 188], [141, 178]], pen: 3.6, tone: 'jade' },
  { part: 'legNear', pts: spiral(141, 175, 5, 1.2, 90, -1), pen: 3, tone: 'jade' },
  { part: 'legNear', pts: [[91, 240], [104, 236], [118, 236], [129, 240]] },
  { part: 'legNear', pts: [[96, 240], [93, 247]], pen: 3 },
  { part: 'legNear', pts: [[106, 238], [104, 246]], pen: 3 },
  { part: 'legNear', pts: [[116, 238], [115, 246]], pen: 3 },
  { part: 'body', pts: [[166, 142], [187, 153], [204, 174], [212, 200]] },
  { part: 'body', pts: [[174, 143], [182, 133], [190, 136]], pen: 3.6, tone: 'jade' },
  { part: 'body', pts: [[189, 154], [199, 145], [206, 149]], pen: 3.6, tone: 'jade' },
  { part: 'body', pts: [[202, 172], [213, 165], [219, 170]], pen: 3.4, tone: 'jade' },
  { part: 'body', pts: [[176, 186], [197, 184], [214, 200], [212, 224], [196, 238], [150, 238]] },
  { part: 'body', pts: spiral(194, 210, 12, 1.4, 200, -1), pen: 4, tone: 'jade' },
  { part: 'body', pts: [[126, 198], [150, 206], [174, 200]] },
  { part: 'body', pts: [[140, 240], [154, 236], [168, 240]] },
  { part: 'body', pts: [[146, 240], [144, 247]], pen: 3 },
  { part: 'body', pts: [[157, 238], [156, 246]], pen: 3 },
  { part: 'tail', pts: [[214, 196], [234, 176], [240, 150], [230, 132], [236, 114], [250, 104]] },
  { part: 'tail', pts: spiral(254, 96, 12, 1.4, 120, -1), pen: 4.4, tone: 'jade' },
  { part: 'tail', pts: [[233, 166], [252, 160], [262, 146]], pen: 4, tone: 'jade' },
  { part: 'tail', pts: spiral(262, 141, 6, 1.2, 60, -1), pen: 3.4, tone: 'jade' },
  { part: 'tail', pts: [[230, 141], [248, 133], [256, 120]], pen: 4, tone: 'jade' },
  { part: 'tail', pts: spiral(256, 115, 5.5, 1.2, 60, -1), pen: 3.2, tone: 'jade' },
  { part: 'tail', pts: [[237, 120], [253, 112], [258, 104]], pen: 3.6, tone: 'jade' },
  { part: 'tail', pts: [[222, 186], [240, 188], [252, 180]], pen: 3.6, tone: 'jade' },
];

// The same Nghê with a gentle face: only the face strokes change, the body, vân,
// tail and paws stay exactly as drawn above. Indices refer to NGHE.
export type Mood = 'calm' | 'blink' | 'happy';

export function gentle(mood: Mood = 'calm'): NgheStroke[] {
  const eyes: NgheStroke[] =
    mood === 'blink'
      ? [{ part: 'eye', pts: [[89, 85], [97, 87.5], [106, 85]], pen: 3.4 }]
      : mood === 'happy'
        ? [{ part: 'eye', pts: [[89, 87], [97, 80.5], [106, 86]], pen: 3.6 }]
        : [
            { part: 'eye', pts: [[89, 85], [97, 80], [106, 83]], pen: 3.6 },
            { part: 'eye', pts: [[91, 88], [98, 90], [104, 88]], pen: 2.4 },
            { part: 'eye', pts: dot(98, 85.6, 2.6), pen: 4.6 },
            { part: 'eye', pts: dot(97, 84.5, 0.9), pen: 2, tone: 'paper' },
          ];
  const mouth: NgheStroke[] =
    mood === 'happy'
      ? [
          { part: 'head', pts: [[65, 113], [78, 120], [94, 115]], pen: 4 },
          { part: 'jaw', pts: [[75, 119], [76, 125], [82, 126], [84, 120]], pen: 2.8 },
          { part: 'jaw', pts: [[60, 120], [73, 127], [92, 124]], pen: 4.2 },
        ]
      : [
          { part: 'head', pts: [[66, 113], [79, 117.5], [93, 114.5]], pen: 3.8 },
          { part: 'jaw', pts: [[60, 119], [73, 125], [92, 123]], pen: 4.2 },
        ];
  const replaced = new Set([1, 2, 3, 6, 7, 8, 9, 10]);
  return [
    { part: 'head', pts: [[88, 74], [96, 70.5], [106, 72.5]], pen: 3.2 },
    ...eyes,
    ...mouth,
    ...NGHE.filter((_, i) => !replaced.has(i)),
  ];
}

// Outline of the body (head to paws) and of the tail, for colour fills in the print styles.
export const SILHOUETTE: Pt[] = [
  [70, 92], [76, 72], [96, 58], [122, 56], [142, 64], [162, 74], [174, 96], [172, 122], [166, 142], [187, 153], [204, 174],
  [212, 200], [214, 224], [196, 238], [150, 238], [140, 240], [129, 240], [118, 236], [104, 236], [91, 240], [98, 236],
  [100, 202], [98, 172], [94, 150], [97, 130], [74, 134], [60, 124], [54, 112], [48, 104], [56, 94],
];
export const TAIL_SHAPE: Pt[] = [
  [210, 192], [230, 172], [235, 150], [225, 132], [232, 112], [250, 100], [262, 98], [258, 110], [242, 118], [238, 134],
  [246, 152], [240, 178], [218, 200],
];

// Split outline for colour fills that move with the rig: the head (with snout and chin) and the body.
export const HEAD_SHAPE: Pt[] = [
  [70, 92], [76, 72], [96, 58], [122, 56], [138, 64], [132, 82], [126, 102], [118, 120], [104, 130], [97, 130], [74, 134],
  [60, 124], [54, 112], [48, 104], [56, 94],
];
export const BODY_SHAPE: Pt[] = [
  [142, 70], [162, 76], [174, 96], [172, 122], [166, 142], [187, 153], [204, 174], [212, 200], [214, 224], [196, 238],
  [150, 238], [140, 240], [129, 240], [118, 236], [104, 236], [91, 240], [98, 236], [100, 202], [98, 172], [94, 150],
  [97, 128], [120, 124], [140, 108],
];

// Faces: the gentle ones and the original fierce one, now the solemn guard expression.
export type Face = Mood | 'guard';
const FACE_IDX = [1, 2, 3, 6, 7, 8, 9, 10];
export function face(f: Face): NgheStroke[] {
  if (f === 'guard') return FACE_IDX.map((i) => NGHE[i]);
  const g = gentle(f);
  return g.slice(0, g.length - (NGHE.length - FACE_IDX.length));
}
export const BODY_STROKES: NgheStroke[] = NGHE.filter((_, i) => !FACE_IDX.includes(i));

// Colour blocks taken from the drawing itself, so the fill hugs the ink lines like a second
// woodblock printed under the first: one block for the whole body (head to paws, round the
// mane), and a band that follows the tail stroke and narrows towards its tip.
export function fills(): { body: Pt[]; tail: Pt[]; ear: Pt[] } {
  const P = (i: number) => NGHE[i].pts;
  const rev = (pts: Pt[]) => [...pts].reverse();
  const outline: Pt[] = [
    ...rev(P(0)),
    ...P(4).slice(1),
    [60, 119], [73, 125], [92, 123],
    ...P(21),
    ...P(24).slice(1),
    ...P(28),
    ...P(39),
    ...rev(P(36)).slice(1, 4),
    ...rev(P(32)),
    [160, 124], [166, 104], [158, 84], [148, 70],
  ];
  const body = centre({ pts: [...outline, outline[0], outline[1]] }).slice(0, -8);
  const line = centre({ pts: P(42) });
  const left: Pt[] = [];
  const right: Pt[] = [];
  line.forEach(([x, y], i) => {
    const [px, py] = line[Math.max(0, i - 1)];
    const [qx, qy] = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(qx - px, qy - py) || 1;
    const w = 7.5 * (1 - 0.55 * (i / line.length));
    left.push([x - ((qy - py) / l) * w, y + ((qx - px) / l) * w]);
    right.push([x + ((qy - py) / l) * w, y - ((qx - px) / l) * w]);
  });
  return { body, tail: [...left, ...right.reverse()], ear: P(11) };
}
