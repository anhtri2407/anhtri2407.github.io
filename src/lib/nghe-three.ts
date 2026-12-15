// The Nghê in Three.js as an ornate Vietnamese temple sculpture (seated-bark-final).
// Pure seated chầu /models/nghe-body.glb + nghe-anchors.json (18,000 golden hairs,
// men lưu ly jade nape mantle, braided silk cord, antique lục lạc pendulum & chime,
// 16 claws, smooth tail scrolls, 5 spring-blended facial expressions, and real
// articulated barking mouth on click).

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smooth } from './brush';
import anchors from './nghe-anchors.json';

const SCALE = anchors.scale;
const CX = anchors.cx;
const CY = anchors.cy;
const HEAD_PIVOT = new THREE.Vector3(0.24, 0.36, 0.0);
const JAW_PIVOT = new THREE.Vector3(0.54, 0.56, 0.0);
const SOLE_Y_WORLD = (CY - anchors.soleY) / SCALE;
const DEG = Math.PI / 180;

type Expr = 'calm' | 'happy' | 'curious' | 'fierce' | 'sleepy';
const VALID_EXPRS: readonly Expr[] = ['calm', 'happy', 'curious', 'fierce', 'sleepy'];

const livingUniforms = {
  uHeadRot: { value: new THREE.Vector3(0, 0, 0) }, // x = roll, y = yaw, z = pitch ('YXZ')
  uEarPerk: { value: new THREE.Vector2(0, 0) },    // x = left ear (z > 0), y = right ear (z < 0)
  uBreath:  { value: 0 },                          // smooth breathing [-1..+1]
  uSquash:  { value: 0 },                          // hop squash & stretch [-0.08..+0.08]
  uJawOpen: { value: 0 },                          // articulated barking lower-jaw drop [0..1]
};

const GLSL_LIVING_DEFORM = /* glsl */ `
  uniform vec3 uHeadRot;
  uniform vec2 uEarPerk;
  uniform float uBreath;
  uniform float uSquash;
  uniform float uJawOpen;

  vec3 ngRotHead(vec3 v, vec3 r) {
    // Exact Three.js Euler(r.x, r.y, r.z, 'YXZ') = Ry(r.y) * Rx(r.x) * Rz(r.z)
    float cz = cos(r.z), sz = sin(r.z);
    vec3 v1 = vec3(cz * v.x - sz * v.y, sz * v.x + cz * v.y, v.z);
    float cx = cos(r.x), sx = sin(r.x);
    vec3 v2 = vec3(v1.x, cx * v1.y - sx * v1.z, sx * v1.y + cx * v1.z);
    float cy = cos(r.y), sy = sin(r.y);
    return vec3(cy * v2.x + sy * v2.z, v2.y, -sy * v2.x + cy * v2.z);
  }

  vec3 ngRotAxis(vec3 v, vec3 axis, float angle) {
    float c = cos(angle), s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void applyLivingDeform(inout vec3 p, inout vec3 n, inout vec3 t) {
    vec3 pRest = p;

    // 1. Living Chest & Ribcage Breathing
    vec3 breathCenter = vec3(0.22, -0.08, 0.0);
    float wBreath = smoothstep(-0.62, -0.18, pRest.y) * (1.0 - smoothstep(0.22, 0.45, pRest.y));
    p.xz += (p.xz - breathCenter.xz) * (0.018 * uBreath * wBreath);
    p.y += 0.006 * uBreath * wBreath;

    // 2. Ear Alert Perk & Independent Twitch
    float earSide = pRest.z >= 0.0 ? 1.0 : -1.0;
    float wEar = smoothstep(0.25, 0.33, abs(pRest.z))
               * smoothstep(0.62, 0.74, pRest.y)
               * (1.0 - smoothstep(0.34, 0.46, pRest.x));
    float earAngle = (earSide > 0.0 ? uEarPerk.x : uEarPerk.y) * wEar;
    if (abs(earAngle) > 1e-5) {
      vec3 earPivot = vec3(0.09, 0.78, earSide * 0.22);
      vec3 earAxis = normalize(vec3(-earSide * 0.59, earSide * 0.50, -0.63));
      p = earPivot + ngRotAxis(p - earPivot, earAxis, earAngle);
      n = ngRotAxis(n, earAxis, earAngle);
      t = ngRotAxis(t, earAxis, earAngle);
    }

    // 2.5. Articulated Lower-Jaw Drop + True 3D Recessed Mouth Pocket (zero effect when uJawOpen = 0)
    vec3 jawPivot = vec3(0.54, 0.56, 0.0);
    float wJaw = smoothstep(0.645, 0.585, pRest.y)
               * smoothstep(0.48, 0.66, pRest.x)
               * (1.0 - smoothstep(0.18, 0.28, abs(pRest.z)))
               * smoothstep(0.42, 0.52, pRest.y);
    float jawAng = -0.24 * uJawOpen * wJaw;
    if (abs(jawAng) > 1e-5) {
      float cj = cos(jawAng), sj = sin(jawAng);
      vec3 dp = p - jawPivot;
      p.x = jawPivot.x + cj * dp.x - sj * dp.y;
      p.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.032 * uJawOpen * wJaw;
      n = vec3(cj * n.x - sj * n.y, sj * n.x + cj * n.y, n.z);
      t = vec3(cj * t.x - sj * t.y, sj * t.x + cj * t.y, t.z);
    }
    if (uJawOpen > 0.005) {
      float yLip = 0.648 - 0.016 * sin(clamp(abs(pRest.z) / 0.15, 0.0, 1.0) * 3.14159265);
      float wPocketY = smoothstep(yLip + 0.011, yLip - 0.004, pRest.y)
                     * smoothstep(yLip - 0.064, yLip - 0.030, pRest.y);
      float wPocketZ = 1.0 - smoothstep(0.155, 0.215, abs(pRest.z));
      float wPocketX = smoothstep(0.69, 0.77, pRest.x);
      float wPocket = wPocketY * wPocketZ * wPocketX;
      p.x -= 0.145 * uJawOpen * wPocket;
      p.z -= sign(pRest.z) * 0.022 * uJawOpen * wPocket;
    }

    // 3. Smooth Head-Neck Turn, Nod & Curious Head Tilt ('YXZ')
    vec3 headPivot = vec3(0.24, 0.36, 0.0);
    float wHead = smoothstep(0.22, 0.38, pRest.y);
    vec3 hr = uHeadRot * wHead;
    p = headPivot + ngRotHead(p - headPivot, hr);
    n = ngRotHead(n, hr);
    t = ngRotHead(t, hr);

    // 4. Hop Squash & Stretch anchored at SOLE_Y_WORLD
    float soleY = ${SOLE_Y_WORLD.toFixed(7)};
    float hGround = max(0.0, p.y - soleY);
    p.y = soleY + hGround * (1.0 + uSquash);
    float xzScale = 1.0 - 0.42 * uSquash;
    p.xz *= xzScale;
    vec3 invScale = vec3(1.0 / xzScale, 1.0 / (1.0 + uSquash), 1.0 / xzScale);
    vec3 fwdScale = vec3(xzScale, 1.0 + uSquash, xzScale);
    n = normalize(n * invScale);
    t = normalize(t * fwdScale);
  }
`;

const worldPoint = (x: number, y: number, z = 0) => new THREE.Vector3((CX - x) / SCALE, (CY - y) / SCALE, z / SCALE);
const toVec3 = (arr: readonly number[]) => new THREE.Vector3(arr[0], arr[1], arr[2]);

type AnchorHitData = { pos: readonly number[]; normal: readonly number[] };
const hitFromData = (d: AnchorHitData) => ({ pos: toVec3(d.pos), normal: toVec3(d.normal) });

// -----------------------------------------------------------------------------
// Dedicated Single-Material 24K Thếp Vàng Quỳ Cổ Truyền Shader
// Unique customProgramCacheKey per role guarantees COLOR_0.r (vCavity) and
// COLOR_0.g (vNoseMask) always bind cleanly on matBody without program aliasing.
// -----------------------------------------------------------------------------
type CraftRole = 'body' | 'ornamentCool' | 'ornamentWarm' | 'eye' | 'pearl' | 'bell' | 'iris';

const GLSL_FUR_COMMON = /* glsl */ `
  float ngHash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float ngNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float a  = ngHash3(i + vec3(0.0, 0.0, 0.0));
    float b  = ngHash3(i + vec3(1.0, 0.0, 0.0));
    float c  = ngHash3(i + vec3(0.0, 1.0, 0.0));
    float d  = ngHash3(i + vec3(1.0, 1.0, 0.0));
    float e  = ngHash3(i + vec3(0.0, 0.0, 1.0));
    float f1 = ngHash3(i + vec3(1.0, 0.0, 1.0));
    float g  = ngHash3(i + vec3(0.0, 1.0, 1.0));
    float h  = ngHash3(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
      mix(mix(e, f1, u.x), mix(g, h, u.x), u.y),
      u.z
    );
  }
  vec3 combDir(vec3 p, vec3 N) {
    float s = p.z >= 0.0 ? 1.0 : -1.0;
    vec3 bodyFlow = normalize(vec3(-0.26, -0.965, 0.0));
    vec3 backFlow = normalize(vec3(-0.86, -0.50, 0.0));
    // Restrict angled backFlow to the torso behind the neck; rear head/occiput uses pure smooth downward flow
    float backMask = (1.0 - smoothstep(0.28, 0.45, p.x)) * (1.0 - smoothstep(0.26, 0.42, p.y)) * smoothstep(0.15, 0.62, N.y);
    vec3 coatFlow = normalize(mix(bodyFlow, backFlow, backMask));

    vec3 occiputFlow = vec3(0.0, -1.0, 0.0);
    float occiputMask = (1.0 - smoothstep(0.18, 0.36, p.x)) * smoothstep(0.36, 0.52, p.y) * (1.0 - smoothstep(0.42, 0.72, N.y));
    coatFlow = normalize(mix(coatFlow, occiputFlow, occiputMask));

    vec3 crownFlow = vec3(-1.0, 0.0, 0.0);
    float crownMask = (1.0 - smoothstep(0.22, 0.42, p.x)) * smoothstep(0.72, 0.90, p.y) * smoothstep(0.45, 0.75, N.y);
    coatFlow = normalize(mix(coatFlow, crownFlow, crownMask));

    vec3 noseBridge = vec3(0.84, 0.83, 0.0);
    vec3 r = p - noseBridge;
    vec3 faceFlow = normalize(vec3(-0.78, r.y * 0.70 - 0.06, r.z * 1.45));
    float faceMask = smoothstep(0.32, 0.50, p.x) * smoothstep(0.46, 0.64, p.y);

    vec3 earFlow = normalize(vec3(-0.42, 0.56, s * 0.71));
    float earMask = smoothstep(0.22, 0.31, abs(p.z)) * smoothstep(0.58, 0.74, p.y) * (1.0 - smoothstep(0.34, 0.46, p.x));

    vec3 flow = normalize(mix(coatFlow, faceFlow, faceMask));
    flow = normalize(mix(flow, earFlow, earMask));

    vec3 proj = flow - N * dot(flow, N);
    if (dot(proj, proj) < 1e-3) {
      vec3 alt = abs(N.y) < 0.9 ? vec3(0.0, -1.0, 0.0) : vec3(-1.0, 0.0, 0.0);
      proj = alt - N * dot(alt, N);
    }
    return normalize(proj);
  }
`;

const GLSL_NOISE3_GRAD = /* glsl */ `
  vec4 ngNoise3Grad(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    vec3 u = f * f * (3.0 - 2.0 * f);
    vec3 du = 6.0 * f * (1.0 - f);

    float a  = ngHash3(i + vec3(0.0, 0.0, 0.0));
    float b  = ngHash3(i + vec3(1.0, 0.0, 0.0));
    float c  = ngHash3(i + vec3(0.0, 1.0, 0.0));
    float d  = ngHash3(i + vec3(1.0, 1.0, 0.0));
    float e  = ngHash3(i + vec3(0.0, 0.0, 1.0));
    float f1 = ngHash3(i + vec3(1.0, 0.0, 1.0));
    float g  = ngHash3(i + vec3(0.0, 1.0, 1.0));
    float h  = ngHash3(i + vec3(1.0, 1.0, 1.0));

    float k0 = a;
    float k1 = b - a;
    float k2 = c - a;
    float k3 = e - a;
    float k4 = a - b - c + d;
    float k5 = a - c - e + g;
    float k6 = a - b - e + f1;
    float k7 = -a + b + c - d + e - f1 - g + h;

    float val = k0 + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z;
    vec3 grad = du * vec3(
      k1 + k4*u.y + k6*u.z + k7*u.y*u.z,
      k2 + k5*u.z + k4*u.x + k7*u.z*u.x,
      k3 + k6*u.x + k5*u.y + k7*u.x*u.y
    );
    return vec4(val, grad);
  }
  vec4 ridgedFiber(vec4 ng) {
    float s = (ng.x - 0.5) * 2.2;
    float a = sqrt(s * s + 0.018);
    float ridge = pow(clamp(1.08 - a, 0.0, 1.0), 1.35);
    float base = clamp(1.08 - a, 0.0001, 1.0);
    float dRidge_ds = (a < 1.08) ? (-1.35 * pow(base, 0.35) * (s / a)) : 0.0;
    return vec4(ridge, ng.yzw * (2.2 * dRidge_ds));
  }
  vec2 evalFlowStrands(vec3 p, vec3 objN, vec3 flowAxis, vec3 objB, bool isRadialFace, vec3 noseBridge) {
    vec3 q1, q2;
    float poleFade = 1.0;
    if (isRadialFace) {
      vec3 r = p - noseBridge;
      float rLen = sqrt(dot(r, r) + 0.05);
      vec3 rDir = r / rLen;
      q1 = rDir * (0.32 * 128.0) + r * 7.5 + vec3(17.3, 31.7, 53.1);
      q2 = rDir * (0.32 * 260.0) + r * 16.0 + vec3(41.9, 13.3, 71.7);
      poleFade = 1.0 - smoothstep(0.75, 0.96, abs(dot(rDir, objN)));
    } else {
      float pAlong = dot(p, flowAxis);
      vec3 pPerp = p - flowAxis * pAlong;
      q1 = flowAxis * (pAlong * 7.5) + pPerp * 128.0 + vec3(17.3, 31.7, 53.1);
      q2 = flowAxis * (pAlong * 16.0) + pPerp * 260.0 + vec3(41.9, 13.3, 71.7);
      poleFade = 1.0 - smoothstep(0.72, 0.95, abs(dot(flowAxis, objN)));
    }
    vec4 r1 = ridgedFiber(ngNoise3Grad(q1));
    vec4 r2 = ridgedFiber(ngNoise3Grad(q2));
    float strandVal = mix(0.62, r1.x * 0.72 + r2.x * 0.28, poleFade);
    float g1 = dot(r1.yzw, objB);
    float g2 = dot(r2.yzw, objB);
    float strandGrad = clamp((g1 * 0.74 + g2 * 0.26) * 0.55, -1.0, 1.0) * poleFade;
    return vec2(strandVal, strandGrad);
  }
  vec2 silkFurField(vec3 p, vec3 objN, vec3 objB) {
    float s = p.z >= 0.0 ? 1.0 : -1.0;
    vec3 bodyFlow = normalize(vec3(-0.26, -0.965, 0.0));
    vec3 backFlow = normalize(vec3(-0.86, -0.50, 0.0));
    vec3 occiputFlow = vec3(0.0, -1.0, 0.0);
    vec3 crownFlow = vec3(-1.0, 0.0, 0.0);
    vec3 earFlow = normalize(vec3(-0.42, 0.56, s * 0.71));
    vec3 noseBridge = vec3(0.84, 0.83, 0.0);

    float wEar = smoothstep(0.22, 0.31, abs(p.z)) * smoothstep(0.58, 0.74, p.y) * (1.0 - smoothstep(0.34, 0.46, p.x));
    float wFace = (1.0 - wEar) * smoothstep(0.32, 0.50, p.x) * smoothstep(0.46, 0.64, p.y);
    float wCoat = max(0.0, 1.0 - wEar - wFace);
    float wCrown = wCoat * (1.0 - smoothstep(0.22, 0.42, p.x)) * smoothstep(0.72, 0.90, p.y) * smoothstep(0.45, 0.75, objN.y);
    float wOcciput = (wCoat - wCrown) * (1.0 - smoothstep(0.18, 0.36, p.x)) * smoothstep(0.36, 0.52, p.y) * (1.0 - smoothstep(0.42, 0.72, objN.y));
    float wTorso = max(0.0, wCoat - wCrown - wOcciput);
    float wBack = wTorso * (1.0 - smoothstep(0.26, 0.42, p.y)) * smoothstep(0.15, 0.62, objN.y);
    float wBody = max(0.0, wTorso - wBack);

    vec2 acc = vec2(0.0);
    if (wBody    > 0.01) acc += wBody    * evalFlowStrands(p, objN, bodyFlow, objB, false, noseBridge);
    if (wBack    > 0.01) acc += wBack    * evalFlowStrands(p + vec3(3.7, 1.9, 5.3), objN, backFlow, objB, false, noseBridge);
    if (wOcciput > 0.01) acc += wOcciput * evalFlowStrands(p + vec3(2.3, 4.1, 1.7), objN, occiputFlow, objB, false, noseBridge);
    if (wCrown   > 0.01) acc += wCrown   * evalFlowStrands(p + vec3(5.1, 3.3, 2.9), objN, crownFlow, objB, false, noseBridge);
    if (wFace    > 0.01) acc += wFace    * evalFlowStrands(p, objN, vec3(0.0), objB, true, noseBridge);
    if (wEar     > 0.01) acc += wEar     * evalFlowStrands(p + vec3(7.1, 2.3, 4.9), objN, earFlow, objB, false, noseBridge);
    return acc;
  }
`;

const ROLE_ID: Record<CraftRole, number> = {
  body: 0,
  ornamentCool: 1,
  ornamentWarm: 2,
  eye: 3,
  pearl: 4,
  bell: 5,
  iris: 6,
};

const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const edition = typeof document !== 'undefined' && document.querySelector('[data-nghe-gallery]') ? 'r5' : query.get('head') ?? '';
const r5 = edition === 'r5';
const r4 = r5 || edition === 'r4';
const r3 = r4 || edition === 'r3';
const clay = query.get('finish') === 'clay';
const bellShadow = new THREE.Vector3();

// Use the animated surface normals for a matte, single-material sculpt study.
function sculptLight(visibility = '1.0') {
  if (!clay) return 'col';
  return `vec3(0.64, 0.247, 0.112) * (${visibility})
    * (0.21 + 0.68 * max(0.0, dot(N, normalize(vec3(0.61, 0.84, 0.46))))
            + 0.16 * max(0.0, dot(N, normalize(vec3(-0.72, 0.3, -0.46)))))`;
}
const tranMon = r3 || edition === 'r2';
const artisan = edition === 'artisan' || tranMon;
const headStudy = artisan || edition === 'jade';

