// enemies.mjs: code-drawn pixel sprites for the Dersite enemies (Derse Guard, Derse Agent, Derse High Agent) and the four bosses
// (Courtyard Droll cd, Draconian Dignitary dd, Hegemonic Brute hb, Jack Noir ss). Writes:
//   images/battleUI/battle_sprites/<id>_idle_0.png          192x210, faces left (derseArchagent uses the file derseArchAgent)
//   images/battleUI/battle_sprites/anim/<id>/<animKey>_<n>.png   attack frames, one animation per item id (ENEMY_ITEMS, BOSS_ITEMS)
//   images/battleUI/battle_sprites/anim/manifest.json       merged: { <id>: { <animKey>: { frames, ms, strike } } }
//   images/map/enemies/<id>/<id>_{down,up,left,right}_{0,1}.png  60x87 map sprites (same canvas as the player's)
//   tools/character-art/enemies-preview.png                 contact sheet of everything above
// Run from the repo root:  node tools/character-art/enemies.mjs [--no-battle] [--no-map] [--no-anim] [--no-preview]
// Drawing: each enemy is a list of shapes (circles, capsules, polygons, predicate fills) in battle coordinates, rasterised with
// no anti-aliasing, a 1-px dark outline and a 1-px light rim on the top-left edges. Frames are encoded to PNG in a headless
// Chrome canvas (tools/switch-test/lib/pw.mjs). Deterministic: the same code always gives the same bytes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../switch-test/lib/pw.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const GAME = path.join(REPO, 'public/games/switch');
const BATTLE_DIR = path.join(GAME, 'images/battleUI/battle_sprites');
const ANIM_DIR = path.join(BATTLE_DIR, 'anim');
const MAP_DIR = path.join(GAME, 'images/map/enemies');

// ---------- palette (the brief's table) ----------
export const PAL = {
  carapace: '#141414', shade: '#2a2a2a', clothes: '#0a0a0a', folds: '#1e1e1e',
  green: '#1f8a3a', darkGreen: '#0f5a24', greenHi: '#4fd16a', eyes: '#e8f4e8', metal: '#8a8f8a',
  outline: '#050505', white: '#ffffff',
};
const C = PAL;

// ---------- the enemy roster: which ids get sprites and their look ----------
// L: leg length, torsoH: torso height, tw: half torso width, headR: head radius, UA/FA: upper/fore arm, armR: limb radius,
// legSp/legR: leg spacing and radius, fist: hand radius, sleeve: arm colour, hat: hat kind, body: torso style.
export const TYPES = {
  derseGuard: { L: 50, torsoH: 48, tw: 21, headR: 19, UA: 29, FA: 26, armR: 5.5, legSp: 8, legR: 6.5, fist: 4, sleeve: C.clothes, hat: 'helmet', body: 'uniform' },
  derseAgent: { L: 64, torsoH: 58, tw: 16, headR: 15, UA: 31, FA: 29, armR: 4.5, legSp: 6, legR: 5, fist: 3.5, sleeve: C.clothes, hat: 'fedora', body: 'suit' },
  derseArchagent: { L: 70, torsoH: 62, tw: 18, headR: 15, UA: 31, FA: 29, armR: 5.5, legSp: 7, legR: 5.5, fist: 3.5, sleeve: C.clothes, hat: 'fedora', body: 'trench' },
  dd: { L: 90, torsoH: 62, tw: 12, headR: 12, UA: 32, FA: 30, armR: 3.8, legSp: 5, legR: 4, fist: 3, sleeve: C.clothes, hat: 'top', body: 'pinstripe', sling: true },
  ss: { L: 66, torsoH: 56, tw: 15, headR: 14, UA: 30, FA: 28, armR: 4.5, legSp: 6, legR: 5, fist: 3.5, sleeve: C.clothes, hat: null, body: 'suit', lean: 5, neck: true },
  hb: { L: 46, torsoH: 78, tw: 46, headR: 25, UA: 37, FA: 34, armR: 10, legSp: 16, legR: 12, fist: 8, sleeve: C.carapace, hat: 'bowler', body: 'vest' },
  cd: { L: 20, round: true },
};
export const ENEMY_IDS = ['derseGuard', 'derseAgent', 'derseArchagent', 'cd', 'dd', 'hb', 'ss'];
export const IDLE_FILE = { derseArchagent: 'derseArchAgent' };

// Resting pose and held items (idle sprite). front = the hand that holds the main weapon.
const IDLE = {
  derseGuard: { fU: 24, fL: 52, bU: 58, bL: 112, wa: -70, front: 'baton', back: 'shield', backWa: -90 },
  derseAgent: { fU: 40, fL: 70, bU: -15, bL: -25, wa: -8, front: 'pistol' },
  derseArchagent: { fU: 50, fL: 85, bU: 60, bL: 100, wa: -4, front: 'tommyGun' },
  cd: { fU: 30, fL: 60, bU: -20, bL: -40, wa: -62, front: 'crook' },
  dd: { fU: 40, fL: 75, bU: -10, bL: -20, wa: -85, front: 'cuestick' },
  hb: { fU: -20, fL: -50, bU: 30, bL: 20, wa: -100, front: 'battleAxe' },
  ss: { fU: 50, fL: 100, bU: -30, bL: -50, wa: -25, front: 'knife' },
};

// ---------- ONE table: item id -> attack archetype (the strife animation shape) ----------
export const ENEMY_ITEM_ANIMS = {
  // Derse Guard, Derse Agent, Derse High Agent
  baton: 'swing', shield: 'raise',
  pistol: 'shoot', scope: 'shoot', flashlight: 'raise', knife: 'stab',
  tommyGun: 'burst', smokeGrenade: 'throw', bastardSword: 'swing', poisonGas: 'throw',
  // Courtyard Droll
  crook: 'swing', billyClub: 'swing', bat: 'swing', golf: 'swing', bpc: 'raise', umbrella: 'raise', hat: 'raise',
  c4: 'throw', timeBomb: 'throw', tnt: 'throw', gummy: 'raise',
  // Draconian Dignitary
  ladies: 'raise', radio: 'raise', spareSuit: 'raise', sniper: 'shoot', assault: 'burst', dualWield: 'burst',
  machineGun: 'burst', cuestick: 'swing', fish: 'raise',
  // Jack Noir
  switchblade: 'stab', wit: 'stab', scotty: 'raise', razor: 'stance', sword: 'stance', hitcher: 'swing',
  // Hegemonic Brute
  antenna: 'swing', spikedClub: 'swing', battleAxe: 'swing', doubleAxe: 'swing', mace: 'swing', warHammer: 'swing',
  morningStar: 'swing', executionersAxe: 'swing', spareHat: 'raise', waxLips: 'raise', redCheeks: 'raise',
};

// Per item: prop (a key of PROPS), hold (the raise pose at the strike frame), dual (a second gun in the back hand),
// noBack (the back hand is empty for this animation), release (thrown), aim (sniper aim-hold frame).
const ITEM_VIS = {
  baton: { prop: 'baton' }, shield: { prop: 'shield', hold: 'front', noBack: true },
  pistol: { prop: 'pistol' }, scope: { prop: 'scope', hold: 'face' }, flashlight: { prop: 'flashlight', hold: 'front' },
  knife: { prop: 'knife' }, tommyGun: { prop: 'tommyGun' }, smokeGrenade: { prop: 'smokeGrenade', release: true },
  bastardSword: { prop: 'bastardSword' }, poisonGas: { prop: 'poisonGas', release: true },
  crook: { prop: 'crook' }, billyClub: { prop: 'billyClub' }, bat: { prop: 'bat' }, golf: { prop: 'golf' },
  bpc: { prop: 'bpc', hold: 'chest' }, umbrella: { prop: 'umbrella', hold: 'up', dance: true }, hat: { prop: 'hat', hold: 'up' },
  c4: { prop: 'c4', release: true }, timeBomb: { prop: 'timeBomb', release: true }, tnt: { prop: 'tnt', release: true },
  gummy: { prop: 'gummy', hold: 'mouth' },
  ladies: { prop: 'ladies', hold: 'face' }, radio: { prop: 'radio', hold: 'ear' }, spareSuit: { prop: 'spareSuit', hold: 'chest' },
  sniper: { prop: 'sniper', aim: true }, assault: { prop: 'assault' }, dualWield: { prop: 'assault', dual: true },
  machineGun: { prop: 'machineGun' }, cuestick: { prop: 'cuestick' }, fish: { prop: 'fish', hold: 'mouth' },
  switchblade: { prop: 'switchblade' }, wit: { prop: 'wit' }, scotty: { prop: 'scotty', hold: 'mouth' },
  razor: { prop: 'razor' }, sword: { prop: 'sword' }, hitcher: { prop: 'hitcher' },
  antenna: { prop: 'antenna' }, spikedClub: { prop: 'spikedClub' }, battleAxe: { prop: 'battleAxe' },
  doubleAxe: { prop: 'doubleAxe' }, mace: { prop: 'mace' }, warHammer: { prop: 'warHammer' },
  morningStar: { prop: 'morningStar' }, executionersAxe: { prop: 'battleAxe' }, spareHat: { prop: 'hat', hold: 'up' },
  waxLips: { prop: 'waxLips', hold: 'mouth' }, redCheeks: { prop: 'redCheeks', hold: 'front' },
};

