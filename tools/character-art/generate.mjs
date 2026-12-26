#!/usr/bin/env node
// Code-drawn sprites for the Switch game's player characters: battle idle, map walk frames and dialogue portraits.
// Run from the repo root:  node tools/character-art/generate.mjs
// Writes into public/games/switch/images and tools/character-art/preview.png. See tools/character-art/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../switch-test/lib/pw.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const IMG = path.resolve(HERE, '..', '..', 'public/games/switch/images');
const PREVIEW = path.join(HERE, 'preview.png');

// ---------- targets: native canvas sizes and the rig (1 unit = head radius R, origin = head centre) ----------
const TARGETS = {
  battle: { W: 163, H: 222, outline: 2, cx: 81, cy: 84, R: 34, feetV: 3.85, bust: false },
  map: { W: 60, H: 87, outline: 1, cx: 30, cy: 23, R: 11, feetV: 5.4, bust: false },
  portrait: { W: 240, H: 447, outline: 2, cx: 120, cy: 172, R: 88, feetV: 5.2, bust: true },
};

const PAL = {
  outline: '#000000', skin: '#a3a3a3', skinShade: '#7a7a7a', hair: '#121212', hairHi: '#2c2c2c',
  eye: '#f2c200', pupil: '#000000', mouth: '#160404', teeth: '#ffffff', tear: '#9ad8ff',
  horn: ['#ff7a1a', '#ffd21f', '#fff6dc'], gold: '#f2a400', derse: '#9630bf', derseFold: '#6b1f8a',
  slipper: '#7d2aa3', slipperFold: '#5a1c7a', glyph: '#ffffff', metal: '#8a8f8a', wood: '#5a3a1e',
};

// ---------- predicates in head units; each takes (u, v) and returns a boolean ----------
const ell = (cu, cv, rx, ry) => (u, v) => ((u - cu) / rx) ** 2 + ((v - cv) / ry) ** 2 <= 1;
const circ = (cu, cv, r) => ell(cu, cv, r, r);
const box = (u0, u1, v0, v1) => (u, v) => u >= u0 && u <= u1 && v >= v0 && v <= v1;
const poly = (pts) => (u, v) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const or = (...fs) => (u, v) => fs.some((f) => f(u, v));
const and = (...fs) => (u, v) => fs.every((f) => f(u, v));
const not = (f) => (u, v) => !f(u, v);
const shift = (du, dv, f) => (u, v) => f(u - du, v - dv);
const flip = (f) => (u, v) => f(-u, v);
const seg = (a, b, w) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
  return (u, v) => {
    const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / L2));
    const px = a[0] + dx * t - u, py = a[1] + dy * t - v;
    return px * px + py * py <= (w / 2) ** 2;
  };
};
const chain = (pts, w) => {
  const fs = [];
  for (let i = 0; i < pts.length - 1; i++) fs.push(seg(pts[i], pts[i + 1], w));
  return or(...fs);
};
const ring = (cu, cv, ro, ri) => (u, v) => {
  const d = (u - cu) ** 2 + (v - cv) ** 2;
  return d <= ro * ro && d >= ri * ri;
};
const eRing = (cu, cv, rx, ry, t) => (u, v) => {
  const d = ((u - cu) / rx) ** 2 + ((v - cv) / ry) ** 2;
  return d <= 1 && d >= (1 - t) ** 2;
};
// Tapered polyline for horns: returns the colour band position t in [0,1], or -1 outside.
function spineT(pts, w0, w1) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, len, start: total });
    total += len;
  }
  return (u, v) => {
    let best = Infinity, bt = 0;
    for (const s of segs) {
      const dx = s.bx - s.ax, dy = s.by - s.ay, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((u - s.ax) * dx + (v - s.ay) * dy) / L2));
      const d = Math.hypot(u - (s.ax + dx * t), v - (s.ay + dy * t));
      if (d < best) { best = d; bt = total ? (s.start + t * s.len) / total : 0; }
    }
    const w = (w0 + (w1 - w0) * bt) / 2;
    return best <= w ? bt : -1;
  };
}

// ---------- aspect symbols (local units, centred on 0,0, radius about 0.45) ----------
const SYMBOL = {
  Space: or(ring(0, 0.14, 0.3, 0.2), seg([0, -0.12], [0, -0.55], 0.1)),
  Rage: (u, v) => {
    if (v > 0.05) return false;
    const r = Math.hypot(u, v), a = Math.atan2(v, u);
    const f = ((a + Math.PI) / (Math.PI / 5)) % 1;
    return r >= 0.2 && r <= 0.3 + 0.14 * f;
  },
  Doom: or(box(-0.5, 0.5, -0.07, 0.07), box(-0.34, -0.26, -0.32, 0.32), box(-0.04, 0.04, -0.32, 0.32), box(0.26, 0.34, -0.32, 0.32)),
  Time: (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.16) return false;
    const a = Math.atan2(v, u);
    return r <= (Math.cos(8 * a) > 0 ? 0.44 : 0.35);
  },
  Blood: or(eRing(-0.22, -0.1, 0.24, 0.2, 0.3), eRing(0.22, -0.1, 0.24, 0.2, 0.3), eRing(0, 0.2, 0.24, 0.2, 0.3)),
  Mind: or(ring(0, 0, 0.44, 0.34), box(-0.05, 0.05, -0.26, 0.14)),
  Life: or(eRing(0, -0.3, 0.2, 0.22, 0.35), box(-0.06, 0.06, -0.1, 0.5), box(-0.26, 0.26, 0.12, 0.22)),
  Light: (u, v) => {
    const r = Math.hypot(u, v);
    if (r <= 0.2) return true;
    if (r < 0.27 || r > 0.48) return false;
    const a = Math.atan2(v, u), da = a - Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
    return Math.abs(Math.sin(da)) * r < 0.07;
  },
};

