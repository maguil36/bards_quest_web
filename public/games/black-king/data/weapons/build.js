// build.js: turns a compact move table into move objects. Row: [startup, active, recovery, damage, reach, arc, knock, lift,
// lunge, hitstop, extras]. Seconds, metres, degrees, m/s. Extras (all optional):
//   next: { light, heavy, lightLate, heavyLate } the move each press leads to. "Late" = pressed after the weapon's beat
//   targets: how many enemies one use may damage. Default 1: only the polearm sets more
//   opens: 'pulled' | 'launched' | 'dazed' | 'flung', the opening it leaves (data/links.js); daze: seconds of daze
//   charge: { min, full, mult, aim }: hold to charge. Below `min` nothing fires; damage is x1 at min, x`mult` at full
//   heavyDrift: the same for a heavy in zero gravity. tow: seconds the whip keeps hold of it; hook: it reaches for one in
//   the air; sling: m/s it throws the one it holds; disarm: takes its weapon (sim/tow.js, sim/enemies/disarmed.js)
//   paced: the clip's contact part (t 0.35 to 0.5) lasts the whole active phase; else it plays as the blow lands.
//     Until its blows are done a small enemy can hurt her but not stop it (a rook or a bishop can)
//   carry: the one it hits goes along on the weapon; fuse: it is left holding a rocket (both: sim/carry.js)
//   fly: a flying attack: the lunge also takes her up or down to her target. rise: she goes up with a launched enemy (`hop` too)
//   wound: 'legs' | 'arms' | 'armor', what the axe cuts (sim/feller.js)
//   quake: r m: on its first active step every small enemy within r of the point 1.6 m ahead of her is shoved (feller.js)
//   bowl: n: a thrown enemy hits each one it flies into for n x the weapon's damage factor (combat.js updateThrown)
//   start.sprintHeavy: the move a heavy out of a sprint makes (combat.js startKey), else start.sprint
//   throw: the weapon leaves her hand and stays where it lands (sim/throwAxe.js). hold: the move this one turns into when its
//     button is still held as the blow is due (MOVES.holdFor)
//   charge.bonus: { glint, over, mult, count, combo }: let go within `glint` s after it is full, or `over` s past that: x mult
//     damage, `count` shots, its own combo. charge.slide: s she slides on out of a sprint while she draws
//   drive: m/s she keeps going through the blow (in zero gravity where she looks). cling: she holds on to the one she hits
//   near: m from the target's body she goes for, so that a knee or an elbow touches it (also for a whole weapon). fling: a slam
//     sends the enemies up with it (lift is her own way down)
//   gather: everyone hit is dragged to her. grows: its reach runs out over the blow, from nothing to `reach`
//   vsBig: damage factor on a rook or a bishop, instead of the weapon's own
//   squash: 0..1, how flat the blow presses it for a moment (render only)
//   hits, grab ('pull' | 'throw'), breaksBlock (a shield breaks), shield ('take' | 'break' | 'split' | points; sim/shield.js:
//   the move's own value, else the weapon's `shield`), shot (its fields: bow.js), hop: [back m/s, up m/s] (moves her as it lands), combo: id
export const makeMoves = (id, rows) => Object.fromEntries(Object.entries(rows).map(([key, r]) => {
  const [startup, active, recovery, damage, reach, arc, knock, lift, lunge, hitstop, extras = {}] = r;
  return [key, { clip: `${id}_${key}`, startup, active, recovery, damage, reach, arc, knock, lift, lunge, hitstop, targets: 1, next: {}, ...extras }];
}));
