// foesActs.js: what the enemies do besides fighting and dying. On the whip, without a weapon, and the quirks
// (data/quirks.js): each one's own little show, and how it watches an Abuse.
import { choreo, gait } from './choreo.js';
import { PAWN, ROOK, BISHOP, loop, sway } from './foes.js';
const act = (kit, dur, keys, o = {}) => choreo(kit, dur, keys, { samples: 44, ...o });
// Empty hands: the sword arm moves like the other one.
const BARE = { mode: 'dual', lag: 0, follow: 0, guard: { az: -34, el: -40, ext: 0.4, az2: 34, el2: -40, ext2: 0.4, yaw: 0, lean: 6, hy: 0.84, feet: 'ready' } };

// ---------- on the whip ----------
// Dragged by one ankle on its back, arms trailing over its head, bouncing on every bump.
const DRAG = { ...BARE.guard, flip: -84, py: -0.7, hy: 0.9, lean: 6, head: 26, side: 0, roll: 0, feet: [[0.1, 0.24, 0.12], [-0.3, 0.3, 0.42]], az: -30, el: 66, ext: 0.54, az2: 26, el2: 74, ext2: 0.54 };
const towed = loop(BARE, 0.62, [
  [0.2, { py: -0.58, roll: 10, el: 82, feet: [[0.1, 0.24, 0.12], [-0.36, 0.44, 0.3]] }], [0.36, { py: -0.72, roll: 4, head: 6, az: -50 }],
  [0.58, { py: -0.62, roll: -12, el2: 88, feet: [[0.1, 0.24, 0.12], [-0.2, 0.5, 0.46]] }], [0.8, { py: -0.72, roll: -4, head: 30, az2: 50 }]], DRAG, { free: true });

// ---------- without a weapon ----------
// It strikes a pose, notices, looks at one hand, then at the other.
const empty = act(BARE, 0.55, [
  [0.12, { lean: 14, az: -6, el: 10, ext: 0.44, az2: 60, el2: -30, hy: 0.8, feet: 'lungeR' }], [0.34, { lean: 6, head: 30, az: -14, el: 0, ext: 0.3, hy: 0.86, feet: 'square' }],
  [0.6, { headYaw: 24, az2: 14, el2: 0, ext2: 0.3, head: 30 }], [0.8, { head: -26, headYaw: 0, lean: -16, az: -70, el: 60, ext: 0.5, az2: 70, el2: 60, ext2: 0.5, hy: 0.9 }]]);
// The sprint for it: bent low, both hands out in front already.
const fetchRun = loop(BARE, 0.38, sway(9, 0.78, 0.03).map(([t, f]) => [t, t === 0.25 ? { ...f, el: 14 } : t === 0.75 ? { ...f, el2: 14 } : f]),
  { ...BARE.guard, az: -12, el: -8, ext: 0.54, az2: 12, el2: -8, ext2: 0.54, yaw: -9, hy: 0.78, lean: 38, head: -28 }, { gait: gait({ stride: 0.46, duty: 0.34, kick: 0.52, knee: 0.4, width: 0.1 }), speed: 6 });
const pickUp = act(BARE, 0.45, [[0.34, { hy: 0.5, lean: 62, head: -10, az: -8, el: -56, ext: 0.56, az2: 40, el2: -30, feet: 'wide' }], [0.5, { hy: 0.5, lean: 60 }], [0.76, { hy: 0.92, lean: -16, head: -20, az: -30, el: 70, ext: 0.54, az2: 60, el2: 20, feet: 'square' }]]);
// Hung over the end of the pole by the middle, like washing: head and arms down in front, legs down behind, all of it swinging.
const HUNG = { ...BARE.guard, hy: 0.9, lean: 118, head: 30, side: 0, az: -16, el: -84, ext: 0.54, az2: 16, el2: -84, ext2: 0.54, feet: [[0.12, 0.14, -0.1], [-0.12, 0.2, -0.02]] };
const hung = loop(BARE, 0.4, [
  [0.25, { roll: 14, az: -50, el: -66, az2: -20, feet: [[0.3, 0.2, -0.06], [0.06, 0.12, 0.06]], head: 10 }], [0.75, { roll: -14, az: 20, az2: 50, el2: -66, feet: [[-0.06, 0.12, 0.06], [-0.3, 0.2, -0.06]], head: 40 }]], HUNG, { free: true });
