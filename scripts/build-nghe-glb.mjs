import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { warpHeadPoint } from '../src/lib/nghe-head-attitude.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_GLB = path.join(ROOT_DIR, 'public/models/nghe-body.glb');
const OUT_ANCHORS = path.join(ROOT_DIR, 'src/lib/nghe-anchors.json');

const SCALE = 96;
const CX = 150;
const CY = 145;
const ISO = 80;
const SUBTRACT = 12;
const RADIUS_FACTOR = 0.58;
const FIELD_HALF = 140;
const FIELD_SCALE = FIELD_HALF / SCALE;
const SOLE_Y = 242.0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const smooth01 = (v) => smooth(clamp01(v));
const smoothstepRange = (a, b, x) => smooth01((x - a) / (b - a));
const worldPoint = (x, y, z = 0) => new THREE.Vector3((CX - x) / SCALE, (CY - y) / SCALE, z / SCALE);
const round5 = (n) => Math.round(n * 100000) / 100000;
const vecArr = (v) => [round5(v.x), round5(v.y), round5(v.z)];

// =============================================================================
// 1. EXACT APPROVED FOUNDATION FIELD (verbatim from viet-polish-r2 nghe-three.ts)
// =============================================================================
function compileBodyBalls() {
  const raw = [];
  const add = (x, y, z, r) => raw.push({ u: CX - x, v: CY - y, w: z, r, sign: 1 });
  const carve = (x, y, z, r) => raw.push({ u: CX - x, v: CY - y, w: z, r, sign: -1 });
  const chain = (controls, spacing = 6, sign = 1) => {
    const push = sign === 1 ? add : carve;
    for (let i = 0; i < controls.length - 1; i++) {
      const [ax, ay, az, ar] = controls[i];
      const [bx, by, bz, br] = controls[i + 1];
      const length = Math.hypot(bx - ax, by - ay, bz - az);
      const steps = Math.max(1, Math.ceil(length / spacing));
      for (let j = i === 0 ? 0 : 1; j <= steps; j++) {
        const t = j / steps;
        push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, ar + (br - ar) * t);
      }
    }
  };
  const carveChain = (controls, spacing = 2.6) => chain(controls, spacing, -1);

  const HY = -5;
  chain([[94, 81.5 + HY, 0, 13.0], [104, 74.0 + HY, 0, 15.2], [120, 73.5 + HY, 0, 16.2], [135, 81.5 + HY, 0, 16.2], [143, 95.5 + HY, 0, 15.5]], 4.5);
  chain([[86, 108 + HY, 0, 12.0], [105, 113 + HY, 0, 14.8], [125, 109 + HY, 0, 14.5], [138, 97 + HY, 0, 13.0]], 4.5);
  for (const z of [-15.5, 15.5]) {
    chain([[95, 85.0 + HY, z, 10.2], [108, 79.5 + HY, z, 11.4], [125, 81.5 + HY, z, 11.8], [137, 92.5 + HY, z, 11.8]], 4.5);
    chain([[91, 98 + HY, z, 10.2], [105, 105 + HY, z, 11.5], [122, 106 + HY, z, 11.5], [133, 97 + HY, z, 10.5]], 4.5);
  }
  for (const z of [-22, 22]) {
    chain([[102, 89 + HY, z, 11.2], [116, 82 + HY, z, 13.0], [130, 94 + HY, z, 12.8]], 4.5);
    add(110.5, 103.5 + HY, z * 1.04, 14.0);
    add(96.5, 100 + HY, z * 0.94, 11.4);
  }
  for (const z of [-13.5, 13.5]) {
    add(84.8, 75.0 + HY, z, 10.0);
    add(95.5, 74.2 + HY, z, 10.4);
  }
  // Broad, proud, three-lobed sculpted Vietnamese Nghê nose & squared-carved muzzle
  chain([[66.8, 99 + HY, 0, 8.4], [76.7, 99.2 + HY, 0, 8.6], [88.5, 98.5 + HY, 0, 10.3]], 3.8);
  add(67.5, 104.8 + HY, 0, 7.8);
  // Central prominent upturned bulbous nose-dome (củ mũi Nghê) + bridge
  add(61.4, 92.6 + HY, 0, 8.8);
  add(71.5, 96.4 + HY, 0, 6.4);
  // Twin bold flared nostril wings (cánh mũi bạnh lớn, ~19-20 px wide across wings)
  for (const z of [-7.0, 7.0]) add(64.8, 95.6 + HY, z, 6.9);
  // Recessed dark nostril hollows (two clean symmetrical pits under the flared wings)
  for (const side of [-1, 1]) {
    carveChain([[60.6, 99.0 + HY, side * 5.4, 2.45], [62.2, 99.6 + HY, side * 6.4, 2.25]], 1.4);
  }
  // Twin broad upper-lip muzzle pads (bầu mép sư-khuyển)
  for (const z of [-8.8, 8.8]) add(69.0, 104.2 + HY, z, 9.0);
  // Lateral upper-muzzle cushions
  for (const z of [-12.6, 12.6]) {
    chain([[71.2, 101.2 + HY, z, 9.0], [81.5, 101.8 + HY, z, 9.6], [92.5, 100.5 + HY, z, 10.2]], 3.8);
    add(75.0, 107.2 + HY, z * 0.92, 8.5);
  }
  // Broadened lower jaw & chin cushion
  chain([[74.5, 112.5 + HY, 0, 8.8], [88.5, 114 + HY, 0, 9.6], [99.5, 111 + HY, 0, 9.8]], 4.0);
  for (const z of [-6.5, 6.5]) add(74.5, 113 + HY, z, 8.4);

  chain([[142, 101, 0, 13.6], [145, 120, 0, 14.4], [149, 144, 0, 14.8], [158, 167, 0, 15.2], [169, 191, 0, 15.4]], 4.5);
  add(129, 124, 0, 15.2);
  add(129, 138, 0, 15.0);
  chain([[122, 103, 0, 15.0], [112, 125, 0, 16.0], [108, 146, 0, 15.4], [114, 164, 0, 14.0]], 4.5);
  for (const side of [-1, 1]) {
    chain([
      [128, 105, side * 12.8, 10.4],
      [119, 124, side * 15.2, 12.2],
      [113, 144, side * 17.4, 13.4],
      [117, 162, side * 14.4, 12.2],
    ], 4.5);
    chain([[133, 115, side * 12.2, 12.2], [134, 126, side * 12.6, 12.6]], 4.5);
  }
  chain([[108, 143, 0, 14.6], [112, 158, 0, 13.8]], 4.5);
  for (const z of [-13, 13]) chain([[110, 145, z, 10.8], [114, 158, z, 10.2]], 4.5);
  chain([[114, 158, 0, 15.4], [126, 172, 0, 16.2], [139, 183, 0, 16.4], [153, 191, 0, 15.6]], 4.2);
  for (const z of [-11.5, 11.5]) chain([[122, 161, z, 13.0], [135, 174, z, 14.0], [149, 185, z, 14.0]], 4.2);
  for (const side of [-1, 1]) {
    chain([
      [134, 124, side * 11.6, 13.2],
      [139, 140, side * 13.4, 14.2],
      [146, 158, side * 14.8, 14.8],
      [154, 176, side * 15.6, 15.2],
    ], 4.0);
    chain([
      [124, 136, side * 15.0, 13.8],
      [132, 152, side * 15.8, 14.6],
    ], 4.0);
    chain([
      [118, 152, side * 15.2, 13.4],
      [133, 168, side * 16.2, 14.6],
      [148, 184, side * 17.0, 15.2],
      [159, 198, side * 17.0, 15.4],
    ], 4.5);
  }

  chain([[162, 202, 0, 15.2], [169, 211, 0, 16.0], [171, 218.5, 0, 15.0], [167, 223, 0, 13.8]], 4.0);
  for (const z of [-12.5, 12.5]) {
    chain([[162, 203, z, 14.0], [169, 212, z, 14.8], [171, 219, z, 13.6], [166.5, 223.5, z, 12.6]], 4.0);
  }

  for (const side of [-1, 1]) {
    const z = side * 22.0;
    add(166.5, 210, side * 17.2, 14.0);
    add(169.5, 220, side * 16.6, 12.4);
    add(156, 193.5, z, 18.6);
    add(147.0, 199.0, z * 1.01, 18.6);
    add(147.5, 204.5, z * 0.99, 15.8);
    add(159, 202.5, z * 1.01, 17.4);
    add(167.0, 210.5, z * 0.96, 15.4);
    chain([[169, 222.5, side * 20.6, 11.8], [168, 232.5, side * 20.6, 10.8]], 3.8);
  }

  for (const side of [-1, 1]) {
    const z = side * 22.5;
    chain([
      [106.5, 148, z * 1.03, 16.0],
      [105.5, 158, z * 1.02, 15.0],
      [101.2, 175, z, 13.6],
      [101.0, 187, z, 12.8],
      [102.4, 203, z * 0.99, 11.6],
      [103.2, 217, z * 0.99, 10.8],
      [103.2, 226, z * 0.99, 11.0],
      [102.0, 234, z, 10.6],
    ], 4.0);
  }

  carveChain([[88.8, 130.0, 0, 2.55], [88.5, 140.0, 0, 2.70], [88.8, 150.0, 0, 2.65], [90.6, 160.0, 0, 2.35]], 2.6);
  for (const side of [-1, 1]) {
    chain([[97.8, 134.0, side * 9.0, 8.0], [98.2, 146.0, side * 9.6, 8.8], [101.0, 158.0, side * 8.6, 7.6]], 3.8);
  }

  chain([[169, 186, 0, 11.6], [177, 196, 0, 10.4]], 4.0);

  return raw.map((b) => {
    const sourceX = CX - b.u;
    const sourceY = CY - b.v;
    const [hx, hy] = warpHeadPoint(sourceX, sourceY);
    const u = CX - hx;
    const v = CY - hy;
    const ar = RADIUS_FACTOR * b.r;
    return { ...b, u, v, ar2: ar * ar, cut2: ((ISO + SUBTRACT) / SUBTRACT) * ar * ar };
  });
}

const BODY_BALLS = compileBodyBalls();

function bodyField(u, v, w) {
  let total = 0;
  for (let i = 0; i < BODY_BALLS.length; i++) {
    const b = BODY_BALLS[i];
    const du = u - b.u;
    const dv = v - b.v;
    const dw = w - b.w;
    const d2 = du * du + dv * dv + dw * dw;
    if (d2 < b.cut2) {
      const contribution = ((ISO + SUBTRACT) * b.ar2) / (d2 + 0.00001) - SUBTRACT;
      if (contribution > 0) total += b.sign * contribution;
    }
  }
  return total;
}

