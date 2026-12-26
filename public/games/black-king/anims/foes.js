// foes.js: enemy clips made with choreo.js. Pawn attacks (one clip per move in data/enemyAI.js PAWN_MOVES), the shield
// pawn's bash, rook and bishop attacks, and the reactions everybody shares: enraged and dazed. Attack clips use the same
// marks as hers: t 0..0.35 wind-up, 0.35..0.5 the blow, then the recovery. Bodies are 1.7 m here and scaled by the rig.
import { choreo, gait } from './choreo.js';
export const loop = (kit, dur, keys, from, o = {}) => choreo(kit, dur, keys, { loop: true, from, ...o });

export const PAWN = { mode: 'one', len: 0.85, lag: 0.02, guard: { az: -34, el: -20, ext: 0.42, wz: 26, we: 60, az2: 44, el2: -24, ext2: 0.36, yaw: -14, lean: 7, hy: 0.85, feet: 'ready' } };
const p = (keys, o = {}) => choreo(PAWN, 1, keys, o);
const slash = p([ // over the shoulder, diagonally down
  [0.2, { az: -104, el: 46, ext: 0.46, wz: -10, we: 40, az2: 30, el2: 0, yaw: -10, lean: -8, side: -6, hy: 0.84, feet: 'crossL' }], [0.34, { az: -118, el: 54, we: 50, lean: -12 }],
  [0.49, { az: 14, el: -10, ext: 0.55, wz: 14, we: 0, az2: 90, el2: -30, lean: 24, side: 8, hy: 0.72, feet: 'lungeR' }], [0.64, { az: 64, el: -44, lean: 28 }]]);
const thrust = p([ // sword drawn back level, point on her, then everything goes into the lunge
  [0.16, { az: -120, el: 6, ext: 0.36, wz: 118, we: -2, az2: 6, el2: 10, ext2: 0.52, yaw: -40, lean: 4, hy: 0.72, hz: -0.1, feet: 'deepL' }], [0.35, { az: -128, el: 8, ext: 0.4, wz: 126, yaw: -46, hz: -0.16, hy: 0.68 }],
  [0.48, { az: -2, el: 2, ext: 0.6, wz: 2, we: 0, az2: 130, el2: -10, ext2: 0.46, yaw: 24, lean: 34, hy: 0.62, hz: 0.14, feet: 'deepR' }], [0.68, { az: -2, el: 0, wz: 2, lean: 36 }], [0.84, { feet: 'lungeR', lean: 14 }]]);
const combo = p([ // flat cut from the right
  [0.2, { az: -110, el: 4, ext: 0.44, wz: -20, we: 10, lean: 8, hy: 0.8, feet: 'crossL' }], [0.34, { az: -118, wz: -30 }], [0.49, { az: 20, el: 0, ext: 0.54, wz: 10, we: 0, lean: 18, hy: 0.76, feet: 'lungeR' }], [0.68, { az: 96, el: 6, wz: 30 }], [0.9, { az: 96, el: 10, wz: 34 }]], { end: { az: 96, el: 10, wz: 34, we: 0, feet: 'lungeR' } });
const combo2 = p([ // and the rising answer, stepping through
  [0.2, { az: 116, el: -20, wz: 44, we: 0, lean: 22, hy: 0.7, feet: 'crossR' }], [0.34, { az: 120, el: -30 }], [0.49, { az: -20, el: 26, ext: 0.56, wz: -10, we: 0, lean: 6, hy: 0.84, feet: 'lungeL' }], [0.66, { az: -90, el: 70, lean: -10 }]], { from: { az: 96, el: 10, wz: 34, we: 0, feet: 'lungeR' } });