// Handed a rocket. It looks at it, looks for whose it is, looks again, and then it knows.
const HOLD = { ...BARE.guard, az: -14, el: -6, ext: 0.42, az2: 14, el2: -6, ext2: 0.42, lean: -4, hy: 0.88, feet: 'square' };
const holds = act(BARE, 1.15, [
  [0.1, { ...HOLD, hy: 0.8, lean: 6 }], [0.22, { head: 30 }], [0.34, { head: -4, headYaw: 40 }], [0.46, { headYaw: -40 }], [0.56, { headYaw: 0, head: 34 }], [0.66, { head: 34, lean: 2 }],
  [0.72, { head: -26, lean: -16, az: -8, el: 2, ext: 0.54, az2: 8, el2: 2, ext2: 0.54, hy: 1, feet: 'hang' }], [0.78, { hy: 0.76, feet: 'wide', limp: 30 }], [0.84, { limp: -30, headYaw: 30 }], [0.9, { limp: 30, headYaw: -10 }], [0.96, { limp: -20, headYaw: 20 }]], { from: HOLD, end: { ...HOLD, head: -26, lean: -16, hy: 0.76, feet: 'wide' } });
holds.prop = { id: 'shell', from: 0, to: 1 };
// The bodies on the rope may cross the floor (tools/checkClips.mjs).
for (const c of [towed, hung]) c.loose = true;


// ---------- quirks: what a pawn does when it has a moment (costumes: render/foeDress.js) ----------
const p = (dur, keys, o) => act(PAWN, dur, keys, o);
// Show-off: spins the sword round its wrist, flexes, and kisses the arm it is proudest of.
const showoff = p(1.8, [
  [0.1, { az: -70, el: 0, ext: 0.5, wz: 0, we: 0, lean: -6, hy: 0.88, feet: 'square' }], [0.32, { we: 720, lean: -10 }], [0.4, { az: -80, el: -50, we: 700, wz: 0 }],
  [0.5, { az2: 84, el2: 34, ext2: 0.36, yaw: 24, side: 6, lean: -8, hx: 0.05, feet: 'readyR' }], [0.62, { headYaw: 58, head: 14, az2: 80, el2: 40, ext2: 0.3 }], [0.7, { headYaw: 40, head: 0 }], [0.84, { yaw: -20, headYaw: 0, head: -16, lean: -14, az2: 60, el2: -60, we: 720 }]], { end: { ...PAWN.guard, we: 780 } });
// Lazy: one enormous yawn, then it leans on the sword and scratches.
const lazy = p(3.2, [
  [0.1, { az: -40, el: 20, az2: 40, el2: 20, lean: 10, hy: 0.82, feet: 'square' }], [0.26, { az: -40, el: 84, ext: 0.54, we: 40, az2: 46, el2: 80, ext2: 0.54, lean: -26, head: -34, hy: 0.93, side: 8 }], [0.36, { side: -10, lean: -28 }],
  [0.48, { az: -30, el: -34, ext: 0.42, wz: 20, we: -56, az2: 60, el2: -60, ext2: 0.4, lean: 20, head: 20, side: -14, hx: -0.1, hy: 0.78, feet: 'crossL' }],
  [0.58, { az2: 150, el2: -50, ext2: 0.4 }], [0.63, { el2: -40 }], [0.68, { el2: -54 }], [0.73, { el2: -40 }], [0.78, { el2: -52, head: 30 }], [0.9, { az2: 60, side: 0, hx: 0 }]]);
// Hothead: cannot stand still. Stamps, shakes a fist at her, and jumps up and down on the spot.
const hothead = p(1.4, [
  [0.08, { lean: 24, hy: 0.74, feet: 'wide', az: -70, el: -40, we: 0, az2: 10, el2: 40, ext2: 0.44 }], [0.16, { el2: 60, ext2: 0.36 }], [0.22, { el2: 36, ext2: 0.5 }], [0.28, { el2: 60, ext2: 0.36 }], [0.34, { el2: 36, ext2: 0.5 }],
  [0.42, { hy: 0.62, lean: 30, az: -90, el: -50, az2: 90, el2: -50 }], [0.5, { hy: 1.12, lean: -4, feet: 'ball', el: 30, el2: 30 }], [0.58, { hy: 0.64, lean: 24, feet: 'wide', el: -50, el2: -50 }], [0.66, { hy: 1.12, lean: -4, feet: 'ball', el: 30, el2: 30 }], [0.74, { hy: 0.62, lean: 30, feet: 'wide', el: -50, el2: -50 }], [0.86, { lean: 16, hy: 0.78 }]]);