function craftMaterial(role: CraftRole, seed: number, rigged = true, finish: 'base' | 'silk' | 'horn' = 'base') {
  const isBody = role === 'body';
  const isRiggedBody = isBody && rigged;
  const baked = r5 && isRiggedBody;
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  const uFurOn = { value: 1 };
  if (isBody) material.userData.uFurOn = uFurOn;
  material.customProgramCacheKey = () =>
    isRiggedBody
      ? 'thep-vang-body-seated-bark-r1'
      : isBody
        ? 'thep-vang-body-socket-artisan50-v7'
        : `thep-vang-${role}-${finish}-jade-artisan50-v7`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRole = { value: ROLE_ID[role] };
    shader.uniforms.uSeed = { value: seed };
    if (baked) shader.uniforms.uBellShadow = { value: bellShadow };
    shader.uniforms.uSnoutY = { value: anchors.snoutTip.anchorY };
    if (isBody) shader.uniforms.uFurOn = uFurOn;
    if (isRiggedBody) {
      shader.uniforms.uHeadRot = livingUniforms.uHeadRot;
      shader.uniforms.uEarPerk = livingUniforms.uEarPerk;
      shader.uniforms.uBreath = livingUniforms.uBreath;
      shader.uniforms.uSquash = livingUniforms.uSquash;
      shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `${isBody ? `attribute vec3 color;\nvarying float vCavity;\nvarying float vNoseMask;\nvarying float vSocketMask;\nvarying vec3 vCraftWorldComb;\n${GLSL_FUR_COMMON}\n` : ''}${isRiggedBody ? GLSL_LIVING_DEFORM : ''}varying vec3 vCraftWorld;
         ${baked ? 'attribute vec2 _shade; varying vec2 vShade;' : ''}
         varying vec3 vCraftObject;
         varying vec3 vCraftNormal;
         varying vec3 vCraftObjNormal;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        isRiggedBody
          ? `vec3 restPos = transformed;
             vec3 restNorm = normalize(normal);
             vec3 defPos = restPos;
             vec3 defNorm = restNorm;
             vec3 defComb = combDir(restPos, restNorm);
             applyLivingDeform(defPos, defNorm, defComb);
             vec4 mvPosition = vec4(defPos, 1.0);
             #ifdef USE_INSTANCING
               mvPosition = instanceMatrix * mvPosition;
             #endif
             mvPosition = modelViewMatrix * mvPosition;
             gl_Position = projectionMatrix * mvPosition;
             vCavity = color.r;
             ${baked ? 'vShade = _shade;' : ''}
             vNoseMask = color.g;
             vSocketMask = color.b;
             vCraftWorldComb = normalize(mat3(modelMatrix) * defComb);
             vCraftWorld = (modelMatrix * vec4(defPos, 1.0)).xyz;
             vCraftObject = restPos;
             vCraftNormal = normalize(mat3(modelMatrix) * defNorm);
             vCraftObjNormal = restNorm;`
          : `#include <project_vertex>
             ${isBody ? 'vCavity = color.r;\nvNoseMask = color.g;\nvSocketMask = color.b;\nvCraftWorldComb = normalize(mat3(modelMatrix) * combDir(transformed, normalize(normal)));' : ''}
             vCraftWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
             vCraftObject = transformed;
             vCraftNormal = normalize(mat3(modelMatrix) * normal);
             vCraftObjNormal = normalize(normal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform float uRole;
         ${baked ? 'varying vec2 vShade; uniform vec3 uBellShadow;' : ''}
         uniform float uSeed;
         uniform float uSnoutY;
         ${isBody ? 'uniform float uFurOn;\nvarying float vCavity;\nvarying float vNoseMask;\nvarying float vSocketMask;\nvarying vec3 vCraftWorldComb;' : ''}
         varying vec3 vCraftWorld;
         varying vec3 vCraftObject;
         varying vec3 vCraftNormal;
         varying vec3 vCraftObjNormal;

         ${isBody ? GLSL_FUR_COMMON + GLSL_NOISE3_GRAD : GLSL_FUR_COMMON}

         float ngHash(vec2 p) {
           p = fract(p * vec2(123.34, 456.21));
           p += dot(p, p + 45.32);
           return fract(p.x * p.y);
         }
         float ngNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           vec2 u = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(ngHash(i), ngHash(i + vec2(1.0, 0.0)), u.x),
             mix(ngHash(i + vec2(0.0, 1.0)), ngHash(i + vec2(1.0, 1.0)), u.x),
             u.y
           );
         }
         float ngTriNoise(vec3 p, vec3 w, float invNorm, float freq, float offset) {
           float nXY = ngNoise(p.xy * freq + offset);
           float nZY = ngNoise(p.zy * freq + offset + 31.7);
           float nXZ = ngNoise(p.xz * freq + offset + 63.1);
           float m = w.z * nXY + w.x * nZY + w.y * nXZ;
           return clamp(0.5 + (m - 0.5) * invNorm, 0.0, 1.0);
         }

         // Synthetic studio spherical reflection map for satin-metallic 24K gold leaf
         vec3 studioEnv(vec3 R) {
           float sky = smoothstep(-0.25, 0.85, R.y);
           vec3 ground = vec3(0.36, 0.24, 0.08);
           vec3 zenith = vec3(1.0, 0.96, 0.82);
           vec3 env = mix(ground, zenith, sky);
           // Broad overhead warm softbox
           float topBox = smoothstep(0.45, 0.92, dot(R, normalize(vec3(0.38, 0.84, 0.38))));
           // Rim accent light box
           float rimBox = smoothstep(0.62, 0.96, dot(R, normalize(vec3(-0.62, 0.45, -0.64))));
           // Warm side bounce card
           float sideBounce = smoothstep(0.30, 0.88, dot(R, normalize(vec3(0.75, 0.12, -0.64))));
           env += vec3(1.0, 0.95, 0.72) * topBox * 0.55;
           env += vec3(1.0, 0.88, 0.56) * rimBox * 0.34;
           env += vec3(0.88, 0.68, 0.26) * sideBounce * 0.22;
           return env;
         }

         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vCraftNormal);
         vec3 V = normalize(cameraPosition - vCraftWorld);
         vec3 p3 = vCraftObject * 96.0 + vec3(uSeed * 13.1, uSeed * 7.7, uSeed * 19.3);
         vec3 triW = pow(abs(normalize(vCraftObjNormal)), vec3(4.0));
         triW /= max(triW.x + triW.y + triW.z, 1e-4);
         float triNorm = inversesqrt(max(dot(triW, triW), 1e-4));

         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         vec3 L_fill = normalize(vec3(-0.48, 0.36, 0.80));
         vec3 L_rim = normalize(vec3(-0.62, 0.45, -0.64));
         vec3 H_key = normalize(L_key + V);
         float ndv = clamp(dot(N, V), 0.0, 1.0);
         float diff = max(0.0, (dot(N, L_key) + 0.18) / 1.18);
         float fillDiff = max(0.0, (dot(N, L_fill) + 0.22) / 1.22);
         float hemi = mix(0.30, 0.62, N.y * 0.5 + 0.5);
         float fresnel = pow(max(1.0 - ndv, 0.0), 2.7);
         float rimLit = max(0.0, dot(N, L_rim) * 0.55 + 0.45) * fresnel;
         float curv = clamp(length(fwidth(N)) * 2.2, 0.0, 1.0);
         float underAO = mix(0.78, 1.0, smoothstep(-0.78, 0.35, N.y));
         float litMix = clamp(diff * 0.60 + fillDiff * 0.20 + hemi * 0.34, 0.0, 1.0) * underAO;

         vec3 col = vec3(0.5);

         if (uRole > 5.5) {
           // =================================================================
           // DIGNIFIED, SERENE VIETNAMESE GUARDIAN IRIS (matIris)
           // =================================================================
           vec2 irisXY = vCraftObject.xy - vec2(0.0, 0.03);
           float r = length(irisXY);
           float ang = atan(irisXY.y, irisXY.x + 1e-5);
           float irisFiber = 0.5 + 0.5 * sin(ang * 28.0 + sin(ang * 7.0 + r * 9.0) * 1.4);
           float frontHem = smoothstep(-0.05, 0.25, vCraftObject.z);
           float pupilMask = (1.0 - smoothstep(${headStudy ? '0.43, 0.52' : '0.30, 0.39'}, r)) * frontHem;
           float limbalMask = smoothstep(0.66, 0.79, r);
           float irisRing = (1.0 - pupilMask) * (1.0 - limbalMask) * frontHem;

           float lowerGlow = (1.0 - smoothstep(-0.54, 0.18, irisXY.y)) * smoothstep(0.30, 0.53, r) * (1.0 - smoothstep(0.62, 0.78, r));
           float upperHood = mix(1.0, 0.62, smoothstep(0.06, 0.54, irisXY.y));

           vec3 irisDark = vec3(0.145, 0.068, 0.024);
           vec3 irisWarm = vec3(0.49, 0.25, 0.078);
           vec3 irisCol = mix(irisDark, irisWarm, lowerGlow * (0.72 + 0.28 * irisFiber) + irisFiber * 0.16);
           irisCol *= upperHood;

           vec3 pupilCol = vec3(0.014, 0.011, 0.009);
           vec3 limbalCol = vec3(0.026, 0.018, 0.014);
           col = mix(limbalCol, irisCol, irisRing);
           col = mix(col, pupilCol, pupilMask);
           ${headStudy ? `
           col *= vec3(0.68, 0.54, 0.47);
           col += vec3(0.12, 0.043, 0.009) * lowerGlow * irisRing;
           ` : ''}
           col *= mix(0.86, 1.08, litMix);

           vec3 R = reflect(-V, N);
           float skyDome = smoothstep(0.28, 0.88, R.y) * (0.24 + 0.42 * fresnel);
           float wetSpec = pow(max(dot(N, H_key), 0.0), 104.0) * 0.90;
           float broadWet = pow(max(dot(N, H_key), 0.0), 26.0) * 0.12;
           ${headStudy ? 'wetSpec *= 0.24; broadWet *= 0.36; skyDome *= 0.48;' : ''}
           col += vec3(1.0, 0.985, 0.95) * wetSpec
                + vec3(0.95, 0.92, 0.86) * broadWet
                + vec3(0.32, 0.35, 0.40) * skyDome
                + vec3(0.30, 0.20, 0.12) * fresnel * 0.22;
           ${tranMon ? `
           float fibers = sin(ang * 61.0 + 3.5 * irisFiber + r * 8.0);
           col += vec3(0.062, 0.027, 0.006) * irisRing * (0.62 + 0.38 * fibers);
           col *= mix(1.0, 0.48, smoothstep(0.06, 0.58, irisXY.y));
           // A corneal window reflection moves with the view, not the pupil.
           vec3 windowDir = normalize(vec3(0.68, 0.66, 0.32));
           col += vec3(0.91, 0.84, 0.69) * pow(max(0.0, dot(R, windowDir)), 80.0);
           ${r3 ? `
           col *= mix(1.0, 0.53, smoothstep(0.15, 0.6, irisXY.y));
           col += vec3(0.17, 0.072, 0.018) * irisRing * lowerGlow;
           ` : ''}
           ` : ''}
         } else if (uRole < 0.5 || uRole > 4.5) {
           ${isBody ? `
           if (uFurOn >= 0.5) {
             // ===============================================================
             // 24K THẾP VÀNG TƠ LÔNG (24K Gilded Gold Silk-Fur)
             // Exact 24K Thếp vàng quỳ palette & metallic studioEnv reflection
             // with 2-octave combed anisotropic ridged golden hair strands.
             // ===============================================================
             vec3 objN = normalize(vCraftObjNormal);
             vec3 objT = combDir(vCraftObject, objN);
             vec3 objB = normalize(cross(objN, objT));

             vec3 rawT = vCraftWorldComb - N * dot(vCraftWorldComb, N);
             float tLen2 = dot(rawT, rawT);
             vec3 T = tLen2 > 1e-6
               ? rawT * inversesqrt(tLen2)
               : normalize(abs(N.y) < 0.9 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)));
             vec3 B = normalize(cross(N, T));

             // Anatomical mask: 0.25x on nose dome & inner eye rims, 1.0x across cheeks,
             // forehead, ears, chest, shoulders, flanks, thighs, and legs
             float dNoseDome = length(vec3((vCraftObject.x - 0.84) * 0.85, (vCraftObject.y - 0.79) * 1.05, vCraftObject.z * 0.90));
             float noseDomeSoft = 1.0 - smoothstep(0.065, 0.135, dNoseDome);
             float dEye = length(vec3(vCraftObject.x - 0.547, (vCraftObject.y - 0.811) * 1.15, abs(vCraftObject.z) - 0.153));
             float eyeRimSoft = max(1.0 - smoothstep(0.058, 0.105, dEye), vSocketMask);
             float furMask = mix(1.0, 0.25, clamp(max(noseDomeSoft, eyeRimSoft), 0.0, 1.0));

             vec2 strandField = silkFurField(vCraftObject, objN, objB);
             float strandVal = strandField.x;
             float strandGrad = strandField.y;

             // Delicate beaten gold-leaf undulation + ultra-refined silk-chased golden sheen
             float hX = ngTriNoise(p3, triW, triNorm, 0.62, 3.1) - 0.5;
             float hY = ngTriNoise(p3, triW, triNorm, 0.62, 19.7) - 0.5;
             float hZ = ngTriNoise(p3, triW, triNorm, 0.62, 41.3) - 0.5;
             vec3 leafN = normalize(N + vec3(hX, hY, hZ) * 0.060);
             vec3 N_fur = normalize(leafN + B * (strandGrad * 0.16 * furMask));

             float leafPatch = ngTriNoise(p3, triW, triNorm, 0.26, uSeed * 2.7);
             float foilTone = 0.95 + 0.10 * leafPatch;

             float lDiff = max(0.0, (dot(N_fur, L_key) + 0.18) / 1.18);
             float lFill = max(0.0, (dot(N_fur, L_fill) + 0.22) / 1.22);
             float lLit = clamp(lDiff * 0.58 + lFill * 0.20 + hemi * 0.32, 0.0, 1.0) * underAO;

             vec3 goldShadow = vec3(0.44, 0.27, 0.06);
             vec3 goldMid = vec3(0.86, 0.64, 0.18);
             vec3 goldHi = vec3(1.0, 0.92, 0.58);

             vec3 baseGold = mix(goldShadow, goldMid, smoothstep(0.06, 0.86, lLit)) * foilTone;

             // Ultra-subtle per-strand silk-chasing contrast (~60% softer than raw fur)
             float effectiveStrand = mix(0.62, strandVal, furMask);
             vec3 bronzeGroove = baseGold * vec3(0.90, 0.85, 0.78);
             vec3 ridgeGold = baseGold * 1.04;
             vec3 furGold = mix(bronzeGroove, ridgeGold, smoothstep(0.08, 0.88, effectiveStrand));

             // 24K studioEnv metallic reflection driven by N_fur
             vec3 R = reflect(-V, N_fur);
             vec3 envRefl = studioEnv(R) * mix(goldMid, goldHi, 0.52);

             float lFres = pow(max(1.0 - clamp(dot(N_fur, V), 0.0, 1.0), 0.0), 2.5);
             float specSharp = pow(max(dot(N_fur, H_key), 0.0), 34.0) * 0.40;
             float specBroad = pow(max(dot(N_fur, H_key), 0.0), 9.0) * 0.18;
             ${r5 ? `
             // Satin leaf: keep the bright ridge, let the broad reflection show the coat.
             specSharp *= 0.72 + 0.24 * leafPatch;
             specBroad *= 0.56;
             furGold *= mix(vec3(0.78,0.61,0.44), vec3(1.03,0.99,0.90), lLit);
             ` : ''}

             col = mix(furGold, envRefl, 0.26 + 0.34 * lFres);
             col += goldHi * specSharp
                  + vec3(0.92, 0.68, 0.20) * specBroad;

             // Delicate dual-lobe Kajiya-Kay golden silk sheen + warm golden rim sheen
             vec3 T1 = normalize(T + N_fur * 0.14);
             vec3 T2 = normalize(T - N_fur * 0.10);
             float tdoth1 = dot(T1, H_key);
             float tdoth2 = dot(T2, H_key);
             float sinTH1 = sqrt(max(0.0, 1.0 - tdoth1 * tdoth1));
             float sinTH2 = sqrt(max(0.0, 1.0 - tdoth2 * tdoth2));
             float frontMask = smoothstep(-0.22, 0.38, dot(N, L_key));
             float strandSheen = 0.76 + 0.24 * effectiveStrand;
             float kk1 = pow(sinTH1, 26.0) * 0.14 * strandSheen * frontMask * furMask;
             float kk2 = pow(sinTH2, 10.0) * 0.07 * strandSheen * frontMask * furMask;
             col += vec3(1.0, 0.88, 0.42) * kk1
                  + vec3(0.90, 0.66, 0.16) * kk2
                  + vec3(1.0, 0.86, 0.38) * rimLit * (0.22 + 0.06 * furMask);

             float cav = clamp(vCavity, 0.0, 1.0);
             vec3 bolePatina = vec3(0.48, 0.16, 0.06) * mix(0.74, 1.02, litMix);
             col = mix(col, min(col * 0.84, bolePatina), smoothstep(0.08, 0.92, cav) * 0.44);

             if (vNoseMask > 0.005) {
               float pitBlend = smoothstep(0.08, 0.78, vNoseMask);
               vec3 lacquerPit = vec3(0.06, 0.038, 0.022) * mix(0.75, 1.0, litMix) * underAO;
               lacquerPit += vec3(0.24, 0.14, 0.06) * fresnel * 0.22;
               col = mix(col, lacquerPit, pitBlend);
             }
           } else {
           ` : ''}
           // =================================================================
           // 24K THẾP VÀNG QUỲ CỔ TRUYỀN (matBody & matBell)
           // Satin-metallic 24K gold reflection + delicate beaten vàng quỳ leaf
           // patina + warm sơn ta red-ochre crevice patina (ZERO confetti noise!)
           // =================================================================
           bool isBell = uRole > 4.5;
           if (isBell) {
             // =================================================================
             // BURNISHED ANTIQUE IMPERIAL BRONZE-GOLD (matBell)
             // Hammered antique-bronze micro-patina + dark crevice depth +
             // crisp 64-exp golden-bronze specular + studio reflection
             // =================================================================
             float hX = ngTriNoise(p3, triW, triNorm, 0.72, 3.1) - 0.5;
             float hY = ngTriNoise(p3, triW, triNorm, 0.72, 19.7) - 0.5;
             float hZ = ngTriNoise(p3, triW, triNorm, 0.72, 41.3) - 0.5;
             float hammer = ngTriNoise(p3, triW, triNorm, 1.45, 11.2) - 0.5;
             vec3 bellN = normalize(N + vec3(hX, hY, hZ) * 0.058 + N * hammer * 0.025);

             vec3 dPdxB = dFdx(vCraftWorld);
             vec3 dPdyB = dFdy(vCraftWorld);
             vec3 dNdxB = dFdx(N);
             vec3 dNdyB = dFdy(N);
             float bellCurv = clamp(
               (dot(dNdxB, dPdxB / max(length(dPdxB), 1e-4)) + dot(dNdyB, dPdyB / max(length(dPdyB), 1e-4))) * 0.5,
               -0.5, 0.5
             );
             float bellValley = smoothstep(0.02, 0.22, -bellCurv);
             float bellRidge = smoothstep(0.04, 0.24, bellCurv);

             float bronzePatina = ngTriNoise(p3, triW, triNorm, 0.34, uSeed * 4.3);
             float patinaTone = 0.90 + 0.16 * bronzePatina;

             float bDiff = max(0.0, (dot(bellN, L_key) + 0.18) / 1.18);
             float bFill = max(0.0, (dot(bellN, L_fill) + 0.22) / 1.22);
             float bLit = clamp(bDiff * 0.58 + bFill * 0.20 + hemi * 0.30, 0.0, 1.0) * underAO;

             vec3 bronzeShadow = vec3(0.28, 0.16, 0.04);
             vec3 bronzeMid    = vec3(0.82, 0.58, 0.16);
             vec3 bronzeHi     = vec3(1.0, 0.91, 0.55);
             vec3 bronzeCrev   = vec3(0.16, 0.09, 0.025);

             vec3 baseBronze = mix(bronzeShadow, bronzeMid, smoothstep(0.06, 0.86, bLit)) * patinaTone;
             baseBronze = mix(baseBronze, bronzeCrev, clamp(bellValley * 0.72 + (1.0 - underAO) * 0.45, 0.0, 0.82));
             baseBronze = mix(baseBronze, bronzeHi * 0.92, bellRidge * 0.18);

             vec3 R_bell = reflect(-V, bellN);
             vec3 envBronze = studioEnv(R_bell) * mix(bronzeMid, bronzeHi, 0.56);
             float bFres = pow(max(1.0 - clamp(dot(bellN, V), 0.0, 1.0), 0.0), 2.4);
             float specBellSharp = pow(max(dot(bellN, H_key), 0.0), 64.0) * 0.58;
             float specBellBroad = pow(max(dot(bellN, H_key), 0.0), 12.0) * 0.22;

             col = mix(baseBronze, envBronze, 0.30 + 0.36 * bFres);
             col += bronzeHi * specBellSharp
                  + vec3(0.90, 0.65, 0.19) * specBellBroad
                  + bronzeHi * rimLit * 0.28;
           } else {
           // Delicate beaten gold-leaf micro-undulation
           float hX = ngTriNoise(p3, triW, triNorm, 0.62, 3.1) - 0.5;
           float hY = ngTriNoise(p3, triW, triNorm, 0.62, 19.7) - 0.5;
           float hZ = ngTriNoise(p3, triW, triNorm, 0.62, 41.3) - 0.5;
           vec3 leafN = normalize(N + vec3(hX, hY, hZ) * 0.095);

           // Soft hand-laid vàng quỳ leaf sheet overlap patina (±5% warmth)
           float leafPatch = ngTriNoise(p3, triW, triNorm, 0.26, uSeed * 2.7);
           float foilTone = 0.95 + 0.10 * leafPatch;

           float lDiff = max(0.0, (dot(leafN, L_key) + 0.18) / 1.18);
           float lFill = max(0.0, (dot(leafN, L_fill) + 0.22) / 1.22);
           float lLit = clamp(lDiff * 0.58 + lFill * 0.20 + hemi * 0.32, 0.0, 1.0) * underAO;

           vec3 goldShadow = vec3(0.44, 0.27, 0.06);
           vec3 goldMid = vec3(0.86, 0.64, 0.18);
           vec3 goldHi = vec3(1.0, 0.92, 0.58);

           vec3 baseGold = mix(goldShadow, goldMid, smoothstep(0.06, 0.86, lLit)) * foilTone;
           vec3 R = reflect(-V, leafN);
           vec3 envRefl = studioEnv(R) * mix(goldMid, goldHi, 0.52);

           float lFres = pow(max(1.0 - clamp(dot(leafN, V), 0.0, 1.0), 0.0), 2.5);
           float specSharp = pow(max(dot(leafN, H_key), 0.0), 34.0) * 0.44;
           float specBroad = pow(max(dot(leafN, H_key), 0.0), 9.0) * 0.20;
           float fineSheen = ngTriNoise(p3, triW, triNorm, 1.95, 7.4);
           float sheenMod = 0.96 + 0.08 * fineSheen;

           col = mix(baseGold, envRefl, 0.26 + 0.34 * lFres) * sheenMod;
           col += goldHi * specSharp
                + vec3(0.92, 0.68, 0.20) * specBroad
                + goldHi * rimLit * 0.24;
           }

           ${isBody ? `
           // Warm Vietnamese sơn ta red-ochre bole patina nestled softly in carved crevices
           float cav = clamp(vCavity, 0.0, 1.0);
           vec3 bolePatina = vec3(0.48, 0.16, 0.06) * mix(0.74, 1.02, litMix);
           col = mix(col, min(col * 0.84, bolePatina), smoothstep(0.08, 0.92, cav) * 0.44);

           // Deep antique sơn then / burnished bronze-lacquer shadow ONLY inside
           // the recessed nostril pits, septum cleft, and bridge crease (vNoseMask),
           // keeping the broad sculpted Nghê nose dome & flared wings gleaming 24K gold.
           if (vNoseMask > 0.005) {
             float pitBlend = smoothstep(0.08, 0.78, vNoseMask);
             vec3 lacquerPit = vec3(0.06, 0.038, 0.022) * mix(0.75, 1.0, litMix) * underAO;
             lacquerPit += vec3(0.24, 0.14, 0.06) * fresnel * 0.22;
             col = mix(col, lacquerPit, pitBlend);
           }
           }
           ${headStudy && isRiggedBody ? `
           // Follow the three lobes of the existing nose, retaining the recessed nostrils.
           vec3 q = (vCraftObject - vec3(0.859, 0.799, 0.0)) * 96.0;
           q.z = abs(q.z);
           float bridge = length(q / vec3(6.3, 5.55, 7.4));
           float wing = length((q - vec3(-2.6, -0.9, 6.2)) / vec3(4.6, 3.9, 4.7));
           float pad = 1.0 - smoothstep(0.94, 1.07, min(bridge, wing));
           float grain = ngNoise3(q * 2.6);
           float sheen = pow(max(dot(N, normalize(V + vec3(0.8, 0.42, 0.24))), 0.0), 24.0);
           vec3 umber = vec3(0.018, 0.008, 0.005) + vec3(0.105, 0.053, 0.029) * litMix * litMix;
           umber += vec3(0.42, 0.32, 0.22) * sheen * (0.36 + grain);
           umber *= 0.84 + 0.32 * grain;
           umber *= 1.0 - 0.94 * smoothstep(0.04, 0.74, vNoseMask);
           ${artisan ? `
           umber = mix(umber, vec3(0.20, 0.082, 0.025), 0.16 * (1.0 - vNoseMask));
           pad *= 1.0 - smoothstep(8.2, 10.8, q.z);
           vec3 face = vec3(vCraftObject.xy, abs(vCraftObject.z));
           vec3 orbit = (face - vec3(0.548, 0.814, 0.155)) / vec3(0.090, 0.076, 0.084);
           col *= 1.0 - 0.56 * exp(-dot(orbit, orbit));
           col *= 1.0 - 0.46 * vCavity * (1.0 - smoothstep(-0.98, -0.85, face.y));
           ` : ''}
           col = mix(col, umber, pad);
           ${tranMon ? `
           vec3 browShade = (face - vec3(0.552, 0.909, 0.139)) / vec3(0.090, 0.038, 0.11);
           vec3 chinShade = (face - vec3(0.49, 0.439, 0.08)) / vec3(0.15, 0.068, 0.19);
           float occlusion = 0.35 * exp(-dot(browShade,browShade)) + 0.31 * exp(-dot(chinShade,chinShade));
           col *= mix(vec3(0.91, 0.79, 0.63), vec3(1.02, 0.98, 0.94), litMix);
           col *= 1.0 - occlusion - 0.22 * vCavity;
           col += vec3(0.09, 0.052, 0.013) * rimLit * (1.0 - pad);
           ${r3 ? `
           vec3 cheekFold = (face - vec3(0.473, 0.715, 0.28)) / vec3(0.084, 0.035, 0.067);
           float overlap = exp(-dot(cheekFold,cheekFold));
           col *= 1.0 - 0.12 * overlap;
           float toes = smoothstep(0.48,0.54,face.x) * (1.0 - smoothstep(-0.93,-0.85,face.y));
           col *= 1.0 - 0.36 * toes * vCavity;
           ` : ''}
           ` : ''}
           ` : ''}
           ` : ''}
         } else if (uRole < 1.5) {
           // =================================================================
           // TRUE MUSEUM IMPERIAL CARVED JADE / MEN LƯU LY XANH NGỌC (matOrnamentCool)
           // Procedural 3D jadeite cloudiness + veining + backlit SSS inner glow
           // + pooled dark-emerald glaze in carved channels + glassy clearcoat
           // =================================================================
           vec3 jPos = vCraftObject * 12.5 + vec3(uSeed * 2.1, uSeed * 1.3, uSeed * 3.7);
           float cLo = ngNoise3(jPos);
           float cMi = ngNoise3(jPos * 2.35 + vec3(5.2, 1.3, 8.7));
           float jadeCloud = clamp(cLo * 0.64 + cMi * 0.36, 0.0, 1.0);
           float vSample = ngNoise3(jPos * 1.85 + vec3(cLo * 1.45, cMi * 1.15, 3.7));
           float jadeVein = 1.0 - smoothstep(0.0, 0.17, abs(vSample - 0.5) * 2.0);

           // Signed screen-space mean curvature: convex ridges (>0) vs concave channels (<0)
           vec3 dPdx = dFdx(vCraftWorld);
           vec3 dPdy = dFdy(vCraftWorld);
           vec3 dNdx = dFdx(N);
           vec3 dNdy = dFdy(N);
           float signedCurv = clamp(
             (dot(dNdx, dPdx / max(length(dPdx), 1e-4)) + dot(dNdy, dPdy / max(length(dPdy), 1e-4))) * 0.5,
             -0.5, 0.5
           );
           float ridgeCurv = smoothstep(0.04, 0.22, signedCurv);
           float valleyCurv = smoothstep(0.03, 0.20, -signedCurv);

           float jadeLit = clamp(diff * 0.56 + fillDiff * 0.22 + hemi * 0.32, 0.0, 1.0) * underAO;
           vec3 jadeDeep = vec3(0.012, 0.095, 0.056);
           vec3 jadeMid  = vec3(0.045, 0.305, 0.185);
           vec3 jadeMilk = vec3(0.18, 0.54, 0.36);
           vec3 jadePool = vec3(0.008, 0.055, 0.036);

           vec3 jade = mix(jadeDeep, jadeMid, smoothstep(0.06, 0.78, jadeLit) * (0.70 + 0.40 * jadeCloud));
           jade = mix(jade, mix(jadeMid, jadeMilk, 0.52), jadeVein * 0.30 * (0.40 + 0.60 * jadeLit));
           jade = mix(jade, jadeMilk, ridgeCurv * (0.38 + 0.24 * jadeCloud));

           // Pooled dark emerald-teal glaze in concave carved channels & under-rims
           float poolMask = clamp(valleyCurv * 0.85 + (1.0 - underAO) * 0.88, 0.0, 1.0);
           jade = mix(jade, jadePool, poolMask * 0.68);

           // Real Subsurface Scattering / Jade Translucency (back-lit & grazing edge glow)
           float sssWrap = clamp((dot(N, L_key) + 0.55) / 1.55, 0.0, 1.0);
           float edgeThin = pow(1.0 - max(dot(N, V), 0.0), 2.1);
           float backGlow = pow(clamp(dot(V, -L_key) * 0.5 + 0.5, 0.0, 1.0), 2.2) * edgeThin;
           vec3 sssInner = vec3(0.16, 0.64, 0.38) * (sssWrap * 0.18 + backGlow * 0.38 + edgeThin * 0.16);
           sssInner *= (1.0 - 0.50 * poolMask) * (1.0 + 0.28 * ridgeCurv);

           // Glassy Men Lưu Ly clearcoat specular + subtle studio reflection
           vec3 R_jade = reflect(-V, N);
           vec3 H_fill = normalize(L_fill + V);
           vec3 H_rim  = normalize(L_rim + V);
           float coatKeySharp  = pow(max(dot(N, H_key), 0.0), 120.0) * 0.78;
           float coatKeyBroad  = pow(max(dot(N, H_key), 0.0), 22.0) * 0.28;
           float coatFillSharp = pow(max(dot(N, H_fill), 0.0), 96.0) * 0.32;
           float coatRimSharp  = pow(max(dot(N, H_rim), 0.0), 96.0) * 0.28;
           vec3 envGlaze = studioEnv(R_jade) * fresnel * vec3(0.28, 0.52, 0.40) * 0.34;

           col = jade + sssInner
               + vec3(0.88, 1.0, 0.94) * (coatKeySharp + coatFillSharp + coatRimSharp)
               + vec3(0.24, 0.56, 0.40) * coatKeyBroad
               + fresnel * vec3(0.45, 0.72, 0.58) * 0.32
               + envGlaze;
           ${tranMon ? `
           col *= mix(vec3(0.32, 0.42, 0.40), vec3(0.70, 0.75, 0.68), jadeLit);
           col = mix(col, jadePool, 0.45 * valleyCurv);
           col += vec3(0.23, 0.32, 0.25) * (coatKeySharp + 0.18 * ridgeCurv);
           ${r3 ? `
           // Pool more glaze on the lower edge and let the raised bevel catch the light.
           col *= mix(vec3(0.40,0.57,0.51), vec3(1.0), smoothstep(-0.72,0.28,N.y));
           col += vec3(0.065,0.104,0.069) * ridgeCurv * smoothstep(0.1,0.7,N.y);
           ${r5 ? `
           col *= mix(vec3(0.58,0.74,0.78), vec3(1.0,0.98,0.95), jadeCloud);
           col += vec3(0.16,0.29,0.23) * pow(max(0.0,dot(N,H_fill)),34.0) * (1.0-valleyCurv);
           ` : ''}
           ` : ''}
           ` : ''}
         } else if (uRole < 2.5) {
           // =================================================================
           // LUSTROUS IMPERIAL SƠN TA VERMILION LACQUER (matOrnamentWarm)
           // =================================================================
           vec3 dPdxW = dFdx(vCraftWorld);
           vec3 dPdyW = dFdy(vCraftWorld);
           vec3 dNdxW = dFdx(N);
           vec3 dNdyW = dFdy(N);
           float wSignedCurv = clamp(
             (dot(dNdxW, dPdxW / max(length(dPdxW), 1e-4)) + dot(dNdyW, dPdyW / max(length(dPdyW), 1e-4))) * 0.5,
             -0.5, 0.5
           );
           float wValley = smoothstep(0.02, 0.20, -wSignedCurv);
           float wRidge = smoothstep(0.04, 0.24, wSignedCurv);

           float lacquerDepth = ngTriNoise(p3, triW, triNorm, 0.38, uSeed * 3.1);
           vec3 oxbloodCrevice = vec3(0.22, 0.025, 0.018);
           vec3 vermilionMid   = vec3(0.68, 0.125, 0.072);
           vec3 vermilionGlow  = vec3(0.80, 0.20, 0.105);

           vec3 sonRed = mix(oxbloodCrevice, vermilionMid, smoothstep(0.08, 0.85, litMix) * (0.88 + 0.18 * lacquerDepth));
           sonRed = mix(sonRed, oxbloodCrevice, clamp(wValley * 0.72 + (1.0 - underAO) * 0.48, 0.0, 0.84));
           sonRed = mix(sonRed, vermilionGlow, clamp(wRidge * 0.22 + smoothstep(0.22, 0.55, curv) * 0.14, 0.0, 0.34));

           vec3 R_lac = reflect(-V, N);
           vec3 envLac = studioEnv(R_lac) * fresnel * vec3(0.45, 0.16, 0.10) * 0.26;
           float clearcoat = pow(max(dot(N, H_key), 0.0), 96.0) * 0.52;
           float warmSheen = pow(max(dot(N, H_key), 0.0), 22.0) * 0.14;

           col = sonRed + envLac
               + vec3(1.0, 0.78, 0.65) * clearcoat
               + vec3(0.95, 0.36, 0.20) * warmSheen
               + vec3(0.96, 0.34, 0.16) * rimLit * 0.42;
           ${tranMon ? `
           col *= mix(vec3(0.57, 0.27, 0.25), vec3(0.98, 0.67, 0.53), litMix);
           col += vec3(0.054, 0.014, 0.005) * wRidge;
           ${r5 ? `
           col *= mix(vec3(0.62,0.39,0.40),vec3(1.0,0.94,0.89),smoothstep(0.15,0.86,litMix));
           col += vec3(0.14,0.058,0.026) * pow(max(dot(N,H_key),0.0),46.0);
           ` : ''}
           ` : ''}
           ${finish === 'silk' ? `
           float threads = dot(vCraftObject, vec3(510.0, 850.0, 370.0));
           float weave = sin(threads) * (1.0 - smoothstep(0.8, 3.0, fwidth(threads)));
           col = mix(col, sonRed * vec3(0.81,0.39,0.32), 0.45) * (1.0 + 0.12 * weave);
           ` : ''}
         } else if (uRole < 3.5) {
           // =================================================================
           // GLEAMING SƠN THEN OBSIDIAN LACQUER (eyelids, mouth, philtrum)
           // =================================================================
           col = vec3(0.066, 0.050, 0.038) * underAO;
           col += vec3(1.0, 0.97, 0.92) * pow(max(dot(N, H_key), 0.0), 68.0) * 0.74
                + vec3(0.36, 0.26, 0.18) * fresnel * 0.32;
         } else {
           // =================================================================
           // WARM IVORY / MOTHER-OF-PEARL (catchlights & subtle teeth tips)
           // =================================================================
           col = mix(vec3(0.82, 0.78, 0.71), vec3(0.975, 0.955, 0.91), litMix);
           col += vec3(1.0) * pow(max(dot(N, H_key), 0.0), 42.0) * 0.50
                + vec3(1.0, 0.97, 0.92) * fresnel * 0.22;
         }

         ${tranMon && role === 'bell' ? `
         col *= mix(vec3(0.40,0.26,0.15), vec3(0.83,0.65,0.42), litMix);
         col += vec3(0.39,0.27,0.13) * pow(max(dot(N,H_key),0.0),64.0);
         ` : ''}
         ${finish === 'horn' ? `
         float tip = 1.0 - smoothstep(-1.009, -0.977, vCraftObject.y);
         col *= mix(vec3(0.17,0.083,0.035),vec3(0.76,0.58,0.32),tip);
         ` : ''}
         outgoingLight = ${sculptLight(isRiggedBody ? '1.0 - 0.65 * vCavity - 0.23 * vNoseMask' : role === 'iris' ? 'mix(0.38, 1.0, smoothstep(0.26, 0.39, length(vCraftObject.xy)))' : '1.0')};
         ${baked ? `
         outgoingLight *= 1.0 - 0.53 * vShade.x;
         ${clay ? '' : `
         vec3 deltaBell = (vCraftObject - uBellShadow) / vec3(0.105, 0.083, 0.086);
         float bellContact = exp(-dot(deltaBell,deltaBell));
         outgoingLight *= 1.0 - 0.54 * vShade.y - 0.49 * bellContact;
         outgoingLight += vec3(0.075,0.010,0.003) * vShade.y;
         `}
         ` : ''}
         #include <opaque_fragment>`,
      );
  };
  return material;
}

const matBody = craftMaterial('body', 1.7, true);
const matBodySocket = craftMaterial('body', 1.7, false);
const matOrnamentCool = craftMaterial('ornamentCool', 8.4);
const matOrnamentWarm = craftMaterial('ornamentWarm', 4.1);
const matEye = craftMaterial('eye', 10.9);
const matPearl = craftMaterial('pearl', 12.8);
const matBell = craftMaterial('bell', 5.4);
const matIris = craftMaterial('iris', 11.3);
const matSilk = tranMon ? craftMaterial('ornamentWarm', 4.1, true, 'silk') : matOrnamentWarm;
const matClaw = tranMon ? craftMaterial('pearl', 12.8, true, 'horn') : matPearl;

function craftGroomHairMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'thep-vang-groom-hair-seated-bark-r1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHeadRot = livingUniforms.uHeadRot;
    shader.uniforms.uEarPerk = livingUniforms.uEarPerk;
    shader.uniforms.uBreath = livingUniforms.uBreath;
    shader.uniforms.uSquash = livingUniforms.uSquash;
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;

    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `attribute vec2 aStrandTone;
         ${GLSL_LIVING_DEFORM}
         varying float vHairT;
         varying vec2 vStrandTone;
         varying vec3 vHairWorld;
         varying vec3 vHairNormal;
         varying vec3 vHairTangent;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `vHairT = uv.y;
         vStrandTone = aStrandTone;
         vec4 hairWorldPos = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           hairWorldPos = instanceMatrix * hairWorldPos;
           mat3 instM = mat3(instanceMatrix);
           vec3 instScaleSq = max(vec3(dot(instM[0], instM[0]), dot(instM[1], instM[1]), dot(instM[2], instM[2])), vec3(1e-8));
           vec3 instNormal = normalize(instM * (normal / instScaleSq));
           ${r3 ? `
           // Keep filament glints, but use the skin normal for most of the diffuse light.
           instNormal = normalize(mix(normalize(instM[2]), instNormal, 0.23 + 0.15 * uv.y));
           ` : ''}
           vec3 instTangent = normalize(instM * vec3(0.0, 1.0, 0.0));
         #else
           vec3 instNormal = normalize(normal);
           vec3 instTangent = vec3(0.0, 1.0, 0.0);
         #endif
         vec3 hairDefPos = hairWorldPos.xyz;
         applyLivingDeform(hairDefPos, instNormal, instTangent);
         vec4 mvPosition = modelViewMatrix * vec4(hairDefPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vHairWorld = (modelMatrix * vec4(hairDefPos, 1.0)).xyz;
         vHairNormal = normalize(mat3(modelMatrix) * instNormal);
         vHairTangent = normalize(mat3(modelMatrix) * instTangent);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying float vHairT;
         varying vec2 vStrandTone;
         varying vec3 vHairWorld;
         varying vec3 vHairNormal;
         varying vec3 vHairTangent;

         vec3 groomStudioEnv(vec3 R) {
           float sky = smoothstep(-0.25, 0.85, R.y);
           vec3 ground = vec3(0.36, 0.24, 0.08);
           vec3 zenith = vec3(1.0, 0.96, 0.82);
           vec3 env = mix(ground, zenith, sky);
           float topBox = smoothstep(0.45, 0.92, dot(R, normalize(vec3(0.38, 0.84, 0.38))));
           float rimBox = smoothstep(0.62, 0.96, dot(R, normalize(vec3(-0.62, 0.45, -0.64))));
           float sideBounce = smoothstep(0.30, 0.88, dot(R, normalize(vec3(0.75, 0.12, -0.64))));
           env += vec3(1.0, 0.95, 0.72) * topBox * 0.55;
           env += vec3(1.0, 0.88, 0.56) * rimBox * 0.34;
           env += vec3(0.88, 0.68, 0.26) * sideBounce * 0.22;
           return env;
         }

         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vHairNormal);
         ${r3 ? '' : 'if (!gl_FrontFacing) N = -N;'}
         vec3 T = normalize(vHairTangent);
         vec3 V = normalize(cameraPosition - vHairWorld);
         float t = clamp(vHairT, 0.0, 1.0);

         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         vec3 L_fill = normalize(vec3(-0.48, 0.36, 0.80));
         vec3 L_rim = normalize(vec3(-0.62, 0.45, -0.64));
         vec3 H_key = normalize(L_key + V);

         float diff = max(0.0, (dot(N, L_key) + 0.26) / 1.26);
         float fillDiff = max(0.0, (dot(N, L_fill) + 0.28) / 1.28);
         float hemi = mix(0.32, 0.64, N.y * 0.5 + 0.5);
         float underAO = mix(0.78, 1.0, smoothstep(-0.78, 0.35, N.y));
         float lit = clamp(diff * 0.58 + fillDiff * 0.22 + hemi * 0.30, 0.0, 1.0) * underAO;

         float rootAO = mix(0.56, 1.08, pow(t, 0.65));
         float cav = clamp(vStrandTone.y, 0.0, 1.0);
         float cavAO = mix(1.0, 0.64, smoothstep(0.08, 0.90, cav) * (1.0 - 0.50 * t));

         vec3 goldShadow = vec3(0.42, 0.25, 0.055);
         vec3 goldMid    = vec3(0.86, 0.64, 0.18);
         vec3 goldHi     = vec3(1.00, 0.91, 0.54);

         vec3 baseGold = mix(goldShadow, goldMid, smoothstep(0.06, 0.86, lit));
         vec3 tipGold = mix(goldMid, goldHi, 0.44);
         vec3 hairGold = mix(baseGold, tipGold, pow(t, 1.15) * 0.52);
         hairGold *= rootAO * cavAO * vStrandTone.x;

         vec3 R = reflect(-V, N);
         vec3 envRefl = groomStudioEnv(R) * mix(goldMid, goldHi, 0.52);
         float ndv = clamp(dot(N, V), 0.0, 1.0);
         float fresnel = pow(max(1.0 - ndv, 0.0), 2.5);
         vec3 col = mix(hairGold, envRefl * vStrandTone.x, 0.16 + 0.26 * fresnel);

         vec3 T1 = normalize(T + N * 0.14);
         vec3 T2 = normalize(T - N * 0.10);
         float tdoth1 = dot(T1, H_key);
         float tdoth2 = dot(T2, H_key);
         float sinTH1 = sqrt(max(0.0, 1.0 - tdoth1 * tdoth1));
         float sinTH2 = sqrt(max(0.0, 1.0 - tdoth2 * tdoth2));
         float frontMask = smoothstep(-0.28, 0.36, dot(N, L_key));
         float tipGain = 0.45 + 0.55 * t;
         float kk1 = pow(sinTH1, 30.0) * 0.36 * frontMask * tipGain;
         float kk2 = pow(sinTH2, 10.0) * 0.16 * frontMask * tipGain;
         float rimLit = max(0.0, dot(N, L_rim) * 0.55 + 0.45) * fresnel * (0.45 + 0.55 * t);

         col += goldHi * kk1
              + vec3(0.92, 0.68, 0.19) * kk2
              + goldHi * rimLit * 0.34;
         ${artisan ? `
         col *= mix(vec3(0.95, 0.89, 0.78), vec3(1.02, 1.01, 0.97), smoothstep(0.0, 0.82, t));
         col = mix(col, baseGold, 0.26);
         ${tranMon ? `
         col *= mix(vec3(0.70,0.57,0.44), vec3(1.0), smoothstep(0.18,0.86,lit));
         ${r3 ? `
         col = mix(col, hairGold, 0.32);
         col *= mix(vec3(0.92,0.83,0.65), vec3(1.02,0.99,0.94), lit);
         ` : ''}
         ` : ''}
         ` : ''}

         outgoingLight = col;
         #include <opaque_fragment>`,
      );
  };
  return material;
}

