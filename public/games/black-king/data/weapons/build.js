// build.js: turns a compact move table into move objects. Row: [startup, active, recovery, damage, reach, arc, knock, lift,
// lunge, hitstop, extras]. Seconds, metres, degrees, m/s. Extras (all optional):
//   next: { light, heavy, lightLate, heavyLate } the move each press leads to. "Late" = pressed after the weapon's beat
//   targets: how many enemies one use may damage. Default 1: only the polearm sets more
//   opens: 'pulled' | 'launched' | 'dazed' | 'flung', the opening it leaves (data/links.js); daze: seconds of daze
//   charge: { min, full, mult, aim }: hold to charge. Below `min` nothing fires; damage is x1 at min, x`mult` at full
//   heavyDrift: the same for a heavy in zero gravity. tow: seconds the whip keeps hold of it; hook: it reaches for one in
//   the air; sling: m/s it throws the one it holds; disarm: takes its weapon (sim/tow.js, sim/enemies/disarmed.js)
//   hits, grab ('pull' | 'throw'), breaksBlock, shieldCost, shot, hop: [back m/s, up m/s] (moves her as it lands), combo: id
export const makeMoves = (id, rows) => Object.fromEntries(Object.entries(rows).map(([key, r]) => {
  const [startup, active, recovery, damage, reach, arc, knock, lift, lunge, hitstop, extras = {}] = r;
  return [key, { clip: `${id}_${key}`, startup, active, recovery, damage, reach, arc, knock, lift, lunge, hitstop, targets: 1, next: {}, ...extras }];
}));
