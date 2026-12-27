// foesBody.js: how the enemies stand, move, get hit, fall and die, made with choreo.js. The attacks are in foes.js.
// A state with several clips in data/enemyLook.js picks one each time, so a crowd never does the same thing at once.
import { choreo, gait } from './choreo.js';
import { PAWN, SHIELD, ROOK, BISHOP, loop, sway } from './foes.js';
const act = (kit, dur, keys, o = {}) => choreo(kit, dur, keys, { samples: 44, ...o });
const FEET_UP = [[0.2, 0.06, 0.02], [-0.2, 0.06, 0.04]];   // the feet of a body that lies down, in its own frame

// ---------- pawn: standing ----------
// On its toes like a nervous fencer: the weight goes from foot to foot and the point keeps moving.
const idle = loop(PAWN, 1.9, [
  [0.14, { hy: 0.81, we: 66 }], [0.28, { hx: 0.05, hy: 0.87, side: 4, headYaw: -10, wz: 36, we: 52, feet: [[0.17, 0.07, 0.17], [-0.16, 0.12, -0.15]] }], [0.4, { hy: 0.81, feet: [[0.17, 0.07, 0.17], [-0.2, 0.07, -0.2]] }],
  [0.62, { hx: -0.05, hy: 0.87, side: -4, headYaw: 12, wz: 14, we: 64, az2: 58, feet: [[0.14, 0.12, 0.2], [-0.2, 0.07, -0.2]] }], [0.78, { hy: 0.81, el2: -34, feet: [[0.15, 0.07, 0.17], [-0.17, 0.07, -0.17]] }]]);
// Cocky: the sword on the shoulder, bouncing, with a look round at the others.
const idle2 = loop(PAWN, 2.3, [
  [0.12, { we: 122, hy: 0.88 }], [0.2, { we: 108, hy: 0.85 }], [0.3, { we: 124 }], [0.4, { we: 112, headYaw: 40, side: 6, hx: 0.05 }], [0.6, { headYaw: 34, hy: 0.88 }], [0.76, { headYaw: -8, side: -4, hx: -0.03, hy: 0.84 }]],
{ ...PAWN.guard, az: -56, el: -6, ext: 0.3, wz: -10, we: 112, az2: 64, el2: -58, ext2: 0.3, lean: 0, hy: 0.87, feet: 'square', headYaw: 0, side: 0, hx: 0 });
// Out of breath, hands on knees, looking up to see whether she is still there.
const pant = loop(PAWN, 1.1, [[0.3, { hy: 0.79, lean: 40, head: -34 }], [0.6, { hy: 0.72, lean: 50, head: -26, headYaw: 14 }]],
  { ...PAWN.guard, az: -24, el: -74, ext: 0.42, wz: 0, we: 30, az2: 24, el2: -74, ext2: 0.44, yaw: 0, lean: 48, head: -30, hy: 0.74, feet: 'square', headYaw: 0 });
const rally = act(PAWN, 0.7, [[0.18, { hy: 0.7, lean: 24, az: -30, el: -40, we: 10 }], [0.42, { az: -14, el: 84, ext: 0.56, wz: 0, we: 6, az2: 70, el2: 30, ext2: 0.5, lean: -20, head: -26, hy: 0.94, feet: 'wide' }], [0.56, { el: 74 }], [0.68, { el: 86 }], [0.84, { lean: -10 }]]);

