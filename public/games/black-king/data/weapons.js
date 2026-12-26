// weapons.js: the weapon table. Each weapon has its own file so builders never share one.
import { whip } from './weapons/whip.js';
import { axe } from './weapons/axe.js';
import { polearm } from './weapons/polearm.js';
import { dualKnife } from './weapons/dualKnife.js';
import { rpg } from './weapons/rpg.js';
import { bow } from './weapons/bow.js';
import { ballAndChain } from './weapons/ballAndChain.js';

// A weapon that is still null is left out, so its slot does nothing.
export const WEAPONS = Object.fromEntries([whip, polearm, dualKnife, rpg, bow, ballAndChain, axe].filter(Boolean).map((w) => [w.id, w]));
// Slot order for keys 1-7.
export const WEAPON_ORDER = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe'];