// The four-to-five frame strip of each archetype. ms: the length of each frame; strike: the index of the big frame.
// Pose keys: fU/fL front upper and fore arm angle, wa weapon angle (screen degrees, 0 right, -90 up), lean (degrees), dx (lunge).
// Angles of the arms run from straight down (0), forward positive (90 = out in front, -90 = back, 180 = up).
const ARCH = {
  swing: { ms: [110, 130, 160, 100], strike: 2, frames: [
    { fU: 40, fL: 70, wa: -70, lean: -2 },
    { fU: -150, fL: -125, wa: -150, lean: -12 },
    { fU: 78, fL: 100, wa: 8, lean: 12, dx: 4, fx: 'arc' },
    { fU: 50, fL: 82, wa: 35, lean: 3 } ] },
  stab: { ms: [110, 110, 160, 100], strike: 2, frames: [
    { fU: 30, fL: 110, wa: -40, lean: 0 },
    { fU: 60, fL: 112, wa: -20, lean: -6, dx: -3 },
    { fU: 88, fL: 92, wa: 0, lean: 10, dx: 4, fx: 'line' },
    { fU: 60, fL: 100, wa: -20, lean: 0 } ] },
  shoot: { ms: [110, 120, 160, 100], strike: 2, frames: [
    { fU: 30, fL: 60, wa: -30 },
    { fU: 70, fL: 95, wa: -5 },
    { fU: 70, fL: 95, wa: -14, lean: -3, fx: 'flash' },
    { fU: 60, fL: 90, wa: -8 } ] },
  sniper: { ms: [110, 200, 160, 100], strike: 2, frames: [
    { fU: 40, fL: 70, wa: -50 },
    { fU: 75, fL: 95, wa: -3, lean: 2 },
    { fU: 75, fL: 95, wa: -14, lean: -6, fx: 'flash' },
    { fU: 60, fL: 90, wa: -8 } ] },
  burst: { ms: [110, 120, 160, 100], strike: 2, frames: [
    { fU: 40, fL: 80, wa: -40 },
    { fU: 70, fL: 100, wa: -8, bU: 60, bL: 110 },
    { fU: 70, fL: 100, wa: -16, lean: -6, bU: 60, bL: 105, fx: 'burst' },
    { fU: 65, fL: 95, wa: -10, bU: 60, bL: 105 } ] },
  throw: { ms: [110, 120, 160, 100], strike: 2, frames: [
    { fU: -30, fL: -60, wa: -110, lean: -8 },
    { fU: -120, fL: -150, wa: -150, lean: -12 },
    { fU: 85, fL: 100, wa: -40, lean: 10, dx: 3, release: true, fx: 'arc' },
    { fU: 60, fL: 90, wa: -10 } ] },
  raise: { ms: [110, 130, 160, 100], strike: 2, frames: [
    { fU: 50, fL: 80, wa: -20 },
    { fU: -60, fL: -100, wa: -80 },
    null, // the strike frame is the item's hold pose (HOLD)
    null ] }, // the settle frame: the hold pose, a little lower
  stance: { ms: [110, 130, 160, 100], strike: 2, frames: [
    { fU: 30, fL: 40, wa: -30 },
    { fU: 50, fL: 90, wa: -5 },
    { fU: 80, fL: 100, wa: 10, lean: 8, dx: 3, fx: 'arc' },
    { fU: 30, fL: 40, wa: -30 } ] },
};
// The raise hold poses (strike frame and the settle after it).
const HOLD = {
  front: [{ fU: 95, fL: 98, wa: 0, fx: 'flash' }, { fU: 80, fL: 95, wa: -5 }],
  up: [{ fU: -165, fL: -170, wa: -90, fx: 'sparkle' }, { fU: -160, fL: -168, wa: -90 }],
  ear: [{ fU: -35, fL: -125, wa: -100, fx: 'sparkle' }, { fU: -30, fL: -120, wa: -100 }],
  mouth: [{ fU: -25, fL: -120, wa: -120 }, { fU: -20, fL: -115, wa: -120 }],
  face: [{ fU: 10, fL: -60, wa: -80 }, { fU: 12, fL: -62, wa: -80 }],
  chest: [{ fU: 60, fL: 110, wa: -30 }, { fU: 60, fL: 110, wa: -30 }],
};

// ---------- vector helpers ----------
const RAD = Math.PI / 180;
const rotP = (x, y, cx, cy, deg) => { const a = deg * RAD, c = Math.cos(a), s = Math.sin(a); const dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };
const dirArm = (a) => [Math.sin(a * RAD), Math.cos(a * RAD)];
const along = (p, v, t) => [p[0] + v[0] * t, p[1] + v[1] * t];
const screenDir = (a) => [Math.cos(a * RAD), Math.sin(a * RAD)];

// ---------- shapes (battle coordinates) ----------
const cap = (x1, y1, x2, y2, r, c, o = {}) => ({ k: 'cap', x1, y1, x2, y2, r1: Array.isArray(r) ? r[0] : r, r2: Array.isArray(r) ? r[1] : r, c, ...o });
const ell = (cx, cy, rx, ry, c, o = {}) => ({ k: 'ell', cx, cy, rx, ry, rot: 0, c, ...o });
const poly = (pts, c, o = {}) => ({ k: 'poly', pts, c, ...o });
const fn = (bb, test, c, o = {}) => ({ k: 'fn', bb, test, c, ...o });
const withRim = (s, rim) => ({ ...s, rim });

function inside(s, x, y) {
  switch (s.k) {
    case 'cap': {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy;
      let t = L2 ? ((x - s.x1) * dx + (y - s.y1) * dy) / L2 : 0;
      t = Math.max(0, Math.min(1, t));
      const px = s.x1 + dx * t - x, py = s.y1 + dy * t - y, r = s.r1 + (s.r2 - s.r1) * t;
      return px * px + py * py <= r * r;
    }
    case 'ell': {
      const a = (s.rot || 0) * RAD, c = Math.cos(a), sn = Math.sin(a);
      const dx = x - s.cx, dy = y - s.cy;
      const u = dx * c + dy * sn, v = -dx * sn + dy * c;
      return (u * u) / (s.rx * s.rx) + (v * v) / (s.ry * s.ry) <= 1;
    }
    case 'poly': {
      let inn = false; const p = s.pts;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i], [xj, yj] = p[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn;
      }
      return inn;
    }
    case 'fn': return s.test(x, y);
    default: return false;
  }
}

function bbox(s) {
  switch (s.k) {
    case 'cap': { const r = Math.max(s.r1, s.r2) + 1; return [Math.min(s.x1, s.x2) - r, Math.min(s.y1, s.y2) - r, Math.max(s.x1, s.x2) + r, Math.max(s.y1, s.y2) + r]; }
    case 'ell': { const r = Math.max(s.rx, s.ry) + 1; return [s.cx - r, s.cy - r, s.cx + r, s.cy + r]; }
    case 'poly': {
      const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]);
      return [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
    }
    case 'fn': return s.bb;
    default: return [0, 0, 0, 0];
  }
}

