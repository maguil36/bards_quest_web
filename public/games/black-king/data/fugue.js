// fugue.js: how each weapon ends Fury Fugue (sim/motifs/fugueEndings.js). Seconds, metres; [a, b] is a shortest and a longest.
// The bow, the launcher and bare hands have no ending of their own: they borrow the whip.
export const FUGUE_KINDS = { whip: 'whip', polearm: 'polearm', dualKnife: 'dualKnife', ballAndChain: 'ballAndChain', axe: 'axe' };
export const FUGUE_OTHER = 'whip';

export const FUGUE = {
  // She catches the nearest one, swings it round her into each of the others so that they land on one heap, brings it down
  // on top, ropes the heap together and pulls until it bursts.
  // step: from one blow to the next, sharing `whack` between them. lap: a first turn with nobody in the way, for a small crowd.
  // ahead: how far off the heap is. tight: how much of its width is left at the end of the squeeze.
  whip: {
    grab: 0.26, lash: 0.5, lap: 0.45, step: [0.17, 0.42], whack: 2, reach: [2.6, 9], high: 1.3, toss: 0.55, tossHigh: 2.6,
    slam: 0.55, slamHigh: 5, coil: 0.7, squeeze: 1.1, tight: 0.5, pop: 1.25, ahead: 4.8, slow: 0.35
  },
  // The polearm goes round over her head and lifts her off the floor. Everybody is drawn into the wind, hit on every turn,
  // and thrown out of it.
  polearm: { raise: 0.4, draw: 0.6, spin: 2.1, rise: 1.5, orbit: [2.3, 3.1], high: [0.5, 2.3], turns: 4, hits: 5, away: 15, up: 7, land: 0.6, after: 1.2, slow: 0.22 },
  // From one to the next, a cut each, and nobody falls until she has turned her back on them.
  dualKnife: { crouch: 0.3, hop: [0.17, 0.4], all: 2.4, least: 3, past: 1, high: 1, flip: 0.55, flipHigh: 2.6, flipAway: 4.2, hold: 0.65, fall: 1.15, slow: 0.3 },
  // Two turns: the near half on the first, the far half on the second, with the chain let out. Then over her head and down.
  ballAndChain: { wind: 0.5, laps: [0.85, 0.75], reach: [2.2, 11], high: 1, away: 13, up: 5.5, smash: 0.6, smashHigh: 5.2, ahead: 3.4, quake: 5, after: 1, slow: 0.4 },
  // It flies by itself, through each of them, while she turns her back and holds out her hand for it.
  axe: { throw: 0.36, speed: 24, leg: [0.14, 0.42], all: 2.8, least: 5, high: 1.1, back: 0.42, away: 8, up: 5, spin: 26, after: 1, slow: 0.35 }
};