const matGroomHair = craftGroomHairMaterial();

function craftLowerLipMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'thep-vang-lower-lip-bark-r1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uJawOpen;
         varying vec3 vLipWorld;
         varying vec3 vLipNormal;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         float uCorner = clamp(abs(defPos.z) / 0.21, 0.0, 1.0);
         float wLip = 1.0 - smoothstep(0.45, 0.98, uCorner);
         float jawAng = -0.22 * uJawOpen * wLip;
         if (abs(jawAng) > 1e-5) {
           vec3 jawPivot = vec3(0.54, 0.56, 0.0);
           float cj = cos(jawAng), sj = sin(jawAng);
           vec3 dp = defPos - jawPivot;
           defPos.x = jawPivot.x + cj * dp.x - sj * dp.y;
           defPos.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.024 * uJawOpen * wLip;
           defNorm = vec3(cj * defNorm.x - sj * defNorm.y, sj * defNorm.x + cj * defNorm.y, defNorm.z);
         }
         vec4 mvPosition = modelViewMatrix * vec4(defPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vLipWorld = (modelMatrix * vec4(defPos, 1.0)).xyz;
         vLipNormal = normalize(mat3(modelMatrix) * defNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vLipWorld;
         varying vec3 vLipNormal;
         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vLipNormal);
         vec3 V = normalize(cameraPosition - vLipWorld);
         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         vec3 H_key = normalize(L_key + V);
         float fresnel = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0), 2.7);
         float underAO = mix(0.78, 1.0, smoothstep(-0.78, 0.35, N.y));
         vec3 col = vec3(0.066, 0.050, 0.038) * underAO;
         col += vec3(1.0, 0.97, 0.92) * pow(max(dot(N, H_key), 0.0), 68.0) * 0.74
              + vec3(0.36, 0.26, 0.18) * fresnel * 0.32;
         outgoingLight = ${sculptLight()};
         #include <opaque_fragment>`,
      );
  };
  return material;
}

function craftMouthInteriorMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'thep-vang-mouth-cavity-bark-3d-r3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uJawOpen;
         varying vec2 vCavityUv;
         varying vec3 vCavityNormal;
         varying float vCavityDepth;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `vCavityUv = uv;
         vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         float uCorner = clamp(abs(defPos.z) / 0.21, 0.0, 1.0);
         float wLip = 1.0 - smoothstep(0.45, 0.98, uCorner);
         float vOpen = clamp(uv.y, 0.0, 1.0);
         float archSin = sin(vOpen * 3.14159265);
         float sideSin = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
         float vaultDepth = pow(archSin, 0.72) * pow(sideSin, 0.45);
         vCavityDepth = vaultDepth;
         // True 3D recessed mouth cave extending ~8.5px deep into the muzzle when open
         defPos.x -= ${(8.5 / SCALE).toFixed(7)} * uJawOpen * vaultDepth;
         defPos.z *= 1.0 - 0.14 * uJawOpen * vaultDepth;
         float jawAng = -0.22 * uJawOpen * wLip * vOpen;
         if (abs(jawAng) > 1e-5) {
           vec3 jawPivot = vec3(0.54, 0.56, 0.0);
           float cj = cos(jawAng), sj = sin(jawAng);
           vec3 dp = defPos - jawPivot;
           defPos.x = jawPivot.x + cj * dp.x - sj * dp.y;
           defPos.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.024 * uJawOpen * wLip * vOpen;
           defNorm = vec3(cj * defNorm.x - sj * defNorm.y, sj * defNorm.x + cj * defNorm.y, defNorm.z);
         }
         defPos.y += ${(0.6 / SCALE).toFixed(7)} * uJawOpen * (1.0 - vOpen);
         vec4 mvPosition = modelViewMatrix * vec4(defPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vCavityNormal = normalize(mat3(modelMatrix) * defNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec2 vCavityUv;
         varying vec3 vCavityNormal;
         varying float vCavityDepth;
         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float depthPocket = pow(clamp(vCavityDepth, 0.0, 1.0), 0.62);
         vec3 rimCrimson = vec3(0.24, 0.052, 0.044);
         vec3 palateMid  = vec3(0.11, 0.022, 0.020);
         vec3 deepThroat = vec3(0.018, 0.004, 0.005);
         vec3 N = normalize(vCavityNormal);
         if (!gl_FrontFacing) N = -N;
         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         float rimDiff = max(0.0, dot(N, L_key)) * (1.0 - depthPocket) * 0.28;
         vec3 col = mix(rimCrimson, palateMid, smoothstep(0.0, 0.45, depthPocket));
         col = mix(col, deepThroat, smoothstep(0.35, 0.92, depthPocket));
         col += vec3(0.24, 0.06, 0.05) * rimDiff;
         outgoingLight = ${sculptLight('0.48 - 0.41 * depthPocket')};
         #include <opaque_fragment>`,
      );
  };
  return material;
}

function craftGumMaterial(isLower: boolean) {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () =>
    isLower ? 'thep-vang-lower-gum-bark-3d-r3' : 'thep-vang-upper-gum-bark-3d-r3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    const deformBlock = isLower
      ? `vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         float uCorner = clamp(abs(defPos.z) / 0.21, 0.0, 1.0);
         float wLip = 1.0 - smoothstep(0.45, 0.98, uCorner);
         float jawAng = -0.22 * uJawOpen * wLip;
         if (abs(jawAng) > 1e-5) {
           vec3 jawPivot = vec3(0.54, 0.56, 0.0);
           float cj = cos(jawAng), sj = sin(jawAng);
           vec3 dp = defPos - jawPivot;
           defPos.x = jawPivot.x + cj * dp.x - sj * dp.y;
           defPos.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.024 * uJawOpen * wLip;
           defNorm = vec3(cj * defNorm.x - sj * defNorm.y, sj * defNorm.x + cj * defNorm.y, defNorm.z);
         }`
      : `vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         defPos.y += ${(0.6 / SCALE).toFixed(7)} * uJawOpen;`;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uJawOpen;
         varying vec3 vGumWorld;
         varying vec3 vGumNormal;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `${deformBlock}
         vec4 mvPosition = modelViewMatrix * vec4(defPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vGumWorld = (modelMatrix * vec4(defPos, 1.0)).xyz;
         vGumNormal = normalize(mat3(modelMatrix) * defNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vGumWorld;
         varying vec3 vGumNormal;
         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vGumNormal);
         vec3 V = normalize(cameraPosition - vGumWorld);
         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         vec3 H_key = normalize(L_key + V);
         float diff = max(0.0, (dot(N, L_key) + 0.25) / 1.25);
         vec3 col = mix(vec3(0.24, 0.048, 0.044), vec3(0.50, 0.14, 0.13), smoothstep(0.10, 0.90, diff));
         col += vec3(0.95, 0.72, 0.68) * pow(max(dot(N, H_key), 0.0), 42.0) * 0.22;
         outgoingLight = ${sculptLight('0.62')};
         #include <opaque_fragment>`,
      );
  };
  return material;
}

function craftTongueMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'thep-vang-tongue-bark-r1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uJawOpen;
         varying vec3 vTongueWorld;
         varying vec3 vTongueObject;
         varying vec3 vTongueNormal;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `vec3 rootPivot = vec3(0.772, 0.628, 0.0);
         float unfurl = smoothstep(0.05, 0.55, uJawOpen);
         vec3 rel = transformed - rootPivot;
         rel *= mix(vec3(0.25, 0.25, 0.72), vec3(1.0, 1.0, 1.0), unfurl);
         vec3 defPos = rootPivot + rel;
         vec3 defNorm = normalize(normal);
         float jawAng = -0.21 * uJawOpen;
         if (abs(jawAng) > 1e-5) {
           vec3 jawPivot = vec3(0.54, 0.56, 0.0);
           float cj = cos(jawAng), sj = sin(jawAng);
           vec3 dp = defPos - jawPivot;
           defPos.x = jawPivot.x + cj * dp.x - sj * dp.y;
           defPos.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.022 * uJawOpen;
           defNorm = vec3(cj * defNorm.x - sj * defNorm.y, sj * defNorm.x + cj * defNorm.y, defNorm.z);
         }
         vec4 mvPosition = modelViewMatrix * vec4(defPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vTongueWorld = (modelMatrix * vec4(defPos, 1.0)).xyz;
         vTongueObject = transformed;
         vTongueNormal = normalize(mat3(modelMatrix) * defNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vTongueWorld;
         varying vec3 vTongueObject;
         varying vec3 vTongueNormal;
         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vTongueNormal);
         vec3 V = normalize(cameraPosition - vTongueWorld);
         vec3 L_key = normalize(vec3(0.55, 0.72, 0.42));
         vec3 L_fill = normalize(vec3(-0.48, 0.36, 0.80));
         vec3 H_key = normalize(L_key + V);
         float diff = max(0.0, (dot(N, L_key) + 0.28) / 1.28);
         float fill = max(0.0, (dot(N, L_fill) + 0.32) / 1.32);
         float lit = clamp(diff * 0.65 + fill * 0.25 + 0.20, 0.0, 1.0);
         float groove = exp(-pow(vTongueObject.z * 52.0, 2.0)) * 0.22;
         vec3 coralDeep = vec3(0.54, 0.16, 0.14);
         vec3 coralMid  = vec3(0.84, 0.34, 0.29);
         vec3 coralHi   = vec3(0.95, 0.52, 0.44);
         vec3 col = mix(coralDeep, coralMid, smoothstep(0.10, 0.85, lit));
         col = mix(col, coralDeep, groove);
         col += coralHi * pow(max(dot(N, H_key), 0.0), 22.0) * 0.18;
         outgoingLight = ${sculptLight('0.78')};
         #include <opaque_fragment>`,
      );
  };
  return material;
}

function craftTeethMaterial(isLower: boolean) {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () =>
    isLower ? 'thep-vang-lower-teeth-bark-3d-r3' : 'thep-vang-upper-teeth-bark-3d-r3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uJawOpen = livingUniforms.uJawOpen;
    const deformBlock = isLower
      ? `vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         float uCorner = clamp(abs(defPos.z) / 0.21, 0.0, 1.0);
         float wLip = 1.0 - smoothstep(0.45, 0.98, uCorner);
         float jawAng = -0.22 * uJawOpen * wLip;
         if (abs(jawAng) > 1e-5) {
           vec3 jawPivot = vec3(0.54, 0.56, 0.0);
           float cj = cos(jawAng), sj = sin(jawAng);
           vec3 dp = defPos - jawPivot;
           defPos.x = jawPivot.x + cj * dp.x - sj * dp.y;
           defPos.y = jawPivot.y + sj * dp.x + cj * dp.y - 0.024 * uJawOpen * wLip;
           defNorm = vec3(cj * defNorm.x - sj * defNorm.y, sj * defNorm.x + cj * defNorm.y, defNorm.z);
         }`
      : `vec3 defPos = transformed;
         vec3 defNorm = normalize(normal);
         defPos.y += ${(0.6 / SCALE).toFixed(7)} * uJawOpen;`;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uJawOpen;
         varying vec2 vToothUv;
         varying vec3 vToothObj;
         varying vec3 vToothWorld;
         varying vec3 vToothNormal;
         void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `vToothUv = uv;
         vToothObj = transformed;
         ${deformBlock}
         vec4 mvPosition = modelViewMatrix * vec4(defPos, 1.0);
         gl_Position = projectionMatrix * mvPosition;
         vToothWorld = (modelMatrix * vec4(defPos, 1.0)).xyz;
         vToothNormal = normalize(mat3(modelMatrix) * defNorm);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec2 vToothUv;
         varying vec3 vToothObj;
         varying vec3 vToothWorld;
         varying vec3 vToothNormal;
         void main() {`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 N = normalize(vToothNormal);
         vec3 V = normalize(cameraPosition - vToothWorld);
         vec3 L_key = normalize(vec3(0.58, 0.74, 0.36));
         vec3 L_fill = normalize(vec3(-0.45, 0.32, 0.84));
         vec3 H_key = normalize(L_key + V);
         float diff = max(0.0, dot(N, L_key));
         float fill = max(0.0, dot(N, L_fill));
         float fresnel = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0), 2.4);
         float rootShade = smoothstep(0.0, 0.45, vToothUv.y);
         // Deeper side teeth inside the 3D mouth cave naturally receive richer mouth-cavity shadow
         float depthShade = mix(0.68, 1.0, smoothstep(0.77, 0.835, vToothObj.x));
         vec3 gumAO = vec3(0.36, 0.22, 0.17);
         vec3 ivoryShadow = vec3(0.60, 0.53, 0.43);
         vec3 ivoryMid    = vec3(0.90, 0.85, 0.75);
         vec3 ivoryBright = vec3(0.99, 0.96, 0.90);
         float lit = clamp(diff * 0.76 + fill * 0.24, 0.0, 1.0);
         vec3 baseIvory = mix(ivoryShadow, ivoryMid, smoothstep(0.05, 0.55, lit));
         baseIvory = mix(baseIvory, ivoryBright, smoothstep(0.55, 0.96, lit));
         vec3 col = mix(gumAO, baseIvory, 0.18 + 0.82 * rootShade) * depthShade;
         col += vec3(1.0, 0.98, 0.92) * pow(max(dot(N, H_key), 0.0), 96.0) * 0.72 * rootShade * depthShade;
         col += vec3(0.35, 0.22, 0.16) * fresnel * 0.22 * rootShade;
         outgoingLight = ${sculptLight('depthShade')};
         #include <opaque_fragment>`,
      );
  };
  return material;
}

const matLowerLip = craftLowerLipMaterial();
const matMouthInterior = craftMouthInteriorMaterial();
const matUpperGum = craftGumMaterial(false);
const matLowerGum = craftGumMaterial(true);
const matTongue = craftTongueMaterial();
const matUpperTeeth = craftTeethMaterial(false);
const matLowerTeeth = craftTeethMaterial(true);

function attachZeroBodyColorAttr(geometry: THREE.BufferGeometry, socketMask = 0) {
  const posAttr = geometry.getAttribute('position');
  if (!posAttr) return geometry;
  const arr = new Float32Array(posAttr.count * 3);
  if (socketMask !== 0) {
    for (let i = 0; i < posAttr.count; i++) arr[i * 3 + 2] = socketMask;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geometry;
}

// =============================================================================
// CHISELED-BEVEL VIETNAMESE BAS-RELIEF CROSS-SECTION GEOMETRY
// Flat-seated buried base + angled chamfer facets + crisp sculptural keel ridge
// (looks like hand-carved temple jade/wood relief, NOT round toothpaste pipes!)
// =============================================================================
// Cross-section polygon (cos-like lateral x in [-1, 1], normal-lift y in [-0.72, 1.04])
const CHISEL_PROFILE: readonly [number, number][] = [
  [0.0, 1.04],   // 0: crisp central keel ridge
  [0.10, 0.96],  // 1: narrow keel bevel R
  [0.52, 0.62],  // 2: angled upper chamfer facet R
  [0.95, 0.22],  // 3: crisp outer bevel shoulder R
  [1.00, -0.32], // 4: vertical buried skirt R
  [0.64, -0.66], // 5: flat-seated base edge R
  [0.0, -0.72],  // 6: flat-seated buried base center
  [-0.64, -0.66],// 7: flat-seated base edge L
  [-1.00, -0.32],// 8: vertical buried skirt L
  [-0.95, 0.22], // 9: crisp outer bevel shoulder L
  [-0.52, 0.62], // 10: angled upper chamfer facet L
  [-0.10, 0.96], // 11: narrow keel bevel L
];

function chiseledReliefGeometry(
  points: THREE.Vector3[],
  widthAt: (t: number) => number,
  depthAt: (t: number) => number,
  options: {
    tubularSegments?: number;
    reference?: THREE.Vector3;
    keelScale?: number;
  } = {},
) {
  const tubularSegments = options.tubularSegments ?? 56;
  const keelScale = options.keelScale ?? 1.0;
  const zRef = (options.reference ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const segCount = CHISEL_PROFILE.length;
  const ring = segCount + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const sideways = new THREE.Vector3().crossVectors(tangent, zRef);
    if (sideways.lengthSq() < 0.0001) sideways.set(1, 0, 0);
    sideways.normalize();
    const depth = new THREE.Vector3().crossVectors(tangent, sideways).normalize();
    // Orient depth (+y of profile) along zRef (outward normal)
    if (depth.dot(zRef) < 0) {
      depth.negate();
      sideways.negate();
    }
    const w = Math.max(0.0004, widthAt(t));
    const d = Math.max(0.0004, depthAt(t));

    for (let j = 0; j <= segCount; j++) {
      const [px, py] = CHISEL_PROFILE[j % segCount];
      const p = center
        .clone()
        .addScaledVector(sideways, px * w)
        .addScaledVector(depth, py * d * (py > 0 ? keelScale : 1.0));
      positions.push(p.x, p.y, p.z);
      uvs.push(j / segCount, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < segCount; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + j + 1;
      const d = i * ring + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const startCenter = positions.length / 3;
  const p0 = curve.getPoint(0);
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < segCount; j++) indices.push(startCenter, j + 1, j);

  const endCenter = positions.length / 3;
  const p1 = curve.getPoint(1);
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(0.5, 1);
  const endRing = tubularSegments * ring;
  for (let j = 0; j < segCount; j++) indices.push(endCenter, endRing + j, endRing + j + 1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// Smooth organic sculpted flame geometry for tail plumes, spine crest, eyelids & mouth
function sculptedFlameGeometry(
  points: THREE.Vector3[],
  widthAt: (t: number) => number,
  depthAt: (t: number) => number,
  options: {
    tubularSegments?: number;
    radialSegments?: number;
    ridge?: number;
    reference?: THREE.Vector3;
    tipExtend?: number;
    startExtend?: number;
  } = {},
) {
  const tubularSegments = options.tubularSegments ?? 56;
  const radialSegments = options.radialSegments ?? 12;
  const ridge = options.ridge ?? 0.16;
  const zRef = (options.reference ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const sideways = new THREE.Vector3().crossVectors(tangent, zRef);
    if (sideways.lengthSq() < 0.0001) sideways.set(1, 0, 0);
    sideways.normalize();
    const depth = new THREE.Vector3().crossVectors(tangent, sideways).normalize();
    const w = Math.max(0.0004, widthAt(t));
    const d = Math.max(0.0004, depthAt(t));
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bladeFactor = 1.0 + ridge * (ca * ca - 0.5);
      const rx = w * bladeFactor;
      const rz = d * (1.0 - 0.12 * ridge * ca * ca);
      const offset = sideways.clone().multiplyScalar(ca * rx).addScaledVector(depth, sa * rz);
      const p = center.clone().add(offset);
      positions.push(p.x, p.y, p.z);
      uvs.push(j / radialSegments, t);
    }
  }

  const ring = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + j + 1;
      const d = i * ring + j + 1;
      indices.push(a, d, b, b, d, c);
    }
  }

  const startCenter = positions.length / 3;
  const p0 = curve.getPoint(0).clone();
  if (options.startExtend) p0.addScaledVector(curve.getTangent(0).normalize(), -options.startExtend);
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegments; j++) indices.push(startCenter, j + 1, j);

  const endCenter = positions.length / 3;
  const p1 = curve.getPoint(1).clone();
  if (options.tipExtend) p1.addScaledVector(curve.getTangent(1).normalize(), options.tipExtend);
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(0.5, 1);
  const endRing = tubularSegments * ring;
  for (let j = 0; j < radialSegments; j++) indices.push(endCenter, endRing + j, endRing + j + 1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function addSculptedFlame(
  parent: THREE.Object3D,
  points: THREE.Vector3[],
  widthAt: (t: number) => number,
  depthAt: (t: number) => number,
  options: {
    material: THREE.Material;
    ridge?: number;
    tubularSegments?: number;
    radialSegments?: number;
    renderOrder?: number;
    reference?: THREE.Vector3;
  },
) {
  const geo = sculptedFlameGeometry(points, widthAt, depthAt, {
    tubularSegments: options.tubularSegments ?? 56,
    radialSegments: options.radialSegments ?? 12,
    ridge: options.ridge ?? 0.16,
    reference: options.reference ?? new THREE.Vector3(0, 0, 1),
  });
  const mesh = new THREE.Mesh(geo, options.material);
  mesh.renderOrder = options.renderOrder ?? 0;
  parent.add(mesh);
  return mesh;
}

function addChiseledRelief(
  parent: THREE.Object3D,
  points: THREE.Vector3[],
  widthAt: (t: number) => number,
  depthAt: (t: number) => number,
  options: {
    material: THREE.Material;
    tubularSegments?: number;
    renderOrder?: number;
    reference?: THREE.Vector3;
    keelScale?: number;
  },
) {
  const geo = chiseledReliefGeometry(points, widthAt, depthAt, {
    tubularSegments: options.tubularSegments ?? 56,
    reference: options.reference ?? new THREE.Vector3(0, 0, 1),
    keelScale: options.keelScale ?? 1.0,
  });
  const mesh = new THREE.Mesh(geo, options.material);
  mesh.renderOrder = options.renderOrder ?? 1;
  parent.add(mesh);
  return mesh;
}

function addTaperedContourTube(
  parent: THREE.Object3D,
  points: THREE.Vector3[],
  radiusAt: (t: number) => number,
  options: {
    material: THREE.Material;
    depthScale?: number;
    tubularSegments?: number;
    radialSegments?: number;
    renderOrder?: number;
    reference?: THREE.Vector3;
  },
) {
  const depthScale = options.depthScale ?? 0.86;
  const geo = sculptedFlameGeometry(
    points,
    radiusAt,
    (t) => radiusAt(t) * depthScale,
    {
      tubularSegments: options.tubularSegments ?? 52,
      radialSegments: options.radialSegments ?? 10,
      ridge: 0,
      reference: options.reference ?? new THREE.Vector3(0, 0, 1),
    },
  );
  const mesh = new THREE.Mesh(geo, options.material);
  mesh.renderOrder = options.renderOrder ?? 1;
  parent.add(mesh);
  return mesh;
}

// =============================================================================
// 2.2 DIGNIFIED, ASSURED, SERENE VIETNAMESE GUARDIAN EYES (makeUnifiedEye)
// =============================================================================
function makeBlinkLids(parent: THREE.Group, forward: THREE.Vector3, up: THREE.Vector3) {
  const frame = new THREE.Group();
  frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(forward), up, forward));
  parent.add(frame);
  // Two spherical caps pivot around the same axis, independent of gaze.
  const radius = (tranMon ? 6.41 : 6.28) / SCALE;
  // Bow both margins around the same seam, keeping the shell radius constant.
  const arch = (geometry: THREE.BufferGeometry, upper: boolean) => {
    const positions = geometry.getAttribute('position');
    const openRim = r3 && !upper ? positions.clone() : null;
    const p = new THREE.Vector3();
    const axis = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i);
      if (openRim) {
        const q = p.clone().applyAxisAngle(axis, -0.12 * (p.x / radius) ** 2);
        openRim.setXYZ(i, q.x, q.y, q.z);
      }
      p.applyAxisAngle(axis, (r3 ? 0.38 : 0.23) * (p.x / radius) ** 2);
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    // The lower lid rounds out when open and meets the upper arch exactly on a blink.
    if (openRim) geometry.morphAttributes.position = [openRim];
    geometry.computeVertexNormals();
    return geometry;
  };
  const cap = (upper: boolean) => {
    const surface = new THREE.SphereGeometry(radius, 40, 16, 0, Math.PI * 2, upper ? 0 : Math.PI / 2, Math.PI / 2);
    const lid = new THREE.Mesh(attachZeroBodyColorAttr(arch(surface, upper), 1), matBodySocket);
    const rim = new THREE.TorusGeometry(radius, (upper ? (tranMon ? 0.34 : 0.48) : 0.22) / SCALE, 8, 48);
    rim.rotateX(Math.PI / 2);
    if (r3) {
      const vertices = rim.getAttribute('position');
      const point = new THREE.Vector3();
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i);
        const tuck = smooth(THREE.MathUtils.clamp((0.66 - point.z / radius) / 0.54, 0, 1));
        point.multiplyScalar(1 - 0.19 * tuck);
        vertices.setXYZ(i, point.x, point.y, point.z);
      }
    }
    const edge = new THREE.Mesh(arch(rim, upper), matEye);
    lid.add(edge);
    frame.add(lid);
    return { lid, edge };
  };
  const top = cap(true), bottom = cap(false);
  return (open: number) => {
    top.lid.rotation.x = -(r3 ? 0.56 : tranMon ? 0.60 : 0.94) * open - 0.08;
    bottom.lid.rotation.x = (r3 ? 0.75 : 0.87) * open - 0.08;
    if (r3) {
      const amount = Math.min(1, open);
      bottom.lid.morphTargetInfluences![0] = amount;
      bottom.edge.morphTargetInfluences![0] = amount;
    }
  };
}

