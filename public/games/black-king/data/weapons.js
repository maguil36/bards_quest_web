// weapons.js: the weapon table. Each weapon has its own file so builders never share one.
import { whip } from './weapons/whip.js';
import { axe } from './weapons/axe.js';
export const WEAPONS = { whip, axe };
// Slot order for keys 1-7. A weapon not in WEAPONS yet is skipped.
export const WEAPON_ORDER = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe'];