// Dancer: hip, hip, a full turn, and a finger at the sky.
const dancer = p(2.4, [
  [0.08, { hx: 0.12, side: -12, hy: 0.82, feet: 'square', az: -30, el: 0, we: 60, az2: 60, el2: -40 }], [0.16, { hx: -0.12, side: 12, az2: 20, el2: 40 }], [0.24, { hx: 0.12, side: -12, az2: 60, el2: -40 }], [0.32, { hx: -0.12, side: 12, az2: 20, el2: 40, turn: 0 }],
  [0.4, { hx: 0, side: 0, hy: 0.9, turn: 60, feet: 'crossL', az: -80, el: 10, az2: 80, el2: 10, ext2: 0.52 }], [0.52, { turn: 300, feet: 'crossR' }], [0.62, { turn: 720, hy: 0.76, feet: 'wide', lean: 0 }],
  [0.7, { az2: 50, el2: 66, ext2: 0.56, side: -14, hx: 0.12, az: -60, el: -40, headYaw: 30, head: -20 }], [0.86, { side: -16, el2: 70 }]], { end: { ...PAWN.guard, turn: 720 } });
// Polite: manners first.
const polite = p(1.5, [
  [0.14, { feet: 'together', hy: 0.88, lean: 0, az: -50, el: -40, we: -10, az2: 70, el2: 20, ext2: 0.5, yaw: 0 }], [0.4, { lean: 58, head: 14, hy: 0.84, az2: -20, el2: -20, ext2: 0.32, az: -120, el: 0, ext: 0.5, we: 0, feet: 'crossL' }], [0.58, { lean: 60 }], [0.8, { lean: -2, head: -4, hy: 0.88, az2: 60, el2: -40, feet: 'together' }]]);
// Clumsy: drops the sword on its own foot, and goes round in a circle on the other one.
const FOOT = [[0.13, 0.07, 0], [-0.1, 0.58, 0.3]];
const clumsy = p(2.2, [
  [0.1, { az: -30, el: 10, ext: 0.46, we: 30, feet: 'square' }], [0.2, { az: -20, el: -50, ext: 0.5, we: -20, lean: 14 }], [0.26, { head: 30, lean: 20 }],
  [0.34, { feet: FOOT, hy: 0.86, lean: 24, head: -30, az: -14, el: -50, ext: 0.44, we: 60, az2: 0, el2: -52, ext2: 0.46, turn: 0 }], [0.41, { hy: 0.98, turn: 40 }], [0.47, { hy: 0.84, turn: 80 }], [0.54, { hy: 0.98, turn: 140 }], [0.6, { hy: 0.84, turn: 190 }], [0.67, { hy: 0.98, turn: 250 }], [0.73, { hy: 0.84, turn: 310, feet: FOOT }],
  [0.84, { turn: 360, feet: 'wide', hy: 0.76, head: 10, lean: 16, az2: 50, el2: -40 }]], { end: { ...PAWN.guard, turn: 360 } });

