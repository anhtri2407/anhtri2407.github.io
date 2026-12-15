// The Nghê as a character sheet: the same gentle, dignified Nghê drawn from three
// angles (side, three-quarter, front; mirror them for the other side) with three
// expressions each. Body lines cobalt, vân (curls and flames) jade. Like sprites in a
// game, the page swaps between these drawings instead of distorting one.

import type { Pt, Stroke } from './brush';
import { dot, spiral } from './nghe';

export type Angle = 'side' | 'three' | 'front';
export type Expr = 'calm' | 'blink' | 'happy';
export type Part = 'head' | 'face' | 'body' | 'legs' | 'tail' | 'mane';
export type SpriteStroke = Stroke & { part: Part };

const J = 'jade' as const;
const mirror = (pts: Pt[], axis = 150): Pt[] => pts.map(([x, y]) => [2 * axis - x, y]);

// eyes for each expression: a calm eye is a soft upper lid with the pupil tucked under it
function eye(x: number, y: number, w: number, expr: Expr, pen = 3.8): Stroke[] {
  if (expr === 'blink') return [{ pts: [[x - w, y - 1], [x, y + 2], [x + w, y - 1]], pen }];
  if (expr === 'happy') return [{ pts: [[x - w, y + 2], [x, y - 4], [x + w, y + 2]], pen }];
  return [
    { pts: [[x - w, y], [x, y - 4], [x + w, y - 1]], pen },
    { pts: dot(x, y + 2.5, w * 0.24), pen: pen * 1.15 },
  ];
}

function side(expr: Expr): SpriteStroke[] {
  const face: Stroke[] = [
    ...eye(97, 83, 9, expr),
    expr === 'happy'
      ? { pts: [[74, 113], [84, 121], [97, 116]], pen: 3.8 }
      : { pts: [[74, 114], [84, 118], [96, 114]], pen: 3.6 },
  ];
  return [
    ...face.map((s) => ({ ...s, part: 'face' as const })),
    ...([
      { pts: [[72, 96], [74, 76], [92, 60], [118, 56], [140, 64]] },
      { pts: [[72, 96], [60, 98], [54, 106], [60, 114], [74, 114]] },
      { pts: dot(58, 103, 3), pen: 5 },
      { pts: [[66, 121], [78, 127], [92, 124]], pen: 3.8 },
      { pts: [[124, 62], [134, 47], [145, 61], [137, 71]] },
      { pts: spiral(110, 53, 7, 1.3, 120, -1), pen: 3.4, tone: J },
      { pts: spiral(96, 68, 6, 1.2, 160, -1), pen: 3.2, tone: J },
      { pts: spiral(77, 136, 8, 1.3, 260, -1), pen: 3.6, tone: J },
      { pts: spiral(93, 140, 7, 1.3, 250, -1), pen: 3.4, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'head' as const })),
    ...([
      { pts: spiral(150, 84, 13, 1.35, 200, -1), tone: J },
      { pts: spiral(158, 110, 12, 1.35, 210, -1), tone: J },
      { pts: spiral(152, 134, 11, 1.35, 200, -1), tone: J },
      { pts: spiral(135, 100, 8, 1.3, 190, -1), pen: 3.6, tone: J },
      { pts: spiral(138, 124, 7, 1.3, 190, -1), pen: 3.6, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'mane' as const })),
    ...([
      { pts: [[98, 129], [96, 150], [100, 172]] },
      { pts: spiral(112, 160, 7, 1.3, 300, -1), pen: 3.4, tone: J },
      { pts: spiral(116, 182, 6, 1.3, 300, -1), pen: 3.2, tone: J },
      { pts: [[164, 142], [186, 154], [203, 176], [210, 202]] },
      { pts: spiral(177, 140, 6, 1.2, 140, -1), pen: 3.2, tone: J },
      { pts: spiral(193, 153, 6, 1.2, 140, -1), pen: 3.2, tone: J },
      { pts: spiral(205, 171, 5, 1.2, 140, -1), pen: 3, tone: J },
      { pts: [[176, 188], [196, 186], [212, 202], [210, 226], [194, 238], [150, 238]] },
      { pts: spiral(194, 212, 11, 1.4, 200, -1), pen: 3.8, tone: J },
      { pts: [[126, 200], [150, 207], [174, 201]] },
      { pts: [[140, 240], [154, 236], [168, 240]] },
    ] as Stroke[]).map((s) => ({ ...s, part: 'body' as const })),
    ...([
      { pts: [[100, 172], [102, 204], [100, 236]] },
      { pts: [[122, 176], [122, 206], [124, 236]] },
      { pts: [[93, 239], [108, 234], [120, 234], [131, 239]] },
    ] as Stroke[]).map((s) => ({ ...s, part: 'legs' as const })),
    ...([
      { pts: [[212, 198], [232, 178], [238, 152], [228, 134], [234, 116], [248, 106]] },
      { pts: spiral(252, 98, 11, 1.4, 120, -1), pen: 4.2, tone: J },
      { pts: [[232, 166], [250, 162], [258, 150]], pen: 3.8, tone: J },
      { pts: spiral(258, 145, 5, 1.2, 60, -1), pen: 3.2, tone: J },
      { pts: [[230, 142], [246, 135], [252, 124]], pen: 3.8, tone: J },
      { pts: spiral(252, 119, 5, 1.2, 60, -1), pen: 3, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'tail' as const })),
  ];
}

