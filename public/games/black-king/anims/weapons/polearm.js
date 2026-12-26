// polearm.js: the 13 polearm attack clips, named by the `clip` field in data/weapons/polearm.js. Two-handed.
// Frames are the grip midpoint G and the shaft direction d (butt to head). pf() puts the head 0.95 m along d,
// so the hands sit 0.35 m either side of G. The 360 sweeps are rings: the shaft turns around the grip.
import { READY } from '../author.js';
import { attack, mirrorAttack, sequence } from './frames.js';

const W = { two: true, rR: 1.3, rL: 0.6 };
const LUNGE = { 'foot.R': [-0.12, 0.07, 0.5], 'foot.L': [0.12, 0.07, -0.05] };
const unit = (d) => { const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };

// A frame from the grip midpoint and the shaft direction.
export function pf(G, d, o = {}) {
  const n = unit(d);
  return [[G[0] + 0.95 * n[0], G[1] + 0.95 * n[1], G[2] + 0.95 * n[2]], n, o];
}

// The shaft turns flat around the grip. Angle in degrees: 0 forward, 90 to her left, -90 to her right.
export function ring(a, G, o = {}) {
  const r = (a * Math.PI) / 180;
  return pf(G, [Math.sin(r), 0.02, Math.cos(r)], { yaw: a * 0.15, ...o });
}

const L1 = { w: pf([-0.3, 1.35, 0.1], [-0.45, 0.25, -0.86], { yaw: -24, lean: 2 }),
  c: pf([0, 1.3, 0.7], [0.1, 0.05, 1], { yaw: -4, lean: 8 }),
  h: pf([0.4, 1.2, 0.6], [0.75, -0.1, 0.65], { yaw: 24, lean: 12 }) };
const L3G = [0, 1.3, 0.2];
const L3 = sequence(W, [
  [0, READY],
  [0.18, ring(-150, L3G, { lean: 2 })],
  [0.35, ring(-90, L3G, { lean: 4 }), 'linear'],
  [0.425, ring(0, L3G, { lean: 6 }), 'linear'],
  [0.5, ring(270, L3G, { lean: 4 }), 'linear'],
  [0.62, ring(450, L3G, { lean: 2 })],
  [0.74, ring(540, L3G, { lean: 0 })],
  [1, READY]], 1);
const L4 = { w: pf([0.2, 1.8, -0.2], [0.05, 0.6, -0.8], { yaw: -6, lean: -10 }),
  c: pf([0, 1.4, 0.7], [0, -0.3, 0.95], { yaw: 0, lean: 26, hipY: 0.8, feet: LUNGE }),
  h: pf([0, 1.2, 1.0], [0, -0.2, 0.98], { yaw: 0, lean: 30, hipY: 0.8, feet: LUNGE }) };
const H1 = { w: pf([0, 1.2, 0.3], [0.05, -0.05, -1], { yaw: -8, lean: -4 }),
  c: pf([0, 1.25, 1.0], [0, 0, 1], { yaw: 0, lean: 12, hipY: 0.86, feet: LUNGE }),
  h: pf([0, 1.25, 1.1], [0, 0, 1], { yaw: 0, lean: 14, hipY: 0.84, feet: LUNGE }) };
const H2 = sequence(W, [
  [0, READY],
  [0.18, ring(-120, [0, 1.05, 0.1], { lean: 6 })],
  [0.35, ring(-90, [0, 1.05, 0.2], { lean: 10 }), 'linear'],
  [0.425, ring(0, [0, 1.05, 0.3], { lean: 14, hipY: 0.84 }), 'linear'],
  [0.5, ring(270, [0, 1.05, 0.2], { lean: 10 }), 'linear'],
  [0.62, ring(420, [0, 1.05, 0.1], { lean: 6 })],
  [0.74, ring(480, [0, 1.1, 0.0], { lean: 2 })],
  [1, READY]], 1);
const E1 = { w: pf([0.2, 0.9, 0.1], [0.5, -0.6, -0.6], { yaw: -20, lean: 6 }),
  c: pf([0, 1.2, 0.6], [-0.4, 0.6, 0.7], { yaw: -6, lean: 10 }),
  h: pf([-0.2, 1.5, 0.5], [-0.5, 0.5, 0.7], { yaw: -20, lean: 14 }) };
const E2 = sequence(W, [
  [0, READY],
  [0.18, ring(-60, [0, 0.8, 0.1], { lean: 10, hipY: 0.8 })],
  [0.35, ring(-90, [0, 0.75, 0.2], { lean: 12, hipY: 0.74 }), 'linear'],
  [0.425, ring(0, [0, 0.75, 0.3], { lean: 14, hipY: 0.74 }), 'linear'],
  [0.5, ring(270, [0, 0.75, 0.2], { lean: 12, hipY: 0.74 }), 'linear'],
  [0.62, ring(400, [0, 0.8, 0.1], { lean: 6, hipY: 0.8 })],
  [0.74, ring(460, [0, 1.0, 0.0], { lean: 2 })],
  [1, READY]], 1);
const LA = { w: pf([0.3, 0.9, 0.3], [0.2, -0.5, -0.85], { yaw: 10, lean: -4, hipY: 0.8 }),
  c: pf([0, 1.0, 0.5], [0, 0.3, 0.95], { yaw: 4 }),
  h: pf([0, 1.3, 0.1], [0, 0.95, 0.3], { yaw: -6, lean: -14, hipY: 0.9 }) };
const A1 = { w: pf([-0.2, 1.2, 0.0], [-0.2, 0.2, -0.95], { yaw: -14, lean: -4 }),
  c: pf([0, 1.2, 0.5], [0.1, 0, 1], { yaw: 4, lean: 8 }),
  h: pf([0.2, 1.2, 0.9], [0.3, -0.1, 0.95], { yaw: 14, lean: 14 }) };
const AS = { w: pf([0, 2.0, 0.0], [0, 0.7, -0.7], { yaw: 0, lean: -8 }),
  c: pf([0, 1.8, 0.4], [0, -0.8, 0.6], { yaw: 0, lean: 16 }),
  h: pf([0, 0.8, 0.5], [0, -0.97, 0.2], { yaw: 0, lean: 30, hipY: 0.9 }) };
const SW = { w: pf([0.4, 1.1, 0.2], [0.6, 0.2, -0.8], { yaw: 16 }),
  c: pf([0.1, 1.2, 0.6], [-0.3, 0.1, 0.95], { yaw: 6 }),
  h: pf([-0.4, 1.2, 0.6], [-0.7, 0.1, 0.7], { yaw: -18, lean: 6 }) };

const spec = { polearm_L1: L1, polearm_L2: mirrorAttack(L1), polearm_H1: H1, polearm_E1: E1, polearm_LA: LA,
  polearm_L4: L4, polearm_A1: A1, polearm_A2: mirrorAttack(A1), polearm_AS: AS, polearm_SW: SW };

export const POLEARM_CLIPS = {
  ...Object.fromEntries(Object.entries(spec).map(([k, f]) => [k, attack(W, f)])),
  polearm_L3: L3,
  polearm_H2: H2,
  polearm_E2: E2,
};