// ---------- horns: candy-corn bands orange -> yellow -> white (base to tip) ----------
const pair = (pts, w0, w1) => [{ pts, w0, w1 }, { pts: pts.map(([u, v]) => [-u, v]), w0, w1 }];
const HORNS = {
  pointed: pair([[-0.72, -0.4], [-0.74, -0.95], [-0.4, -1.25]], 0.34, 0.02),
  lightning: pair([[-0.5, -0.6], [-0.88, -0.98], [-0.62, -1.12], [-1.0, -1.62]], 0.3, 0.03),
  nubs: pair([[-0.62, -0.85], [-0.6, -0.9]], 0.5, 0.42),
  swept: pair([[-0.6, -0.6], [-1.0, -0.95], [-1.4, -1.1], [-1.75, -0.95]], 0.3, 0.04),
  ram: pair([[-0.6, -0.5], [-1.1, -0.7], [-1.3, -0.25], [-1.0, 0.15], [-0.8, 0.0]], 0.3, 0.1),
  mixed: [
    { pts: [[0.35, -0.8], [0.4, -1.3], [0.42, -1.9]], w0: 0.3, w1: 0.04 },
    { pts: [[-0.45, -0.75], [-0.95, -1.0], [-1.45, -0.98]], w0: 0.28, w1: 0.04 },
  ],
  wavy: pair([[-0.5, -0.7], [-0.72, -0.98], [-0.5, -1.25], [-0.72, -1.5], [-0.58, -1.85]], 0.16, 0.03),
  crown: pair([[-0.7, -0.55], [-1.2, -0.85], [-1.55, -0.8]], 0.36, 0.06),
};

// ---------- hair: cap (Derse, full head), fringe (under a hood), extra spikes ----------
const HAIR = {
  side: {
    cap: [[-1.0, 0.35], [-1.08, -0.35], [-0.7, -1.02], [0.1, -1.12], [0.85, -0.85], [1.05, -0.2], [0.95, 0.3], [0.55, -0.1], [0.05, -0.42], [-0.45, -0.25], [-0.85, 0.1]],
    fringe: [[-0.85, -0.25], [-0.1, -0.72], [0.75, -0.58], [0.55, -0.3], [-0.2, -0.42], [-0.7, -0.05]],
  },
  spiky: {
    cap: [[-1.0, 0.1], [-1.15, -0.4], [-0.9, -0.6], [-1.0, -1.05], [-0.5, -0.85], [-0.2, -1.35], [0.2, -0.9], [0.55, -1.3], [0.75, -0.8], [1.1, -0.9], [1.0, -0.4], [1.15, 0.0], [0.7, -0.1], [0.2, -0.5], [-0.4, -0.4], [-0.8, 0.0]],
    fringe: [[-0.7, -0.3], [-0.35, -0.62], [0.1, -0.42], [0.45, -0.66], [0.62, -0.22], [0.15, -0.28], [-0.25, -0.12], [-0.62, -0.06]],
  },
  buzz: {
    cap: [[-0.95, 0.0], [-1.0, -0.5], [-0.6, -0.92], [0, -1.0], [0.6, -0.92], [0.98, -0.5], [0.95, 0.0], [0.6, -0.3], [0, -0.42], [-0.6, -0.3]],
    fringe: null,
  },
  long: {
    cap: [[-1.05, 0.8], [-1.1, -0.4], [-0.6, -1.05], [0.2, -1.1], [0.9, -0.8], [1.1, -0.2], [1.05, 0.9], [0.75, 0.85], [0.75, 0.0], [0.3, -0.4], [-0.3, -0.45], [-0.75, 0.0], [-0.75, 0.85]],
    fringe: [[-0.7, -0.25], [-0.2, -0.6], [0.5, -0.5], [0.7, -0.2], [0.3, -0.3], [-0.1, -0.3], [-0.5, -0.05]],
  },
  bob: {
    cap: [[-1.08, 0.7], [-1.12, -0.3], [-0.6, -1.05], [0.2, -1.12], [0.95, -0.7], [1.12, 0.0], [1.08, 0.7], [0.7, 0.6], [0.7, -0.2], [0.1, -0.45], [-0.55, -0.25], [-0.7, 0.6]],
    fringe: null,
  },
  updo: {
    cap: [[-0.95, 0.0], [-1.0, -0.5], [-0.7, -0.9], [-0.85, -1.5], [-0.3, -1.05], [0.0, -1.6], [0.3, -1.05], [0.85, -1.4], [0.7, -0.85], [1.0, -0.5], [0.95, 0.0], [0.6, -0.3], [0.0, -0.42], [-0.6, -0.3]],
    fringe: null,
  },
  long2: {
    cap: [[-1.1, 1.4], [-1.12, -0.3], [-0.6, -1.05], [0.2, -1.1], [0.95, -0.7], [1.12, -0.1], [1.1, 1.4], [0.75, 1.3], [0.7, -0.1], [0.2, -0.4], [-0.4, -0.35], [-0.7, 0.0], [-0.75, 1.3]],
    fringe: null,
  },
  tuft: {
    cap: [[-1.0, 0.2], [-1.05, -0.45], [-0.5, -1.0], [0.2, -1.05], [0.9, -0.75], [1.0, -0.2], [0.8, 0.1], [0.45, -0.35], [0.0, -0.5], [-0.5, -0.2], [-0.8, 0.1]],
    extra: [[[0.1, -1.0], [0.45, -1.5], [0.6, -0.95]]],
    fringe: null,
  },
};

