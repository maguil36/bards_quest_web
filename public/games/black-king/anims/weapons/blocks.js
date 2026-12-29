// blocks.js: a blow on the guard (block, block2: they take turns) and the parry, drawn for each weapon. A block has weight: the
// blow lands, she sinks and slides back under it, then shoves it off, and is back in her guard. A parry has none: the blow is
// knocked out of the way and she ends in a pose. On small enemies the Abuse cuts in at `parryTime` (data/tuning.js), so the
// blow is turned aside within the first third. Each starts and ends in the guard of its weapon (carry.js).
import { choreo } from '../choreo.js';
import { pointAt } from '../fk.js';
import { KITS } from './kits.js';

const BLOCK = 0.44, PARRY = 0.62;
const HIP = { az2: 78, el2: -60, ext2: 0.31 };
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ball: f(i / n) }));
const path = (list) => list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));
// The lash or the ball where a hand of the same clip is.
const inHand = (make, up = 0) => { const c = make({ balls: () => ring(20, (u) => { const p = pointAt(c, 'hand.L', u); return [p[0], p[1] + up, p[2]]; }) }); return c; };
const BAT = { mode: 'two', len: 0.95, edge: 'up', lag: 0.03 };

export function blockClips(guards) {
  const out = {};
  const kit = (id, more) => ({ ...KITS[id], ...more, guard: { ...KITS[id].guard, ...guards[id] } });
  const put = (id, name, dur, keys, opts = {}, more) => { const c = choreo(kit(id, more), dur, keys, opts); if (opts.slide) c.slide = opts.slide; out[`${id}_${name}`] = c; return c; };

  // Whip. The lash pulled tight between both fists: the blow sinks into it and is flung back off. Then the same, upright at her side.
  inHand((o) => put('whip', 'block', BLOCK, [
    [0.12, { az: -58, el: 26, ext: 0.56, wz: 148, we: -26, az2: 58, el2: 26, ext2: 0.56, lean: 6, hy: 0.72, yaw: 0 }],
    [0.34, { az: -62, el: 8, ext: 0.46, wz: 152, we: -8, az2: 62, el2: 8, ext2: 0.46, lean: -8, hy: 0.6, hz: -0.16 }],
    [0.6, { az: -50, el: 24, ext: 0.57, wz: 140, we: -24, az2: 50, el2: 24, ext2: 0.57, lean: 18, hy: 0.82, hz: 0.04, feet: 'lungeR' }]], { ...o, taut: true }));
  inHand((o) => put('whip', 'block2', BLOCK, [
    [0.12, { az: 6, el: 58, ext: 0.52, wz: 10, we: -140, az2: 30, el2: -46, ext2: 0.44, lean: 6, hy: 0.76, yaw: 24, side: 6 }],
    [0.34, { az: 20, el: 48, ext: 0.44, wz: 10, we: -130, az2: 40, el2: -40, ext2: 0.38, lean: -4, hy: 0.64, hz: -0.14, yaw: 38, side: 12 }],
    [0.6, { az: -50, el: 50, ext: 0.54, wz: 60, we: -110, az2: 10, el2: -30, ext2: 0.5, lean: 16, hy: 0.8, hz: 0.04, yaw: -14, side: -6 }]], { ...o, taut: true }));
  // She lets it slide past, turns once on her heel, and the lash carries the blow away with it. Hand on hip.
  put('whip', 'parry', PARRY, [
    [0.1, { az: 24, el: 0, ext: 0.52, wz: 10, we: 10, lean: 14, yaw: 16, hy: 0.8, feet: 'lungeR' }],
    [0.26, { az: -40, el: 66, ext: 0.56, wz: -20, we: 10, turn: -150, lean: -8, hy: 0.93, feet: 'crossL', az2: 100, el2: 20, ext2: 0.52 }],
    [0.44, { az: -70, el: 40, turn: -330, lean: -4, side: 6, hy: 0.92, feet: 'crossR' }],
    [0.6, { az: -30, el: 74, ext: 0.56, wz: 0, we: 10, turn: -360, lean: -6, side: 9, hx: -0.04, hy: 0.9, head: -8, feet: 'readyR', ...HIP }], [0.86, { el: 70, side: 8, lean: -5 }]],
  { tip: [[0, 40, 1.1, 1.2], [0.1, 6, 1.3, 2.6], [0.26, -120, 2.4, 2.6], [0.42, -300, 2, 2.8], [0.6, -400, 2.9, 1.8], [0.86, -420, 1, 1.4], [1, -420, 0.6, 1.2]], taut: true });

  // Polearm. The butt goes into the floor and she puts her shoulder behind the shaft. Then the shaft held out flat above her.
  put('polearm', 'block', BLOCK, [
    [0.12, { az: 4, el: -4, ext: 0.42, wz: 0, we: 92, grip: 0.46, lean: 16, hy: 0.74, yaw: -34, side: -6 }],
    [0.34, { az: 2, el: -6, ext: 0.33, we: 98, lean: 8, hy: 0.66, hz: -0.18, yaw: -46, side: -12 }],
    [0.6, { az: 0, el: 6, ext: 0.56, wz: 10, we: 56, lean: 22, hy: 0.76, hz: 0.04, yaw: 10, side: 0, feet: 'deepL' }]], { slide: 0.22 });
  put('polearm', 'block2', BLOCK, [
    [0.12, { az: 0, el: 50, ext: 0.5, wz: 92, we: -48, grip: 0.62, lean: 2, hy: 0.74 }],
    [0.34, { az: 0, el: 30, ext: 0.38, wz: 90, we: -22, lean: -6, hy: 0.57, hz: -0.14, side: 5 }],
    [0.6, { az: 0, el: 52, ext: 0.57, wz: 88, we: -56, lean: 14, hy: 0.86, hz: 0.04, side: 0, feet: 'deepL' }]], { slide: 1.0 }, { edge: 'up' });
  // The shaft knocks it up, goes round once over her head, and stops with the blade in its face.
  put('polearm', 'parry', PARRY, [
    [0.1, { az: -6, el: 10, ext: 0.5, wz: 96, we: 0, lean: 16, yaw: 14, hy: 0.76, az2: 30, el2: 10, ext2: 0.44 }],
    [0.25, { az: -20, el: 76, ext: 0.56, wz: 230, we: -72, lean: -8, yaw: -10, side: 6, hy: 0.94, az2: 84, el2: 20, ext2: 0.52, feet: 'ready' }],
    [0.42, { az: -30, el: 70, ext: 0.56, wz: 390, we: -66, lean: 0, yaw: -20, side: 0, hy: 0.9 }],
    [0.6, { az: -54, el: -8, ext: 0.5, wz: 416, we: 16, lean: 14, yaw: -24, hy: 0.72, feet: 'lungeL', az2: 30, el2: 14, ext2: 0.48 }], [0.86, { ext: 0.52, hy: 0.71 }]],
  { slide: 0.9, end: { wz: 444, az: 0 } }, { mode: 'one' });

  // Knives. Both blades crossed over her head like scissors, which then open. Then both stacked at her side.
  put('dualKnife', 'block', BLOCK, [
    [0.12, { az: 14, el: 44, ext: 0.48, wz: 34, we: 14, az2: -14, el2: 44, ext2: 0.5, wz2: -34, we2: 14, lean: 4, hy: 0.76 }],
    [0.34, { az: 16, el: 24, ext: 0.35, az2: -16, el2: 24, ext2: 0.37, lean: -8, hy: 0.58, hz: -0.14 }],
    [0.6, { az: -72, el: 14, ext: 0.56, wz: -6, we: 0, az2: 72, el2: 14, ext2: 0.56, wz2: 6, we2: 0, lean: 24, hy: 0.78, hz: 0.04, feet: 'lungeL' }]]);
  put('dualKnife', 'block2', BLOCK, [
    [0.12, { az: 34, el: 22, ext: 0.44, wz: -10, we: 56, az2: 64, el2: 2, ext2: 0.44, wz2: -10, we2: 70, lean: 8, hy: 0.74, yaw: 20, side: 8 }],
    [0.34, { az: 40, el: 14, ext: 0.36, az2: 70, el2: -6, ext2: 0.36, lean: 0, hy: 0.62, hz: -0.12, yaw: 36, side: 16 }],
    [0.6, { az: -40, el: 0, ext: 0.57, wz: 0, we: 0, az2: 20, el2: 0, ext2: 0.5, wz2: -20, we2: 10, lean: 20, hy: 0.74, hz: 0.04, yaw: -26, side: -8, feet: 'lungeR' }]]);
  // One blade lifts it, a pirouette carries both past, and the first one stops at its throat.
  put('dualKnife', 'parry', PARRY, [
    [0.1, { az: -30, el: 24, ext: 0.54, wz: -10, we: 30, az2: -14, el2: 6, ext2: 0.44, lean: 10, yaw: 20, hy: 0.8, feet: 'lungeR' }],
    [0.26, { az: -92, el: 40, ext: 0.56, wz: 0, we: 6, az2: 92, el2: 40, ext2: 0.56, wz2: 0, we2: 6, turn: 160, lean: -8, yaw: 0, hy: 0.94, feet: 'crossL' }],
    [0.42, { az: -92, el: 16, az2: 96, el2: 20, turn: 330, lean: 0, hy: 0.9, feet: 'crossR' }],
    [0.58, { az: -4, el: 12, ext: 0.58, wz: 4, we: -2, az2: 128, el2: 36, ext2: 0.54, wz2: -30, we2: 20, turn: 360, lean: 18, hy: 0.68, feet: 'lungeR' }], [0.86, { hy: 0.67, el: 13 }]]);

  // Rocket launcher. The tube on end as a door, with her shoulder against it. Then as a beam across both hands.
  put('rpg', 'block', BLOCK, [
    [0.12, { az: -4, el: -10, ext: 0.36, wz: 0, we: 98, az2: 16, el2: 26, ext2: 0.4, lean: 22, hy: 0.7, yaw: -22 }],
    [0.34, { ext: 0.32, el: -6, ext2: 0.36, lean: 2, hy: 0.58, hz: -0.2, yaw: -34, side: -8 }],
    [0.6, { ext: 0.54, el: 2, we: 86, el2: 34, ext2: 0.55, lean: 22, hy: 0.74, hz: 0.05, yaw: 0, side: 0, feet: 'deepL' }]]);
  put('rpg', 'block2', BLOCK, [
    [0.12, { az: -46, el: 44, ext: 0.5, wz: 136, we: -44, az2: 44, el2: 42, ext2: 0.52, lean: 4, hy: 0.76 }],
    [0.34, { az: -48, el: 26, ext: 0.42, wz: 138, we: -20, az2: 46, el2: 24, ext2: 0.44, lean: -6, hy: 0.56, hz: -0.12, side: -4 }],
    [0.6, { az: -40, el: 50, ext: 0.57, wz: 130, we: -52, az2: 38, el2: 50, ext2: 0.57, lean: 12, hy: 0.86, hz: 0.03, side: 0, feet: 'deepL' }]]);
  // An uppercut with the tube, and it drops onto her shoulder.
  put('rpg', 'parry', PARRY, [
    [0.1, { az: -10, el: -30, ext: 0.5, wz: 0, we: 14, grip: 0.24, lean: 22, yaw: -10, hy: 0.66 }],
    [0.26, { az: 14, el: 44, ext: 0.56, wz: 6, we: 40, lean: -10, yaw: 14, hy: 0.94, feet: 'ready' }],
    [0.42, { az: 20, el: 70, ext: 0.5, we: 60, lean: -14, hy: 0.93 }],
    [0.62, { az: -44, el: 28, ext: 0.32, wz: 40, we: -4, lean: -2, yaw: -8, side: -4, hy: 0.88, head: -8 }], [0.86, { hy: 0.87, el: 27 }]], {}, BAT);

  // Bow. The stave upright, her forearm behind it. Then flat over her head on both hands.
  put('bow', 'block', BLOCK, [
    [0.12, { az2: 0, el2: 6, ext2: 0.48, wz2: 0, we2: 0, cant2: 0, az: 16, el: -14, ext: 0.4, yaw: -20, lean: 12, hy: 0.72 }],
    [0.34, { ext2: 0.36, el2: 2, az: 20, ext: 0.32, yaw: -36, lean: -4, side: 6, hy: 0.62, hz: -0.18 }],
    [0.6, { ext2: 0.58, el2: 8, az: -20, el: 0, ext: 0.36, yaw: -10, lean: 20, side: 0, hy: 0.74, hz: 0.04, feet: 'deepL' }]]);
  put('bow', 'block2', BLOCK, [
    [0.12, { az2: 16, el2: 50, ext2: 0.5, wz2: -16, we2: -40, cant2: 90, az: -30, el: 48, ext: 0.48, yaw: 0, lean: 4, hy: 0.76 }],
    [0.34, { el2: 28, ext2: 0.4, we2: -20, az: -32, el: 26, ext: 0.4, lean: -6, hy: 0.57, hz: -0.12 }],
    [0.6, { el2: 54, ext2: 0.57, we2: -46, cant2: 90, az: -30, el: 52, ext: 0.55, lean: 14, hy: 0.86, hz: 0.03, feet: 'deepL' }]]);
  // The bow turns once round her fist and takes the blow with it, and there is an arrow on the string as it stops.
  put('bow', 'parry', PARRY, [
    [0.1, { az2: 0, el2: 10, ext2: 0.56, wz2: 10, cant2: 60, lean: 14, yaw: -6, hy: 0.76 }],
    [0.28, { az2: 44, el2: 44, ext2: 0.56, wz2: 0, cant2: 220, lean: -8, yaw: 10, side: -5, hy: 0.92, az: -80, el: 0, ext: 0.48, feet: 'ready' }],
    [0.44, { az2: 10, el2: 10, ext2: 0.54, cant2: 350, lean: 0, yaw: -30, side: 0, hy: 0.84, az: -14, el: 10, ext: 0.4 }],
    [0.62, { az2: 0, el2: 4, ext2: 0.6, wz2: 0, cant2: 354, az: -40, el: 16, ext: 0.24, elbow: 0.5, yaw: -56, lean: 2, hy: 0.76, feet: 'lungeL' }], [0.88, { ext: 0.23 }]],
  { nock: [[0.48, 0.92]], end: { cant2: 330 } });

  // Ball and chain. The blow rings on the ball and she bumps it back. Then low, down behind it.
  put('ballAndChain', 'block', BLOCK, [
    [0.12, { lean: 22, hy: 0.7, ext: 0.38, el: 26 }], [0.34, { lean: -4, hy: 0.62, hz: -0.22, ext: 0.34, el: 30, side: 5 }],
    [0.6, { lean: 26, hy: 0.76, hz: 0.06, ext: 0.44, el: 20, side: 0, feet: 'lungeL' }]],
  { balls: path([[0, 0.02, 1.02, 0.82], [0.12, 0.02, 1.04, 0.74], [0.34, 0.02, 1.0, 0.5], [0.6, 0.02, 1.1, 1.3], [0.82, 0.02, 1.0, 0.9], [1, 0.02, 1.02, 0.82]]) });
  put('ballAndChain', 'block2', BLOCK, [
    [0.14, { lean: 22, hy: 0.58, el: 44, ext: 0.46, feet: 'kneelR' }], [0.36, { lean: 26, hy: 0.5, hz: -0.1, el: 48, ext: 0.42, feet: 'kneelR' }],
    [0.64, { lean: 4, hy: 0.8, hz: 0.02, el: 40, ext: 0.5, feet: 'lungeL' }]],
  { balls: path([[0, 0.02, 1.02, 0.82], [0.14, 0.02, 0.98, 0.72], [0.36, 0.02, 0.76, 0.66], [0.62, 0.02, 1.5, 1.05], [0.84, 0.02, 1.05, 0.86], [1, 0.02, 1.02, 0.82]]) });
  // The ball goes round her once on a short chain, takes the blow with it, and she catches it on one palm.
  {
    const keys = [
      [0.1, { az: 0, el: 24, ext: 0.5, wz: 20, we: 20, lean: 12, yaw: 14, hy: 0.78 }],
      [0.26, { az: -30, el: 80, ext: 0.52, wz: 0, we: 10, lean: -8, yaw: -10, hy: 0.92, feet: 'ready', az2: 70, el2: 0, ext2: 0.5 }],
      [0.44, { az: -50, el: 70, ext: 0.5, yaw: 6, lean: -4, side: 5, az2: 34, el2: 20, ext2: 0.5 }],
      [0.6, { az: -70, el: -50, ext: 0.42, wz: 60, we: 60, yaw: 10, lean: -4, side: -7, hy: 0.87, head: -8, az2: 40, el2: 12, ext2: 0.5, feet: 'readyR' }], [0.88, { el2: 13, side: -6 }]];
    const c = choreo(kit('ballAndChain', { mode: 'one' }), PARRY, keys, { balls: () => {
      const orbit = [[0, 0.02, 1.02, 0.82], [0.1, -0.2, 1.25, 1.35], [0.22, 1.1, 1.7, 0.9], [0.32, 0.7, 2.3, -0.7], [0.42, -0.9, 2.4, -0.3], [0.5, -0.4, 2.3, 0.8]];
      return [...path(orbit), ...[0.6, 0.68, 0.76, 0.84, 0.9].map((u) => { const p = pointAt(c, 'hand.L', u); return { t: u, ball: [p[0], p[1] + 0.34, p[2] + 0.02] }; }), ...path([[1, 0.02, 1.02, 0.82]])];
    } });
    out.ballAndChain_parry = c;
  }

  // Axe. The flat of the head is the shield, one hand behind it. Then the haft across, over her head.
  put('axe', 'block', BLOCK, [
    [0.12, { az: -2, el: -2, ext: 0.4, wz: 0, we: 84, cant: 90, grip: 0.62, lean: 16, hy: 0.72, yaw: -26, side: -4 }],
    [0.34, { ext: 0.32, el: -4, we: 92, lean: 0, hy: 0.62, hz: -0.18, yaw: -40, side: -10 }],
    [0.6, { ext: 0.56, el: 4, we: 62, lean: 24, hy: 0.74, hz: 0.05, yaw: 4, side: 0, feet: 'deepL' }]], { slide: 0.1 });
  put('axe', 'block2', BLOCK, [
    [0.12, { az: 0, el: 46, ext: 0.5, wz: 90, we: -46, grip: 0.56, lean: 4, hy: 0.76 }],
    [0.34, { el: 26, ext: 0.38, we: -20, lean: -6, hy: 0.56, hz: -0.14, side: -5 }],
    [0.6, { el: 48, ext: 0.57, we: -52, lean: 16, hy: 0.86, hz: 0.04, side: 0, feet: 'deepL' }]], { slide: 0.12 }, { edge: 'up' });
  // The beard hooks the blow and tears it down past her, and the axe goes up onto her shoulder.
  put('axe', 'parry', PARRY, [
    [0.1, { az: 12, el: 38, ext: 0.56, wz: 0, we: 14, lean: 8, yaw: 12, hy: 0.84, az2: 50, el2: 10, ext2: 0.46 }],
    [0.26, { az: -56, el: -48, ext: 0.48, wz: 20, we: 14, lean: 30, yaw: -26, side: -8, hy: 0.62, az2: 90, el2: 10, ext2: 0.5, feet: 'lungeL' }],
    [0.42, { az: -90, el: -6, ext: 0.5, wz: -20, we: 50, lean: 6, yaw: -20, side: 0, hy: 0.8 }],
    [0.6, { az: -46, el: 2, ext: 0.32, wz: -92, we: 46, lean: -4, yaw: -8, side: -5, hy: 0.89, head: -8, feet: 'readyR', ...HIP }], [0.88, { hy: 0.88 }]], { end: { az2: 40, el2: -10, ext2: 0.4 } }, { mode: 'one' });

  // Hand. Forearms together in front of her face: the blow shoves her back, and she shakes the hand after it.
  put('hand', 'block', BLOCK, [
    [0.12, { az: -10, el: 30, ext: 0.36, we: 60, az2: 10, el2: 30, ext2: 0.36, we2: 60, lean: 6, hy: 0.82 }],
    [0.34, { az: -8, el: 26, ext: 0.3, az2: 8, el2: 26, ext2: 0.3, lean: -12, hy: 0.62, hz: -0.22, head: -6 }],
    [0.6, { az: -8, el: 22, ext: 0.38, az2: 8, el2: 22, ext2: 0.38, lean: -12, hy: 0.7, hz: -0.1, feet: [[0.15, 0.07, -0.22], [-0.17, 0.07, -0.42]] }],
    [0.72, { we: 110, wz: 30, lean: -8 }], [0.82, { we: 70, wz: -10 }], [0.92, { we: 110, wz: 30, lean: -4, hy: 0.78 }]]);
  // Ducks behind crossed arms, one knee nearly on the floor.
  put('hand', 'block2', BLOCK, [
    [0.12, { az: -6, el: 40, ext: 0.44, we: 40, az2: 6, el2: 40, ext2: 0.44, we2: 40, lean: 6, hy: 0.78 }],
    [0.34, { az: 22, el: 36, ext: 0.36, we: 60, az2: -22, el2: 36, ext2: 0.36, we2: 60, lean: 20, hy: 0.6, hz: 0.04, yaw: 20, feet: 'deepL' }],
    [0.6, { az: 22, el: 36, ext: 0.38, we: 60, az2: -22, el2: 36, ext2: 0.38, we2: 60, lean: 22, hy: 0.56, hz: 0.04, feet: 'kneelR' }]]);
  // The palm of the left hand slaps the blow aside, she turns once, and beckons while the other hand goes behind her back.
  put('hand', 'parry', PARRY, [
    [0.1, { az2: 30, el2: 10, ext2: 0.44, we2: 50, az: -20, el: 20, ext: 0.4, we: 40, lean: 12, yaw: 10, hy: 0.8, feet: 'lungeL' }],
    [0.36, { az2: -26, el2: 10, ext2: 0.58, we2: 0, lean: 22, yaw: -14, hy: 0.76 }],
    [0.5, { turn: 180, az2: -10, el2: 16, ext2: 0.5, lean: 4, yaw: 0, hy: 0.8, feet: 'ready' }],
    [0.72, { turn: 300, az: -160, el: -52, ext: 0.3, we: 0, az2: 40, el2: 30, ext2: 0.5, we2: 30, lean: 0, hy: 0.84 }],
    [0.86, { turn: 360, az: -160, el: -52, ext: 0.3, az2: 40, el2: 36, ext2: 0.46, we2: 40, lean: 2 }]]);
  return out;
}
