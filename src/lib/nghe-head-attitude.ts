// Shared M2b head-attitude warp.
//
// The Nghê's head is not a separate object that can be rotated after the fact:
// metaballs, planar print masks, eye anchors, ear geometry and the muzzle mask all
// author positions in the same drawing coordinate system. This small spatial warp
// is therefore applied consistently to every one of those systems. Points inside
// the head rotate towards the uplifted temple-dog attitude; the lower neck blends
// smoothly back into the chest so the body does not shear apart.

export type Xy = [number, number];

const PIVOT_X = 132;
const PIVOT_Y = 106;
const ANGLE = (20 * Math.PI) / 180;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth01 = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

// Full strength through the skull and muzzle. The vertical term closes through the
// throat; the posterior term closes before the spine/tail. Both are smooth so the
// metaball lattice remains continuous rather than creasing at an artificial seam.
export function headAttitudeWeight(x: number, y: number) {
  const vertical = smooth01((128 - y) / 20);
  const posterior = smooth01((156 - x) / 12);
  return vertical * posterior;
}

export function warpHeadPoint(x: number, y: number): Xy {
  const weight = headAttitudeWeight(x, y);
  if (weight < 0.0001) return [x, y];
  const angle = ANGLE * weight;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = x - PIVOT_X;
  const dy = y - PIVOT_Y;
  return [PIVOT_X + dx * c - dy * s, PIVOT_Y + dx * s + dy * c];
}

// Front-view marks are authored in z/y and do not know their anatomical x. Their
// callers therefore supply a representative x (nose, eye, brow...) and use only
// the resulting y shift. This is not an approximation of convenience layered on
// top of the warp: it preserves the same rotational ordering while respecting the
// fact that frontal rotation collapses x depth in the head-on chart.
export function warpedFrontY(pseudoX: number, y: number) {
  return warpHeadPoint(pseudoX, y)[1];
}

export const PROFILE_EYE_ANCHOR = warpHeadPoint(98, 85.6);