function fieldGradient(u, v, w, eps = 0.35) {
  const gx = (bodyField(u + eps, v, w) - bodyField(u - eps, v, w)) / (2 * eps);
  const gy = (bodyField(u, v + eps, w) - bodyField(u, v - eps, w)) / (2 * eps);
  const gz = (bodyField(u, v, w + eps) - bodyField(u, v, w - eps)) / (2 * eps);
  return [gx, gy, gz];
}

// =============================================================================
// 2. MIRROR-SMOOTH IMPLICIT BODY EXTRACTION (144^3 + Weld + Taubin + Newton + Analytical Normals)
// =============================================================================
function stampBallToVolume(volume, b) {
  const size = volume.size;
  const size2 = volume.size2;
  const field = volume.field;
  const cut = Math.sqrt(b.cut2);
  const stepPx = (2 * FIELD_HALF) / size;
  const toGrid = (coord) => (coord / (2 * FIELD_HALF) + 0.5) * size;
  const minX = Math.max(1, Math.floor(toGrid(b.u - cut)));
  const maxX = Math.min(size - 1, Math.ceil(toGrid(b.u + cut)));
  const minY = Math.max(1, Math.floor(toGrid(b.v - cut)));
  const maxY = Math.min(size - 1, Math.ceil(toGrid(b.v + cut)));
  const minZ = Math.max(1, Math.floor(toGrid(b.w - cut)));
  const maxZ = Math.min(size - 1, Math.ceil(toGrid(b.w + cut)));
  const scaleCoeff = (ISO + SUBTRACT) * b.ar2;

  for (let gz = minZ; gz < maxZ; gz++) {
    const dw = (gz / size - 0.5) * 2 * FIELD_HALF - b.w;
    const dw2 = dw * dw;
    const zOff = size2 * gz;
    for (let gy = minY; gy < maxY; gy++) {
      const dv = (gy / size - 0.5) * 2 * FIELD_HALF - b.v;
      const dv2 = dv * dv + dw2;
      if (dv2 >= b.cut2) continue;
      const yOff = zOff + size * gy;
      for (let gx = minX; gx < maxX; gx++) {
        const du = gx * stepPx - FIELD_HALF - b.u;
        const d2 = du * du + dv2;
        if (d2 < b.cut2) {
          const contribution = scaleCoeff / (d2 + 0.00001) - SUBTRACT;
          if (contribution > 0) field[yOff + gx] += b.sign * contribution;
        }
      }
    }
  }
}

function distToSegment3(px, py, pz, ax, ay, az, bx, by, bz) {
  const vx = bx - ax, vy = by - ay, vz = bz - az;
  const wx = px - ax, wy = py - ay, wz = pz - az;
  const vv = vx * vx + vy * vy + vz * vz;
  const t = vv > 1e-8 ? clamp01((wx * vx + wy * vy + wz * vz) / vv) : 0;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy), pz - (az + t * vz));
}

// Dark antique sơn then / burnished bronze-lacquer shadow ONLY inside the 2 clean
// symmetrical recessed nostril pits under the flared wings (leaving the broad
// three-lobed Nghê nose dome, septum, & flared wings gleaming 24K gold!).
function makeNoseMaskEvaluator() {
  const pitA = surfaceAtX(5.3, 69.8);
  const pitB = surfaceAtX(6.4, 70.4);
  const pitAx = CX - pitA.pos.x * SCALE, pitAy = CY - pitA.pos.y * SCALE, pitAz = pitA.pos.z * SCALE;
  const pitBx = CX - pitB.pos.x * SCALE, pitBy = CY - pitB.pos.y * SCALE, pitBz = pitB.pos.z * SCALE;

  return (xDraw, yDraw, zDraw, nxWorld, cav) => {
    if (xDraw > 92.0 || yDraw > 74.5 || yDraw < 60.0) return 0;
    const dPit = distToSegment3(
      xDraw, yDraw, Math.abs(zDraw),
      pitAx, pitAy, pitAz,
      pitBx, pitBy, pitBz,
    );
    const pitMask = (1 - smoothstepRange(1.45, 3.05, dPit)) * smoothstepRange(0.18, 0.50, cav);

    return clamp01(pitMask);
  };
}