function three(expr: Expr): SpriteStroke[] {
  const face: Stroke[] = [
    ...eye(104, 84, 8.5, expr),
    ...eye(131, 83, 6, expr, 3.4),
    expr === 'happy'
      ? { pts: [[82, 118], [93, 127], [106, 121]], pen: 3.8 }
      : { pts: [[82, 118], [92, 123], [104, 120]], pen: 3.6 },
  ];
  return [
    ...face.map((s) => ({ ...s, part: 'face' as const })),
    ...([
      { pts: [[84, 92], [88, 70], [108, 56], [134, 55], [152, 66], [157, 88]] },
      { pts: [[157, 88], [153, 108], [139, 119]] },
      { pts: [[84, 92], [72, 98], [70, 110], [80, 118]] },
      { pts: [[80, 118], [96, 128], [116, 124], [128, 120]], pen: 3.8 },
      { pts: dot(75, 103, 3.4), pen: 5.2 },
      { pts: [[100, 61], [103, 45], [117, 57]] },
      { pts: [[141, 58], [151, 44], [158, 63]] },
      { pts: spiral(125, 51, 7, 1.3, 120, -1), pen: 3.4, tone: J },
      { pts: spiral(104, 71, 5, 1.2, 160, -1), pen: 3, tone: J },
      { pts: spiral(131, 71, 4, 1.2, 160, -1), pen: 2.8, tone: J },
      { pts: spiral(90, 134, 7, 1.3, 260, -1), pen: 3.4, tone: J },
      { pts: spiral(106, 139, 7, 1.3, 250, -1), pen: 3.4, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'head' as const })),
    ...([
      { pts: spiral(164, 82, 11, 1.35, 200, -1), tone: J },
      { pts: spiral(167, 106, 11, 1.35, 210, -1), tone: J },
      { pts: spiral(158, 128, 10, 1.35, 200, -1), tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'mane' as const })),
    ...([
      { pts: [[96, 140], [92, 162], [94, 186]] },
      { pts: [[141, 128], [149, 152], [151, 178]] },
      { pts: spiral(111, 158, 7, 1.3, 300, -1), pen: 3.4, tone: J },
      { pts: spiral(128, 162, 7, 1.3, 300, -1), pen: 3.4, tone: J },
      { pts: spiral(119, 182, 6, 1.3, 300, -1), pen: 3.2, tone: J },
      { pts: [[170, 122], [193, 139], [208, 165], [213, 194]] },
      { pts: spiral(184, 128, 5, 1.2, 140, -1), pen: 3, tone: J },
      { pts: spiral(199, 146, 5, 1.2, 140, -1), pen: 3, tone: J },
      { pts: [[160, 200], [188, 194], [211, 206], [213, 228], [199, 238], [158, 238]] },
      { pts: spiral(192, 216, 10, 1.4, 200, -1), pen: 3.6, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'body' as const })),
    ...([
      { pts: [[94, 186], [95, 212], [93, 236]] },
      { pts: [[113, 190], [113, 236]] },
      { pts: [[86, 239], [101, 234], [119, 239]] },
      { pts: [[134, 192], [134, 236]] },
      { pts: [[151, 180], [152, 236]] },
      { pts: [[128, 239], [142, 234], [157, 239]] },
    ] as Stroke[]).map((s) => ({ ...s, part: 'legs' as const })),
    ...([
      { pts: [[213, 196], [231, 178], [236, 152], [226, 134], [232, 116], [246, 106]] },
      { pts: spiral(250, 98, 11, 1.4, 120, -1), pen: 4.2, tone: J },
      { pts: [[231, 166], [249, 162], [257, 150]], pen: 3.8, tone: J },
      { pts: spiral(257, 145, 5, 1.2, 60, -1), pen: 3.2, tone: J },
      { pts: [[229, 142], [245, 135], [251, 124]], pen: 3.8, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'tail' as const })),
  ];
}

