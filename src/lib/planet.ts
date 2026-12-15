// The ringed planet on the home page is a small toy: it spins on its axis (craters
// slide across its face and shrink towards the rim), a moon orbits it and passes
// behind it, and it can be picked up and thrown around the page.

import { brush, centre, type Pt } from './brush';

const SVG = 'http://www.w3.org/2000/svg';
const rad = (a: number) => (a * Math.PI) / 180;
const R = 84;
const PEN = 7;
const TILT = -18;
const LIGHT: Pt = [Math.cos(rad(40)), Math.sin(rad(40))];

function ellipse(cx: number, cy: number, rx: number, ry: number, tilt: number, a0: number, a1: number, wobble = 0, seed = 0): Pt[] {
  const n = Math.max(20, Math.round((Math.abs(a1 - a0) / 360) * (rx + ry) * 0.9));
  const c = Math.cos(rad(tilt));
  const s = Math.sin(rad(tilt));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    const k = 1 + wobble * (Math.sin(a * 3 + seed) * 0.6 + Math.sin(a * 5 + seed * 1.7) * 0.4);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    return [cx + x * c - y * s, cy + x * s + y * c] as Pt;
  });
}

const draw = (pts: Pt[], pen: number, seed: number) => brush(centre({ pts }), pen, seed);

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.appendChild(node);
  return node;
}

function runs(pts: Pt[], hide: (p: Pt) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of pts) {
    if (hide(p)) {
      if (cur.length > 3) out.push(cur);
      cur = [];
    } else cur.push(p);
  }
  if (cur.length > 3) out.push(cur);
  return out;
}

// craters on the sphere: latitude, longitude, size
const CRATERS: [number, number, number][] = [
  [18, 20, 15], [-24, 70, 11], [40, 140, 9], [-8, 200, 17], [28, 260, 10], [-36, 310, 12], [6, 110, 7], [52, 330, 7],
];

