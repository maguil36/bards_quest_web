// mapGrist.js: typed grist, potions and the grist rules. Data constants plus a method object (gristMethods) that
// mapCharacters.js mixes into GameState with Object.assign, so `this` is the GameState. No imports from
// mapCharacters.js, so there is no import cycle. The alchemy recipes (two cards, flat grist cost) are in mapAlchemy.js.

// The 21 grist types, in the comic's order (src/sprites/blood.ts gristOrder). `name` is also the key the comic page
// uses (SWITCH_GRIST message, ?grist= URL parameter). `icon` is relative to the game's index.html.
const ICON_DIR = '../../images/blood/';
export const GRIST_TYPES = [
  'Build', 'Amber', 'Amethyst', 'Artifact', 'Caulk', 'Chalk', 'Cobalt', 'Diamond', 'Garnet', 'Gold', 'Iodine',
  'Marble', 'Mercury', 'Quartz', 'Ruby', 'Rust', 'Shale', 'Sulfur', 'Tar', 'Uranium', 'Zillium'
].map((name) => ({
  id: name.toLowerCase(),
  name,
  icon: ICON_DIR + (name === 'Diamond' ? 'Diamond.PNG.webp' : `${name}.webp`)
}));
export const GRIST_IDS = GRIST_TYPES.map((t) => t.id);
const GRIST_BY_ID = Object.fromEntries(GRIST_TYPES.map((t) => [t.id, t]));
const GRIST_NAMES = Object.fromEntries(GRIST_TYPES.map((t) => [t.id, t.name]));

// "A zillion" Zillium is what the Axe of Zillyhoo costs, and what Isabela's Zillium chest holds. It is also the cap.
export const ZILLION = 1000000000;
export const GRIST_CAP = ZILLION;
export const POTION_MAX = 9;

// Per player: `limit` is the most of each grist type their cache holds, `limits` overrides it per type, `speed` is the
// grist per second they download (split evenly between all their running downloads; see mapGristTransfers.js).
// This table is the place to tune the caches.
export const GRIST_CACHES = {
  opal:     { limit: 5000, speed: 120 },
  alexis:   { limit: 5000, speed: 150 },
  austine:  { limit: 5000, speed: 100 },
  chloe:    { limit: 5000, speed: 90 },
  isabela:  { limit: 10000, speed: 200, limits: { build: 20000, zillium: ZILLION } },
  nicholas: { limit: 5000, speed: 110 },
  tyson:    { limit: 5000, speed: 80 },
  victor:   { limit: 8000, speed: 250 }
};
export const GRIST_PLAYERS = Object.keys(GRIST_CACHES);
// Isabela alchemizes, fills chasms and makes Build grist, so her cache pays for those.
export const ALCHEMIST = 'isabela';

export function gristLimit(charId, type) {
  const cache = GRIST_CACHES[charId];
  if (!cache) return 0;
  return cache.limits?.[type] ?? cache.limit;
}

export function gristSpeed(charId) {
  return GRIST_CACHES[charId]?.speed || 0;
}

export function gristType(id) {
  return GRIST_BY_ID[id] || null;
}

// Each recipe names the battle stage key it raises (keys of battler.stages, see battle/battleCombat.js), or `heal`
// (a share of max HP). The cost is paid when the potion is alchemized or duplicated (mapAlchemy.js).
export const POTIONS = {
  heal: { id: 'heal', name: 'Garnet Restorative', stat: 'HEAL 25% HP', stage: null, heal: 0.25, accent: 'garnet', ingredient: 'bandage', cost: { build: 1000, garnet: 1000 } },
  atk: { id: 'atk', name: 'Ruby Draught', stat: '+1 ATK', stage: 'attack', accent: 'ruby', ingredient: 'chainsaw', cost: { build: 1000, ruby: 1500 } },
  def: { id: 'def', name: 'Shale Tonic', stat: '+1 DEF', stage: 'defense', accent: 'shale', ingredient: 'turtleShell', cost: { build: 1000, shale: 1500 } },
  spatk: { id: 'spatk', name: 'Amber Elixir', stat: '+1 SP.ATK', stage: 'specialAttack', accent: 'amber', ingredient: 'blowTorch', cost: { build: 1000, amber: 1500 } },
  spdef: { id: 'spdef', name: 'Cobalt Philter', stat: '+1 SP.DEF', stage: 'specialDefense', accent: 'cobalt', ingredient: 'handMirror', cost: { build: 1000, cobalt: 1500 } },
  speed: { id: 'speed', name: 'Quartz Fizz', stat: '+1 SPEED', stage: 'speed', accent: 'quartz', ingredient: 'rollerSkate', cost: { build: 1000, quartz: 1500 } }
};