// ---------- pawn: hit ----------
// 1 the head snaps back, 2 folded over a blow to the stomach, 3 spun half round. The blow is over in the first tenth.
const hit = (keys) => act(PAWN, 0.42, keys);
const flinch1 = hit([[0.14, { lean: -30, head: -40, hz: -0.14, hy: 0.84, az: -84, el: 20, wz: -20, az2: 84, el2: 24, ext2: 0.5, yaw: 0, feet: [[0.18, 0.2, 0.3], [-0.2, 0.07, -0.34]] }], [0.4, { lean: -20, head: -16, feet: 'lungeL' }], [0.7, { lean: 12, head: 8 }]]);
const flinch2 = hit([[0.14, { lean: 58, head: 24, hz: -0.26, hy: 0.7, az: -40, el: -40, we: 0, az2: 4, el2: -56, ext2: 0.22, feet: [[0.2, 0.07, 0.36], [-0.2, 0.07, -0.1]] }], [0.44, { lean: 46, head: -10, hy: 0.72 }], [0.74, { lean: 22 }]]);
const flinch3 = hit([[0.14, { yaw: 60, side: -26, lean: 10, headYaw: 50, limp: -24, hx: 0.12, az: 60, el: 10, we: 20, az2: 120, el2: -10, feet: 'crossL' }], [0.42, { yaw: 50, side: -16, headYaw: 20 }], [0.72, { yaw: 4, side: 2, feet: 'ready' }]]);
// In the air: a backward tumble, and a flat spin. They go round for as long as the fall lasts.
const AIR = { ...PAWN.guard, az: -80, el: 30, ext: 0.52, wz: 0, we: 20, az2: 80, el2: 40, ext2: 0.52, yaw: 0, lean: -16, head: -20, hy: 0.86, feet: 'split', flip: 0, turn: 0 };
const tumble = loop(PAWN, 0.72, [[0.25, { az: -60, el: 60, feet: 'tuck', lean: 14, flip: -100 }], [0.5, { az2: 50, el2: -10, feet: [[0.12, 0.55, -0.45], [-0.12, 0.55, 0.5]], flip: -190 }], [0.75, { feet: 'hang', el2: 60, flip: -280 }]], AIR, { end: { flip: -360 }, free: true });
const flat = { ...AIR, flip: -84, lean: 8, head: 20, el: 10, el2: 10 };
const flatSpin = loop(PAWN, 0.8, [[0.25, { el: 40, el2: -20, feet: 'hang', turn: 90 }], [0.5, { el: -10, el2: 40, feet: 'split', turn: 180 }], [0.75, { el: 30, feet: 'tuck', turn: 270 }]], flat, { end: { turn: 360 }, free: true });
// Lands on its back, bounces, and comes up out of a backward roll.
const getUp = act(PAWN, 0.8, [[0.1, { py: -0.74, flip: -92, az: -96, az2: 96 }], [0.2, { py: -0.52, flip: -84, lean: 10 }], [0.3, { py: -0.72, flip: -90, lean: 0 }], [0.4, { py: -0.7, flip: -96, feet: FEET_UP }],
  [0.52, { py: -0.3, flip: -180, feet: 'ball', lean: 50, head: 30, az: -40, el: -30, az2: 40, el2: -30 }], [0.66, { py: -0.16, flip: -300, feet: 'ball' }], [0.78, { py: 0, flip: -360, hy: 0.56, lean: 40, head: 0, feet: 'wide' }], [0.9, { hy: 0.72, lean: 16 }]],
{ from: { ...AIR, flip: -80, py: -0.6, feet: FEET_UP }, end: { flip: -360, py: 0 }, free: true });
// Nearly done for. 1 stands only because it has not noticed. 2 is down on one knee and cannot get up.
const broken1 = loop(PAWN, 1.7, [
  [0.2, { hx: 0.09, side: 12, hy: 0.76, head: 34, limp: 16 }], [0.34, { hx: 0.12, hy: 0.68, side: 16, lean: 36 }], [0.46, { hy: 0.79, side: 4, lean: 18, head: 0, limp: 0, headYaw: 10 }],
  [0.7, { hx: -0.09, side: -13, hy: 0.75, head: 36, headYaw: -12, limp: -18, lean: 32 }], [0.84, { hy: 0.7, side: -8 }]],
{ ...PAWN.guard, az: -58, el: -62, ext: 0.5, wz: 0, we: -6, az2: 20, el2: -46, ext2: 0.24, yaw: 0, lean: 26, head: 24, headYaw: 0, side: 0, hx: 0, limp: 0, hy: 0.77, feet: [[0.2, 0.07, 0.1], [-0.2, 0.07, -0.1]] });
const broken2 = loop(PAWN, 1.8, [[0.26, { hy: 0.53, lean: 16, head: -10, side: 4 }], [0.44, { hy: 0.47, lean: 34, head: 20 }], [0.56, { hy: 0.55, lean: 20, head: -6, side: -4 }], [0.8, { hy: 0.46, lean: 40, head: 34, side: 3 }]],
  { ...PAWN.guard, az: -20, el: -20, ext: 0.44, wz: 0, we: -56, az2: 16, el2: -40, ext2: 0.24, yaw: 0, lean: 32, head: 24, side: 0, hy: 0.49, feet: 'kneelR' });

