// weapons.js: the weapon table. Each weapon has its own file so builders never share one.
import { TUNING } from './tuning.js';
import { whip } from './weapons/whip.js';
import { axe } from './weapons/axe.js';
import { polearm } from './weapons/polearm.js';
import { dualKnife } from './weapons/dualKnife.js';
import { rpg } from './weapons/rpg.js';
import { bow } from './weapons/bow.js';
import { ballAndChain } from './weapons/ballAndChain.js';
import { hand } from './weapons/hand.js';

// power: the weapon's own value, a factor on all its damage on top of TUNING.weapon.base (0.5 for every weapon). The heavy hitters
// have less, so that without Rage no single blow kills an unhurt pawn. Full Rage is x4 (TUNING.rage.damageMax). rage: false means
// Rage does nothing for it: the RPG, which has more to begin with.
// guard: { window, cost }: s before a blow that a click parries it, and the share of the guard meter a block costs (sim/avenge.js).
// float: how long one she hits in the air hangs there, a factor (default 1). A weapon that is still null is left out.
// falls: nothing she does with it in the air holds her up: she falls as always, drawn or not (attackMotion.js holdAir, combat.js updateCharge).
// keeps: its blows lift nobody and drop nobody, her included, and one in the air stays where it is (combat.js applyMove, attackMotion.js lunge).
export const WEAPONS = Object.fromEntries([whip, polearm, dualKnife, rpg, bow, ballAndChain, axe, hand].filter(Boolean).map((w) => [w.id, w]));
// The weapons she can choose, in the order of keys 1-7. The hand is not one of them: the game puts her on it (sim/hands.js), key 8.
export const WEAPON_ORDER = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe'];
export const HAND = 'hand';
// The damage factor every blow of a weapon gets before its moves' numbers apply: TUNING.weapon.base times its `power`.
export const weaponPower = (id) => TUNING.weapon.base * ((WEAPONS[id] || {}).power ?? 1);