function carveClayEye() {
  // Put the pole at the pupil so the engraved rim has concentric edge loops.
  const geo = new THREE.SphereGeometry(1, 48, 64).rotateX(Math.PI / 2);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < 0) continue;
    const r = Math.hypot(p.getX(i), p.getY(i));
    const pupil = Math.exp(-((r / 0.34) ** 4));
    const ring = Math.exp(-(((r - 0.68) / 0.059) ** 2));
    p.setZ(i, p.getZ(i) - 0.12 * pupil - 0.055 * ring);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeUnifiedEye(
  side: 1 | -1,
  root: THREE.Group,
) {
  const centerHit = hitFromData(anchors.eyes[String(side) as '1' | '-1']);
  const eyeForward = new THREE.Vector3(0.80, 0.28, side * 0.53).normalize();
  const eyeUp = new THREE.Vector3(0, 1, 0).addScaledVector(eyeForward, -eyeForward.y).normalize();
  const rightAxis = new THREE.Vector3().crossVectors(eyeUp, eyeForward).normalize();
  const eyeOut = rightAxis.clone().multiplyScalar(rightAxis.z * side >= 0 ? 1 : -1);

  const eyeballCenter = centerHit.pos.clone().addScaledVector(eyeForward, (artisan ? -1.35 : 0.65) / SCALE);
  if (artisan) eyeballCenter.y += 0.75 / SCALE;
  if (tranMon) eyeballCenter.addScaledVector(eyeForward, 0.53 / SCALE);
  const eyeGroup = new THREE.Group();
  eyeGroup.position.copy(eyeballCenter);
  root.add(eyeGroup);

  const gazeGroup = new THREE.Group();
  gazeGroup.rotation.order = 'YXZ';
  eyeGroup.add(gazeGroup);

  // Poised, balanced temple-dog almond-round eyeball (6.25 × 5.75 × 5.75)
  const rx = 6.25 / SCALE;
  const ry = 5.75 / SCALE;
  const rz = 5.75 / SCALE;
  const irisForward = new THREE.Vector3(0.96, tranMon ? 0.11 : headStudy ? 0.18 : 0.26, side * (headStudy ? 0.12 : 0.06)).normalize();
  const irisUp = new THREE.Vector3(0, 1, 0).addScaledVector(irisForward, -irisForward.y).normalize();
  const irisRight = new THREE.Vector3().crossVectors(irisUp, irisForward).normalize();
  const irisBasisQuat = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(irisRight, irisUp, irisForward),
  );
  const irx = 6.08 / SCALE;
  const iry = 5.70 / SCALE;
  const irz = 5.88 / SCALE;
  const irisMesh = new THREE.Mesh(clay ? carveClayEye() : new THREE.SphereGeometry(1, 28, 22), matIris);
  irisMesh.quaternion.copy(irisBasisQuat);
  irisMesh.scale.set(irx, iry, irz);
  irisMesh.renderOrder = 4;
  gazeGroup.add(irisMesh);

  if (!artisan) addStaticLids();

  function addStaticLids() {
  // Level, poised, horizontal-almond upper eyelid (⌒ ⌒) with gently sweeping outer corner
  const upperLidPts: THREE.Vector3[] = [];
  const upperSocketPts: THREE.Vector3[] = [];
  for (let i = 0; i < 11; i++) {
    const u = -1 + (2 * i) / 10;
    const phi = u < 0 ? u * 1.10 : u * 1.26;
    const innerLift = 0.24 * Math.pow(Math.max(0, -u), 1.4);
    const outerSweep = 0.08 * smooth(Math.max(0, (u - 0.25) / 0.75));
    const elev = 0.88 * Math.cos(u * Math.PI * 0.34) + outerSweep;
    upperLidPts.push(
      new THREE.Vector3()
        .addScaledVector(eyeOut, Math.sin(phi) * Math.cos(elev) * rx * 1.07)
        .addScaledVector(eyeUp, Math.sin(elev) * ry * 1.04 + innerLift / SCALE)
        .addScaledVector(eyeForward, Math.cos(phi) * Math.cos(elev) * rz * 1.04),
    );
    const sElev = elev + 0.16;
    upperSocketPts.push(
      new THREE.Vector3()
        .addScaledVector(eyeOut, Math.sin(phi * 1.03) * Math.cos(sElev) * rx * 1.16)
        .addScaledVector(eyeUp, Math.sin(sElev) * ry * 1.13 + (innerLift * 0.85) / SCALE)
        .addScaledVector(eyeForward, Math.cos(phi * 1.03) * Math.cos(sElev) * rz * 1.03),
    );
  }
  const upperLidW = (t: number) => (0.88 * Math.sin(Math.pow(t, 0.84) * Math.PI) + 0.22) / SCALE;
  const upperLidGeo = sculptedFlameGeometry(upperLidPts, upperLidW, (t) => upperLidW(t) * 0.56, {
    tubularSegments: 36,
    radialSegments: 8,
    ridge: 0.05,
    reference: eyeForward,
  });
  const upperLidMesh = new THREE.Mesh(upperLidGeo, matEye);
  upperLidMesh.renderOrder = 5;
  eyeGroup.add(upperLidMesh);

  const upperSocketW = (t: number) => (0.98 * Math.sin(t * Math.PI) + 0.24) / SCALE;
  const upperSocketGeo = attachZeroBodyColorAttr(
    sculptedFlameGeometry(upperSocketPts, upperSocketW, (t) => upperSocketW(t) * 0.64, {
      tubularSegments: 36,
      radialSegments: 8,
      ridge: 0.06,
      reference: eyeForward,
    }),
    1,
  );
  const upperSocketMesh = new THREE.Mesh(upperSocketGeo, matBodySocket);
  upperSocketMesh.renderOrder = 4;
  eyeGroup.add(upperSocketMesh);

  // Steady, supporting lower eyelid rim + orbital collar
  const lowerLidPts: THREE.Vector3[] = [];
  const lowerSocketPts: THREE.Vector3[] = [];
  for (let i = 0; i < 9; i++) {
    const u = -1 + (2 * i) / 8;
    const phi = u * 1.02;
    const elev = -0.82 * Math.cos(u * Math.PI * 0.44) + 0.06 * u;
    lowerLidPts.push(
      new THREE.Vector3()
        .addScaledVector(eyeOut, Math.sin(phi) * Math.cos(elev) * rx * 1.03)
        .addScaledVector(eyeUp, Math.sin(elev) * ry * 1.03)
        .addScaledVector(eyeForward, Math.cos(phi) * Math.cos(elev) * rz * 1.03),
    );
    const sElev = elev - 0.14;
    lowerSocketPts.push(
      new THREE.Vector3()
        .addScaledVector(eyeOut, Math.sin(phi * 1.04) * Math.cos(sElev) * rx * 1.12)
        .addScaledVector(eyeUp, Math.sin(sElev) * ry * 1.11)
        .addScaledVector(eyeForward, Math.cos(phi * 1.04) * Math.cos(sElev) * rz * 1.02),
    );
  }
  const lowerLidW = (t: number) => (0.52 * Math.sin(t * Math.PI) + 0.18) / SCALE;
  const lowerLidGeo = sculptedFlameGeometry(lowerLidPts, lowerLidW, (t) => lowerLidW(t) * 0.54, {
    tubularSegments: 28,
    radialSegments: 8,
    ridge: 0,
    reference: eyeForward,
  });
  const lowerLidMesh = new THREE.Mesh(lowerLidGeo, matEye);
  lowerLidMesh.renderOrder = 5;
  eyeGroup.add(lowerLidMesh);

  const lowerSocketW = (t: number) => (0.86 * Math.sin(t * Math.PI) + 0.22) / SCALE;
  const lowerSocketGeo = attachZeroBodyColorAttr(
    sculptedFlameGeometry(lowerSocketPts, lowerSocketW, (t) => lowerSocketW(t) * 0.62, {
      tubularSegments: 28,
      radialSegments: 8,
      ridge: 0.05,
      reference: eyeForward,
    }),
    1,
  );
  const lowerSocketMesh = new THREE.Mesh(lowerSocketGeo, matBodySocket);
  lowerSocketMesh.renderOrder = 4;
  eyeGroup.add(lowerSocketMesh);
  }

  // Refined, smaller, sharper catchlights (1.18 px primary, 0.50 px bounce)
  const worldLeft = new THREE.Vector3(0, 0, 1).addScaledVector(irisForward, -irisForward.z).normalize();
  const placeCatchlight = (dir: THREE.Vector3, radiusPx: number, scaleY: number) => {
    if (clay) return;
    const dRight = dir.dot(irisRight);
    const dUp = dir.dot(irisUp);
    const dFwd = dir.dot(irisForward);
    const surfDist = 1 / Math.hypot(dRight / irx, dUp / iry, dFwd / irz);
    const glintMesh = new THREE.Mesh(new THREE.SphereGeometry(radiusPx / SCALE, 12, 10), matPearl);
    glintMesh.position.copy(dir).multiplyScalar(surfDist + (artisan ? 0 : 0.18 / SCALE));
    glintMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    glintMesh.scale.set(1.0, scaleY, artisan ? 0.24 : 0.42);
    glintMesh.renderOrder = 6;
    gazeGroup.add(glintMesh);
  };
  const primaryGlintDir = irisForward.clone().addScaledVector(irisUp, 0.28).addScaledVector(worldLeft, 0.22).normalize();
  const bounceGlintDir = irisForward.clone().addScaledVector(irisUp, -0.28).addScaledVector(worldLeft, -0.18).normalize();
  placeCatchlight(primaryGlintDir, tranMon ? 0.63 : headStudy ? 0.95 : 1.18, 0.90);
  if (!tranMon) placeCatchlight(bounceGlintDir, headStudy ? 0.32 : 0.50, 0.92);

  let blink: ((open: number) => void) | null = null;
  if (artisan) {
    // Seat the whole assembly in the orbit without flattening it during a blink.
    const orbit = new THREE.Group();
    orbit.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rightAxis, eyeUp, eyeForward));
    if (r4) orbit.scale.set(1.10, 1.01, 0.72);
    else if (r3) orbit.scale.set(1.13, 1.02, 0.76);
    else if (tranMon) orbit.scale.set(1.09, 1.08, 0.78);
    else orbit.scale.set(1.05, 1, 0.72);
    const local = new THREE.Group();
    local.quaternion.copy(orbit.quaternion).invert();
    eyeGroup.add(orbit);
    orbit.add(local);
    local.add(gazeGroup);
    blink = makeBlinkLids(local, eyeForward, eyeUp);
  }
  return { eyeGroup, gazeGroup, blink, baseY: eyeGroup.position.y };
}

type BrowRig = { browGroup: THREE.Group; browPivot: THREE.Vector3; browFwd: THREE.Vector3; side: 1 | -1 };

// =============================================================================
// 2.3 CHISELED-BEVEL VIETNAMESE FOLK BAS-RELIEFS & SERENE SMILE
// =============================================================================
function makeCarvedBrowScroll(side: 1 | -1, root: THREE.Group): BrowRig {
  const browData = anchors.brows[String(side) as '1' | '-1'];
  const browRef = new THREE.Vector3(0.72, 0.20, side * 0.66).normalize();

  const liftHit = (d: AnchorHitData, liftPx: number) => {
    const h = hitFromData(d);
    return h.pos.clone().addScaledVector(h.normal, liftPx / SCALE);
  };

  const midArch = browData.archHits[Math.floor(browData.archHits.length / 2)];
  const browPivot = liftHit(midArch, 0.52);
  const browGroup = new THREE.Group();
  browGroup.position.copy(browPivot);
  root.add(browGroup);
  const browInner = new THREE.Group();
  browInner.position.copy(browPivot).negate();
  browGroup.add(browInner);

  const p0 = liftHit(browData.archHits[0], 0.52);
  const p1 = liftHit(browData.archHits[1], 0.52);
  const innerHit = hitFromData(browData.innerHit);
  const nIn = innerHit.normal.clone().lerp(browRef, 0.45).normalize();
  const tang0 = p1.clone().sub(p0).addScaledVector(nIn, -p1.clone().sub(p0).dot(nIn)).normalize();
  const upIn = new THREE.Vector3().crossVectors(nIn, tang0).normalize();
  if (upIn.y < 0) upIn.negate();

  const pts: THREE.Vector3[] = [];
  const spiralSteps = 12;
  const rEnd = 1.65 / SCALE;
  const spiralCentre = p0.clone().addScaledVector(upIn, rEnd);
  for (let k = 0; k <= spiralSteps; k++) {
    const u = k / spiralSteps;
    const theta = -Math.PI * 2.80 + u * Math.PI * 2.30;
    const r = rEnd * (0.24 + 0.76 * Math.pow(u, 0.85));
    const lift = (-0.05 + 0.15 * (1 - u)) / SCALE;
    pts.push(
      spiralCentre
        .clone()
        .addScaledVector(tang0, Math.cos(theta) * r)
        .addScaledVector(upIn, Math.sin(theta) * r)
        .addScaledVector(nIn, lift),
    );
  }

  const archSteps = browData.archHits.length - 1;
  for (let i = 1; i <= archSteps; i++) {
    const t = i / archSteps;
    const surfLift = 0.52 + 0.14 * Math.sin(t * Math.PI * 0.85) - 0.10 * Math.pow(t, 2.0);
    pts.push(liftHit(browData.archHits[i], surfLift));
  }

  const endPt = pts[pts.length - 1];
  const prevPt = pts[pts.length - 2];
  const outerHit = hitFromData(browData.outerHit);
  const nOut = outerHit.normal.clone().lerp(browRef, 0.35).normalize();
  const tangOut = endPt.clone().sub(prevPt).addScaledVector(nOut, -endPt.clone().sub(prevPt).dot(nOut)).normalize();
  const upOut = new THREE.Vector3().crossVectors(nOut, tangOut).normalize();
  if (upOut.y < 0) upOut.negate();

  const curlR = (r3 ? 1.65 : 2.35) / SCALE;
  const curlCentre = endPt.clone().addScaledVector(upOut, curlR);
  for (let k = 1; k <= (r4 ? 1 : r3 ? 3 : 6); k++) {
    const u = k / 6;
    const theta = -Math.PI * 0.5 + u * Math.PI * 1.45;
    const r = curlR * (1 - 0.54 * u);
    pts.push(
      curlCentre
        .clone()
        .addScaledVector(tangOut, Math.cos(theta) * r)
        .addScaledVector(upOut, Math.sin(theta) * r)
        .addScaledVector(nOut, ((r3 ? 2.8 : -0.36) * u * u) / SCALE),
    );
  }

  const widthAt = (t: number) => {
    if (t < 0.28) {
      const u = t / 0.28;
      return (0.94 + 1.50 * smooth(u)) / SCALE;
    }
    const u = (t - 0.28) / 0.72;
    return (2.44 * (1 - 0.56 * Math.pow(u, 1.08)) + 0.26 * Math.sin(u * Math.PI)) / SCALE;
  };
  const depthAt = (t: number) => widthAt(t) * (r3 ? 0.76 : 0.84);

  if (r3) {
    // Seat the scroll on a rounded gold lip that follows the brow when it lifts.
    const bed = browData.archHits.map((d, i) => {
      const t = i / archSteps;
      const p = liftHit(d, -0.98);
      p.y -= (0.23 + 0.34 * Math.sin(t * Math.PI)) / SCALE;
      return p;
    });
    const lip = (t: number) => (0.27 + 2.52 * Math.sin(Math.PI * t) ** 0.68) / SCALE;
    const geo = sculptedFlameGeometry(bed, lip, t => lip(t) * 0.69, {
      tubularSegments: 40, radialSegments: 12, ridge: 0.065, reference: browRef,
    });
    browInner.add(new THREE.Mesh(attachZeroBodyColorAttr(geo, 1), matBodySocket));
  }

  addChiseledRelief(browInner, pts, widthAt, depthAt, {
    material: matOrnamentCool,
    tubularSegments: 76,
    renderOrder: 2,
    reference: browRef,
    keelScale: 1.08,
  });

  // Crisp nestled upper wave-scroll crest (t = 0.22..0.80) tucked onto the upper brow edge
  const lobePts: THREE.Vector3[] = browData.lobeHits.map((d, i) => {
    const u = i / (browData.lobeHits.length - 1);
    if (r3) {
      const at = browData.archHits[Math.round((0.20 + 0.69 * u) * archSteps)];
      const p = liftHit(at, 0.52);
      p.y += (0.83 + 1.41 * Math.sin(Math.PI * u)) / SCALE;
      return p;
    }
    return liftHit(d, 0.52 + 0.24 * Math.sin(u * Math.PI));
  });
  const lobeW = (u: number) => (0.38 + 1.18 * Math.sin(u * Math.PI)) / SCALE;
  addChiseledRelief(browInner, lobePts, lobeW, (u) => lobeW(u) * 0.86, {
    material: matOrnamentCool,
    tubularSegments: 36,
    renderOrder: 2,
    reference: browRef,
    keelScale: 1.06,
  });

  return { browGroup, browPivot, browFwd: browRef, side };
}

// Chiseled-bevel antique-jade nostril-wing volutes hugging the upper-outer rim
// of the broad gilded Nghê nose wings (locked to exact probed SDF anchors)
function makeNoseBridgeScrolls(side: 1 | -1, root: THREE.Group) {
  const hits = anchors.noseScrolls[String(side) as '1' | '-1'];
  const pts = hits.map((d) => {
    const h = hitFromData(d);
    return h.pos.clone().addScaledVector(h.normal, 0.25 / SCALE);
  });
  const widthAt = (t: number) => {
    if (t < 0.52) {
      const u = t / 0.52;
      return (0.36 + 0.48 * smooth(u)) / SCALE;
    }
    const u = (t - 0.52) / 0.48;
    return (0.84 * (1 - 0.68 * Math.pow(u, 1.15)) + 0.08) / SCALE;
  };
  addChiseledRelief(root, pts, widthAt, (t) => widthAt(t) * 0.72, {
    material: matOrnamentCool,
    tubularSegments: 48,
    renderOrder: 2,
    reference: new THREE.Vector3(0.74, 0.26, side * 0.62).normalize(),
    keelScale: 1.02,
  });
}

// Vertical philtrum groove (nhân trung) connecting the lower nose septum cleft
// cleanly down to the calm closed Vietnamese smile peak.
function makePhiltrumGroove(root: THREE.Group) {
  const philtrumPts = anchors.philtrum.map((d, i) => {
    const t = i / (anchors.philtrum.length - 1);
    const h = hitFromData(d);
    const lift = (0.32 - (tranMon ? 0.57 : 0.04) * Math.sin(t * Math.PI)) / SCALE;
    return h.pos.clone().addScaledVector(h.normal, lift);
  });
  addSculptedFlame(
    root,
    philtrumPts,
    (t) => (0.36 - 0.06 * t) / SCALE,
    () => 0.28 / SCALE,
    {
      material: matEye,
      ridge: 0.06,
      tubularSegments: 20,
      radialSegments: 8,
      renderOrder: 4,
      reference: new THREE.Vector3(1, 0, 0),
    },
  );
}

type MouthRig = { mouthGroup: THREE.Group; mouthCenter: THREE.Vector3; mesh: THREE.Mesh };

// Calm, composed, assured closed Vietnamese Nghê cười smile (maxAz = 48° on broader muzzle)
function makeUnifiedMouth(root: THREE.Group): MouthRig {
  const pts = anchors.mouth.map((d) => {
    const h = hitFromData(d);
    const lift = (r4 ? -0.28 : 0.50) / SCALE;
    return h.pos.clone().addScaledVector(h.normal, lift);
  });

  const mouthCenter = pts[Math.floor(pts.length / 2)].clone();
  const mouthGroup = new THREE.Group();
  mouthGroup.position.copy(mouthCenter);
  root.add(mouthGroup);
  const mouthInner = new THREE.Group();
  mouthInner.position.copy(mouthCenter).negate();
  mouthGroup.add(mouthInner);

  const taper = (t: number) => {
    const u = Math.abs(t * 2 - 1);
    return Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.55);
  };
  const radialHalfW = (t: number) => (0.46 * taper(t) + 0.13) / SCALE;
  const verticalHalfH = (t: number) => ((tranMon ? 0.64 : 0.84) * taper(t) + 0.16) / SCALE;

  const geometry = sculptedFlameGeometry(pts, radialHalfW, verticalHalfH, {
    tubularSegments: 72,
    radialSegments: 10,
    ridge: 0.04,
    reference: new THREE.Vector3(0, 1, 0),
  });
  const mesh = new THREE.Mesh(geometry, matEye);
  if (r4 && clay) mesh.visible = false;
  mesh.renderOrder = 5;
  mouthInner.add(mesh);
  return { mouthGroup, mouthCenter, mesh };
}

type FangsRig = { fangsGroup: THREE.Group; fangsCenter: THREE.Vector3 };

// Subtle, small rounded ivory tips peeking softly beneath the calm smile
function makeUnifiedFangs(root: THREE.Group): FangsRig {
  const hL = hitFromData(anchors.fangs['1'][1]);
  const hR = hitFromData(anchors.fangs['-1'][1]);
  const fangsCenter = hL.pos.clone().add(hR.pos).multiplyScalar(0.5);
  const fangsGroup = new THREE.Group();
  fangsGroup.position.copy(fangsCenter);
  root.add(fangsGroup);
  const fangsInner = new THREE.Group();
  fangsInner.position.copy(fangsCenter).negate();
  fangsGroup.add(fangsInner);

  for (const side of [1, -1] as const) {
    const [d0, d1, d2] = anchors.fangs[String(side) as '1' | '-1'];
    const h0 = hitFromData(d0);
    const h1 = hitFromData(d1);
    const h2 = hitFromData(d2);

    const pts = [
      h0.pos.clone().addScaledVector(h0.normal, 0.24 / SCALE),
      h1.pos.clone().addScaledVector(h1.normal, 0.54 / SCALE),
      h2.pos.clone().addScaledVector(h2.normal, 0.48 / SCALE),
    ];

    const widthAt = (t: number) => (0.64 * (1 - 0.45 * Math.pow(t, 1.8)) + 0.20) / SCALE;
    const depthAt = (t: number) => widthAt(t) * 0.85;

    addSculptedFlame(fangsInner, pts, widthAt, depthAt, {
      material: matPearl,
      ridge: 0.02,
      tubularSegments: 16,
      radialSegments: 10,
      renderOrder: 5,
      reference: h1.normal,
    });
  }
  return { fangsGroup, fangsCenter };
}

type BarkMouthRig = {
  barkMouthGroup: THREE.Group;
  lowerLipMesh: THREE.Mesh;
  mouthCavityMesh: THREE.Mesh;
  tongueMesh: THREE.Mesh;
  barkFangsGroup: THREE.Group;
};

// Articulated barking mouth assembly (lower lip rim, recessed warm oxblood cavity,
// sculpted rose-coral tongue, and gleaming upper ivory canine tips).
// Hidden when uJawOpen < 0.02 / 0.03 / 0.05 so the closed calm smile stays 100% pristine.
function makeBarkMouthRig(root: THREE.Group): BarkMouthRig {
  const barkMouthGroup = new THREE.Group();
  barkMouthGroup.visible = false;
  root.add(barkMouthGroup);

  const lipPts = anchors.mouth.map((d) => {
    const h = hitFromData(d);
    return h.pos.clone().addScaledVector(h.normal, 0.54 / SCALE);
  });
  const lipTaper = (t: number) => {
    const u = Math.abs(t * 2 - 1);
    return Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.55);
  };
  const lowerLipGeo = sculptedFlameGeometry(
    lipPts,
    (t) => (0.40 * lipTaper(t) + 0.12) / SCALE,
    (t) => (0.74 * lipTaper(t) + 0.14) / SCALE,
    {
      tubularSegments: 72,
      radialSegments: 10,
      ridge: 0.04,
      reference: new THREE.Vector3(0, 1, 0),
    },
  );
  const lowerLipMesh = new THREE.Mesh(lowerLipGeo, matLowerLip);
  lowerLipMesh.renderOrder = 5;
  lowerLipMesh.frustumCulled = false;
  barkMouthGroup.add(lowerLipMesh);

  // Curved inner mouth cavity spanning upper-to-lower lip
  const cavityRimPts = anchors.mouth.map((d) => {
    const h = hitFromData(d);
    return h.pos.clone().addScaledVector(h.normal, 0.42 / SCALE);
  });
  const cavityNormPts = anchors.mouth.map((d) => hitFromData(d).normal.clone());
  const posCurve = new THREE.CatmullRomCurve3(cavityRimPts, false, 'centripetal');
  const normCurve = new THREE.CatmullRomCurve3(cavityNormPts, false, 'centripetal');
  const uSegs = 28;
  const vSegs = 8;
  const cavPositions: number[] = [];
  const cavUvs: number[] = [];
  const cavIndices: number[] = [];
  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs;
    const recess = Math.sin(v * Math.PI) * (-0.06 / SCALE);
    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const p = posCurve.getPoint(u);
      const n = normCurve.getPoint(u).normalize();
      p.addScaledVector(n, recess);
      cavPositions.push(p.x, p.y, p.z);
      cavUvs.push(u, v);
    }
  }
  const cavRing = uSegs + 1;
  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * cavRing + i;
      const b = a + 1;
      const c = (j + 1) * cavRing + i + 1;
      const d = (j + 1) * cavRing + i;
      cavIndices.push(a, d, b, b, d, c);
    }
  }
  const cavityGeo = new THREE.BufferGeometry();
  cavityGeo.setAttribute('position', new THREE.Float32BufferAttribute(cavPositions, 3));
  cavityGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cavUvs, 2));
  cavityGeo.setIndex(cavIndices);
  cavityGeo.computeVertexNormals();
  const mouthCavityMesh = new THREE.Mesh(cavityGeo, matMouthInterior);
  mouthCavityMesh.renderOrder = 3;
  mouthCavityMesh.frustumCulled = false;
  barkMouthGroup.add(mouthCavityMesh);

  // True 3D sculpted coral-vermilion tongue curving out from the deep 3D throat over the lower jaw
  const tonguePts = [
    new THREE.Vector3(0.772, 0.628, 0),
    new THREE.Vector3(0.798, 0.640, 0),
    new THREE.Vector3(0.824, 0.646, 0),
    new THREE.Vector3(0.844, 0.643, 0),
    new THREE.Vector3(0.854, 0.635, 0),
  ];
  const tongueGeo = sculptedFlameGeometry(
    tonguePts,
    (t) => (4.2 * Math.sin(Math.pow(t, 0.58) * Math.PI * 0.86) + 1.15 * (1 - t)) / SCALE,
    (t) => (1.72 * Math.sin(Math.pow(t, 0.48) * Math.PI * 0.88) + 0.45 * (1 - t)) / SCALE,
    {
      tubularSegments: 28,
      radialSegments: 16,
      ridge: -0.07,
      reference: new THREE.Vector3(0, 1, 0),
      tipExtend: 0.78 / SCALE,
    },
  );
  const tongueMesh = new THREE.Mesh(tongueGeo, matTongue);
  tongueMesh.renderOrder = 4;
  tongueMesh.frustumCulled = false;
  barkMouthGroup.add(tongueMesh);

  // Full 3D horseshoe gum arches + chunky 3D sculpted antique-ivory Khuyển Nghê dentition
  // Seated genuinely INSIDE the 8.5px-deep recessed 3D mouth cavity (not pasted 2D on the surface!)
  const barkFangsGroup = new THREE.Group();
  barkFangsGroup.visible = false;
  barkMouthGroup.add(barkFangsGroup);

  // Sculpted 3D horseshoe upper & lower gum ridges (recessed cleanly inside the lip rim)
  const buildGumArch = (isLower: boolean) => {
    const gumPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = 0.22 + (0.56 * i) / 16;
      const p = posCurve.getPoint(u);
      const n = normCurve.getPoint(u).normalize();
      const recessPx = isLower ? -1.45 : -1.10;
      const yShiftPx = isLower ? 0.35 : -0.35;
      gumPts.push(p.clone().addScaledVector(n, recessPx / SCALE).add(new THREE.Vector3(0, yShiftPx / SCALE, 0)));
    }
    const gumGeo = sculptedFlameGeometry(
      gumPts,
      (t) => (1.10 * Math.sin(t * Math.PI * 0.88 + 0.18) + 0.35) / SCALE,
      (t) => (1.05 * Math.sin(t * Math.PI * 0.88 + 0.18) + 0.35) / SCALE,
      {
        tubularSegments: 32,
        radialSegments: 12,
        ridge: 0.02,
        reference: new THREE.Vector3(0, 1, 0),
      },
    );
    const gumMesh = new THREE.Mesh(gumGeo, isLower ? matLowerGum : matUpperGum);
    gumMesh.renderOrder = 4;
    gumMesh.frustumCulled = false;
    barkFangsGroup.add(gumMesh);
  };
  buildGumArch(false);
  buildGumArch(true);

  const addTooth3D = (
    u: number,
    isLower: boolean,
    heightPx: number,
    widthPx: number,
    depthPx: number,
    tipTaper: number,
    recessPx: number,
    curveInPx: number,
  ) => {
    const p = posCurve.getPoint(u);
    const n = normCurve.getPoint(u).normalize();
    const dirY = isLower ? 1 : -1;
    const rootY = isLower ? 0.20 : -0.25;
    // Root embedded inside the 3D horseshoe gum arch, curving out slightly then gently inward at crown tip
    const pts = [
      p.clone().addScaledVector(n, recessPx / SCALE).add(new THREE.Vector3(0, rootY / SCALE, 0)),
      p.clone().addScaledVector(n, (recessPx + 0.32) / SCALE).add(new THREE.Vector3(0, (rootY + dirY * heightPx * 0.48) / SCALE, 0)),
      p.clone().addScaledVector(n, (recessPx - curveInPx) / SCALE).add(new THREE.Vector3(0, (rootY + dirY * heightPx) / SCALE, 0)),
    ];
    const widthAt = (t: number) => (widthPx * (1 - tipTaper * Math.pow(t, 1.70))) / SCALE;
    const depthAt = (t: number) => (depthPx * (1 - Math.min(0.74, tipTaper + 0.12) * Math.pow(t, 1.55))) / SCALE;
    const geo = sculptedFlameGeometry(pts, widthAt, depthAt, {
      tubularSegments: 14,
      radialSegments: 14,
      ridge: 0.04,
      reference: n,
      tipExtend: (tipTaper > 0.45 ? 0.42 : 0.28) / SCALE,
    });
    const mesh = new THREE.Mesh(geo, isLower ? matLowerTeeth : matUpperTeeth);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    barkFangsGroup.add(mesh);
  };

  // Upper 4 chunky 3D carved-ivory incisors (recessed cleanly inside upper lip, full 3D depth)
  for (const u of [0.432, 0.478, 0.522, 0.568]) {
    addTooth3D(u, false, 1.72, 1.04, 0.92, 0.16, -0.68, 0.16);
  }
  // Upper 2 bold 3D sculpted curved antique-ivory canines (true round conical volume from all angles)
  for (const u of [0.345, 0.655]) {
    addTooth3D(u, false, 3.35, 1.18, 1.14, 0.60, -0.62, 0.34);
  }
  // Upper 2 deeper 3D side premolars tucked inside the 3D cheek vault (visible in 3/4 & profile!)
  for (const u of [0.258, 0.742]) {
    addTooth3D(u, false, 1.75, 0.92, 0.86, 0.46, -0.95, 0.18);
  }
  // Lower 2 chunky 3D interlocking canines emerging from the lower 3D gum arch around the tongue
  for (const u of [0.378, 0.622]) {
    addTooth3D(u, true, 2.35, 0.96, 0.92, 0.56, -0.98, 0.26);
  }
  // Lower 2 subtle deeper 3D side premolars for authentic 3D jaw depth in side-3/4 views
  for (const u of [0.295, 0.705]) {
    addTooth3D(u, true, 1.25, 0.78, 0.72, 0.44, -1.20, 0.14);
  }

  return { barkMouthGroup, lowerLipMesh, mouthCavityMesh, tongueMesh, barkFangsGroup };
}

// Plump carved Buddhist snail-curl points in local tangent space [a, b, lift] (drawing px)
function plumpManeCurlPoints(size: number, handed: 1 | -1, seed: number): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const s = smooth(t);
    const a = handed * size * (-0.18 + 0.56 * s);
    const b = size * (-0.48 + 0.52 * t);
    const lift = -3.4 + 3.6 * Math.pow(s, 1.35);
    pts.push([a, b, lift]);
  }
  const cx = -handed * size * 0.10;
  const cy = size * 0.04;
  const start = handed > 0 ? 0 : Math.PI;
  const turns = 1.32;
  for (let i = 1; i <= 28; i++) {
    const t = i / 28;
    const theta = start + handed * turns * Math.PI * 2 * t;
    const radius = size * (0.48 * (1 - t) + 0.06 * t) * (1 + 0.04 * Math.sin(theta * 1.7 + seed));
    const lift = 0.25 + 0.65 * Math.sin(t * Math.PI * 0.85);
    pts.push([cx + Math.cos(theta) * radius, cy + Math.sin(theta) * radius, lift]);
  }
  const whorl = pts.slice(8);
  const meanA = whorl.reduce((sum, p) => sum + p[0], 0) / whorl.length;
  const meanB = whorl.reduce((sum, p) => sum + p[1], 0) / whorl.length;
  return pts.map(([a, b, lift]) => [a - meanA, b - meanB, lift] as [number, number, number]);
}

// Chiseled-bevel carved Buddhist snail lock seated flush onto the gold surface
function makeSurfaceManeLock(
  root: THREE.Group,
  anchorPos: THREE.Vector3,
  outNormal: THREE.Vector3,
  size: number,
  handed: 1 | -1,
  roll: number,
  seed: number,
) {
  const n = outNormal.clone().normalize();
  const down = new THREE.Vector3(0, -1, 0);
  down.addScaledVector(n, -down.dot(n));
  if (down.lengthSq() < 0.01) down.set(0, 0, 1).addScaledVector(n, -n.z);
  down.normalize();
  const right = new THREE.Vector3().crossVectors(down, n).normalize();
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  const local = plumpManeCurlPoints(size, handed, seed);
  const pts = local.map(([a0, b0, lift]) => {
    const a = a0 * cr - b0 * sr;
    const b = a0 * sr + b0 * cr;
    return anchorPos
      .clone()
      .addScaledVector(right, a / SCALE)
      .addScaledVector(down, b / SCALE)
      .addScaledVector(n, lift / SCALE);
  });

  const widthAt = (t: number) => {
    const startTaper = t < 0.14 ? 0.15 + 0.85 * smooth(t / 0.14) : 1.0;
    return (size * (0.184 - 0.076 * t) * startTaper * (1 + 0.04 * Math.sin(t * Math.PI * 2 + seed))) / SCALE;
  };
  return addChiseledRelief(root, pts, widthAt, (t) => widthAt(t) * 0.82, {
    material: matOrnamentCool,
    tubularSegments: 64,
    renderOrder: 0,
    reference: n,
    keelScale: 1.06,
  });
}

function makeMuzzleHairs(root: THREE.Group, side: 1 | -1) {
  const roots = [
    [0.843, 0.704, 0.132, 0.032],
    [0.828, 0.682, 0.155, 0.047],
    [0.818, 0.710, 0.171, 0.039],
  ];
  for (const [x, y, z, span] of roots) {
    const points = [
      new THREE.Vector3(x - 0.004, y, side * z),
      new THREE.Vector3(x + 0.009, y + 0.002, side * (z + span * 0.32)),
      new THREE.Vector3(x + 0.014, y - 0.002, side * (z + span * 0.7)),
      new THREE.Vector3(x + 0.016, y - 0.007, side * (z + span)),
    ];
    const width = (t: number) => (0.086 - 0.081 * t) / SCALE;
    addSculptedFlame(root, points, width, width, {
      material: matClaw, tubularSegments: 12, radialSegments: 5, ridge: 0,
      reference: new THREE.Vector3(0, 1, 0),
    });
  }
}