// ---------- pawn: dying ----------
const BACK = { flip: -88, py: -0.74, pz: -0.3, hy: 0.9, lean: 0, head: 0, side: 0, yaw: 0, feet: FEET_UP, az: -80, el: 10, ext: 0.52, wz: 0, we: 0, az2: 84, el2: -10, ext2: 0.5 };
// 1 straight over backward, legs in the air.
const death1 = act(PAWN, 1.15, [[0.08, { lean: -30, head: -36, az: -90, el: 40, wz: 0, we: 30, az2: 90, el2: 50, ext2: 0.52, feet: [[0.2, 0.3, 0.3], [-0.2, 0.07, -0.2]], flip: 0, py: 0, pz: 0 }], [0.34, { flip: -70, py: -0.4, pz: -0.36, feet: [[0.2, 0.4, 0.5], [-0.2, 0.3, 0.4]] }],
  [0.44, { ...BACK, feet: [[0.2, 0.3, 0.5], [-0.2, 0.2, 0.4]] }], [0.54, { flip: -80, py: -0.58, head: 24 }], [0.66, BACK], [0.72, { py: -0.7 }], [0.78, { py: -0.74 }]], { end: BACK, free: true });
// 2 spun right round by the blow, then flat on its face.
const FACE = { flip: 88, py: -0.76, pz: 0.3, turn: 360, hy: 0.9, lean: 0, head: -10, side: 0, yaw: 0, feet: [[0.12, 0.06, 0.02], [-0.14, 0.06, 0.04]], az: -84, el: 30, ext: 0.5, wz: 0, we: 0, az2: 60, el2: 50, ext2: 0.5 };
const death2 = act(PAWN, 1.2, [[0.08, { yaw: 50, side: -20, headYaw: 40, turn: 30, az: -100, el: 10, we: 10, az2: 90, el2: 10, ext2: 0.52 }], [0.24, { turn: 190, hy: 0.86, feet: 'crossL', yaw: 20, side: 10 }], [0.42, { turn: 350, hy: 0.74, feet: 'crossR', yaw: 0, side: -8, headYaw: 0, lean: 20, flip: 0, py: 0, pz: 0 }],
  [0.62, FACE], [0.7, { py: -0.66 }], [0.78, { py: -0.76 }]], { end: FACE, free: true });
// 3 down on its knees, one look up at her, and over sideways.
const SIDE = { roll: 86, py: -0.68, px: -0.3, hy: 0.8, lean: 16, head: 10, side: 0, yaw: 0, feet: [[0.1, 0.34, -0.3], [-0.12, 0.2, -0.36]], az: -20, el: -30, ext: 0.46, wz: 0, we: 0, az2: 30, el2: -30, ext2: 0.46 };
const death3 = act(PAWN, 1.45, [[0.08, { lean: 40, head: 20, az2: 6, el2: -50, ext2: 0.24, hy: 0.74 }], [0.24, { hy: 0.47, lean: 10, head: 10, az: -50, el: -60, we: -10, feet: [[0.14, 0.1, -0.36], [-0.14, 0.1, -0.4]] }], [0.36, { head: -34, lean: -4 }], [0.48, { head: -36, lean: -4, roll: 0, py: 0, px: 0, az2: 40, el2: -60, ext2: 0.46 }],
  [0.68, SIDE], [0.75, { py: -0.62 }], [0.82, { py: -0.68 }]], { end: SIDE, free: true });