// ---------- expressions and views ----------
const ANGRY = [[[-0.58, -0.5], [-0.12, -0.22]], [[0.12, -0.22], [0.58, -0.5]]];
const SAD = [[[-0.58, -0.2], [-0.12, -0.46]], [[0.12, -0.46], [0.58, -0.2]]];
const NEUTRAL = [[[-0.55, -0.42], [-0.12, -0.44]], [[0.12, -0.44], [0.55, -0.42]]];
const EXPR = {
  normal: { brows: NEUTRAL, mouth: 'line' },
  talk_1: { brows: NEUTRAL, mouth: 'open' },
  talk_2: { brows: NEUTRAL, mouth: 'line' },
  angry_1: { brows: ANGRY, mouth: 'teeth1', ry: 0.17 },
  angry_2: { brows: ANGRY, mouth: 'teeth2', ry: 0.17 },
  annoyed: { brows: [[[-0.55, -0.3], [-0.12, -0.3]], [[0.12, -0.3], [0.55, -0.3]]], mouth: 'flat', lid: 0.45 },
  facepalm: { brows: [[[-0.55, -0.42], [-0.12, -0.3]], [[0.12, -0.36], [0.55, -0.42]]], mouth: 'hidden', hand: 'face' },
  question: { brows: [[[-0.55, -0.42], [-0.12, -0.44]], [[0.12, -0.56], [0.55, -0.7]]], mouth: 'o', glyph: true },
  sad: { brows: SAD, mouth: 'frown', tear: true },
  thinking: { brows: [[[-0.55, -0.46], [-0.12, -0.44]], [[0.12, -0.46], [0.55, -0.5]]], mouth: 'small', gaze: [0, -0.14], hand: 'chin' },
};
const VIEW = {
  front: { eyes: [-0.4, 0.4], gz: 0, mx: 0, bdx: 0 },
  three: { eyes: [-0.22, 0.4], gz: 0.08, mx: 0.2, bdx: 0.1 },
  side: { eyes: [-0.42], gz: -0.07, mx: -0.45, bdx: -0.22 },
};
const CAPES = {
  medium: poly([[-1.0, 1.08], [1.0, 1.08], [1.5, 3.3], [-1.5, 3.3]]),
  split: poly([[-1.2, 1.08], [1.2, 1.08], [1.35, 2.5], [0.25, 2.05], [0, 2.6], [-0.25, 2.05], [-1.35, 2.5]]),
  short: poly([[-1.0, 1.08], [1.0, 1.08], [1.35, 2.1], [-1.35, 2.1]]),
};
const EARS = [[0.7, -0.6], [1.15, 0.1], [1.3, 1.4]];

// ---------- the character spec table ----------
// god: outfit for a god tier (hood, cape, aspect symbol). derse: pajamas with a moon and a detail colour.
const CHARACTERS = [
  { id: 'opal', horns: 'pointed', hair: 'side', weapon: 'polearm', outfit: { kind: 'god', klass: 'Knight of Space', aspect: 'Space', main: '#000000', shade: '#2b2b2b', accent: '#ffffff', hood: 'plain', trim: true, cape: 'medium', pants: 'loose', belt: false, boots: 'soft' } },
  { id: 'alexis', horns: 'lightning', hair: 'spiky', weapon: 'whip', outfit: { kind: 'god', klass: 'Thief of Rage', aspect: 'Rage', main: '#392e5e', shade: '#241c3d', accent: '#9c4dad', hood: 'tail', cape: 'split', pants: 'legging', belt: true, boots: 'soft' } },
  { id: 'tyson', horns: 'nubs', hair: 'buzz', weapon: 'ballAndChain', outfit: { kind: 'god', klass: 'Page of Doom', aspect: 'Doom', main: '#204020', shade: '#142a14', accent: '#3a5a3a', symbol: '#000000', panel: true, hood: 'ears', cape: 'short', pants: 'loose', belt: false, boots: 'curl' } },
  { id: 'victor', horns: 'swept', hair: 'long', weapon: 'glitchDisc', outfit: { kind: 'god', klass: 'Bard of Time', aspect: 'Time', main: '#b70d0e', shade: '#7a0809', accent: '#3d0605', symbol: '#3d0605', hood: 'plain', cape: null, pants: 'bell', belt: true, boots: 'soft' } },
  { id: 'isabela', horns: 'ram', hair: 'bob', weapon: 'axe', outfit: { kind: 'derse', klass: 'Sylph of Blood', aspect: 'Blood', detail: '#3e1601' } },
  { id: 'austine', horns: 'mixed', hair: 'updo', weapon: 'crossbow', outfit: { kind: 'derse', klass: 'Mage of Mind', aspect: 'Mind', detail: '#00923d' } },
  { id: 'chloe', horns: 'wavy', hair: 'long2', weapon: 'dualKnife', outfit: { kind: 'derse', klass: 'Rogue of Life', aspect: 'Life', detail: '#77c350' } },
  { id: 'nicholas', horns: 'crown', hair: 'tuft', weapon: 'rifle', outfit: { kind: 'derse', klass: 'Prince of Light', aspect: 'Light', detail: '#f98100' } },
];
const MAP_FRAMES = [
  { name: 'foward_still', view: 'front', phase: 'still' },
  { name: 'foward_left', view: 'front', phase: 'L' },
  { name: 'foward_right', view: 'front', phase: 'R' },
  { name: 'back_left', view: 'back', phase: 'L' },
  { name: 'back_right', view: 'back', phase: 'R' },
  { name: 'side_still', view: 'side', phase: 'still' },
  { name: 'side_walk', view: 'side', phase: 'L' },
];
const PORTRAITS = ['talk_1', 'talk_2', 'angry_1', 'angry_2', 'annoyed', 'facepalm', 'question', 'sad', 'thinking'];