// ---------- watching her Abuse one of them ----------
const W = { ...BARE.guard, feet: 'square', lean: 2, hy: 0.86 };
// Applause, over its head, with a hop in it.
const clap = loop(BARE, 0.5, [[0.25, { az: -50, el: 56, az2: 50, el2: 56, hy: 0.9 }], [0.5, { az: -5, el: 66, az2: 5, el2: 66, hy: 0.84 }], [0.75, { az: -50, el: 56, az2: 50, el2: 56, hy: 0.9 }]], { ...W, az: -5, el: 66, ext: 0.52, az2: 5, el2: 66, ext2: 0.52, head: -10, hy: 0.84 });
// Popcorn. It does not look away once.
const popcorn = loop(BARE, 0.9, [[0.3, { az: 14, el: -44, ext: 0.34 }], [0.42, { az: 14, el: -46 }], [0.66, { az: 4, el: 40, ext: 0.26, head: 6 }], [0.8, { head: -6 }]], { ...W, az: 4, el: 38, ext: 0.26, az2: 12, el2: -34, ext2: 0.32, yaw: 6, lean: -4, side: 6, hx: 0.05, head: 0, feet: 'readyR' });
// Cannot watch. Watches.
const eyes = loop(BARE, 1.8, [[0.4, { headYaw: -14, side: 8 }], [0.5, { az: -44, el: 40, ext: 0.3, headYaw: 6, head: -4, lean: -2 }], [0.68, { az: -40, el: 40 }], [0.76, { az: -8, el: 44, ext: 0.24, head: 18, lean: 14 }]], { ...W, az: -8, el: 44, ext: 0.24, az2: 8, el2: 44, ext2: 0.24, head: 18, lean: 14, side: -4 });
// Hand on heart; the other one dabs an eye.
const heart = loop(BARE, 2, [[0.2, { headYaw: 18 }], [0.45, { headYaw: -18, az2: 6, el2: 46, ext2: 0.25 }], [0.55, { el2: 40 }], [0.65, { el2: 48 }], [0.8, { headYaw: 10 }]], { ...W, az: 20, el: -6, ext: 0.2, az2: 30, el2: 30, ext2: 0.3, head: 20, lean: 8, feet: 'together', headYaw: 0 });
// Both hands on its head, rocking from one foot to the other.
const headHold = loop(BARE, 0.9, [[0.25, { side: 12, hx: -0.08, headYaw: 14 }], [0.75, { side: -12, hx: 0.08, headYaw: -14 }]], { ...W, az: -46, el: 66, ext: 0.3, az2: 46, el2: 66, ext2: 0.3, lean: -8, head: -8, side: 0, hx: 0 });

// ---------- more reactions ----------
// It hit her: doubled up laughing, one finger pointing.
const gloat = p(1.2, [
  [0.12, { az: -80, el: -50, we: 0, az2: 4, el2: 6, ext2: 0.56, lean: -14, hy: 0.88, head: -20, feet: 'square' }], [0.26, { lean: 30, head: 10, hy: 0.76, az2: 2, el2: 2 }], [0.36, { lean: 16 }], [0.46, { lean: 34 }], [0.56, { lean: 18 }], [0.66, { lean: 34, az2: 10, el2: -40, ext2: 0.3 }], [0.78, { lean: 16 }], [0.88, { lean: 24 }]]);
// The swing missed and took it along: flat on its face, one leg up, then up again as if nothing had happened.
const trip = p(1.5, [
  [0.1, { lean: 40, az2: 30, el2: 30, ext2: 0.54, az: -40, el: 40, ext: 0.54, hy: 0.86, feet: [[0.12, 0.44, -0.4], [-0.14, 0.12, -0.05]] }], [0.18, { flip: 40, py: -0.18, feet: [[0.13, 0.5, -0.3], [-0.14, 0.5, -0.3]] }], [0.24, { flip: 82, py: -0.72, lean: 0, hy: 0.86, head: -30, az: -30, el: 80, ext: 0.54, we: 0, az2: 30, el2: 80, feet: [[0.14, 0.1, -0.1], [-0.14, 0.4, -0.5]] }],
  [0.3, { py: -0.66 }], [0.36, { py: -0.73, feet: [[0.14, 0.05, 0], [-0.14, 0.05, 0]] }], [0.5, { flip: 80, py: -0.64, hy: 0.86, lean: 0, head: -10, feet: [[0.14, 0.12, -0.04], [-0.14, 0.12, -0.04]] }], [0.6, { flip: 50, py: -0.2, hy: 0.72, feet: [[0.2, 0.4, -0.2], [-0.2, 0.4, -0.2]] }], [0.7, { flip: 0, py: 0, hy: 0.56, lean: 40, az: -40, el: -50, we: -10, az2: 50, el2: -56, feet: 'wide' }], [0.84, { hy: 0.86, lean: -4, headYaw: 40, head: 0, feet: 'square', az2: 60, el2: -50 }], [0.92, { headYaw: -40 }]]);
// The lead pawn: a stamp, and the sword says who.
const order = p(1.1, [
  [0.16, { az: -60, el: 80, ext: 0.54, wz: 0, we: 0, lean: -16, head: -10, hy: 0.92, az2: 80, el2: -50, feet: [[0.17, 0.07, 0], [-0.15, 0.5, 0.24]] }], [0.34, { el: 86 }], [0.46, { az: 0, el: 6, ext: 0.58, wz: 0, we: 0, lean: 24, hy: 0.72, feet: 'lungeR', az2: 120, el2: 0, ext2: 0.46 }], [0.78, { az: 0, el: 8, wz: 0, we: 0, lean: 26 }]]);