function buildBodyPart() {
  const resolution = 144;
  const volume = new MarchingCubes(resolution, new THREE.MeshBasicMaterial(), false, false, 180000);
  volume.isolation = ISO;
  for (const b of BODY_BALLS) stampBallToVolume(volume, b);
  volume.update();
  volume.geometry.scale(FIELD_SCALE, FIELD_SCALE, FIELD_SCALE);

  const posAttr = volume.geometry.getAttribute('position');
  const rawPos = posAttr.array;
  const rawCount = volume.count;

  // Weld shared vertices by quantized position key
  const uniqueMap = new Map();
  const vertToUnique = new Int32Array(rawCount);
  const uniqPosList = [];
  for (let i = 0; i < rawCount; i++) {
    const px = rawPos[i * 3];
    const py = rawPos[i * 3 + 1];
    const pz = rawPos[i * 3 + 2];
    const key = `${Math.round(px * 10000)}:${Math.round(py * 10000)}:${Math.round(pz * 10000)}`;
    let ui = uniqueMap.get(key);
    if (ui === undefined) {
      ui = uniqPosList.length / 3;
      uniqueMap.set(key, ui);
      uniqPosList.push(px, py, pz);
    }
    vertToUnique[i] = ui;
  }

  const nUnique = uniqPosList.length / 3;
  const uniqPos = Float32Array.from(uniqPosList);
  const indicesList = [];
  const adj = Array.from({ length: nUnique }, () => []);

  for (let i = 0; i + 2 < rawCount; i += 3) {
    const a = vertToUnique[i];
    const b = vertToUnique[i + 1];
    const c = vertToUnique[i + 2];
    if (a === b || b === c || c === a) continue;
    indicesList.push(a, b, c);
    if (!adj[a].includes(b)) { adj[a].push(b); adj[b].push(a); }
    if (!adj[b].includes(c)) { adj[b].push(c); adj[c].push(b); }
    if (!adj[c].includes(a)) { adj[c].push(a); adj[a].push(c); }
  }

  // 2-iteration volume-preserving Taubin smooth (lambda = 0.45, mu = -0.47)
  const tmp = new Float32Array(nUnique * 3);
  const stepPass = (src, dst, factor) => {
    for (let i = 0; i < nUnique; i++) {
      const nb = adj[i];
      const base = i * 3;
      if (nb.length === 0) {
        dst[base] = src[base];
        dst[base + 1] = src[base + 1];
        dst[base + 2] = src[base + 2];
        continue;
      }
      let sx = 0, sy = 0, sz = 0;
      for (let k = 0; k < nb.length; k++) {
        const j = nb[k] * 3;
        sx += src[j]; sy += src[j + 1]; sz += src[j + 2];
      }
      const inv = 1 / nb.length;
      dst[base] = src[base] + factor * (sx * inv - src[base]);
      dst[base + 1] = src[base + 1] + factor * (sy * inv - src[base + 1]);
      dst[base + 2] = src[base + 2] + factor * (sz * inv - src[base + 2]);
    }
  };
  for (let it = 0; it < 2; it++) {
    stepPass(uniqPos, tmp, 0.45);
    stepPass(tmp, uniqPos, -0.47);
  }

  // 2-step damped Newton projection onto bodyField = ISO (max step 0.45 px)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < nUnique; i++) {
      const b = i * 3;
      let u = uniqPos[b] * SCALE;
      let v = uniqPos[b + 1] * SCALE;
      let w = uniqPos[b + 2] * SCALE;
      const f = bodyField(u, v, w);
      const [gx, gy, gz] = fieldGradient(u, v, w, 0.35);
      const g2 = gx * gx + gy * gy + gz * gz;
      if (g2 > 1e-6) {
        const scale = (ISO - f) / g2;
        let dx = scale * gx;
        let dy = scale * gy;
        let dz = scale * gz;
        const stepLen = Math.hypot(dx, dy, dz);
        if (stepLen > 0.45) {
          const clampRatio = 0.45 / stepLen;
          dx *= clampRatio; dy *= clampRatio; dz *= clampRatio;
        }
        u += dx; v += dy; w += dz;
        uniqPos[b] = u / SCALE;
        uniqPos[b + 1] = v / SCALE;
        uniqPos[b + 2] = w / SCALE;
      }
    }
  }

  // Exact analytical normals from -normalize(∇bodyField(p)), central diff eps = 0.35 px
  const uniqNorm = new Float32Array(nUnique * 3);
  let nanNormals = 0;
  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const u = uniqPos[b] * SCALE;
    const v = uniqPos[b + 1] * SCALE;
    const w = uniqPos[b + 2] * SCALE;
    const [gx, gy, gz] = fieldGradient(u, v, w, 0.35);
    let nx = -gx, ny = -gy, nz = -gz;
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-6) {
      nanNormals++;
      nx = 0; ny = 1; nz = 0;
    } else {
      nx /= len; ny /= len; nz /= len;
    }
    uniqNorm[b] = nx;
    uniqNorm[b + 1] = ny;
    uniqNorm[b + 2] = nz;
  }

  // Check outward orientation against triangle face normals
  let dotPosCount = 0;
  let dotSum = 0;
  const triCount = indicesList.length / 3;
  for (let t = 0; t < indicesList.length; t += 3) {
    const a = indicesList[t] * 3;
    const b = indicesList[t + 1] * 3;
    const c = indicesList[t + 2] * 3;
    const e1x = uniqPos[b] - uniqPos[a], e1y = uniqPos[b + 1] - uniqPos[a + 1], e1z = uniqPos[b + 2] - uniqPos[a + 2];
    const e2x = uniqPos[c] - uniqPos[a], e2y = uniqPos[c + 1] - uniqPos[a + 1], e2z = uniqPos[c + 2] - uniqPos[a + 2];
    const fnx = e1y * e2z - e1z * e2y;
    const fny = e1z * e2x - e1x * e2z;
    const fnz = e1x * e2y - e1y * e2x;
    const fnLen = Math.hypot(fnx, fny, fnz) || 1;
    const anx = (uniqNorm[a] + uniqNorm[b] + uniqNorm[c]) / 3;
    const any = (uniqNorm[a + 1] + uniqNorm[b + 1] + uniqNorm[c + 1]) / 3;
    const anz = (uniqNorm[a + 2] + uniqNorm[b + 2] + uniqNorm[c + 2]) / 3;
    const d = (fnx * anx + fny * any + fnz * anz) / fnLen;
    dotSum += d;
    if (d > 0) dotPosCount++;
  }

  // Smooth multi-radius implicit AO (t = 1.4, 3.0, 5.2, 8.0 px along outward normal + tangential concavity)
  let rawCav = new Float32Array(nUnique);
  const rayRadii = [1.4, 3.0, 5.2, 8.0];
  const rayWeights = [0.16, 0.28, 0.34, 0.22];
  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const u = uniqPos[b] * SCALE;
    const v = uniqPos[b + 1] * SCALE;
    const w = uniqPos[b + 2] * SCALE;
    const nx = uniqNorm[b];
    const ny = uniqNorm[b + 1];
    const nz = uniqNorm[b + 2];

    const ax = Math.abs(nx) < 0.8 ? 1 : 0;
    const ay = Math.abs(nx) < 0.8 ? 0 : 1;
    let t1x = ay * nz;
    let t1y = -ax * nz;
    let t1z = ax * ny - ay * nx;
    const t1Len = Math.hypot(t1x, t1y, t1z) || 1;
    t1x /= t1Len; t1y /= t1Len; t1z /= t1Len;
    const t2x = ny * t1z - nz * t1y;
    const t2y = nz * t1x - nx * t1z;
    const t2z = nx * t1y - ny * t1x;

    const f0 = bodyField(u, v, w);
    const fIn = bodyField(u - nx * 0.9, v - ny * 0.9, w - nz * 0.9);
    const fOut = bodyField(u + nx * 0.9, v + ny * 0.9, w + nz * 0.9);
    const gradMag = Math.max(12, (fIn - fOut) / 1.8);

    // Normal-ray multi-radius field occlusion (t = 1.4, 3.0, 5.2, 8.0 px)
    let normalOcc = 0;
    for (let k = 0; k < rayRadii.length; k++) {
      const t = rayRadii[k];
      const fRay = bodyField(u + nx * t, v + ny * t, w + nz * t);
      const expectedRef = ISO * Math.exp(-t * 0.28);
      const excess = Math.max(0, fRay - expectedRef) / ISO;
      normalOcc += rayWeights[k] * clamp01(excess * 1.15);
    }

    // Tangential concave fold & oblique hit sampling
    let sum1 = 0, sum2 = 0, occ = 0;
    for (const [c, s] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const dx = c * t1x + s * t2x;
      const dy = c * t1y + s * t2y;
      const dz = c * t1z + s * t2z;
      sum1 += bodyField(u + dx * 2.4, v + dy * 2.4, w + dz * 2.4);
      sum2 += bodyField(u + dx * 4.4, v + dy * 4.4, w + dz * 4.4);
      if (bodyField(u + nx * 1.4 + dx * 3.2, v + ny * 1.4 + dy * 3.2, w + nz * 1.4 + dz * 3.2) >= ISO) {
        occ += 1;
      }
    }
    const df1 = sum1 * 0.25 - f0;
    const df2 = sum2 * 0.25 - f0;
    const curvConcave = Math.max(0, (0.65 * df1 + 0.35 * df2) / gradMag);
    rawCav[i] = curvConcave * 0.72 + normalOcc * 0.55 + 0.24 * (occ * 0.25);
  }

  // 1-pass welded-adjacency smooth
  {
    const next = new Float32Array(nUnique);
    for (let i = 0; i < nUnique; i++) {
      const nb = adj[i];
      if (nb.length === 0) { next[i] = rawCav[i]; continue; }
      let s = 0;
      for (let k = 0; k < nb.length; k++) s += rawCav[nb[k]];
      next[i] = 0.5 * rawCav[i] + 0.5 * (s / nb.length);
    }
    rawCav = next;
  }

  // p98 normalize to [0, 1]
  const sorted = Float32Array.from(rawCav).sort();
  const p98 = Math.max(0.14, sorted[Math.min(nUnique - 1, Math.floor(nUnique * 0.98))]);
  for (let i = 0; i < nUnique; i++) {
    rawCav[i] = Math.pow(clamp01(rawCav[i] / p98), 0.85);
  }

  // Gently seat rump base cleanly down near SOLE_Y = 242.0 (maxY ≈ 240.5–241.5)
  // + smooth ground-plane safety so nothing pokes below SOLE_Y = 242.0
  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const xDraw = CX - uniqPos[b] * SCALE;
    let yDraw = CY - uniqPos[b + 1] * SCALE;
    const zDraw = uniqPos[b + 2] * SCALE;

    // Smooth seated-rump settle (underside of rump only: x in [146..184], |z| < 20, y > 224)
    const xEnv = smoothstepRange(146, 158, xDraw) * (1 - smoothstepRange(174, 186, xDraw));
    const zEnv = 1 - smoothstepRange(10, 20, Math.abs(zDraw));
    const yEnv = smoothstepRange(224, 236, yDraw);
    const settlePx = 4.6 * xEnv * zEnv * yEnv;
    yDraw += settlePx;

    // Ground-plane safety: nothing pokes below SOLE_Y = 242.0 (body maxY ≈ 240.5-241.5)
    if (yDraw > 239.8) {
      const tFloor = (yDraw - 239.8) / 3.4;
      yDraw = 239.8 + 1.85 * (tFloor / (1 + tFloor));
      const flatBlend = smoothstepRange(240.6, 241.5, yDraw);
      if (flatBlend > 0) {
        uniqNorm[b] *= 1 - 0.65 * flatBlend;
        uniqNorm[b + 1] = uniqNorm[b + 1] * (1 - 0.65 * flatBlend) - 0.65 * flatBlend;
        uniqNorm[b + 2] *= 1 - 0.65 * flatBlend;
        const nLen = Math.hypot(uniqNorm[b], uniqNorm[b + 1], uniqNorm[b + 2]) || 1;
        uniqNorm[b] /= nLen; uniqNorm[b + 1] /= nLen; uniqNorm[b + 2] /= nLen;
      }
    }
    uniqPos[b + 1] = (CY - yDraw) / SCALE;
  }

  // Build COLOR_0 (r = aCavity, g = noseMask, b = 0)
  const uniqColor = new Float32Array(nUnique * 3);
  let noseHighCount = 0;
  const noseBBox = {
    minX: Infinity, maxX: -Infinity,
    minY: Infinity, maxY: -Infinity,
    minZ: Infinity, maxZ: -Infinity,
  };
  const noseMaskAtDrawing = makeNoseMaskEvaluator();
  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const xDraw = CX - uniqPos[b] * SCALE;
    const yDraw = CY - uniqPos[b + 1] * SCALE;
    const zDraw = uniqPos[b + 2] * SCALE;
    const nm = noseMaskAtDrawing(xDraw, yDraw, zDraw, uniqNorm[b], rawCav[i]);
    uniqColor[b] = rawCav[i];
    uniqColor[b + 1] = nm;
    uniqColor[b + 2] = 0;
    if (nm > 0.5) {
      noseHighCount++;
      if (xDraw < noseBBox.minX) noseBBox.minX = xDraw;
      if (xDraw > noseBBox.maxX) noseBBox.maxX = xDraw;
      if (yDraw < noseBBox.minY) noseBBox.minY = yDraw;
      if (yDraw > noseBBox.maxY) noseBBox.maxY = yDraw;
      if (zDraw < noseBBox.minZ) noseBBox.minZ = zDraw;
      if (zDraw > noseBBox.maxZ) noseBBox.maxZ = zDraw;
    }
  }

  // Measure proportion lock & cavity stats
  let headMinZ = Infinity, headMaxZ = -Infinity, headMinY = Infinity, headMaxY = -Infinity;
  let neckMinZ = Infinity, neckMaxZ = -Infinity;
  let torsoMinZ = Infinity, torsoMaxZ = -Infinity;
  let rumpMaxY = -Infinity, bodyMaxY = -Infinity;
  let cavMin = Infinity, cavMax = -Infinity;
  let wingMinZ = Infinity, wingMaxZ = -Infinity;
  let muzMinZ = Infinity, muzMaxZ = -Infinity;
  let philCavSum = 0, philCavCnt = 0;
  let nasoCavSum = 0, nasoCavCnt = 0;
  let pitCavSum = 0, pitCavCnt = 0;

  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const xDraw = CX - uniqPos[b] * SCALE;
    const yDraw = CY - uniqPos[b + 1] * SCALE;
    const zDraw = uniqPos[b + 2] * SCALE;
    if (yDraw > bodyMaxY) bodyMaxY = yDraw;
    if (xDraw > 148 && Math.abs(zDraw) < 16 && yDraw > rumpMaxY) rumpMaxY = yDraw;
    if (yDraw >= 64.5 && yDraw <= 69.5 && xDraw <= 71.2) {
      if (zDraw < wingMinZ) wingMinZ = zDraw;
      if (zDraw > wingMaxZ) wingMaxZ = zDraw;
    }
    if (yDraw >= 80.0 && yDraw <= 84.0 && xDraw <= 73.5) {
      if (zDraw < muzMinZ) muzMinZ = zDraw;
      if (zDraw > muzMaxZ) muzMaxZ = zDraw;
    }
    if (yDraw >= 45 && yDraw <= 112 && xDraw >= 65 && xDraw <= 145) {
      if (zDraw < headMinZ) headMinZ = zDraw;
      if (zDraw > headMaxZ) headMaxZ = zDraw;
      if (yDraw < headMinY) headMinY = yDraw;
      if (yDraw > headMaxY) headMaxY = yDraw;
    }
    if (yDraw >= 114 && yDraw <= 128 && xDraw >= 108 && xDraw <= 152) {
      if (zDraw < neckMinZ) neckMinZ = zDraw;
      if (zDraw > neckMaxZ) neckMaxZ = zDraw;
    }
    if (yDraw >= 145 && yDraw <= 195 && xDraw >= 105 && xDraw <= 178) {
      if (zDraw < torsoMinZ) torsoMinZ = zDraw;
      if (zDraw > torsoMaxZ) torsoMaxZ = zDraw;
    }
    const c = uniqColor[b];
    if (c < cavMin) cavMin = c;
    if (c > cavMax) cavMax = c;
    if (xDraw < 74 && Math.abs(zDraw) < 1.2 && yDraw >= 72.5 && yDraw <= 81.5) {
      philCavSum += c; philCavCnt++;
    }
    if (xDraw < 77 && Math.abs(zDraw) >= 12.2 && Math.abs(zDraw) <= 15.8 && yDraw >= 72.0 && yDraw <= 82.0) {
      nasoCavSum += c; nasoCavCnt++;
    }
    if (uniqColor[b + 1] > 0.35 && Math.abs(zDraw) > 3.5) {
      pitCavSum += c; pitCavCnt++;
    }
  }

  return {
    positions: uniqPos,
    normals: uniqNorm,
    colors: uniqColor,
    indices: Uint16Array.from(indicesList),
    stats: {
      bodyVerts: nUnique,
      bodyTris: triCount,
      nanNormals,
      outwardNormalRatio: round5(dotPosCount / triCount),
      meanNormalDot: round5(dotSum / triCount),
      cavityRange: [round5(cavMin), round5(cavMax)],
      noseMaskGt07Verts: noseHighCount,
      noseBBox: {
        x: [round5(noseBBox.minX), round5(noseBBox.maxX)],
        y: [round5(noseBBox.minY), round5(noseBBox.maxY)],
        z: [round5(noseBBox.minZ), round5(noseBBox.maxZ)],
      },
      noseWingWidthPx: round5(wingMaxZ - wingMinZ),
      muzzleBreadthPx: round5(muzMaxZ - muzMinZ),
      philtrumCavMean: round5(philCavCnt ? philCavSum / philCavCnt : 0),
      nasolabialCavMean: round5(nasoCavCnt ? nasoCavSum / nasoCavCnt : 0),
      nostrilPitCavMean: round5(pitCavCnt ? pitCavSum / pitCavCnt : 0),
      headWidthPx: round5(headMaxZ - headMinZ),
      headHeightPx: round5(headMaxY - headMinY),
      neckWidthPx: round5(neckMaxZ - neckMinZ),
      torsoWidthPx: round5(torsoMaxZ - torsoMinZ),
      rumpMaxY: round5(rumpMaxY),
      bodyMaxY: round5(bodyMaxY),
    },
  };
}

