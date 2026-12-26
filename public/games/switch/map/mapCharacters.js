// mapCharacters.js: GameState, the state of the game (the characters, the grist, the sylladexes, the party and the map
// progress). The character data is in mapCharacterDefs.js; the methods are mixed in from the mapCharacter*.js files
// and the other map modules (grist, alchemy, sylladex, team and pair rules).

import { CHARACTERS, CHARACTER_BASE_HP, NPCS, CHAR_COLORS, refreshCharacterColors } from './mapCharacterDefs.js';
import { startingGrist, startingPotions, gristMethods } from './mapGrist.js';
import { gristTransferMethods } from './mapGristTransfers.js';
import { partyTeamMethods } from './mapTeams.js';
import { startingAlchemy, alchemyMethods } from './mapAlchemy.js';
import { pairDeckMethods } from './pairDeck.js';
import { sylladexMethods } from './sylladex/sylladexState.js';
import { SYLLADEX_CAPACITY } from './sylladex/modi.js';
import { characterSaveMethods } from './mapCharacterSave.js';
import { characterProgressMethods } from './mapCharacterProgress.js';
import { characterItemMethods } from './mapCharacterItems.js';

export { renameRetiredItems } from './mapCharacterSave.js';

class GameState {
  constructor() {
    this.currentCharacter = 'opal';
    this.completedDialogues = new Set();
    this.unlockedCharacters = new Set(['opal']);
    this.characterPositions = {};
    this.formerSwapPartnerByCharacter = {};
    // Switch pairs whose first-time dialogue has played, as "from->to" keys (see DialogueManager).
    this.switchDialogueShown = {};

    this.questProgress = {};
    this.completedQuests = new Set();
    this.inventory = {
      global: [],
      opal: [],
      nicholas: [],
      isabela: [],
      austine: [],
      chloe: [],
      alexis: [],
      tyson: [],
      victor: []
    };
    this.combatStats = {
      agentsDefeated: 0,
      weaponsCollected: [],
      level: 1,
      health: 100,
      maxHealth: 100
    };
    this.playedCharacters = new Set(['opal']);
    this.miniGameScores = {
      nicholas: 0
    };
    this.buildProgress = {
      bridgesBuilt: []
    };
    // Typed grist (see mapGrist.js) and brewed potions (POTIONS, usePotion).
    this.grist = startingGrist();
    // Downloads between players (map/mapGristTransfers.js). The seq numbers them.
    this.gristTransfers = [];
    this.gristTransferSeq = 0;
    this.potions = startingPotions();
    // Isabela's alchemy: blank and punched cards, her axes, the axe she gave Alexis (see mapAlchemy.js).
    this.alchemy = startingAlchemy();
    // Card decks (map/sylladex/sylladexState.js): the starting items of each character. Isabela's start after the others
    // (pairDeck.js startSylladex). Floor items (gs.floorItems) stay undefined until mapFloorItems.js seeds them.
    this.startSylladexCards();
    this.startSylladex();
    this.chestStates = [];
    this.defeatedAgents = [];
    this.alertedAgents = [];
    this.chasingAgents = [];
    this.pendingCombat = null;
    this.stolenWeapons = {
        stolen: [],
        available: ['austine', 'chloe', 'nicholas', 'opal', 'tyson', 'isabela']
    };
    this.petFollowing = false;
    this.petGivenToChloe = false;
    // The pet pocket the pet is in (map/mapPetFlaps.js), or null: it sits on that pocket's plate.
    this.petPocket = null;
    // Alexis (played) has talked to Opal since her quest was completed: the spire sentries are gone (map/mapSentries.js).
    this.alexisMetOpalAfterQuest = false;
    // Seen tiles (map/mapSeen.js): a bitset over the world grid, null until the first tile is seen.
    this.seenTiles = null;
    // Opal's part is done and she has been left (story switch or TAB). She can't be played until Alexis talks to her.
    this.opalLeftAfterPart = false;
    // Party members (map/mapParty.js): character id -> 'follow' | 'wait'. Join order is TAB order.
    this.party = {};

    Object.keys(CHARACTERS).forEach((charId) => {
      this.characterPositions[charId] = { ...CHARACTERS[charId].position };
      this.questProgress[charId] = {
        unlocked: charId === 'opal',
        completed: false,
        progress: {}
      };
    });

    this.characters = {};
    Object.keys(CHARACTERS).forEach((charId) => {
      this.characters[charId] = {
        currentHp: CHARACTER_BASE_HP[charId] || 100,
        fraymotifCharge: 0
      };
    });

    this.xp = {};
    this.levels = {};
    Object.keys(CHARACTERS).forEach((charId) => {
      if (charId === 'chloe') {
        this.xp[charId] = Math.floor(Math.pow(98, 3));
        this.levels[charId] = 98;
      } else {
        this.xp[charId] = 0;
        this.levels[charId] = 100;
      }
    });

    this.migrateDefeatedAgents();
  }

  // The most cards each character's sylladex holds (the one table is SYLLADEX_CAPACITY in map/sylladex/modi.js).
  // Kept for the old callers; addToInventory, removeFromInventory and the decks are in sylladexState.js.
  get inventoryCapacity() {
    return { ...SYLLADEX_CAPACITY, default: 5 };
  }
}

Object.assign(GameState.prototype, gristMethods, gristTransferMethods, alchemyMethods, pairDeckMethods, partyTeamMethods, sylladexMethods, characterSaveMethods, characterProgressMethods, characterItemMethods);

export { CHARACTERS, NPCS, GameState, CHAR_COLORS, CHARACTER_BASE_HP, refreshCharacterColors };

window.CHARACTERS = CHARACTERS;
window.NPCS = NPCS;
window.GameState = GameState;
window.CHAR_COLORS = CHAR_COLORS;
window.CHARACTER_BASE_HP = CHARACTER_BASE_HP;
window.refreshCharacterColors = refreshCharacterColors;