// Rasterise shapes (in battle coordinates) into an RGBA buffer. view maps battle -> canvas: X = bx * s + ox.
const RGB_CACHE = new Map();
function hexRGB(h) {
  if (!RGB_CACHE.has(h)) { const n = parseInt(h.slice(1), 16); RGB_CACHE.set(h, [(n >> 16) & 255, (n >> 8) & 255, n & 255]); }
  return RGB_CACHE.get(h);
}
export function rasterize(shapes, W, H, view = { s: 1, ox: 0, oy: 0 }) {
  const buf = new Uint8Array(W * H * 4);
  const { s, ox, oy } = view;
  for (const sh of shapes) {
    const b = bbox(sh);
    const x0 = Math.max(0, Math.floor(b[0] * s + ox)), x1 = Math.min(W - 1, Math.ceil(b[2] * s + ox));
    const y0 = Math.max(0, Math.floor(b[1] * s + oy)), y1 = Math.min(H - 1, Math.ceil(b[3] * s + oy));
    for (let Y = y0; Y <= y1; Y++) {
      for (let X = x0; X <= x1; X++) {
        const bx = (X + 0.5 - ox) / s, by = (Y + 0.5 - oy) / s;
        if (!inside(sh, bx, by)) continue;
        let col = typeof sh.c === 'function' ? sh.c(bx, by) : sh.c;
        if (sh.rim && !inside(sh, (X - 0.5 - ox) / s, (Y - 0.5 - oy) / s)) col = sh.rim;
        if (!col) continue;
        const i = (Y * W + X) * 4, rgb = hexRGB(col);
        buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = 255;
      }
    }
  }
  addOutline(buf, W, H, C.outline);
  return buf;
}

function addOutline(buf, W, H, col) {
  const src = buf.slice(), [r, g, b] = hexRGB(col);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (src[i + 3]) continue;
    const near = (x > 0 && src[i - 1]) || (x < W - 1 && src[i + 7]) || (y > 0 && src[i - W * 4 + 3]) || (y < H - 1 && src[i + W * 4 + 3]);
    if (near) { buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255; }
  }
}
export function mirrorX(buf, W, H) {
  const out = new Uint8Array(buf.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = (y * W + x) * 4, d = (y * W + (W - 1 - x)) * 4;
    out[d] = buf[s]; out[d + 1] = buf[s + 1]; out[d + 2] = buf[s + 2]; out[d + 3] = buf[s + 3];
  }
  return out;
}