// Helper: weld coincident vertices + recompute smooth area-weighted normals for procedural parts
function weldAndComputeNormals(positionsArr, colorsArr, indicesArr) {
  const rawCount = positionsArr.length / 3;
  const map = new Map();
  const vertToUnique = new Int32Array(rawCount);
  const uniqPos = [];
  const uniqColSum = [];
  const uniqColCnt = [];

  for (let i = 0; i < rawCount; i++) {
    const px = positionsArr[i * 3];
    const py = positionsArr[i * 3 + 1];
    const pz = positionsArr[i * 3 + 2];
    const key = `${Math.round(px * 10000)}:${Math.round(py * 10000)}:${Math.round(pz * 10000)}`;
    let ui = map.get(key);
    if (ui === undefined) {
      ui = uniqPos.length / 3;
      map.set(key, ui);
      uniqPos.push(px, py, pz);
      uniqColSum.push(colorsArr[i * 3], colorsArr[i * 3 + 1], colorsArr[i * 3 + 2]);
      uniqColCnt.push(1);
    } else {
      uniqColSum[ui * 3] += colorsArr[i * 3];
      uniqColSum[ui * 3 + 1] += colorsArr[i * 3 + 1];
      uniqColSum[ui * 3 + 2] += colorsArr[i * 3 + 2];
      uniqColCnt[ui] += 1;
    }
    vertToUnique[i] = ui;
  }

  const nUnique = uniqPos.length / 3;
  const pos = Float32Array.from(uniqPos);
  const colors = new Float32Array(nUnique * 3);
  for (let i = 0; i < nUnique; i++) {
    const inv = 1 / uniqColCnt[i];
    colors[i * 3] = uniqColSum[i * 3] * inv;
    colors[i * 3 + 1] = uniqColSum[i * 3 + 1] * inv;
    colors[i * 3 + 2] = uniqColSum[i * 3 + 2] * inv;
  }

  const cleanIdx = [];
  const norm = new Float32Array(nUnique * 3);
  for (let i = 0; i + 2 < indicesArr.length; i += 3) {
    const a = vertToUnique[indicesArr[i]];
    const b = vertToUnique[indicesArr[i + 1]];
    const c = vertToUnique[indicesArr[i + 2]];
    if (a === b || b === c || c === a) continue;
    cleanIdx.push(a, b, c);
    const e1x = pos[b * 3] - pos[a * 3], e1y = pos[b * 3 + 1] - pos[a * 3 + 1], e1z = pos[b * 3 + 2] - pos[a * 3 + 2];
    const e2x = pos[c * 3] - pos[a * 3], e2y = pos[c * 3 + 1] - pos[a * 3 + 1], e2z = pos[c * 3 + 2] - pos[a * 3 + 2];
    const fnx = e1y * e2z - e1z * e2y;
    const fny = e1z * e2x - e1x * e2z;
    const fnz = e1x * e2y - e1y * e2x;
    norm[a * 3] += fnx; norm[a * 3 + 1] += fny; norm[a * 3 + 2] += fnz;
    norm[b * 3] += fnx; norm[b * 3 + 1] += fny; norm[b * 3 + 2] += fnz;
    norm[c * 3] += fnx; norm[c * 3 + 1] += fny; norm[c * 3 + 2] += fnz;
  }
  for (let i = 0; i < nUnique; i++) {
    const b = i * 3;
    const l = Math.hypot(norm[b], norm[b + 1], norm[b + 2]);
    if (l > 1e-6) { norm[b] /= l; norm[b + 1] /= l; norm[b + 2] /= l; }
    else { norm[b] = 0; norm[b + 1] = 1; norm[b + 2] = 0; }
  }

  return { positions: pos, normals: norm, colors, indices: Uint16Array.from(cleanIdx) };
}