function makeCheekCloud(root: THREE.Group, side: 1 | -1) {
  // Sampled along the seated mesh from the ear fold to the cheek, mirrored across Z.
  const points = [
    [0.18, 0.805, 0.309], [0.23, 0.773, 0.349], [0.30, 0.761, 0.354],
    [0.37, 0.746, 0.348], [0.417, 0.707, 0.334], [0.423, 0.661, 0.329],
    [0.395, 0.623, 0.329], [0.342, 0.609, 0.337], [0.303, 0.639, 0.353],
    [0.308, 0.681, 0.363], [0.341, 0.699, 0.361], [0.37, 0.684, 0.348],
    [0.364, 0.656, 0.342], [0.347, 0.655, 0.345],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, side * z));
  if (artisan) {
    points[0].set(0.168, 0.798, side * 0.322);
    points[1].z = side * 0.354;
    points[2].z = side * 0.359;
    for (const p of points.slice(3)) p.z -= side * 0.003;
  }
  const width = (t: number) => (0.24 + (artisan ? 1.65 : 1.90) * Math.pow(Math.sin(t * Math.PI), 0.75)) / SCALE;
  addChiseledRelief(root, points, width, (t) => width(t) * 0.78, {
    material: matOrnamentCool,
    reference: new THREE.Vector3(0.22, 0, side),
    tubularSegments: 80,
  });
}

// Continuous deeply-fluted carved jade nape hair-mantle hugging the back of the skull
// with buried top/side borders and 5 plump Phật ốc snail curls emerging from its scalloped hem
function makeContinuousNapeMantle(root: THREE.Group) {
  type SurfaceSample = { pos: THREE.Vector3; normal: THREE.Vector3 };
  const smoothstep = (a: number, b: number, x: number) =>
    smooth(Math.max(0, Math.min(1, (x - a) / (b - a))));

  const arcLerpHit = (aData: AnchorHitData, bData: AnchorHitData, t: number, sagittaPx: number): SurfaceSample => {
    const a = hitFromData(aData);
    const b = hitFromData(bData);
    const normal = a.normal.clone().lerp(b.normal, t).normalize();
    const pos = a.pos
      .clone()
      .lerp(b.pos, t)
      .addScaledVector(normal, (4 * t * (1 - t) * sagittaPx) / SCALE);
    return { pos, normal };
  };

  const tangentStepHit = (
    h: SurfaceSample,
    dir: THREE.Vector3,
    stepPx: number,
    tuckPx = 0,
  ): SurfaceSample => {
    const n = h.normal.clone().normalize();
    const tDir = dir.clone().addScaledVector(n, -dir.dot(n));
    if (tDir.lengthSq() < 1e-4) tDir.set(0, -1, 0);
    tDir.normalize();
    const pos = h.pos
      .clone()
      .addScaledVector(tDir, stepPx / SCALE)
      .addScaledVector(n, -tuckPx / SCALE);
    const normal = n.clone().addScaledVector(tDir, (stepPx / 28) * 0.45).normalize();
    return { pos, normal };
  };

  const t0 = anchors.napeCurls.tiers[0]; // [z=0, +12, -12, +23, -23]
  const t1 = anchors.napeCurls.tiers[1]; // [z=0, +11, -11, +22, -22]
  const t2 = anchors.napeCurls.tiers[2]; // [z=0, +10, -10, +19, -19]

  const midTempleHit = (side: 1 | -1): AnchorHitData => {
    const tc = anchors.templeCurls[String(side) as '1' | '-1'];
    const s = arcLerpHit(tc[0], tc[1], 0.5, 0.8);
    return { pos: [s.pos.x, s.pos.y, s.pos.z], normal: [s.normal.x, s.normal.y, s.normal.z] };
  };

  // 5 rows (top occiput y≈66 -> lower scalloped hem y≈107, clearing red collar y=115)
  // × 5 symmetric columns (u = -1, -0.5, 0, +0.5, +1)
  const row0: SurfaceSample[] = [
    tangentStepHit(hitFromData(t0[4]), new THREE.Vector3(-0.10, 0.96, 0.24), 7.5, 1.1),
    arcLerpHit(anchors.crown.rearMinus1, t0[2], 0.56, 2.0),
    hitFromData(anchors.crown.crestSpine[6]),
    arcLerpHit(anchors.crown.rear1, t0[1], 0.56, 2.0),
    tangentStepHit(hitFromData(t0[3]), new THREE.Vector3(-0.10, 0.96, -0.24), 7.5, 1.1),
  ];
  const row1: SurfaceSample[] = [
    tangentStepHit(hitFromData(t0[4]), new THREE.Vector3(0.35, -0.05, -0.94), 2.4, 0.4),
    hitFromData(t0[2]),
    hitFromData(t0[0]),
    hitFromData(t0[1]),
    tangentStepHit(hitFromData(t0[3]), new THREE.Vector3(0.35, -0.05, 0.94), 2.4, 0.4),
  ];
  const row2: SurfaceSample[] = [
    arcLerpHit(t1[4], midTempleHit(-1), 0.42, 0.7),
    hitFromData(t1[2]),
    hitFromData(t1[0]),
    hitFromData(t1[1]),
    arcLerpHit(t1[3], midTempleHit(1), 0.42, 0.7),
  ];
  const row3: SurfaceSample[] = [
    arcLerpHit(t2[4], anchors.templeCurls['-1'][2], 0.50, 0.6),
    hitFromData(t2[2]),
    hitFromData(t2[0]),
    hitFromData(t2[1]),
    arcLerpHit(t2[3], anchors.templeCurls['1'][2], 0.50, 0.6),
  ];
  const row4: SurfaceSample[] = row3.map((s) =>
    tangentStepHit(s, new THREE.Vector3(0.15, -1.0, 0), 2.8, 0.45),
  );
  const gridRows = [row0, row1, row2, row3, row4];

  const colCurves = [0, 1, 2, 3, 4].map((c) => {
    const pts = gridRows.map((r) => r[c].pos);
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const arcFrac = [0];
    let total = 0;
    for (let r = 1; r < pts.length; r++) {
      total += pts[r].distanceTo(pts[r - 1]);
      arcFrac.push(total);
    }
    const vMarks = arcFrac.map((d) => d / Math.max(total, 1e-6));
    const sampleNormal = (v: number) => {
      for (let r = 0; r < vMarks.length - 1; r++) {
        if (v <= vMarks[r + 1] || r === vMarks.length - 2) {
          const span = Math.max(vMarks[r + 1] - vMarks[r], 1e-6);
          const lt = Math.max(0, Math.min(1, (v - vMarks[r]) / span));
          return gridRows[r][c].normal.clone().lerp(gridRows[r + 1][c].normal, lt).normalize();
        }
      }
      return gridRows[4][c].normal.clone();
    };
    return { curve, sampleNormal };
  });

  const sampleMantleBase = (u: number, v: number): SurfaceSample => {
    const tu = (u + 1) * 0.5;
    const rowSamples = colCurves.map((cc) => ({
      pos: cc.curve.getPoint(v),
      normal: cc.sampleNormal(v),
    }));
    const rowCurve = new THREE.CatmullRomCurve3(
      rowSamples.map((s) => s.pos),
      false,
      'centripetal',
    );
    const pos = rowCurve.getPoint(tu);
    const uScaled = tu * 4;
    const i0 = Math.min(3, Math.floor(uScaled));
    const lt = uScaled - i0;
    const normal = rowSamples[i0].normal.clone().lerp(rowSamples[i0 + 1].normal, lt).normalize();
    return { pos, normal };
  };

  const nu = 88;
  const nv = 34;
  const stride = nu + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const baseNormals: THREE.Vector3[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const edgeBot = 1.0 - smoothstep(0.84, 1.0, v);
    for (let iu = 0; iu <= nu; iu++) {
      const tu = iu / nu;
      const u = -1 + 2 * tu;
      const au = Math.abs(u);
      // Graceful arched lotus-cape top contour (high behind crown crest, curving down behind ears)
      const topStart = 0.30 * u * u;
      const edgeTop = smoothstep(topStart, topStart + 0.28, v);
      const sideLimit = 0.72 + 0.26 * Math.sin(v * Math.PI * 0.85);
      const edgeSide = 1.0 - smoothstep(sideLimit * 0.70, sideLimit, au);
      const edgeEnv = edgeTop * edgeSide * edgeBot;

      const { pos: basePos, normal: baseN } = sampleMantleBase(u, v);

      // Gentle 5-lobe scalloped lower hem aligned with the 5 lower Phật ốc curls
      const downTan = new THREE.Vector3(0, -1, 0).addScaledVector(baseN, baseN.y);
      if (downTan.lengthSq() > 1e-4) downTan.normalize();
      const scallopDrop =
        1.15 *
        (0.5 + 0.5 * Math.cos(u * Math.PI * 4.5)) *
        smoothstep(0.58, 1.0, v) *
        edgeSide;

      // 5 broad, organically fanning S-wave hair locks + fine secondary hand-carved striations
      const uFan = u * (0.76 + 0.28 * v);
      const waveShear = 0.90 * Math.sin(v * Math.PI * 1.35) * Math.tanh(u * 2.8);
      const flutePhase = uFan * Math.PI * 5.0 + waveShear;
      const fineStriation = 0.22 * Math.cos(uFan * Math.PI * 20.0 + waveShear);
      const fluteRelief = (1.15 * Math.pow(0.5 + 0.5 * Math.cos(flutePhase), 0.78) - 0.38 + fineStriation) * edgeEnv;
      const baseLift = -1.6 + 3.4 * edgeEnv;
      const totalLiftPx = baseLift + fluteRelief;

      const p = basePos
        .clone()
        .addScaledVector(downTan, scallopDrop / SCALE)
        .addScaledVector(baseN, totalLiftPx / SCALE);

      positions.push(p.x, p.y, p.z);
      uvs.push(tu, v);
      baseNormals.push(baseN);
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = iv * stride + (iu + 1);
      const d = (iv + 1) * stride + (iu + 1);
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const normAttr = geometry.getAttribute('normal');
  for (let i = 0; i < normAttr.count; i++) {
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
      const bn = baseNormals[i];
      normAttr.setXYZ(i, bn.x, bn.y, bn.z);
    }
  }

  const mantleMesh = new THREE.Mesh(geometry, matOrnamentCool);
  mantleMesh.renderOrder = 0;
  root.add(mantleMesh);

  // Carved Phật ốc snail whorls emerging organically out of the arched jade hair mantle:
  // 3 mid-mantle relief whorls + 5 plump nestled lower-hem curls (zero floating letters).
  const hemCurls: [number, number, number, 1 | -1, number][] = [
    [0.0, 0.48, 10.8, -1, 255],
    [0.50, 0.54, 10.4, 1, 256],
    [-0.50, 0.54, 10.4, -1, 257],
    [0.0, 0.84, 11.8, 1, 260],
    [0.44, 0.84, 11.4, -1, 261],
    [-0.44, 0.84, 11.4, 1, 262],
    [0.82, 0.82, 10.2, -1, 263],
    [-0.82, 0.82, 10.2, 1, 264],
  ];
  for (const [uCurl, vCurl, curlSize, handed, seed] of hemCurls) {
    const { pos, normal } = sampleMantleBase(uCurl, vCurl);
    const targetN = new THREE.Vector3(-0.92, vCurl > 0.65 ? -0.16 : 0.06, uCurl * 0.55).normalize();
    const outN = normal.clone().lerp(targetN, 0.28).normalize();
    makeSurfaceManeLock(
      root,
      pos.clone().addScaledVector(outN, 1.35 / SCALE),
      outN,
      curlSize,
      handed,
      uCurl * 0.16,
      seed,
    );
  }
}

// Chiseled-bevel carved 3D jade ruyi scroll hugging the curved outer flank of the red tail plume
function makeRuyiFlankScroll(
  tailGroup: THREE.Group,
  tailPivot: THREE.Vector3,
  config: {
    side: number;
    stemStart: [number, number, number];
    centerX: number;
    centerY: number;
    baseZ: number;
    bowZ: number;
    outerRadius: number;
    turns: number;
    radiusAt: (t: number) => number;
    depthScale: number;
    tubularSegments: number;
  },
) {
  const { side, centerX, centerY, baseZ, bowZ, outerRadius, turns } = config;
  const tp = (x: number, y: number, z: number) => worldPoint(x, y, z).sub(tailPivot);
  const theta0 = 1.78;
  // Clean single continuous Archimedean spiral riding cleanly on the outer flank of the red flame (zero buried/re-emerging specks!)
  const pts: THREE.Vector3[] = [];
  const totalSteps = 34;
  for (let i = 0; i <= totalSteps; i++) {
    const u = i / totalSteps;
    const theta = theta0 - u * turns * Math.PI * 2;
    const r = outerRadius * (1 - 0.84 * u);
    const x = centerX + Math.cos(theta) * r;
    const y = centerY + Math.sin(theta) * r;
    const z = side * (baseZ + 0.85 + bowZ * Math.sin(u * Math.PI * 0.85) - (x - centerX) * 0.14);
    pts.push(tp(x, y, z));
  }
  const taperedR = (t: number) => config.radiusAt(t) * (0.18 + 0.82 * smooth(Math.min(1, t / 0.14)));
  addTaperedContourTube(tailGroup, pts, taperedR, {
    material: matOrnamentCool,
    depthScale: 0.86,
    tubularSegments: config.tubularSegments,
    radialSegments: 12,
    renderOrder: 1,
    reference: new THREE.Vector3(0, 0, side),
  });
}

function makeFlameTipFinial(
  tailGroup: THREE.Group,
  prevPt: THREE.Vector3,
  endPt: THREE.Vector3,
  config: {
    curlRadius: number;
    turns: number;
    zWave: number;
    radiusAt: (t: number) => number;
  },
) {
  const tangent = endPt.clone().sub(prevPt).setZ(0);
  if (tangent.lengthSq() < 0.000001) tangent.set(0, 1, 0);
  tangent.normalize();
  const perpForward = new THREE.Vector3(tangent.y, -tangent.x, 0).normalize();
  const centre = endPt.clone().addScaledVector(perpForward, config.curlRadius);
  const radial0 = perpForward.clone().negate();
  const pts: THREE.Vector3[] = [prevPt.clone().lerp(endPt, tranMon ? 0.28 : 0.72), endPt.clone()];
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const theta = u * config.turns * Math.PI * 2;
    const r = config.curlRadius * (1 - 0.54 * u);
    pts.push(
      centre.clone()
        .addScaledVector(radial0, Math.cos(theta) * r)
        .addScaledVector(tangent, Math.sin(theta) * r)
        .add(new THREE.Vector3(0, 0, Math.sin(theta) * config.zWave)),
    );
  }
  addChiseledRelief(tailGroup, pts, config.radiusAt, (t) => config.radiusAt(t) * 0.84, {
    material: matOrnamentCool,
    tubularSegments: 42,
    renderOrder: 1,
    reference: new THREE.Vector3(0, 0, 1),
  });
}

function makeEarRootCurl(side: 1 | -1, root: THREE.Group) {
  const earScrollHit = hitFromData(anchors.earRoots[String(side) as '1' | '-1']);
  const earScrollNormal = earScrollHit.normal
    .clone()
    .lerp(new THREE.Vector3(0.40, 0.12, side * 0.91).normalize(), 0.45)
    .normalize();
  makeSurfaceManeLock(
    root,
    earScrollHit.pos.clone().addScaledVector(earScrollNormal, -0.55 / SCALE),
    earScrollNormal,
    12.4,
    side,
    side * 0.16,
    462 + (side > 0 ? 1 : 0),
  );
}

// Compact Vietnamese "đao vai" shoulder cloud-medallion + chiseled comma tail
function makeShoulderWings(side: 1 | -1, root: THREE.Group) {
  const data = anchors.shoulderBoss[String(side) as '1' | '-1'];
  const bossHit = hitFromData(data.boss);
  const bossNormal = bossHit.normal.clone().lerp(new THREE.Vector3(0.28, 0.08, side * 0.96).normalize(), 0.45).normalize();
  makeSurfaceManeLock(
    root,
    bossHit.pos.clone().addScaledVector(bossNormal, -0.45 / SCALE),
    bossNormal,
    16.2,
    side,
    side * 0.14,
    510 + (side > 0 ? 1 : 0),
  );

  const lifts = [0.05, 0.25, 0.22, 0.02];
  const commaTailPts = data.commaTail.map((d, idx) => {
    const h = hitFromData(d);
    return h.pos.clone().addScaledVector(h.normal, lifts[idx] / SCALE);
  });
  addChiseledRelief(
    root,
    commaTailPts,
    (t) => (2.9 * (1 - 0.88 * Math.pow(t, 1.15)) + 0.26) / SCALE,
    (t) => (1.50 * (1 - 0.86 * Math.pow(t, 1.15)) + 0.24) / SCALE,
    {
      material: matOrnamentCool,
      tubularSegments: 32,
      renderOrder: 1,
      reference: new THREE.Vector3(0, 0, side),
    },
  );
}

// Single chiseled thigh Phật ốc spiral
function makeHaunchMedallions(side: 1 | -1, root: THREE.Group) {
  const mainHit = hitFromData(anchors.haunchMedallion[String(side) as '1' | '-1']);
  const mainNormal = mainHit.normal.clone().lerp(new THREE.Vector3(0, 0, side), 0.45).normalize();
  makeSurfaceManeLock(
    root,
    mainHit.pos.clone().addScaledVector(mainNormal, -0.50 / SCALE),
    mainNormal,
    16.8,
    (-side) as 1 | -1,
    side * 0.12,
    530 + (side > 0 ? 1 : 0),
  );
}

// Flush chiseled-bevel wavy-cloud carpal wrist cuff + 6 antique-gold filigree crest beads + outer ankle scroll
function makeFrontLegCrests(side: 1 | -1, root: THREE.Group) {
  const data = anchors.ankleCuffs[String(side) as '1' | '-1'];
  const cuffPts = data.cuffPts.map((p) => toVec3(p));
  addChiseledRelief(
    root,
    cuffPts,
    (t) => (1.15 + 0.14 * Math.sin(t * Math.PI * 12)) / SCALE,
    (t) => (1.02 + 0.12 * Math.sin(t * Math.PI * 12)) / SCALE,
    {
      material: matOrnamentCool,
      tubularSegments: 72,
      renderOrder: 0,
      reference: new THREE.Vector3(0, 1, 0),
    },
  );

  // 6 delicate miniature antique-gold filigree beads crowning each wavy jade ankle cuff
  const cuffCenter = new THREE.Vector3();
  const ringLen = Math.max(1, cuffPts.length - 1);
  for (let i = 0; i < ringLen; i++) cuffCenter.add(cuffPts[i]);
  cuffCenter.divideScalar(ringLen);
  const beadGeo = new THREE.SphereGeometry(0.95 / SCALE, 12, 10);
  for (let k = 0; k < 6; k++) {
    const idx = Math.round(((k + 0.5) / 6) * ringLen) % ringLen;
    const pCrest = cuffPts[idx];
    const radialOut = new THREE.Vector3(pCrest.x - cuffCenter.x, 0, pCrest.z - cuffCenter.z);
    if (radialOut.lengthSq() > 1e-6) radialOut.normalize();
    const bead = new THREE.Mesh(beadGeo, matBell);
    bead.position
      .copy(pCrest)
      .addScaledVector(radialOut, 0.32 / SCALE)
      .add(new THREE.Vector3(0, 0.85 / SCALE, 0));
    bead.scale.set(1, 0.92, 1);
    bead.renderOrder = 2;
    root.add(bead);
  }

  const outerPos = toVec3(data.outerPos);
  const outerCuffNormal = new THREE.Vector3(0.06, 0.12, side * 0.99).normalize();
  makeSurfaceManeLock(
    root,
    outerPos.clone().addScaledVector(outerCuffNormal, -0.25 / SCALE),
    outerCuffNormal,
    7.0,
    side,
    side * 0.18,
    578 + (side > 0 ? 1 : 0),
  );
}

function makeLotusRosette(pos: THREE.Vector3, outNormal: THREE.Vector3, root: THREE.Group) {
  const n = outNormal.clone().normalize();
  const group = new THREE.Group();
  group.position.copy(pos).addScaledVector(n, 1.80 / SCALE);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);

  // Flush antique-gold bezel backing ring
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(2.75 / SCALE, 0.34 / SCALE, 10, 28), matBell);
  bezel.position.set(0, 0, 0.06 / SCALE);
  bezel.renderOrder = 1;
  group.add(bezel);

  // Outer tier: 8 sculpted tapered Hoa Cúc lacquer petals
  const outerPetalPts = [
    new THREE.Vector3(0.60 / SCALE, 0, 0.18 / SCALE),
    new THREE.Vector3(1.85 / SCALE, 0, 0.56 / SCALE),
    new THREE.Vector3(3.10 / SCALE, 0, 0.48 / SCALE),
    new THREE.Vector3(4.15 / SCALE, 0, 0.16 / SCALE),
  ];
  const outerPetalGeo = sculptedFlameGeometry(
    outerPetalPts,
    (t) => ((0.42 + 0.70 * Math.sin(Math.pow(t, 0.78) * Math.PI)) * (1 - 0.62 * Math.pow(t, 2.2))) / SCALE,
    (t) => ((0.28 + 0.28 * Math.sin(t * Math.PI)) * (1 - 0.52 * t * t)) / SCALE,
    {
      tubularSegments: 18,
      radialSegments: 10,
      ridge: 0.24,
      reference: new THREE.Vector3(0, 0, 1),
      tipExtend: 0.28 / SCALE,
    },
  );

  // Inner tier: 8 rotated smaller gilded-bronze petals
  const innerPetalPts = [
    new THREE.Vector3(0.45 / SCALE, 0, 0.44 / SCALE),
    new THREE.Vector3(1.30 / SCALE, 0, 0.78 / SCALE),
    new THREE.Vector3(2.15 / SCALE, 0, 0.70 / SCALE),
    new THREE.Vector3(2.80 / SCALE, 0, 0.46 / SCALE),
  ];
  const innerPetalGeo = sculptedFlameGeometry(
    innerPetalPts,
    (t) => ((0.30 + 0.48 * Math.sin(Math.pow(t, 0.75) * Math.PI)) * (1 - 0.64 * Math.pow(t, 2.2))) / SCALE,
    (t) => ((0.22 + 0.22 * Math.sin(t * Math.PI)) * (1 - 0.52 * t * t)) / SCALE,
    {
      tubularSegments: 16,
      radialSegments: 10,
      ridge: 0.26,
      reference: new THREE.Vector3(0, 0, 1),
      tipExtend: 0.20 / SCALE,
    },
  );

  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const aOuter = (i / petals) * Math.PI * 2;
    const outerPetal = new THREE.Mesh(outerPetalGeo, matOrnamentWarm);
    outerPetal.rotation.z = aOuter;
    outerPetal.renderOrder = 1;
    group.add(outerPetal);

    const aInner = aOuter + Math.PI / petals;
    const innerPetal = new THREE.Mesh(innerPetalGeo, matBell);
    innerPetal.rotation.z = aInner;
    innerPetal.renderOrder = 2;
    group.add(innerPetal);
  }

  const coreCollar = new THREE.Mesh(new THREE.TorusGeometry(1.16 / SCALE, 0.22 / SCALE, 8, 20), matBell);
  coreCollar.position.set(0, 0, 0.72 / SCALE);
  coreCollar.renderOrder = 2;
  group.add(coreCollar);

  const core = new THREE.Mesh(new THREE.SphereGeometry(1.16 / SCALE, 16, 12), matPearl);
  core.position.set(0, 0, 0.86 / SCALE);
  core.scale.set(1, 1, 0.76);
  core.renderOrder = 3;
  group.add(core);
  root.add(group);
}

// Seamless closed tubular mesh with explicit radial-normal reference (zero Frenet twist flips)
function buildClosedTubeGeometry(
  points: THREE.Vector3[],
  radialHints: THREE.Vector3[],
  radius: number,
  radialSegments = 12,
) {
  const n = points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const pPrev = points[(i - 1 + n) % n];
    const pNext = points[(i + 1) % n];
    const T = pNext.clone().sub(pPrev).normalize();
    const rHint = radialHints[i];
    const N = rHint.clone().addScaledVector(T, -rHint.dot(T));
    if (N.lengthSq() < 1e-8) {
      const alt = Math.abs(T.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      N.copy(alt).addScaledVector(T, -alt.dot(T));
    }
    N.normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    const p = points[i];

    for (let j = 0; j < radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a) * radius;
      const sa = Math.sin(a) * radius;
      positions.push(p.x + N.x * ca + B.x * sa, p.y + N.y * ca + B.y * sa, p.z + N.z * ca + B.z * sa);
      uvs.push(i / n, j / radialSegments);
    }
  }

  for (let i = 0; i < n; i++) {
    const iNext = (i + 1) % n;
    for (let j = 0; j < radialSegments; j++) {
      const jNext = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = iNext * radialSegments + j;
      const c = iNext * radialSegments + jNext;
      const d = i * radialSegments + jNext;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// Upgrade 1: True 2-strand helically twisted Vietnamese silk cord (22 twists) +
// antique-gold whip-binding rings + 2-tier carved Hoa Cúc rosettes + gilded-cap 3-strand tassels
function makeBraidedCollar(root: THREE.Group) {
  const rawPts = anchors.collar.pts.map((p) => toVec3(p));
  const loopPts =
    rawPts.length > 1 && rawPts[0].distanceTo(rawPts[rawPts.length - 1]) < 1e-4
      ? rawPts.slice(0, -1)
      : rawPts;
  const collarCurve = new THREE.CatmullRomCurve3(loopPts, true, 'centripetal');

  // Compute twist-free closed parallel-transport frame along 240 arc-length samples
  const frameSamples = 240;
  const P: THREE.Vector3[] = [];
  const T: THREE.Vector3[] = [];
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];

  for (let i = 0; i <= frameSamples; i++) {
    const u = (i % frameSamples) / frameSamples;
    P.push(collarCurve.getPointAt(u));
    T.push(collarCurve.getTangentAt(u).normalize());
  }

  const upInit = new THREE.Vector3(0, 1, 0);
  const n0 = upInit.clone().addScaledVector(T[0], -upInit.dot(T[0])).normalize();
  N.push(n0);
  B.push(new THREE.Vector3().crossVectors(T[0], n0).normalize());

  for (let i = 1; i <= frameSamples; i++) {
    const tPrev = T[i - 1];
    const tCurr = T[i];
    const axis = new THREE.Vector3().crossVectors(tPrev, tCurr);
    const nNext = N[i - 1].clone();
    if (axis.lengthSq() > 1e-10) {
      axis.normalize();
      const angle = Math.acos(Math.max(-1, Math.min(1, tPrev.dot(tCurr))));
      nNext.applyAxisAngle(axis, angle);
    }
    nNext.addScaledVector(tCurr, -nNext.dot(tCurr)).normalize();
    N.push(nNext);
    B.push(new THREE.Vector3().crossVectors(tCurr, nNext).normalize());
  }

  // Distribute closure holonomy smoothly across the closed loop so start & end match 0.000 rad
  const holonomy = Math.atan2(N[frameSamples].dot(B[0]), N[frameSamples].dot(N[0]));
  for (let i = 0; i < frameSamples; i++) {
    const corr = -holonomy * (i / frameSamples);
    const c = Math.cos(corr);
    const s = Math.sin(corr);
    const nOld = N[i].clone();
    const bOld = B[i].clone();
    N[i] = nOld.clone().multiplyScalar(c).addScaledVector(bOld, s).normalize();
    B[i] = nOld.clone().multiplyScalar(-s).addScaledVector(bOld, c).normalize();
  }

  const sampleFrame = (uRaw: number) => {
    const u = ((uRaw % 1) + 1) % 1;
    const fIdx = u * frameSamples;
    const i0 = Math.floor(fIdx) % frameSamples;
    const i1 = (i0 + 1) % frameSamples;
    const alpha = fIdx - Math.floor(fIdx);
    const pos = P[i0].clone().lerp(P[i1], alpha);
    const tan = T[i0].clone().lerp(T[i1], alpha).normalize();
    const nVec = N[i0].clone().lerp(N[i1], alpha).normalize();
    const bVec = B[i0].clone().lerp(B[i1], alpha).normalize();
    return { pos, tan, nVec, bVec };
  };

  // 2 intertwined sculptural silk strands making 22 full twists around the closed neck loop
  const twists = 22;
  const strandSamples = twists * 18; // 396 samples -> 18 segs per twist
  const offset = 0.92 / SCALE;
  const rStrand = 1.48 / SCALE;

  for (const phase of [0, Math.PI]) {
    const sPts: THREE.Vector3[] = [];
    const sHints: THREE.Vector3[] = [];
    for (let i = 0; i < strandSamples; i++) {
      const t = i / strandSamples;
      const { pos, nVec, bVec } = sampleFrame(t);
      const theta = t * Math.PI * 2 * twists + phase;
      const dir = nVec
        .clone()
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(bVec, Math.sin(theta));
      sPts.push(pos.clone().addScaledVector(dir, offset));
      sHints.push(dir);
    }
    const strandGeo = buildClosedTubeGeometry(sPts, sHints, rStrand, 12);
    const strandMesh = new THREE.Mesh(strandGeo, matSilk);
    strandMesh.renderOrder = 0;
    root.add(strandMesh);
  }

  // Helper to map an anchor point onto its closest arc-length parameter u on collarCurve
  const totalLoopLen = collarCurve.getLength();
  const findClosestU = (target: THREE.Vector3) => {
    let bestU = 0;
    let bestD2 = Infinity;
    const searchN = 720;
    for (let i = 0; i < searchN; i++) {
      const u = i / searchN;
      const d2 = collarCurve.getPointAt(u).distanceToSquared(target);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestU = u;
      }
    }
    return bestU;
  };

  const placeWhipRing = (uCenter: number, offsetPx: number, majorRPx: number, tubeRPx: number) => {
    const u = ((uCenter + offsetPx / SCALE / totalLoopLen) % 1 + 1) % 1;
    const pos = collarCurve.getPointAt(u);
    const tan = collarCurve.getTangentAt(u).normalize();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(majorRPx / SCALE, tubeRPx / SCALE, 10, 24),
      matBell,
    );
    ring.position.copy(pos);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    ring.renderOrder = 1;
    root.add(ring);
  };

  // Twin gold whip-binding rings flanking each of the 4 lotus rosettes + 2-tier Hoa Cúc rosettes
  for (const r of anchors.collar.rosettes) {
    const rPos = toVec3(r.pos);
    const uRos = findClosestU(rPos);
    placeWhipRing(uRos, -4.3, 2.44, 0.42);
    placeWhipRing(uRos, 4.3, 2.44, 0.42);
    makeLotusRosette(rPos, toVec3(r.normal), root);
  }

  // Twin gold binding collars flanking the front center suspension knot (theta = 0)
  const uDip = findClosestU(toVec3(anchors.bell.collarDip));
  placeWhipRing(uDip, -3.1, 2.48, 0.48);
  placeWhipRing(uDip, 3.1, 2.48, 0.48);

  // Upgraded gilded-cap 3-strand flowing silk Tua Rua tassels
  const capH = 3.15 / SCALE;
  const capProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.55 / SCALE, 0.0),
    new THREE.Vector2(1.98 / SCALE, 0.25 / SCALE),
    new THREE.Vector2(1.86 / SCALE, 0.65 / SCALE),
    new THREE.Vector2(1.26 / SCALE, 1.85 / SCALE),
    new THREE.Vector2(1.38 / SCALE, 2.45 / SCALE),
    new THREE.Vector2(0.98 / SCALE, 2.85 / SCALE),
    new THREE.Vector2(1.12 / SCALE, capH),
    new THREE.Vector2(0.0, capH),
  ];
  const capGeo = new THREE.LatheGeometry(capProfile, 24);

  const tasselPendulumGroups: { group: THREE.Group; side: 1 | -1 }[] = [];

  for (const side of [1, -1] as const) {
    const tHits = anchors.collar.tassels[String(side) as '1' | '-1'];
    const h0 = hitFromData(tHits[0]);
    const h1 = hitFromData(tHits[1]);
    const h2 = hitFromData(tHits[2]);

    // Shift tassels cleanly outward past the antique Lục Lạc bell flanks (z ≈ ±10.5 px) so zero clipping into bell
    const outShift = new THREE.Vector3(-0.9 / SCALE, 0.3 / SCALE, (side * 4.4) / SCALE);
    const p0 = h0.pos.clone().addScaledVector(h0.normal, 1.55 / SCALE).add(outShift);
    const p1 = h1.pos.clone().addScaledVector(h1.normal, 1.70 / SCALE).add(outShift);
    const p2 = h2.pos.clone().addScaledVector(h2.normal, 1.45 / SCALE).add(outShift);
    const flowEnd = p2
      .clone()
      .sub(p1)
      .normalize()
      .multiplyScalar(2.4 / SCALE)
      .add(p2);

    const capDir = p1.clone().sub(p0).normalize();
    const gripRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18 / SCALE, 0.34 / SCALE, 8, 20),
      matBell,
    );
    gripRing.position.copy(p0);
    gripRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), capDir);
    gripRing.renderOrder = 2;
    root.add(gripRing);

    const tasselPendulumGroup = new THREE.Group();
    tasselPendulumGroup.position.copy(p0);
    tasselPendulumGroup.rotation.order = 'YXZ';
    root.add(tasselPendulumGroup);
    const tasselInner = new THREE.Group();
    tasselInner.position.copy(p0).negate();
    tasselPendulumGroup.add(tasselInner);
    tasselPendulumGroups.push({ group: tasselPendulumGroup, side });

    const bellCap = new THREE.Mesh(capGeo, matBell);
    bellCap.position.copy(p0).addScaledVector(capDir, capH);
    bellCap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), capDir.clone().negate());
    bellCap.renderOrder = 2;
    tasselInner.add(bellCap);

    // 3 fine slender bundled silk strands emerging from inside the gold bell-cap
    const rootInsideCap = p0.clone().addScaledVector(capDir, capH * 0.72);
    const midStream = p1.clone().lerp(p2, 0.35);
    const latAxis = new THREE.Vector3().crossVectors(capDir, h1.normal).normalize();

    for (const fan of [-1, 0, 1] as const) {
      const fanPts = [
        rootInsideCap.clone().addScaledVector(latAxis, (fan * 0.42) / SCALE),
        midStream
          .clone()
          .addScaledVector(latAxis, (fan * 0.85) / SCALE)
          .addScaledVector(h1.normal, (fan === 0 ? 0.32 : -0.08) / SCALE),
        p2
          .clone()
          .addScaledVector(latAxis, (fan * 1.18) / SCALE)
          .addScaledVector(h2.normal, (fan === 0 ? 0.30 : -0.10) / SCALE),
        flowEnd
          .clone()
          .addScaledVector(latAxis, (fan * 1.38) / SCALE)
          .addScaledVector(h2.normal, (fan === 0 ? 0.20 : -0.18) / SCALE),
      ];
      addTaperedContourTube(
        tasselInner,
        fanPts,
        (t) => (0.64 * (1 - 0.50 * Math.pow(t, 1.5)) + 0.14) / SCALE,
        {
          material: matOrnamentWarm,
          depthScale: 0.90,
          tubularSegments: 22,
          radialSegments: 8,
          renderOrder: 1,
          reference: h1.normal,
        },
      );
    }
  }
  return tasselPendulumGroups;
}

