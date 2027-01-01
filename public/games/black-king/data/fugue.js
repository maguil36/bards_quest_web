// fugue.js: how each weapon ends Fury Fugue (sim/motifs/fugueEndings.js). Seconds, metres; [a, b] is a shortest and a longest.
// The bow, the launcher and bare hands have no ending of their own: they borrow the whip.
export const FUGUE_KINDS = { whip: 'whip', polearm: 'polearm', dualKnife: 'dualKnife', ballAndChain: 'ballAndChain', axe: 'axe' };
export const FUGUE_OTHER = 'whip';

export const FUGUE = {
  // She catches the nearest one, swings it round her into each of the others so that they land on one heap, and brings it down
  // on top. One low lash rips the heap off the floor, a storm of them takes it to pieces in the air, and after a moment with
  // the whip drawn all the way back she cracks it once, through everybody.
  // step: from one blow to the next, sharing `whack` between them. lap: a first turn with nobody in the way, for a small crowd.
  // ahead: how far off the heap is. rip: s until it leaves the floor. rise, sky: how long and how high it goes up. ring, ringHigh:
  // how wide and high they hang there. storm, lashes, faster: that many lashes in that time, sooner and sooner after each other
  // (1 is even). jolt: how far a lash throws the one it hits. freeze: s from the crack until they burst, slow and slowFor: the world's speed then.
  whip: {
    grab: 0.26, lash: 0.5, lap: 0.45, step: [0.14, 0.4], whack: 1.6, reach: [2.6, 9], high: 1.3, toss: 0.5, tossHigh: 2.6,
    slam: 0.5, slamHigh: 5, ahead: 4.8, rip: 0.32, rise: 0.5, sky: 7, ring: 1.9, ringHigh: 2.6, storm: 1.45, lashes: 13, faster: 1.55, jolt: 0.7,
    hush: 0.62, freeze: 0.07, slow: 0.22, slowFor: 0.12, turn: 0.4, after: 1.1, away: 11, up: 5
  },
  // The polearm goes round over her head and lifts her off the floor. Everybody is drawn into the wind, hit on every turn,
  // and thrown out of it. The shaft never stops: whirl turns a second. slow, slowFor: the world's speed as they fly off, and for
  // how many of its seconds.
  polearm: { raise: 0.4, draw: 0.6, spin: 2.1, rise: 1.5, orbit: [2.3, 3.1], high: [0.5, 2.3], turns: 4, hits: 5, away: 15, up: 7, land: 0.6, after: 1.4, whirl: 3.2, slow: 0.4, slowFor: 0.18 },
  // From one to the next, a cut each, and nobody falls until she has turned her back on them.
  dualKnife: { crouch: 0.3, hop: [0.17, 0.4], all: 2.4, least: 3, past: 1, high: 1, flip: 0.55, flipHigh: 2.6, flipAway: 4.2, hold: 0.65, fall: 1.15, slow: 0.3 },
  // Two turns: the near half on the first, the far half on the second, with the chain let out. Then over her head and down.
  ballAndChain: { wind: 0.5, laps: [0.85, 0.75], reach: [2.2, 11], high: 1, away: 13, up: 5.5, smash: 0.6, smashHigh: 5.2, ahead: 3.4, quake: 5, after: 1, slow: 0.4 },
  // It flies by itself, through each of them, while she turns her back and holds out her hand for it.
  axe: { throw: 0.36, speed: 24, leg: [0.14, 0.42], all: 2.8, least: 5, high: 1.1, back: 0.42, away: 8, up: 5, spin: 26, after: 1, slow: 0.35 }
};