// ---------- weapons: held in the right hand (battle only) ----------
// ATK: the held idle pose plus three attack frames (windup, strike, recoil). Coordinates are head units.
const ATK = {
  polearm: { idle: [2.4, -1.5], frames: [
    { hand: [1.2, -0.7], elbow: [1.1, 0.2], tip: [1.0, -2.2] },
    { hand: [2.0, 0.4], elbow: [1.6, 0.8], tip: [2.35, 0.2], fx: ['smear'] },
    { hand: [1.5, 0.3], elbow: [1.3, 0.7], tip: [2.6, 0.1] }] },
  whip: { idle: [1.0, -1.5], frames: [
    { hand: [1.2, -0.8], elbow: [1.1, 0.1], tip: [0.4, -1.3] },
    { hand: [2.0, 0.4], elbow: [1.6, 0.8], tip: [2.35, 0.6], fx: ['crack'] },
    { hand: [1.6, 0.2], elbow: [1.3, 0.7], tip: [2.5, 0.3] }] },
  ballAndChain: { idle: [1.6, -1.8], frames: [
    { hand: [1.4, -1.0], elbow: [1.2, -0.1], tip: [0.6, -1.9], fx: ['smear'] },
    { hand: [2.0, 0.4], elbow: [1.6, 0.8], tip: [2.3, 1.2], fx: ['flash'] },
    { hand: [1.5, 0.3], elbow: [1.3, 0.7], tip: [2.3, 0.9] }] },
  axe: { idle: [1.7, -1.6], frames: [
    { hand: [1.3, -1.1], elbow: [1.2, -0.1], tip: [1.0, -2.3] },
    { hand: [1.7, 0.8], elbow: [1.5, 0.9], tip: [1.9, 2.0], fx: ['smear'] },
    { hand: [1.5, 0.5], elbow: [1.3, 0.8], tip: [1.7, 1.4] }] },
  dualKnife: { idle: [2.1, -0.9], mirror: true, frames: [
    { hand: [1.6, -0.4], elbow: [1.3, 0.3], tip: [2.2, -1.1] },
    { hand: [2.0, 0.3], elbow: [1.6, 0.7], tip: [2.3, 0.4], fx: ['smear'] },
    { hand: [1.5, 0.2], elbow: [1.3, 0.6], tip: [2.2, 0.5] }] },
  crossbow: { idle: [2.0, -0.9], frames: [
    { hand: [1.3, -0.6], elbow: [1.2, 0.2], tip: [1.9, -1.0] },
    { hand: [1.3, -0.6], elbow: [1.2, 0.2], tip: [2.35, -0.7], fx: ['bolt', 'flash'] },
    { hand: [1.2, -0.5], elbow: [1.2, 0.3], tip: [2.3, -0.8] }] },
  rifle: { idle: [2.4, -0.6], frames: [
    { hand: [1.4, -0.3], elbow: [1.2, 0.3], tip: [2.3, -0.4] },
    { hand: [1.1, -0.5], elbow: [1.1, 0.2], tip: [2.3, -0.6], fx: ['flash'] },
    { hand: [1.25, -0.2], elbow: [1.2, 0.3], tip: [2.9, -0.1] }] },
  glitchDisc: { idle: [1.6, -1.4], frames: [
    { hand: [1.2, 0.2], elbow: [1.2, 0.6], tip: [0.7, 0.8] },
    { hand: [2.0, -0.2], elbow: [1.6, 0.4], tip: [2.35, -0.3], fx: ['copies'] },
    { hand: [1.7, -0.1], elbow: [1.4, 0.4], tip: [2.7, -0.2] }] },
};
const ATK_TIMING = { ms: [110, 170, 110], strike: 1 };

