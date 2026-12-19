export interface DoomInventoryItem {
  name: string;
  code?: string;
}

// The logic gate of a binary deck (the Switch game's binary modi): a slot is fetchable from its neighbours' bits.
export type DoomGate = 'not' | 'and' | 'or' | 'nor' | 'xor' | 'xnor' | 'nand' | 'buffer';

// The doom aspect's sylladex (src/components/SylladexSprite.astro): the captchalogue deck under a fetch modus.
// On pages with the Switch game the deck comes live from the game instead (GameStrifeBridge.astro).
export interface DoomInventoryConfig {
  type: 'inventory';
  items: DoomInventoryItem[];   // in the order captchalogued: the last one is the newest (the top of a stack)
  maxSlots?: number;            // deck size: empty slots show as card backs (a binary deck: when there are no bits)
  modus?: 'stack' | 'queue' | 'array';   // fetch modus; default 'stack'
  gate?: DoomGate;              // a binary deck under this gate (overrides modus); items fill the first slots in ring order
  bits?: (0 | 1)[];             // a binary deck's slot bits in ring order (its length is the deck size); default: the occupancy (1 on each filled slot)
}

export const doomSprite = {
  type: 'inventory' as const,
  items: [],
  maxSlots: 8
};

export function createDoomConfig(
  items: DoomInventoryItem[],
  maxSlots: number = 8,
  modus?: DoomInventoryConfig['modus']
): DoomInventoryConfig {
  return {
    type: 'inventory',
    items,
    maxSlots,
    modus
  };
}
