// mapAbilityTexts.js: what each character can do on the map, as shown in the stats window (E). Keyed by character id.
// Each line is true to the code (map/mapInteractions.js, mapSeals.js, mapGridMove.js, mapParty.js). `lent` is shown when the
// character's abilities are lent to the player by a following party member on the same floor (hasAbilityOf in mapParty.js).
export const MAP_ABILITY_TEXTS = {
  opal: {
    lines: [
      'Click a spot on screen to teleport there (1F and 2F only, clear line of sight, open floor to land on).',
      'Walk into a boulder to push it.'
    ],
    lent: 'Lends her boulder pushing. Her teleport is not lent.'
  },
  alexis: {
    lines: ['SPACE next to rubble to smash it.'],
    lent: 'Lends her rubble smashing.'
  },
  tyson: {
    lines: ['Binary + OR: a card can be fetched when a ring neighbour is lit. His sylladex is a ring of 9 slots.'],
    lent: null
  },
  chloe: {
    lines: [],
    lent: null
  },
  isabela: {
    lines: [
      'Click anywhere on the map to make 100 Build grist.',
      'SPACE at a gap to fill it for 10 Build grist.',
      'G opens the Alchemizer (grist and items make new things).',
      'Only she can open the Zillium chest.'
    ],
    lent: 'Lends her gap filling (same grist cost). The Alchemizer is not lent.'
  },
  nicholas: {
    lines: ['SPACE shoots a target in the same row or column with a clear line.'],
    lent: 'Lends his target shooting.'
  },
  austine: {
    lines: [
      'With the Ability Amulet, SPACE reads a seal at once, and puzzle chests and puzzles can be auto-solved.',
      'Without the amulet he solves them by hand.',
      'Only he can open the Ability Amulet chest.'
    ],
    lent: 'Lends his amulet reading of seals (needs the amulet).'
  },
  victor: {
    lines: [],
    lent: null
  }
};