// ---------- the big ones ----------
// The rook scratches its back with the club, finds the spot, and is happy.
const rookScratch = act(ROOK, 2.2, [
  [0.14, { az: -30, el: 70, ext: 0.4, wz: 0, we: 60, lean: -8, hy: 0.86 }], [0.28, { az: -20, el: 88, ext: 0.42, we: 120, lean: -14, head: -10 }],
  [0.36, { el: 78, side: 8 }], [0.43, { el: 96, side: -4 }], [0.5, { el: 78, side: 8, head: -26 }], [0.57, { el: 96, side: -4 }], [0.64, { el: 78, side: 10 }], [0.71, { el: 94, side: 0, head: -30, hy: 0.8 }], [0.88, { az: -40, el: 10, we: 60, head: 0, lean: 8 }]]);
// The slam went in too deep. One heave, a second with a foot against it, and it comes out all at once.
const rookStuck = act(ROOK, 1.4, [
  [0.14, { az: 0, el: -36, ext: 0.54, wz: 0, we: -10, lean: 44, hy: 0.62, feet: 'deepL' }], [0.24, { ext: 0.55, lean: 20, hy: 0.6, hz: -0.14 }], [0.32, { lean: 42, hz: 0, head: 20 }], [0.42, { feet: [[0.24, 0.07, -0.4], [-0.16, 0.34, 0.6]] }], [0.52, { lean: 10, hz: -0.2, hy: 0.58, head: -20 }], [0.6, { lean: 4, hz: -0.24 }],
  [0.68, { az: 0, el: 84, ext: 0.5, we: 60, lean: -34, hz: -0.2, hy: 0.8, feet: [[0.24, 0.07, -0.5], [-0.24, 0.4, 0.2]] }], [0.78, { feet: 'wide', lean: -20, hz: -0.1 }], [0.9, { az: -40, el: 10, lean: 10, hz: 0 }]], { from: { ...ROOK.guard, az: 0, el: -36, ext: 0.54, wz: 0, we: -10, lean: 50, hy: 0.56, feet: 'deepL' } });
// The bishop puts its hat straight, inspects a sleeve, and flicks something off it.
const bishopHat = act(BISHOP, 1.8, [
  [0.16, { az2: 26, el2: 74, ext2: 0.4, head: 14, hy: 0.9 }], [0.26, { az2: 14, el2: 78, side: 4 }], [0.36, { az2: 30, el2: 72, side: -2, head: -8 }], [0.52, { az2: 30, el2: 10, ext2: 0.44, headYaw: 30, head: 14 }], [0.62, { az2: 26, el2: 6, ext2: 0.4 }], [0.68, { az2: 60, el2: 16, ext2: 0.54 }], [0.84, { headYaw: 0, head: -10, az2: 40, el2: -30 }]]);
// Missed me. One finger, three times, very slowly.
const bishopTut = act(BISHOP, 1.3, [
  [0.18, { az2: 10, el2: 40, ext2: 0.4, lean: -8, head: -6, hy: 0.92, hx: -0.05 }], [0.3, { az2: -16, headYaw: 12, side: 4 }], [0.42, { az2: 30, headYaw: -12, side: -4 }], [0.54, { az2: -16, headYaw: 12, side: 4 }], [0.66, { az2: 30, headYaw: -12, side: -4 }], [0.84, { az2: 60, el2: 0, ext2: 0.46, headYaw: 0, lean: 0 }]]);

export const FOE_ACTS = {
  pawn_towed: towed, pawn_hung: hung, pawn_holds: holds, pawn_empty: empty, pawn_fetch: fetchRun, pawn_pickUp: pickUp,
  quirk_showoff: showoff, quirk_lazy: lazy, quirk_hothead: hothead, quirk_dancer: dancer, quirk_polite: polite, quirk_clumsy: clumsy,
  quirk_watchClap: clap, quirk_watchPopcorn: popcorn, quirk_watchEyes: eyes, quirk_watchHeart: heart, quirk_watchHead: headHold,
  quirk_gloat: gloat, quirk_trip: trip, quirk_order: order, quirk_rookScratch: rookScratch, quirk_rookStuck: rookStuck, quirk_bishopHat: bishopHat, quirk_bishopTut: bishopTut
};