// Speed lines or a glitch ghost, drawn after the body so they read on top.
function drawWeaponFx(pen, tip, fx) {
  for (const f of fx || []) {
    if (f === 'smear') {
      for (const k of [-0.3, 0, 0.3]) pen.add(seg([tip[0] - 1.0, tip[1] + k], [tip[0] - 0.2, tip[1] + k], 0.1), '#ffffff');
    } else if (f === 'flash') {
      pen.add(circ(tip[0], tip[1], 0.42), '#ffd21f');
      pen.add(circ(tip[0], tip[1], 0.2), '#ffffff');
    } else if (f === 'crack') {
      pen.add(or(seg([tip[0], tip[1]], [tip[0] + 0.3, tip[1] - 0.25], 0.07), seg([tip[0] + 0.3, tip[1] - 0.25], [tip[0] + 0.1, tip[1] - 0.45], 0.07), seg([tip[0], tip[1] + 0.1], [tip[0] + 0.35, tip[1] + 0.2], 0.07)), '#ffffff');
    } else if (f === 'bolt') {
      pen.add(seg([tip[0] - 1.6, tip[1]], [tip[0] - 0.1, tip[1]], 0.08), '#ffffff');
    } else if (f === 'copies') {
      pen.add(circ(tip[0] - 0.3, tip[1] + 0.15, 0.36), '#55d6ff');
      pen.add(circ(tip[0] - 0.55, tip[1] - 0.1, 0.36), '#ff5fd0');
    }
  }
}

// Draws the held weapon from the hand toward the tip. `kind` is the weapon key from ATK.
function drawWeapon(pen, kind, hand, tip) {
  const dx = tip[0] - hand[0], dy = tip[1] - hand[1], len = Math.hypot(dx, dy) || 1;
  const d = [dx / len, dy / len], p = [-d[1], d[0]];
  const at = (t, o) => [hand[0] + dx * t + p[0] * o, hand[1] + dy * t + p[1] * o];
  const blade = (t0, len2, wid) => poly([at(t0, 0), at(t0 + len2 * 0.35, wid), at(t0 + len2, 0), at(t0 + len2 * 0.35, -wid)]);
  switch (kind) {
    case 'polearm':
      pen.add(seg(hand, tip, 0.12), PAL.wood);
      pen.add(blade(0.9, 0.2, 0.22), PAL.metal);
      break;
    case 'whip': {
      const pts = [hand, at(0.3, 0.45), at(0.6, -0.45), tip];
      for (let i = 0; i < pts.length - 1; i++) pen.add(seg(pts[i], pts[i + 1], 0.09), PAL.hair);
      break;
    }
    case 'ballAndChain':
      pen.add(seg(hand, tip, 0.06), PAL.metal);
      pen.add(circ(tip[0], tip[1], 0.24), PAL.metal);
      break;
    case 'axe':
      pen.add(seg(hand, tip, 0.12), PAL.wood);
      pen.add(poly([at(0.85, 0.0), at(0.95, 0.6), at(1.05, 0.5), at(1.05, 0.0), at(1.0, -0.2)]), PAL.metal);
      break;
    case 'dualKnife':
      pen.add(seg(hand, tip, 0.1), PAL.metal);
      break;
    case 'crossbow':
      pen.add(seg(hand, tip, 0.14), PAL.wood);
      pen.add(seg(at(0.35, 0.5), at(0.35, -0.5), 0.1), PAL.metal);
      break;
    case 'rifle':
      pen.add(seg(hand, tip, 0.16), PAL.wood);
      pen.add(seg(at(0.7, 0), at(1.0, 0), 0.2), PAL.metal);
      break;
    case 'glitchDisc':
      pen.add(circ(tip[0], tip[1], 0.34), PAL.metal);
      pen.add(circ(tip[0], tip[1], 0.12), PAL.hair);
      break;
    default: break;
  }
}

// ---------- drawing ----------
class Pen {
  constructor(T) { this.T = T; this.px = new Array(T.W * T.H).fill(null); }
  add(f, color) {
    const { W, H, cx, cy, R } = this.T;
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5 - cy) / R;
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5 - cx) / R;
        if (!f(u, v)) continue;
        const c = typeof color === 'function' ? color(u, v) : color;
        if (c) this.px[y * W + x] = c;
      }
    }
    return this;
  }
}

function addOutline(pen, n, color) {
  const { W, H } = pen.T;
  for (let k = 0; k < n; k++) {
    const add = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (pen.px[i]) continue;
        if ((x > 0 && pen.px[i - 1]) || (x < W - 1 && pen.px[i + 1]) || (y > 0 && pen.px[i - W]) || (y < H - 1 && pen.px[i + W])) add.push(i);
      }
    }
    for (const i of add) pen.px[i] = color;
  }
}

function mouthShape(type, mx) {
  const M = PAL.mouth;
  switch (type) {
    case 'line': return [[seg([mx - 0.2, 0.55], [mx + 0.2, 0.55], 0.09), M]];
    case 'flat': return [[seg([mx - 0.25, 0.56], [mx + 0.25, 0.56], 0.08), M]];
    case 'open': return [[ell(mx, 0.6, 0.2, 0.16), M]];
    case 'o': return [[circ(mx, 0.6, 0.1), M]];
    case 'small': return [[seg([mx + 0.05, 0.56], [mx + 0.25, 0.5], 0.08), M]];
    case 'frown': return [[or(seg([mx - 0.25, 0.72], [mx, 0.56], 0.09), seg([mx, 0.56], [mx + 0.25, 0.72], 0.09)), M]];
    case 'teeth1': return [[box(mx - 0.3, mx + 0.3, 0.5, 0.7), M], [box(mx - 0.26, mx + 0.26, 0.5, 0.59), PAL.teeth]];
    case 'teeth2': return [[box(mx - 0.42, mx + 0.42, 0.48, 0.78), M], [box(mx - 0.36, mx + 0.36, 0.5, 0.6), PAL.teeth], [box(mx - 0.36, mx + 0.36, 0.66, 0.74), PAL.teeth]];
    default: return [];
  }
}

