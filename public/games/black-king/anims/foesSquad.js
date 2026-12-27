// foesSquad.js: how a squad carries itself. Pawns that would rather not (wary, creeping up at an opening, lurking), the lead
// pawn behind them with an order for everything, and shooters ducked behind somebody else. data/enemyLook.js says which
// mood of an enemy (`e.mood`, sim/enemies/nerve.js and rangedPawn.js) shows which clip.
import { choreo, gait } from './choreo.js';
import { PAWN, loop, sway } from './foes.js';
import { GUN } from './foesBody.js';
const act = (kit, dur, keys, o = {}) => choreo(kit, dur, keys, { samples: 44, ...o });

// ---------- pawns: after you ----------
// Weight on the back foot, the sword as far from itself as the arm allows, the other hand in front of its face. The point shakes.
const WARY = { ...PAWN.guard, az: -10, el: -4, ext: 0.54, wz: 8, we: 14, az2: 14, el2: 22, ext2: 0.28, yaw: -4, lean: -6, head: 10, hy: 0.74, hz: -0.1, side: 0, headYaw: 0, feet: [[0.18, 0.07, 0.24], [-0.22, 0.07, -0.26]] };
const shake = (keys) => keys.map(([t, f], i) => [t, { ...f, wz: 8 + (i % 2 ? 7 : -7), we: 14 + (i % 2 ? -5 : 5), side: i % 2 ? 1.5 : -1.5 }]);
const wary = loop(PAWN, 1.5, shake([[0.08, {}], [0.16, {}], [0.25, { hy: 0.72 }], [0.33, {}], [0.42, { hz: -0.14 }], [0.5, { hy: 0.75, headYaw: 8 }], [0.58, {}], [0.67, { hy: 0.72, hz: -0.1 }], [0.75, { headYaw: -8 }], [0.83, {}], [0.92, { hy: 0.74 }]]), WARY);
// It looks at the one next to it and shows the way: you first. No? You, then.
const wary2 = loop(PAWN, 2.6, [
  [0.12, { headYaw: 50, az2: 60, el2: 0, ext2: 0.4 }], [0.22, { headYaw: 50, az2: 4, el2: 2, ext2: 0.54, lean: 6, hz: -0.04 }], [0.3, { az2: 50, ext2: 0.4 }], [0.38, { az2: 4, ext2: 0.54, headYaw: 40 }],
  [0.5, { headYaw: 0, head: 0, az2: 14, el2: 22, ext2: 0.28, lean: -8, hz: -0.12 }], [0.64, { headYaw: -46, wz: -30, ext: 0.44 }], [0.78, { headYaw: -46, head: 16, lean: -4 }], [0.9, { headYaw: 0, wz: 8, ext: 0.54, head: 10 }]], WARY);
const waryWalk = loop(PAWN, 0.72, sway(6, 0.75, 0.016).map(([t, f], i) => [t, { ...f, wz: i % 2 ? 14 : 2, hz: -0.06 }]), { ...WARY, yaw: 2, hy: 0.75, hz: -0.06, lean: 2 }, { gait: gait({ stride: 0.24, duty: 0.58, kick: 0.1, knee: 0.12, width: 0.15 }), speed: 2.6 });
// She is not looking. On tiptoe, knees high, the sword hidden behind its back.
const CREEP = { ...PAWN.guard, az: -128, el: -26, ext: 0.44, wz: -20, we: 20, az2: 16, el2: 6, ext2: 0.4, yaw: 0, lean: 34, head: -26, hy: 0.7, side: 0 };
const creep = loop(PAWN, 0.9, [[0.12, { hy: 0.66, side: -5 }], [0.25, { yaw: 8, az2: 6, el2: 16, ext2: 0.48 }], [0.38, { hy: 0.75, side: 5 }], [0.5, { hy: 0.7, yaw: 0 }], [0.62, { hy: 0.66, side: 5 }], [0.75, { yaw: -8, az2: 30, el2: -8, ext2: 0.36 }], [0.88, { hy: 0.75, side: -5 }]], CREEP, { gait: gait({ stride: 0.3, duty: 0.56, kick: 0.24, knee: 0.4, width: 0.08 }), speed: 2.4 });
// Close enough. Low, and wriggling like a cat before the jump.
const lurk = loop(PAWN, 1, [[0.14, { hx: 0.05, side: -6, yaw: 10 }], [0.28, { hx: -0.05, side: 6, yaw: -8 }], [0.42, { hx: 0.05, side: -6, yaw: 10, hy: 0.58 }], [0.56, { hx: -0.05, side: 6, yaw: -8 }], [0.76, { hx: 0, side: 0, yaw: 0, hy: 0.64, lean: 40 }]],
  { ...CREEP, az: -100, el: 10, wz: -20, we: 50, hy: 0.61, lean: 36, hx: 0, feet: 'lungeL' });

// ---------- the lead pawn ----------
// Both hands on the sword, its point on the floor: it watches the others do the work.
const STAND = { ...PAWN.guard, az: -4, el: -46, ext: 0.42, wz: 4, we: -42, az2: 6, el2: -40, ext2: 0.42, yaw: 0, lean: -5, head: -4, headYaw: 0, side: 0, hx: 0, hy: 0.93, feet: 'square' };
const leadStand = loop(PAWN, 3.4, [[0.14, { headYaw: 34, head: -8 }], [0.3, { headYaw: 34, hx: 0.03 }], [0.44, { headYaw: -34, hx: 0 }], [0.62, { headYaw: -34, hx: -0.03 }], [0.74, { headYaw: 0, hy: 0.95, lean: -9, head: -12 }], [0.86, { hy: 0.92, lean: -4 }]], STAND);
const leadWalk = loop(PAWN, 0.9, sway(7, 0.9, 0.016), { ...PAWN.guard, az: -52, el: -8, ext: 0.3, wz: -6, we: 112, az2: 152, el2: -46, ext2: 0.3, yaw: 5, lean: -5, head: -6, hy: 0.9 }, { gait: gait({ stride: 0.32, duty: 0.56, kick: 0.16, knee: 0.16, width: 0.09 }), speed: 3 });