// =============================================================================
// 3. REFINED VIETNAMESE VILLAGE-DOG EARS (tapered tip, rolled rim, baked cavity)
// =============================================================================
function buildEarPart(side) {
  const [rootX, rootY] = warpHeadPoint(128.5, 68.5);
  const vAxis = new THREE.Vector3(-0.42, 0.56, side * 0.71).normalize();
  const nRef = new THREE.Vector3(0.76, -0.06, side * 0.65).normalize();
  const embedDir = new THREE.Vector3(-0.28, 0.38, side * 0.88).normalize();
  const rootPos = worldPoint(rootX, rootY, side * 19.5).addScaledVector(embedDir, -3.6 / SCALE);

  const L = 31.5 / SCALE;
  const ringCount = 24;
  const radialSegs = 28;
  const positions = [];
  const colors = [];
  const indices = [];

  const centerAt = (v) => {
    const s = L * v;
    const archY = (1.5 * Math.sin(v * Math.PI)) / SCALE;
    const tipT = smoothstepRange(0.35, 1.0, v);
    const droopY = (-4.8 * tipT * tipT) / SCALE;
    const foldN = (3.2 * tipT * tipT) / SCALE;
    return rootPos
      .clone()
      .addScaledVector(vAxis, s)
      .add(new THREE.Vector3(0, archY + droopY, 0))
      .addScaledVector(nRef, foldN);
  };

  const uBase = new THREE.Vector3().crossVectors(vAxis, nRef).normalize();
  const frameAt = (v) => {
    const eps = 0.015;
    const pA = centerAt(Math.max(0, v - eps));
    const pB = centerAt(Math.min(1, v + eps));
    const tang = pB.sub(pA).normalize();
    const nLocal = new THREE.Vector3().crossVectors(uBase, tang).normalize();
    const uLocal = new THREE.Vector3().crossVectors(tang, nLocal).normalize();
    return { tang, uLocal, nLocal };
  };

  // Warm, softly-tapered triangular Vietnamese village-dog ear tip with rich broad base
  const halfWAt = (v) => {
    const skirt = 2.2 * (1 - smoothstepRange(0, 0.16, v));
    const tipTaper = Math.pow(Math.max(0.024, 1 - Math.pow(v, 2.05)), 0.58);
    const bodyW = 12.6 * (0.92 + 0.15 * Math.sin(Math.pow(v, 0.70) * Math.PI)) * tipTaper;
    return (bodyW + skirt) / SCALE;
  };
  const halfTAt = (v) => {
    const baseT = 6.2 * (1 + 0.30 * Math.sin(Math.PI * Math.min(v / 0.36, 1))) * (1 - 0.52 * v) + 1.45;
    const tipClosure = Math.pow(Math.max(0.08, 1 - Math.pow(Math.max(0, (v - 0.84) / 0.16), 2.2)), 0.45);
    return (baseT * tipClosure) / SCALE;
  };

  const ringPoints = [];
  const ringTangents = [];
  for (let i = 0; i <= ringCount; i++) {
    const v = i / ringCount;
    const center = centerAt(v);
    const { tang, uLocal, nLocal } = frameAt(v);
    ringTangents.push(tang);
    const hw = halfWAt(v);
    const ht = halfTAt(v);
    const cupAmp = (4.2 * Math.sin(Math.pow(v, 0.85) * Math.PI)) / SCALE;
    const rimR = 2.9 / SCALE;
    const rimEnv = smoothstepRange(0.06, 0.22, v) * (1 - smoothstepRange(0.92, 1.0, v)) * Math.min(1, hw / (5.5 / SCALE));
    const tipWrap = smoothstepRange(0.76, 0.92, v);
    const fluteBlend = Math.sin(Math.min(1, Math.max(0, (v - 0.08) / 0.82)) * Math.PI);

    const ringPts = [];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const aca = Math.abs(ca);

      const cupOffset = -cupAmp * (1 - 0.88 * ca * ca);
      const rimLat = Math.max(smoothstepRange(0.50, 0.96, aca), tipWrap * 0.85);
      const rimFrontWeight = sa >= 0 ? 1.0 : Math.max(0.25, 1 + sa * 0.75);
      const rimOffset = rimR * rimLat * rimEnv * rimFrontWeight;

      const ridgeMask = Math.exp(-Math.pow(ca / 0.34, 2));
      const grooveMask = Math.exp(-Math.pow((aca - 0.52) / 0.24, 2));
      const fluteOffset = sa < 0 ? (sa * fluteBlend * (1.6 * ridgeMask - 1.0 * grooveMask)) / SCALE : 0;

      const p = center
        .clone()
        .addScaledVector(uLocal, ca * hw)
        .addScaledVector(nLocal, sa * ht + cupOffset + rimOffset + fluteOffset);
      positions.push(p.x, p.y, p.z);
      ringPts.push(p);

      const vMid = smoothstepRange(0.10, 0.28, v) * (1 - smoothstepRange(0.78, 0.96, v));
      const conchaCav = sa > 0 ? Math.pow(sa, 0.75) * (1 - smoothstepRange(0.42, 0.74, aca)) * vMid * 0.62 : 0;
      const fluteCav = sa < 0 ? Math.pow(-sa, 0.80) * grooveMask * fluteBlend * 0.48 : 0;
      const rimClear = 1 - rimLat * rimEnv;
      const cav = clamp01(Math.max(conchaCav, fluteCav) * (0.25 + 0.75 * rimClear));
      colors.push(cav, 0, 0);
    }
    ringPoints.push(ringPts);
  }

  // Ring-crossing check (bad === 0)
  let bad = 0;
  for (let i = 0; i < ringCount; i++) {
    const tang = ringTangents[i];
    for (let j = 0; j < radialSegs; j++) {
      const stepVec = ringPoints[i + 1][j].clone().sub(ringPoints[i][j]);
      if (stepVec.dot(tang) <= 0) bad++;
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1;
      const d = i * stride + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const baseCenter = positions.length / 3;
  const pBase = centerAt(0);
  positions.push(pBase.x, pBase.y, pBase.z);
  colors.push(0, 0, 0);
  for (let j = 0; j < radialSegs; j++) indices.push(baseCenter, j, j + 1);

  const tipCenter = positions.length / 3;
  const { tang: tipTang } = frameAt(1);
  const pTip = centerAt(1).addScaledVector(tipTang, 1.05 / SCALE);
  positions.push(pTip.x, pTip.y, pTip.z);
  colors.push(0, 0, 0);
  const tipRing = ringCount * stride;
  for (let j = 0; j < radialSegs; j++) indices.push(tipCenter, tipRing + j + 1, tipRing + j);

  const welded = weldAndComputeNormals(positions, colors, indices);
  return { ...welded, bad };
}

// =============================================================================
// 4. PILLOWY FRONT PAWS + V-SPLAYED (±12°) REAR PAWS GROUNDED AT SOLE_Y = 242.0
// =============================================================================
function buildSculptedPawPart(cfg) {
  const nu = 36;
  const nTop = 32;
  const ringStride = nTop * 2;
  const {
    zCenter,
    xBack,
    xFront,
    maxHalfW,
    ankleHalfW,
    ankleCenterU,
    ankleHeight,
    midHeight,
    toeStartU,
    toePadHeight,
    toeGrooveDepth,
    heelHeight,
    splayRad = 0,
    splayPivotX = 170,
    splayPivotZ = 0,
    splayStartU = 0.14,
    splayEndU = 0.44,
  } = cfg;

  const toeBump = (s) => Math.pow(Math.abs(Math.sin(2 * Math.PI * (s + 1))), 0.60);
  const footLen = xBack - xFront;
  const heelBevel = Math.min(2.2, heelHeight * 0.24);
  const heelLift = heelBevel * 0.55;

  const applySplay = (x, z, u) => {
    if (splayRad === 0) return [x, z];
    const w = smoothstepRange(splayStartU, splayEndU, u);
    const a = splayRad * w;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dx = x - splayPivotX;
    const dz = z - splayPivotZ;
    return [
      splayPivotX + dx * ca - dz * sa,
      splayPivotZ + dx * sa + dz * ca,
    ];
  };

  const evalStation = (u, s, dome, soleMode = 'top') => {
    const tHeel = Math.min(1, u / 0.22);
    const heelBlend = Math.pow(Math.sin(tHeel * Math.PI * 0.5), 0.72);
    const tipU = Math.max(0, (u - 0.80) / 0.20);
    const tipAngle = tipU * Math.PI * 0.5;
    const tipCos = Math.pow(Math.cos(tipAngle), 0.72);
    const tipSin = Math.sin(tipAngle);

    const baseLen = footLen * 0.86;
    const tipLen = footLen * 0.14;
    const uBase = Math.min(u, 0.80) / 0.80;
    let x = xBack - baseLen * uBase - tipLen * tipSin;

    const toeRamp = smooth01((u - toeStartU) / (1 - toeStartU));
    const tb = toeBump(s);
    const archReach = 1.85 * (1 - 0.82 * s * s) * toeRamp;
    const scallopReach = 1.25 * (tb - 0.45) * Math.pow(toeRamp, 1.25);
    x -= archReach + scallopReach;

    const toeFlare = smooth01((u - (toeStartU - 0.12)) / 0.36);
    let halfW = ankleHalfW + (maxHalfW - ankleHalfW) * toeFlare;
    if (u > 0.84) {
      const ft = (u - 0.84) / 0.16;
      halfW *= 1 - 0.16 * ft * ft;
    }
    halfW *= heelBlend;

    let hProfile;
    if (u <= ankleCenterU) {
      const t = u / ankleCenterU;
      hProfile = heelHeight + (ankleHeight - heelHeight) * Math.sin(t * Math.PI * 0.5);
    } else if (u <= toeStartU) {
      const t = (u - ankleCenterU) / (toeStartU - ankleCenterU);
      hProfile = ankleHeight + (midHeight - ankleHeight) * smooth01(t);
    } else {
      const t = (u - toeStartU) / (1 - toeStartU);
      hProfile = midHeight + (toePadHeight - midHeight) * smooth01(t * 1.35);
    }

    const grooveRamp = smooth01((u - toeStartU) / 0.24);
    const grooveFactor = 1 - grooveRamp * toeGrooveDepth * (1 - tb);
    const knuckleBoost = 1 + grooveRamp * 0.09 * tb;

    const h = hProfile * heelBlend * tipCos * grooveFactor * knuckleBoost;
    const bevelH = Math.min(2.2, h * 0.24);
    const insetZ = Math.min(2.6, halfW * 0.26);
    const insetS = halfW > 0.01 ? insetZ / halfW : 0;
    const backSoleLift = u < 0.18 ? heelLift * Math.pow(1 - smooth01(u / 0.18), 1.35) : 0;

    let sEff = s;
    let y;
    if (soleMode === 'top') {
      y = SOLE_Y - backSoleLift - bevelH - Math.max(0, h - bevelH) * dome;
      if (tipU > 0) x -= 2.15 * Math.sin(tipU * Math.PI) * (0.42 + 0.58 * dome);
    } else if (soleMode === 'bevel') {
      const bevelT = dome * Math.PI * 0.5;
      const signS = s >= 0 ? 1 : -1;
      sEff = signS * ((1 - insetS) + insetS * Math.cos(bevelT));
      y = SOLE_Y - backSoleLift - bevelH * (1 - Math.sin(bevelT));
      if (tipU > 0) x -= 2.15 * Math.sin(tipU * Math.PI) * 0.42 * (1 - dome);
    } else {
      sEff = s * (1 - insetS);
      y = SOLE_Y - backSoleLift;
    }

    const zRaw = zCenter + sEff * halfW;
    const [sx, sz] = applySplay(x, zRaw, u);
    const toeCavity = soleMode === 'top' && dome > 0 ? clamp01(grooveRamp * (1 - tb) * 0.65) : 0;
    return { pos: worldPoint(sx, y, sz), cavity: toeCavity };
  };

  const positions = [];
  const colors = [];
  const indices = [];

  const pHeel = worldPoint(xBack, SOLE_Y - heelLift, zCenter);
  positions.push(pHeel.x, pHeel.y, pHeel.z);
  colors.push(0, 0, 0);

  const bevelSegs = 6;
  for (let i = 1; i < nu; i++) {
    const u = i / nu;
    for (let j = 0; j < ringStride; j++) {
      let s, dome, soleMode;
      if (j < nTop) {
        const phi = (j / nTop) * Math.PI;
        s = -Math.cos(phi);
        dome = Math.pow(Math.sin(phi), 0.90);
        soleMode = 'top';
      } else {
        const idxBot = j - nTop;
        if (idxBot <= bevelSegs) {
          s = 1;
          dome = idxBot / bevelSegs;
          soleMode = 'bevel';
        } else if (idxBot >= nTop - bevelSegs) {
          s = -1;
          dome = (nTop - idxBot) / bevelSegs;
          soleMode = 'bevel';
        } else {
          const flatSpan = nTop - 2 * bevelSegs;
          const tFlat = (idxBot - bevelSegs) / flatSpan;
          s = Math.cos(tFlat * Math.PI);
          dome = 0;
          soleMode = 'flat';
        }
      }
      const { pos: p, cavity } = evalStation(u, s, dome, soleMode);
      positions.push(p.x, p.y, p.z);
      colors.push(cavity, 0, 0);
    }
  }

  const frontRimStart = positions.length / 3;
  for (let k = 0; k <= nTop; k++) {
    const phi = (k / nTop) * Math.PI;
    const s = -Math.cos(phi);
    const { pos: p } = evalStation(1.0, s, 0, 'flat');
    positions.push(p.x, p.y, p.z);
    colors.push(0, 0, 0);
  }

  for (let j = 0; j < ringStride; j++) {
    const jNext = (j + 1) % ringStride;
    indices.push(0, 1 + jNext, 1 + j);
  }

  for (let i = 1; i < nu - 1; i++) {
    const rowA = 1 + (i - 1) * ringStride;
    const rowB = 1 + i * ringStride;
    for (let j = 0; j < ringStride; j++) {
      const jNext = (j + 1) % ringStride;
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + jNext;
      const d = rowA + jNext;
      indices.push(a, d, b, b, d, c);
    }
  }

  const lastRow = 1 + (nu - 2) * ringStride;
  for (let k = 0; k < nTop; k++) {
    const aTop = lastRow + k;
    const dTop = lastRow + k + 1;
    const bTop = frontRimStart + k;
    const cTop = frontRimStart + k + 1;
    indices.push(aTop, dTop, bTop, bTop, dTop, cTop);

    const jBotA = (nTop + (nTop - k)) % ringStride;
    const jBotD = (nTop + (nTop - k - 1)) % ringStride;
    const aBot = lastRow + jBotA;
    const dBot = lastRow + jBotD;
    indices.push(aBot, dBot, cTop, aBot, cTop, bTop);
  }

  return weldAndComputeNormals(positions, colors, indices);
}

// =============================================================================
// 5. SURFACE PROBES FOR EXACT 0.00 PX ANCHORS (src/lib/nghe-anchors.json)
// =============================================================================
function approximateSurfaceDepth(u, v) {
  let best = 0;
  for (const b of BODY_BALLS) {
    if (b.sign < 0) continue;
    const effective = RADIUS_FACTOR * b.r * 1.14;
    const dxy2 = (u - b.u) ** 2 + (v - b.v) ** 2;
    const z2 = effective * effective - dxy2;
    if (z2 > best * best) best = Math.sqrt(z2);
  }
  return Math.max(7, best * 0.9);
}

function surfaceAt(x, y, side) {
  const u = CX - x;
  const v = CY - y;
  const maxW = 78;
  const step = 0.75;
  let previousW = 0;
  let previousF = bodyField(u, v, 0);
  let wasInside = previousF >= ISO;
  let hadInside = wasInside;
  let down = null;

  for (let w = step; w <= maxW; w += step) {
    const f = bodyField(u, v, side * w);
    const isInside = f >= ISO;
    if (isInside) hadInside = true;
    if (wasInside && !isInside) down = [previousW, previousF, w, f];
    wasInside = isInside;
    previousW = w;
    previousF = f;
  }

  let magnitude;
  let normal;
  if (down) {
    const [w0, f0, w1, f1] = down;
    const t = clamp01((f0 - ISO) / Math.max(0.0001, f0 - f1));
    magnitude = w0 + (w1 - w0) * t;
    const [gx, gy, gz] = fieldGradient(u, v, side * magnitude, 0.65);
    normal = new THREE.Vector3(-gx, -gy, -gz);
    if (normal.lengthSq() < 0.0001) normal.set(0, 0, side);
    normal.normalize();
  } else {
    magnitude = hadInside ? maxW * 0.55 : approximateSurfaceDepth(u, v);
    normal = new THREE.Vector3(0, 0, side);
  }
  return { pos: new THREE.Vector3(u / SCALE, v / SCALE, (side * magnitude) / SCALE), normal };
}

function surfaceAtX(z, y) {
  const v = CY - y;
  const w = z;
  const maxU = 118;
  const minU = 10;
  const step = 0.25;
  let previousU = maxU;
  let previousF = bodyField(maxU, v, w);
  let wasInside = previousF >= ISO;
  let up = null;

  for (let u = maxU - step; u >= minU; u -= step) {
    const f = bodyField(u, v, w);
    const isInside = f >= ISO;
    if (!wasInside && isInside) {
      up = [previousU, previousF, u, f];
      break;
    }
    wasInside = isInside;
    previousU = u;
    previousF = f;
  }

  let magnitude;
  let normal;
  if (up) {
    const [u0, f0, u1, f1] = up;
    const t = clamp01((ISO - f0) / Math.max(0.0001, f1 - f0));
    magnitude = u0 + (u1 - u0) * t;
    for (let pass = 0; pass < 3; pass++) {
      const f = bodyField(magnitude, v, w);
      const [gx] = fieldGradient(magnitude, v, w, 0.25);
      if (Math.abs(gx) > 1e-4) {
        magnitude += Math.max(-0.25, Math.min(0.25, (ISO - f) / gx));
      }
    }
    const [gx, gy, gz] = fieldGradient(magnitude, v, w, 0.65);
    normal = new THREE.Vector3(-gx, -gy, -gz);
    if (normal.lengthSq() < 0.0001) normal.set(1, 0, 0);
    normal.normalize();
  } else {
    magnitude = 30;
    normal = new THREE.Vector3(1, 0, 0);
  }
  return { pos: new THREE.Vector3(magnitude / SCALE, v / SCALE, w / SCALE), normal };
}

function surfaceAtBack(z, y) {
  const v = CY - y;
  const w = z;
  const minU = -96;
  const maxU = 25;
  const step = 0.75;
  let previousU = minU;
  let previousF = bodyField(minU, v, w);
  let wasInside = previousF >= ISO;
  let entry = null;

  for (let u = minU + step; u <= maxU; u += step) {
    const f = bodyField(u, v, w);
    const isInside = f >= ISO;
    if (!wasInside && isInside) {
      entry = [previousU, previousF, u, f];
      break;
    }
    wasInside = isInside;
    previousU = u;
    previousF = f;
  }

  let magnitude;
  let normal;
  if (entry) {
    const [u0, f0, u1, f1] = entry;
    const t = clamp01((ISO - f0) / Math.max(0.0001, f1 - f0));
    magnitude = u0 + (u1 - u0) * t;
    const [gx, gy, gz] = fieldGradient(magnitude, v, w, 0.65);
    normal = new THREE.Vector3(-gx, -gy, -gz);
    if (normal.lengthSq() < 0.0001) normal.set(-1, 0, 0);
    normal.normalize();
  } else {
    magnitude = -32;
    normal = new THREE.Vector3(-1, 0, 0);
  }
  return { pos: new THREE.Vector3(magnitude / SCALE, v / SCALE, w / SCALE), normal };
}

function surfaceAtTop(x, z = 0) {
  const u = CX - x;
  const w = z;
  const maxV = 128;
  const minV = 42;
  const step = 0.75;
  let prevV = maxV;
  let prevF = bodyField(u, prevV, w);
  let wasInside = prevF >= ISO;
  let hitV = 92;
  let found = false;

  for (let v = maxV - step; v >= minV; v -= step) {
    const f = bodyField(u, v, w);
    const isInside = f >= ISO;
    if (!wasInside && isInside) {
      const t = clamp01((ISO - prevF) / Math.max(0.0001, f - prevF));
      hitV = prevV + (v - prevV) * t;
      found = true;
      break;
    }
    wasInside = isInside;
    prevV = v;
    prevF = f;
  }

  let normal = new THREE.Vector3(0, 1, 0);
  if (found) {
    const [gx, gy, gz] = fieldGradient(u, hitV, w, 0.65);
    normal = new THREE.Vector3(-gx, -gy, -gz);
    if (normal.lengthSq() < 0.0001) normal.set(0, 1, 0);
    normal.normalize();
  }
  return { pos: new THREE.Vector3(u / SCALE, hitV / SCALE, w / SCALE), normal };
}

function surfaceRadialHead(originX, yDraw, azRad, side) {
  const dx = -Math.cos(azRad);
  const dz = side * Math.sin(azRad);
  const v = CY - yDraw;
  const maxT = 58;
  const minT = 2;
  const step = 0.5;
  let prevT = maxT;
  let prevF = bodyField(CX - (originX + dx * maxT), v, dz * maxT);
  let tHit = null;

  for (let t = maxT - step; t >= minT; t -= step) {
    const f = bodyField(CX - (originX + dx * t), v, dz * t);
    if (prevF < ISO && f >= ISO) {
      const frac = clamp01((ISO - prevF) / Math.max(0.0001, f - prevF));
      tHit = prevT + (t - prevT) * frac;
      break;
    }
    prevT = t;
    prevF = f;
  }

  const finalT = tHit ?? 26;
  const px = originX + dx * finalT;
  const pz = dz * finalT;
  let normal;
  if (tHit !== null) {
    const [gx, gy, gz] = fieldGradient(CX - px, v, pz, 0.65);
    normal = new THREE.Vector3(-gx, -gy, -gz);
    if (normal.lengthSq() < 0.0001) normal.set(Math.cos(azRad), 0, side * Math.sin(azRad));
    normal.normalize();
  } else {
    normal = new THREE.Vector3(Math.cos(azRad), 0, side * Math.sin(azRad)).normalize();
  }
  return { pos: worldPoint(px, yDraw, pz), normal };
}

function neckSkinAt(theta, y) {
  const cx = 126.0 - 2.0 * Math.cos(theta);
  const dirX = -Math.cos(theta);
  const dirZ = Math.sin(theta);
  const v = CY - y;
  const step = 0.5;
  let prevR = 46;
  let prevF = bodyField(CX - (cx + dirX * prevR), v, dirZ * prevR);
  let rHit = 22;
  for (let r = 46 - step; r >= 6; r -= step) {
    const f = bodyField(CX - (cx + dirX * r), v, dirZ * r);
    if (prevF < ISO && f >= ISO) {
      const frac = clamp01((ISO - prevF) / Math.max(0.0001, f - prevF));
      rHit = prevR + (r - prevR) * frac;
      break;
    }
    prevR = r;
    prevF = f;
  }
  return worldPoint(cx + dirX * (rHit + 0.45), y, dirZ * (rHit + 0.45));
}

function wristSurfaceAt(side, theta, y) {
  const zLeg = side * 22.5;
  const cx = 103.0;
  const v = CY - y;
  const dx = Math.cos(theta);
  const dz = Math.sin(theta);
  const step = 0.25;
  let prevR = 18.0;
  let prevF = bodyField(CX - (cx + dx * prevR), v, zLeg + dz * prevR);
  let rHit = 11.2;
  for (let r = 18.0 - step; r >= 4.0; r -= step) {
    const f = bodyField(CX - (cx + dx * r), v, zLeg + dz * r);
    if (prevF < ISO && f >= ISO) {
      const frac = clamp01((ISO - prevF) / Math.max(0.0001, f - prevF));
      rHit = prevR + (r - prevR) * frac;
      break;
    }
    prevR = r;
    prevF = f;
  }
  return worldPoint(cx + dx * (rHit + 0.12), y, zLeg + dz * (rHit + 0.12));
}

function serializeHit(hit) {
  return { pos: vecArr(hit.pos), normal: vecArr(hit.normal) };
}

function projectWorldPosToSurface(posWorld, dirHint) {
  let u = posWorld.x * SCALE;
  let v = posWorld.y * SCALE;
  let w = posWorld.z * SCALE;
  for (let pass = 0; pass < 6; pass++) {
    const f = bodyField(u, v, w);
    const [gx, gy, gz] = fieldGradient(u, v, w, 0.45);
    const g2 = gx * gx + gy * gy + gz * gz;
    if (g2 < 1e-6) break;
    let step = (ISO - f) / g2;
    const stepLen = Math.hypot(step * gx, step * gy, step * gz);
    if (stepLen > 1.2) step *= 1.2 / stepLen;
    u += step * gx;
    v += step * gy;
    w += step * gz;
  }
  const [gx, gy, gz] = fieldGradient(u, v, w, 0.55);
  const normal = new THREE.Vector3(-gx, -gy, -gz);
  if (normal.lengthSq() < 1e-4) normal.copy(dirHint).normalize();
  else normal.normalize();
  return { pos: new THREE.Vector3(u / SCALE, v / SCALE, w / SCALE), normal };
}

function buildAnchors() {
  const snoutTip = surfaceAtX(0, 67.5);

  const eyes = {};
  const brows = {};
  const noseScrolls = {};
  const earRoots = {};
  const templeCurls = {};
  const shoulderBoss = {};
  const haunchMedallion = {};
  const ankleCuffs = {};
  const fangs = {};

  const browMinAz = 18;
  const browMaxAz = 58;
  const browYAt = (t) => 55.2 - 2.4 * Math.sin(t * Math.PI * 0.92) - 0.55 * Math.sin(t * Math.PI * 2.0);
  const browAnchorHit = (side, azDeg, yTarget) =>
    surfaceRadialHead(115, yTarget, (azDeg * Math.PI) / 180, side);

  // Dignified calm closed smile (maxAz = 48° matching the broader Nghê muzzle)
  const MOUTH_ORIGIN_X = 96.5;
  const MOUTH_MAX_AZ = (48 * Math.PI) / 180;
  const mouthYAt = (u) => 82.8 - 1.05 * Math.pow(u, 1.45) + 1.85 * Math.sin(Math.pow(u, 0.85) * Math.PI);

  for (const side of [1, -1]) {
    const sk = String(side);
    eyes[sk] = serializeHit(surfaceRadialHead(115, 67.1, (40 * Math.PI) / 180, side));

    const archHits = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const azDeg = browMinAz + t * (browMaxAz - browMinAz);
      archHits.push(serializeHit(browAnchorHit(side, azDeg, browYAt(t))));
    }
    const lobeHits = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const t = 0.22 + u * (0.80 - 0.22);
      const azDeg = browMinAz + t * (browMaxAz - browMinAz);
      const yLobe = browYAt(t) - 1.85 - 0.85 * Math.sin(u * Math.PI);
      lobeHits.push(serializeHit(browAnchorHit(side, azDeg, yLobe)));
    }
    brows[sk] = {
      innerHit: serializeHit(surfaceRadialHead(115, 55.5, (browMinAz * Math.PI) / 180, side)),
      outerHit: serializeHit(surfaceRadialHead(115, 55.5, (browMaxAz * Math.PI) / 180, side)),
      archHits,
      lobeHits,
    };

    // Chiseled antique-jade nostril-wing volutes sweeping along the upper-outer rim of the broad nose wings
    const scrollHits = [];
    const scrollSweepSteps = 7;
    for (let i = 0; i <= scrollSweepSteps; i++) {
      const t = i / scrollSweepSteps;
      const azRad = ((15 + t * 25) * Math.PI) / 180;
      const y = 64.3 + 4.3 * Math.pow(t, 1.15);
      scrollHits.push(surfaceRadialHead(84, y, azRad, side));
    }
    const lastHit = scrollHits[scrollHits.length - 1];
    const prevHit = scrollHits[scrollHits.length - 2];
    const nOut = lastHit.normal.clone();
    const tangOut = lastHit.pos.clone().sub(prevHit.pos).addScaledVector(nOut, -lastHit.pos.clone().sub(prevHit.pos).dot(nOut)).normalize();
    const upOut = new THREE.Vector3().crossVectors(nOut, tangOut).normalize();
    if (upOut.y < 0) upOut.negate();
    const curlR = 1.38 / SCALE;
    const curlCentre = lastHit.pos.clone().addScaledVector(upOut, curlR);
    for (let k = 1; k <= 7; k++) {
      const u = k / 7;
      const theta = -Math.PI * 0.5 + u * Math.PI * 1.45;
      const r = curlR * (1 - 0.58 * u);
      const rawCurlPos = curlCentre
        .clone()
        .addScaledVector(tangOut, Math.cos(theta) * r)
        .addScaledVector(upOut, Math.sin(theta) * r);
      scrollHits.push(projectWorldPosToSurface(rawCurlPos, nOut));
    }
    noseScrolls[sk] = scrollHits.map(serializeHit);

    const uFang = 25 / 48;
    const fangAz = uFang * MOUTH_MAX_AZ;
    const yMouth = mouthYAt(uFang);
    fangs[sk] = [
      serializeHit(surfaceRadialHead(MOUTH_ORIGIN_X, yMouth, fangAz, side)),
      serializeHit(surfaceRadialHead(MOUTH_ORIGIN_X, yMouth + 0.65, fangAz, side)),
      serializeHit(surfaceRadialHead(MOUTH_ORIGIN_X, yMouth + 1.30, fangAz, side)),
    ];

    const [earScrollX, earScrollY] = warpHeadPoint(126.0, 71.5);
    earRoots[sk] = serializeHit(surfaceAt(earScrollX, earScrollY, side));

    // Zone 2 — 3-lock Cheek & Jawline Temple Halo framing outer cheek-temple & jaw-angle
    const tSpecs = [[138, 82], [135, 95], [127, 108]];
    templeCurls[sk] = tSpecs.map(([x, y]) => {
      const [hx, hy] = warpHeadPoint(x, y);
      return serializeHit(surfaceAt(hx, hy, side));
    });

    shoulderBoss[sk] = {
      boss: serializeHit(surfaceAt(109.5, 155, side)),
      commaTail: [
        [112.5, 158.0],
        [117.2, 158.8],
        [121.4, 158.2],
        [124.8, 156.5],
      ].map(([x, y]) => serializeHit(surfaceAt(x, y, side))),
    };

    haunchMedallion[sk] = serializeHit(surfaceAt(155, 202, side));

    const cuffPts = [];
    for (let i = 0; i <= 48; i++) {
      const theta = (i / 48) * Math.PI * 2;
      const yWave = 224.0 + 0.55 * Math.cos(theta * 6);
      cuffPts.push(vecArr(wristSurfaceAt(side, theta, yWave)));
    }
    ankleCuffs[sk] = {
      cuffPts,
      outerPos: vecArr(wristSurfaceAt(side, side * Math.PI * 0.5, 223.8)),
    };
  }

  const philtrum = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const y = 72.4 + t * (82.8 - 72.4);
    philtrum.push(serializeHit(surfaceAtX(0, y)));
  }

  const mouth = [];
  for (let i = 0; i < 29; i++) {
    const s = -1 + (2 * i) / 28;
    const u = Math.abs(s);
    const az = u * MOUTH_MAX_AZ;
    const side = s >= 0 ? 1 : -1;
    mouth.push({
      u: round5(u),
      ...serializeHit(surfaceRadialHead(MOUTH_ORIGIN_X, mouthYAt(u), az, side)),
    });
  }

  const crown = {
    center: serializeHit(surfaceAtTop(109.5, 0)),
    flank1: serializeHit(surfaceAtTop(118.5, 11.8)),
    flankMinus1: serializeHit(surfaceAtTop(118.5, -11.8)),
    rearCenter: serializeHit(surfaceAtTop(135.0, 0)),
    rear1: serializeHit(surfaceAtTop(133.5, 12.2)),
    rearMinus1: serializeHit(surfaceAtTop(133.5, -12.2)),
    crestSpine: [
      ...[109.5, 116.5, 124.5, 132.5, 140.5, 147.5].map((x) => serializeHit(surfaceAtTop(x, 0))),
      serializeHit(surfaceAtBack(0, 65.5)),
      serializeHit(surfaceAtBack(0, 73.5)),
    ],
  };

  // Zone 3 — Lush 3-Tier Nape Waterfall (5 locks per tier = 15 locks total)
  const napeCurls = {
    tiers: [
      // Tier 1: Upper Occiput (z = 0, ±12, ±23, y ≈ 73..76)
      [
        { z: 0, y: 73.5, ...serializeHit(surfaceAtBack(0, 73.5)) },
        { z: 12, y: 74.5, ...serializeHit(surfaceAtBack(12, 74.5)) },
        { z: -12, y: 74.5, ...serializeHit(surfaceAtBack(-12, 74.5)) },
        { z: 23, y: 76.0, ...serializeHit(surfaceAtBack(23, 76.0)) },
        { z: -23, y: 76.0, ...serializeHit(surfaceAtBack(-23, 76.0)) },
      ],
      // Tier 2: Mid Nape (z = 0, ±11, ±22, y ≈ 88..91)
      [
        { z: 0, y: 88.5, ...serializeHit(surfaceAtBack(0, 88.5)) },
        { z: 11, y: 89.5, ...serializeHit(surfaceAtBack(11, 89.5)) },
        { z: -11, y: 89.5, ...serializeHit(surfaceAtBack(-11, 89.5)) },
        { z: 22, y: 91.0, ...serializeHit(surfaceAtBack(22, 91.0)) },
        { z: -22, y: 91.0, ...serializeHit(surfaceAtBack(-22, 91.0)) },
      ],
      // Tier 3: Lower Nape Collar Curtain (z = 0, ±10, ±19, y ≈ 103.5..106.0, lowest tips <= 112.5)
      [
        { z: 0, y: 103.5, ...serializeHit(surfaceAtBack(0, 103.5)) },
        { z: 10, y: 104.5, ...serializeHit(surfaceAtBack(10, 104.5)) },
        { z: -10, y: 104.5, ...serializeHit(surfaceAtBack(-10, 104.5)) },
        { z: 19, y: 105.5, ...serializeHit(surfaceAtBack(19, 105.5)) },
        { z: -19, y: 105.5, ...serializeHit(surfaceAtBack(-19, 105.5)) },
      ],
    ],
  };

  const collarPts = [];
  for (let i = 0; i <= 64; i++) {
    const theta = Math.PI + (i / 64) * Math.PI * 2;
    const y = 121.5 + 6.5 * Math.cos(theta);
    collarPts.push(vecArr(neckSkinAt(theta, y)));
  }
  const rosettes = [42, -42, 92, -92].map((deg) => {
    const theta = (deg * Math.PI) / 180;
    const y = 121.5 + 6.5 * Math.cos(theta);
    return {
      pos: vecArr(neckSkinAt(theta, y)),
      normal: vecArr(new THREE.Vector3(Math.cos(theta), 0.14, Math.sin(theta)).normalize()),
    };
  });
  const tassels = {};
  for (const side of [1, -1]) {
    tassels[String(side)] = [
      serializeHit(surfaceAtX(side * 5.6, 128.0)),
      serializeHit(surfaceAtX(side * 6.4, 131.6)),
      serializeHit(surfaceAtX(side * 7.0, 135.2)),
    ];
  }

  const bell = {
    collarDip: vecArr(neckSkinAt(0, 128.0)),
    chestHit: serializeHit(surfaceAtX(0, 137.5)),
  };

  const spine = [108, 118, 128, 139, 150, 161, 173, 184].map((y) => serializeHit(surfaceAtBack(0, y)));
  const tailPivot = serializeHit(surfaceAtBack(0, 195));

  return {
    scale: SCALE,
    cx: CX,
    cy: CY,
    soleY: SOLE_Y,
    snoutTip: { ...serializeHit(snoutTip), anchorY: 67.5 },
    eyes,
    brows,
    noseScrolls,
    philtrum,
    mouth,
    fangs,
    crown,
    earRoots,
    templeCurls,
    napeCurls,
    shoulderBoss,
    haunchMedallion,
    ankleCuffs,
    collar: { pts: collarPts, rosettes, tassels },
    bell,
    spine,
    tailPivot,
  };
}

