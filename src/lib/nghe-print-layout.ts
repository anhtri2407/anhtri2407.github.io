// Canonical print-layout table for the flattened Nghê ink.
//
// The 3D mesh used to invent its composition imperatively inside init: base strokes
// came from gentle(), then several approved families were appended and mutated in
// place. This module is the single deterministic version of that pipeline. Every
// motif that reaches a mask now has an id, chart, layer, region, anchor, pressure
// seed and priority before it is rasterized.

import { centre, type Pt } from './brush';
import { gentle, spiral, type NgheStroke } from './nghe';
import { loosenSpiral } from './nghe-print-math';
import { warpHeadPoint } from './nghe-head-attitude';

export const PROFILE_RECT = { minX: 0, minY: 0, maxX: 300, maxY: 280 } as const;
// Front marks are authored as [z,y] drawing units. The rect is deliberately wider
// than the muzzle so paw/chest marks keep their authored registration; coverage is
// clipped in the shader, not by clamping texture edges.
export const FRONT_RECT = { minX: -36, minY: 42, maxX: 36, maxY: 248 } as const;

export type PrintLayer = 'ink' | 'jade' | 'red' | 'paper';
export type PrintChart = 'profile' | 'front';
export type PrintRegion = 'face' | 'head' | 'mane' | 'body' | 'leg' | 'chest' | 'paw';

export type PrintShape = {
  kind: 'path';
  pts: Pt[];
  corners?: boolean;
};

export type PrintLayoutEntry = {
  id: string;
  chart: PrintChart;
  layer: PrintLayer;
  shape: PrintShape;
  pen: number;
  boost: number;
  rough: number;
  seed: number;
  priority: number;
  region: PrintRegion;
  anchor: { x: number; y: number };
  zSign?: 1 | -1 | 0;
  closed?: boolean;
  overlapAllowed?: boolean;
};

export type RasterEntry = Omit<PrintLayoutEntry, 'shape'> & {
  pts: Pt[];
};

const cloneStrokes = (strokes: NgheStroke[]): NgheStroke[] =>
  strokes.map((stroke) => ({
    ...stroke,
    pts: stroke.pts.map(([x, y]) => [x, y] as Pt),
  }));

