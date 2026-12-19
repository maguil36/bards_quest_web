// mapItems.js: item display names, the JUJU tag and weapon names. An id without a name shows as its id. Items in
// JUJU_ITEMS carry the JUJU tag (`.sw-juju` in css/switch-theme.css). Weapons carry `juju: true` in
// WEAPON_DATABASE instead, read through weaponInfo().
import { WEAPON_DATABASE } from '../battle/battleCombatData.js';
import { AXES } from './mapAlchemy.js';
import { SYLLADEX_ITEMS } from './sylladex/items.js';

export const ITEM_NAMES = {
  queen_map: 'Compass to the Queen',
  ability_amulet: 'Ability Amulet',
};

export const JUJU_ITEMS = new Set(['queen_map', 'ability_amulet']);

// A name from ITEM_NAMES, else the sylladex catalogue (map/sylladex/items.js), else the id.
export function itemName(itemId) {
  return ITEM_NAMES[itemId] || SYLLADEX_ITEMS[itemId]?.name || itemId;
}

export function isJuju(itemId) {
  return JUJU_ITEMS.has(itemId);
}

// A weapon's battle data (name, description, juju), or Isabela's axe (AXES) when battle data lacks the id. Null if
// the id is unknown.
export function weaponInfo(weaponId) {
  if (WEAPON_DATABASE[weaponId]) return WEAPON_DATABASE[weaponId];
  const axe = AXES[weaponId];
  return axe ? { id: weaponId, name: axe.name, juju: false } : null;
}
