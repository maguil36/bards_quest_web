// kits.js: how she holds each weapon. `guard` is the pose every clip of that weapon starts from and returns to.
export const KITS = {
  // Loose and mocking: weight on one hip, the coil hanging from a low hand.
  whip: { mode: 'one', lag: 0.03, guard: { az: -48, el: -42, ext: 0.42, wz: 40, we: 20, az2: 58, el2: -52, ext2: 0.36, yaw: 14, side: 5, lean: 2, hx: -0.03, hy: 0.87, feet: 'readyR' } },
  // Low and wide, the shaft level at the hip, the blade already pointing at someone.
  polearm: { mode: 'two', len: 2.75, lag: 0.02, guard: { az: -52, el: -34, ext: 0.34, wz: 62, we: 40, grip: 0.42, yaw: -14, lean: 9, hy: 0.8, feet: 'lungeL' } },
  // Coiled forward on her toes, one blade high, one low.
  dualKnife: { mode: 'dual', len: 0.62, lag: 0.02, guard: { az: -22, el: -28, ext: 0.4, wz: 30, we: 34, az2: 26, el2: 2, ext2: 0.4, wz2: -44, we2: 30, yaw: -10, lean: 20, hy: 0.76, feet: 'ready' } },
  // The tube across her right shoulder, the free hand loose: she is not worried.
  rpg: { mode: 'one', len: 0.95, edge: 'up', lag: 0.02, follow: 0.4, guard: { az: -46, el: 26, ext: 0.3, wz: 40, we: -8, az2: 62, el2: -46, ext2: 0.4, yaw: -8, side: -4, lean: 0, hx: 0.03, hy: 0.87, feet: 'ready' } },
  // Side on, the bow low in the left hand, the right hand near the string. az2.. is the bow, az.. the string hand.
  bow: { mode: 'dual', edge: 'up', lag: 0.02, follow: 0, guard: { az: -20, el: -40, ext: 0.3, wz: 0, we: 20, az2: 24, el2: -32, ext2: 0.46, wz2: -10, we2: 14, cant2: -24, yaw: -34, lean: 3, hy: 0.87, feet: 'ready' } },
  // Dragged down by the weight, leaning away from it.
  ballAndChain: { mode: 'two', lag: 0.03, guard: { az: -34, el: -30, ext: 0.36, wz: 20, we: 24, grip: 0.18, yaw: -12, lean: 12, side: 7, hy: 0.78, feet: 'wide' } },
  // The haft over the right shoulder, feet planted.
  axe: { mode: 'two', len: 0.8, lag: 0.025, guard: { az: -48, el: -6, ext: 0.33, wz: -92, we: 48, grip: 0.3, yaw: -12, lean: 2, side: -3, hy: 0.83, feet: 'wide' } },
  // Fists up, left foot first, chin down. `we`, `we2`: her fists follow her forearms.
  hand: { mode: 'dual', lag: 0.012, guard: { az: -16, el: 6, ext: 0.32, wz: 8, we: 52, az2: 16, el2: 10, ext2: 0.42, wz2: -8, we2: 46, yaw: -22, lean: 12, hy: 0.81, feet: 'ready' } }
};
