// Display names for items. An id without an entry shows as its id.
export const ITEM_NAMES = {
  queen_map: 'Compass to the Queen',
  ability_amulet: 'Ability Amulet',
};

export function itemName(itemId) {
  return ITEM_NAMES[itemId] || itemId;
}
