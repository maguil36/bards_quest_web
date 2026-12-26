// mapCharacterSave.js: GameState save and load, the save migrations (retired item ids, old defeated-agent keys) and reset.
// A method object (characterSaveMethods) that mapCharacters.js mixes into GameState with Object.assign, so `this` is the GameState.

import { SPAWNS, MAP_VERSION } from './mapData.js';
import { startingGrist, startingPotions, normalizeGrist, normalizePotions, ZILLION, ALCHEMIST } from './mapGrist.js';
import { normalizeGristTransfers } from './mapGristTransfers.js';
import { startingAlchemy, normalizeAlchemy } from './mapAlchemy.js';
import { encodeSeen, decodeSeen } from './mapSeen.js';
import { CHARACTERS, CHARACTER_BASE_HP } from './mapCharacterDefs.js';

// Progress history that quests are checked against. All of it has to survive a reload.
const HISTORY_KEYS = [
  'interactions', 'dialogues', 'itemsGiven', 'bossesDefeated', 'bossesEntered',
  'enemiesDefeatedBy', 'characterLevels', 'characterSwitches', 'weaponsCollected',
  'visitedLocations', 'weaponUpgrades', 'stolenWeapons', 'xp', 'levels', 'mapState'
];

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

export const characterSaveMethods = {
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
  },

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
  },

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
  },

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
  },

  // True when a saved battle has the player at 0 HP (in the combat snapshot or the character's saved HP).
  playerIsDownInCombat(pc) {
    const savedHp = this.characters?.[pc.playerCharacterId]?.currentHp;
    return (typeof pc.playerHp === 'number' && pc.playerHp <= 0) ||
      (typeof savedHp === 'number' && savedHp <= 0);
  },

  // Reset game state
  // Restarting the game: deletes the save and stops all saving until the page reloads. The game keeps running for
  // a few frames before the reload and writes the player's position every frame (mapInteractions.js), so without
  // the lock a save in those frames would put the old position (and floor) back and the restart would not start
  // at the spawn.
  wipeSave() {
    this.saveLocked = true;
    try { localStorage.removeItem('switchGameState'); } catch (e) { /* storage blocked: nothing to wipe */ }
  },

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
    const fresh = new this.constructor();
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
};