// The orders. The gesture is over its head or out at the side, so it can be read over the line of pawns.
// Round her: the sword draws the circle in the air, twice, and the arms open.
const ring = (t0, t1, a0, n) => Array.from({ length: n + 1 }, (_, i) => [t0 + ((t1 - t0) * i) / n, { az: a0 + (720 * i) / n }]);
const surround = act(PAWN, 1.1, [
  [0.1, { az: -90, el: 58, ext: 0.54, wz: 0, we: -6, lean: -8, head: -14, hy: 0.93, yaw: 0, az2: 70, el2: -40, ext2: 0.44, feet: 'wide' }], ...ring(0.14, 0.6, -90, 16), [0.62, { el: 58 }],
  [0.76, { az: 610, el: 6, ext: 0.56, wz: 0, we: 0, az2: 96, el2: 6, ext2: 0.56, lean: 6, hy: 0.84, head: 0 }], [0.9, { az: 612, el: 4 }]], { end: { az: 686 } });
// Now: a stamp, and the sword says who.
const rush = act(PAWN, 1.1, [
  [0.16, { az: -60, el: 80, ext: 0.54, wz: 0, we: 0, lean: -16, head: -10, hy: 0.92, az2: 80, el2: -50, feet: [[0.17, 0.07, 0], [-0.15, 0.5, 0.24]] }], [0.34, { el: 86 }],
  [0.46, { az: 0, el: 6, ext: 0.58, wz: 0, we: 0, lean: 24, hy: 0.72, feet: 'lungeR', az2: 120, el2: 0, ext2: 0.46 }], [0.78, { az: 0, el: 8, wz: 0, we: 0, lean: 26 }]]);
// Wait: the sword held level as a bar, a flat hand up, and it shakes its head.
const holdIt = act(PAWN, 1.1, [
  [0.14, { az: -20, el: -30, ext: 0.36, wz: 60, we: 0, az2: 30, el2: 20, ext2: 0.3, hy: 0.78, lean: 10 }], [0.32, { az: -30, el: 6, ext: 0.5, wz: 112, we: 0, az2: 18, el2: 74, ext2: 0.55, hy: 0.94, lean: -8, yaw: 0, head: -6, feet: 'wide' }],
  [0.46, { headYaw: 28 }], [0.58, { headYaw: -28 }], [0.7, { headYaw: 28 }], [0.8, { headYaw: 0, el2: 70 }], [0.86, { az: -30, el: 6, wz: 112 }]]);
// Down, behind the shields: it ducks itself and pats the air flat.
const coverUp = act(PAWN, 1.1, [
  [0.16, { az: -80, el: 50, ext: 0.54, wz: 0, we: 0, az2: 80, el2: 50, ext2: 0.54, hy: 0.92, lean: -8, feet: 'wide' }], [0.32, { el: -10, el2: -10, hy: 0.62, lean: 22, head: -20 }], [0.44, { el: 24, el2: 24, hy: 0.72 }], [0.56, { el: -14, el2: -14, hy: 0.56 }],
  [0.68, { az: -80, el: 18, el2: 18, hy: 0.66 }], [0.8, { az: -80, el: -16, az2: 80, el2: -16, hy: 0.54, lean: 26 }]]);

// ---------- shooters ----------
// Knees bent behind somebody's back, the blaster upright against its chest. A look round one side, a look round the other.
const DUCK = { ...GUN.guard, az: -8, el: -10, ext: 0.28, wz: 6, we: 84, az2: 10, el2: -14, ext2: 0.3, yaw: 0, lean: 22, head: -14, headYaw: 0, side: 0, hx: 0, hy: 0.56, feet: 'ready' };
const duck = loop(GUN, 2.4, [[0.12, { hy: 0.52 }], [0.2, { side: 22, hx: 0.12, headYaw: -14, hy: 0.62 }], [0.36, { side: 24, hx: 0.13, hy: 0.62 }], [0.44, { side: 0, hx: 0, headYaw: 0, hy: 0.52, head: 0 }], [0.58, { hy: 0.53 }], [0.66, { side: -22, hx: -0.12, headYaw: 14, hy: 0.62, head: -14 }], [0.82, { side: -24, hx: -0.13, hy: 0.62 }], [0.9, { side: 0, hx: 0, headYaw: 0, hy: 0.52 }]], DUCK);
// She means it. One arm over its head and away, looking back.
const scurry = loop(GUN, 0.42, sway(10, 0.74, 0.03), { ...GUN.guard, az: -20, el: -30, ext: 0.3, wz: 60, we: 40, az2: 16, el2: 78, ext2: 0.26, yaw: -10, hy: 0.74, lean: 36, head: 12 }, { gait: gait({ stride: 0.42, duty: 0.34, kick: 0.46, knee: 0.36, width: 0.12 }), speed: 5.4 });

export const FOE_SQUAD = {
  pawn_wary: wary, pawn_wary2: wary2, pawn_waryWalk: waryWalk, pawn_creep: creep, pawn_lurk: lurk, lead_stand: leadStand, lead_walk: leadWalk,
  quirk_orderSurround: surround, quirk_orderRush: rush, quirk_orderHold: holdIt, quirk_orderCover: coverUp, ranged_duck: duck, ranged_scurry: scurry
};
