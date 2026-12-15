import { readFileSync, writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Run after build-nghe-artisan.mjs --r4. Retain float positions and the original
// indices so the existing surface anchors, jaw and ground contacts stay exact.
const models = new URL('../public/models/', import.meta.url);
const file = readFileSync(new URL('nghe-tran-mon-r4.glb', models));
const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
const { attributes: { position, normal, color }, index } = scene.children[0].geometry;
const anchors = JSON.parse(readFileSync(new URL('../src/lib/nghe-anchors.json', import.meta.url)));
const collar = anchors.collar.pts.map(p => new Vector3(...p));
const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
const normals = points.map((_, i) => new Vector3().fromBufferAttribute(normal, i));

// Approximate each nearby triangle by an oriented disk. Only facing surfaces
// above the local horizon reduce light. The finite radius keeps broad planes clean.
const radius = 0.19;
const cells = new Map();
const cell = x => Math.floor(x / radius);
const key = (x, y, z) => x + 32 * y + 1024 * z;
for (let i = 0; i < index.count; i += 3) {
  const [a, b, c] = [0, 1, 2].map(j => points[index.getX(i + j)]);
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  const area = n.length() / (2 * Math.PI);
  if (!area) continue;
  const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
  const id = key(cell(center.x), cell(center.y), cell(center.z));
  if (!cells.has(id)) cells.set(id, []);
  cells.get(id).push({ center, area, n: n.normalize() });
}

const delta = new Vector3();
function occlusion(p, normal) {
  let sum = 0;
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const neighbours = cells.get(key(cell(p.x) + x, cell(p.y) + y, cell(p.z) + z));
    if (!neighbours) continue;
    for (const { center, area, n } of neighbours) {
      delta.subVectors(center, p);
      const d2 = delta.lengthSq();
      if (d2 >= radius ** 2 || d2 < 1e-7) continue;
      const facing = delta.dot(normal);
      if (facing <= 0) continue;
      const weight = Math.max(0, -delta.dot(n)) * facing / d2;
      sum += weight * area / (area + d2) * (1 - d2 / radius ** 2) ** 2;
    }
  }
  return 1 - Math.exp(-1.65 * sum);
}

const packed = Buffer.alloc(position.count * 12);
const byte = value => Math.round(Math.min(1, Math.max(0, value)) * 255);
for (const [i, p] of points.entries()) {
  const offset = i * 12;
  for (let j = 0; j < 3; j++) {
    packed.writeInt8(Math.round(normal.getComponent(i, j) * 127), offset + j);
    packed[offset + 4 + j] = byte(color.getComponent(i, j));
  }
  packed[offset + 8] = byte(occlusion(p, normals[i]));
  const distanceSq = Math.min(...collar.map(q => p.distanceToSquared(q)));
  packed[offset + 9] = byte(Math.exp(-distanceSq / 0.0018));
}

const data = Buffer.concat([Buffer.from(position.array.buffer, position.array.byteOffset, position.array.byteLength),
  packed, Buffer.from(index.array.buffer, index.array.byteOffset, index.array.byteLength)]);
const doc = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
doc.asset.generator = 'build-nghe-r5.mjs';
doc.extensionsUsed = doc.extensionsRequired = ['KHR_mesh_quantization'];
doc.buffers[0].byteLength = data.length;
doc.bufferViews = [
  doc.bufferViews[0],
  { buffer: 0, byteOffset: position.array.byteLength, byteLength: packed.length, byteStride: 12, target: 34962 },
  { ...doc.bufferViews[3], byteOffset: position.array.byteLength + packed.length },
];
const field = (byteOffset, componentType, type) => ({
  bufferView: 1, byteOffset, componentType, count: position.count, type, normalized: true,
});
doc.accessors = [doc.accessors[0], field(0, 5120, 'VEC3'), field(4, 5121, 'VEC3'),
  { ...doc.accessors[3], bufferView: 2 }, field(8, 5121, 'VEC2')];
doc.meshes[0].primitives[0].attributes._SHADE = 4;
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
json.copy(padded);
const out = Buffer.concat([file.subarray(0, 20), padded, Buffer.alloc(8), data]);
out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(padded.length, 12);
out.writeUInt32LE(data.length, 20 + padded.length);
out.writeUInt32LE(0x004e4942, 24 + padded.length);
writeFileSync(new URL('nghe-tran-mon-r5.glb', models), out);
console.log(`R4 ${file.length} bytes -> R5 ${out.length} bytes`);