// =============================================================================
// 6. MERGE PARTS & WRITE COMPACT BINARY glTF 2.0 (.glb)
// =============================================================================
function mergeParts(parts) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const p of parts) {
    totalVerts += p.positions.length / 3;
    totalIndices += p.indices.length;
  }
  if (totalVerts > 65535) {
    throw new Error(`Total vertices ${totalVerts} exceeds UNSIGNED_SHORT limit (65535)!`);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint16Array(totalIndices);

  let vOff = 0;
  let iOff = 0;
  for (const p of parts) {
    positions.set(p.positions, vOff * 3);
    normals.set(p.normals, vOff * 3);
    colors.set(p.colors, vOff * 3);
    for (let k = 0; k < p.indices.length; k++) {
      indices[iOff + k] = p.indices[k] + vOff;
    }
    vOff += p.positions.length / 3;
    iOff += p.indices.length;
  }

  return { positions, normals, colors, indices, vertCount: totalVerts, indexCount: totalIndices };
}

function writeGLB(outPath, merged) {
  const { positions, normals, colors, indices, vertCount, indexCount } = merged;

  const posMin = [Infinity, Infinity, Infinity];
  const posMax = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vertCount; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    if (x < posMin[0]) posMin[0] = x; if (x > posMax[0]) posMax[0] = x;
    if (y < posMin[1]) posMin[1] = y; if (y > posMax[1]) posMax[1] = y;
    if (z < posMin[2]) posMin[2] = z; if (z > posMax[2]) posMax[2] = z;
  }

  const posBytes = positions.byteLength;
  const normBytes = normals.byteLength;
  const colBytes = colors.byteLength;
  const idxBytes = indices.byteLength;
  const binLenRaw = posBytes + normBytes + colBytes + idxBytes;
  const binPad = (4 - (binLenRaw % 4)) % 4;
  const binLen = binLenRaw + binPad;

  const gltf = {
    asset: { version: '2.0', generator: 'build-nghe-glb.mjs (glb-canon-r2)' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'NgheBody' }],
    meshes: [{
      name: 'NgheBody',
      primitives: [{
        attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
        indices: 3,
        mode: 4,
      }],
    }],
    buffers: [{ byteLength: binLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes, byteLength: normBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes + normBytes, byteLength: colBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes + normBytes + colBytes, byteLength: idxBytes, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertCount, type: 'VEC3', min: posMin, max: posMax },
      { bufferView: 1, componentType: 5126, count: vertCount, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: vertCount, type: 'VEC3' },
      { bufferView: 3, componentType: 5123, count: indexCount, type: 'SCALAR' },
    ],
  };

  const jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  const jsonChunkLen = jsonBuf.length + jsonPad;

  const totalLen = 12 + 8 + jsonChunkLen + 8 + binLen;
  const out = Buffer.alloc(totalLen);
  let off = 0;

  // Header
  out.writeUInt32LE(0x46546C67, off); off += 4;
  out.writeUInt32LE(2, off); off += 4;
  out.writeUInt32LE(totalLen, off); off += 4;

  // JSON chunk
  out.writeUInt32LE(jsonChunkLen, off); off += 4;
  out.writeUInt32LE(0x4E4F534A, off); off += 4;
  jsonBuf.copy(out, off); off += jsonBuf.length;
  for (let i = 0; i < jsonPad; i++) out[off++] = 0x20;

  // BIN chunk
  out.writeUInt32LE(binLen, off); off += 4;
  out.writeUInt32LE(0x004E4942, off); off += 4;
  Buffer.from(positions.buffer, positions.byteOffset, posBytes).copy(out, off); off += posBytes;
  Buffer.from(normals.buffer, normals.byteOffset, normBytes).copy(out, off); off += normBytes;
  Buffer.from(colors.buffer, colors.byteOffset, colBytes).copy(out, off); off += colBytes;
  Buffer.from(indices.buffer, indices.byteOffset, idxBytes).copy(out, off); off += idxBytes;
  for (let i = 0; i < binPad; i++) out[off++] = 0x00;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out);
  return totalLen;
}