// ---------- pawn: fear ----------
const scared = act(PAWN, 0.45, [[0.12, { hy: 0.7, lean: 20 }], [0.36, { hy: 1.06, lean: -24, head: -30, az: -80, el: 66, ext: 0.52, wz: 0, we: 20, az2: 80, el2: 66, ext2: 0.52, yaw: 0, feet: [[0.34, 0.36, 0.1], [-0.34, 0.36, 0.1]] }], [0.64, { hy: 0.62, lean: -14, feet: 'wide', az: -40, el: 30, az2: 40, el2: 30 }], [0.86, { hy: 0.7, lean: -10 }]]);
const FLEE = { gait: gait({ stride: 0.42, duty: 0.36, kick: 0.5, knee: 0.42, width: 0.12 }), speed: 5.6 };
const flee1 = loop(PAWN, 0.4, sway(12, 0.84, 0.035).map(([t, f]) => [t, t === 0.25 ? { ...f, az: -40, el: 88, az2: 70, el2: 40 } : t === 0.75 ? { ...f, az: -80, el: 40, az2: 30, el2: 88 } : f]),
  { ...PAWN.guard, az: -60, el: 66, ext: 0.54, wz: 0, we: 30, az2: 60, el2: 66, ext2: 0.52, yaw: -12, hy: 0.84, lean: 14, head: -16 }, FLEE);
const flee2 = loop(PAWN, 0.42, sway(10, 0.8, 0.03).map(([t, f]) => [t, t === 0.5 ? { ...f, az2: 120, el2: -30 } : f]),
  { ...PAWN.guard, az: -110, el: -30, ext: 0.5, wz: -30, we: 0, az2: 20, el2: -10, ext2: 0.42, yaw: -40, headYaw: -70, hy: 0.8, lean: 34, head: -10 }, FLEE);

// ---------- shield pawn ----------
const G = SHIELD.guard;
const shieldIdle = loop(SHIELD, 2.2, [[0.16, { hy: 0.74, el2: 8 }], [0.3, { hy: 0.8, headYaw: 16, side: 4 }], [0.44, { headYaw: 0, side: 0, az: -4, el: -8, ext: 0.4, wz: 20, we: 20 }], [0.5, { az: 6, ext: 0.48, wz: 10, we: 10 }], [0.55, { az: -8, ext: 0.4, we: 24 }], [0.61, { az: 6, ext: 0.48, we: 10 }], [0.72, { az: -40, el: -24, ext: 0.4, wz: 30, we: 60, hy: 0.75 }], [0.86, { hy: 0.79 }]],
  { ...G, hy: 0.77, lean: 14, headYaw: 0, side: 0 });
const shieldWalk = loop(SHIELD, 0.62, sway(-6, 0.76, 0.02).map(([t, f]) => [t, t === 0.25 ? { ...f, side: 5 } : t === 0.75 ? { ...f, side: -5 } : f]), { ...G, yaw: -12, hy: 0.76, lean: 18, side: 0, el2: 6 }, { gait: gait({ stride: 0.36, duty: 0.48, kick: 0.2, knee: 0.18, width: 0.15 }), speed: 3.6 });
// The shield is gone: thrown back, two stumbling steps, a look at the empty hand.
const shieldBreak = act(SHIELD, 1, [[0.08, { yaw: 50, lean: -34, head: -30, az2: 110, el2: 40, ext2: 0.54, az: -90, el: 30, hz: -0.2, hy: 0.86, feet: [[0.2, 0.3, 0.3], [-0.2, 0.07, -0.4]] }], [0.24, { yaw: 30, lean: -20, side: 10, hy: 0.7, feet: [[0.2, 0.07, -0.44], [-0.24, 0.07, -0.2]] }], [0.38, { yaw: 10, lean: 14, side: -8, hy: 0.76, az2: 80, el2: -30, feet: 'wide' }],
  [0.54, { az2: 14, el2: 4, ext2: 0.34, lean: 10, head: 24, headYaw: 10, side: 0, hy: 0.84, az: -60, el: -50, we: 0, feet: 'square' }], [0.74, { az2: 12, el2: 10, head: 26 }], [0.88, { head: -4, headYaw: 0, lean: 16 }]]);

