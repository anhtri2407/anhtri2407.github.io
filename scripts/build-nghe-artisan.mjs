import { readFileSync, writeFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry } from 'three';

// Preserve the seated master's topology, vertex masks and attachment points.
const master = new URL('../public/models/nghe-body.glb', import.meta.url);
const r4 = process.argv.includes('--r4');
const smile = r4 ? JSON.parse(readFileSync(new URL('../src/lib/nghe-anchors.json', import.meta.url))).mouth : [];
const r3 = r4 || process.argv.includes('--r3');
const tranMon = r3 || process.argv.includes('--tran-mon');
const file = readFileSync(master);
const end = 20 + file.readUInt32LE(12);
const doc = JSON.parse(file.toString('utf8', 20, end));
const mesh = doc.meshes[0].primitives[0];
function attribute(id) {
  const a = doc.accessors[id];
  const view = doc.bufferViews[a.bufferView];
  const size = a.type === 'VEC3' ? 3 : 1;
  const ArrayType = a.componentType === 5126 ? Float32Array : Uint16Array;
  if (view.byteStride || view.byteLength !== a.count * size * ArrayType.BYTES_PER_ELEMENT) {
    throw new Error('Unexpected seated mesh layout');
  }
  const offset = file.byteOffset + end + 8 + (view.byteOffset ?? 0);
  return new BufferAttribute(new ArrayType(file.buffer, offset, a.count * size), size);
}

