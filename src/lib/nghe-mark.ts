// The small Nghê head used as the site mark. It is redrawn at icon scale:
// fewer lines than the full mascot, but the same square gentle muzzle,
// pointed ear, bright eye and snail-shell vân.
import { brush, centre, type Pt, type Stroke } from './brush';
import { dot, spiral } from './nghe';

export type NgheMarkVariant = 'ink' | 'print';
export type NgheMarkTone = 'ink' | 'jade' | 'paper';
export type NgheMarkStroke = Omit<Stroke, 'tone'> & { tone?: NgheMarkTone };

export const NGHE_MARK_BOX: [number, number] = [64, 64];

// Colour blocks for the print variant. They stay slightly loose inside the ink,
// like a colour woodblock registered by hand under the line block.
export const MARK_HEAD_SHAPE: Pt[] = [
  [20, 29], [23, 19], [31, 13], [40, 12], [48, 18], [52, 27], [52, 36], [48, 46],
  [41, 52], [33.5, 53], [26.5, 48], [23, 43], [16.5, 41], [9.2, 40], [6.8, 36], [8, 32], [13, 29],
];
export const MARK_EAR_SHAPE: Pt[] = [
  [39.5, 15.5], [44.8, 6.5], [50.5, 19], [44.5, 16.5],
];
export const MARK_CATCHLIGHT = { cx: 31.55, cy: 27.55, r: 0.68 };

export const MARK_STROKES: NgheMarkStroke[] = [
  // crown, cheek and nape: broken lines instead of a tight technical outline
  { pts: [[20, 29], [23, 19], [31, 13], [40, 12], [48, 18], [52, 27]], pen: 3.7 },
  // the long squared muzzle stays a little angular, like the temple-dog profile
  { corners: true, pts: [[20, 29], [13, 29], [8, 32], [6.8, 36], [9.2, 40], [16.5, 41]], pen: 3.7 },
  { pts: [[16.5, 41], [23, 43], [26.5, 48], [33.5, 53], [41, 52], [48, 46], [52, 36]], pen: 3.7 },
  // pointed ear and a small inner fold
  { corners: true, pts: [[38.8, 15.8], [44.8, 4], [52, 20.5]], pen: 2.7 },
  { corners: true, pts: [[43, 13], [45, 8.7], [48, 16.3]], pen: 1.3 },
  // one vân on the crown, one smaller turn at the nape
  { pts: spiral(33.5, 14.2, 4.1, 1.28, 145, -1), pen: 2.35, tone: 'jade' },
  { pts: spiral(50.5, 30, 4.4, 1.22, 185, -1), pen: 2.25, tone: 'jade' },
  // gentle eye: a quiet upper lid, dark pupil and paper-bright catchlight
  { pts: [[27, 26.9], [32, 24.9], [37.2, 26.6]], pen: 1.35 },
  { pts: dot(32.3, 28.6, 1.75), pen: 2.95 },
  // square nose at the end of the muzzle, then the closed smiling mouth
  { pts: dot(9.8, 34.2, 1.25), pen: 2.25 },
  { pts: [[13, 38.8], [18.5, 42.1], [23.5, 41.8], [28.2, 40.2]], pen: 1.75 },
];

const rounded = (v: number) => Math.round(v * 10) / 10;
const linePath = (pts: Pt[]) => `M${pts.map(([x, y]) => `${rounded(x)} ${rounded(y)}`).join('L')}`;

// Catmull-Rom the polygon as if it were one continuous hand-drawn loop.
function closedPath(pts: Pt[]): string {
  const loop = centre({ pts: [...pts, pts[0], pts[1]] }).slice(0, -12);
  return `${linePath(loop)}Z`;
}

export function ngheMarkArt(variant: NgheMarkVariant = 'ink') {
  const fills =
    variant === 'print'
      ? [
          { d: closedPath(MARK_HEAD_SHAPE), tone: 'gold' as const },
          { d: closedPath(MARK_EAR_SHAPE), tone: 'gold' as const },
        ]
      : [];
  const strokes = MARK_STROKES.map((s, i) => ({
    d: brush(centre(s), s.pen ?? 3.4, i * 1.73 + 8),
    tone: s.tone ?? ('ink' as const),
  }));
  return { box: NGHE_MARK_BOX, fills, strokes, catchlight: MARK_CATCHLIGHT };
}

// A complete static SVG string, used by the small social-image bake script.
export function ngheMarkSvg(variant: NgheMarkVariant = 'ink', className = ''): string {
  const art = ngheMarkArt(variant);
  const cls = className ? ` class="${className}"` : '';
  const fills = art.fills.map((p) => `<path class="${p.tone}" d="${p.d}"/>`).join('');
  const strokes = art.strokes.map((p) => `<path class="${p.tone}" d="${p.d}"/>`).join('');
  return `<svg${cls} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.box[0]} ${art.box[1]}" aria-hidden="true" focusable="false"><g class="mark-fill" transform="translate(0.35 0.3)">${fills}</g><g class="mark-lines">${strokes}<circle class="paper" cx="${art.catchlight.cx}" cy="${art.catchlight.cy}" r="${art.catchlight.r}"/></g></svg>`;
}
