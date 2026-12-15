// Deterministic hand/pressure noise shared by the legacy ribbon geometry and the
// print-mask rasterizer. Keep these functions byte-for-byte equivalent in behaviour
// even when the ink no longer exists as geometry: the mask is the same brush, only
// rasterized in a print chart instead of being shrink-wrapped into strips.

import { smooth, type Pt } from './brush';

const fract1 = (v: number) => v - Math.floor(v);

export function noise1(x: number, seed: number) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const h = (n: number) => fract1(Math.sin(n * 127.1 + seed * 311.7) * 43758.5453);
  return h(i) * (1 - u) + h(i + 1) * u;
}

export function pressureAt(t: number, seed: number) {
  const handNoise = 0.65 * noise1(t * 3.2, seed) + 0.35 * noise1(t * 9.7, seed + 4.7);
  const hand = 0.78 + 0.36 * handNoise;
  return smooth(Math.min(1, t / 0.14)) * (0.04 + 0.96 * smooth(Math.min(1, (1 - t) / 0.3))) * hand;
}

// Jade spirals in the print are not instrument-perfect circles. Keep the authored
// centre line but drift the centre and perturb radius very slightly; this opens the
// curls and removes the donut/machine feeling without changing their composition.
export function loosenSpiral(pts: Pt[], seed: number): Pt[] {
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const n = pts.length;
  return pts.map(([x, y], i) => {
    const t = i / Math.max(1, n - 1);
    const dx = x - cx;
    const dy = y - cy;
    const a = Math.atan2(dy, dx);
    const radial = 1 + 0.045 * Math.sin(a * 1.7 + seed) + 0.055 * (noise1(t * 2.4, seed + 2.2) - 0.5);
    const driftX = (noise1(t * 1.6, seed + 8.1) - 0.5) * 1.15;
    const driftY = (noise1(t * 1.9, seed + 11.4) - 0.5) * 1.05;
    return [cx + driftX + dx * radial * 1.018, cy + driftY + dy * radial * 0.982] as Pt;
  });
}
