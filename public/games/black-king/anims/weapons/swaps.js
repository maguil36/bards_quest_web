// swaps.js: a weapon goes away (stow) and another comes out (draw). Any swap is the stow of the old one and then the draw of
// the new one. They play on her upper body only, over whatever her legs do (render/weaponSwap.js), so only the arms, the
// chest and the head matter here. `slot`: where her hand is when the weapon leaves it, which is also where the draw begins.
import { choreo } from '../choreo.js';
import { KITS } from './kits.js';

export const STOW = 0.22, DRAW = 0.28;   // s

// back: over the right shoulder. The other hand steadies her, or holds the strap.
const W = {
  // One flick gathers the lash, and the coil goes to her hip.
  whip: {
    slot: { az: -98, el: -60, ext: 0.42, wz: 20, we: -10, az2: 66, el2: -40, ext2: 0.42, side: 8, lean: 4 },
    stow: [[0.4, { az: -36, el: 22, ext: 0.44, wz: 30, we: 56, side: -2, lean: -2 }]],
    draw: [[0.3, { az: -104, el: 6, ext: 0.54, wz: -30, we: 20, lean: -4, side: 0 }], [0.6, { az: -30, el: 34, ext: 0.58, wz: 0, we: 10, lean: 8 }]]
  },
  // A half turn round the wrist, and the shaft lies across her back, blade up at the left.
  polearm: {
    slide: 1.15, len: 1.7,
    slot: { az: -122, el: 42, ext: 0.36, wz: 212, we: 14, az2: 50, el2: -36, ext2: 0.42, side: -6, lean: 6 },
    stow: [[0.45, { az: -78, el: 14, ext: 0.52, wz: 118, we: 50, lean: 0 }]],
    draw: [[0.35, { az: -84, el: 44, ext: 0.56, wz: 96, we: 30, lean: -4 }], [0.68, { az: -36, el: 4, ext: 0.52, wz: 40, we: -4, lean: 14 }]]
  },
  // Both spin once and go home at the small of her back.
  dualKnife: {
    slot: { az: -128, el: -52, ext: 0.4, wz: 214, we: 34, az2: 128, el2: -52, ext2: 0.4, wz2: -214, we2: 34, lean: 12 },
    stow: [[0.42, { az: -72, el: -14, ext: 0.48, wz: 100, we: 60, az2: 72, el2: -14, ext2: 0.48, wz2: -100, we2: 60, lean: 2 }]],
    draw: [[0.36, { az: -96, el: -6, ext: 0.54, wz: 40, we: 30, az2: 96, el2: -6, ext2: 0.54, wz2: -40, we2: 30, lean: 6 }], [0.64, { az: -16, el: 6, ext: 0.52, wz: 10, we: 10, az2: 20, el2: 18, ext2: 0.5, wz2: -10, we2: 10, lean: 20 }]]
  },
  // The tube tips up off her shoulder and hangs down her back; the free hand pulls the strap tight.
  rpg: {
    slot: { az: -116, el: 26, ext: 0.36, wz: 20, we: 62, az2: -10, el2: 6, ext2: 0.34, side: -5, lean: 8 },
    stow: [[0.45, { az: -70, el: 34, ext: 0.44, wz: 20, we: 40, az2: 20, el2: 16, ext2: 0.4, lean: 2 }]],
    draw: [[0.38, { az: -88, el: 46, ext: 0.48, wz: 30, we: 30, az2: 24, el2: 0, ext2: 0.44, lean: -4 }], [0.7, { az: -40, el: 20, ext: 0.4, wz: 32, we: -14, az2: 6, el2: 10, ext2: 0.48, lean: 10 }]]
  },
  // The bow turns in her left hand and goes over the left shoulder.
  bow: {
    slot: { az2: 122, el2: 44, ext2: 0.36, wz2: 50, we2: -30, cant2: 150, az: -40, el: -40, ext: 0.4, side: 6, lean: 6, yaw: 0 },
    stow: [[0.45, { az2: 74, el2: 22, ext2: 0.52, wz2: 10, we2: 0, cant2: 60, yaw: -10, lean: 0 }]],
    draw: [[0.36, { az2: 86, el2: 48, ext2: 0.54, wz2: 10, we2: -10, cant2: 60, lean: -4 }], [0.68, { az2: 24, el2: 8, ext2: 0.58, wz2: 0, we2: 0, cant2: -10, az: -10, el: 0, ext: 0.4, yaw: -30, lean: 8 }]]
  },
  // She hauls the ball in and over her shoulder: it takes her whole back. Out again it drags her forward.
  ballAndChain: {
    slot: { az: -116, el: 48, ext: 0.36, wz: 10, we: 66, az2: 60, el2: -30, ext2: 0.44, side: -10, lean: 14 },
    stow: [[0.42, { az: -44, el: 12, ext: 0.4, wz: 0, we: 60, lean: -10, side: 8 }]],
    stowBalls: [[0, 0.02, 0.5, 0.75], [0.35, -0.1, 1.15, 0.8], [0.68, -0.42, 1.75, 0.2], [1, -0.34, 1.35, -0.36]],
    draw: [[0.4, { az: -56, el: 62, ext: 0.56, wz: 20, we: 10, lean: -8, side: 0 }], [0.72, { az: -28, el: -16, ext: 0.52, wz: 10, we: -10, lean: 24, side: 6 }]],
    drawBalls: [[0, -0.34, 1.35, -0.36], [0.36, -0.42, 2.2, 0.1], [0.72, -0.1, 0.9, 1.15], [1, 0.02, 0.32, 0.95]]
  },
  // Up off the shoulder and down behind it. Out again, its head falls into the other hand.
  axe: {
    slide: 0.3, len: 0.6,
    slot: { az: -118, el: 48, ext: 0.36, wz: 30, we: 64, az2: 56, el2: -34, ext2: 0.42, side: -8, lean: 8 },
    stow: [[0.42, { az: -54, el: 36, ext: 0.5, wz: -10, we: 44, lean: -6, side: 2 }]],
    draw: [[0.4, { az: -58, el: 64, ext: 0.58, wz: 10, we: 12, az2: 30, el2: 10, ext2: 0.4, lean: -8, side: -2 }], [0.72, { az: -14, el: -4, ext: 0.5, wz: 0, we: -10, az2: 14, el2: -14, ext2: 0.46, lean: 18, side: 4 }]]
  },
  // Fists down at her sides. The stow claps the dust off her hands once; the draw cracks her knuckles, then the fists go up.
  hand: {
    slot: { az: -12, el: -84, ext: 0.4, az2: 12, el2: -84, ext2: 0.4, lean: 4 },
    stow: [[0.4, { az: -20, el: 16, ext: 0.4, az2: 20, el2: 16, ext2: 0.4 }], [0.6, { az: -4, el: 10, ext: 0.2, az2: 4, el2: 10, ext2: 0.2, lean: 6 }]],
    draw: [[0.3, { az: -6, el: 14, ext: 0.3, we: 60, az2: 6, el2: 14, ext2: 0.3, we2: 60, lean: 6 }], [0.56, { az: -6, el: 14, ext: 0.3, we: 80, wz: -20, az2: 6, el2: 14, ext2: 0.3, we2: 80, wz2: 20, lean: 12 }]]
  }
};

const path = (list) => list && list.map(([t, x, y, z]) => ({ t, ball: [x, y, z] }));

export const SWAP_CLIPS = {};
for (const [id, w] of Object.entries(W)) {
  const kit = { ...KITS[id], mode: KITS[id].mode === 'two' ? 'one' : KITS[id].mode, guard: { az2: 60, el2: -46, ext2: 0.4, ...KITS[id].guard } };
  if (w.len) kit.len = w.len;
  const put = (name, dur, keys, opts) => { const c = choreo(kit, dur, keys, opts); if (w.slide) c.slide = w.slide; SWAP_CLIPS[`${id}_${name}`] = c; };
  put('stow', STOW, w.stow, { end: w.slot, balls: path(w.stowBalls) });
  put('draw', DRAW, w.draw, { from: w.slot, balls: path(w.drawBalls) });
}