// Draws one figure in one view and returns the pen (before the outline pass).
function drawFigure(T, ch, view, phase, expr, raised, pose) {
  const pen = new Pen(T);
  const O = ch.outfit, god = O.kind === 'god';
  const main = god ? O.main : PAL.derse, dark = god ? O.shade : PAL.derseFold;
  const acc = god ? O.accent : O.detail;
  const bust = T.bust, FT = T.feetV, SH = 1.08, WA = 2.35, HI = 2.7;
  const side = view === 'side', back = view === 'back';
  const hwS = bust ? 1.9 : side ? 0.5 : 0.98;
  const hwW = bust ? 1.9 : side ? 0.42 : 0.78;
  const hwH = bust ? 1.9 : side ? 0.48 : 0.86;
  const AW = bust ? 0.55 : side ? 0.3 : 0.42;
  const E = EXPR[expr] || EXPR.normal;
  const V = VIEW[view] || VIEW.front;
  const cape = god && O.cape ? CAPES[O.cape] : null;
  const capeDx = side ? 0.5 : 0;
  const skinTone = (u, v) => (u * 0.7 + v * 0.7 > 0.95 ? PAL.skinShade : PAL.skin);
  const tone = (base, dk, cut) => (u, v) => (u > cut ? dk : base);
  const H = HAIR[ch.hair];
  const hairTone = (u, v) => (u + v < -1.25 ? PAL.hairHi : PAL.hair);
  const bootMain = god ? main : PAL.slipper, bootDark = god ? dark : PAL.slipperFold;

  // 1. cape behind the body (the back view paints it over the torso)
  if (cape && !back) pen.add(shift(capeDx, 0, cape), tone(main, dark, 0.5));

  // 2. legs and boots
  const L = phase === 'L', R = phase === 'R';
  const legs = [];
  if (!bust) {
    if (side) {
      const sA = L ? -0.12 : R ? 0.12 : 0;
      legs.push({ u0: -0.42 + sA, u1: -0.02 + sA, bottom: FT - (L ? 0.3 : 0) });
      legs.push({ u0: 0.02 - sA, u1: 0.42 - sA, bottom: FT - (R ? 0.3 : 0) });
    } else {
      legs.push({ u0: -hwH + 0.04, u1: -0.04, bottom: FT - (L ? 0.3 : 0) });
      legs.push({ u0: 0.04, u1: hwH - 0.04, bottom: FT - (R ? 0.3 : 0) });
    }
  }
  for (const lg of legs) {
    const pb = lg.bottom - 0.42;
    const pants = O.pants === 'bell' && god
      ? poly([[lg.u0, HI], [lg.u1, HI], [lg.u1 + 0.16, pb], [lg.u0 - 0.16, pb]])
      : box(lg.u0, lg.u1, HI, pb);
    pen.add(pants, tone(main, dark, 0.3));
    const cx = (lg.u0 + lg.u1) / 2 + (side ? -0.12 : 0);
    const bw = (lg.u1 - lg.u0) / 2 + 0.08;
    pen.add(ell(cx, lg.bottom - 0.2, side ? bw + 0.12 : bw, 0.24), tone(bootMain, bootDark, 0.3));
    if (god && O.boots === 'curl') {
      const s = lg.u0 < 0 ? -1 : 1;
      pen.add(poly([[cx + s * 0.3, lg.bottom - 0.3], [cx + s * 0.6, lg.bottom - 0.7], [cx + s * 0.45, lg.bottom - 0.1]]), bootMain);
    }
  }

  // 3. torso, cape over the back, scarf, belt, aspect symbol or moon, collar
  // Bust: a tapered neck and shoulders that widen down to the frame edge (not a rectangle).
  const torso = bust
    ? poly([[-1.0, SH], [1.0, SH], [1.55, SH + 0.2], [1.9, SH + 1.1], [1.9, FT + 2], [-1.9, FT + 2], [-1.9, SH + 1.1], [-1.55, SH + 0.2]])
    : poly([[-hwS, SH], [hwS, SH], [hwW, WA], [hwH, HI], [-hwH, HI], [-hwW, WA]]);
  if (bust) pen.add(box(-0.42, 0.42, 0.8, SH + 0.15), skinTone);
  pen.add(torso, tone(main, dark, hwS * 0.4));
  if (cape && back) pen.add(cape, tone(main, dark, 0.5));
  if (god && O.hood === 'tail') pen.add(chain([[-0.45, 1.0], [-0.55, 1.9], [-0.35, 2.6], [-0.1, 2.9]], 0.3), main);
  if (O.belt && !bust) pen.add(box(-hwW - 0.04, hwW + 0.04, WA - 0.03, WA + 0.12), acc);
  if (!god) pen.add(and(torso, box(-3, 3, SH, SH + 0.2)), acc);
  if (god) {
    if (O.panel) pen.add(box(-0.5, 0.5, 1.22, 2.12), acc);
    pen.add(shift(0, 1.7, SYMBOL[O.aspect]), O.symbol || acc);
  } else {
    pen.add(and(circ(0, 1.7, 0.42), not(circ(0.16, 1.6, 0.36))), PAL.gold);
  }

  // 4. arms (a raised right arm in battle) and hands
  const hand = (p, cuff) => {
    if (bust) return;
    if (cuff) pen.add(circ(p[0], p[1], 0.3), acc);
    pen.add(circ(p[0], p[1], 0.2), skinTone);
  };
  const armL = bust ? chain([[-(hwS - 0.2), SH + 0.2], [-(hwS - 0.2), FT + 2]], AW)
    : side ? chain([[-0.12, SH + 0.15], [-0.14, WA + 0.1]], AW)
      : chain([[-(hwS - 0.1), SH + 0.15], [-(hwS + 0.08), WA + 0.1]], AW);
  const handL = side ? [-0.16, WA + 0.28] : [-(hwS + 0.08), WA + 0.28];
  pen.add(armL, tone(main, dark, 0.5));
  hand(handL, !god);
  if (!side) {
    let armR, handR;
    if (pose) {
      armR = chain([[hwS - 0.1, SH + 0.15], pose.elbow, pose.hand], AW);
      handR = pose.hand;
    } else if (raised) {
      armR = chain([[hwS - 0.1, SH + 0.15], [hwS + 0.36, SH - 0.2], [hwS + 0.55, SH - 0.7]], AW);
      handR = [hwS + 0.6, SH - 0.8];
    } else {
      armR = bust ? chain([[hwS - 0.2, SH + 0.2], [hwS - 0.2, FT + 2]], AW) : chain([[hwS - 0.1, SH + 0.15], [hwS + 0.08, WA + 0.1]], AW);
      handR = [hwS + 0.08, WA + 0.28];
    }
    pen.add(armR, tone(main, dark, 0.5));
    if (!bust) hand(handR, !god);
  }

  // 5. ears (page hood), head skin, hair cap (Derse only), hood (god only)
  if (god && O.hood === 'ears') pen.add(or(chain(EARS, 0.5), flip(chain(EARS, 0.5))), main);
  pen.add(ell(0, 0, 0.9, 1.0), skinTone);
  if (!god && H.cap) {
    pen.add(poly(H.cap), hairTone);
    for (const p of H.extra || []) pen.add(poly(p), hairTone);
  }
  if (god) {
    pen.add(or(ell(0, -0.1, 1.12, 1.12), box(-0.95, 0.95, -0.1, 0.95)), tone(main, dark, 0.5));
    if (O.trim && !back) pen.add(and(ell(0, 0.12, 0.93, 0.99), not(ell(0, 0.12, 0.8, 0.86))), acc);
    if (!back) {
      pen.add(ell(0, 0.12, 0.8, 0.86), skinTone);
      if (H.fringe) pen.add(poly(H.fringe), hairTone);
    }
  }

  // 6. face features (none from behind)
  if (!back) {
    const ry = E.ry || 0.24;
    const gx = (E.gaze ? E.gaze[0] : 0) + V.gz, gy = E.gaze ? E.gaze[1] : 0;
    for (const ex of V.eyes) {
      pen.add(ell(ex, 0.02, 0.2, ry), PAL.eye);
      pen.add(circ(ex + gx, 0.02 + gy, 0.1), PAL.pupil);
      if (E.lid) pen.add(and(ell(ex, 0.02, 0.2, ry), (u, v) => v < 0.02 - ry + E.lid * 2 * ry), skinTone);
    }
    const brows = side ? [E.brows[0]] : E.brows;
    for (const [a, b] of brows) pen.add(seg([a[0] + V.bdx, a[1]], [b[0] + V.bdx, b[1]], 0.1), PAL.hair);
    for (const [f, c] of mouthShape(E.mouth, V.mx)) pen.add(f, c);
  }

  // 7. horns poke through the hood or hair
  for (const hd of HORNS[ch.horns]) {
    const h = spineT(hd.pts, hd.w0, hd.w1);
    pen.add((u, v) => h(u, v) >= 0, (u, v) => {
      const t = h(u, v);
      return t < 0.34 ? PAL.horn[0] : t < 0.67 ? PAL.horn[1] : PAL.horn[2];
    });
  }

  // 8. overlays for the portrait poses
  if (bust && E.hand === 'face') {
    pen.add(chain([[hwS - 0.2, FT + 2], [0.7, 0.5]], 0.6), tone(main, dark, 0.5));
    pen.add(ell(0.5, 0.3, 0.42, 0.46), skinTone);
  }
  if (bust && E.hand === 'chin') {
    pen.add(chain([[hwS - 0.2, FT + 2], [hwS - 0.3, 3.0], [0.6, 1.25]], 0.6), tone(main, dark, 0.5));
    pen.add(ell(0.5, 1.02, 0.3, 0.26), skinTone);
  }
  if (pose && !bust) {
    drawWeapon(pen, ch.weapon, pose.hand, pose.tip);
    if (ATK[ch.weapon].mirror) drawWeapon(pen, ch.weapon, handL, [-pose.tip[0], pose.tip[1]]);
    drawWeaponFx(pen, pose.tip, pose.fx);
  }
  if (E.tear) pen.add(ell(0.48, 0.5, 0.1, 0.14), PAL.tear);
  if (E.glyph) {
    pen.add(or(
      seg([0.8, -1.5], [0.95, -1.62], 0.1), seg([0.95, -1.62], [1.12, -1.5], 0.1),
      seg([1.12, -1.5], [1.0, -1.32], 0.1), seg([1.0, -1.32], [1.0, -1.2], 0.1),
      circ(1.0, -1.05, 0.07),
    ), PAL.glyph);
  }
  return pen;
}