export const POTION_IDS = Object.keys(POTIONS);

// A new game starts with 50 Build plus the grist the comic gives the page's POV character at this page
// (GameEmbed passes it as ?grist=Ruby:15,Quartz:12). The standalone game page has no parameter.
const BASE_BUILD = 50;
export function startingGrist() {
  const grist = blankCaches();
  grist.opal.build = clampToLimit('opal', 'build', BASE_BUILD);
  const comic = comicGrist();
  for (const [id, n] of Object.entries(comic)) grist.opal[id] = clampToLimit('opal', id, grist.opal[id] + n);
  return grist;
}

// One cache per player, every grist type at 0.
function emptyCache() {
  const cache = {};
  GRIST_IDS.forEach((id) => { cache[id] = 0; });
  return cache;
}

function blankCaches() {
  return Object.fromEntries(GRIST_PLAYERS.map((charId) => [charId, emptyCache()]));
}

// Parses ?grist=Ruby:15,Quartz:12 (names in any case). Unknown names and bad numbers are skipped.
export function comicGrist() {
  const out = {};
  let raw = null;
  try { raw = new URLSearchParams(window.location.search).get('grist'); } catch (e) { raw = null; }
  if (!raw) return out;
  for (const part of raw.split(',')) {
    const [name, value] = part.split(':');
    const id = String(name || '').trim().toLowerCase();
    const n = Math.floor(Number(value));
    if (GRIST_BY_ID[id] && n > 0) out[id] = n;
  }
  return out;
}

export function startingPotions() {
  return Object.fromEntries(POTION_IDS.map((id) => [id, 0]));
}

const clampGrist = (n) => Math.min(GRIST_CAP, Math.max(0, Math.floor(Number(n) || 0)));
function clampToLimit(charId, type, n) {
  return Math.min(gristLimit(charId, type), clampGrist(n));
}

// Saves older than typed grist store a plain number: that number becomes Isabela's Build (she made it all). Saves
// from the shared pool (before per-player caches) have grist ids at the top level: all of it goes to Isabela too.
// Missing keys default to 0. Every amount is clamped to its player's limit.
export function normalizeGrist(saved) {
  if (saved === undefined || saved === null) return startingGrist();
  const grist = blankCaches();
  if (typeof saved === 'number') {
    grist.isabela.build = clampToLimit('isabela', 'build', saved);
    return grist;
  }
  const perPlayer = GRIST_PLAYERS.some((charId) => saved[charId] && typeof saved[charId] === 'object');
  if (!perPlayer) {
    GRIST_IDS.forEach((id) => { grist.isabela[id] = clampToLimit('isabela', id, saved[id]); });
    return grist;
  }
  GRIST_PLAYERS.forEach((charId) => {
    GRIST_IDS.forEach((id) => { grist[charId][id] = clampToLimit(charId, id, saved[charId]?.[id]); });
  });
  return grist;
}

export function normalizePotions(saved) {
  const potions = startingPotions();
  if (saved && typeof saved === 'object') {
    POTION_IDS.forEach((id) => {
      potions[id] = Math.min(POTION_MAX, Math.max(0, Math.floor(Number(saved[id]) || 0)));
    });
  }
  return potions;
}