const spin = p([ // winds itself up like a spring, then a full turn with the sword out
  [0.18, { az: 90, el: -10, ext: 0.44, wz: 50, we: 0, turn: 50, lean: 16, hy: 0.66, feet: 'wide', az2: 100, el2: -20 }], [0.34, { turn: 76, hy: 0.6, az: 100, wz: 60 }],
  [0.42, { turn: -60, az: -30, ext: 0.56, wz: -30, hy: 0.76, az2: 80, el2: 6, ext2: 0.5, feet: 'crossL' }], [0.52, { turn: -240, side: 10, feet: 'crossR' }], [0.64, { turn: -360, az: -60, side: 0, feet: 'wide' }], [0.78, { turn: -380, lean: 14 }], [0.9, { turn: -360 }]]);
const leap = p([ // a deep crouch, the jump, and the sword comes down with the landing
  [0.1, { az: -80, el: -30, ext: 0.44, wz: -30, we: 0, az2: 60, el2: -50, ext2: 0.46, lean: 34, hy: 0.54, feet: 'wide' }], [0.23, { hy: 0.48, lean: 40 }],
  [0.29, { az: -10, el: 92, ext: 0.52, wz: 0, we: 40, az2: 40, el2: 60, ext2: 0.5, lean: -14, hy: 1.0, feet: 'ball' }], [0.36, { el: 100, we: 50, lean: -20, feet: 'split' }],
  [0.49, { az: 0, el: -24, ext: 0.55, we: 0, az2: 70, el2: -40, lean: 44, hy: 0.54, feet: 'deepR' }], [0.7, { el: -34, lean: 46, hy: 0.5 }]]);
const feint = p([ // shows a cut from the right, stops dead, grins, and cuts from the left
  [0.1, { az: -108, el: 50, ext: 0.46, wz: -10, we: 40, lean: -8, feet: 'crossL' }], [0.17, { az: -40, el: 30, lean: 10, feet: 'lungeR' }], [0.21, { az: -46, el: 34, lean: 2, limp: 16 }],
  [0.3, { az: 100, el: 40, wz: 30, we: 10, lean: -4, limp: 0, feet: 'square' }], [0.35, { az: 112, el: 40 }], [0.49, { az: -10, el: -6, ext: 0.55, wz: -10, we: 0, lean: 22, hy: 0.74, feet: 'lungeL' }], [0.64, { az: -84, el: -30, wz: -20 }]]);

// Shield pawn: the left hand carries the shield, face forward.
export const SHIELD = { mode: 'dual', len: 0.85, edge: 'cut', lag: 0.02, guard: { az: -40, el: -24, ext: 0.4, wz: 30, we: 60, az2: 16, el2: 2, ext2: 0.42, wz2: -16, we2: 0, yaw: -10, lean: 10, hy: 0.8, feet: 'ready' } };
const bash = choreo(SHIELD, 1, [ // drops behind the shield, then hits with all of it
  [0.2, { az2: 44, el2: 0, ext2: 0.28, yaw: 30, lean: 20, hy: 0.66, hz: -0.14, az: -70, feet: 'deepR' }], [0.34, { yaw: 38, hz: -0.2, hy: 0.62 }],
  [0.48, { az2: -4, el2: 8, ext2: 0.58, wz2: 4, yaw: -30, lean: 26, hy: 0.74, hz: 0.16, feet: 'deepL' }], [0.6, { el2: 20, hz: 0.14 }], [0.82, { feet: 'lungeL', hz: 0 }]]);
const shieldSlash = choreo(SHIELD, 1, [ // the shield opens like a door and the sword comes through
  [0.2, { az2: 80, el2: 6, wz2: -30, az: -110, el: 40, ext: 0.46, wz: -10, we: 30, lean: -6, feet: 'crossL' }], [0.34, { az: -118, el: 46, az2: 90 }],
  [0.49, { az: 14, el: -6, ext: 0.55, wz: 10, we: 0, lean: 22, hy: 0.72, feet: 'lungeR' }], [0.64, { az: 60, el: -30 }], [0.84, { az2: 20 }]]);