// ---------- ranged pawn ----------
export const GUN = { mode: 'one', edge: 'up', lag: 0, follow: 0.4, guard: { az: -22, el: -34, ext: 0.4, wz: 26, we: 20, az2: 18, el2: -34, ext2: 0.44, yaw: -16, lean: 8, hy: 0.84, feet: 'ready' } };
const SIGHT = { az: -12, el: 6, ext: 0.46, wz: 12, we: -6, az2: 10, el2: 2, ext2: 0.54, yaw: -24, lean: 12, head: 6, limp: -10, hy: 0.76, feet: 'lungeL' };
const gunIdle = loop(GUN, 2.6, [[0.2, { headYaw: -30, hy: 0.86, side: 3 }], [0.4, { headYaw: -26, we: 28 }], [0.6, { headYaw: 30, hy: 0.82, side: -3 }], [0.8, { headYaw: 24, we: 14 }]], { ...GUN.guard, headYaw: 0, side: 0 });
const gunAim = act(GUN, 0.6, [[0.2, { el: 0, we: 30, hy: 0.88, lean: -4 }], [0.5, SIGHT], [0.62, { el: 7 }]], { end: SIGHT });
// Three shots, three kicks.
const kick = (t) => [[t + 0.05, { ext: 0.34, ext2: 0.42, el: 16, el2: 12, we: 10, lean: 0, head: -4, hz: -0.05 }], [t + 0.24, { ...SIGHT, hz: 0 }]];
const gunShoot = act(GUN, 0.75, [...kick(0), ...kick(1 / 3), ...kick(2 / 3)], { from: SIGHT, end: SIGHT });
const gunRun = loop(GUN, 0.5, sway(8, 0.82, 0.03).map(([t, f]) => [t, t === 0.5 ? { ...f, el: -14, side: -4 } : f]), { ...GUN.guard, az: -20, el: -20, ext: 0.34, wz: 60, we: 40, az2: 26, el2: -8, ext2: 0.4, yaw: -10, hy: 0.82, lean: 18, side: 4 }, { gait: gait({ stride: 0.42, duty: 0.4, kick: 0.36, knee: 0.28, width: 0.11 }), speed: 4.2 });

