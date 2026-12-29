// shield.js: what a blow does to a raised shield (combat.js damageEnemy). One rule, in one place.
import { WEAPONS } from '../data/weapons.js';

// The shield rule of one blow: 'split' (the axe cuts it through), 'break' (gone at once), 'take' (torn off: the next
// blow grabs the enemy), or a number of points it wears. `move` is the move's own value when it has one. Else the
// weapon's: a number, or [light, heavy]. Else 1, or 2 for a heavy.
export function shieldRule(weapon, heavy, move) {
  if (move != null) return move;
  const s = weapon && WEAPONS[weapon] ? WEAPONS[weapon].shield : undefined;
  if (Array.isArray(s)) return heavy ? s[1] : s[0];
  if (s != null) return s;
  return heavy ? 2 : 1;
}
