// mapItems.js: item display names and weapon names. An id without a name shows as its id. Weapons carry `juju: true`
// in WEAPON_DATABASE, read through weaponInfo().
import { WEAPON_DATABASE } from '../battle/battleCombatData.js';
import { AXES } from './mapAlchemy.js';
import { SYLLADEX_ITEMS } from './sylladex/items.js';

const ITEM_NAMES = {
  queen_map: 'Compass to the Queen',
  ability_amulet: 'Ability Amulet',
};

// A name from ITEM_NAMES, else the sylladex catalogue (map/sylladex/items.js), else the id.
export function itemName(itemId) {
  return ITEM_NAMES[itemId] || SYLLADEX_ITEMS[itemId]?.name || itemId;
}

// A weapon's battle data (name, description, juju), or Isabela's axe (AXES) when battle data lacks the id. Null if
// the id is unknown.
export function weaponInfo(weaponId) {
  if (WEAPON_DATABASE[weaponId]) return WEAPON_DATABASE[weaponId];
  const axe = AXES[weaponId];
  return axe ? { id: weaponId, name: axe.name, juju: false } : null;
}
