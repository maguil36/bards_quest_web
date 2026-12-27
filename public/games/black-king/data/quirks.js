// quirks.js: each pawn gets one quirk at spawn (the one fewest living pawns have). A quirk gives it a show-off act,
// a reaction to her Abuse, and a few habits. Acts are short, only for show (sim/enemies/acts.js). Seconds and metres.
// act: [clip, time]. watch: the act when she starts an Abuse nearby. gloat: chance after a hit on her. cooldown and
// speed multiply its attack cooldowns and its walking speed. trip: chance after a melee swing that hit nothing.
export const QUIRKS = {
  showoff: { act: ['quirk_showoff', 1.8], watch: 'quirk_watchClap', gloat: 1, cooldown: 1, speed: 1 },
  lazy:    { act: ['quirk_lazy', 3.2], watch: 'quirk_watchPopcorn', gloat: 0, cooldown: 1.4, speed: 0.88 },
  hothead: { act: ['quirk_hothead', 1.4], watch: null, gloat: 0.3, cooldown: 0.7, speed: 1.08 },
  dancer:  { act: ['quirk_dancer', 2.4], watch: 'quirk_watchEyes', gloat: 0.6, cooldown: 1, speed: 1.12 },
  polite:  { act: ['quirk_polite', 1.5], watch: 'quirk_watchHeart', gloat: 0, cooldown: 1, speed: 1, bowFirst: true },
  clumsy:  { act: ['quirk_clumsy', 2.2], watch: 'quirk_watchHead', gloat: 0.2, cooldown: 1, speed: 1, trip: 0.35 }
};

// The lead pawn's quirk: no idle act, no factors. Its watch and gloat are its own.
export const ROYAL = { act: null, watch: 'quirk_watchHead', gloat: 0.6, cooldown: 1, speed: 1 };

export const ACTS = {
  every: [6, 11],          // s between idle acts
  first: [2, 8],           // s before the first idle act
  near: 4,                 // m: idle acts only between these distances from her
  far: 16,
  max: 2,                  // enemies showing an idle act at once
  quiet: 0.5,              // s: no idle act when it wants to attack this soon
  bowRange: 5,             // m: a polite pawn bows before its first attack this close
  gloat: ['quirk_gloat', 1.2],
  trip: ['quirk_trip', 1.5],
  order: ['quirk_order', 1.1],   // + the order's name: quirk_orderRush
  // An Abuse stops the fight: everyone looks on, each quirk in its own way (`watch`), the rest like this.
  watch: { pawn: 'quirk_watchHead', rook: 'rook_idle', bishop: 'bishop_idle' },
  watchLinger: [0.2, 0.7], // s they keep watching after it ends
  afterWatch: 0.9,         // s after an Abuse before anyone may attack again
  rook: { every: [9, 14], act: ['quirk_rookScratch', 2.2], minDist: 7, stuck: ['quirk_rookStuck', 1.4], stuckChance: 0.35 },
  bishop: { every: [9, 14], act: ['quirk_bishopHat', 1.8], minDist: 9, tut: ['quirk_bishopTut', 1.3], tutWindow: 1.5 }
};