// Enraged: she has insulted them. A flinch of disbelief, two stamps, a scream with the arms thrown out, then the point of the sword.
const rage = (kit, arms) => choreo(kit, 1, [
  [0.08, { lean: -16, head: -14, hy: 0.88, feet: 'square', limp: 10, ...arms.shock }], [0.18, { lean: 22, head: 10, hy: 0.74, limp: -8, ...arms.low }],
  [0.24, { feet: [[0.17, 0.07, 0], [-0.17, 0.5, 0.16]], hy: 0.84 }], [0.3, { feet: 'wide', hy: 0.66 }], [0.36, { feet: [[0.17, 0.5, 0.16], [-0.4, 0.07, -0.08]], hy: 0.8 }], [0.42, { feet: 'wide', hy: 0.62, lean: 26 }],
  [0.54, { lean: -30, head: -34, hy: 0.82, limp: 0, ...arms.wide }], [0.6, { side: 6, lean: -26 }], [0.66, { side: -6, lean: -32 }], [0.72, { side: 6, lean: -27 }], [0.78, { side: 0, lean: -32, ...arms.wide }],
  [0.9, { lean: 26, head: 6, hy: 0.74, side: 0, feet: 'lungeR', ...arms.point }]]);
const HAND = { shock: { az: -80, el: -30, az2: 80, el2: -30 }, low: { az: -40, el: -50, we: 20, az2: 40, el2: -50 }, wide: { az: -96, el: 40, ext: 0.52, wz: 0, we: 30, az2: 96, el2: 40, ext2: 0.5 }, point: { az: 0, el: 6, ext: 0.56, wz: 0, we: 0, az2: 80, el2: -40 } };
// Dazed: the world goes round. The feet hunt for the floor, one hand holds the head on, and the head goes in circles.
const daze = (kit, from) => loop(kit, 1.3, [
  [0.12, { hx: 0.1, side: -16, head: 18, headYaw: 24, limp: -22, hy: 0.76 }], [0.25, { hx: 0.17, side: -24, lean: 6, head: -10, headYaw: 30, limp: -30, hy: 0.72, feet: [[0.42, 0.07, 0.02], [-0.1, 0.07, -0.06]] }], [0.4, { feet: [[0.42, 0.07, 0.02], [0.02, 0.07, 0.24]], hy: 0.8, head: -26, headYaw: 0, limp: 0, lean: -10 }],
  [0.62, { hx: -0.12, side: 20, lean: 20, head: 8, headYaw: -30, limp: 30, hy: 0.72, feet: [[0.14, 0.07, 0.1], [-0.4, 0.07, 0.06]] }], [0.82, { side: 14, lean: 30, head: 30, headYaw: -10, limp: 12, hy: 0.7 }]],
{ az: -64, el: -60, ext: 0.5, wz: 0, we: -10, az2: 26, el2: 44, ext2: 0.26, yaw: 0, hx: 0.02, side: 0, lean: 26, limp: 0, headYaw: 10, head: 26, hy: 0.76, feet: [[0.24, 0.07, 0.08], [-0.2, 0.07, -0.06]], ...from });
export const sway = (yaw, y0, bob) => [[0.18, { hy: y0 - bob }], [0.25, { yaw: 0 }], [0.4, { hy: y0 + bob }], [0.5, { yaw, hy: y0 }], [0.68, { hy: y0 - bob }], [0.75, { yaw: 0 }], [0.9, { hy: y0 + bob }]];
const stalk = loop(PAWN, 0.8, sway(-10, 0.82, 0.014), { ...PAWN.guard, yaw: -18, hy: 0.82, lean: 10 }, { gait: gait({ stride: 0.3, duty: 0.56, kick: 0.14, knee: 0.12, width: 0.13 }), speed: 3 });
const pRun = loop(PAWN, 0.5, sway(8, 0.84, 0.03).map(([t, f]) => [t, t === 0.5 ? { ...f, az2: 110, el2: -40 } : f]), { ...PAWN.guard, az: -70, el: -10, we: 50, az2: 30, el2: -20, yaw: -8, hy: 0.84, lean: 20 }, { gait: gait({ stride: 0.42, duty: 0.38, kick: 0.4, knee: 0.3 }), speed: 6 });
const rRun = loop(PAWN, 0.42, sway(14, 0.82, 0.04).map(([t, f]) => [t, t === 0.25 ? { ...f, az: -30, el: 70 } : t === 0.75 ? { ...f, az: -30, el: 84 } : t === 0.5 ? { ...f, az2: 110, el2: -10 } : f]), { ...PAWN.guard, az: -40, el: 76, ext: 0.5, wz: 0, we: 20, az2: 20, el2: 30, ext2: 0.5, yaw: -14, hy: 0.82, lean: 30, head: -10 }, { gait: gait({ stride: 0.5, duty: 0.34, kick: 0.5, knee: 0.4, width: 0.13 }), speed: 8 });