// ---------- rook ----------
// The club on its shoulder, breathing with the whole back. Or leaning on it, bored.
const SHOULDER = { ...ROOK.guard, az: -40, el: -6, ext: 0.32, wz: -14, we: 122, grip: 0.24, yaw: -8, lean: 8, hy: 0.9, feet: 'wide', side: 0, head: 0, headYaw: 0, hx: 0 };
const rookIdle = loop(ROOK, 2.8, [[0.2, { hy: 0.93, lean: 2, head: -8, el: 0 }], [0.45, { hy: 0.88, lean: 12, head: 6, side: 4, hx: 0.05 }], [0.62, { headYaw: 24, hy: 0.91 }], [0.82, { headYaw: -10, side: -3, hx: -0.04, hy: 0.93, lean: 4 }]], SHOULDER);
const rookIdle2 = loop(ROOK, 3, [[0.25, { hy: 0.93, head: -10, headYaw: -20 }], [0.5, { hy: 0.88, side: -5, headYaw: 18, lean: 22 }], [0.7, { headYaw: 24 }], [0.85, { hy: 0.92, head: 0, headYaw: 0 }]], { ...SHOULDER, az: 0, el: -24, ext: 0.42, wz: 0, we: -58, grip: 0.14, yaw: 0, lean: 16, head: 4, hy: 0.89, feet: 'square' });
// It rolls from side to side like a loaded cart; every step lands.
const heavy = (yaw, y0, bob, tilt) => [[0.06, { hy: y0 - bob, side: tilt * 0.6 }], [0.25, { hy: y0 + bob * 0.6, side: tilt, hx: 0.05, yaw: 0 }], [0.5, { yaw, side: 0, hx: 0, hy: y0 }], [0.56, { hy: y0 - bob, side: -tilt * 0.6 }], [0.75, { hy: y0 + bob * 0.6, side: -tilt, hx: -0.05, yaw: 0 }]];
const rookWalk = loop(ROOK, 1.05, heavy(6, 0.87, 0.04, 9), { ...SHOULDER, yaw: -14, lean: 14, hy: 0.87 }, { gait: gait({ stride: 0.36, duty: 0.6, kick: 0.14, knee: 0.16, width: 0.2 }), speed: 1.9 });
const rookRun = loop(ROOK, 0.68, heavy(16, 0.82, 0.05, 8), { ...SHOULDER, az: -70, el: -20, ext: 0.42, wz: -40, we: 30, yaw: -18, lean: 30, head: -14, hy: 0.82 }, { gait: gait({ stride: 0.46, duty: 0.4, kick: 0.36, knee: 0.34, width: 0.18 }), speed: 5.6 });
// Charge: shoulder first, the club trailing, a thing that does not turn.
const rookCharge = loop({ ...ROOK, mode: 'one' }, 0.46, heavy(38, 0.74, 0.05, 6), { ...SHOULDER, az: -130, el: -24, ext: 0.5, wz: -20, we: 10, az2: 0, el2: 0, ext2: 0.28, yaw: 26, headYaw: -20, lean: 54, head: -36, hy: 0.74 }, { gait: gait({ stride: 0.5, duty: 0.36, kick: 0.5, knee: 0.4, width: 0.18 }), speed: 9 });

// ---------- bishop ----------
// Blink: it winds itself up, spins on the spot with the staff overhead, and is gone at the end of the turn.
const blink = act(BISHOP, 0.6, [[0.26, { hy: 0.66, lean: 26, head: 20, turn: -50, az: -30, el: -20, az2: 30, el2: -30, feet: 'together' }], [0.6, { hy: 0.96, lean: -4, head: -20, turn: 200, az: -10, el: 78, ext: 0.52, wz: 0, we: 6, az2: 60, el2: 60, ext2: 0.5 }], [0.9, { turn: 660, hy: 1.12, feet: 'hang', az2: 12, el2: 84 }]], { end: { turn: 720, hy: 1.16, az: -4, el: 86, wz: 0, we: 0, az2: 8, el2: 86, ext2: 0.54, feet: 'hang', lean: -4 }, free: true });
// The blade of a body that rolls on the floor or tumbles above it may pass through the ground (tools/checkClips.mjs).
for (const c of [tumble, flatSpin, getUp, death3]) c.loose = true;

export const FOE_BODY = {
  pawn_idle: idle, pawn_idle2: idle2, pawn_regroup: pant, pawn_rally: rally, pawn_flinch: flinch1, pawn_flinch2: flinch2, pawn_flinch3: flinch3,
  pawn_launched: tumble, pawn_launched2: flatSpin, pawn_getUp: getUp, pawn_broken: broken1, pawn_broken2: broken2, pawn_death: death1, pawn_death2: death2, pawn_death3: death3,
  pawn_scaredHop: scared, pawn_flee: flee1, pawn_flee2: flee2,
  shield_block: shieldIdle, shield_walk: shieldWalk, shield_break: shieldBreak, ranged_idle: gunIdle, ranged_aim: gunAim, ranged_shoot: gunShoot, ranged_run: gunRun,
  rook_idle: rookIdle, rook_idle2: rookIdle2, rook_walk: rookWalk, rook_run: rookRun, rook_charge: rookCharge, bishop_blink: blink
};