// Upgrade 2: Authentic Antique Vietnamese Temple Lục Lạc Đình Cổ
function makeAntiqueLucLacBell(root: THREE.Group): THREE.Group {
  const collarDip = toVec3(anchors.bell.collarDip);
  const chestHit = hitFromData(anchors.bell.chestHit);
  const bellR = 8.2 / SCALE;
  const bellCenter = chestHit.pos
    .clone()
    .addScaledVector(chestHit.normal, 8.0 / SCALE)
    .add(new THREE.Vector3(0, -0.85 / SCALE, 0));

  const bellPendulumGroup = new THREE.Group();
  bellPendulumGroup.position.copy(collarDip);
  bellPendulumGroup.rotation.order = 'YXZ';
  root.add(bellPendulumGroup);

  const bellPendulumInner = new THREE.Group();
  bellPendulumInner.position.copy(collarDip).negate();
  bellPendulumGroup.add(bellPendulumInner);

  const bellGroup = new THREE.Group();
  bellGroup.position.copy(bellCenter);
  bellGroup.rotation.z = 0.08;
  bellPendulumInner.add(bellGroup);

  const rAtElev = (elev: number) => bellR * Math.pow(Math.max(0, Math.cos(elev)), 0.92);
  const yAtElev = (elev: number) => bellR * 0.86 * Math.sin(elev);
  const surfNormalAt = (elev: number, phi: number) =>
    new THREE.Vector3(Math.cos(elev) * Math.cos(phi), Math.sin(elev) / 0.86, Math.cos(elev) * Math.sin(phi)).normalize();

  // 1. Sculpted oblate antique bronze bell body (LatheGeometry, bottom-to-top outward normals)
  const profile: THREE.Vector2[] = [];
  const bowlSteps = 32;
  const maxBowlElev = Math.PI * 0.415;
  for (let i = 0; i <= bowlSteps; i++) {
    const elev = -Math.PI * 0.5 + (i / bowlSteps) * (maxBowlElev + Math.PI * 0.5);
    profile.push(new THREE.Vector2(rAtElev(elev), yAtElev(elev)));
  }
  const neckBaseY = yAtElev(maxBowlElev);
  const neckBaseR = rAtElev(maxBowlElev);
  profile.push(
    new THREE.Vector2(neckBaseR * 0.96, neckBaseY + 0.35 / SCALE),
    new THREE.Vector2(neckBaseR * 1.18, neckBaseY + 0.72 / SCALE),
    new THREE.Vector2(neckBaseR * 1.18, neckBaseY + 1.18 / SCALE),
    new THREE.Vector2(neckBaseR * 0.84, neckBaseY + 1.50 / SCALE),
    new THREE.Vector2(0.0, neckBaseY + 1.55 / SCALE),
  );
  const bodyGeo = new THREE.LatheGeometry(profile, 48);
  const bodyMesh = new THREE.Mesh(bodyGeo, matBell);
  bodyMesh.renderOrder = 0;
  bellGroup.add(bodyMesh);

  // 2. Upper crown of 8 carved raised lotus petals (đài sen úp) with crisp central ribs
  const lotusCount = 8;
  for (let k = 0; k < lotusCount; k++) {
    const phi = (k / lotusCount) * Math.PI * 2;
    const petalPts: THREE.Vector3[] = [];
    const petalSteps = 7;
    for (let i = 0; i <= petalSteps; i++) {
      const t = i / petalSteps;
      const elev = Math.PI * 0.40 - t * Math.PI * 0.31; // y ≈ +0.82*bellR down to +0.24*bellR
      const r = rAtElev(elev) + 0.08 / SCALE;
      petalPts.push(new THREE.Vector3(r * Math.cos(phi), yAtElev(elev), r * Math.sin(phi)));
    }
    const midNormal = surfNormalAt(Math.PI * 0.24, phi);
    addChiseledRelief(
      bellGroup,
      petalPts,
      (t) => ((0.75 + 1.48 * Math.sin(Math.pow(t, 0.82) * Math.PI)) * (1 - 0.42 * Math.pow(t, 2.4))) / SCALE,
      (t) => ((0.38 + 0.42 * Math.sin(t * Math.PI)) * (1 - 0.45 * t * t)) / SCALE,
      {
        material: matBell,
        tubularSegments: 20,
        renderOrder: 1,
        reference: midNormal,
        keelScale: 1.18,
      },
    );
  }

  // 3. Raised twisted-rope equatorial waist molding (16 helical twists + twin filigree rings)
  const waistTwists = 16;
  const waistSegs = waistTwists * 16;
  const waistMajorR = bellR + 0.14 / SCALE;
  const waistHelixR = 0.18 / SCALE;
  const waistTubeR = 0.34 / SCALE;
  for (const phase of [0, Math.PI]) {
    const wPts: THREE.Vector3[] = [];
    const wHints: THREE.Vector3[] = [];
    for (let i = 0; i < waistSegs; i++) {
      const phi = (i / waistSegs) * Math.PI * 2;
      const theta = waistTwists * phi + phase;
      const dr = waistHelixR * Math.cos(theta);
      const dy = waistHelixR * Math.sin(theta);
      const r = waistMajorR + dr;
      wPts.push(new THREE.Vector3(r * Math.cos(phi), dy, r * Math.sin(phi)));
      wHints.push(new THREE.Vector3(Math.cos(phi) * Math.cos(theta), Math.sin(theta), Math.sin(phi) * Math.cos(theta)).normalize());
    }
    const ropeMesh = new THREE.Mesh(buildClosedTubeGeometry(wPts, wHints, waistTubeR, 10), matBell);
    ropeMesh.renderOrder = 2;
    bellGroup.add(ropeMesh);
  }

  for (const signY of [1, -1] as const) {
    const fillet = new THREE.Mesh(
      new THREE.TorusGeometry(bellR * 1.005, 0.28 / SCALE, 10, 48),
      matBell,
    );
    fillet.position.y = (signY * 0.88) / SCALE;
    fillet.rotation.x = Math.PI / 2;
    fillet.renderOrder = 2;
    bellGroup.add(fillet);

    const recess = new THREE.Mesh(
      new THREE.TorusGeometry(bellR * 0.992, 0.18 / SCALE, 6, 48),
      matEye,
    );
    recess.position.y = (signY * 0.50) / SCALE;
    recess.rotation.x = Math.PI / 2;
    recess.renderOrder = 1;
    bellGroup.add(recess);
  }

  // 4. Authentic Vietnamese crescent sound-mouth (phi in [-52°, +52°], elev ≈ -36°)
  // + twin circular acoustic end-holes + gleaming bronze clapper bead inside
  const maxPhi = (52 * Math.PI) / 180;
  const mouthElevAt = (s: number) => ((-36 - 7 * Math.cos(s * Math.PI * 0.5)) * Math.PI) / 180;
  const slitPts: THREE.Vector3[] = [];
  const slitSteps = 28;
  for (let i = 0; i <= slitSteps; i++) {
    const s = -1 + (2 * i) / slitSteps;
    const phi = s * maxPhi;
    const elev = mouthElevAt(s);
    const r = rAtElev(elev) - 0.16 / SCALE;
    slitPts.push(new THREE.Vector3(r * Math.cos(phi), yAtElev(elev), r * Math.sin(phi)));
  }
  const slitGeo = sculptedFlameGeometry(
    slitPts,
    (t) => (0.38 + 0.22 * Math.sin(t * Math.PI)) / SCALE,
    (t) => (0.34 + 0.14 * Math.sin(t * Math.PI)) / SCALE,
    { tubularSegments: 32, radialSegments: 8, ridge: 0, reference: new THREE.Vector3(0, 1, 0) },
  );
  const slitMesh = new THREE.Mesh(slitGeo, matEye);
  slitMesh.renderOrder = 2;
  bellGroup.add(slitMesh);

  // Dark acoustic center pocket & flush antique-bronze clapper recessed cleanly inside bell curvature
  const midElev = mouthElevAt(0);
  const midN = surfNormalAt(midElev, 0);
  const midSurf = new THREE.Vector3(rAtElev(midElev), yAtElev(midElev), 0);
  const pocketMesh = new THREE.Mesh(new THREE.SphereGeometry(1.52 / SCALE, 16, 12), matEye);
  pocketMesh.position.copy(midSurf).addScaledVector(midN, -0.06 / SCALE);
  pocketMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), midN);
  pocketMesh.scale.set(1.06, 0.86, 0.24);
  pocketMesh.renderOrder = 2;
  bellGroup.add(pocketMesh);

  const clapperMesh = new THREE.Mesh(new THREE.SphereGeometry(0.86 / SCALE, 16, 12), matBell);
  clapperMesh.position.copy(midSurf).addScaledVector(midN, 0.04 / SCALE);
  clapperMesh.renderOrder = 3;
  bellGroup.add(clapperMesh);

  // Twin circular acoustic end-holes (2 lỗ tròn đầu khe) seated flush into bronze bell surface
  for (const sEnd of [-1, 1] as const) {
    const phi = sEnd * maxPhi;
    const elev = mouthElevAt(sEnd);
    const r = rAtElev(elev);
    const holePos = new THREE.Vector3(r * Math.cos(phi), yAtElev(elev), r * Math.sin(phi));
    const holeN = surfNormalAt(elev, phi);

    const holeMesh = new THREE.Mesh(new THREE.SphereGeometry(1.22 / SCALE, 16, 12), matEye);
    holeMesh.position.copy(holePos).addScaledVector(holeN, -0.02 / SCALE);
    holeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), holeN);
    holeMesh.scale.set(1, 1, 0.22);
    holeMesh.renderOrder = 3;
    bellGroup.add(holeMesh);

    const holeRim = new THREE.Mesh(new THREE.TorusGeometry(1.24 / SCALE, 0.18 / SCALE, 8, 22), matBell);
    holeRim.position.copy(holePos).addScaledVector(holeN, 0.03 / SCALE);
    holeRim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), holeN);
    holeRim.renderOrder = 3;
    bellGroup.add(holeRim);
  }

  // 5. Ornate carved gilded-bronze cloud-scroll suspension bail + collar bead seating onto collarDip
  bellGroup.updateMatrixWorld(true);
  const neckTopWorld = new THREE.Vector3(0, neckBaseY + 1.50 / SCALE, 0).applyMatrix4(bellGroup.matrixWorld);
  const collarBead = new THREE.Mesh(new THREE.SphereGeometry(1.42 / SCALE, 14, 12), matBell);
  collarBead.position.copy(neckTopWorld);
  collarBead.scale.set(1.06, 0.72, 1.06);
  collarBead.renderOrder = 2;
  bellPendulumInner.add(collarBead);

  const bailRingCenter = collarDip.clone().lerp(neckTopWorld, 0.42).add(new THREE.Vector3(0, -0.35 / SCALE, 0));
  const bailBridgePts = [
    neckTopWorld.clone().add(new THREE.Vector3(-0.2 / SCALE, -0.25 / SCALE, 0)),
    neckTopWorld.clone().lerp(collarDip, 0.52).add(new THREE.Vector3(0.85 / SCALE, 0.65 / SCALE, 0)),
    collarDip.clone().add(new THREE.Vector3(0.6 / SCALE, 1.8 / SCALE, 0)),
    collarDip.clone().add(new THREE.Vector3(-1.8 / SCALE, 0.8 / SCALE, 0)),
    collarDip.clone().add(new THREE.Vector3(-1.3 / SCALE, -2.0 / SCALE, 0)),
    neckTopWorld.clone().lerp(collarDip, 0.52).add(new THREE.Vector3(0.25 / SCALE, -1.35 / SCALE, 0)),
    neckTopWorld.clone().add(new THREE.Vector3(-0.5 / SCALE, -0.25 / SCALE, 0)),
  ];
  const bailCurve = new THREE.CatmullRomCurve3(bailBridgePts, false, 'centripetal');
  const bailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(bailCurve, 36, 0.68 / SCALE, 10, false),
    matBell,
  );
  bailMesh.renderOrder = 2;
  bellPendulumInner.add(bailMesh);

  // Subtle sculpted cloud-scroll side ears flanking the suspension bail loop
  for (const side of [1, -1] as const) {
    const earScroll = new THREE.Mesh(new THREE.TorusGeometry(1.15 / SCALE, 0.36 / SCALE, 8, 16, Math.PI * 1.35), matBell);
    earScroll.position.copy(bailRingCenter).add(new THREE.Vector3(0.1 / SCALE, 0.2 / SCALE, side * 1.05 / SCALE));
    earScroll.rotation.set(0, side * 0.45, side > 0 ? 0.4 : -0.4);
    earScroll.renderOrder = 2;
    bellPendulumInner.add(earScroll);
  }
  return bellPendulumGroup;
}

// Upgrade 3: 16 Master-Carved Guardian Claws & Toe-Sheath Collars (4 toes × 4 paws)
// Exact toe coordinates & ±12° V-splay matching scripts/build-nghe-glb.mjs lines 1703-1726
function makeArtisanClaws(root: THREE.Group) {
  const SOLE_Y = anchors.soleY; // 242.0
  const MAX_CLAW_Y_DRAW = 241.85; // STRICTLY <= 241.9 <= SOLE_Y = 242.0
  const MIN_CLAW_Y_WORLD = (CY - MAX_CLAW_Y_DRAW) / SCALE;
  const SPLAY_RAD = (12 * Math.PI) / 180;

  type PawCfg = {
    zCenter: number;
    xBack: number;
    xFront: number;
    maxHalfW: number;
    ankleHalfW: number;
    ankleCenterU: number;
    ankleHeight: number;
    midHeight: number;
    toeStartU: number;
    toePadHeight: number;
    toeGrooveDepth: number;
    heelHeight: number;
    splayRad: number;
    splayPivotX: number;
    splayPivotZ: number;
  };

  const paws: PawCfg[] = [
    {
      zCenter: 22.5, xBack: 105.5, xFront: 89.5, maxHalfW: 11.0, ankleHalfW: 8.4,
      ankleCenterU: 0.25, ankleHeight: 16.0, midHeight: 11.8, toeStartU: 0.44,
      toePadHeight: 9.2, toeGrooveDepth: 0.40, heelHeight: 10.6,
      splayRad: 0, splayPivotX: 170, splayPivotZ: 0,
    },
    {
      zCenter: -22.5, xBack: 105.5, xFront: 89.5, maxHalfW: 11.0, ankleHalfW: 8.4,
      ankleCenterU: 0.25, ankleHeight: 16.0, midHeight: 11.8, toeStartU: 0.44,
      toePadHeight: 9.2, toeGrooveDepth: 0.40, heelHeight: 10.6,
      splayRad: 0, splayPivotX: 170, splayPivotZ: 0,
    },
    {
      zCenter: 20.6, xBack: 169.5, xFront: 128.0, maxHalfW: 11.0, ankleHalfW: 8.4,
      ankleCenterU: 0.16, ankleHeight: 15.8, midHeight: 11.6, toeStartU: 0.64,
      toePadHeight: 10.2, toeGrooveDepth: 0.42, heelHeight: 11.0,
      splayRad: -SPLAY_RAD, splayPivotX: 170, splayPivotZ: 20.2,
    },
    {
      zCenter: -20.6, xBack: 169.5, xFront: 128.0, maxHalfW: 11.0, ankleHalfW: 8.4,
      ankleCenterU: 0.16, ankleHeight: 15.8, midHeight: 11.6, toeStartU: 0.64,
      toePadHeight: 10.2, toeGrooveDepth: 0.42, heelHeight: 11.0,
      splayRad: SPLAY_RAD, splayPivotX: 170, splayPivotZ: -20.2,
    },
  ];

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const smooth01 = (v: number) => smooth(clamp01(v));

  // Exact replica of buildSculptedPawPart's evalStation for toe top rim (u >= 0.44 -> w = 1.0)
  const evalPawToeDraw = (paw: PawCfg, u: number, s: number, dome: number): [number, number, number] => {
    const footLen = paw.xBack - paw.xFront;
    const heelBlend = 1.0; // u >= 0.85 >> 0.22
    const tipU = Math.max(0, (u - 0.80) / 0.20);
    const tipAngle = tipU * Math.PI * 0.5;
    const tipCos = Math.pow(Math.cos(tipAngle), 0.72);
    const tipSin = Math.sin(tipAngle);

    let x = paw.xBack - footLen * 0.86 - footLen * 0.14 * tipSin;
    const toeBump = Math.pow(Math.abs(Math.sin(2 * Math.PI * (s + 1))), 0.60);
    const toeRamp = smooth01((u - paw.toeStartU) / (1 - paw.toeStartU));
    const archReach = 1.85 * (1 - 0.82 * s * s) * toeRamp;
    const scallopReach = 1.25 * (toeBump - 0.45) * Math.pow(toeRamp, 1.25);
    x -= archReach + scallopReach;

    const toeFlare = smooth01((u - (paw.toeStartU - 0.12)) / 0.36);
    let halfW = paw.ankleHalfW + (paw.maxHalfW - paw.ankleHalfW) * toeFlare;
    if (u > 0.84) {
      const ft = (u - 0.84) / 0.16;
      halfW *= 1 - 0.16 * ft * ft;
    }
    halfW *= heelBlend;

    const t = (u - paw.toeStartU) / (1 - paw.toeStartU);
    const hProfile = paw.midHeight + (paw.toePadHeight - paw.midHeight) * smooth01(t * 1.35);
    const grooveRamp = smooth01((u - paw.toeStartU) / 0.24);
    const grooveFactor = 1 - grooveRamp * paw.toeGrooveDepth * (1 - toeBump);
    const knuckleBoost = 1 + grooveRamp * 0.09 * toeBump;
    const h = hProfile * heelBlend * tipCos * grooveFactor * knuckleBoost;
    const bevelH = Math.min(2.2, h * 0.24);

    const y = SOLE_Y - bevelH - Math.max(0, h - bevelH) * dome;
    if (tipU > 0) x -= 2.15 * Math.sin(tipU * Math.PI) * (0.42 + 0.58 * dome);

    const zRaw = paw.zCenter + s * halfW;
    if (paw.splayRad === 0) return [x, y, zRaw];
    const ca = Math.cos(paw.splayRad);
    const sa = Math.sin(paw.splayRad);
    const dx = x - paw.splayPivotX;
    const dz = zRaw - paw.splayPivotZ;
    return [paw.splayPivotX + dx * ca - dz * sa, y, paw.splayPivotZ + dx * sa + dz * ca];
  };

  const toeSValues = [-0.75, -0.25, 0.25, 0.75] as const;

  for (const paw of paws) {
    const a = paw.splayRad;
    // Drawing forward direction (-cos(a), -sin(a)); world forward (+cos(a), 0, -sin(a))
    const fwdDrawX = -Math.cos(a);
    const fwdDrawZ = -Math.sin(a);
    const worldFwd = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).normalize();
    const worldSide = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).normalize();

    for (const s of toeSValues) {
      const isInner = Math.abs(s) < 0.5;
      const [rx, ry, rz] = evalPawToeDraw(paw, 0.90, s, 0.36);
      const [fx, fy, fz] = evalPawToeDraw(paw, 0.96, s, 0.22);

      // 1. Carved golden cuticle / claw-sheath hood (màng móng, matBody)
      const hoodCenter = worldPoint(rx * 0.45 + fx * 0.55, ry * 0.45 + fy * 0.55 + 0.35, rz * 0.45 + fz * 0.55);
      const hoodPts: THREE.Vector3[] = [];
      const creasePts: THREE.Vector3[] = [];
      const hoodSteps = 10;
      for (let i = 0; i <= hoodSteps; i++) {
        const theta = (-74 + (148 * i) / hoodSteps) * (Math.PI / 180);
        const lat = Math.sin(theta);
        const up = Math.cos(theta);
        hoodPts.push(
          hoodCenter
            .clone()
            .addScaledVector(worldSide, (lat * 1.62) / SCALE)
            .add(new THREE.Vector3(0, (up * 1.18 - 0.18) / SCALE, 0))
            .addScaledVector(worldFwd, (0.28 * up - 0.22) / SCALE),
        );
        creasePts.push(
          hoodCenter
            .clone()
            .addScaledVector(worldSide, (lat * 1.24) / SCALE)
            .add(new THREE.Vector3(0, (up * 0.94 - 0.24) / SCALE, 0))
            .addScaledVector(worldFwd, (0.38 * up + 0.16) / SCALE),
        );
      }
      const hoodGeo = sculptedFlameGeometry(
        hoodPts,
        (t) => (0.26 + 0.34 * Math.sin(t * Math.PI)) / SCALE,
        (t) => (0.24 + 0.30 * Math.sin(t * Math.PI)) / SCALE,
        { tubularSegments: 14, radialSegments: 8, ridge: 0.14, reference: worldFwd },
      );
      attachZeroBodyColorAttr(hoodGeo);
      const hoodMesh = new THREE.Mesh(hoodGeo, matBodySocket);
      hoodMesh.renderOrder = 1;
      root.add(hoodMesh);

      // 2. Subtle dark root shadow crease right under the cuticle hood (matEye)
      const creaseGeo = sculptedFlameGeometry(
        creasePts,
        (t) => (0.16 + 0.19 * Math.sin(t * Math.PI)) / SCALE,
        (t) => (0.14 + 0.16 * Math.sin(t * Math.PI)) / SCALE,
        { tubularSegments: 12, radialSegments: 6, ridge: 0, reference: worldFwd },
      );
      const creaseMesh = new THREE.Mesh(creaseGeo, matEye);
      creaseMesh.renderOrder = 2;
      root.add(creaseMesh);

      // 3. Sculpted, gracefully curved, keeled antique-ivory guardian claw (matPearl)
      // Emerges from inside the cuticle hood along (-cos(a), 0, -sin(a)) to grounded point at yDraw = 241.55
      const reachPx = r4 ? (isInner ? 3.28 : 2.58) : artisan ? (isInner ? 3.55 : 2.85) : (isInner ? 4.05 : 3.60);
      const tipYDraw = 241.55;
      const startX = rx;
      const startY = ry + 0.45;
      const startZ = rz;

      const clawPts = [
        worldPoint(startX, startY, startZ),
        worldPoint(startX + fwdDrawX * reachPx * 0.28, startY + (tipYDraw - startY) * 0.14, startZ + fwdDrawZ * reachPx * 0.28),
        worldPoint(startX + fwdDrawX * reachPx * 0.58, startY + (tipYDraw - startY) * 0.46, startZ + fwdDrawZ * reachPx * 0.58),
        worldPoint(startX + fwdDrawX * reachPx * 0.84, startY + (tipYDraw - startY) * 0.82, startZ + fwdDrawZ * reachPx * 0.84),
        worldPoint(startX + fwdDrawX * reachPx, tipYDraw, startZ + fwdDrawZ * reachPx),
      ];

      if (r4) {
        clawPts.forEach((p, i) => {
          const t = i / (clawPts.length - 1);
          p.addScaledVector(worldSide, 0.55 * s * t / SCALE);
          p.y += 0.54 * Math.sin(Math.PI * t) / SCALE;
        });
      }
      // reference = worldSide puts dorsal keel ridge along vertical top of claw
      const clawGeo = sculptedFlameGeometry(
        clawPts,
        (t) => (0.94 * (1 - (r4 ? 0.97 : 0.76) * Math.pow(t, 1.30)) + 0.14) / SCALE,
        (t) => (0.86 * (1 - (r4 ? 0.96 : 0.74) * Math.pow(t, 1.35)) + 0.13) / SCALE,
        {
          tubularSegments: 22,
          radialSegments: 10,
          ridge: 0.24,
          reference: worldSide,
          tipExtend: 0.14 / SCALE,
        },
      );
      // Guarantee every claw vertex sits strictly <= MAX_CLAW_Y_DRAW (241.85 <= 241.9 <= SOLE_Y = 242.0)
      const posAttr = clawGeo.getAttribute('position');
      for (let i = 0; i < posAttr.count; i++) {
        if (posAttr.getY(i) < MIN_CLAW_Y_WORLD) posAttr.setY(i, MIN_CLAW_Y_WORLD);
      }
      clawGeo.computeVertexNormals();
      clawGeo.computeBoundingSphere();

      const clawMesh = new THREE.Mesh(clawGeo, matClaw);
      clawMesh.renderOrder = 2;
      root.add(clawMesh);
    }
  }
}