// The rook: slow, heavy, and everything goes through the hips. Two hands on the club.
export const ROOK = { mode: 'two', len: 1.05, lag: 0.035, guard: { az: -44, el: -20, ext: 0.4, wz: -30, we: 60, grip: 0.3, yaw: -10, lean: 12, hy: 0.84, feet: 'wide' } };
const r = (keys, o = {}) => choreo(ROOK, 1, keys, o);
const rSlam = r([[0.2, { az: -10, el: 80, ext: 0.46, wz: 0, we: 50, lean: -20, hy: 0.92, yaw: 0 }], [0.35, { el: 100, we: 70, lean: -30, hy: 0.95, feet: 'lungeL' }], [0.49, { az: 0, el: -30, ext: 0.54, we: -10, lean: 50, hy: 0.58, feet: 'deepL' }], [0.72, { el: -36, lean: 52, hy: 0.56 }]]);
const rStomp = r([[0.18, { az: -80, el: 10, wz: -30, we: 40, side: 14, lean: -6, yaw: 0, hx: 0.1, hy: 0.92, feet: [[0.2, 0.07, 0], [-0.24, 0.5, 0.3]] }], [0.35, { side: 18, lean: -14, hy: 0.95, feet: [[0.2, 0.07, 0], [-0.24, 0.82, 0.4]] }], [0.49, { side: -4, lean: 30, hy: 0.62, hx: -0.06, feet: [[0.24, 0.07, -0.2], [-0.26, 0.07, 0.4]] }], [0.6, { hy: 0.58, lean: 36 }], [0.8, { hy: 0.7, lean: 24 }]]);
const rSweep = r([[0.2, { az: -120, el: -4, ext: 0.44, wz: -30, we: 0, lean: 14, side: -10, hx: -0.1, hy: 0.76 }], [0.35, { az: -132, wz: -44, hy: 0.72 }], [0.49, { az: 10, el: -10, ext: 0.54, wz: 6, lean: 20, side: 6, hx: 0.06, hy: 0.74, feet: 'lungeL' }], [0.64, { az: 116, el: 0, wz: 40, lean: 12, hx: 0.12 }], [0.82, { az: 110 }]]);
const rBack = r([[0.2, { az: 90, el: 10, ext: 0.44, wz: 30, we: 0, lean: 6, yaw: 20, headYaw: -50, hy: 0.8, turn: 20 }], [0.35, { az: 104, wz: 40, turn: 34, headYaw: -60 }], [0.49, { az: -60, el: 0, ext: 0.54, wz: -40, turn: -120, headYaw: 0, side: -8, hy: 0.76, feet: 'crossR' }], [0.62, { az: -70, wz: -40, turn: -170 }], [0.8, { turn: -60, feet: 'wide', az: -44, we: 40 }], [0.92, { turn: 0 }]]);
const rPaw = r([[0.2, { lean: 40, hy: 0.68, head: -20, az: -90, el: -20, wz: -40, we: 10, feet: 'lungeL' }], [0.36, { feet: [[0.15, 0.07, 0.52], [-0.2, 0.3, -0.1]] }], [0.46, { feet: 'lungeL', hz: -0.06 }], [0.62, { feet: [[0.15, 0.07, 0.52], [-0.2, 0.3, -0.1]] }], [0.72, { feet: 'lungeL', hz: -0.1 }], [0.94, { hz: -0.2, hy: 0.6, lean: 48 }]], { end: { lean: 48, hy: 0.6, hz: -0.2, head: -20, az: -90, el: -20, wz: -40, we: 10, feet: 'lungeL' } });
const rRage = r([[0.1, { lean: -14, head: -20, hy: 0.9 }], [0.22, { az: 0, el: 90, ext: 0.48, wz: 0, we: 40, lean: -20, yaw: 0 }], [0.32, { el: -40, we: -10, lean: 44, hy: 0.62 }], [0.44, { el: 90, we: 40, lean: -20, hy: 0.9 }], [0.54, { el: -40, we: -10, lean: 46, hy: 0.58 }], [0.7, { az: -90, el: 40, ext: 0.48, wz: 0, we: 30, lean: -30, head: -36, hy: 0.88 }], [0.76, { side: 7 }], [0.82, { side: -7 }], [0.88, { side: 0, lean: -28 }]]);

