// taunts.js: the taunts Antagonize picks from. Seconds each one lasts. Clips: anims/weapons/taunts.js, named
// <weapon>_taunt_<key>. sim/taunt.js picks: never one of the last few, `fierce` ones instead of the polite ones over half Rage.
export const TAUNTS = {
  any: { beckon: 1.2, wag: 1.3, openArms: 1.5 },
  proud: { bow: 1.5, yawn: 1.7, brush: 1.3, goodbye: 1.7, impatient: 1.6 },
  fierce: { roar: 1.3, point: 1.3 },
  air: { air: 1.2 },
  own: {
    whip: { crack: 1.3, lasso: 1.6 }, polearm: { lean: 1.6, rotor: 1.4 }, dualKnife: { sharpen: 1.4, mirror: 1.6 }, rpg: { guitar: 1.7, telescope: 1.5 },
    bow: { fiddle: 1.6, pew: 1.4 }, ballAndChain: { rest: 1.5, keepy: 1.8 }, axe: { cane: 1.6, golf: 1.8 }, hand: { shadowbox: 1.4, knuckles: 1.3 }
  }
};
// fierceAt: Rage. noRepeat: picks before one may return. wait: s a press waits until she is free. turn: rad/s she turns to its target.
export const TAUNT = { fierceAt: 50, noRepeat: 4, wait: 1.2, turn: 12 };

// Every taunt of a weapon as [key, seconds].
export const tauntsOf = (weapon) => ['any', 'proud', 'fierce', 'air'].flatMap((k) => Object.entries(TAUNTS[k])).concat(Object.entries(TAUNTS.own[weapon]));