// ---------- props: drawn in local coords (grip at 0,0, +x along the weapon), in battle units ----------
const M = C.metal, CA = C.carapace, CL = C.clothes, GR = C.green, DG = C.darkGreen, GH = C.greenHi, SH = C.shade, EY = C.eyes, FD = C.folds;
const hatProp = (r) => [ell(0, 0, 11, 3, CL, { rim: SH }), poly([[-6, -1], [6, -1], [5, -9], [-5, -9]], CL, { rim: SH }), cap(-6, -3, 6, -3, 1.4, GR)];
const spikes = (cx, cy, r, n, len, c) => Array.from({ length: n }, (_, i) => {
  const a = (360 / n) * i * RAD;
  return cap(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a) * (r + len), cy + Math.sin(a) * (r + len), 1.3, c);
});
const hookArc = (cx, cy, r, c) => Array.from({ length: 7 }, (_, i) => {
  const t0 = (Math.PI * i) / 6, t1 = (Math.PI * (i + 1)) / 6;
  return cap(cx + r * Math.sin(t0), cy - r * Math.cos(t0), cx + r * Math.sin(t1), cy - r * Math.cos(t1), 2.4, c);
});
const hornHead = (r, c) => Array.from({ length: 7 }, (_, i) => {
  const t0 = (-Math.PI / 2) + (Math.PI * i) / 6, t1 = (-Math.PI / 2) + (Math.PI * (i + 1)) / 6;
  return cap(22 + r * Math.cos(t0), r * Math.sin(t0), 22 + r * Math.cos(t1), r * Math.sin(t1), 2.2, c);
});
const gunBody = (len, mag) => [
  cap(-14, 0, -4, 0, 2.6, CL), poly([[-4, -4], [18, -4], [18, 3], [-4, 3]], SH, { rim: '#3a3a3a' }),
  cap(18, -1, len, -1, 1.8, M), ...(mag ? [poly([[4, 3], [10, 3], [8, 11], [4, 11]], FD, { rim: SH })] : []),
];
export const PROPS = {
  baton: { tip: [24, 0], s: [cap(0, 0, 24, 0, [3.2, 3.6], SH, { rim: '#4a4a4a' }), cap(0, 0, 8, 0, 3.6, GR)] },
  shield: { tip: [0, 0], s: [ell(0, 0, 15, 15, GR), ell(0, 0, 11, 11, CA, { rim: SH }), ell(0, 0, 3, 3, M)] },
  pistol: { tip: [21, -2], s: [poly([[-2, -4], [20, -4], [21, 0], [-2, 0]], M, { rim: '#b0b5b0' }), poly([[2, 0], [9, 0], [7, 10], [1, 10]], CL, { rim: SH }), cap(5, 0, 5, 3, 0.8, CL)] },
  scope: { tip: [18, 0], s: [cap(0, 0, 16, 0, 2.2, M), ell(17, 0, 3, 4, EY), cap(4, -2, 6, 3, 1, CL)] },
  flashlight: { tip: [22, 0], s: [cap(0, 0, 16, 0, 3.2, M, { rim: '#b0b5b0' }), ell(18, 0, 4, 4, EY)] },
  knife: { tip: [22, 0], s: [poly([[0, -2.5], [16, -1.5], [22, 0], [16, 1.5], [0, 2.5]], M, { rim: '#b0b5b0' }), cap(-7, 0, 0, 0, 2.8, CL)] },
  switchblade: { tip: [28, 0], s: [poly([[0, -2.5], [22, -1.5], [28, 0], [22, 1.5], [0, 2.5]], M, { rim: '#b0b5b0' }), cap(-8, 0, 0, 0, 3.4, CL), cap(-5, -2, -5, 2, 0.8, GR)] },
  wit: { tip: [44, 0], s: [cap(0, 0, 44, 0, [1.4, 0.3], M), cap(-2, -5, -2, 5, 1.4, CL), cap(-9, 0, -2, 0, 1.8, CL)] },
  sword: { tip: [46, 0], s: [poly([[0, -3], [38, -2.5], [46, 0], [38, 2.5], [0, 3]], M, { rim: '#b0b5b0' }), cap(0, -7, 0, 7, 2, CL), cap(-8, 0, -2, 0, 2, CL)] },
  bastardSword: { tip: [62, 0], s: [poly([[0, -3.5], [52, -3], [62, 0], [52, 3], [0, 3.5]], M, { rim: '#b0b5b0' }), cap(0, -9, 0, 9, 2.4, CL), cap(-10, 0, -3, 0, 2.6, CL)] },
  razor: { tip: [24, 0], s: [poly([[0, -5], [18, -5], [24, 0], [18, 5], [0, 5]], M, { rim: '#b0b5b0' }), cap(-12, 0, -1, 0, 3.4, CL)] },
  cuestick: { tip: [62, 0], s: [cap(-12, 0, 60, 0, [2.2, 1.4], SH, { rim: '#4a4a4a' }), cap(58, 0, 62, 0, 1.6, EY)] },
  crook: { tip: [46, 8], s: [cap(0, 0, 40, 0, 2.4, SH, { rim: '#4a4a4a' }), ...hookArc(40, 8, 6, SH)] },
  billyClub: { tip: [22, 0], s: [cap(0, 0, 22, 0, [3.4, 4.6], CL, { rim: SH }), cap(18, 0, 22, 0, 4.6, GR)] },
  bat: { tip: [46, 0], s: [cap(0, 0, 46, 0, [2.8, 5.4], SH, { rim: '#4a4a4a' }), cap(0, 0, 8, 0, 2.9, GR)] },
  golf: { tip: [54, 0], s: [cap(-8, 0, 0, 0, 3, GR), cap(0, 0, 46, 0, 1.7, M), poly([[44, -3], [52, -5], [54, 5], [46, 6]], M, { rim: '#b0b5b0' })] },
  bpc: { tip: [24, 0], s: [cap(0, -4, 16, -4, 4.6, CA, { rim: SH }), cap(16, -4, 22, -4, 2.2, M), ell(10, -4, 3, 2, GH)] },
  umbrella: { tip: [34, 0], s: [cap(-8, 0, 34, 0, 1.6, M), ell(34, 0, 8, 15, CA, { rim: SH }), cap(34, -15, 34, 15, 0.8, FD)] },
  hat: { tip: [0, 0], s: hatProp(0) },
  c4: { tip: [14, -6], s: [poly([[-8, -5], [8, -5], [8, 5], [-8, 5]], FD, { rim: SH }), cap(8, -2, 14, -6, 0.9, GR), cap(8, 2, 14, 4, 0.9, GR), cap(-8, 0, -10, 0, 0.8, GR)] },
  timeBomb: { tip: [4, -14], s: [ell(0, 0, 8, 8, CA, { rim: SH }), ell(0, 0, 5, 5, M), cap(0, 0, 0, -4, 0.8, CL), cap(0, -8, 4, -14, 1, GR), ell(4, -14, 2, 2, GH)] },
  tnt: { tip: [4, -14], s: [poly([[-8, -8], [-3, -8], [-3, 8], [-8, 8]], DG, { rim: GR }), poly([[-1, -8], [4, -8], [4, 8], [-1, 8]], DG, { rim: GR }), poly([[6, -8], [11, -8], [11, 8], [6, 8]], DG, { rim: GR }), cap(4, -8, 4, -14, 0.9, GR), ell(4, -14, 2, 2, GH)] },
  smokeGrenade: { tip: [0, -12], s: [poly([[-6, -9], [6, -9], [6, 9], [-6, 9]], M, { rim: '#b0b5b0' }), cap(-6, -9, 6, -9, 2, SH), cap(-3, -3, 3, -3, 0.8, FD)] },
  poisonGas: { tip: [0, -12], s: [poly([[-6, -9], [6, -9], [6, 9], [-6, 9]], DG, { rim: GR }), cap(-6, -1, 6, -1, 1.8, GH), cap(-6, -9, 6, -9, 2, SH)] },
  tommyGun: { tip: [42, -1], s: gunBody(40, true).concat([cap(4, 3, 4, 8, 1.4, CL), ell(8, 6, 3, 2, FD)]) },
  assault: { tip: [40, -1], s: gunBody(38, true) },
  sniper: { tip: [58, 0], s: [cap(-14, 0, -4, 0, 2.8, CL), poly([[-4, -3], [4, -3], [4, 3], [-4, 3]], SH), cap(-4, 0, 58, 0, 1.6, SH, { rim: '#4a4a4a' }), cap(8, -4, 18, -4, 2.2, M), ell(12, -4, 3, 2, M)] },
  machineGun: { tip: [54, -1], s: [cap(-10, 0, -2, 0, 3.6, CL), poly([[-2, -5], [22, -5], [22, 4], [-2, 4]], SH, { rim: '#3a3a3a' }), cap(22, -1, 54, -1, 2.2, M), cap(10, 4, 10, 16, 1.4, M), cap(10, 16, 6, 18, 1.2, M), cap(10, 16, 14, 18, 1.2, M), ...[24, 27, 30].map(x => ell(x, 6, 1.4, 1.4, GH))] },
  antenna: { tip: [46, 0], s: [cap(0, 0, 36, 0, 1.4, M), cap(36, 0, 46, -14, 1.2, M), cap(36, 0, 46, 14, 1.2, M), ell(36, 0, 2, 2, M)] },
  battleAxe: { tip: [56, 0], s: [cap(0, 0, 50, 0, 2.4, SH, { rim: '#4a4a4a' }), poly([[38, -2], [48, -16], [56, -10], [54, 8], [46, 14], [38, 4]], M, { rim: '#b0b5b0' })] },
  doubleAxe: { tip: [56, 0], s: [cap(-8, 0, 50, 0, 2.4, SH, { rim: '#4a4a4a' }), poly([[38, -2], [48, -16], [56, -10], [54, 8], [46, 14], [38, 4]], M, { rim: '#b0b5b0' }), poly([[-2, -2], [-12, -16], [-20, -10], [-18, 8], [-10, 14], [-2, 4]], M, { rim: '#b0b5b0' })] },
  mace: { tip: [54, 0], s: [cap(0, 0, 42, 0, 2.4, SH, { rim: '#4a4a4a' }), ell(46, 0, 8, 8, M, { rim: '#b0b5b0' }), ...spikes(46, 0, 8, 6, 4, M)] },
  morningStar: { tip: [60, 0], s: [cap(0, 0, 42, 0, 2.4, SH, { rim: '#4a4a4a' }), ell(48, 0, 9, 9, M, { rim: '#b0b5b0' }), ...spikes(48, 0, 9, 8, 5, M)] },
  warHammer: { tip: [54, 0], s: [cap(0, 0, 44, 0, 2.4, SH, { rim: '#4a4a4a' }), poly([[36, -10], [54, -10], [54, 8], [36, 8]], M, { rim: '#b0b5b0' }), poly([[34, -2], [24, 0], [34, 2]], M)] },
  spikedClub: { tip: [42, 0], s: [cap(0, 0, 40, 0, [2.6, 5], FD, { rim: SH }), ...[14, 22, 30].map(x => cap(x, 0, x + 1, -8, 1.3, M)), ...[18, 26].map(x => cap(x, 0, x + 1, 8, 1.3, M))] },
  hitcher: { tip: [34, 0], s: [cap(0, 0, 22, 0, 2.4, SH, { rim: '#4a4a4a' }), ...hornHead(12, M)] },
  gummy: { tip: [0, 0], s: [poly([[-5, -7], [5, -7], [6, 7], [-6, 7]], DG, { rim: GR }), ell(-1, -2, 1.6, 1.6, EY), ell(2, 3, 1.6, 1.6, EY)] },
  fish: { tip: [9, 0], s: [ell(0, 0, 9, 5, GH, { rim: GR }), poly([[-8, 0], [-14, -5], [-14, 5]], GH), ell(4, -1, 1.2, 1.2, C.clothes)] },
  scotty: { tip: [13, -3], s: [ell(0, 0, 9, 5, CL, { rim: GH }), ell(9, -3, 4, 4, CL, { rim: GH }), poly([[8, -6], [11, -11], [12, -5]], CL, { rim: GH }), cap(-9, 0, -13, -4, 1.4, CL)] },
  radio: { tip: [0, -18], s: [poly([[-6, -9], [6, -9], [6, 9], [-6, 9]], FD, { rim: SH }), cap(-3, -4, 3, -4, 1, M), cap(-3, 1, 3, 1, 0.8, M), cap(0, -9, 4, -18, 0.9, M)] },
  ladies: { tip: [9, 0], s: [poly([[-9, -7], [9, -7], [9, 7], [-9, 7]], EY), cap(-6, -3, 6, -3, 0.6, GR), cap(-6, 0, 6, 0, 0.6, GR), cap(-6, 3, 6, 3, 0.6, GR)] },
  spareSuit: { tip: [10, 0], s: [poly([[-10, -8], [10, -8], [10, 8], [-10, 8]], CL, { rim: SH }), poly([[2, -8], [8, -8], [4, 0]], GR)] },
  redCheeks: { tip: [8, 0], s: [ell(0, 0, 8, 8, DG, { rim: GH }), ell(-2, -2, 1.6, 1.6, GH), ell(3, 2, 1.4, 1.4, GH)] },
  waxLips: { tip: [8, 0], s: [ell(-3, -2, 6, 3, GR), ell(4, -1, 5, 2.5, GR), cap(-8, 0, 8, 0, 0.8, CL)] },
};