// =============================================================================
// 7. RUN BUILD & PRINT VERIFICATION REPORT
// =============================================================================
const bodyPart = buildBodyPart();
const earL = buildEarPart(1);
const earR = buildEarPart(-1);

const pawFrontL = buildSculptedPawPart({
  zCenter: 22.5, xBack: 105.5, xFront: 89.5, maxHalfW: 11.0, ankleHalfW: 8.4,
  ankleCenterU: 0.25, ankleHeight: 16.0, midHeight: 11.8, toeStartU: 0.44,
  toePadHeight: 9.2, toeGrooveDepth: 0.40, heelHeight: 10.6,
});
const pawFrontR = buildSculptedPawPart({
  zCenter: -22.5, xBack: 105.5, xFront: 89.5, maxHalfW: 11.0, ankleHalfW: 8.4,
  ankleCenterU: 0.25, ankleHeight: 16.0, midHeight: 11.8, toeStartU: 0.44,
  toePadHeight: 9.2, toeGrooveDepth: 0.40, heelHeight: 10.6,
});

const SPLAY_RAD = (12 * Math.PI) / 180;
const pawRearL = buildSculptedPawPart({
  zCenter: 20.6, xBack: 169.5, xFront: 128.0, maxHalfW: 11.0, ankleHalfW: 8.4,
  ankleCenterU: 0.16, ankleHeight: 15.8, midHeight: 11.6, toeStartU: 0.64,
  toePadHeight: 10.2, toeGrooveDepth: 0.42, heelHeight: 11.0,
  splayRad: -SPLAY_RAD, splayPivotX: 170, splayPivotZ: 20.2,
});
const pawRearR = buildSculptedPawPart({
  zCenter: -20.6, xBack: 169.5, xFront: 128.0, maxHalfW: 11.0, ankleHalfW: 8.4,
  ankleCenterU: 0.16, ankleHeight: 15.8, midHeight: 11.6, toeStartU: 0.64,
  toePadHeight: 10.2, toeGrooveDepth: 0.42, heelHeight: 11.0,
  splayRad: SPLAY_RAD, splayPivotX: 170, splayPivotZ: -20.2,
});

