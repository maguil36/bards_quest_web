// mapAbilityTexts.js: what each character can do on the map, as shown in the stats window (E). Keyed by character id.
// Each line is true to the code (map/mapInteractions.js, mapSeals.js, mapGridMove.js, mapParty.js). `lent` is shown when the
// character's abilities are lent to the player by a following party member on the same floor (hasAbilityOf in mapParty.js).
export const MAP_ABILITY_TEXTS = {
  opal: {
    lines: [
      '{Click} a spot on screen to teleport there (1F and 2F only, clear line of sight, open floor to land on).',
      'Walk into a boulder to push it.'
    ],
    lent: 'Lends her boulder pushing. Her teleport is not lent.'
  },
  alexis: {
    lines: ['{interact} next to rubble to smash it.'],
    lent: 'Lends her rubble smashing.'
  },
  tyson: {
    lines: ['Array + binary + OR: a card can be fetched when a ring neighbour holds a card. His sylladex is a ring of 10 slots (a 5 x 2 grid).'],
    lent: null
  },
  chloe: {
    lines: [],
    lent: null
  },
  isabela: {
    lines: [
      '{Click} anywhere on the map to make 100 Build grist.',
      '{interact} at a gap to fill it for 10 Build grist.',
      '{alchemy} opens the Alchemizer (grist and items make new things).',
      'Only she can open the Zillium chest.'
    ],
    lent: 'Lends her gap filling (same grist cost). The Alchemizer is not lent.'
  },
  nicholas: {
    lines: ['His strength is in strife. He has no map verb.'],
    lent: null
  },
  austine: {
    lines: [
      'With the Ability Amulet in his hand, {interact} reads a seal at once, and puzzle chests and puzzles can be auto-solved.',
      'Without it in his hand, he works them out himself.',
      'Tyson took the Ability Amulet from Courtyard Droll and gave it to him.'
    ],
    lent: 'Lends his amulet reading of seals (the amulet must be in his hand).'
  },
  victor: {
    lines: [],
    lent: null
  }
};