// Place a prop: local coords -> battle coords with grip at `grip` and absolute angle `ang`.
function placeProp(key, grip, ang) {
  const P = PROPS[key];
  if (!P) return { shapes: [], tip: grip };
  const f = (x, y) => { const [a, b] = rotP(x, y, 0, 0, ang); return [grip[0] + a, grip[1] + b]; };
  const shapes = P.s.map(s => {
    const o = { ...s };
    if (s.k === 'cap') { [o.x1, o.y1] = f(s.x1, s.y1); [o.x2, o.y2] = f(s.x2, s.y2); }
    else if (s.k === 'ell') { [o.cx, o.cy] = f(s.cx, s.cy); o.rot = (s.rot || 0) + ang; }
    else if (s.k === 'poly') o.pts = s.pts.map(([x, y]) => f(x, y));
    return o;
  });
  return { shapes, tip: f(P.tip[0], P.tip[1]) };
}

// ---------- the figure rig (battle coordinates, facing RIGHT; battle output is mirrored to face left) ----------
const GY = 200, CX = 96;
function geo(T, P) {
  const lean = P.lean ?? T.lean ?? 0, dx = P.dx || 0;
  const hipY = GY - T.L, shY = hipY - T.torsoH;
  const U = (x, y) => { const [a, b] = rotP(x, y, CX, hipY, lean); return [a + dx, b]; };
  return {
    lean, hipY, shY, U,
    torso: [[CX - T.tw * 0.8, hipY], [CX + T.tw * 0.8, hipY], [CX + T.tw, shY], [CX - T.tw, shY]].map(([x, y]) => U(x, y)),
    head: U(CX, shY - T.headR * 0.9),
    fS: U(CX + T.tw * 0.55, shY + 6), bS: U(CX - T.tw * 0.55, shY + 6),
  };
}

function armShapes(S, fa, fb, T) {
  const E = along(S, dirArm(fa), T.UA), H = along(E, dirArm(fb), T.FA);
  return {
    H, shapes: [
      cap(S[0], S[1], E[0], E[1], T.armR, T.sleeve, { rim: SH }),
      cap(E[0], E[1], H[0], H[1], T.armR * 0.85, T.sleeve, { rim: SH }),
      ell(H[0], H[1], T.fist, T.fist, C.carapace, { rim: SH }),
    ],
  };
}

function legShapes(T, P, g) {
  const sw = P.stride || 0;
  const hipF = [CX + T.legSp * 0.5, g.hipY], hipB = [CX - T.legSp * 0.5, g.hipY];
  const footF = [CX + T.legSp * 0.9 + sw, GY - T.legR], footB = [CX - T.legSp * 0.9 - sw, GY - T.legR];
  const legC = T.body === 'trench' ? C.clothes : C.clothes;
  return [
    cap(hipB[0], hipB[1], footB[0], footB[1], T.legR, legC, { rim: C.folds }),
    ell(footB[0] + T.legR * 0.3, GY - T.legR * 0.4, T.legR * 1.3, T.legR * 0.5, C.carapace, { rim: SH }),
    cap(hipF[0], hipF[1], footF[0], footF[1], T.legR, legC, { rim: C.folds }),
    ell(footF[0] + T.legR * 0.3, GY - T.legR * 0.4, T.legR * 1.3, T.legR * 0.5, C.carapace, { rim: SH }),
  ];
}

function bodyShapes(T, g) {
  const t = T, P = (x, y) => g.U(x, y), out = [];
  const torso = poly(g.torso, C.clothes, { rim: C.folds });
  switch (T.body) {
    case 'uniform': // Derse Guard: black uniform, green tabard on the front
      out.push(torso, poly([P(CX + t.tw * 0.05, g.shY + 2), P(CX + t.tw * 0.85, g.shY + 2), P(CX + t.tw * 0.8, g.hipY - 2), P(CX + t.tw * 0.1, g.hipY - 2)], GR, { rim: GH }));
      out.push(cap(...P(CX - t.tw * 0.8, g.hipY - 6), ...P(CX + t.tw * 0.8, g.hipY - 6), 1.2, C.carapace));
      break;
    case 'suit': // Derse Agent, Jack Noir: black suit, green tie
      out.push(torso, cap(...P(CX - t.tw * 0.3, g.shY + 4), ...P(CX - t.tw * 0.2, g.hipY - 4), 0.8, C.folds));
      out.push(poly([P(CX + t.tw * 0.22, g.shY), P(CX + t.tw * 0.46, g.shY), P(CX + t.tw * 0.42, g.hipY - 14), P(CX + t.tw * 0.3, g.hipY - 14)], GR, { rim: GH }));
      if (t.neck) out.push(cap(...P(CX - t.tw * 0.5, g.shY - 2), ...P(CX + t.tw * 0.6, g.shY - 2), 3.4, GR));
      break;
    case 'trench': // Derse High Agent: long black coat, green lapels and scarf
      out.push(poly([P(CX - t.tw * 1.0, g.shY), P(CX + t.tw * 1.0, g.shY), P(CX + t.tw * 1.25, g.hipY + 34), P(CX - t.tw * 1.1, g.hipY + 34)], C.clothes, { rim: C.folds }));
      out.push(cap(...P(CX - t.tw * 0.4, g.shY + 10), ...P(CX - t.tw * 0.6, g.hipY + 30), 0.9, C.folds));
      out.push(poly([P(CX + t.tw * 0.1, g.shY), P(CX + t.tw * 0.55, g.shY), P(CX + t.tw * 0.5, g.shY + 22), P(CX + t.tw * 0.2, g.shY + 10)], GR, { rim: GH }));
      out.push(cap(...P(CX - t.tw * 0.6, g.shY - 2), ...P(CX + t.tw * 0.6, g.shY - 2), 3.6, GR), cap(...P(CX + t.tw * 0.6, g.shY), ...P(CX + t.tw * 0.8, g.shY + 16), 2.6, C.darkGreen));
      break;
    case 'pinstripe': // Draconian Dignitary: black suit with thin green pinstripes
      out.push(torso);
      { const tp = poly(g.torso, ''); const xs = g.torso.map(p => p[0]), ys = g.torso.map(p => p[1]);
        out.push(fn([Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1], (x, y) => Math.floor(x) % 4 === 0 && inside(tp, x, y), C.darkGreen)); }
      break;
    case 'vest': // Hegemonic Brute: black vest over a bare carapace chest, green tie
      out.push(poly(g.torso, C.carapace, { rim: C.shade }));
      out.push(poly([P(CX - t.tw * 1.0, g.shY), P(CX - t.tw * 0.25, g.shY + 4), P(CX - t.tw * 0.2, g.hipY), P(CX - t.tw * 0.8, g.hipY)], C.clothes, { rim: C.folds }));
      out.push(poly([P(CX + t.tw * 0.15, g.shY + 2), P(CX + t.tw * 0.4, g.shY + 2), P(CX + t.tw * 0.35, g.hipY - 14), P(CX + t.tw * 0.2, g.hipY - 14)], GR, { rim: GH }));
      break;
    default: out.push(torso);
  }
  return out;
}