function buildHairStrandTemplate(): THREE.BufferGeometry {
  const segs = r5 && query.get('view') !== 'head' ? 3 : 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t;
    const zCenter = -0.35 * Math.pow(1 - t, 2.2) + 0.22 * Math.sin(t * Math.PI * 0.65) + 0.14 * t;
    const w = 1.0 * (1 - 0.96 * Math.pow(t, 1.15));
    const d = 0.75 * (1 - 0.9467 * Math.pow(t, 1.15));

    positions.push(-0.5 * w, y, zCenter - 0.25 * d);
    positions.push(0.5 * w, y, zCenter - 0.25 * d);
    positions.push(0, y, zCenter + 0.5 * d);

    uvs.push(0, t, 1, t, 0.5, t);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = i * 3;
    const a1 = a0 + 1;
    const a2 = a0 + 2;
    const b0 = a0 + 3;
    const b1 = a0 + 4;
    const b2 = a0 + 5;

    indices.push(a0, b0, a1, a1, b0, b1);
    indices.push(a1, b1, a2, a2, b1, b2);
    indices.push(a2, b2, a0, a0, b2, b0);
  }

  const last = segs * 3;
  indices.push(last, last + 2, last + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function combDirJS(p: THREE.Vector3, N: THREE.Vector3, out: THREE.Vector3): boolean {
  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ss = (a: number, b: number, x: number) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const s = p.z >= 0 ? 1 : -1;
  let fx = -0.26;
  let fy = -0.965;
  let fz = 0;
  {
    const len = Math.hypot(fx, fy, fz);
    fx /= len;
    fy /= len;
  }

  const backMask = (1 - ss(0.28, 0.45, p.x)) * (1 - ss(0.26, 0.42, p.y)) * ss(0.15, 0.62, N.y);
  if (backMask > 0) {
    const bx = -0.86 / Math.hypot(-0.86, -0.5);
    const by = -0.5 / Math.hypot(-0.86, -0.5);
    fx += (bx - fx) * backMask;
    fy += (by - fy) * backMask;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }

  const occiputMask = (1 - ss(0.18, 0.36, p.x)) * ss(0.36, 0.52, p.y) * (1 - ss(0.42, 0.72, N.y));
  if (occiputMask > 0) {
    fx += (0 - fx) * occiputMask;
    fy += (-1 - fy) * occiputMask;
    fz += (0 - fz) * occiputMask;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }

  const crownMask = (1 - ss(0.22, 0.42, p.x)) * ss(0.72, 0.9, p.y) * ss(0.45, 0.75, N.y);
  if (crownMask > 0) {
    fx += (-1 - fx) * crownMask;
    fy += (0 - fy) * crownMask;
    fz += (0 - fz) * crownMask;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }

  const faceMask = ss(0.32, 0.5, p.x) * ss(0.46, 0.64, p.y);
  if (faceMask > 0) {
    const rfx = -0.78;
    const rfy = (p.y - 0.83) * 0.7 - 0.06;
    const rfz = p.z * 1.45;
    const rlen = Math.hypot(rfx, rfy, rfz) || 1;
    fx += (rfx / rlen - fx) * faceMask;
    fy += (rfy / rlen - fy) * faceMask;
    fz += (rfz / rlen - fz) * faceMask;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }

  const earMask = ss(0.22, 0.31, Math.abs(p.z)) * ss(0.58, 0.74, p.y) * (1 - ss(0.34, 0.46, p.x));
  if (earMask > 0) {
    const ex = -0.42;
    const ey = 0.56;
    const ez = s * 0.71;
    const elen = Math.hypot(ex, ey, ez);
    fx += (ex / elen - fx) * earMask;
    fy += (ey / elen - fy) * earMask;
    fz += (ez / elen - fz) * earMask;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }

  let dot = fx * N.x + fy * N.y + fz * N.z;
  let px = fx - N.x * dot;
  let py = fy - N.y * dot;
  let pz = fz - N.z * dot;
  let len2 = px * px + py * py + pz * pz;
  if (len2 < 1e-4) {
    const ax = Math.abs(N.y) < 0.9 ? 0 : -1;
    const ay = Math.abs(N.y) < 0.9 ? -1 : 0;
    const az = 0;
    dot = ax * N.x + ay * N.y + az * N.z;
    px = ax - N.x * dot;
    py = ay - N.y * dot;
    pz = az - N.z * dot;
    len2 = px * px + py * py + pz * pz;
    if (len2 < 1e-6) {
      dot = N.z;
      px = -N.x * dot;
      py = -N.y * dot;
      pz = 1 - N.z * dot;
      len2 = px * px + py * py + pz * pz;
    }
  }
  if (len2 < 1e-8) return false;
  const inv = 1 / Math.sqrt(len2);
  out.set(px * inv, py * inv, pz * inv);
  return true;
}

function makeInstancedGroomFur(bodyGeo: THREE.BufferGeometry, strandCount = 18000): THREE.InstancedMesh {
  const STRAND_COUNT = strandCount;
  const posAttr = bodyGeo.getAttribute('position');
  const normAttr = bodyGeo.getAttribute('normal');
  const colAttr = bodyGeo.getAttribute('color');
  const shade = r5 ? bodyGeo.getAttribute('_shade') : null;
  const indexAttr = bodyGeo.getIndex();

  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
  const cdf = new Float64Array(triCount);
  const triVerts = new Uint32Array(triCount * 3);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  let totalArea = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    triVerts[t * 3] = i0;
    triVerts[t * 3 + 1] = i1;
    triVerts[t * 3 + 2] = i2;

    p0.fromBufferAttribute(posAttr, i0);
    p1.fromBufferAttribute(posAttr, i1);
    p2.fromBufferAttribute(posAttr, i2);

    const cy = (p0.y + p1.y + p2.y) / 3;
    const yDraw = CY - cy * SCALE;
    const ny = (normAttr.getY(i0) + normAttr.getY(i1) + normAttr.getY(i2)) / 3;

    let area = 0;
    if (yDraw <= 238.5 && ny >= -0.65) {
      e1.subVectors(p1, p0);
      e2.subVectors(p2, p0);
      cross.crossVectors(e1, e2);
      area = 0.5 * cross.length();
      if (!Number.isFinite(area) || area < 1e-12) area = 0;
    }
    totalArea += area;
    cdf[t] = totalArea;
  }

  let seed = 0x52473301;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };

  const eyeL = toVec3(anchors.eyes['1'].pos);
  const eyeR = toVec3(anchors.eyes['-1'].pos);
  const eyeMaskR2 = (9.5 / SCALE) * (9.5 / SCALE);

  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ss = (a: number, b: number, x: number) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const strandGeo = buildHairStrandTemplate();
  const matrices = new Float32Array(STRAND_COUNT * 16);
  const tones = new Float32Array(STRAND_COUNT * 2);

  const pos = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  const T = new THREE.Vector3();
  const sideX = new THREE.Vector3();
  const xBasis = new THREE.Vector3();
  const yBasis = new THREE.Vector3();
  const zBasis = new THREE.Vector3();
  const mat = new THREE.Matrix4();

  let activeCount = 0;
  const maxAttempts = 42000;
  for (let attempt = 0; attempt < maxAttempts && activeCount < STRAND_COUNT && totalArea > 0; attempt++) {
    const target = rand() * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }

    const i0 = triVerts[lo * 3];
    const i1 = triVerts[lo * 3 + 1];
    const i2 = triVerts[lo * 3 + 2];

    const r1 = rand();
    const r2 = rand();
    const sq = Math.sqrt(r1);
    const b0 = 1 - sq;
    const b1 = sq * (1 - r2);
    const b2 = sq * r2;

    p0.fromBufferAttribute(posAttr, i0);
    p1.fromBufferAttribute(posAttr, i1);
    p2.fromBufferAttribute(posAttr, i2);
    pos.set(
      p0.x * b0 + p1.x * b1 + p2.x * b2,
      p0.y * b0 + p1.y * b1 + p2.y * b2,
      p0.z * b0 + p1.z * b1 + p2.z * b2,
    );

    n0.fromBufferAttribute(normAttr, i0);
    n1.fromBufferAttribute(normAttr, i1);
    n2.fromBufferAttribute(normAttr, i2);
    normal.set(
      n0.x * b0 + n1.x * b1 + n2.x * b2,
      n0.y * b0 + n1.y * b1 + n2.y * b2,
      n0.z * b0 + n1.z * b1 + n2.z * b2,
    );
    const nLen = normal.length();
    if (!Number.isFinite(nLen) || nLen < 1e-6) continue;
    normal.divideScalar(nLen);

    const cavity = colAttr ? colAttr.getX(i0) * b0 + colAttr.getX(i1) * b1 + colAttr.getX(i2) * b2 : 0;
    const noseMask = colAttr ? colAttr.getY(i0) * b0 + colAttr.getY(i1) * b1 + colAttr.getY(i2) * b2 : 0;

    const xDraw = CX - pos.x * SCALE;
    const yDraw = CY - pos.y * SCALE;
    const zDraw = pos.z * SCALE;
    const absZ = Math.abs(zDraw);

    if (r5 && query.get('view') === 'head' && yDraw > 148) continue;
    if (r5 && query.get('view') === 'paws' && yDraw < 160) continue;
    if (yDraw > 238.5 || normal.y < -0.65) continue;
    if (noseMask > 0.08 || (xDraw < 76.0 && yDraw < 79.0 && absZ < 11.5)) continue;
    if (pos.distanceToSquared(eyeL) < eyeMaskR2 || pos.distanceToSquared(eyeR) < eyeMaskR2) continue;
    if (xDraw < 82.0 && yDraw > 76.0 && yDraw < 88.5 && absZ < 17.5) continue;
    if (cavity > 0.34 && yDraw < 82.0) continue;
    if (yDraw > 231.0 && (xDraw < 98.0 || (xDraw > 120.0 && xDraw < 138.0))) continue;
    if (xDraw > 130.0 && yDraw > 64.0 && yDraw < 109.0 && absZ < 23.0) continue;

    if (!combDirJS(pos, normal, T)) continue;

    const yawJitter = artisan
      ? (rand() - 0.5) * 0.12 + 0.12 * Math.sin(0.54 * absZ + 0.21 * xDraw + 0.14 * yDraw)
      : (rand() - 0.5) * 2 * ((8 * Math.PI) / 180);
    T.applyAxisAngle(normal, yawJitter);
    if (tranMon) {
      // Neighbouring hairs converge into small locks, flowing back along the jaw.
      const cheek = ss(64, 76, yDraw) * (1 - ss(99, 115, yDraw)) * ss(17, 26, absZ);
      const flow = Math.sin(absZ * 1.31 + 0.37 * xDraw + 0.18 * yDraw);
      T.x -= 0.32 * cheek;
      T.applyAxisAngle(normal, Math.sign(pos.z) * flow * 0.135);
    }
    T.addScaledVector(normal, -T.dot(normal));
    const tLen = T.length();
    if (!Number.isFinite(tLen) || tLen < 1e-6) continue;
    T.divideScalar(tLen);

    sideX.crossVectors(T, normal);
    const sxLen = sideX.length();
    if (!Number.isFinite(sxLen) || sxLen < 1e-6) continue;
    sideX.divideScalar(sxLen);

    const wEar = ss(20, 26, absZ) * (1 - ss(80, 92, yDraw));
    const wMuzzleForehead = (1 - wEar) * (1 - ss(108, 124, xDraw)) * (1 - ss(68, 78, yDraw));
    const wShort = wEar + wMuzzleForehead;
    const wCheek =
      (1 - wShort) * (1 - ss(118, 132, xDraw)) * ss(66, 76, yDraw) * (1 - ss(98, 112, yDraw));

    const wChest =
      (1 - ss(108, 124, xDraw)) * ss(114, 126, yDraw) * (1 - ss(166, 182, yDraw)) * (1 - ss(22, 30, absZ));
    const wShoulder =
      ss(100, 112, xDraw) * (1 - ss(136, 148, xDraw)) * ss(120, 132, yDraw) * (1 - ss(168, 182, yDraw)) * ss(13, 21, absZ);
    const wThighRump = ss(128, 142, xDraw) * ss(152, 168, yDraw);
    const wPlume = Math.min(1, Math.max(wChest, wShoulder, wThighRump)) * (1 - wShort) * (1 - wCheek);
    const wCoat = Math.max(0, 1 - wShort - wCheek - wPlume);

    const uLen = rand();
    const uWid = rand();
    let lenPx =
      wShort * (1.5 + 0.55 * uLen) +
      wCheek * (2.1 + 0.70 * uLen) +
      wCoat * (2.6 + 0.80 * uLen) +
      wPlume * (3.2 + 1.05 * uLen);
    const widPx =
      wShort * (0.18 + 0.05 * uWid) +
      wCheek * (0.21 + 0.06 * uWid) +
      wCoat * (0.23 + 0.06 * uWid) +
      wPlume * (0.26 + 0.07 * uWid);

    if (artisan) {
      // Short undercoat, main coat and a sparse longer guard layer.
      const layer = uLen < 0.28 ? 0.65 : uLen > 0.93 ? 1.34 : 1;
      lenPx *= layer * (1 + 0.16 * wPlume + 0.11 * wCheek - 0.24 * wShort - 0.35 * ss(210, 232, yDraw));
    }
    if (yDraw > 228.0 && T.y < -0.2) {
      lenPx = Math.min(lenPx, Math.max(1.4, (241.2 - yDraw) / Math.max(0.25, -T.y)));
    }

    const lenWorld = lenPx / SCALE;
    const widWorld = widPx * (artisan ? 0.82 : 1) / SCALE;
    const thickWorld = (((tranMon ? 0.115 : 0.16) * lenPx + 0.30 * widPx) * (0.88 + 0.24 * rand())) / SCALE;

    xBasis.copy(sideX).multiplyScalar(widWorld);
    yBasis.copy(T).multiplyScalar(lenWorld);
    zBasis.copy(normal).multiplyScalar(thickWorld);
    mat.makeBasis(xBasis, yBasis, zBasis);
    mat.setPosition(pos);

    let finite = true;
    for (let k = 0; k < 16; k++) {
      if (!Number.isFinite(mat.elements[k])) {
        finite = false;
        break;
      }
    }
    if (!finite) continue;

    mat.toArray(matrices, activeCount * 16);
    const ao = shade ? shade.getX(i0) * b0 + shade.getX(i1) * b1 + shade.getX(i2) * b2 : 0;
    tones[activeCount * 2] = (0.93 + 0.14 * rand()) * (1 - 0.5 * ao);
    tones[activeCount * 2 + 1] = cavity;
    activeCount++;
  }

  strandGeo.setAttribute(
    'aStrandTone',
    new THREE.InstancedBufferAttribute(tones.subarray(0, activeCount * 2), 2),
  );

  const instanced = new THREE.InstancedMesh(strandGeo, matGroomHair, activeCount);
  instanced.instanceMatrix.array.set(matrices.subarray(0, activeCount * 16));
  instanced.instanceMatrix.needsUpdate = true;
  instanced.frustumCulled = false;
  instanced.computeBoundingSphere();
  return instanced;
}

let sharedAudioCtx: AudioContext | null = null;
let barkRawBytesPromise: Promise<ArrayBuffer | null> | null = null;
let barkAudioBuffer: AudioBuffer | null = null;
let barkDecodePromise: Promise<AudioBuffer | null> | null = null;

function preloadBarkAudio(): Promise<ArrayBuffer | null> {
  if (!barkRawBytesPromise) {
    barkRawBytesPromise = fetch('/audio/nghe-bark.mp3')
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
  }
  return barkRawBytesPromise;
}

async function getBarkAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (barkAudioBuffer) return barkAudioBuffer;
  if (!barkDecodePromise) {
    barkDecodePromise = preloadBarkAudio()
      .then((raw) => (raw ? ctx.decodeAudioData(raw.slice(0)) : null))
      .then((buf) => {
        barkAudioBuffer = buf;
        return buf;
      })
      .catch(() => null);
  }
  return barkDecodePromise;
}

function playLucLacChime(volume = 0.075, delaySec = 0) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime + delaySec;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume, now + 0.006);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    master.connect(ctx.destination);

    const partials: readonly [number, number, number][] = [
      [1520, 0.56, 0.38],
      [2980, 0.31, 0.28],
      [4150, 0.13, 0.17],
    ];
    for (const [freq, amp, decay] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + decay + 0.02);
    }
  } catch {
    // Ignore audio errors in restricted / headless environments
  }
}

function scheduleRealBarkPulses(ctx: AudioContext, buf: AudioBuffer, basePitch: number, startAt: number) {
  const jitter = (Math.random() - 0.5) * 0.03;
  const t0 = Math.max(ctx.currentTime, startAt);
  const src = ctx.createBufferSource();
  const chestBoost = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(basePitch + jitter, t0);
  chestBoost.type = 'lowshelf';
  chestBoost.frequency.setValueAtTime(210, t0);
  chestBoost.gain.setValueAtTime(4.0, t0);
  gain.gain.setValueAtTime(1.0, t0);
  src.connect(chestBoost);
  chestBoost.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

function playFallbackBarkSynth(ctx: AudioContext, basePitch: number) {
  const t0 = ctx.currentTime + 0.01;
  const dur = 0.22;
  const fPeak = 185 * basePitch;
  const osc = ctx.createOscillator();
  const f1 = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(fPeak * 0.72, t0);
  osc.frequency.exponentialRampToValueAtTime(fPeak, t0 + 0.035);
  osc.frequency.exponentialRampToValueAtTime(fPeak * 0.52, t0 + dur);
  f1.type = 'bandpass';
  f1.frequency.setValueAtTime(420, t0);
  f1.frequency.linearRampToValueAtTime(720, t0 + 0.045);
  f1.frequency.exponentialRampToValueAtTime(320, t0 + dur);
  f1.Q.setValueAtTime(2.4, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(0.30, t0 + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.04);
  osc.connect(f1);
  f1.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.06);
}

function playBarkSound(expr: Expr = 'calm') {
  playLucLacChime(0.022, 0.04);
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    const ctx = sharedAudioCtx;
    const basePitch = expr === 'fierce' ? 0.90 : expr === 'sleepy' ? 0.94 : 0.98;
    const startPlayback = () => {
      if (barkAudioBuffer) {
        scheduleRealBarkPulses(ctx, barkAudioBuffer, basePitch, ctx.currentTime);
        return;
      }
      const clickedAt = ctx.currentTime;
      void getBarkAudioBuffer(ctx).then((buf) => {
        if (buf) {
          const elapsed = Math.max(0, ctx.currentTime - clickedAt);
          scheduleRealBarkPulses(ctx, buf, basePitch, ctx.currentTime - Math.min(elapsed, 0.02));
        } else {
          playFallbackBarkSynth(ctx, basePitch);
        }
      });
    };
    if (ctx.state === 'suspended') {
      void ctx.resume().then(startPlayback).catch(() => {});
    } else {
      startPlayback();
    }
  } catch {
    // Ignore audio errors in restricted / headless environments
  }
}

// Single commanding guardian "GÂU!" jaw envelope (~0.48s) while temple echo rings out
function evalBarkEnvelope(elapsedSec: number): number {
  if (elapsedSec < 0 || elapsedSec >= 0.48) return 0;
  if (elapsedSec < 0.085) return smooth(elapsedSec / 0.085);
  if (elapsedSec < 0.215) return 1.0 - 0.12 * smooth((elapsedSec - 0.085) / 0.13);
  if (elapsedSec < 0.46) return 0.88 * (1 - smooth((elapsedSec - 0.215) / 0.245));
  return 0;
}

// Merge only rigid siblings. Eyes, jaw, tassels and the bell keep their own pivots.
function batchCarvings(group: THREE.Group) {
  const batches = new Map<string, THREE.Mesh[]>();
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh) || child.children.length || child.morphTargetInfluences) continue;
    const key = `${child.material.uuid}/${child.renderOrder}/${!!child.geometry.index}/${Object.keys(child.geometry.attributes).sort()}`;
    const batch = batches.get(key) ?? [];
    batch.push(child);
    batches.set(key, batch);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const geometry = mergeGeometries(meshes.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    }));
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, meshes[0].material);
    combined.renderOrder = meshes[0].renderOrder;
    group.remove(...meshes);
    group.add(combined);
  }
}

function addFootprint(root: THREE.Group, body: THREE.BufferGeometry) {
  // Project the actual soles and haunches onto one local XZ mask, not a shadow per toe.
  const size = 256;
  const span = 1.9;
  const pad = document.createElement('canvas');
  pad.width = pad.height = size;
  const ctx = pad.getContext('2d')!;
  const pos = body.getAttribute('position');
  const indices = body.getIndex()!;
  ctx.fillStyle = '#49270e';
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
    if (Math.min(pos.getY(a), pos.getY(b), pos.getY(c)) > SOLE_Y_WORLD + 0.036) continue;
    ctx.beginPath();
    for (const v of [a, b, c]) {
      ctx.lineTo(size * (0.5 + (pos.getX(v) - 0.15) / span), size * (0.5 + pos.getZ(v) / span));
    }
    ctx.fill();
  }
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = size;
  const composite = shadow.getContext('2d')!;
  // A soft outer penumbra and a tighter contact layer; no WebGL shadow pass.
  for (const [blur, opacity] of [[10, 0.23], [2, 0.48]]) {
    composite.shadowColor = '#49270e';
    composite.shadowBlur = blur;
    composite.shadowOffsetX = size;
    composite.globalAlpha = opacity;
    composite.drawImage(pad, -size, 0);
  }
  const map = new THREE.CanvasTexture(shadow);
  map.colorSpace = THREE.SRGBColorSpace;
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(span, span),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(0.15, SOLE_Y_WORLD - 0.001, 0);
  root.add(spot);
}