// Full sprite: figure, then the 1-2 px dark outline. Returns { W, H, runs } for the browser canvas.
function renderSprite(T, ch, view, phase, expr, raised, pose) {
  const pen = drawFigure(T, ch, view, phase, expr, raised, pose);
  addOutline(pen, T.outline, PAL.outline);
  const { W, H } = T;
  const runs = [];
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const c = pen.px[y * W + x];
      if (!c) { x++; continue; }
      let x2 = x;
      while (x2 < W && pen.px[y * W + x2] === c) x2++;
      runs.push([x, y, x2 - x, c]);
      x = x2;
    }
  }
  return { W, H, runs };
}

// ---------- browser canvas: draws each sprite, then the preview sheet ----------
const drawInPage = (job) => {
  const c = document.createElement('canvas');
  c.width = job.W;
  c.height = job.H;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (const [x, y, len, col] of job.runs) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, len, 1);
  }
  window.__art = window.__art || {};
  window.__art[job.key] = c;
  return c.toDataURL('image/png');
};
const drawSheet = (layout) => {
  const c = document.createElement('canvas');
  c.width = layout.w;
  c.height = layout.h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#e9edf0';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#111';
  ctx.font = '16px sans-serif';
  for (const it of layout.items) {
    if (it.text) ctx.fillText(it.text, it.x, it.y);
    else ctx.drawImage(window.__art[it.key], it.x, it.y, it.w, it.h);
  }
  return c.toDataURL('image/png');
};