function front(expr: Expr): SpriteStroke[] {
  const both = (s: Stroke[]): Stroke[] => [...s, ...s.map((x) => ({ ...x, pts: mirror(x.pts) }))];
  const face: Stroke[] = [
    ...eye(130, 84, 8.5, expr),
    ...eye(170, 84, 8.5, expr),
    { pts: [[150, 104], [150, 110]], pen: 3 },
    expr === 'happy'
      ? { pts: [[136, 111], [143, 119], [150, 112], [157, 119], [164, 111]], pen: 3.6 }
      : { pts: [[138, 112], [144, 116], [150, 112], [156, 116], [162, 112]], pen: 3.4 },
  ];
  return [
    ...face.map((s) => ({ ...s, part: 'face' as const })),
    ...([
      { pts: [[110, 92], [112, 70], [130, 56], [150, 52], [170, 56], [188, 70], [190, 92]] },
      ...both([{ pts: [[110, 92], [108, 108], [121, 121]] }]),
      { pts: [[126, 104], [133, 118], [150, 124], [167, 118], [174, 104]], pen: 3.8 },
      { corners: true, pts: [[143, 97], [157, 97], [150, 104], [143, 97]], pen: 4.4 },
      ...both([{ pts: [[117, 63], [109, 47], [126, 56]] }]),
      { pts: spiral(150, 47, 7, 1.3, 270, 1), pen: 3.4, tone: J },
      { pts: spiral(129, 71, 5, 1.2, 160, -1), pen: 3, tone: J },
      { pts: spiral(171, 71, 5, 1.2, 20, 1), pen: 3, tone: J },
      { pts: spiral(138, 135, 7, 1.3, 260, -1), pen: 3.4, tone: J },
      { pts: spiral(162, 135, 7, 1.3, 280, 1), pen: 3.4, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'head' as const })),
    ...([
      { pts: spiral(100, 86, 11, 1.35, 340, 1), tone: J },
      { pts: spiral(96, 112, 11, 1.35, 330, 1), tone: J },
      { pts: spiral(104, 136, 10, 1.35, 340, 1), tone: J },
      { pts: spiral(200, 86, 11, 1.35, 200, -1), tone: J },
      { pts: spiral(204, 112, 11, 1.35, 210, -1), tone: J },
      { pts: spiral(196, 136, 10, 1.35, 200, -1), tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'mane' as const })),
    ...([
      ...both([{ pts: [[120, 130], [114, 156], [116, 184]] }]),
      { pts: spiral(140, 156, 7, 1.3, 300, -1), pen: 3.4, tone: J },
      { pts: spiral(160, 156, 7, 1.3, 240, 1), pen: 3.4, tone: J },
      { pts: spiral(150, 177, 6, 1.3, 270, 1), pen: 3.2, tone: J },
      ...both([{ pts: [[116, 196], [97, 205], [91, 226], [103, 238]] }]),
      ...both([{ pts: [[86, 240], [101, 237]] }]),
      { pts: spiral(99, 218, 7, 1.3, 330, 1), pen: 3.2, tone: J },
      { pts: spiral(201, 218, 7, 1.3, 210, -1), pen: 3.2, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'body' as const })),
    ...([
      ...both([{ pts: [[117, 184], [117, 236]] }, { pts: [[136, 188], [136, 236]] }, { pts: [[110, 239], [126, 234], [142, 239]] }]),
    ] as Stroke[]).map((s) => ({ ...s, part: 'legs' as const })),
    ...([
      { pts: [[204, 196], [224, 178], [229, 154], [220, 136], [226, 118], [240, 108]] },
      { pts: spiral(244, 100, 10, 1.4, 120, -1), pen: 4, tone: J },
      { pts: [[224, 164], [241, 159], [249, 148]], pen: 3.6, tone: J },
    ] as Stroke[]).map((s) => ({ ...s, part: 'tail' as const })),
  ];
}

export const ANGLES: Angle[] = ['side', 'three', 'front'];
export const EXPRS: Expr[] = ['calm', 'blink', 'happy'];
export const sprite = (angle: Angle, expr: Expr): SpriteStroke[] => ({ side, three, front })[angle](expr);
