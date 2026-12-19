// mapCharacters.js: character and NPC definitions, colours from the stylesheet, and GameState (save and load).

import { SPAWNS, MAP_VERSION } from './mapData.js';
import { startingGrist, startingPotions, normalizeGrist, normalizePotions, gristMethods, gristType, formatGristAmount, ZILLION, ALCHEMIST } from './mapGrist.js';
import { gristTransferMethods, normalizeGristTransfers } from './mapGristTransfers.js';
import { partyTeamMethods } from './mapTeams.js';
import { startingAlchemy, normalizeAlchemy, alchemyMethods } from './mapAlchemy.js';
import { pairDeckMethods } from './pairDeck.js';
import { sylladexMethods } from './sylladex/sylladexState.js';
import { SYLLADEX_CAPACITY } from './sylladex/modi.js';
import { encodeSeen, decodeSeen } from './mapSeen.js';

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

import { CHARACTER_QUESTS } from './mapQuestData.js';
import { GAME_CONSTANTS } from '../constants.js';


 const CHAR_COLORS = {
   alexis: getCSSVar('--alexis'),
   austine: getCSSVar('--austine'),
   chloe: getCSSVar('--chloe'),
   isabela: getCSSVar('--isabela'),
   nicholas: getCSSVar('--nicholas'),
   opal: getCSSVar('--opal'),
   tyson: getCSSVar('--tyson'),
   victor: getCSSVar('--victor')
 };

 const CHARACTER_BASE_HP = {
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
const CHARACTERS = {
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
function refreshCharacterColors() {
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
const NPCS = [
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


// Progress history that quests are checked against. All of it has to survive a reload.
const HISTORY_KEYS = [
  'interactions', 'dialogues', 'itemsGiven', 'bossesDefeated', 'bossesEntered',
  'enemiesDefeatedBy', 'characterLevels', 'characterSwitches', 'weaponsCollected',
  'visitedLocations', 'weaponUpgrades', 'stolenWeapons', 'xp', 'levels', 'mapState'
];

// Game state management
// The Necessary Item was the placeholder quest item; it is the Ability Amulet now (Courtyard Droll carries it). An older save
// renames every use: a string (a card, an inventory entry, a floor item) and a hand-over key (`tyson_necessary_item_austine`).
// The step ids did not change, so a completed step stays completed.
const RENAMED_ITEMS = { necessary_item: 'ability_amulet' };
export function renameRetiredItems(node) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => {
      if (typeof v === 'string' && RENAMED_ITEMS[v]) node[i] = RENAMED_ITEMS[v];
      else renameRetiredItems(v);
    });
    return node;
  }
  if (node && typeof node === 'object') {
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (typeof value === 'string' && RENAMED_ITEMS[value]) node[key] = RENAMED_ITEMS[value];
      else renameRetiredItems(value);
      if (key.includes('necessary_item')) {
        node[key.replace('necessary_item', 'ability_amulet')] = node[key];
        delete node[key];
      }
    }
  }
  return node;
}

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

  // Items retired from the game: the old austineMap becomes the Ability Amulet (Austine's, wherever
  // it ended up); the placeholder items become grist.
  migrateItemIds() {
    const RETIRED_TO_GRIST = ['puzzlePiece', 'shieldOfValor', 'heroicSword', 'healingTool', 'opalMap'];
    let hadAmulet = false;
    for (const items of Object.values(this.inventory || {})) {
      if (!Array.isArray(items)) continue;
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i] === 'austineMap') {
          items.splice(i, 1);
          hadAmulet = true;
        } else if (RETIRED_TO_GRIST.includes(items[i])) {
          items.splice(i, 1);
          this.addGrist('build', 15, ALCHEMIST);
        } else if (items[i] === 'zillian_zillium') {
          // Zillium is grist now: the old item becomes the zillion Zillium the Axe of Zillyhoo costs.
          items.splice(i, 1);
          this.addGrist('zillium', ZILLION, ALCHEMIST);
        } else if (items[i] === 'finalWeapon') {
          // Isabela's weapon upgrade is alchemized now (the Axe of Zillyhoo); the old item is retired.
          items.splice(i, 1);
          this.addGrist('build', 1500, ALCHEMIST);
        }
      }
    }
    if (hadAmulet) {
      if (!this.inventory.austine) this.inventory.austine = [];
      this.inventory.austine.push('ability_amulet');
    }
  }

  migrateDefeatedAgents() {
    if (this.defeatedAgents && this.defeatedAgents.length > 0) {
      const migratedAgents = [];
      for (const agentKey of this.defeatedAgents) {
        const parts = agentKey.split('_');
        if (parts.length === 2) {
          const x = Math.round(parseFloat(parts[0]));
          const y = Math.round(parseFloat(parts[1]));
          const newKey = `${x}_${y}`;
          if (!migratedAgents.includes(newKey)) {
            migratedAgents.push(newKey);
          }
        }
      }
      this.defeatedAgents = migratedAgents;
      this.save();
    }
  }

  // Check if a dialogue has been completed
  hasCompletedDialogue(characterId, npcId) {
    return this.completedDialogues.has(`${characterId}:${npcId}`);
  }

  // Mark a dialogue as completed
  completeDialogue(characterId, npcId) {
    this.completedDialogues.add(`${characterId}:${npcId}`);
  }


  // Check if all required NPCs have been talked to as a specific character
  hasCompletedAllDialogues(characterId) {
    // Must talk to every NPC except yourself and your former swap partner (Victor included)
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    return NPCS
      .filter((npc) => npc.id !== characterId && npc.id !== former)
      .every((npc) => this.hasCompletedDialogue(characterId, npc.id));
  }

  // Check if a character can be switched to
  canSwitchToCharacter(characterId) {
    if (characterId === this.currentCharacter) return false;

    const character = CHARACTERS[characterId];
    if (!character) return false;

    if (characterId === 'opal') return !this.opalWaitsForAlexis();

    const questData = CHARACTER_QUESTS[characterId];
    if (!questData) return this.unlockedCharacters.has(characterId);

    const unlockStep = questData.steps.find(step => step.unlockPlayable === characterId);
    if (!unlockStep) return this.unlockedCharacters.has(characterId);

    const progress = this.questProgress[characterId];
    if (!progress) return false;

    const unlockStepIndex = questData.steps.indexOf(unlockStep);
    const hasCompletedUnlockStep = progress.currentStep > unlockStepIndex;

    return hasCompletedUnlockStep;
  }

  // The most cards each character's sylladex holds (the one table is SYLLADEX_CAPACITY in map/sylladex/modi.js).
  // Kept for the old callers; addToInventory, removeFromInventory and the decks are in sylladexState.js.
  get inventoryCapacity() {
    return { ...SYLLADEX_CAPACITY, default: 5 };
  }

  hasInInventory(characterId, item) {
    return this.inventory[characterId]?.includes(item) || false;
  }

  completeQuest(characterId) {
    if (!this.questProgress[characterId]) return false;
    this.questProgress[characterId].completed = true;
    this.completedQuests.add(characterId);
    return true;
  }

  checkQuestCompletion(characterId) {
    const character = CHARACTERS[characterId];
    if (!character || !character.quest) return false;

    switch (character.quest.completionCriteria) {
      case 'reachFinalLevel':
        return this.combatStats.level >= 10;

      case 'upgradeWeapon':
        return this.weaponUpgrades?.[characterId] === true;

      case 'collect10Weapons':
        return this.combatStats.weaponsCollected.length >= 10;

      case 'triggerEnding':
        return true;

      default:
        return false;
    }
  }

  // A transient walker (2F stair guard) is beaten: count it, but don't save anything about it.
  defeatTransientAgent() {
    this.combatStats.agentsDefeated++;
    this.pendingCombat = null;
    this.save();
  }

  // Courtyard Droll's drop (the guard's `drops`, map/mapData.js agentAt): the item lands on the guard's tile as a floor item
  // (gs.floorItems, saved) and is picked up with SPACE like any other. `lastDrop` tells GameOrchestrator to show the line.
  dropGuardItem(agent) {
    const t = GAME_CONSTANTS.TILE_SIZE;
    if (!Array.isArray(this.floorItems)) return;
    const col = Math.round(agent.x / t);
    const row = Math.round(agent.y / t);
    this.floorItems.push({ id: `drop:${agent.floor}:${col}:${row}`, floor: agent.floor, x: col, y: row, item: agent.drops });
    this.lastDrop = { item: agent.drops, boss: agent.type, px: agent.x, py: agent.y };
  }

  defeatAgent(agentX = null, agentY = null, agent = null) {
    this.combatStats.agentsDefeated++;
    if (agentX !== null && agentY !== null) {
      const agentKey = `${agentX}_${agentY}`;
      if (!this.defeatedAgents.includes(agentKey)) {
        this.defeatedAgents.push(agentKey);
        // The first win only: a guard with a drop (Courtyard Droll) drops it once (dropGuardItem).
        if (agent && agent.drops) this.dropGuardItem(agent);
      }
      this.alertedAgents = (this.alertedAgents || []).filter(k => k !== agentKey);
      this.chasingAgents = (this.chasingAgents || []).filter(k => k !== agentKey);
      this.pendingCombat = null;
      this.save();
    }
  }

  // Grist from a won battle (Homestuck): a guard gives 200 Build and 150 of one random type; a boss gives 1,000 Build
  // and 500 each of two different types. It pays into the current character's cache. What does not fit is lost and
  // its part is marked "(cache full)". Returns the floating-label text. Does not save.
  battleGristDrop(isBoss) {
    const types = ['garnet', 'ruby', 'shale', 'amber', 'cobalt', 'quartz', 'rust', 'sulfur', 'diamond'];
    const charId = this.currentCharacter;
    const build = isBoss ? 1000 : 200;
    const each = isBoss ? 500 : 150;
    // Adds one part and says how much of it fitted in the cache.
    const part = (type, offered, label) => {
      const before = this.getGrist(type, charId);
      const added = this.addGrist(type, offered, charId) - before;
      return `+${formatGristAmount(added)} ${label}${added < offered ? ' (cache full)' : ''}`;
    };
    const parts = [part('build', build, 'Build')];
    for (let n = isBoss ? 2 : 1; n > 0; n--) {
      const id = types.splice(Math.floor(Math.random() * types.length), 1)[0];
      parts.push(part(id, each, `${gristType(id).name} grist`));
    }
    return parts.join(', ');
  }

  addWeapon(weaponId) {
    if (!this.combatStats.weaponsCollected.includes(weaponId)) {
      this.combatStats.weaponsCollected.push(weaponId);
    }
  }

  levelUp() {
    this.combatStats.level++;
  }

  buildBridge(bridgeId) {
    if (!this.buildProgress.bridgesBuilt.includes(bridgeId)) {
      this.buildProgress.bridgesBuilt.push(bridgeId);
      return true;
    }
    return false;
  }

  // Count total completed interactions across all non-final characters (toward Victor)
  getCompletedInteractionsTowardVictor() {
    // Count only non-final -> non-final (exclude self and exclude Victor in either role)
    const nonFinal = Object.keys(CHARACTERS).filter((id) => !(CHARACTERS[id] && CHARACTERS[id].isFinalCharacter));
    let count = 0;
    for (const charId of nonFinal) {
      for (const npcId of nonFinal) {
        if (npcId === charId) continue; // exclude self
        if (this.hasCompletedDialogue(charId, npcId)) count++;
      }
    }
    return count;
  }

  // Total required to unlock Victor (exclude any interactions involving Victor): 7 speakers * 6 targets = 42
  getTotalInteractionsTowardVictor() {
    return 42;
  }
  // Progress helpers for UI
  // Count how many NPCs this character has already talked to (excluding self, and excluding the former swap partner)
  getCompletedCountForCharacter(characterId) {
    // Include Victor, exclude self, and exclude the former swap partner for this character
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    return NPCS
      .filter((npc) => npc.id !== characterId)
      .filter((npc) => npc.id !== former)
      .reduce((acc, npc) => acc + (this.hasCompletedDialogue(characterId, npc.id) ? 1 : 0), 0);
  }

  // Total targets this character needs to talk to (include Victor, exclude self and former partner)
  getTotalTargetsPerCharacter(forCharacterId) {
    const characterId = forCharacterId || this.currentCharacter;
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    // All NPCs except self and former partner
    const eligible = NPCS.filter((npc) => npc.id !== characterId && npc.id !== former);
    return Math.max(0, eligible.length);
  }

  // Remaining interactions for this character to be considered "ready to switch"
  getRemainingForCharacterProgress(characterId) {
    const total = this.getTotalTargetsPerCharacter(characterId);
    const done = this.getCompletedCountForCharacter(characterId);
    return Math.max(0, total - done);
  }

  // Remaining interactions across all characters to reach the game's completion condition (Victor unlock)
  getRemainingInteractionsToFinishGame() {
    const total = this.getTotalInteractionsTowardVictor();
    const done = this.getCompletedInteractionsTowardVictor();
    return Math.max(0, total - done);
  }

  // Get current character data
  getCurrentCharacter() {
    return CHARACTERS[this.currentCharacter];
  }

  // Check if ready to switch (completed all dialogues as current character)
  isReadyToSwitch() {
    return this.hasCompletedAllDialogues(this.currentCharacter);
  }

  // Unlock a character for switching
  unlockCharacter(characterId) {
    if (!CHARACTERS[characterId]) return;
    if (CHARACTERS[characterId].isFinalCharacter) return; // never pre-unlock Victor
    this.unlockedCharacters.add(characterId);
  }

  // Switch current playable character
  switchCharacter(characterId) {
    if (!this.canSwitchToCharacter(characterId)) return false;
    if (!CHARACTERS[characterId]) return false;
    this.currentCharacter = characterId;
    return true;
  }

  // ---- Party (map/mapParty.js). Victor and the current character are never in it. ----

  partyMode(characterId) {
    return this.party?.[characterId] || null;
  }

  isInParty(characterId) {
    return !!this.partyMode(characterId);
  }

  // Party members in join order (TAB order).
  partyIds() {
    return Object.keys(this.party || {});
  }

  // Joins at the back of the TAB order (re-joining moves a member to the back).
  joinParty(characterId, mode = 'follow') {
    if (!this.party) this.party = {};
    delete this.party[characterId];
    this.party[characterId] = mode;
  }

  leaveParty(characterId) {
    if (this.party) delete this.party[characterId];
  }

  // Flips follow <-> wait and returns the new mode.
  togglePartyMode(characterId) {
    const mode = this.partyMode(characterId) === 'follow' ? 'wait' : 'follow';
    this.party[characterId] = mode;
    return mode;
  }

  // canJoinParty, partyJoinStatus and sanitizeParty live in map/mapTeams.js (the team rule).

  // Has this character finished every quest step? (questProgress is kept per character.)
  hasFinishedQuest(characterId) {
    return this.questProgress?.[characterId]?.completed === true;
  }

  // Is this quest step done? A step is done once the quest has moved past it (or the quest is complete).
  stepDone(characterId, stepId) {
    const steps = CHARACTER_QUESTS[characterId]?.steps || [];
    const index = steps.findIndex(step => step.id === stepId);
    const progress = this.questProgress?.[characterId];
    if (index < 0 || !progress) return false;
    return progress.completed === true || progress.currentStep > index;
  }

  // "Opal's part" is done: her first three steps (opal_3, the fraymotifs). Her quest goes on to opal_4 and opal_5.
  // Spires, walkers, guards and Tyson's unlock all mean this, not hasFinishedQuest('opal').
  opalPartDone() {
    return this.stepDone('opal', 'opal_3');
  }

  // Called when `characterId` stops being the player (story switch or TAB). Opal leaving after her part sets the flag.
  noteCharacterLeft(characterId) {
    if (characterId === 'opal' && this.opalPartDone()) this.lockOpal();
  }

  // Opal is left after her part: the flag is set and, if she was a party member, she drops out of the party (she stays where she is).
  lockOpal() {
    this.opalLeftAfterPart = true;
    this.leaveParty('opal');
  }

  // The step check for opal_4 (switched_away). Also settles old saves: after her part, Opal counts as left once someone
  // else is playing or Alexis has talked to her.
  settleOpalLeft() {
    if (!this.opalLeftAfterPart && this.opalPartDone() && (this.currentCharacter !== 'opal' || this.alexisMetOpalAfterQuest)) {
      this.lockOpal();
    }
    return this.opalLeftAfterPart === true;
  }

  // Opal cannot be played from the time she is left after her part until Alexis has talked to her (opal_5).
  opalWaitsForAlexis() {
    return this.opalLeftAfterPart === true && !this.alexisMetOpalAfterQuest;
  }

  // Save game state (never after wipeSave: the page is about to reload into a fresh game)
  save() {
    if (this.saveLocked) return;
    const data = {
      currentCharacter: this.currentCharacter,
      completedDialogues: Array.from(this.completedDialogues),
      unlockedCharacters: Array.from(this.unlockedCharacters),
      characterPositions: this.characterPositions,
      formerSwapPartnerByCharacter: this.formerSwapPartnerByCharacter,
      sylladexMeta: this.sylladexMeta,
      ...(Array.isArray(this.floorItems) ? { floorItems: this.floorItems } : {}),
      switchDialogueShown: this.switchDialogueShown,
      questProgress: this.questProgress,
      completedQuests: Array.from(this.completedQuests),
      inventory: this.inventory,
      combatStats: this.combatStats,
      playedCharacters: Array.from(this.playedCharacters),
      miniGameScores: this.miniGameScores,
      buildProgress: this.buildProgress,
      grist: this.grist,
      gristTransfers: this.gristTransfers,
      gristTransferSeq: this.gristTransferSeq,
      potions: this.potions,
      alchemy: this.alchemy,
      chestStates: this.chestStates,
      defeatedAgents: this.defeatedAgents,
      alertedAgents: this.alertedAgents,
      chasingAgents: this.chasingAgents,
      pendingCombat: this.pendingCombat,
      characters: this.characters,
      petFollowing: this.petFollowing,
      petGivenToChloe: this.petGivenToChloe,
      petPocket: this.petPocket,
      alexisMetOpalAfterQuest: this.alexisMetOpalAfterQuest,
      seenTiles: encodeSeen(this.seenTiles),
      opalLeftAfterPart: this.opalLeftAfterPart,
      party: this.party,
      mapVersion: MAP_VERSION,
      fraymotifsUsed: Object.fromEntries(
        Object.entries(this.fraymotifsUsed || {}).map(([id, used]) => [id, Array.from(used)])
      )
    };
    HISTORY_KEYS.forEach((key) => { data[key] = this[key]; });
    try {
      localStorage.setItem('switchGameState', JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save game state:', e);
    }
    this.broadcastGrist();
  }

  // Load game state
  load() {
    try {
      const data = JSON.parse(localStorage.getItem('switchGameState') || '{}');
      renameRetiredItems(data);
      if (data.currentCharacter && CHARACTERS[data.currentCharacter]) {
        this.currentCharacter = data.currentCharacter;
      }
      this.completedDialogues = new Set(data.completedDialogues || []);
      this.unlockedCharacters = new Set(
        Array.isArray(data.unlockedCharacters) && data.unlockedCharacters.length
          ? data.unlockedCharacters
          : ['opal'],
      );
      if (data.characterPositions) {
        this.characterPositions = data.characterPositions;
        // Backfill any character missing from saved data (e.g. newly added characters)
        Object.keys(CHARACTERS).forEach((charId) => {
          if (!this.characterPositions[charId]) {
            this.characterPositions[charId] = { ...CHARACTERS[charId].position };
          }
        });
      }
      this.formerSwapPartnerByCharacter = data.formerSwapPartnerByCharacter || {};
      // Older saves have no switchDialogueShown; they start with none shown.
      this.switchDialogueShown = data.switchDialogueShown && typeof data.switchDialogueShown === 'object'
        ? data.switchDialogueShown
        : {};

      if (data.questProgress) this.questProgress = data.questProgress;
      this.completedQuests = new Set(data.completedQuests || []);
      if (data.inventory) this.inventory = data.inventory;
      if (Array.isArray(data.floorItems)) this.floorItems = data.floorItems;
      if (data.combatStats) this.combatStats = data.combatStats;
      this.playedCharacters = new Set(data.playedCharacters || ['opal']);
      if (data.miniGameScores) this.miniGameScores = data.miniGameScores;
      if (data.buildProgress) this.buildProgress = data.buildProgress;
      this.grist = normalizeGrist(data.grist);
      const transfers = normalizeGristTransfers(data.gristTransfers, data.gristTransferSeq);
      this.gristTransfers = transfers.transfers;
      this.gristTransferSeq = transfers.seq;
      this.potions = normalizePotions(data.potions);
      this.alchemy = normalizeAlchemy(data.alchemy, data.sylladexMeta?.isabela);
      if (data.chestStates) this.chestStates = data.chestStates;
      if (data.defeatedAgents) this.defeatedAgents = data.defeatedAgents;
      this.alertedAgents = data.alertedAgents || [];
      this.chasingAgents = data.chasingAgents || [];
      this.pendingCombat = data.pendingCombat || null;
      if (data.characters) this.characters = data.characters;
      // A battle is only resumed while the player is still standing. A defeat leaves 0 HP in the save.
      if (this.pendingCombat && this.playerIsDownInCombat(this.pendingCombat)) {
        this.pendingCombat = null;
      }
      this.petFollowing = data.petFollowing || false;
      this.petGivenToChloe = data.petGivenToChloe || false;
      this.petPocket = data.petPocket || null;
      // Older saves have no flag: Alexis has not talked to Opal yet.
      this.alexisMetOpalAfterQuest = data.alexisMetOpalAfterQuest === true;
      // Older saves have no field: nothing is seen yet (map/mapSeen.js).
      this.seenTiles = decodeSeen(data.seenTiles);
      // Older saves have no flag; GameState.settleOpalLeft and the quest sync set it when they need it.
      this.opalLeftAfterPart = data.opalLeftAfterPart === true;
      this.party = data.party && typeof data.party === 'object' ? { ...data.party } : {};
      this.sanitizeParty();

      HISTORY_KEYS.forEach((key) => { if (data[key]) this[key] = data[key]; });
      this.fraymotifsUsed = Object.fromEntries(
        Object.entries(data.fraymotifsUsed || {}).map(([id, used]) => [id, new Set(used)])
      );

      this.migrateItemIds();
      // The card decks come after migrateItemIds, which edits the inventory lists they follow.
      this.loadSylladexCards(data);
      this.migrateDefeatedAgents();

      // A save from an older layout keeps its progress but not its positions on the map.
      if (data.currentCharacter && data.mapVersion !== MAP_VERSION) {
        Object.keys(this.characterPositions).forEach((id) => {
          if (SPAWNS[id]) this.characterPositions[id] = { ...SPAWNS[id] };
        });
        // The lost pet is back in its cell (its spawn moved), so it stops following.
        this.petFollowing = false;
        this.party = {};
        this.chestStates = [];
        this.defeatedAgents = [];
        this.alertedAgents = [];
        this.chasingAgents = [];
        this.pendingCombat = null;
        this.mapState = undefined;
        this.seenTiles = null;
      }
    } catch (e) {
      console.warn('Failed to load game state:', e);
    }
    this.broadcastGrist();
  }

  // True when a saved battle has the player at 0 HP (in the combat snapshot or the character's saved HP).
  playerIsDownInCombat(pc) {
    const savedHp = this.characters?.[pc.playerCharacterId]?.currentHp;
    return (typeof pc.playerHp === 'number' && pc.playerHp <= 0) ||
      (typeof savedHp === 'number' && savedHp <= 0);
  }

  // Reset game state
  // Restarting the game: deletes the save and stops all saving until the page reloads. The game keeps running for
  // a few frames before the reload and writes the player's position every frame (mapInteractions.js), so without
  // the lock a save in those frames would put the old position (and floor) back and the restart would not start
  // at the spawn.
  wipeSave() {
    this.saveLocked = true;
    try { localStorage.removeItem('switchGameState'); } catch (e) { /* storage blocked: nothing to wipe */ }
  }

  reset() {
    this.currentCharacter = 'opal';
    this.seenTiles = null;
    this.completedDialogues.clear();
    this.unlockedCharacters = new Set(['opal']);
    this.formerSwapPartnerByCharacter = {};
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
    this.grist = startingGrist();
    this.gristTransfers = [];
    this.gristTransferSeq = 0;
    this.potions = startingPotions();
    this.alchemy = startingAlchemy();
    this.startSylladexCards();
    this.startSylladex();
    this.floorItems = undefined;
    this.defeatedAgents = [];
    this.party = {};
    this.pendingCombat = null;
    this.switchDialogueShown = {};
    this.alexisMetOpalAfterQuest = false;
    this.opalLeftAfterPart = false;
    const fresh = new GameState();
    HISTORY_KEYS.forEach((key) => { this[key] = fresh[key]; });
    this.fraymotifsUsed = {};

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

    try {
      localStorage.removeItem('switchGameState');
    } catch (_) {}
    this.save();
  }
}


Object.assign(GameState.prototype, gristMethods, gristTransferMethods, alchemyMethods, pairDeckMethods, partyTeamMethods, sylladexMethods);

export { CHARACTERS, NPCS, GameState, CHAR_COLORS, CHARACTER_BASE_HP, refreshCharacterColors };

window.CHARACTERS = CHARACTERS;
window.NPCS = NPCS;
window.GameState = GameState;
window.CHAR_COLORS = CHAR_COLORS;
window.CHARACTER_BASE_HP = CHARACTER_BASE_HP;
window.refreshCharacterColors = refreshCharacterColors;