const pos = attribute(mesh.attributes.POSITION);
const normals = attribute(mesh.attributes.NORMAL);
const masks = attribute(mesh.attributes.COLOR_0);
const geo = new BufferGeometry().setAttribute('position', pos).setIndex(attribute(mesh.indices));
const SCALE = 96;
const bell = t => Math.exp(-t * t);
const weights = [];
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
  const side = Math.sign(z), w = Math.abs(z);
  const spot = (cx, cy, cz, dx, dy, dz) => bell((x-cx)/dx) * bell((y-cy)/dy) * bell((w-cz)/dz);
  const ear = spot(0.18, 0.90, 0.43, 0.18, 0.14, 0.079);
  const socket = spot(0.55, 0.81, 0.153, 0.075, 0.068, 0.078);
  const cheek = spot(0.49, 0.708, 0.26, 0.078, 0.062, 0.068);
  const jaw = spot(0.60, 0.49, 0.1, 0.12, 0.052, 0.15);
  const wrist = spot(0.49, -0.63, 0.235, 0.24, 0.14, 0.19);
  const elbow = spot(0.395, -0.39, 0.235, 0.1, 0.095, 0.13);
  const knee = spot(0.085, -0.58, 0.33, 0.12, 0.13, 0.10);
  const toes = y < -0.88 ? masks.getX(i) * bell((y + 0.95) / 0.044) : 0;
  let relief = 0.014 * cheek - 0.012 * socket - 0.017 * jaw + 0.014 * knee + 0.013 * elbow;
  let lift = 0, spread = 0, shade = 0;
  if (tranMon) {
    // Keep the existing eyelid, lip, anklet and claw attachment zones fixed.
    const brow = spot(0.55, 0.892 + 0.12 * (w - 0.15), 0.145, 0.085, 0.036, 0.102);
    const bridge = spot(0.61, 0.846, 0, 0.12, 0.058, 0.06);
    const lip = spot(0.838, 0.705, 0.079, 0.049, 0.044, 0.044);
    const groove = spot(0.858, 0.704, 0, 0.027, 0.044, 0.017);
    const earTip = spot(0.012, 0.92, 0.414, 0.095, 0.085, 0.059);
    const fold = spot(0.06, 0.89, 0.354, 0.055, 0.025, 0.065);
    lift = 0.056 * earTip;
    spread = -0.014 * earTip;
    relief += 0.016 * brow + 0.014 * bridge + 0.008 * lip - 0.006 * groove - 0.007 * fold;
    shade = 0.34 * fold + 0.52 * groove + 0.28 * spot(0.54, 0.86, 0.15, 0.09, 0.03, 0.11);

    const shoulder = spot(0.45, -0.18, 0.301, 0.136, 0.17, 0.081);
    const sternum = spot(0.564, -0.089, 0, 0.09, 0.135, 0.09);
    const armpit = spot(0.51, -0.258, 0.118, 0.115, 0.151, 0.032);
    const hock = spot(-0.106, -0.793, 0.297, 0.115, 0.038, 0.084);
    relief += 0.014 * shoulder + 0.012 * sternum - 0.015 * armpit - 0.009 * hock;
    shade += 0.47 * armpit + 0.36 * hock;
    if (y < -0.88) {
      const paw = bell((x - 0.535) / 0.055) * bell((y + 0.944) / 0.044);
      spread += (w - 0.234) * 0.104 * paw;
      lift += 0.009 * paw * (1 - masks.getX(i));
      shade += 0.25 * toes;
    }
    if (r3) {
      // A raised orbital arch with a shallow rebate under the jade inlay.
      const archY = 0.923 - 3.6 * (w - 0.148) ** 2;
      const arch = spot(0.55, archY, 0.14, 0.095, 0.044, 0.117);
      const seat = spot(0.55, archY + 0.014, 0.14, 0.09, 0.019, 0.115);
      const crease = spot(0.55, archY - 0.046, 0.144, 0.071, 0.016, 0.08);
      const cheekbone = spot(0.49, 0.758, 0.24, 0.092, 0.045, 0.056);
      relief += 0.019 * arch - 0.011 * seat - 0.006 * crease + 0.011 * cheekbone;
      shade += 0.42 * seat + 0.38 * crease;
      // Lift four knuckles above the existing toe valleys without moving the soles or nail roots.
      if (y < -0.84 && y > -0.98 && x > 0.48) {
        const across = Math.abs(w * SCALE - 22.5);
        const knuckles = bell((across - 2.8) / 1.9) + bell((across - 8.1) / 1.85);
        const valleys = bell(across / 1.18) + bell((across - 5.5) / 1.25);
        const pad = bell((x - 0.585) / 0.042) * bell((y + 0.91) / 0.042) * Math.min(1, (y + 0.98) / 0.03);
        lift += pad * (0.006 * knuckles - 0.004 * valleys);
        shade += 0.72 * pad * valleys;
      }
    }
  }
  if (r4 && y > -0.98) {
    // Shape the bare silhouette first. Keep the jaw seam and the collar anchors clear.
    const orbit = spot(0.537, 0.812, 0.162, 0.077, 0.075, 0.091);
    const lowerRim = spot(0.539, 0.764 + 0.14 * (w - 0.16), 0.17, 0.068, 0.027, 0.078);
    const cheek = spot(0.455, 0.693, 0.273, 0.055, 0.073, 0.059);
    const earFold = spot(0.064, 0.86 + 0.62 * (w - 0.33), 0.35, 0.044, 0.025, 0.063);
    const muzzle = spot(0.805, 0.696, 0.119, 0.054, 0.039, 0.061);
    const mouthCorner = spot(0.74, 0.66, 0.211, 0.034, 0.034, 0.028);
    relief += 0.015 * lowerRim - 0.009 * orbit - 0.012 * cheek
      + 0.014 * earFold + 0.009 * muzzle - 0.008 * mouthCorner;
    shade += 0.31 * orbit + 0.24 * cheek + 0.37 * mouthCorner;
    if (x > 0.68 && y > 0.56 && y < 0.73) {
      // Cut along the same curve that seats the closed lip; feather both corners.
      let groove = 0;
      for (const { pos: [mx, my, mz] } of smile) {
        if (mz < 0) continue;
        groove = Math.max(groove, spot(mx, my, mz, 0.036, 0.013, 0.022));
      }
      relief -= 0.009 * groove;
      shade += 0.69 * groove;
    }
    if (y < -0.85) {
      // The rear feet splay outwards; follow their own local toe line.
      const front = x > 0.48;
      const dx = x - (front ? 0.6 : 0.17);
      const zLocal = (w - (front ? 0.234 : 0.293) - (front ? 0 : dx * 0.21)) * SCALE;
      const pad = bell(dx / 0.052) * bell((y + 0.92) / 0.035);
      const outer = bell((Math.abs(zLocal) - 8.0) / 2.0);
      const middle = bell((Math.abs(zLocal) - 2.65) / 2.0);
      lift += pad * (0.009 * middle - 0.006 * outer);
      spread += pad * zLocal * 0.0007;
      shade += 0.32 * pad * (1 - middle - outer);
    }
  }
  pos.setXYZ(i,
    x + normals.getX(i) * relief - (x - 0.49) * 0.11 * wrist - 0.009 * toes,
    y + normals.getY(i) * relief + 0.069 * ear - Math.min(0.014 * toes, Math.max(0, y + 97/96)) + lift,
    z + normals.getZ(i) * relief - side * (0.021 * ear + (w - 0.235) * 0.10 * wrist - spread));
  masks.setX(i, Math.min(1, masks.getX(i) + 0.31 * socket + 0.18 * jaw + 0.35 * toes + shade));
  weights.push(Math.min(1, ear * 3 + Math.abs(relief) * 80 + wrist + toes + 50 * (Math.abs(lift) + Math.abs(spread))));
}
if (r3) {
  // Round the dorsal ridges along the toe mesh; exclude the sole and claw seats.
  const neighbours = new Map();
  const indices = geo.index.array;
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i];
    const x = pos.getX(v), y = pos.getY(v);
    if (y > -0.85 || y < -0.967 || x < 0.12 || (x > 0.235 && x < 0.5)) continue;
    if (!neighbours.has(v)) neighbours.set(v, new Set());
    const tri = i - i % 3;
    neighbours.get(v).add(indices[tri + (i + 1) % 3]).add(indices[tri + (i + 2) % 3]);
  }
  const heights = new Float32Array(pos.count);
  for (let pass = 0; pass < 4; pass++) {
    for (const [v, ring] of neighbours) {
      const x = pos.getX(v), y = pos.getY(v);
      let mean = 0;
      for (const other of ring) mean += pos.getY(other);
      const zone = x > 0.5 ? bell((x - 0.591) / 0.064) : bell((x - 0.174) / 0.047);
      const fade = Math.min(1, (y + 0.967) / 0.028, (-0.85 - y) / 0.024);
      heights[v] = y + 0.64 * zone * fade * (mean / ring.size - y);
      weights[v] = Math.max(weights[v], zone * fade);
    }
    for (const v of neighbours.keys()) pos.setY(v, heights[v]);
  }
}
geo.computeVertexNormals();
const updated = geo.getAttribute('normal');
for (let i = 0; i < pos.count; i++) {
  const t = weights[i];
  const mix = k => normals.array[k] * (1-t) + updated.array[k] * t;
  const x = mix(i*3), y = mix(i*3+1), z = mix(i*3+2);
  const length = Math.hypot(x,y,z);
  if (length > 0.001) normals.setXYZ(i, x/length, y/length, z/length);
}
geo.computeBoundingBox();
const bounds = doc.accessors[mesh.attributes.POSITION];
bounds.min = geo.boundingBox.min.toArray();
bounds.max = geo.boundingBox.max.toArray();
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.alloc(Math.ceil(json.length/4)*4, 32);
json.copy(padded);
const out = Buffer.concat([file.subarray(0,20), padded, file.subarray(end)]);
out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(padded.length, 12);
const filename = r4 ? 'nghe-tran-mon-r4.glb' : r3 ? 'nghe-tran-mon-r3.glb' : tranMon ? 'nghe-tran-mon.glb' : 'nghe-artisan.glb';
writeFileSync(new URL(filename, master), out);
