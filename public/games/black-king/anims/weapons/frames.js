// frames.js: builds weapon attack clips from weapon-head paths. The head (or whip handle) is placed in space and
// the hands follow along the weapon's axis; torso yaw and lean carry the swing. Pure, no three import.
import { READY, over, key, clip } from '../author.js';

// W: { two: true when both hands hold the weapon, rR: butt-to-head distance for the right hand,
//      rL: head-to-left-hand distance, one-handed weapons use hL for the left hand }
// A frame: [H, n, o]. H is the head point, n the weapon direction (butt to head), o the body options:
//   yaw, lean (degrees, turn left and bend forward), hipY, hipX, feet: { 'foot.L': [...], 'foot.R': [...] }, hL
export function frame(W, H, n, o = {}) {
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  const d = [n[0] / l, n[1] / l, n[2] / l];
  const yaw = o.yaw || 0, lean = o.lean || 0, roll = o.roll || 0;
  const spec = {
    hips: [o.hipX || 0, o.hipY === undefined ? 0.9 : o.hipY, 0],
    torso: {
      hips: [lean * 0.25, yaw * 0.35, 0],
      spine: [lean * 0.6 + 6, yaw * 0.6, roll * 0.5],
      chest: [lean + 10, yaw, roll],
      neck: [-lean * 0.2 - 4, -yaw * 0.25, 0],
      head: [-6, -yaw * 0.2, 0],
    },
    dirs: { 'hand.R': [d[0], d[1], d[2]] },
  };
  if (W.two) {
    // Both hands sit on the haft but spread to grip width, so the arms do not cross the chest.
    const GRIP = 0.14;
    spec.hands = {
      'hand.R': [H[0] - d[0] * W.rR - GRIP, H[1] - d[1] * W.rR, H[2] - d[2] * W.rR],
      'hand.L': [H[0] - d[0] * W.rL + GRIP, H[1] - d[1] * W.rL, H[2] - d[2] * W.rL],
    };
    spec.dirs['hand.L'] = [d[0], d[1], d[2]];
  } else {
    spec.hands = { 'hand.R': H.slice(), 'hand.L': o.hL || [0.22, 1.16, 0.46] };
  }
  if (o.feet) spec.feet = o.feet;
  return spec;
}

// Clip from four frames: wind-up (0.18), arc start (0.35), arc end (0.5), settle (0.74). Ready at 0 and 1.
// Phase remapping in the animator puts startup on 0..0.35, the contact window on 0.35..0.5, recovery on 0.5..1.
export function attack(W, f) {
  const w = frame(W, ...f.w), c = frame(W, ...f.c), h = frame(W, ...f.h), s = frame(W, ...(f.s || f.h));
  return clip(1, [
    key(0, READY, 'out'),
    key(0.18, w, 'inOut'),
    key(0.35, c, 'in'),
    key(0.5, h, 'out'),
    key(0.74, s, 'inOut'),
    key(1, READY, 'inOut'),
  ]);
}

// Mirror a frame list left to right. Head x flips, the direction flips, yaw and lean signs flip too.
export function mirrorFrame(f) {
  const m = (v) => [-v[0], v[1], v[2]];
  const o = { ...f[2] };
  if (o.yaw !== undefined) o.yaw = -o.yaw;
  if (o.roll !== undefined) o.roll = -o.roll;
  if (o.hipX !== undefined) o.hipX = -o.hipX;
  if (o.hL) o.hL = m(o.hL);
  if (o.feet) o.feet = Object.fromEntries(Object.entries(o.feet).map(([k, v]) => [k.endsWith('.L') ? k.slice(0, -2) + '.R' : k.slice(0, -2) + '.L', m(v)]));
  return [m(f[0]), m(f[1]), o];
}

export const mirrorAttack = (f) => ({ w: mirrorFrame(f.w), c: mirrorFrame(f.c), h: mirrorFrame(f.h), s: f.s ? mirrorFrame(f.s) : undefined });

export { over };

// Clip from timed steps: steps = [[t, [H, n, o] or a pose spec, ease?], ...], first t must be 0, last t 1.
export function sequence(W, steps, duration, loop = false) {
  return clip(duration, steps.map(([t, f, ease]) => key(t, Array.isArray(f) ? frame(W, ...f) : f, ease || 'inOut')), loop);
}

// Head positions around a circle of radius r at height y: a horizontal spin. Angles in degrees.
export function spinFrame(r, y, deg, o = {}) {
  const a = (deg * Math.PI) / 180;
  return [[r * Math.sin(a), y, r * Math.cos(a)], [Math.sin(a), 0.1, Math.cos(a)], { yaw: deg * 0.5, ...o }];
}