function buildJobs() {
  const jobs = [];
  for (const ch of CHARACTERS) {
    const idle = { elbow: [1.34, 0.73], hand: [1.53, 0.23], tip: ATK[ch.weapon].idle };
    jobs.push({ key: `${ch.id}/battle`, T: TARGETS.battle, file: path.join(IMG, 'battleUI/battle_sprites', `${ch.id}_idle_0.png`), ch, view: 'three', phase: 'still', expr: 'normal', raised: true, pose: idle });
    ATK[ch.weapon].frames.forEach((fr, n) => jobs.push({ key: `${ch.id}/attack/${n}`, T: TARGETS.battle, file: path.join(IMG, 'battleUI/battle_sprites/anim', ch.id, `attack_${n}.png`), ch, view: 'three', phase: 'still', expr: 'normal', pose: fr }));
    for (const f of MAP_FRAMES) {
      jobs.push({ key: `${ch.id}/map/${f.name}`, T: TARGETS.map, file: path.join(IMG, 'map/characters', ch.id, `${ch.id}_${f.name}.png`), ch, view: f.view, phase: f.phase, expr: 'normal' });
    }
    for (const name of PORTRAITS) {
      jobs.push({ key: `${ch.id}/portrait/${name}`, T: TARGETS.portrait, file: path.join(IMG, 'characters', ch.id, `${name}.png`), ch, view: 'front', phase: 'still', expr: name });
    }
  }
  return jobs;
}

async function main() {
  const browser = await launch();
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');
  const jobs = buildJobs();
  let n = 0;
  for (const job of jobs) {
    const { W, H, runs } = renderSprite(job.T, job.ch, job.view, job.phase, job.expr, job.raised, job.pose);
    const url = await page.evaluate(drawInPage, { key: job.key, W, H, runs });
    fs.mkdirSync(path.dirname(job.file), { recursive: true });
    fs.writeFileSync(job.file, Buffer.from(url.split(',')[1], 'base64'));
    n++;
  }
  // Manifest: merge the player attack entries into the shared file (the enemy builder writes its own ids).
  const manifestFile = path.join(IMG, 'battleUI/battle_sprites/anim/manifest.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
  for (const ch of CHARACTERS) {
    const n3 = ATK[ch.weapon].frames.length;
    manifest[ch.id] = { ...(manifest[ch.id] || {}), attack: { frames: n3, ms: ATK_TIMING.ms.slice(0, n3), strike: ATK_TIMING.strike } };
  }
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  // Preview: one row per character, battle, the 7 map frames at 2x, the 9 portraits at 0.3x.
  const items = [];
  const ROW = 262, MAP_X = 190, PORT_X = 1072;
  CHARACTERS.forEach((ch, r) => {
    const y = 10 + r * ROW;
    items.push({ text: ch.id, x: 10, y: y + 16 });
    items.push({ key: `${ch.id}/battle`, x: 10, y: y + 26, w: 163, h: 222 });
    MAP_FRAMES.forEach((f, i) => items.push({ key: `${ch.id}/map/${f.name}`, x: MAP_X + i * 126, y: y + 26, w: 120, h: 174 }));
    PORTRAITS.forEach((p, i) => items.push({ key: `${ch.id}/portrait/${p}`, x: PORT_X + i * 78, y: y + 26, w: 72, h: 134 }));
  });
  const sheet = await page.evaluate(drawSheet, { w: 1800, h: 10 + CHARACTERS.length * ROW + 10, items });
  fs.writeFileSync(PREVIEW, Buffer.from(sheet.split(',')[1], 'base64'));
  await browser.close();
  console.log(`wrote ${n} sprites and ${path.relative(process.cwd(), PREVIEW)}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
