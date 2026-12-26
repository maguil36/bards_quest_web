// mapCharacterDefs.js: the playable characters and NPCs as data, the colours read from the stylesheet (with fallbacks),
// and the base HP table. Imported by mapCharacters.js (GameState) and the mapCharacter*.js mixins.

import { SPAWNS } from './mapData.js';

// Character definitions now use site CSS variables for colors
// The 8 characters map 1:1 to CSS variables defined in public/styles.css
// --alexis, --austine, --chloe, --isabela, --nicholas, --opal, --tyson, --victor

// The same colours as public/styles/01-theme.css, used until the stylesheet is there, so every name tag has its
// character's colour from the first frame.
const FALLBACK_COLORS = {
  '--alexis': '#6600ff', '--austine': '#5db473', '--chloe': '#9cff86', '--isabela': '#d85221',
  '--nicholas': '#fa8e00', '--opal': '#d5ffe6', '--tyson': '#434c00', '--victor': '#ff8eb4'
};

function getCSSVar(name) {
   const v = getComputedStyle(document.documentElement).getPropertyValue(name);
   return (v && v.trim()) || FALLBACK_COLORS[name] || '#888';
 }

export const CHAR_COLORS = {
  alexis: getCSSVar('--alexis'),
  austine: getCSSVar('--austine'),
  chloe: getCSSVar('--chloe'),
  isabela: getCSSVar('--isabela'),
  nicholas: getCSSVar('--nicholas'),
  opal: getCSSVar('--opal'),
  tyson: getCSSVar('--tyson'),
  victor: getCSSVar('--victor')
};

export const CHARACTER_BASE_HP = {
  opal: 345,
  alexis: 358,
  tyson: 331,
  chloe: 342,
  isabela: 295,
  nicholas: 278,
  austine: 312,
  victor: 265
};

// Character definitions based on the 8 persona names from styles.css
export const CHARACTERS = {
   alexis: {
     id: 'alexis',
     name: 'Alexis',
     color: CHAR_COLORS.alexis,
     position: { ...SPAWNS.alexis },
     quest: {
       unlockCriteria: 'defeat1Boss',
       completionCriteria: 'collect10Weapons',
       description: 'Collect 10 strife specium to complete.'
     },
     abilities: ['weaponSteal', 'invincibleInCombat']
   },
   austine: {
     id: 'austine',
     name: 'Austine',
     color: CHAR_COLORS.austine,
     position: { ...SPAWNS.austine },
     quest: {
       unlockCriteria: 'findPuzzlePiece',
       completionCriteria: 'locateBlackQueen',
       description: 'Locate Black Queen coordinates to complete.'
     },
     abilities: ['autoSolvePuzzle']
   },
   chloe: {
     id: 'chloe',
     name: 'Chloe',
     color: CHAR_COLORS.chloe,
     position: { ...SPAWNS.chloe },
     quest: {
       unlockCriteria: 'bringLostAnimal',
       completionCriteria: 'getHealingTool',
       description: 'Get healing tool from isabela to complete.'
     },
     abilities: ['healOthers', 'healSelf']
   },
   isabela: {
     id: 'isabela',
     name: 'Isabela',
     color: CHAR_COLORS.isabela,
     position: { ...SPAWNS.isabela },
     quest: {
       unlockCriteria: 'talkToAll',
       completionCriteria: 'upgradeWeapon',
       description: 'Upgrade weapon to final state to complete.'
     },
     abilities: ['gristCreator', 'buildStructures']
  },
   nicholas: {
     id: 'nicholas',
     name: 'Nicholas',
     color: CHAR_COLORS.nicholas,
     position: { ...SPAWNS.nicholas },
     quest: {
       unlockCriteria: 'beatMiniGame',
       completionCriteria: 'reachFinalLevel',
       description: 'Reach final level to complete.'
     },
     abilities: ['damageBoost'],
  },
  opal: {
     id: 'opal',
     name: 'Opal',
     color: CHAR_COLORS.opal,
     position: { ...SPAWNS.opal },
     quest: {
       unlockCriteria: 'startingCharacter',
       completionCriteria: 'getBlackKingCoordinates',
       description: 'Find the Opal Map to complete.'
     },
     abilities: ['teleport', 'spatialManipulation']
   },
   tyson: {
     id: 'tyson',
     name: 'Tyson',
     color: CHAR_COLORS.tyson,
     position: { ...SPAWNS.tyson },
     quest: {
       unlockCriteria: 'beOpalCompleted',
       completionCriteria: 'findNotebook',
       description: 'Find Nicholas\'s notebook to complete.',
       onlySwappableBy: ['opal']
     },
     abilities: ['largeInventory']
   },
   victor: {
     id: 'victor',
     name: 'Victor',
     color: CHAR_COLORS.victor,
     position: { ...SPAWNS.victor },
     isFinalCharacter: true,
     quest: {
       unlockCriteria: 'playedAllCharacters',
       completionCriteria: 'triggerEnding',
       description: 'Triggers ending when swapped to.'
     },
     abilities: ['gameBreaker']
   },
 };

// Allow refreshing character colors after CSS loads (in case CSS not ready at parse time)
export function refreshCharacterColors() {
  const updated = {
    alexis: getCSSVar('--alexis'),
    austine: getCSSVar('--austine'),
    chloe: getCSSVar('--chloe'),
    isabela: getCSSVar('--isabela'),
    nicholas: getCSSVar('--nicholas'),
    opal: getCSSVar('--opal'),
    tyson: getCSSVar('--tyson'),
    victor: getCSSVar('--victor'),
  };
  Object.assign(CHAR_COLORS, updated);
  for (const id of Object.keys(CHARACTERS)) {
    CHARACTERS[id].color = CHAR_COLORS[id] || CHARACTERS[id].color;
  }
  for (const npc of NPCS) {
    if (CHAR_COLORS[npc.id]) npc.color = CHAR_COLORS[npc.id];
  }
}

// NPCs that need to be talked to (now the same as the playable characters)
export const NPCS = [
  {
    id: 'alexis',
    name: 'Alexis',
    position: { ...SPAWNS.alexis },
    color: CHAR_COLORS.alexis,
  },
  {
    id: 'austine',
    name: 'Austine',
    position: { ...SPAWNS.austine },
    color: CHAR_COLORS.austine,
  },
  {
    id: 'chloe',
    name: 'Chloe',
    position: { ...SPAWNS.chloe },
    color: CHAR_COLORS.chloe,
  },
  {
    id: 'isabela',
    name: 'Isabela',
    position: { ...SPAWNS.isabela },
    color: CHAR_COLORS.isabela,
  },
  {
    id: 'nicholas',
    name: 'Nicholas',
    position: { ...SPAWNS.nicholas },
    color: CHAR_COLORS.nicholas,
  },
  {
    id: 'opal',
    name: 'Opal',
    position: { ...SPAWNS.opal },
    color: CHAR_COLORS.opal,
  },
  {
    id: 'tyson',
    name: 'Tyson',
    position: { ...SPAWNS.tyson },
    color: CHAR_COLORS.tyson,
  },
  {
    id: 'victor',
    name: 'Victor',
    position: { ...SPAWNS.victor },
    color: CHAR_COLORS.victor,
  },
  {
    id: 'pet',
    name: 'Lost Pet',
    position: { ...SPAWNS.pet },
    color: '#8B4513',
  },
];