function hatShapes(kind, hx, hy, r) {
  switch (kind) {
    case 'fedora': return [
      poly([[hx - r * 0.8, hy - r * 0.2], [hx - r * 0.7, hy - r * 1.15], [hx + r * 0.7, hy - r * 1.15], [hx + r * 0.8, hy - r * 0.2]], C.clothes, { rim: C.folds }),
      ell(hx, hy - r * 0.2, r * 1.5, r * 0.3, C.clothes, { rim: C.folds }),
      poly([[hx - r * 0.72, hy - r * 0.5], [hx + r * 0.74, hy - r * 0.5], [hx + r * 0.78, hy - r * 0.28], [hx - r * 0.8, hy - r * 0.28]], GR, { rim: GH }),
    ];
    case 'top': return [
      poly([[hx - r * 0.75, hy - r * 0.8], [hx - r * 0.7, hy - r * 2.4], [hx + r * 0.7, hy - r * 2.4], [hx + r * 0.75, hy - r * 0.8]], C.clothes, { rim: C.folds }),
      ell(hx, hy - r * 0.8, r * 1.35, r * 0.22, C.clothes, { rim: C.folds }),
      poly([[hx - r * 0.72, hy - r * 1.2], [hx + r * 0.73, hy - r * 1.2], [hx + r * 0.73, hy - r * 0.9], [hx - r * 0.72, hy - r * 0.9]], GR, { rim: GH }),
    ];
    case 'bowler': return [
      poly([[hx - r * 0.55, hy - r * 0.7], [hx - r * 0.5, hy - r * 1.4], [hx + r * 0.5, hy - r * 1.4], [hx + r * 0.55, hy - r * 0.7]], C.clothes, { rim: C.folds }),
      ell(hx, hy - r * 0.7, r * 0.9, r * 0.2, C.clothes, { rim: C.folds }),
      cap(hx - r * 0.5, hy - r * 0.95, hx + r * 0.5, hy - r * 0.95, 1, GR),
    ];
    case 'helmet': { // Derse Guard: black dome, green band
      const bb = [hx - r * 1.1, hy - r * 1.1, hx + r * 1.1, hy + r * 1.1];
      return [
        fn(bb, (x, y) => ((x - hx) / (r * 1.04)) ** 2 + ((y - hy) / r) ** 2 <= 1 && y < hy - r * 0.12, C.clothes),
        fn(bb, (x, y) => ((x - hx) / (r * 1.04)) ** 2 + ((y - hy) / r) ** 2 <= 1 && y >= hy - r * 0.45 && y <= hy - r * 0.2, GR),
      ];
    }
    default: return [];
  }
}

// The head: the carapace head, the face (per type) and the hat.
function headShapes(type, T, g) {
  const [hx, hy] = g.head, r = T.headR, out = [];
  out.push(ell(hx, hy, r * 0.9, r, C.carapace, { rim: C.shade }));
  switch (type) {
    case 'derseGuard': break; // helmet drawn with the hat
    case 'dd': // narrow calm eyes
      out.push(cap(hx + r * 0.25, hy - r * 0.05, hx + r * 0.7, hy - r * 0.05, 0.9, C.eyes));
      break;
    case 'hb': // heavy jaw, heavy brow
      out.push(ell(hx + r * 0.15, hy + r * 0.55, r * 0.75, r * 0.5, C.carapace, { rim: C.shade }));
      out.push(ell(hx + r * 0.45, hy - r * 0.05, 2, 1.6, C.eyes), cap(hx + r * 0.1, hy - r * 0.32, hx + r * 0.75, hy - r * 0.2, 1.2, C.clothes));
      break;
    case 'ss': // sharp angry eyes
      out.push(poly([[hx + r * 0.2, hy - r * 0.1], [hx + r * 0.75, hy + r * 0.05], [hx + r * 0.7, hy + r * 0.2], [hx + r * 0.25, hy + r * 0.12]], C.eyes));
      out.push(cap(hx + r * 0.1, hy - r * 0.45, hx + r * 0.8, hy - r * 0.2, 1.1, C.clothes));
      break;
    default: // Derse Agent, High Agent: small pale eyes
      out.push(ell(hx + r * 0.45, hy - r * 0.05, 1.8, 1.6, C.eyes));
  }
  if (type === 'derseGuard') {
    out.push(ell(hx + r * 0.45, hy + r * 0.2, 1.8, 1.6, C.eyes));
    out.push(...hatShapes('helmet', hx, hy, r));
  } else if (T.hat) out.push(...hatShapes(T.hat, hx, hy, r));
  return out;
}

function slingShapes(T, g) { // dd: a sniper rifle slung on the back (the sniper prop, unheld)
  return [cap(CX - 6, g.shY + 8, CX - 44, g.hipY + 14, 2.2, SH, { rim: '#4a4a4a' }), ell(CX - 30, g.shY + 30, 2, 2, M)];
}

// A standing side figure (facing right). P: pose. Returns the shapes plus the front hand and front prop tip.
function sideFigure(type, P) {
  if (type === 'cd') return cdFigure(P);
  const T = TYPES[type], g = geo(T, P), out = [];
  const back = armShapes(g.bS, P.bU, P.bL, T);
  out.push(...back.shapes);
  if (T.sling) out.push(...slingShapes(T, g));
  out.push(...legShapes(T, P, g), ...bodyShapes(T, g), ...headShapes(type, T, g));
  const front = armShapes(g.fS, P.fU, P.fL, T);
  out.push(...front.shapes);
  const held = holdProps(P, front.H, back.H);
  out.push(...held.shapes);
  return { shapes: out, H: front.H, tip: held.tip };
}

// The props in hand. A release frame (throw) sends the item flying instead.
function holdProps(P, fH, bH) {
  const out = [];
  let tip = fH;
  if (P.front && !P.release) {
    const p = placeProp(P.front, fH, P.wa); out.push(...p.shapes); tip = p.tip;
  }
  if (P.release && P.front) {
    const p = placeProp(P.front, along(fH, [1, 0], 40), P.wa - 25); out.push(...p.shapes); tip = p.tip;
  }
  if (P.back) out.push(...placeProp(P.back, bH, P.backWa ?? P.wa).shapes);
  return { shapes: out, tip };
}

// The round Courtyard Droll: one ball body, a floppy striped hat, a wide grin with teeth.
function cdFigure(P) {
  const T = TYPES.cd, out = [], shY = 142;
  const lean = P.lean || 0, dx = P.dx || 0;
  const U = (x, y) => { const [a, b] = rotP(x, y, CX, 180, lean); return [a + dx, b]; };
  const sw = P.stride || 0;
  const back = armShapes(U(CX - 30, shY), P.bU, P.bL, { ...T, UA: 16, FA: 14, armR: 5, fist: 4.5, sleeve: C.carapace });
  out.push(...back.shapes);
  out.push(cap(CX - 10, 178, CX - 12 - sw, 196, 6.5, C.carapace, { rim: C.shade }), cap(CX + 10, 178, CX + 12 + sw, 196, 6.5, C.carapace, { rim: C.shade }));
  out.push(ell(CX, 142, 36, 38, C.carapace, { rim: C.shade }));
  const [ex, ey] = U(CX + 14, 124), [mx, my] = U(CX + 6, 146);
  out.push(ell(ex, ey, 2.6, 3, C.eyes));
  out.push(cap(mx, my, mx + 22, my + 2, 1.8, C.clothes), ...[[10, 147.5], [15, 149], [20, 149]].map(([x, y]) => ell(CX + x, y, 1.6, 1.2, C.eyes)));
  const hat = [
    ell(CX + 2, 106, 42, 9, C.clothes, { rim: C.shade }),
    poly([[CX - 30, 106], [CX - 18, 78], [CX + 8, 70], [CX + 30, 84], [CX + 34, 104]], C.clothes, { rim: C.shade }),
  ];
  const stripe = (x) => (Math.floor(x / 5) % 2 ? GR : C.clothes);
  hat[0].c = stripe; hat[1].c = stripe;
  out.push(...hat);
  const front = armShapes(U(CX + 30, shY), P.fU, P.fL, { ...T, UA: 16, FA: 14, armR: 5, fist: 4.5, sleeve: C.carapace });
  out.push(...front.shapes);
  const held = holdProps(P, front.H, back.H);
  out.push(...held.shapes);
  return { shapes: out, H: front.H, tip: held.tip };
}

