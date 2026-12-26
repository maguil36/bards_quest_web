// fraymotifs.js: the five fraymotifs and the Extend button. Numbers only; the behaviour lives in sim/motifs/.
// The order here is the order of motif1..motif5. Spec: docs/game-black-king.md section 7.

// Countdown length when neither the data nor the page sets one. The page reports each track's length in world.motifDurations.
export const DEFAULT_DURATION = 30;

// duration: null means "the track's length" (world.motifDurations, else DEFAULT_DURATION). A number overrides it.
// goal: what the condition needs (Abuses, damage, dodges, weapons, depending on the motif).
export const FRAYMOTIFS = {
  'fury-fugue': { name: 'Fury Fugue', duration: null, goal: 5 },
  'tempest-tonic': { name: 'Tempest Tonic', duration: null, goal: 1, lastWindow: 5, slow: 0.2, endingTime: 10 },
  'vengeful-vibrato': { name: 'Vengeful Vibrato', duration: null, goal: 150 },
  'raucous-ritardando': { name: 'Raucous Ritardando', duration: null, goal: 600 },
  'discordant-crescendo': { name: 'Discordant Crescendo', duration: null, goal: 7 }
};

// Extend: costs Rage, adds seconds to the countdown, or to the ending once it has begun.
export const EXTEND = { cost: 25, countdown: 5, ending: 3 };