function addContactShadows(root: THREE.Group) {
  const pad = document.createElement('canvas');
  pad.width = pad.height = 128;
  const ctx = pad.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(69,38,13,0.44)');
  gradient.addColorStop(0.55, 'rgba(69,38,13,0.16)');
  gradient.addColorStop(1, 'rgba(69,38,13,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(pad);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const plane = new THREE.PlaneGeometry(1, 1);
  const shadow = (x: number, z: number, length: number, width: number) => {
    const spot = new THREE.Mesh(plane, material);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(x, SOLE_Y_WORLD - 0.001, z);
    spot.scale.set(length, width, 1);
    root.add(spot);
  };
  shadow(-0.12, 0, 0.88, 1.05);
  for (const side of [-1, 1]) {
    shadow(0.55, side * 0.235, 0.52, 0.39);
    shadow(0.04, side * 0.26, 0.72, 0.36);
  }
}

export function initNgheThree(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.58, 1.58, 1.58, -1.58, 0.1, 20);
  const params = query;

  const fixedAngle = params.has('a3d') ? Number(params.get('a3d')) : null;
  const poseParam = params.get('pose');
  const isPoseLocked =
    poseParam === 'tilt' || poseParam === 'happy' || poseParam === 'hop' || poseParam === 'bark';
  const rawExpr = params.get('expr');
  const exprParam = VALID_EXPRS.includes(rawExpr as Expr) ? (rawExpr as Expr) : null;
  const pawsView = params.get('view') === 'paws';
  const azimuth = ((fixedAngle ?? (pawsView ? 75 : tranMon ? 58 : 4)) * Math.PI) / 180;
  const camY = params.has('y3d') ? Number(params.get('y3d')) : pawsView ? 1.25 : artisan && fixedAngle === null ? 0.72 : 0.08;
  camera.position.set(Math.sin(azimuth) * 6, camY, Math.cos(azimuth) * 6);
  camera.lookAt(0, 0, 0);

  const root = new THREE.Group();
  root.position.y = 0.02;
  scene.add(root);
  if (artisan && !r5) addContactShadows(root);

  const squashGroup = new THREE.Group();
  squashGroup.position.set(0, SOLE_Y_WORLD, 0);
  root.add(squashGroup);
  const squashInner = new THREE.Group();
  squashInner.position.set(0, -SOLE_Y_WORLD, 0);
  squashGroup.add(squashInner);

  const bodyOrnamentsGroup = new THREE.Group();
  squashInner.add(bodyOrnamentsGroup);

  const collarRigGroup = new THREE.Group();
  collarRigGroup.position.set(0.22, 0.24, 0);
  squashInner.add(collarRigGroup);
  const collarInner = new THREE.Group();
  collarInner.position.set(-0.22, -0.24, 0);
  collarRigGroup.add(collarInner);

  const headRigGroup = new THREE.Group();
  headRigGroup.position.copy(HEAD_PIVOT);
  headRigGroup.rotation.order = 'YXZ';
  squashInner.add(headRigGroup);
  const headInner = new THREE.Group();
  headInner.position.copy(HEAD_PIVOT).negate();
  headRigGroup.add(headInner);

  const furSetting = params.get('fur') === 'off' ? 0 : 1;
  const uFurOn = matBody.userData.uFurOn as { value: number } | undefined;
  if (uFurOn) uFurOn.value = furSetting;
  const uFurOnSocket = matBodySocket.userData.uFurOn as { value: number } | undefined;
  if (uFurOnSocket) uFurOnSocket.value = furSetting;
  const groomOn = !clay && params.get('groom') !== 'off';

  // Load master watertight body+ears+paws GLB with analytical normals,
  // multi-radius implicit AO (COLOR_0.r), and seamless sơn then noseMask (COLOR_0.g)
  const baseUrl = import.meta.env.BASE_URL || '/';
  const cleanBase = baseUrl.replace(/\/$/, '');
  const loader = new GLTFLoader();
  const model = r5 ? 'nghe-tran-mon-r5' : r4 ? 'nghe-tran-mon-r4' : r3 ? 'nghe-tran-mon-r3' : tranMon ? 'nghe-tran-mon' : artisan ? 'nghe-artisan' : 'nghe-body';
  loader.load(`${cleanBase}/models/${model}.glb`, (gltf) => {
    const bodyGeos: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.material = matBody;
        mesh.renderOrder = 0;
        bodyGeos.push(mesh.geometry);
      }
    });

    root.add(gltf.scene);
    if (r5 && bodyGeos.length) addFootprint(root, bodyGeos[0]);
    if (groomOn && bodyGeos.length > 0) {
      const compact = matchMedia('(max-width: 600px)').matches;
      const count = r5 && pawsView ? 3500 : params.get('view') === 'head' ? 18000 : compact ? 9000 : 15000;
      const groomMesh = makeInstancedGroomFur(bodyGeos[0], tranMon ? count : 18000);
      groomMesh.renderOrder = 0;
      root.add(groomMesh);
    }
    canvas.dataset.ngheReady = '1';
  });

  // Zone 1 — Proud central Vietnamese cloud-flame crown crest + forehead medallion + flanking curls
  // Flowing continuously backward into the top-center of the carved jade nape mantle (zero floating gap)
  {
    const hitC = hitFromData(anchors.crown.center);
    const normalC = hitC.normal.clone().lerp(new THREE.Vector3(0.40, 0.91, 0).normalize(), 0.45).normalize();
    makeSurfaceManeLock(headInner, hitC.pos.clone().addScaledVector(normalC, -0.20 / SCALE), normalC, 13.6, 1, 0.0, 205);

    const crestPts = anchors.crown.crestSpine.map((d, i) => {
      const t = i / (anchors.crown.crestSpine.length - 1);
      const h = hitFromData(d);
      const frontSoften = smooth(Math.min(1, t / 0.22));
      const rearMerge = smooth(Math.max(0, (t - 0.78) / 0.22));
      const lift =
        (-0.75 * (1 - frontSoften) +
          0.35 * frontSoften +
          1.85 * Math.sin(Math.pow(t, 0.82) * Math.PI) -
          0.65 * Math.pow(t, 2.2) +
          0.45 * rearMerge * (1 - rearMerge) * 4.0) /
        SCALE;
      return h.pos.clone().addScaledVector(h.normal, lift);
    });
    const crestFrontTaper = (t: number) => 0.24 + 0.76 * smooth(Math.min(1, t / 0.22));
    const crestW = (t: number) =>
      (crestFrontTaper(t) * (1.55 + 1.75 * Math.sin(Math.pow(t, 0.85) * Math.PI) - 0.55 * t)) / SCALE;
    const crestD = (t: number) =>
      (crestFrontTaper(t) * (1.65 + 2.95 * Math.sin(Math.pow(t, 0.78) * Math.PI) - 0.75 * t)) / SCALE;
    addChiseledRelief(headInner, crestPts, crestW, crestD, {
      material: matOrnamentCool,
      tubularSegments: 64,
      renderOrder: 1,
      reference: new THREE.Vector3(-0.15, 0.99, 0).normalize(),
      keelScale: 1.18,
    });

    for (const side of [1, -1] as const) {
      const hitFlank = hitFromData(side > 0 ? anchors.crown.flank1 : anchors.crown.flankMinus1);
      const normalFlank = hitFlank.normal.clone().lerp(new THREE.Vector3(0.12, 0.82, side * 0.56).normalize(), 0.48).normalize();
      makeSurfaceManeLock(
        headInner,
        hitFlank.pos.clone().addScaledVector(normalFlank, -0.35 / SCALE),
        normalFlank,
        12.4,
        side,
        side * 0.24,
        214 + (side > 0 ? 1 : 0),
      );

      const hitR1 = hitFromData(side > 0 ? anchors.crown.rear1 : anchors.crown.rearMinus1);
      const normalR1 = hitR1.normal.clone().lerp(new THREE.Vector3(-0.46, 0.66, side * 0.59).normalize(), 0.48).normalize();
      makeSurfaceManeLock(
        headInner,
        hitR1.pos.clone().addScaledVector(normalR1, -0.35 / SCALE),
        normalR1,
        11.2,
        (-side) as 1 | -1,
        side * 0.20,
        236 + (side > 0 ? 1 : 0),
      );
    }
  }

  // Zone 2 — Cheek-Temple Frame (2 clean, non-colliding Phật ốc curls per side bridging ear-root into nape mantle)
  for (const side of [1, -1] as const) {
    const hits = anchors.templeCurls[String(side) as '1' | '-1'];
    const specs: [number, number, number, [number, number, number], number][] = [
      [0.20, 10.4, 0.18, [-0.52, 0.14, side * 0.84], 220],
      [0.15, 9.6, 0.26, [-0.22, -0.32, side * 0.92], 225],
    ];
    specs.forEach(([zFlare, curlSize, rollAbs, targetN, seedBase], idx) => {
      const hit = hitFromData(hits[idx]);
      const normal = hit.normal.clone().lerp(new THREE.Vector3(...targetN).normalize(), 0.45).normalize();
      const anchor = hit.pos
        .clone()
        .add(new THREE.Vector3(0, 0, (side * zFlare) / SCALE))
        .addScaledVector(normal, -0.40 / SCALE);
      makeSurfaceManeLock(headInner, anchor, normal, curlSize, side, side * rollAbs, seedBase + (side > 0 ? 1 : 0));
    });
  }

  // Zone 3 — Cohesive Continuous Carved Jade Nape Mane Mantle + 5 nestled lower-hem Phật ốc curls
  makeContinuousNapeMantle(headInner);

  // Tail pivot locked onto real posterior rump skin
  const tailRootHit = hitFromData(anchors.tailPivot);
  const tailPivot = tailRootHit.pos.clone().addScaledVector(tailRootHit.normal, -2.5 / SCALE);
  tailPivot.z = 0;

  // Undulating dorsal spine keel (Kỳ sống lưng)
  const spineLifts = [-2.2, 0.4, 0.8, 1.4, 2.2, 2.8, 3.3, 3.6];
  const spinePts = anchors.spine.map((d, idx) => {
    const hit = hitFromData(d);
    const p = hit.pos.clone().addScaledVector(hit.normal, spineLifts[idx] / SCALE);
    p.z = 0;
    return p;
  });
  spinePts.push(tailPivot.clone());
  addSculptedFlame(
    bodyOrnamentsGroup,
    spinePts,
    (t) => ((2.9 + 2.3 * t + 0.75 * Math.sin(t * Math.PI * 4.0) * Math.sin(t * Math.PI)) * Math.min(1, t / 0.18) + 0.12) / SCALE,
    (t) => ((2.4 + 1.9 * t) * Math.min(1, t / 0.18) + 0.12) / SCALE,
    {
      material: matOrnamentWarm,
      ridge: 0.14,
      tubularSegments: 80,
      radialSegments: 10,
      renderOrder: 0,
    },
  );

  // Articulated wagging volumetric red S-flame tail below crown apex
  const tailGroup = new THREE.Group();
  tailGroup.position.copy(tailPivot);
  tailGroup.rotation.order = 'YXZ';
  squashInner.add(tailGroup);
  const tp = (x: number, y: number, z: number) => worldPoint(x, y, z).sub(tailPivot);

  const mainPlumePts = [
    [181, 194, 0],
    [195, 204, 0],
    [211, 199, 0],
    [220, 179, 0],
    [217, 154, 0],
    [219, 130, 0],
    [216, 116, 0],
    [217, 104, 0],
  ].map(([x, y, z]) => tp(x, y, z));
  const mainPlumeW = (t: number) =>
    ((7.5 * (1 - t) + 7.2 * Math.sin(Math.pow(t, 0.72) * Math.PI) + 1.0) * (1 - (tranMon ? 0.36 : 0.72) * Math.pow(t, 2.4))
      + (r4 ? 1.45 * Math.exp(-(((t - 0.13) / 0.13) ** 2)) : 0)) / SCALE;
  addSculptedFlame(tailGroup, mainPlumePts, mainPlumeW, (t) => mainPlumeW(t) * 0.78, {
    material: matOrnamentWarm,
    ridge: 0.16,
    tubularSegments: 72,
    radialSegments: 14,
    renderOrder: 0,
  });

  const outerUpperPts = [
    [216, 154, 0],
    [227, 141, 0],
    [235, 126, 0],
    [233, 110, 0],
  ].map(([x, y, z]) => tp(x, y, z));
  const rootTaper = (t: number) => 0.12 + 0.88 * smooth(Math.min(1, t / 0.22));
  const outerUpperW = (t: number) =>
    ((7.4 * (1 - t) + 2.6 * Math.sin(t * Math.PI) + 0.6) * (1 - 0.78 * t * t) * rootTaper(t)) / SCALE;
  addSculptedFlame(tailGroup, outerUpperPts, outerUpperW, (t) => outerUpperW(t) * 0.76, {
    material: matOrnamentWarm,
    ridge: 0.18,
    tubularSegments: 52,
    radialSegments: 12,
    renderOrder: 0,
  });

  const outerMidPts = [
    [215, 175, 0],
    [229, 165, 0],
    [240, 152, 0],
    [241, 137, 0],
  ].map(([x, y, z]) => tp(x, y, z));
  const outerMidW = (t: number) =>
    ((7.6 * (1 - t) + 2.4 * Math.sin(t * Math.PI) + 0.6) * (1 - 0.78 * t * t) * rootTaper(t)) / SCALE;
  addSculptedFlame(tailGroup, outerMidPts, outerMidW, (t) => outerMidW(t) * 0.74, {
    material: matOrnamentWarm,
    ridge: 0.18,
    tubularSegments: 52,
    radialSegments: 12,
    renderOrder: 0,
  });

  const outerLowerPts = [
    [205, 196, 0],
    [222, 192, 0],
    [235, 181, 0],
    [239, 167, 0],
  ].map(([x, y, z]) => tp(x, y, z));
  const outerLowerW = (t: number) =>
    ((6.8 * (1 - t) + 2.2 * Math.sin(t * Math.PI) + 0.5) * (1 - 0.78 * t * t) * rootTaper(t)) / SCALE;
  addSculptedFlame(tailGroup, outerLowerPts, outerLowerW, (t) => outerLowerW(t) * 0.72, {
    material: matOrnamentWarm,
    ridge: 0.18,
    tubularSegments: 48,
    radialSegments: 12,
    renderOrder: 0,
  });

  for (const side of [1, -1]) {
    const lowerWingPts = [
      [194, 196, side * 1.2],
      [211, 186, side * 10.6],
      [221, 166, side * 12.6],
      [222, 144, side * 9.0],
      [217, 127, side * 4.2],
    ].map(([x, y, z]) => tp(x, y, z));
    const lowerWingW = (t: number) =>
      ((6.4 * (1 - t) + 2.8 * Math.sin(t * Math.PI) + 0.5) * (1 - 0.80 * t * t) * rootTaper(t)) / SCALE;
    addSculptedFlame(tailGroup, lowerWingPts, lowerWingW, (t) => lowerWingW(t) * 0.86, {
      material: matOrnamentWarm,
      ridge: 0.14,
      tubularSegments: 54,
      radialSegments: 12,
      renderOrder: 0,
    });

    const upperWingPts = [
      [215, 168, side * 1.0],
      [220, 145, side * 8.8],
      [222, 127, side * 6.8],
      [217, 111, side * 2.6],
    ].map(([x, y, z]) => tp(x, y, z));
    const upperWingW = (t: number) =>
      ((5.4 * (1 - t) + 2.0 * Math.sin(t * Math.PI) + 0.4) * (1 - 0.82 * t * t) * rootTaper(t)) / SCALE;
    addSculptedFlame(tailGroup, upperWingPts, upperWingW, (t) => upperWingW(t) * 0.86, {
      material: matOrnamentWarm,
      ridge: 0.14,
      tubularSegments: 48,
      radialSegments: 10,
      renderOrder: 0,
    });
  }

  const rearCrestPts = [
    [194, 198, 0],
    [214, 188, 0],
    [226, 170, 0],
    [228, 148, 0],
    [224, 130, 0],
  ].map(([x, y, z]) => tp(x, y, z));
  const rearCrestW = (t: number) =>
    ((5.2 * (1 - t) + 2.6 * Math.sin(t * Math.PI) + 0.4) * (1 - 0.80 * t * t) * rootTaper(t)) / SCALE;
  addSculptedFlame(tailGroup, rearCrestPts, rearCrestW, (t) => rearCrestW(t) * 0.92, {
    material: matOrnamentWarm,
    ridge: 0.22,
    tubularSegments: 50,
    radialSegments: 12,
    renderOrder: 0,
  });

  for (const side of [1, -1]) {
    makeRuyiFlankScroll(tailGroup, tailPivot, {
      side,
      stemStart: [201, 196, side * 12.2],
      centerX: 213,
      centerY: 182,
      baseZ: 16.0,
      bowZ: 1.6,
      outerRadius: 8.6,
      turns: 1.45,
      radiusAt: (t) => (2.25 * (1 - 0.56 * t) + 0.55) / SCALE,
      depthScale: 0.88,
      tubularSegments: 64,
    });

    makeRuyiFlankScroll(tailGroup, tailPivot, {
      side,
      stemStart: [216, 164, side * 15.2],
      centerX: 221,
      centerY: 151,
      baseZ: 13.6,
      bowZ: 1.2,
      outerRadius: 6.2,
      turns: 1.35,
      radiusAt: (t) => (1.75 * (1 - 0.56 * t) + 0.45) / SCALE,
      depthScale: 0.86,
      tubularSegments: 52,
    });
  }

  makeFlameTipFinial(
    tailGroup,
    mainPlumePts[mainPlumePts.length - 2],
    mainPlumePts[mainPlumePts.length - 1],
    {
      curlRadius: 4.8 / SCALE,
      turns: 1.05,
      zWave: 0.8 / SCALE,
      radiusAt: (t) => ((1.05 * (1 - 0.60 * t) + 0.30) * Math.min(1, t / 0.12 + 0.45)) / SCALE,
    },
  );

  // True 2-strand helically twisted Vietnamese silk cord + Hoa Cúc rosettes + gilded tassels + antique Lục Lạc Đình Cổ bell
  const tasselPendulumGroups = clay ? [] : makeBraidedCollar(collarInner);
  const bellPendulumGroup = clay ? new THREE.Group() : makeAntiqueLucLacBell(collarInner);
  const bellPivot = toVec3(anchors.bell.collarDip);
  const bellOffset = toVec3(anchors.bell.chestHit.pos).sub(bellPivot);

  // 16 Master-Carved Guardian Claws & Toe-Sheath Collars across all 4 paws
  makeArtisanClaws(bodyOrnamentsGroup);

  // Chiseled-bevel temple body reliefs + tucked ear-root Phật ốc
  for (const side of [1, -1] as const) {
    makeEarRootCurl(side, headInner);
    if (clay) continue;
    makeShoulderWings(side, bodyOrnamentsGroup);
    makeHaunchMedallions(side, bodyOrnamentsGroup);
    makeFrontLegCrests(side, bodyOrnamentsGroup);
  }

  // Dignified guardian eyes, chiseled cloud brows, nostril-wing scrolls, crisp philtrum, calm closed smile, subtle pearl tips & articulated barking mouth
  const unifiedEyes: ReturnType<typeof makeUnifiedEye>[] = [];
  const gazeGroups: THREE.Group[] = [];
  const browRigs: BrowRig[] = [];
  for (const side of [1, -1] as const) {
    const eye = makeUnifiedEye(side, headInner);
    unifiedEyes.push(eye);
    gazeGroups.push(eye.gazeGroup);
    browRigs.push(makeCarvedBrowScroll(side, headInner));
    if (r4 && groomOn) makeMuzzleHairs(headInner, side);
    if (headStudy) makeCheekCloud(headInner, side);
    else makeNoseBridgeScrolls(side, headInner);
  }
  if (!clay) makePhiltrumGroove(headInner);
  const mouthRig = makeUnifiedMouth(headInner);
  const fangsRig = makeUnifiedFangs(headInner);
  const barkMouthRig = makeBarkMouthRig(headInner);

  if (r5) {
    for (const group of [bodyOrnamentsGroup, headInner, tailGroup]) batchCarvings(group);
    collarInner.traverse(obj => {
      if (obj instanceof THREE.Group) batchCarvings(obj);
    });
  }

  const controls = new OrbitControls(camera, canvas);
  const gallery = canvas.closest('[data-nghe-gallery]') !== null;
  if (gallery) canvas.style.touchAction = 'pan-y';
  controls.target.set(0, 0, 0);
  if (params.get('view') === 'head' || pawsView) {
    controls.target.set(0.42, pawsView ? -0.78 : 0.72, 0);
    camera.position.add(controls.target);
    camera.zoom = pawsView ? 3.3 : 2.65;
    camera.updateProjectionMatrix();
  } else if (gallery) {
    camera.zoom = 1.18;
    camera.updateProjectionMatrix();
  }
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = Math.PI * 0.28;
  controls.maxPolarAngle = Math.PI * 0.66;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isExprLocked = exprParam !== null;
  const isNeutralStatic = (fixedAngle !== null || still) && !isPoseLocked;
  controls.autoRotate = !gallery && !still && fixedAngle === null && !isPoseLocked && !isExprLocked;
  controls.autoRotateSpeed = 0.22;

  let visible = true;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(canvas);
  const clock = new THREE.Clock();

  // 5 Living Facial Expressions
  let manualExpr: Expr =
    exprParam ?? (poseParam === 'happy' || poseParam === 'bark' ? 'happy' : poseParam === 'tilt' ? 'curious' : 'calm');
  let currentExpr: Expr = manualExpr;
  let exprLockedRuntime = isExprLocked;
  const exprWeights: Record<Expr, number> = {
    calm: manualExpr === 'calm' ? 1 : 0,
    happy: manualExpr === 'happy' ? 1 : 0,
    curious: manualExpr === 'curious' ? 1 : 0,
    fierce: manualExpr === 'fierce' ? 1 : 0,
    sleepy: manualExpr === 'sleepy' ? 1 : 0,
  };

  // Bark State (dignified seated chầu — zero hop/jump)
  let squash = 0;
  let barkStartAt = -Infinity;
  let jawOpen = poseParam === 'bark' ? 0.92 : 0;
  if (!still && !isPoseLocked) {
    void preloadBarkAudio();
  }

  // Mood, Petting, Idle Sleep & Blink State
  let happyUntil = 0;
  let curiousUntil = 0;
  let petUntil = 0;
  let earExcitedUntil = 0;
  let autoSleep = false;
  let pressAt = 0;
  let downAt = { x: 0, y: 0 };
  let pressMoved = false;
  let hovered = false;
  let hoveringHead = false;
  let petAccum = 0;
  let lastCanvasPt: { x: number; y: number } | null = null;
  let lastWindowPt: { x: number; y: number; at: number } | null = null;
  let pointerNX = 0;
  let pointerNY = 0;
  let lastPointerAt = -Infinity;
  let lastActivityAt = performance.now();

  const blinkEnabled = !still && fixedAngle === null && !isPoseLocked && !isExprLocked;
  let blinkUntil = 0;
  let doubleBlinkAt = 0;
  let nextBlinkAt = performance.now() + 2400 + Math.random() * 2400;

  // Ambient Idle Look & Ear Twitch State
  let nextAmbientAt = performance.now() + 4000 + Math.random() * 4000;
  let ambientYaw = 0;
  let ambientPitch = 0;
  let ambientRoll = 0;
  let earTwitchL = 0;
  let earTwitchR = 0;

  // Smoothed Rig Values
  const headRot = new THREE.Vector3(0, 0, 0);
  const earPerk = new THREE.Vector2(0, 0);
  let gazeYaw = 0;
  let gazePitch = 0;
  let tailPhase = 0;
  let tailExcite = 0;

  // 2-axis Damped Spring-Pendulum for Antique Lục Lạc Bell & Tassels
  let bellSwingX = 0;
  let bellSwingZ = 0;
  let bellVelX = 0;
  let bellVelZ = 0;
  let prevAzimuth = Math.atan2(camera.position.x, camera.position.z);
  let prevPolar = Math.acos(Math.max(-1, Math.min(1, camera.position.y / Math.max(0.001, camera.position.length()))));

  const headWorldCenter = new THREE.Vector3(0.38, 0.72, 0);
  const headProj = new THREE.Vector3();

  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

  const bark = document.createElement('span');
  bark.className = 'bark3d';
  bark.textContent = document.documentElement.lang === 'en' ? 'woof!' : 'gâu!';
  if (!r4 && !clay) canvas.parentElement?.appendChild(bark);

  const container = canvas.closest('.nghe-three') ?? canvas.parentElement;
  const exprButtons = Array.from(container?.querySelectorAll<HTMLButtonElement>('[data-expr]') ?? []);
  const syncExprPills = (active: Expr) => {
    for (const btn of exprButtons) {
      btn.classList.toggle('is-active', btn.dataset.expr === active);
      btn.setAttribute('aria-pressed', String(btn.dataset.expr === active));
    }
  };
  syncExprPills(manualExpr);

  for (const btn of exprButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.expr as Expr | undefined;
      if (!next || !VALID_EXPRS.includes(next)) return;
      exprLockedRuntime = false;
      manualExpr = next;
      autoSleep = false;
      happyUntil = 0;
      curiousUntil = 0;
      lastActivityAt = performance.now();
      syncExprPills(manualExpr);
    });
  }

  window.addEventListener(
    'pointermove',
    (event) => {
      if (still || isPoseLocked) return;
      const now = performance.now();
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const spanX = Math.max(rect.width * 0.65, 260);
      const spanY = Math.max(rect.height * 0.65, 260);
      pointerNX = clamp((event.clientX - cx) / spanX, -1, 1);
      pointerNY = clamp((event.clientY - cy) / spanY, -1, 1);
      lastPointerAt = now;
      lastActivityAt = now;
      if (autoSleep) {
        autoSleep = false;
        syncExprPills(manualExpr);
      }

      if (lastWindowPt && !exprLockedRuntime && manualExpr === 'calm') {
        const dtMs = Math.max(1, now - lastWindowPt.at);
        const speed = (Math.hypot(event.clientX - lastWindowPt.x, event.clientY - lastWindowPt.y) / dtMs) * 1000;
        const nearCanvas =
          event.clientX >= rect.left - 30 &&
          event.clientX <= rect.right + 30 &&
          event.clientY >= rect.top - 30 &&
          event.clientY <= rect.bottom + 30;
        if (nearCanvas && speed > 950 && now > curiousUntil + 600) {
          curiousUntil = now + 1700;
          earExcitedUntil = Math.max(earExcitedUntil, now + 900);
        }
      }
      lastWindowPt = { x: event.clientX, y: event.clientY, at: now };
    },
    { passive: true },
  );

  canvas.addEventListener('pointerenter', () => {
    hovered = true;
  });
  canvas.addEventListener('pointerleave', () => {
    hovered = false;
    hoveringHead = false;
    lastCanvasPt = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const now = performance.now();
    pressAt = now;
    downAt = { x: event.clientX, y: event.clientY };
    lastCanvasPt = { x: event.clientX, y: event.clientY };
    pressMoved = false;
    lastActivityAt = now;
    if (autoSleep) {
      autoSleep = false;
      syncExprPills(manualExpr);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const now = performance.now();
    if (pressAt && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 7) pressMoved = true;

    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      headInner.updateMatrixWorld(true);
      headWorldCenter.set(0.38, 0.72, 0).applyMatrix4(headInner.matrixWorld);
      headProj.copy(headWorldCenter).project(camera);
      const overHead = Math.hypot(ndcX - headProj.x, ndcY - headProj.y) < 0.44 * camera.zoom;
      hoveringHead = overHead;
      if (overHead && lastCanvasPt) {
        const moveDist = Math.hypot(event.clientX - lastCanvasPt.x, event.clientY - lastCanvasPt.y);
        if (moveDist > 1 && moveDist < 60) {
          petAccum = Math.min(80, petAccum + moveDist);
          if (petAccum > 24) {
            petUntil = now + 1100;
          }
        }
      }
      lastCanvasPt = { x: event.clientX, y: event.clientY };
    }
  });

  function barkOnce() {
    const now = performance.now();
    lastActivityAt = now;
    barkStartAt = now;
    if (!r4) happyUntil = now + 1800;
    earExcitedUntil = now + 1100;
    bellVelX += (Math.random() > 0.5 ? 1 : -1) * 0.65;
    bellVelZ += 0.95;
    if (!r4 && !clay) {
      bark.classList.remove('on');
      void bark.offsetWidth;
      bark.classList.add('on');
    }
    if (!isPoseLocked) playBarkSound(currentExpr);
  }

  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) barkOnce();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      controls.rotateLeft((event.key === 'ArrowLeft' ? 15 : -15) * DEG);
    }
  });
  canvas.addEventListener('pointercancel', () => { pressAt = 0; });
  canvas.addEventListener('pointerup', (event) => {
    const now = performance.now();
    const held = now - pressAt;
    pressAt = 0;
    lastActivityAt = now;
    if (autoSleep) {
      autoSleep = false;
      syncExprPills(manualExpr);
    }
    if (!pressMoved && held < 300 && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) < 6) {
      barkOnce();
    }
  });

  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.floor(canvas.clientWidth * renderer.getPixelRatio()) ||
        canvas.height !== Math.floor(canvas.clientHeight * renderer.getPixelRatio())) {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      const aspect = width / height;
      const half = 1.58;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
    }

    const dt = Math.min(0.05, Math.max(0.001, clock.getDelta()));
    const t = still ? 0 : clock.getElapsedTime();
    const now = performance.now();

    const heldSquint = pressAt > 0 && !pressMoved && now - pressAt > 380;
    const isPetted = now < petUntil;
    if (!exprLockedRuntime && manualExpr === 'calm' && !isPoseLocked && !still) {
      if (now - lastActivityAt > 18000 && !autoSleep) {
        autoSleep = true;
        syncExprPills('sleepy');
      }
    }
    const autoHappy = !exprLockedRuntime && (now < happyUntil || heldSquint || isPetted);
    const autoCurious = !exprLockedRuntime && !autoHappy && now < curiousUntil;
    const activeExpr: Expr = exprLockedRuntime
      ? manualExpr
      : manualExpr !== 'calm'
        ? manualExpr
        : autoHappy
          ? 'happy'
          : autoCurious
            ? 'curious'
            : autoSleep
              ? 'sleepy'
              : 'calm';
    currentExpr = activeExpr;

    const exprRate = exprLockedRuntime ? 1 : 1 - Math.exp(-dt * 12.0);
    for (const key of VALID_EXPRS) {
      const targetW = key === activeExpr ? 1 : 0;
      exprWeights[key] += (targetW - exprWeights[key]) * exprRate;
    }
    const wHappy = exprWeights.happy;
    const wCurious = exprWeights.curious;
    const wFierce = exprWeights.fierce;
    const wSleepy = exprWeights.sleepy;

    let breath = 0;
    let blinkY = 1;

    if (isPoseLocked) {
      if (poseParam === 'tilt') {
        headRot.set(0.12, 0.20, 0.08);
        earPerk.set(0.10, -0.04);
        gazeYaw = 0.16;
        gazePitch = 0.06;
        bellSwingX = 0.08;
        bellSwingZ = 0.14;
        tailGroup.rotation.set(0, 0.12, 0.12 * 0.18);
        breath = 0.8;
        squash = 0;
        jawOpen = 0;
        root.position.y = 0.02;
      } else if (poseParam === 'happy') {
        headRot.set(-0.11, -0.14, 0.10);
        earPerk.set(0.12, 0.12);
        gazeYaw = 0;
        gazePitch = 0.03;
        tailGroup.rotation.set(0, 0.18, 0.18 * 0.18);
        bellSwingX = -0.06;
        bellSwingZ = -0.16;
        breath = 0.4;
        squash = 0;
        jawOpen = 0;
        root.position.y = 0.02;
      } else if (poseParam === 'bark') {
        headRot.set(-0.05, -0.06, 4 * DEG);
        earPerk.set(0.14, 0.14);
        gazeYaw = 0;
        gazePitch = 0.03;
        tailGroup.rotation.set(0, 0.18, 0.18 * 0.18);
        bellSwingX = 0.10;
        bellSwingZ = 0.16;
        breath = 0.5;
        squash = 0;
        jawOpen = 0.92;
        root.position.y = 0.02;
      } else {
        // poseParam === 'hop'
        root.position.y = 0.18;
        squash = 0.055;
        headRot.set(0, 0, 0);
        earPerk.set(0.14, 0.14);
        gazeYaw = 0;
        gazePitch = 0.05;
        bellSwingX = 0.18;
        bellSwingZ = 0.12;
        tailGroup.rotation.set(0, 0.16, 0.16 * 0.18);
        breath = 0;
        jawOpen = 0;
      }
    } else if (isNeutralStatic) {
      headRot.set(
        10 * DEG * wCurious,
        0,
        0.06 * wFierce - 0.08 * wSleepy,
      );
      earPerk.set(
        0.11 * wHappy + 0.13 * wCurious + 0.14 * wFierce - 0.12 * wSleepy,
        0.11 * wHappy - 0.05 * wCurious + 0.14 * wFierce - 0.12 * wSleepy,
      );
      gazeYaw = 0;
      gazePitch = 0;
      bellSwingX = 0;
      bellSwingZ = 0;
      tailGroup.rotation.set(0, 0, 0);
      breath = 0;
      squash = 0;
      jawOpen = still ? 0 : evalBarkEnvelope((now - barkStartAt) / 1000);
      root.position.y = 0.02;
      blinkY = 1;
    } else {
      // 1. Single articulated bark
      jawOpen = barkStartAt > -Infinity ? evalBarkEnvelope((now - barkStartAt) / 1000) : 0;

      // 2. Living Breathing Idle + Subtle Bark Chest Expansion (paws stay planted)
      const breathFreq = 1.85 - 0.75 * wSleepy;
      const idleBreath = Math.sin(t * breathFreq) * 0.78 + Math.sin(t * breathFreq * 2 - 0.7) * 0.22;
      breath = clamp(idleBreath + 0.24 * jawOpen, -1, 1);
      root.position.y = 0.02;
      squash = 0;

      // 4. Petting Decay
      petAccum = Math.max(0, petAccum - dt * 22);

      // 5. Cursor Tracking vs Ambient Idle + Expression Head Pose + Proud Bark Lift
      const pointerActive = now - lastPointerAt < 4500 && wSleepy < 0.5;
      if (!pointerActive && now > nextAmbientAt) {
        nextAmbientAt = now + 4000 + Math.random() * 4000;
        ambientYaw = (Math.random() - 0.5) * 0.24;
        ambientPitch = (Math.random() - 0.35) * 0.14;
        ambientRoll = (Math.random() - 0.5) * 0.14;
        if (Math.random() < 0.65 && wSleepy < 0.5) {
          if (Math.random() < 0.5) earTwitchL = 0.11;
          else earTwitchR = 0.11;
        }
      }
      earTwitchL *= Math.exp(-dt * 7.5);
      earTwitchR *= Math.exp(-dt * 7.5);

      let targetYaw = ambientYaw * (1 - 0.75 * wSleepy);
      let targetPitch = ambientPitch * (1 - 0.75 * wSleepy) + 0.012 * breath;
      let targetRoll = ambientRoll * (1 - 0.85 * wSleepy);
      let targetGazeYaw = targetYaw * 0.55;
      let targetGazePitch = targetPitch * 0.55;

      if (pointerActive) {
        targetYaw = clamp(-0.04 + pointerNX * 0.22, -0.24, 0.24);
        targetPitch = clamp(-pointerNY * 0.14 + 0.012 * breath, -0.15, 0.15);
        targetRoll = clamp(-pointerNX * 0.085 + pointerNY * 0.035, -0.12, 0.12);
        targetGazeYaw = clamp(pointerNX * 0.19, -0.19, 0.19);
        targetGazePitch = clamp(-pointerNY * 0.12, -0.12, 0.12);
      }

      if (isPetted) {
        targetRoll = clamp(targetRoll + 0.10, -0.14, 0.14);
        targetPitch = clamp(targetPitch + 0.055, -0.15, 0.15);
      }

      const drowsyNod = wSleepy * (-0.085 + 0.038 * Math.sin(t * 1.1));
      const exprRoll = 10 * DEG * wCurious;
      const barkPitch = 5 * DEG * Math.min(1, jawOpen * 1.15);
      const exprPitch = 0.06 * wFierce + drowsyNod + barkPitch;

      targetRoll = clamp(targetRoll + exprRoll, -0.28, 0.28);
      targetPitch = clamp(targetPitch + exprPitch, -0.24, 0.24);

      const headLerp = 1 - Math.exp(-dt * (r5 ? 4.8 : 6.5));
      headRot.x += (targetRoll - headRot.x) * headLerp;
      headRot.y += (targetYaw - headRot.y) * headLerp;
      headRot.z += (targetPitch - headRot.z) * headLerp;

      const gazeLerp = 1 - Math.exp(-dt * (r5 ? 15 : 12));
      gazeYaw += (targetGazeYaw - gazeYaw) * gazeLerp;
      gazePitch += (targetGazePitch - gazePitch) * gazeLerp;

      // 6. Ear Alert Perk, Expression Posture & Cozy Relaxation
      const excitedEar = now < earExcitedUntil ? 0.06 : pointerActive ? 0.03 : 0;
      const cozyRelax = isPetted ? -0.05 : 0;
      const earBreath = 0.014 * breath;
      const exprEarL = 0.11 * wHappy + 0.13 * wCurious + 0.14 * wFierce - 0.12 * wSleepy;
      const exprEarR = 0.11 * wHappy - 0.05 * wCurious + 0.14 * wFierce - 0.12 * wSleepy;
      const targetEarL = clamp(exprEarL + excitedEar + cozyRelax + earTwitchL + earBreath, -0.14, 0.16);
      const targetEarR = clamp(exprEarR + excitedEar + cozyRelax + earTwitchR + earBreath, -0.14, 0.16);
      const earLerp = 1 - Math.exp(-dt * 11.0);
      earPerk.x += (targetEarL - earPerk.x) * earLerp;
      earPerk.y += (targetEarR - earPerk.y) * earLerp;

      // 7. Natural Random Blinks + Occasional Cute Double-Blink
      if (blinkEnabled) {
        if (doubleBlinkAt > 0 && now >= doubleBlinkAt) {
          blinkUntil = now + 130;
          doubleBlinkAt = 0;
        } else if (now > nextBlinkAt) {
          blinkUntil = now + 140;
          if (Math.random() < 0.22) {
            doubleBlinkAt = now + 230;
          }
          nextBlinkAt = now + 2400 + Math.random() * 2800;
        }
        if (now < blinkUntil) {
          const u = 1 - (blinkUntil - now) / 140;
          blinkY = 1 - 0.88 * Math.sin(clamp(u, 0, 1) * Math.PI);
        }
      }

      // 8. Expressive Fire-Tail Phase Accumulator (ZERO phase jump!)
      const targetExcite =
        wHappy > 0.4 || hoveringHead ? 1 : hovered ? 0.55 : wSleepy > 0.5 ? -0.45 : 0;
      tailExcite += (targetExcite - tailExcite) * (1 - Math.exp(-dt * 5.0));
      const wagFreq = Math.max(0.8, 2.1 + tailExcite * 7.4);
      const wagAmp = Math.max(0.015, 0.055 + tailExcite * 0.135);
      tailPhase += wagFreq * dt;
      tailGroup.rotation.y = Math.sin(tailPhase) * wagAmp;
      tailGroup.rotation.z = Math.cos(tailPhase * 2) * (0.014 + tailExcite * 0.022) + tailExcite * 0.03;

      // 9. 2-Axis Damped Spring-Pendulum for Lục Lạc Bell & Silk Tassels
      controls.update();
      const curAz = Math.atan2(camera.position.x, camera.position.z);
      const curPol = Math.acos(Math.max(-1, Math.min(1, camera.position.y / Math.max(0.001, camera.position.length()))));
      let dAz = curAz - prevAzimuth;
      if (dAz > Math.PI) dAz -= Math.PI * 2;
      if (dAz < -Math.PI) dAz += Math.PI * 2;
      const dPol = curPol - prevPolar;
      prevAzimuth = curAz;
      prevPolar = curPol;

      const azVel = dAz / dt;
      const polVel = dPol / dt;
      const extX = clamp(-azVel * 2.4, -18, 18) + Math.sin(t * 1.85 - 0.4) * 0.35;
      const extZ = clamp(Math.abs(azVel) * 0.8 + polVel * 1.8 + jawOpen * 1.4, -18, 22) + breath * 0.45;
      const omega = 11.0;
      const zeta = 0.18;
      const substeps = 2;
      const h = dt / substeps;
      for (let s = 0; s < substeps; s++) {
        const accX = -omega * omega * bellSwingX - 2 * zeta * omega * bellVelX + extX;
        const accZ = -omega * omega * bellSwingZ - 2 * zeta * omega * bellVelZ + extZ;
        bellVelX += accX * h;
        bellVelZ += accZ * h;
        bellSwingX = clamp(bellSwingX + bellVelX * h, -0.26, 0.26);
        bellSwingZ = clamp(bellSwingZ + bellVelZ * h, -0.10, 0.28);
        if (bellSwingZ <= -0.099 && bellVelZ < 0) bellVelZ = -bellVelZ * 0.35;
      }
    }

    if (isPoseLocked || isNeutralStatic) {
      controls.update();
    }

    // Apply unified articulation uniforms + mirrored JS rig transforms
    livingUniforms.uHeadRot.value.copy(headRot);
    livingUniforms.uEarPerk.value.copy(earPerk);
    livingUniforms.uBreath.value = breath;
    livingUniforms.uSquash.value = squash;
    livingUniforms.uJawOpen.value = jawOpen;

    headRigGroup.rotation.set(headRot.x, headRot.y, headRot.z, 'YXZ');
    squashGroup.scale.set(1 - 0.42 * squash, 1 + squash, 1 - 0.42 * squash);
    collarRigGroup.scale.set(1 + 0.015 * breath, 1, 1 + 0.015 * breath);
    collarRigGroup.position.set(0.22, 0.24 + 0.005 * breath, 0);

    bellPendulumGroup.rotation.set(bellSwingX, 0, bellSwingZ);
    if (r5 && !clay) {
      bellShadow.copy(bellOffset).applyQuaternion(bellPendulumGroup.quaternion).add(bellPivot);
      bellShadow.y -= 0.025;
    }
    for (const { group, side } of tasselPendulumGroups) {
      group.rotation.set(bellSwingX * 1.15 + side * 0.025 * breath, 0, bellSwingZ * 1.12);
    }

    for (const g of gazeGroups) {
      g.rotation.set(0, gazeYaw, gazePitch, 'YXZ');
    }

    const eyeScaleXZ = 1 + 0.10 * wCurious;
    const exprEyeY = 1 * exprWeights.calm + 0.54 * wHappy + 1.10 * wCurious + 0.80 * wFierce + 0.34 * wSleepy;
    const eyeScaleY = exprEyeY * blinkY;
    const eyeLiftY = (0.45 * wHappy) / SCALE;
    for (const { eyeGroup, baseY, blink } of unifiedEyes) {
      if (blink) blink(exprEyeY * Math.max(0, (blinkY - 0.12) / 0.88));
      else eyeGroup.scale.set(eyeScaleXZ, eyeScaleY, eyeScaleXZ);
      eyeGroup.position.y = baseY + eyeLiftY;
    }

    const browTiltRad = (-3 * wHappy + 11 * wFierce - 2 * wSleepy + (tranMon ? 5 * exprWeights.calm : 0)) * DEG;
    for (const { browGroup, browPivot, browFwd, side } of browRigs) {
      const liftPx =
        side > 0
          ? 1.8 * wHappy + 2.4 * wCurious - 2.0 * wFierce - 0.8 * wSleepy
          : 1.8 * wHappy - 0.4 * wCurious - 2.0 * wFierce - 0.8 * wSleepy;
      browGroup.position.copy(browPivot).add(new THREE.Vector3(0, liftPx / SCALE, 0));
      if (tranMon) {
        browGroup.position.y -= ((r3 ? 2.3 : 1.85) - 0.8 * wHappy) / SCALE;
        browGroup.position.x += (r3 ? 2.05 - 0.5 * liftPx : 1.8) / SCALE;
      }
      browGroup.quaternion.setFromAxisAngle(browFwd, -side * browTiltRad);
    }

    mouthRig.mouthGroup.scale.set(
      1 + 0.06 * wHappy + 0.04 * wFierce - 0.04 * wSleepy,
      1 + 0.15 * wHappy - 0.08 * wFierce - 0.10 * wSleepy,
      1 + 0.05 * wHappy + 0.04 * wFierce - 0.04 * wSleepy,
    );
    mouthRig.mouthGroup.position.y = mouthRig.mouthCenter.y + (0.6 * jawOpen) / SCALE;

    fangsRig.fangsGroup.visible = jawOpen < 0.03;
    fangsRig.fangsGroup.scale.set(
      1 + 0.08 * wHappy + 0.12 * wFierce,
      1 + 0.16 * wHappy + 0.24 * wFierce,
      1 + 0.08 * wHappy + 0.10 * wFierce,
    );
    fangsRig.fangsGroup.position.y =
      fangsRig.fangsCenter.y - (0.25 * wHappy + 0.20 * wFierce) / SCALE;

    // Articulated barking mouth parts (strictly hidden when closed so smile stays 100% pristine)
    barkMouthRig.barkMouthGroup.visible = jawOpen >= 0.02;
    barkMouthRig.lowerLipMesh.visible = jawOpen >= 0.02;
    barkMouthRig.mouthCavityMesh.visible = jawOpen >= 0.02;
    barkMouthRig.barkFangsGroup.visible = jawOpen >= 0.03;
    barkMouthRig.tongueMesh.visible = jawOpen >= 0.05;

    renderer.render(scene, camera);
  });
}