// The front and back views for the map (down and up). Same parts, laid out straight on.
function frontFigure(type, P, view) {
  if (type === 'cd') {
    const out = [ell(CX, 142, 36, 38, C.carapace, { rim: C.shade }),
      cap(CX - 12, 178, CX - 12 + (P.stride || 0), 196, 6.5, C.carapace), cap(CX + 12, 178, CX + 12 - (P.stride || 0), 196, 6.5, C.carapace)];
    if (view === 'down') {
      out.push(ell(CX - 12, 128, 3, 3.4, C.eyes), ell(CX + 12, 128, 3, 3.4, C.eyes), cap(CX - 14, 148, CX + 14, 148, 1.8, C.clothes));
      out.push(...[-10, -4, 2, 8].map(x => ell(CX + x, 149.5, 1.6, 1.2, C.eyes)));
    }
    const hat = [ell(CX, 106, 42, 9, C.clothes, { rim: C.shade }), poly([[CX - 30, 106], [CX - 18, 78], [CX + 8, 70], [CX + 30, 84], [CX + 34, 104]], C.clothes, { rim: C.shade })];
    hat.forEach(s => { s.c = x => (Math.floor(x / 5) % 2 ? GR : C.clothes); });
    out.push(...hat);
    return out;
  }
  const T = TYPES[type], out = [], hipY = GY - T.L, shY = hipY - T.torsoH, step = P.step || 0;
  const legL = [CX - T.legSp * 0.6, hipY], legR = [CX + T.legSp * 0.6, hipY];
  const footL = [CX - T.legSp * 0.6 - 1, GY - T.legR - (step < 0 ? 2 : 0)], footR = [CX + T.legSp * 0.6 + 1, GY - T.legR - (step > 0 ? 2 : 0)];
  out.push(cap(...legL, ...footL, T.legR, C.clothes, { rim: C.folds }), cap(...legR, ...footR, T.legR, C.clothes, { rim: C.folds }));
  const tw = T.body === 'trench' ? T.tw * 1.2 : T.tw;
  const coatBottom = T.body === 'trench' ? hipY + 34 : hipY;
  out.push(poly([[CX - tw * 0.8, hipY], [CX + tw * 0.8, hipY], [CX + tw, shY], [CX - tw, shY]], C.clothes, { rim: C.folds }));
  if (T.body === 'trench') out.push(poly([[CX - tw * 0.9, hipY], [CX + tw * 0.9, hipY], [CX + tw * 1.1, coatBottom], [CX - tw * 1.1, coatBottom]], C.clothes, { rim: C.folds }));
  if (T.body === 'uniform') out.push(poly([[CX - tw * 0.35, shY + 2], [CX + tw * 0.35, shY + 2], [CX + tw * 0.35, hipY - 2], [CX - tw * 0.35, hipY - 2]], GR, { rim: GH }));
  if (T.body === 'suit' || T.body === 'pinstripe') out.push(poly([[CX - 1.5, shY], [CX + 1.5, shY], [CX + 1.5, hipY - 14], [CX - 1.5, hipY - 14]], T.body === 'suit' ? GR : C.darkGreen));
  if (T.body === 'trench') out.push(poly([[CX - tw * 0.6, shY], [CX + tw * 0.6, shY], [CX, shY + 20]], GR, { rim: GH }), cap(CX - tw * 0.8, shY - 2, CX + tw * 0.8, shY - 2, 3.6, GR));
  if (T.body === 'vest') out.push(poly([[CX - tw * 0.3, shY + 4], [CX + tw * 0.3, shY + 4], [CX + tw * 0.25, hipY - 6], [CX - tw * 0.25, hipY - 6]], C.carapace, { rim: C.shade }), poly([[CX - 3, shY + 2], [CX + 3, shY + 2], [CX + 2, hipY - 14], [CX - 2, hipY - 14]], GR, { rim: GH }));
  const armL = [CX - tw - 3, shY + 8], armR = [CX + tw + 3, shY + 8];
  const handL = [armL[0] - 1, shY + 8 + T.UA + T.FA * 0.6], handR = [armR[0] + 1, shY + 8 + T.UA + T.FA * 0.6];
  const sleeve = T.sleeve;
  out.push(cap(...armL, ...handL, T.armR, sleeve, { rim: C.shade }), ell(handL[0], handL[1], T.fist, T.fist, C.carapace, { rim: C.shade }));
  out.push(cap(...armR, ...handR, T.armR, sleeve, { rim: C.shade }), ell(handR[0], handR[1], T.fist, T.fist, C.carapace, { rim: C.shade }));
  out.push(ell(CX, shY - T.headR * 0.9, T.headR * 0.9, T.headR, C.carapace, { rim: C.shade }));
  const hy = shY - T.headR * 0.9;
  if (view === 'down') {
    out.push(ell(CX - T.headR * 0.42, hy - T.headR * 0.05, 1.6, 1.5, C.eyes), ell(CX + T.headR * 0.42, hy - T.headR * 0.05, 1.6, 1.5, C.eyes));
  }
  if (type === 'derseGuard') out.push(...hatShapes('helmet', CX, hy, T.headR));
  else if (T.hat) out.push(...hatShapes(T.hat, CX, hy, T.headR));
  if (T.sling) out.push(cap(CX - 6, shY + 8, CX + 4, hipY + 14, 2.2, SH, { rim: '#4a4a4a' }));
  if (P.front) out.push(...placeProp(P.front, handR, 90).shapes);
  return out;
}

// ---------- pose composition ----------
// The pose for an enemy: its idle, overridden by the frame's keys.
function poseFor(type, over = {}) {
  const base = IDLE[type];
  return { ...base, back: base.back, ...over };
}

function fxShapes(fx, P, H, tip) {
  const out = [];
  if (fx === 'arc') { // motion arc behind the weapon
    for (let i = 0; i < 3; i++) {
      const a = P.wa - 26 - 12 * i, d = screenDir(a);
      out.push(cap(H[0] + d[0] * (38 + 8 * i), H[1] + d[1] * (38 + 8 * i), H[0] + d[0] * (74 - 6 * i), H[1] + d[1] * (74 - 6 * i), 1.3, C.white));
    }
  } else if (fx === 'line') { // stabbing lines behind the blade
    for (let i = 0; i < 3; i++) out.push(cap(tip[0] - 10 - 14 * i, tip[1] - 3 + 3 * i, tip[0] - 36 - 14 * i, tip[1] - 3 + 3 * i, 1.2, C.white));
  } else if (fx === 'flash') {
    out.push(star(tip[0] + 2, tip[1], 9, 4, 8, C.white));
  } else if (fx === 'burst') {
    [-5, 0, 5].forEach(dy => out.push(star(tip[0] + 2, tip[1] + dy, 7, 3, 8, C.white)));
  } else if (fx === 'sparkle') {
    for (let i = 0; i < 6; i++) { const d = screenDir(i * 60); out.push(cap(H[0] + d[0] * 24, H[1] + d[1] * 24, H[0] + d[0] * 34, H[1] + d[1] * 34, 1.4, C.white)); }
  }
  return out;
}
function star(cx, cy, r1, r2, n, col) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = (Math.PI * i) / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return poly(pts, col);
}

// A battle frame for an enemy: a pose and its effects, facing left (the mirror of the facing-right rig).
function battleFigure(type, P, fx) {
  const fig = sideFigure(type, P);
  const shapes = [...fig.shapes, ...fxShapes(fx, P, fig.H, fig.tip)];
  return shapes;
}

// Idle: the resting pose with the held weapon.
export function idleShapes(type) { return battleFigure(type, poseFor(type), null); }

// Attack frames for one item: { frames: [{ shapes, ms }], strike }.
export function attackFrames(type, itemId) {
  const arch = ENEMY_ITEM_ANIMS[itemId];
  if (!arch) throw new Error(`no animation archetype for ${itemId}`);
  const vis = ITEM_VIS[itemId] || { prop: itemId };
  const A = ARCH[arch];
  const idle = IDLE[type];
  const frames = A.frames.map((f, i) => {
    let src = f;
    if (arch === 'raise') src = i < 2 ? A.frames[i] : HOLD[vis.hold || 'front'][i - 2];
    const over = { ...src, front: vis.prop, back: vis.noBack ? null : (idle.back || null), backWa: idle.backWa };
    if (vis.dual) Object.assign(over, { back: vis.prop, backWa: src.wa + 6 });
    if (vis.dance && arch === 'raise') over.lean = i === 2 ? 12 : i === 3 ? -8 : 0;
    const fx = over.fx || null;
    delete over.fx;
    return { shapes: battleFigure(type, poseFor(type, over), fx), ms: A.ms[i] };
  });
  return { frames, strike: A.strike };
}

