// links.js: what combos into what across weapons (Alternate). A move with `opens` leaves an opening on the enemy it hits.
// Swap, then land any hit of a weapon that cashes that opening while it lasts: a Link, with extra damage and Rage.
export const LINK = { time: 1.6, damage: 1.5, rage: 4 };   // s the opening lasts, damage factor, Rage gained
export const OPENINGS = {
  pulled: { label: 'PULLED IN', how: 'dragged to your feet' },
  launched: { label: 'LAUNCHED', how: 'knocked into the air' },
  dazed: { label: 'DAZED', how: 'staggering on the spot' },
  flung: { label: 'FLUNG', how: 'sent flying away' }
};
// LINKS[weapon][opening] = the Link's name. A pair that is missing gives nothing.
export const LINKS = {
  whip: { flung: 'Leash Law', launched: 'Reel Down' },
  polearm: { dazed: 'Vault Kick', pulled: 'Step Aside' },
  dualKnife: { launched: 'Sky Shred', pulled: 'Welcome Hug' },
  rpg: { flung: 'Special Delivery', dazed: 'Sitting Duck' },
  bow: { launched: 'Skeet Season', flung: 'Long Goodbye' },
  ballAndChain: { dazed: 'Lights Out', pulled: 'Meet the Anchor' },
  axe: { pulled: 'Chopping Block', dazed: 'Tree Surgeon' }
};