// Beaten: down on one knee with the club for a crutch, blowing like a horse.
const CRUTCH = { az: 0, el: -4, ext: 0.44, wz: 0, we: -76, grip: 0.16, yaw: 0, lean: 30, head: 16, hy: 0.5, side: 0, hx: 0, feet: 'kneelR' };
const rStagger = choreo(ROOK, 2, [
  [0.07, { az: -70, el: 30, ext: 0.46, wz: -20, we: 20, lean: -26, head: -24, side: 12, hy: 0.86, feet: [[0.24, 0.07, 0.1], [-0.3, 0.07, -0.5]] }], [0.16, { side: -14, lean: 20, head: 20, hy: 0.76, feet: [[0.4, 0.07, -0.3], [-0.3, 0.07, -0.4]] }],
  [0.3, CRUTCH], [0.36, { hy: 0.45, lean: 38, head: 28 }], [0.52, { hy: 0.51, lean: 24, head: 4 }], [0.66, { hy: 0.48, lean: 34, head: 20 }], [0.82, { hy: 0.52, lean: 24, head: 2 }]], { end: CRUTCH });
const rBroken = loop(ROOK, 1.5, [[0.3, { hy: 0.53, lean: 20, head: -6, side: 3 }], [0.42, { hy: 0.53, lean: 19, head: -8 }], [0.7, { hy: 0.47, lean: 36, head: 26, side: -2 }]], CRUTCH);
// Timber: it rocks, looks surprised, and goes over backward like a tower. The floor gives it one bounce.
const DOWN = { flip: -88, py: -0.72, pz: -0.4, hy: 0.9, lean: 0, head: 0, side: 0, feet: [[0.26, 0.06, 0.02], [-0.26, 0.06, 0.04]], az: -84, el: -10, ext: 0.5, wz: 0, we: 0 };
const rDeath = choreo({ ...ROOK, mode: 'one' }, 1.7, [
  [0.08, { lean: -20, head: -20, az: -80, el: 20, we: 20, az2: 70, el2: 20, ext2: 0.5, hy: 0.88, side: 10 }], [0.2, { lean: 14, head: 24, side: -8, hy: 0.84, feet: 'square' }], [0.33, { lean: -8, head: -16, side: 4, hy: 0.93, az: -90, el: 50, az2: 90, el2: 50, flip: 0, py: 0, pz: 0 }],
  [0.44, { flip: -14, py: 0, pz: -0.04 }], [0.6, { ...DOWN, flip: -86 }], [0.66, { flip: -80, py: -0.6 }], [0.73, { flip: -88, py: -0.72 }], [0.78, { head: 20 }], [0.86, { head: 0 }]], { end: DOWN, samples: 48 });