// Map frames: 'down' and 'up' are front and back views; 'left' is the side view mirrored for 'right'.
export function mapShapes(type, dir, frame) {
  const T = TYPES[type];
  const step = frame % 2 ? 1 : -1;
  if (dir === 'down' || dir === 'up') {
    const fig = frontFigure(type, { front: IDLE[type].front, step }, dir);
    return fig;
  }
  const P = poseFor(type, { stride: step * 8, fU: IDLE[type].fU + step * 12, bU: IDLE[type].bU - step * 12, bL: IDLE[type].bL, front: IDLE[type].front, lean: T.lean || 0 });
  return sideFigure(type, P).shapes;
}

// Map view: the 60x87 map canvas, the battle figure scaled to fit (battle ground at canvas y 84).
const MAP_VIEW = { s: 0.42, ox: 30 - CX * 0.42, oy: 84 - GY * 0.42 };
const BATTLE_VIEW = { s: 1, ox: 0, oy: 0 };

// ---------- encoding (headless Chrome canvas -> PNG) ----------
async function encodeAll(page, jobs) {
  const out = [];
  for (let i = 0; i < jobs.length; i += 24) {
    const batch = jobs.slice(i, i + 24).map(j => ({ w: j.w, h: j.h, b64: Buffer.from(j.data).toString('base64') }));
    const urls = await page.evaluate(async (items) => {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      const res = [];
      for (const it of items) {
        c.width = it.w; c.height = it.h;
        const bin = atob(it.b64), arr = new Uint8ClampedArray(it.w * it.h * 4);
        for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
        x.putImageData(new ImageData(arr, it.w, it.h), 0, 0);
        res.push(c.toDataURL('image/png').split(',')[1]);
      }
      return res;
    }, batch);
    urls.forEach((u, k) => { out.push(Buffer.from(u, 'base64')); });
  }
  return out;
}

function writeFile(p, buf) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); }

function parseArgs(argv) { return { battle: !argv.includes('--no-battle'), map: !argv.includes('--no-map'), anim: !argv.includes('--no-anim'), preview: !argv.includes('--no-preview') }; }

export async function main(argv = process.argv.slice(2)) {
  const opt = parseArgs(argv);
  const browser = await launch(process.env.CHROME_PATH, false);
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  const written = [];
  const manifest = {};

  // Battle idle and attack frames: 192x210, mirrored to face left.
  const battleJobs = [];
  for (const id of ENEMY_IDS) {
    const T = TYPES[id];
    if (opt.battle) {
      const idle = rasterize(idleShapes(id), 192, 210, BATTLE_VIEW);
      battleJobs.push({ path: path.join(BATTLE_DIR, `${IDLE_FILE[id] || id}_idle_0.png`), w: 192, h: 210, data: mirrorX(idle, 192, 210) });
    }
  }
  if (opt.anim) {
    for (const id of ENEMY_IDS) {
      const keys = Object.keys(ENEMY_ITEM_ANIMS).filter(k => ITEMS_OF[id]?.includes(k));
      for (const key of keys) {
        const { frames, strike } = attackFrames(id, key);
        const entry = { frames: frames.length, ms: frames.map(f => f.ms), strike };
        (manifest[id] ||= {})[key] = entry;
        frames.forEach((f, n) => battleJobs.push({ path: path.join(ANIM_DIR, id, `${key}_${n}.png`), w: 192, h: 210, data: mirrorX(rasterize(f.shapes, 192, 210, BATTLE_VIEW), 192, 210) }));
      }
    }
  }
  if (opt.battle || opt.anim) {
    const bytes = await encodeAll(page, battleJobs);
    battleJobs.forEach((j, i) => { writeFile(j.path, bytes[i]); written.push(j.path); });
  }
  if (opt.anim) {
    const mpath = path.join(ANIM_DIR, 'manifest.json');
    const prev = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : {};
    const merged = { ...prev };
    for (const id of Object.keys(manifest)) merged[id] = { ...(prev[id] || {}), ...manifest[id] };
    writeFile(mpath, Buffer.from(JSON.stringify(merged, null, 2) + '\n'));
    written.push(mpath);
  }

  if (opt.map) {
    const mapJobs = [];
    for (const id of ENEMY_IDS) {
      for (const dir of ['down', 'up', 'left', 'right']) {
        for (let f = 0; f < 2; f++) {
          const shapes = mapShapes(id, dir, f);
          let buf = rasterize(shapes, 60, 87, MAP_VIEW);
          if (dir === 'left') buf = mirrorX(buf, 60, 87); // the rig faces right; 'left' is its mirror
          mapJobs.push({ path: path.join(MAP_DIR, id, `${id}_${dir}_${f}.png`), w: 60, h: 87, data: buf });
        }
      }
    }
    const bytes = await encodeAll(page, mapJobs);
    mapJobs.forEach((j, i) => { writeFile(j.path, bytes[i]); written.push(j.path); });
  }

  if (opt.preview) {
    await writePreview(browser, page);
  }
  await browser.close();
  return written;
}

// ---------- preview contact sheet (tools/character-art/enemies-preview.png) ----------
async function writePreview(browser, page) {
  // Battle idles and a row of attack frames for one item per enemy, and the map sprites, drawn on a dark grey background.
  const cells = [];
  let x = 10, y = 10;
  const rowH = 216;
  for (const id of ENEMY_IDS) {
    const idle = rasterize(idleShapes(id), 192, 210, BATTLE_VIEW);
    cells.push({ x, y, w: 192, h: 210, data: mirrorX(idle, 192, 210), scale: 1 });
    x += 200;
  }
  x = 10; y += rowH;
  for (const id of ENEMY_IDS) {
    const item = Object.keys(ENEMY_ITEM_ANIMS).find(k => ITEMS_OF[id]?.includes(k));
    const { frames } = attackFrames(id, item);
    frames.forEach((f, i) => cells.push({ x: x + i * 200, y, w: 192, h: 210, data: mirrorX(rasterize(f.shapes, 192, 210, BATTLE_VIEW), 192, 210), scale: 1 }));
    y += rowH; x = 10; if (y > 1200) break;
  }
  // map row: four directions, frame 0
  let mx = 10;
  for (const id of ENEMY_IDS) {
    let my = y + 10;
    for (const dir of ['down', 'up', 'left', 'right']) {
      let buf = rasterize(mapShapes(id, dir, 0), 60, 87, MAP_VIEW);
      if (dir === 'left') buf = mirrorX(buf, 60, 87);
      cells.push({ x: mx + ['down', 'up', 'left', 'right'].indexOf(dir) * 70, y: my, w: 60, h: 87, data: buf, scale: 1 });
    }
    mx += 260;
  }
  const W = 1840, H = y + 120;
  const out = await page.evaluate(async ({ W, H, cells }) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#3d3d3d'; ctx.fillRect(0, 0, W, H);
    for (const cell of cells) {
      const bin = atob(cell.b64), arr = new Uint8ClampedArray(cell.w * cell.h * 4);
      for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      const t = document.createElement('canvas'); t.width = cell.w; t.height = cell.h;
      t.getContext('2d').putImageData(new ImageData(arr, cell.w, cell.h), 0, 0);
      ctx.drawImage(t, cell.x, cell.y);
    }
    return c.toDataURL('image/png').split(',')[1];
  }, { W, H, cells: cells.map(c => ({ ...c, b64: Buffer.from(c.data).toString('base64') })) });
  const outPath = path.join(HERE, 'enemies-preview.png');
  writeFile(outPath, Buffer.from(out, 'base64'));
  return outPath;
}

// The item ids of each enemy (the battle item lists), read at run time from the game's data modules.
const ITEMS_OF = {};
async function loadItemLists() {
  const boss = await import(path.join(GAME, 'battle/battleBossData.js'));
  const enemy = await import(path.join(GAME, 'battle/battleEnemyItems.js'));
  for (const [id, items] of Object.entries(enemy.ENEMY_ITEMS)) ITEMS_OF[id === 'derseArchagent' ? 'derseArchagent' : id] = items.map(i => i.id);
  for (const [id, items] of Object.entries(boss.BOSS_ITEMS)) ITEMS_OF[id] = items.map(i => i.id);
}
await loadItemLists();

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  main().then(files => { console.log(`wrote ${files.length} files`); }).catch(e => { console.error(e); process.exit(1); });
}