// The canonical 2D stroke set after every approved registration patch. It is kept
// independent from the global NGHE array: gentle() intentionally reuses stroke
// objects, so cloning here prevents the 3D registration pass from mutating the 2D
// print elsewhere on the page.
export function buildCanonicalStrokes(): NgheStroke[] {
  const strokes = cloneStrokes(gentle('calm'));

  // The ca-8 mane pass deliberately removed the former extra mane-infill spirals:
  // raised locks now carry those centres sculpturally, while printed ink stays sparse
  // enough to preserve the temple rhythm and the forbidden breathing room around the eye.

  // Statue-scale temple whorls and the restrained nose bridge. They frame the gentle
  // almond eye rather than covering it.
  strokes.push(
    { part: 'head', pts: spiral(116, 64, 8.8, 1.3, 170, -1), pen: 3.8, tone: 'jade' },
    { part: 'head', pts: spiral(104, 73, 6.2, 1.22, 185, -1), pen: 3.2, tone: 'jade' },
    { part: 'head', pts: [[86, 76], [96, 71], [108, 74]], pen: 3.2 },
    { part: 'head', pts: [[84, 80], [76, 87], [69, 95]], pen: 2.4 },
  );

  // Tail flame print family (retired in P1 in favor of the 3D volumetric plume).
  // Retained strictly for index stability in PROFILE_ID_BY_INDEX (entries 59..74);
  // canonicalProfileItems() skips part === 'tail' so none of these rasterize.
  strokes.push(
    { part: 'tail', pts: [[219, 188], [238, 195], [257, 191], [270, 180]], pen: 5.0, tone: 'jade' },
    { part: 'tail', pts: spiral(270, 176, 7.2, 1.25, 65, -1), pen: 4.3, tone: 'jade' },
    { part: 'tail', pts: [[229, 158], [249, 158], [267, 146], [276, 132]], pen: 5.2, tone: 'jade' },
    { part: 'tail', pts: spiral(276, 128, 7.4, 1.25, 60, -1), pen: 4.4, tone: 'jade' },
    { part: 'tail', pts: [[232, 134], [250, 127], [264, 114], [270, 99]], pen: 4.9, tone: 'jade' },
    { part: 'tail', pts: spiral(270, 96, 6.6, 1.22, 70, -1), pen: 4.1, tone: 'jade' },
  );

  // Vòng mây cổ chân: two small whorls and one broken horizontal cloud-band above
  // the front paw. In the canon hierarchy these are smaller than the shoulder and
  // haunch whorls, not a repeated wallpaper texture.
  strokes.push(
    { part: 'legNear', pts: spiral(103, 207, 6.2, 1.25, 285, -1), pen: 3.7, tone: 'jade' },
    { part: 'legNear', pts: spiral(120, 211, 5.5, 1.22, 280, -1), pen: 3.5, tone: 'jade' },
    { part: 'legNear', pts: [[95, 219], [103, 215], [112, 218], [121, 214], [128, 217]], pen: 4.0, tone: 'jade' },
  );

  // Yếm ngực, mane edge scallops, the one dominant haunch cloud and a restrained
  // chain of spine whorls. This is the canonical phân tầng: face/mane densest, one
  // shoulder-haunch hierarchy on the body, smaller echoes down the legs.
  strokes.push(
    { part: 'body', pts: [[130, 130], [117, 138], [104, 149], [96, 163]], pen: 4.7 },
    { part: 'body', pts: [[128, 136], [116, 144], [105, 153], [99, 164]], pen: 2.5, tone: 'jade' },
    { part: 'body', pts: spiral(113, 147, 5.8, 1.28, 210, -1), pen: 3.4, tone: 'jade' },
    { part: 'body', pts: spiral(100, 162, 4.8, 1.22, 230, -1), pen: 3.1, tone: 'jade' },
    { part: 'body', pts: [[99, 166], [108, 178], [122, 174], [132, 158]], pen: 3.9 },
    { part: 'mane', pts: [[135, 65], [128, 76], [128, 89]], pen: 3.4 },
    { part: 'mane', pts: [[127, 96], [122, 107], [123, 120]], pen: 3.2 },
    { part: 'mane', pts: [[121, 126], [116, 137], [110, 148]], pen: 3.0 },
    { part: 'body', pts: spiral(194, 210, 16, 1.35, 200, -1), pen: 4.8, tone: 'jade' },
    { part: 'body', pts: spiral(176, 140, 5.8, 1.22, 190, -1), pen: 3.5, tone: 'jade' },
    { part: 'body', pts: spiral(187, 148, 6.2, 1.22, 200, -1), pen: 3.6, tone: 'jade' },
    { part: 'body', pts: spiral(198, 158, 6.4, 1.22, 190, -1), pen: 3.7, tone: 'jade' },
    { part: 'body', pts: spiral(209, 171, 5.8, 1.2, 200, -1), pen: 3.5, tone: 'jade' },
  );

  // CA7 craft repair: re-anchor the legacy rear outline to the compact seated rump.
  // Without this patch the old x≈214 contour dangled behind the shorter body.
  for (const s of strokes) {
    if (s.part === 'body' && !s.tone && s.pts.length === 6 && s.pts[0][0] === 176 && s.pts[0][1] === 186) {
      s.pts = [[176, 186], [187, 193], [188, 211], [179, 226], [164, 238], [150, 238]];
    }
  }

  // The two haunch cloud spirals were authored for the same long rump as the old
  // outline. Pull them inside the compact seated thigh so the dominant hông whorl
  // is printed on real skin rather than projecting mostly into empty air behind it.
  for (const s of strokes) {
    if (s.part !== 'body' || s.tone !== 'jade' || s.pts.length < 40) continue;
    const xs = s.pts.map(([x]) => x);
    const ys = s.pts.map(([, y]) => y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (cx > 186 && cy > 195) s.pts = s.pts.map(([x, y]) => [x - 20, y] as Pt);
  }

  // The compact blueprint moved the tail root from x≈214 back onto the rump at
  // x≈182. Translate the complete tail print family with the tube so black veins
  // and green flame ribbons remain registered instead of floating behind the body.
  for (const s of strokes) {
    if (s.part === 'tail') s.pts = s.pts.map(([x, y]) => [x - 32, y] as Pt);
  }

  // Head overhaul: legacy snout-squashing pull removed so profile mouth strokes
  // (face.smile.upper, jaw.smile.lower) register cleanly to the proud V3 muzzle.

  // Separate mane curls around the cluster centroid. The canon asks for rhythm and
  // negative space, not one continuous green cauliflower mass.
  for (const s of strokes) {
    if (s.part !== 'mane' || s.tone !== 'jade') continue;
    const xs = s.pts.map(([x]) => x);
    const ys = s.pts.map(([, y]) => y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const dx = (cx - 147) * 0.13;
    const dy = (cy - 103) * 0.13;
    s.pts = s.pts.map(([x, y]) => [x + dx, y + dy] as Pt);
  }

  // M2b: apply the shared head-attitude warp after all legacy registration passes.
  // Tail/body points outside the head receive zero weight, while face, crown, ear
  // and upper mane marks rotate together with the metaball lattice.
  for (const s of strokes) {
    s.pts = s.pts.map(([x, y]) => warpHeadPoint(x, y) as Pt);
  }

  return strokes;
}

// Boost rules captured from the approved ribbon pass. They are composition decisions
// (which contour is decisive, which line stays gentle), not renderer implementation
// details, so they live with the layout.
export function legacyStrokeBoost(stroke: NgheStroke, strokeIndex: number) {
  let boost = stroke.tone === 'jade' ? (stroke.part === 'mane' && stroke.pts.length > 40 ? 1.16 : 1.08) : 0.9;
  if (!stroke.tone && (stroke.part === 'body' || stroke.part === 'legNear') && stroke.pts.length > 4) boost = 1.14;

  const firstPt = stroke.pts[0];
  const isFrontPadTop = stroke.part === 'legNear' && stroke.pts.length === 4 && firstPt[0] === 91;
  const isRearPadTop = stroke.part === 'body' && stroke.pts.length === 3 && firstPt[0] === 140;
  const isSmallClaw = !stroke.tone && stroke.pts.length === 2 && firstPt[1] >= 238;
  if (isFrontPadTop) boost = 0.56;
  else if (isRearPadTop) boost = 0.62;
  else if (isSmallClaw) boost = 1.78;

  const isInnerFrontLeg = !stroke.tone && stroke.part === 'legNear' && stroke.pts.length === 3 && firstPt[0] === 98;
  const isOuterFrontLeg = !stroke.tone && stroke.part === 'legNear' && stroke.pts.length === 3 && firstPt[0] === 122;
  if (isInnerFrontLeg) boost = 0.58;
  else if (isOuterFrontLeg) boost = 1.04;

  if (!stroke.tone) {
    if (strokeIndex === 0) boost = 0.92;
    else if (strokeIndex === 1) boost = 0.78;
    else if (strokeIndex === 2) boost = 0.58;
    else if (strokeIndex === 5) boost = 0.98;
    else if (strokeIndex === 6) boost = 1.04;
    else if (strokeIndex === 9) boost = 1.24;
  }
  return boost;
}

export function legacyRenderStroke(stroke: NgheStroke): NgheStroke {
  const firstPt = stroke.pts[0];
  const isInnerFrontLeg = !stroke.tone && stroke.part === 'legNear' && stroke.pts.length === 3 && firstPt[0] === 98;
  return isInnerFrontLeg ? { ...stroke, pts: [[98, 172], [99.5, 192], [99, 210]] as Pt[] } : stroke;
}

export type CanonicalProfileItem = {
  stroke: NgheStroke;
  renderStroke: NgheStroke;
  sourceIndex: number;
  seed: number;
  boost: number;
};

// Seed order matters: it was part of the approved hand. Tail/ear entries and the
// ca-8 suppressed jade mane print layer did not consume profile seeds in the old
// loop, while eye entries did (even though eyes stay as geometry exceptions for
// blink/squint).
export function canonicalProfileItems(): CanonicalProfileItem[] {
  const items: CanonicalProfileItem[] = [];
  let seed = 4;
  for (const [sourceIndex, stroke] of buildCanonicalStrokes().entries()) {
    if (stroke.part === 'tail' || stroke.part === 'ear' || (stroke.part === 'mane' && stroke.tone === 'jade')) continue;
    const assignedSeed = seed++;
    const renderStroke = legacyRenderStroke(stroke);
    items.push({
      stroke,
      renderStroke,
      sourceIndex,
      seed: assignedSeed,
      boost: legacyStrokeBoost(stroke, sourceIndex),
    });
  }
  return items;
}

const PROFILE_ID_BY_INDEX: Record<number, string> = {
  0: 'face.brow.centre',
  5: 'face.smile.upper',
  6: 'jaw.smile.lower',
  7: 'head.contour.crown',
  8: 'head.contour.muzzle',
  9: 'face.whorl.nose',
  11: 'head.whorl.crown-back',
  12: 'head.whorl.crown-front',
  13: 'jaw.cloud.rear',
  14: 'jaw.cloud.front',
  15: 'mane.nape.large.01',
  16: 'mane.nape.large.02',
  17: 'mane.nape.large.03',
  18: 'mane.cheek.small.01',
  19: 'mane.cheek.small.02',
  20: 'torso.throat.seam',
  21: 'chest.cloud.upper',
  22: 'chest.cloud.lower',
  23: 'leg.front.inner-contour',
  24: 'leg.front.outer-contour',
  25: 'shoulder.flame.stem',
  26: 'shoulder.cloud.small',
  27: 'paw.front.pad-top',
  28: 'paw.front.claw.01',
  29: 'paw.front.claw.02',
  30: 'paw.front.claw.03',
  31: 'back.contour',
  32: 'dorsal.cloud.01',
  33: 'dorsal.cloud.02',
  34: 'dorsal.cloud.03',
  35: 'haunch.outer-contour',
  36: 'haunch.cloud.authored',
  37: 'belly.line',
  38: 'paw.rear.pad-top',
  39: 'paw.rear.claw.01',
  40: 'paw.rear.claw.02',
  49: 'head.temple.whorl.large',
  50: 'head.temple.whorl.small',
  51: 'face.brow.bridge',
  52: 'face.nose.bridge',
  59: 'ankle.cloud.front.01',
  60: 'ankle.cloud.front.02',
  61: 'ankle.cloud.band',
  62: 'chest.yem.ink.outer',
  63: 'chest.yem.jade.inner',
  64: 'chest.medallion.upper',
  65: 'chest.medallion.lower',
  66: 'chest.seam.inner',
  67: 'mane.edge.scallop.01',
  68: 'mane.edge.scallop.02',
  69: 'mane.edge.scallop.03',
  70: 'haunch.cloud.main',
  71: 'spine.whorl.01',
  72: 'spine.whorl.02',
  73: 'spine.whorl.03',
  74: 'spine.whorl.04',
};

function anchorOf(pts: Pt[]) {
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

function layerOf(stroke: NgheStroke): PrintLayer {
  if (stroke.tone === 'jade') return 'jade';
  if (stroke.tone === 'paper') return 'paper';
  if (stroke.tone === 'gold') return 'red';
  return 'ink';
}

function regionOfPart(part: NgheStroke['part']): PrintRegion {
  if (part === 'head' || part === 'jaw' || part === 'eye' || part === 'ear') return 'head';
  if (part === 'legNear') return 'leg';
  return part === 'mane' ? 'mane' : 'body';
}

export function buildProfilePrintLayout(): PrintLayoutEntry[] {
  const entries: PrintLayoutEntry[] = [];
  // M3 layout curation: once charted projection made the print crisp, duplicated
  // roles became visible. Sculptural brow/mane locks already carry the forehead
  // whorls, and carved ankle clouds already carry the cuff motif. Printing the same
  // motifs onto the skin underneath doubled them into noise and, around the rear
  // ankle curvature, compressed them into plaques. These omissions are therefore
  // composition decisions, not a reduction in print coverage.
  const dropProfileIds = new Set([
    'head.contour.crown',
    'head.whorl.crown-back',
    'head.whorl.crown-front',
    'head.temple.whorl.large',
    'head.temple.whorl.small',
    'face.brow.bridge',
    'face.nose.bridge',
    // Unified 3D face: all 4 facial feature families (eyes, brows, nose, mouth) are
    // now unified 3D meshes; retire 2D profile brow, muzzle/nose, and mouth/jaw lines.
    'face.brow.centre',
    'face.smile.upper',
    'jaw.smile.lower',
    'head.contour.muzzle',
    'face.whorl.nose',
    'ankle.cloud.front.01',
    'ankle.cloud.front.02',
    'ankle.cloud.band',
    // P1: retired flat dorsal/spine stencils now owned by 3D volumetric dorsal
    // flame fins & carved ribs. back.contour stays untouched.
    'dorsal.cloud.01',
    'dorsal.cloud.02',
    'dorsal.cloud.03',
    'spine.whorl.01',
    'spine.whorl.02',
    'spine.whorl.03',
    'spine.whorl.04',
    // P4: retire heavy black shoulder/chest seam slashes that crossed the 3D collar
    // in 4° and 45°; delicate jade chest clouds remain intact.
    'chest.yem.ink.outer',
    'chest.seam.inner',
    // Part A posture/mane cleanup: clean open chin/throat + real 3D tucked belly.
    'jaw.cloud.rear',
    'jaw.cloud.front',
    'belly.line',
  ]);
  for (const item of canonicalProfileItems()) {
    const { stroke, renderStroke, sourceIndex, seed, boost } = item;
    // Eyes are the sanctioned geometry exception: they must remain meshes so the
    // interaction rig can squash them for blink/squint. Everything else flattens.
    if (stroke.part === 'eye') continue;
    const layer = layerOf(stroke);
    const id = PROFILE_ID_BY_INDEX[sourceIndex] ?? `${stroke.part}.${String(sourceIndex).padStart(2, '0')}.${layer}`;
    if (dropProfileIds.has(id)) continue;
    entries.push({
      id,
      chart: 'profile',
      layer,
      shape: { kind: 'path', pts: renderStroke.pts.map(([x, y]) => [x, y] as Pt), corners: renderStroke.corners },
      pen: stroke.pen ?? 5,
      boost,
      rough: stroke.tone === 'jade' ? 1.85 : stroke.tone === 'paper' ? 0.55 : 1.25,
      seed,
      priority: layer === 'ink' ? 30 : layer === 'jade' ? 20 : 40,
      region: regionOfPart(stroke.part),
      anchor: anchorOf(renderStroke.pts),
      zSign: 0,
    });
  }
  return entries;
}

function frontEntry(
  id: string,
  pts: Pt[],
  pen: number,
  layer: PrintLayer,
  boost: number,
  region: PrintRegion,
  seed: number,
): PrintLayoutEntry {
  return {
    id,
    chart: 'front',
    layer,
    shape: { kind: 'path', pts: pts.map(([x, y]) => [x, y] as Pt) },
    pen,
    boost,
    // frontRibbonMesh historically used one restrained roughness for every mark.
    rough: 1.05,
    seed,
    priority: layer === 'ink' ? 30 : layer === 'jade' ? 20 : 40,
    region,
    anchor: anchorOf(pts),
    zSign: 0,
  };
}

export function buildFrontPrintLayout(): PrintLayoutEntry[] {
  // Unified 3D face + Part A cleanup: cheek/jaw clouds removed so chin & mouth
  // corners stay clean saffron; chest whorls & leg marks synced to stately pillar legs.
  return [
    frontEntry('front.chest.whorl.left', spiral(-8.5, 162, 4.0, 1.2, 210, -1), 2.9, 'jade', 1.0, 'chest', 311),
    frontEntry('front.chest.whorl.right', spiral(8.5, 162, 4.0, 1.2, 60, 1), 2.9, 'jade', 1.0, 'chest', 312),
    frontEntry('front.shoulder.whorl.left', spiral(-20, 160, 5.6, 1.25, 205, -1), 3.3, 'jade', 1.0, 'chest', 325),
    frontEntry('front.shoulder.whorl.right', spiral(20, 160, 5.6, 1.25, 64, 1), 3.3, 'jade', 1.0, 'chest', 326),
    frontEntry('front.leg.whorl.left.upper', spiral(-21.0, 190, 4.6, 1.22, 215, -1), 3.0, 'jade', 0.96, 'leg', 327),
    frontEntry('front.leg.whorl.right.upper', spiral(21.0, 190, 4.6, 1.22, 70, 1), 3.0, 'jade', 0.96, 'leg', 328),
    frontEntry('front.leg.cloud.left', [[-27, 207], [-23, 203], [-19, 206], [-15, 203]], 2.5, 'jade', 0.85, 'leg', 329),
    frontEntry('front.leg.cloud.right', [[27, 207], [23, 203], [19, 206], [15, 203]], 2.5, 'jade', 0.85, 'leg', 330),
    // Unified 3D face: 2D front.brow.line.* removed so 3D makeUnifiedBrow is the sole brow pair.
    frontEntry('front.shoulder.contour.left', [[-13, 147], [-17, 154], [-19, 163]], 2.1, 'ink', 0.68, 'chest', 333),
    frontEntry('front.shoulder.contour.right', [[13, 147], [17, 154], [19, 163]], 2.1, 'ink', 0.68, 'chest', 334),
    frontEntry('front.leg.inner.left', [[-10.5, 174], [-11.5, 191], [-11.0, 207], [-10.0, 221]], 2.5, 'ink', 0.78, 'leg', 335),
    frontEntry('front.leg.inner.right', [[10.5, 174], [11.5, 191], [11.0, 207], [10.0, 221]], 2.5, 'ink', 0.78, 'leg', 336),
    frontEntry('front.paw.top.left', [[-29, 224], [-24, 221], [-18, 222], [-13, 225]], 2.5, 'ink', 0.9, 'paw', 337),
    frontEntry('front.paw.top.right', [[29, 224], [24, 221], [18, 222], [13, 225]], 2.5, 'ink', 0.9, 'paw', 338),
    frontEntry('front.paw.left.claw.01', [[-28, 231.5], [-29, 235], [-27.5, 238.5]], 2.5, 'ink', 1.0, 'paw', 313),
    frontEntry('front.paw.left.claw.02', [[-21, 232], [-21, 236], [-20, 239.5]], 2.5, 'ink', 1.0, 'paw', 314),
    frontEntry('front.paw.left.claw.03', [[-14, 231.5], [-13, 235], [-14.5, 238.5]], 2.5, 'ink', 1.0, 'paw', 315),
    frontEntry('front.paw.right.claw.01', [[14, 231.5], [13, 235], [14.5, 238.5]], 2.5, 'ink', 1.0, 'paw', 316),
    frontEntry('front.paw.right.claw.02', [[21, 232], [21, 236], [20, 239.5]], 2.5, 'ink', 1.0, 'paw', 317),
    frontEntry('front.paw.right.claw.03', [[28, 231.5], [29, 235], [27.5, 238.5]], 2.5, 'ink', 1.0, 'paw', 318),
  ];
}

export const PRINT_LAYOUT: PrintLayoutEntry[] = [...buildProfilePrintLayout(), ...buildFrontPrintLayout()];

// Resolve layout entries into final 2D centre lines. Semantic spiral anchors have
// already been expanded by nghe.ts; the remaining compiler work is the same Catmull
// interpolation, organic loosening and mane expansion that the shrink-wrapped ribbon
// pass performed immediately before mesh generation.
export function compilePrintLayout(entries: PrintLayoutEntry[] = PRINT_LAYOUT): RasterEntry[] {
  return entries.map((entry) => {
    let pts: Pt[];
    if (entry.chart === 'profile') {
      pts = centre({ pts: entry.shape.pts.map(([x, y]) => [x, y] as Pt), corners: entry.shape.corners });
      if (entry.layer === 'jade' && entry.shape.pts.length > 40) pts = loosenSpiral(pts, entry.seed);
      if (entry.region === 'mane' && entry.layer === 'jade' && entry.shape.pts.length > 40) {
        const xs = pts.map(([x]) => x);
        const ys = pts.map(([, y]) => y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        pts = pts.map(([x, y]) => [cx + (x - cx) * 1.09, cy + (y - cy) * 1.09] as Pt);
      }
    } else {
      // Front ribbons were authored directly in z/y and did not pass through the
      // profile Catmull centreline. Preserve that registration exactly.
      pts = entry.shape.pts.map(([x, y]) => [x, y] as Pt);
    }

    const clean: Pt[] = [];
    pts.forEach((p) => {
      const q = clean[clean.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.03) clean.push(p);
    });

    const { shape: _shape, ...rest } = entry;
    return { ...rest, pts: clean };
  });
}