// Full amount with separators: "1,500", or "a zillion" for exactly ZILLION.
export function formatGristAmount(n) {
  if (n === ZILLION) return 'a zillion';
  return Math.floor(n).toLocaleString('en-US');
}

// Short amount for tight spaces (icon grids, the HUD): 950, 9,999, 12.5k, 340k, 4.2M, ZILLION.
export function formatGristShort(n) {
  n = Math.floor(n || 0);
  if (n >= ZILLION) return 'ZILLION';
  if (n >= 1000000) return `${trim1(n / 1000000)}M`;
  if (n >= 10000) return `${n >= 100000 ? Math.floor(n / 1000) : trim1(n / 1000)}k`;
  return n.toLocaleString('en-US');
}
const trim1 = (x) => (Math.floor(x * 10) / 10).toString();

// "1,000 Build + 1,500 Ruby", "a zillion Zillium"
export function formatCost(cost) {
  return Object.entries(cost).map(([type, n]) => `${formatGristAmount(n)} ${GRIST_NAMES[type] || type}`).join(' + ');
}

// Every grist method takes an optional charId: the player whose cache it reads or changes (default: the current
// character). Chests and battle drops pay the current character; alchemy and chasms pay ALCHEMIST.
export const gristMethods = {
  getGrist(type, charId = this.currentCharacter) {
    return this.grist[charId]?.[type] || 0;
  },

  // What the whole party holds of a type (quests and the comic page use this).
  totalGrist(type) {
    return GRIST_PLAYERS.reduce((sum, charId) => sum + this.getGrist(type, charId), 0);
  },

  // How much more of a type this player's cache can take.
  gristRoom(charId, type) {
    return Math.max(0, gristLimit(charId, type) - this.getGrist(type, charId));
  },

  // Clamps to the player's limit and returns the new amount held. Does not save; the caller saves with its own change.
  addGrist(type, amount, charId = this.currentCharacter) {
    const cache = this.grist[charId];
    if (!cache || !(type in cache)) return 0;
    const next = clampToLimit(charId, type, cache[type] + Number(amount || 0));
    cache[type] = next;
    return next;
  },

  // All or nothing: returns false (and spends nothing) unless every cost is covered. Does not save.
  spendGrist(costs, charId = this.currentCharacter) {
    if (!this.canAffordGrist(costs, charId)) return false;
    for (const [type, n] of Object.entries(costs)) this.grist[charId][type] -= n;
    return true;
  },

  canAffordGrist(costs, charId = this.currentCharacter) {
    return Object.entries(costs).every(([type, n]) => this.getGrist(type, charId) >= n);
  },

  // Names of the grist types a cost is short of, e.g. ['Ruby'].
  missingGrist(costs, charId = this.currentCharacter) {
    return Object.keys(costs).filter((type) => this.getGrist(type, charId) < costs[type]).map((type) => GRIST_NAMES[type]);
  },

  // Potions held of a kind: the potion cards in the sylladex (paired or lonely; see pairDeck.js).
  getPotion(id) {
    return this.sylladexCount(`potion:${id}`);
  },

  // Drinks one paired potion. Returns false when none is paired (a lonely potion cannot be drunk). Saves on success.
  usePotion(id) {
    if (!POTIONS[id] || !this.usePotionCard(id)) return false;
    this.save();
    return true;
  },

  // Tells the comic page around the game (if any) the current grist, keyed by the comic's grist names, so its
  // blood sprite can show it live. Sent only when something changed. GameState.save() and load() call this.
  broadcastGrist() {
    if (typeof window === 'undefined' || window.parent === window) return;
    const grist = {};
    // The comic shows the party total: its blood sprite has no notion of players.
    GRIST_TYPES.forEach((t) => { grist[t.name] = this.totalGrist(t.id); });
    const key = JSON.stringify(grist);
    if (key === this._lastGristBroadcast) return;
    this._lastGristBroadcast = key;
    try {
      window.parent.postMessage({ type: 'SWITCH_GRIST', grist }, window.location.origin);
    } catch (e) {
      // No parent page to tell: nothing to do.
    }
  }
};