export function initPlanet(host: HTMLElement) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = R * 2.3;
  const svg = el('svg', { viewBox: `${-box} ${-box} ${box * 2} ${box * 2}`, 'aria-hidden': 'true' });
  svg.classList.add('planet-svg');
  host.appendChild(svg);

  const behind = el('g', { class: 'moon-slot' }, svg);
  const k = 1.85;
  const flat = 0.28;
  const shadowed = ([x, y]: Pt) => Math.hypot(x, y) < R * 1.45 && x * LIGHT[0] + y * LIGHT[1] > R * 0.15;
  [1, 0.84].forEach((m, i) => {
    for (const part of runs(ellipse(0, 0, R * k * m, R * k * m * flat, TILT, 182, 358, 0.012, 91 + i), shadowed))
      el('path', { d: draw(part, PEN * (i ? 0.62 : 0.85), 91 + i), class: 'ink' }, svg);
  });
  el('circle', { cx: 0, cy: 0, r: R, class: 'paper' }, svg);
  const craters = el('g', {}, svg);
  el('path', { d: draw(ellipse(0, 0, R, R, 0, 200, 572, 0.025, 94), PEN, 94), class: 'ink' }, svg);
  const t: Pt = [-LIGHT[1], LIGHT[0]];
  for (let d = R * 0.36; d < R * 0.95; d += R * 0.16) {
    const half = Math.sqrt(R * R - d * d) * 0.8;
    const [bx, by] = [LIGHT[0] * d, LIGHT[1] * d];
    el('path', { d: draw([[bx - t[0] * half, by - t[1] * half], [bx + t[0] * half * 0.9, by + t[1] * half * 0.9]], PEN * 0.48, d), class: 'ink' }, svg);
  }
  [1, 0.84].forEach((m, i) => el('path', { d: draw(ellipse(0, 0, R * k * m, R * k * m * flat, TILT, -2, 182, 0.012, 91 + i), PEN * (i ? 0.7 : 0.95), 100 + i), class: 'ink' }, svg));
  const front = el('g', { class: 'moon-slot' }, svg);

  // the moon: a solid, glowing yellow body, so whatever it covers is clearly behind it
  const moon = el('g', { class: 'moon' });
  const mr = R * 0.34;
  el('circle', { cx: 0, cy: 0, r: mr * 2.3, class: 'moon-glow' }, moon);
  el('circle', { cx: 0, cy: 0, r: mr, class: 'moon-body' }, moon);
  el('path', { d: draw(ellipse(0, 0, mr, mr, 0, 210, 580, 0.03, 51), 2.8, 51), class: 'moon-ink' }, moon);
  for (const [x, y, r, i] of [[-0.3, -0.25, 0.2, 1], [0.32, 0.12, 0.14, 2], [-0.05, 0.42, 0.11, 3]] as const)
    el('path', { d: draw(ellipse(x * mr, y * mr, r * mr, r * mr * 0.85, 0, 20, 320, 0.05, 60 + i), 1.8, 60 + i), class: 'moon-ink' }, moon);
  // the side away from the sun, hatched lightly
  for (let d = mr * 0.3; d < mr * 0.92; d += mr * 0.2) {
    const half = Math.sqrt(mr * mr - d * d) * 0.75;
    const [bx, by] = [LIGHT[0] * d, LIGHT[1] * d];
    el('path', { d: draw([[bx - t[0] * half, by - t[1] * half], [bx + t[0] * half * 0.9, by + t[1] * half * 0.9]], 1.6, 70 + d), class: 'moon-ink' }, moon);
  }
  const defs = el('defs', {}, svg);
  const grad = el('radialGradient', { id: 'moon-glow' }, defs);
  el('stop', { offset: '0', 'stop-color': '#f6c945', 'stop-opacity': '0.45' }, grad);
  el('stop', { offset: '0.5', 'stop-color': '#f6c945', 'stop-opacity': '0.12' }, grad);
  el('stop', { offset: '1', 'stop-color': '#f6c945', 'stop-opacity': '0' }, grad);

  const craterPaths = CRATERS.map(() => el('path', { class: 'ink crater' }, craters));

  let spin = 0;
  let spinSpeed = 0.18; // degrees per frame
  let orbit = 200;
  const home = { x: 0, y: 0 };
  const pos = { x: 0, y: 0 };
  const vel = { x: 0, y: 0 };
  let tilt = 0;
  let held = false;
  let grab = { x: 0, y: 0 };
  let last = { x: 0, y: 0, t: 0 };
  let clock = 0;

  function paintCraters() {
    const c = Math.cos(rad(TILT));
    const s = Math.sin(rad(TILT));
    CRATERS.forEach(([lat, lon, size], i) => {
      const a = rad(lon + spin);
      const z = Math.cos(a) * Math.cos(rad(lat)); // towards the viewer
      const path = craterPaths[i];
      if (z < 0.08) {
        path.setAttribute('d', '');
        return;
      }
      const x = R * 0.92 * Math.sin(a) * Math.cos(rad(lat));
      const y = -R * 0.92 * Math.sin(rad(lat));
      const sx = x * c - y * s;
      const sy = x * s + y * c;
      // foreshortened towards the rim: squashed along the radius, faded at the edge
      const ang = (Math.atan2(sy, sx) * 180) / Math.PI;
      const rr = size * (0.55 + 0.45 * z);
      path.setAttribute('d', draw(ellipse(sx, sy, rr * Math.max(0.22, z), rr, ang, 30, 330, 0.04, i * 7), 2.6, i));
      path.setAttribute('opacity', Math.min(1, z * 1.6).toFixed(2));
    });
  }

  function paintMoon() {
    const a = rad(orbit);
    const ox = Math.cos(a) * R * 2.05;
    const oy = Math.sin(a) * R * 0.5;
    const z = Math.sin(a);
    const c = Math.cos(rad(-28));
    const s = Math.sin(rad(-28));
    const x = ox * c - oy * s;
    const y = ox * s + oy * c;
    moon.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 + 0.18 * z).toFixed(3)})`);
    const slot = z >= 0 ? front : behind;
    if (moon.parentNode !== slot) slot.appendChild(moon);
  }

  function frame() {
    clock += 1;
    if (!held) {
      pos.x += vel.x;
      pos.y += vel.y;
      vel.x *= 0.94;
      vel.y *= 0.94;
    }
    tilt += ((held ? Math.max(-14, Math.min(14, vel.x * 1.2)) : 0) - tilt) * 0.12;
    spinSpeed += ((still ? 0 : 0.18) - spinSpeed) * 0.02;
    spin += spinSpeed;
    orbit += still ? 0 : 0.32;
    const bob = still || held ? 0 : Math.sin(clock / 70) * 5;
    host.style.transform = `translate(${pos.x.toFixed(1)}px, ${(pos.y + bob).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
    paintCraters();
    paintMoon();
    if (visible) requestAnimationFrame(frame);
    else running = false;
  }

  host.addEventListener('pointerdown', (e) => {
    held = true;
    host.setPointerCapture(e.pointerId);
    host.classList.add('held');
    grab = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    last = { x: e.clientX, y: e.clientY, t: performance.now() };
    vel.x = vel.y = 0;
  });
  host.addEventListener('pointermove', (e) => {
    if (!held) return;
    const now = performance.now();
    const dt = Math.max(8, now - last.t);
    vel.x = ((e.clientX - last.x) / dt) * 16;
    vel.y = ((e.clientY - last.y) / dt) * 16;
    spinSpeed += vel.x * 0.03; // a sideways throw sets it spinning
    last = { x: e.clientX, y: e.clientY, t: now };
    pos.x = e.clientX - grab.x;
    pos.y = e.clientY - grab.y;
  });
  const drop = () => {
    held = false;
    host.classList.remove('held');
    if (performance.now() - last.t > 90) vel.x = vel.y = 0;
  };
  host.addEventListener('pointerup', drop);
  host.addEventListener('pointercancel', drop);
  host.addEventListener('dblclick', () => {
    vel.x = (home.x - pos.x) * 0.06;
    vel.y = (home.y - pos.y) * 0.06;
  });

  // pause when the planet is off screen
  let visible = true;
  let running = false;
  const start = () => {
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  }).observe(host);
  paintCraters();
  paintMoon();
  start();
}
