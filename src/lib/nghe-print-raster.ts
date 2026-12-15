// Rasterize the canonical print layout into coverage masks. These textures are data,
// not albedo: R=black keyblock coverage, G=jade, B=red and A=paper reserve. The
// surface shader decides the final bottom-up woodblock composite per fragment.

import * as THREE from 'three';
import type { Pt } from './brush';
import {
  compilePrintLayout,
  FRONT_RECT,
  PRINT_LAYOUT,
  PROFILE_RECT,
  type PrintChart,
  type PrintLayer,
  type RasterEntry,
} from './nghe-print-layout';
import { noise1, pressureAt } from './nghe-print-math';

type Rect = { minX: number; minY: number; maxX: number; maxY: number };

export type PrintMaskSet = {
  profile: THREE.DataTexture;
  front: THREE.DataTexture;
};

const CHANNEL: Record<PrintLayer, 0 | 1 | 2 | 3> = {
  ink: 0,
  jade: 1,
  red: 2,
  paper: 3,
};

function rasterContext(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create a 2D print-mask raster context');
  ctx.fillStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

function isTinyDot(entry: RasterEntry) {
  if (entry.pts.length > 6) return false;
  const xs = entry.pts.map(([x]) => x);
  const ys = entry.pts.map(([, y]) => y);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 6.5;
}

function fillTinyDot(ctx: CanvasRenderingContext2D, entry: RasterEntry) {
  const xs = entry.pts.map(([x]) => x);
  const ys = entry.pts.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const radius = spread / 2 + entry.pen * (entry.layer === 'paper' ? 0.08 : 0.24);
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.45, radius), Math.max(0.38, radius * 0.86), -0.07, 0, Math.PI * 2);
  ctx.fill();
}

// Fill the same pressure-varying brush polygon that ribbonGeometryFromHits used to
// build in tangent space, but here in one authoritative 2D print chart. Units are
// drawing pixels; the texture transform alone maps them into texels.
function fillStroke2D(ctx: CanvasRenderingContext2D, entry: RasterEntry) {
  const pts = entry.pts;
  if (pts.length < 2) return;
  if (isTinyDot(entry)) {
    fillTinyDot(ctx, entry);
    return;
  }

  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const t = i / Math.max(1, pts.length - 1);
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(pts.length - 1, i + 1)];
    let tx = p1[0] - p0[0];
    let ty = p1[1] - p0[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const ax = -ty;
    const ay = tx;

    const pressure = pressureAt(t, entry.seed);
    const half = Math.max(0.18, entry.pen * entry.boost * pressure * 0.5);
    const wander = (noise1(t * 10.9, entry.seed + 17.3) - 0.5) * 0.62 * entry.rough;
    const halfL = half * (1 + (noise1(t * 13.1, entry.seed + 5.1) - 0.5) * 0.32 * entry.rough);
    const halfR = half * (1 - (noise1(t * 12.3, entry.seed + 9.7) - 0.5) * 0.3 * entry.rough);
    const cx = pts[i][0] + ax * wander;
    const cy = pts[i][1] + ay * wander;
    left.push([cx + ax * halfL, cy + ay * halfL]);
    right.push([cx - ax * halfR, cy - ay * halfR]);
  }

  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  right.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill('nonzero');
}

function rasterizeChart(
  chart: PrintChart,
  entries: RasterEntry[],
  width: number,
  height: number,
  rect: Rect,
  anisotropy: number,
) {
  const { ctx } = rasterContext(width, height);
  const packed = new Uint8Array(width * height * 4);
  const scaleX = width / (rect.maxX - rect.minX);
  const scaleY = height / (rect.maxY - rect.minY);

  // Draw each pigment independently into transparent white, then copy its alpha
  // coverage into the matching channel. This preserves simultaneous coverage when
  // black overprints jade: canvas source-over can replace colour in one shared RGB
  // canvas, but it cannot erase data stored in a separate layer pass.
  for (const layer of ['red', 'jade', 'ink', 'paper'] as PrintLayer[]) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scaleX, 0, 0, scaleY, -rect.minX * scaleX, -rect.minY * scaleY);
    const layerEntries = entries
      .filter((entry) => entry.chart === chart && entry.layer === layer)
      .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    for (const entry of layerEntries) fillStroke2D(ctx, entry);

    const pixels = ctx.getImageData(0, 0, width, height).data;
    const channel = CHANNEL[layer];
    for (let i = 0; i < width * height; i++) {
      const coverage = pixels[i * 4 + 3];
      const out = i * 4 + channel;
      if (coverage > packed[out]) packed[out] = coverage;
    }
  }

  const texture = new THREE.DataTexture(packed, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.max(1, anisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function rasterizePrintMasks(entries = PRINT_LAYOUT, anisotropy = 4): PrintMaskSet {
  const compiled = compilePrintLayout(entries);
  return {
    profile: rasterizeChart('profile', compiled, 1024, 1024, PROFILE_RECT, anisotropy),
    front: rasterizeChart('front', compiled, 512, 1024, FRONT_RECT, anisotropy),
  };
}