const merged = mergeParts([bodyPart, earL, earR, pawFrontL, pawFrontR, pawRearL, pawRearR]);
const byteSize = writeGLB(OUT_GLB, merged);

const anchors = buildAnchors();
fs.writeFileSync(OUT_ANCHORS, JSON.stringify(anchors, null, 2) + '\n', 'utf8');

// Verify ground flatness & rear V-splay
let globalMaxY = -Infinity;
for (let i = 0; i < merged.vertCount; i++) {
  const yDraw = CY - merged.positions[i * 3 + 1] * SCALE;
  if (yDraw > globalMaxY) globalMaxY = yDraw;
}
let sumTipXL = 0, sumTipZL = 0, cntTipL = 0;
let sumTipXR = 0, sumTipZR = 0, cntTipR = 0;
for (let i = 0; i < pawRearL.positions.length / 3; i++) {
  const xDraw = CX - pawRearL.positions[i * 3] * SCALE;
  const zDraw = pawRearL.positions[i * 3 + 2] * SCALE;
  if (xDraw < 132) { sumTipXL += xDraw; sumTipZL += zDraw; cntTipL++; }
}
for (let i = 0; i < pawRearR.positions.length / 3; i++) {
  const xDraw = CX - pawRearR.positions[i * 3] * SCALE;
  const zDraw = pawRearR.positions[i * 3 + 2] * SCALE;
  if (xDraw < 132) { sumTipXR += xDraw; sumTipZR += zDraw; cntTipR++; }
}
const cToeXL = sumTipXL / cntTipL, cToeZL = sumTipZL / cntTipL;
const cToeXR = sumTipXR / cntTipR, cToeZR = sumTipZR / cntTipR;
const splayDegL = (Math.atan2(cToeZL - 20.6, 170 - cToeXL) * 180) / Math.PI;
const splayDegR = (Math.atan2(cToeZR + 20.6, 170 - cToeXR) * 180) / Math.PI;

const probeStats = (hits) => {
  let minF = Infinity, maxF = -Infinity, sumF = 0;
  for (const h of hits) {
    const f = bodyField(h.pos[0] * SCALE, h.pos[1] * SCALE, h.pos[2] * SCALE);
    if (f < minF) minF = f;
    if (f > maxF) maxF = f;
    sumF += f;
  }
  return { n: hits.length, minF: round5(minF), maxF: round5(maxF), meanF: round5(sumF / hits.length) };
};

console.log('=== glb-canon-r3 Build Report ===');
console.log(`GLB: ${OUT_GLB} (${(byteSize / (1024 * 1024)).toFixed(3)} MB, ${byteSize} bytes)`);
console.log(`Anchors: ${OUT_ANCHORS}`);
console.log(`Total vertices: ${merged.vertCount} (<= 65535 UNSIGNED_SHORT: ${merged.vertCount <= 65535})`);
console.log(`Total triangles: ${merged.indexCount / 3}`);
console.log('Body stats:', JSON.stringify(bodyPart.stats));
console.log(`Ear ring crossing bad: L=${earL.bad}, R=${earR.bad}`);
console.log(`Global SOLE_Y check: maxY = ${round5(globalMaxY)} (target <= ${SOLE_Y})`);
console.log(`Rear paw V-splay check: L toe center=(x=${round5(cToeXL)}, z=${round5(cToeZL)}) splay=${round5(splayDegL)} deg | R toe center=(x=${round5(cToeXR)}, z=${round5(cToeZR)}) splay=${round5(splayDegR)} deg`);
console.log('Surface anchor probes (bodyField target ~80):', JSON.stringify({
  mouth: probeStats(anchors.mouth),
  philtrum: probeStats(anchors.philtrum),
  fangL: probeStats(anchors.fangs['1']),
  fangR: probeStats(anchors.fangs['-1']),
  noseScrollL: probeStats(anchors.noseScrolls['1']),
  noseScrollR: probeStats(anchors.noseScrolls['-1']),
}));
const zone2Count = anchors.templeCurls['1'].length + anchors.templeCurls['-1'].length;
const zone3Count = anchors.napeCurls.tiers.reduce((s, t) => s + t.length, 0);
const tier3MaxAnchorY = Math.max(...anchors.napeCurls.tiers[2].map((h) => CY - h.pos[1] * SCALE));
console.log(`Waterfall anchors: Zone2=${zone2Count} (3x2), Zone3=${zone3Count} (3x5), Total=${zone2Count + zone3Count} | Tier3 max anchorY=${round5(tier3MaxAnchorY)}`);