// The bishop: long, thin and above all this. On the ground it glides; in the air it lounges.
export const BISHOP = { mode: 'one', edge: 'up', lag: 0.03, guard: { az: -54, el: -24, ext: 0.44, wz: 40, we: 108, az2: 40, el2: -34, ext2: 0.3, yaw: -8, lean: 2, hy: 0.9, feet: 'square' } };
const b = (keys, o = {}) => choreo(BISHOP, 1, keys, o);
const bWalk = loop(BISHOP, 1.1, sway(-4, 0.9, 0.012), { ...BISHOP.guard, yaw: -10, hy: 0.9 }, { gait: gait({ stride: 0.3, duty: 0.6, kick: 0.08, knee: 0.07, width: 0.07 }), speed: 2.6 });
const bIdle = loop(BISHOP, 3.2, [[0.3, { hy: 0.89, headYaw: 18, el2: -28 }], [0.6, { headYaw: -14, side: 3, el2: -38 }]], undefined);
const LOUNGE = { az: -30, el: -8, ext: 0.42, wz: 70, we: 30, az2: 96, el2: 44, ext2: 0.3, yaw: 0, lean: -58, head: 44, hy: 0.86, feet: [[0.02, 0.86, 0.86], [-0.1, 0.62, 0.8]] };
const bFly = loop(BISHOP, 1.8, [[0.25, { side: 6, hy: 0.9, feet: [[0.02, 0.98, 0.84], [-0.1, 0.62, 0.8]] }], [0.5, { side: 0, hy: 0.86, headYaw: 14, feet: LOUNGE.feet }], [0.75, { side: -6, hy: 0.82, feet: [[0.02, 0.98, 0.84], [-0.1, 0.62, 0.8]] }]], { ...LOUNGE, side: 0, headYaw: 0 }, { free: true });
const bUp = b([[0.3, { hy: 0.6, lean: 26, az: -20, el: -30, az2: 80, el2: -60, feet: 'together' }], [0.6, { hy: 1.05, lean: -10, az: -10, el: 80, wz: 0, we: 20, az2: 100, el2: 30, feet: 'hang' }]], { end: LOUNGE, free: true });
const bLand = b([[0.4, { lean: 8, hy: 1.0, feet: 'hang', az2: 100, el2: 30, ext2: 0.5 }], [0.75, { hy: 0.66, lean: 24, feet: 'lungeL' }]], { from: LOUNGE });
const bRage = b([[0.1, { lean: -18, head: -20, az2: 60, el2: 50, ext2: 0.3 }], [0.24, { az: -20, el: 30, ext: 0.5, wz: 10, we: 60, lean: -10 }], [0.32, { el: -30, lean: 18, hy: 0.8 }], [0.42, { el: 30, lean: -10, hy: 0.9 }], [0.5, { el: -30, lean: 20, hy: 0.78 }], [0.66, { az: -60, el: 60, wz: 0, we: 30, az2: 70, el2: 60, ext2: 0.5, lean: -26, head: -30, hy: 0.95, feet: 'hang' }], [0.74, { side: 8 }], [0.82, { side: -8 }], [0.9, { side: 0, az2: 6, el2: 10, ext2: 0.56, lean: 12, feet: 'lungeL' }]]);
const bBolt = b([[0.2, { az: -100, el: 20, ext: 0.4, wz: 90, we: 20, az2: 4, el2: 10, ext2: 0.5, yaw: -30, lean: -6, feet: 'ready' }], [0.35, { az: -110, ext: 0.36, yaw: -40 }], [0.48, { az: -4, el: 6, ext: 0.58, wz: 4, we: 0, az2: 110, el2: 10, yaw: 20, lean: 20, hy: 0.78, feet: 'lungeR' }], [0.7, { el: 14, lean: 14 }]]);
const bHex = b([[0.12, { az: -30, el: 60, ext: 0.48, wz: 0, we: 40, lean: -6 }], [0.2, { az: 40, el: 70, side: 6 }], [0.27, { az: 10, el: 90, side: -6 }], [0.35, { az: -50, el: 70, side: 0, lean: -14, az2: 30, el2: 50, ext2: 0.44 }], [0.48, { az: -6, el: 4, ext: 0.56, wz: 0, we: 30, az2: 14, el2: 0, ext2: 0.56, lean: 22, feet: 'lungeL' }], [0.7, { az2: 20, lean: 16 }]]);
const bBless = b([[0.24, { az: -40, el: -40, ext: 0.36, az2: 40, el2: -40, ext2: 0.36, lean: 26, hy: 0.76, head: 20, feet: 'together' }], [0.35, { hy: 0.72, lean: 30 }], [0.5, { az: -50, el: 66, ext: 0.54, wz: 20, we: 24, az2: 50, el2: 66, ext2: 0.52, lean: -18, head: -30, hy: 0.98, feet: 'hang' }], [0.74, { az: -70, el: 40, az2: 70, el2: 40, hy: 0.94 }]]);
// Hurt: folded over the blow, staff thrown wide. Beaten: on its knees, holding itself up by the staff.
const bFlinch = choreo(BISHOP, 0.5, [[0.16, { lean: 40, head: -30, hz: -0.18, hy: 0.8, az: -80, el: 10, wz: 0, we: 70, az2: 6, el2: -50, ext2: 0.24, feet: 'lungeL' }], [0.5, { lean: 24, head: 10 }]]);
const PRAY = { az: -20, el: 14, ext: 0.42, wz: 20, we: 76, az2: 30, el2: -40, ext2: 0.3, yaw: 0, lean: 26, head: 24, side: 0, hy: 0.5, feet: 'kneelR' };
const bBroken = loop(BISHOP, 1.7, [[0.3, { hy: 0.52, lean: 18, head: -4, side: 5 }], [0.55, { side: -3 }], [0.75, { hy: 0.47, lean: 36, head: 34, side: -5 }]], PRAY);
// It reaches for the light, sinks to its knees, and falls on its face.
const FACE = { flip: 86, py: -0.74, pz: 0.3, hy: 0.9, lean: 0, head: 0, feet: [[0.1, 0.06, 0.02], [-0.12, 0.06, 0.04]], az: -70, el: 60, ext: 0.5, wz: 0, we: 0, az2: 30, el2: 84, ext2: 0.54 };
const bDeath = b([[0.1, { lean: -24, head: -30, hy: 0.9, az2: 10, el2: 60, ext2: 0.54, az: -80, el: 0, we: 60 }], [0.26, { lean: -14, head: -34, az2: 6, el2: 76, hy: 0.86, feet: 'square' }], [0.42, { hy: 0.5, lean: -10, feet: [[0.14, 0.1, -0.36], [-0.14, 0.1, -0.4]] }], [0.5, { az2: 10, el2: 70, head: -30, flip: 0, py: 0, pz: 0 }],
  [0.72, FACE], [0.78, { py: -0.68 }], [0.84, { py: -0.74 }]], { end: FACE, samples: 44 });
bDeath.duration = 1.6;

export const FOE_CLIPS = {
  rook_stagger: rStagger, rook_broken: rBroken, rook_death: rDeath, bishop_flinch: bFlinch, bishop_broken: bBroken, bishop_death: bDeath,
  pawn_slash: slash, pawn_thrust: thrust, pawn_combo: combo, pawn_combo2: combo2, pawn_spin: spin, pawn_leap: leap, pawn_feint: feint, shield_bash: bash, shield_slash: shieldSlash,
  pawn_enraged: rage(PAWN, HAND), pawn_dazed: daze(PAWN), pawn_stalk: stalk, pawn_run: pRun, pawn_rageRun: rRun,
  rook_slam: rSlam, rook_stomp: rStomp, rook_sweep: rSweep, rook_backhand: rBack, rook_paw: rPaw, rook_enraged: rRage, rook_dazed: daze({ ...ROOK, mode: 'one' }, { we: -20 }),
  bishop_walk: bWalk, bishop_idle: bIdle, bishop_fly: bFly, bishop_takeoff: bUp, bishop_land: bLand, bishop_enraged: bRage, bishop_bolt: bBolt, bishop_hex: bHex, bishop_cast: bBless, bishop_dazed: daze(BISHOP, { we: 60 })
};
