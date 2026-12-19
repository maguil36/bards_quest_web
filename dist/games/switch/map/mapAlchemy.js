// mapAlchemy.js: Isabela's alchemy, Sburb style. Items are punched onto cards (the Punch Designix), then two cards
// (or one) go into the Alchemiter, joined by && or ||, and the result is made for a flat grist cost. Punching reads an
// item's captcha code, so the item is never used up and neither are punched cards. A blank card is used up per punch.
// Data plus a method object (alchemyMethods) that mapCharacters.js mixes into GameState, so `this` is the GameState.
// The window is mapAlchemizerUI.js (+ Render, Pages). Which cards are usable (fetchable) is in pairDeck.js and map/sylladex/binary.js.
//
// Item tokens are strings: 'kit:<id>' (KIT_ITEMS), 'weapon:<id>' (an axe), 'potion:<id>' (POTIONS), 'item:<id>'
// (CRAFTED_ITEMS), 'card:blank' (the Captchalogue Card) and 'card:deck' (the Captchalogue Deck). The order of the two
// cards in a recipe does not matter.

import { POTIONS, POTION_MAX, ZILLION, ALCHEMIST, gristType, formatCost } from './mapGrist.js';
import { WEAPON_DATABASE } from '../battle/battleCombatData.js';
import { weaponIcon } from './mapStrife.js';
import { SYLLADEX_ITEMS } from './sylladex/items.js';

const PIC_DIR = 'images/sburb/';

// Her kit is always on hand: never used up. `pic` is a file in images/sburb/; Diamond and Zillium use their grist
// icons (`grist`). A kit item can be duplicated for KIT_COST.
export const KIT_ITEMS = [
  { id: 'vial', name: 'Empty Vial', pic: 'kit-vial.svg' },
  { id: 'bandage', name: 'Bandage', pic: 'kit-bandage.svg' },
  { id: 'chainsaw', name: 'Chainsaw', pic: 'kit-chainsaw.svg' },
  { id: 'turtleShell', name: 'Turtle Shell', pic: 'kit-turtleShell.svg' },
  { id: 'blowTorch', name: 'Blow Torch', pic: 'kit-blowTorch.svg' },
  { id: 'handMirror', name: 'Hand Mirror', pic: 'kit-handMirror.svg' },
  { id: 'rollerSkate', name: 'Roller Skate', pic: 'kit-rollerSkate.svg' },
  { id: 'diamond', name: 'Diamond', grist: 'diamond' }
];
const KIT_BY_ID = Object.fromEntries(KIT_ITEMS.map((k) => [k.id, k]));
export const KIT_COST = { build: 100 };
export const AXE_COPY_COST = { build: 500 };

// Items made by recipes (|| and &&). `from` is the pair of kit items that makes it (see RECIPES). They have no art yet:
// `pic` is a placeholder in images/sburb/. None of the costs use Zillium (the Axe of Zillyhoo needs all of it, as grist).
export const CRAFTED_ITEMS = [
  { id: 'rocketSkate', name: 'Rocket Skate', pic: 'generic.svg', from: ['blowTorch', 'rollerSkate'], cost: { build: 300, sulfur: 200 }, description: 'A roller skate with a blow torch strapped to the heel. Fast, briefly.' },
  { id: 'heliograph', name: 'Heliograph', pic: 'generic.svg', from: ['blowTorch', 'handMirror'], cost: { build: 250, amber: 200 }, description: 'A signal mirror that brings its own sunshine.' },
  { id: 'shellCompact', name: 'Shell Compact', pic: 'generic.svg', from: ['turtleShell', 'handMirror'], cost: { build: 200, shale: 200 }, description: 'A pocket mirror with a shell for a lid.' },
  { id: 'shellCast', name: 'Shell Cast', pic: 'generic.svg', from: ['bandage', 'turtleShell'], cost: { build: 200, garnet: 150, shale: 150 }, description: 'A cast as hard as a shell.' },
  { id: 'kneePad', name: 'Knee Pad', pic: 'generic.svg', from: ['bandage', 'rollerSkate'], cost: { build: 150, quartz: 150 }, description: 'Padding for the falls a skate promises.' },
  { id: 'prismMirror', name: 'Prism Mirror', pic: 'generic.svg', from: ['diamond', 'handMirror'], cost: { build: 300, diamond: 300 }, description: 'It splits light into every colour of grist.' },
  { id: 'shellSaw', name: 'Shell Saw', pic: 'generic.svg', from: ['chainsaw', 'turtleShell'], cost: { build: 300, rust: 200 }, description: 'A saw that hides in its own shell.' },
  { id: 'zillySkate', name: 'Zilly Skate', pic: 'generic.svg', from: ['item:zilliumSantaStatue', 'rollerSkate'], cost: { build: 600, quartz: 300 }, description: 'A skate of pure zillium. Nobody can explain the wheels.' },
  { id: 'jeweledBandage', name: 'Jeweled Bandage', pic: 'generic.svg', from: ['diamond', 'bandage'], cost: { build: 200, diamond: 200 }, description: 'A bandage studded with diamonds. It heals nothing, beautifully.' }
];
// Items Isabela finds on the map (never in her start set; see pairDeck.js PAIR_START_TOKENS). Their explicit tag is MISC.
// `dupCost` is what a duplicate costs (crafted items duplicate at their recipe cost instead).
export const FOUND_ITEMS = [
  { id: 'zilliumSantaStatue', name: 'Zillium Santa Statue', tag: 'MISC', pic: 'generic.svg', dupCost: { build: 300 }, description: 'A statue of Santa cast in solid zillium. Heavier than it has any right to be.' },
  { id: 'zilliumSandingBlock', name: 'Zillium Sanding Block', tag: 'MISC', pic: 'generic.svg', dupCost: { build: 300 }, description: 'A block of zillium grit for polishing zillium. Whoever owned the statue meant to finish it.' },
  { id: 'aceOfZillyhoo', name: 'The Ace of Zillyhoo', tag: 'MISC', pic: 'generic.svg', dupCost: { build: 300 }, description: 'A playing card. The axe on it looks familiar.' }
];
const CRAFTED_BY_ID = Object.fromEntries([...CRAFTED_ITEMS, ...FOUND_ITEMS].map((c) => [c.id, c]));

// Alchemizing a second Captchalogue Card from a punched one costs this much Build.
export const BLANK_CARD_COST = { build: 20 };
export const BLANK_TOKEN = 'card:blank';
export const DECK_TOKEN = 'card:deck';
export const GENERIC_NAME = 'Perfectly Generic Object';
export const OPS = ['&&', '||'];

// Isabela's axes (axekind). Ids match battle/battleCombatData.js WEAPON_DATABASE, which holds power and ability.
// `forAlexis`: Isabela will hand Alexis a copy of it (never the Axe of Zillyhoo, never the plain Axe).
export const AXES = {
  axe: { id: 'axe', name: 'Axe', forAlexis: false },
  chainAxe: { id: 'chainAxe', name: 'Chain Axe', forAlexis: true },
  diamondAxe: { id: 'diamondAxe', name: 'Diamond Axe', forAlexis: true },
  flameAxe: { id: 'flameAxe', name: 'Flame Axe', forAlexis: true },
  zillyhooAxe: { id: 'zillyhooAxe', name: 'The Axe of Zillyhoo', forAlexis: false }
};
export const ALEXIS_BASE_WEAPON = 'whip';
// Alexis's own weapons (whipkind and rpgkind); the whip is the one she starts holding.
export const ALEXIS_OWN_WEAPONS = [ALEXIS_BASE_WEAPON, 'rpg'];

// What Alexis gets when she steals from someone (gameState.stolenWeapons.stolen holds the owners' ids, in order).
// Isabela is not here: she hands Alexis one of her axes instead (giveAxeToAlexis). Victor's blade is never taken.
export const STOLEN_WEAPONS = {
  opal: 'inferiorPolearm',
  nicholas: 'inferiorRifle',
  austine: 'inferiorCrossbow',
  chloe: 'inferiorDualKnife',
  tyson: 'inferiorBallAndChain'
};

// A `from` entry is a kit id, or a full token when it contains ':' (an item the player finds).
function tokenOf(x) {
  return x.includes(':') ? x : `kit:${x}`;
}

// Every combination. `op` is '&&' or '||'. `result` is { kind: 'potion' | 'weapon' | 'item', id }. Potion costs come
// from POTIONS; axe costs are here; item costs are in CRAFTED_ITEMS. Any other pair, or the same pair with the other
// operator, makes only a Perfectly Generic Object, which cannot be made.
export const RECIPES = [
  ...Object.values(POTIONS).map((p) => ({ id: `potion:${p.id}`, op: '&&', a: 'kit:vial', b: `kit:${p.ingredient}`, result: { kind: 'potion', id: p.id }, cost: p.cost })),
  { id: 'weapon:chainAxe', op: '&&', a: 'weapon:axe', b: 'kit:chainsaw', result: { kind: 'weapon', id: 'chainAxe' }, cost: { build: 300, rust: 200 } },
  { id: 'weapon:diamondAxe', op: '&&', a: 'weapon:axe', b: 'kit:diamond', result: { kind: 'weapon', id: 'diamondAxe' }, cost: { build: 400, diamond: 800 } },
  { id: 'weapon:flameAxe', op: '&&', a: 'weapon:axe', b: 'kit:blowTorch', result: { kind: 'weapon', id: 'flameAxe' }, cost: { build: 300, sulfur: 500 } },
  { id: 'weapon:zillyhooAxe', op: '&&', a: 'weapon:axe', b: 'item:zilliumSantaStatue', result: { kind: 'weapon', id: 'zillyhooAxe' }, cost: { zillium: ZILLION } },
  ...CRAFTED_ITEMS.map((c) => ({ id: `item:${c.id}`, op: '||', a: tokenOf(c.from[0]), b: tokenOf(c.from[1]), result: { kind: 'item', id: c.id }, cost: c.cost }))
];

export function findRecipe(tokenA, tokenB, op = '&&') {
  if (!tokenA || !tokenB) return null;
  return RECIPES.find((r) => r.op === op && ((r.a === tokenA && r.b === tokenB) || (r.a === tokenB && r.b === tokenA))) || null;
}

// Display name of an item token, e.g. 'kit:vial' -> 'Empty Vial'.
export function tokenName(token) {
  const [kind, id] = String(token || '').split(':');
  if (kind === 'kit') return KIT_BY_ID[id]?.name || id;
  if (kind === 'weapon') return AXES[id]?.name || id;
  if (kind === 'potion') return POTIONS[id]?.name || id;
  if (kind === 'item') return CRAFTED_BY_ID[id]?.name || SYLLADEX_ITEMS[id]?.name || id;
  if (token === BLANK_TOKEN) return 'Captchalogue Card';
  if (token === DECK_TOKEN) return 'Captchalogue Deck';
  return '';
}

// The picture (a path relative to the game's index.html) for an item token, or 'generic' for the Perfectly Generic Object.
export function tokenPic(token) {
  if (token === 'generic') return `${PIC_DIR}generic.svg`;
  const [kind, id] = String(token || '').split(':');
  if (kind === 'kit') {
    const k = KIT_BY_ID[id];
    return k?.grist ? gristType(k.grist).icon : `${PIC_DIR}${k?.pic || 'generic.svg'}`;
  }
  if (kind === 'weapon') return weaponIcon(id);
  if (kind === 'potion') return `${PIC_DIR}potion-${id}.svg`;
  if (kind === 'item') return `${PIC_DIR}${CRAFTED_BY_ID[id]?.pic || 'generic.svg'}`;
  if (token === BLANK_TOKEN) return `${PIC_DIR}card-blank.svg`;
  return `${PIC_DIR}generic.svg`;
}

export function resultToken(result) {
  return `${result.kind}:${result.id}`;
}

// A token a punch or a card can hold as an item: kit, axe, potion or crafted item (not the blank card or the deck).
export function isItemToken(token) {
  const [kind, id] = String(token || '').split(':');
  return (kind === 'kit' && !!KIT_BY_ID[id]) || (kind === 'weapon' && !!AXES[id]) || (kind === 'potion' && !!POTIONS[id])
    || (kind === 'item' && (!!CRAFTED_BY_ID[id] || !!SYLLADEX_ITEMS[id]));
}

// The cost to duplicate one card of a token (see duplicatePreview). null when it cannot be duplicated.
export function duplicateCost(token) {
  const [kind, id] = String(token || '').split(':');
  if (token === BLANK_TOKEN) return BLANK_CARD_COST;
  if (kind === 'kit') return KIT_COST;
  if (kind === 'weapon') return AXE_COPY_COST;
  if (kind === 'potion') return POTIONS[id]?.cost || null;
  if (kind === 'item') {
    const item = CRAFTED_BY_ID[id];
    if (item) return item.dupCost || item.cost;
    // A generic map find (map/sylladex/items.js) she picked up copies like a kit item.
    return SYLLADEX_ITEMS[id] ? KIT_COST : null;
  }
  return null;
}

export function lonelyMessage(token, action) {
  return `The ${tokenName(token)} is locked: fetch it first, then it can be ${action}`;
}

// Her cards are in her sylladex (sylladexState.js, pairDeck.js), not here.
export function startingAlchemy() {
  return {
    isabelaWeapons: ['axe'], isabelaEquipped: 'axe', alexisAxe: null, alexisStart: ALEXIS_BASE_WEAPON,
    blankCards: 1, punched: [BLANK_TOKEN]
  };
}

// Old saves lack blankCards and punched (they get the new-game defaults); unknown tokens are dropped. The old
// `known` recipe list is ignored. `savedDeck` is her saved sylladex deck (sylladexMeta.isabela), read for the axes she owns.
export function normalizeAlchemy(saved, savedDeck = null) {
  const a = startingAlchemy();
  if (!saved || typeof saved !== 'object') return a;
  if (Array.isArray(saved.isabelaWeapons)) {
    a.isabelaWeapons = ['axe', ...saved.isabelaWeapons.filter((id) => AXES[id] && id !== 'axe')];
  }
  if (a.isabelaWeapons.includes(saved.isabelaEquipped)) a.isabelaEquipped = saved.isabelaEquipped;
  if (AXES[saved.alexisAxe]?.forAlexis && a.isabelaWeapons.includes(saved.alexisAxe)) a.alexisAxe = saved.alexisAxe;
  if (typeof saved.alexisStart === 'string') a.alexisStart = saved.alexisStart;
  if (Number.isFinite(saved.blankCards)) a.blankCards = Math.max(0, Math.floor(saved.blankCards));
  // A punched axe is kept only if she owns it: in her specibus, or as a card in her saved sylladex (old or new shape).
  const oldCards = Array.isArray(saved.sylladex?.cards) ? saved.sylladex.cards.map((c) => String(c?.token || '')) : [];
  const deckCards = savedDeck && Array.isArray(savedDeck.slots)
    ? [...savedDeck.slots.map((s) => s?.item), ...(Array.isArray(savedDeck.hand) ? savedDeck.hand.map((h) => h?.item) : [])]
    : [];
  const cardTokens = [...oldCards, ...deckCards.filter((t) => typeof t === 'string')];
  const ownedAxes = new Set([...a.isabelaWeapons, ...cardTokens.filter((t) => t.startsWith('weapon:')).map((t) => t.slice(7))]);
  const ownsAxe = (t) => {
    const [kind, id] = String(t).split(':');
    return kind !== 'weapon' || ownedAxes.has(id);
  };
  if (Array.isArray(saved.punched)) {
    a.punched = [...new Set(saved.punched.filter((t) => t === BLANK_TOKEN || (isItemToken(t) && ownsAxe(t))))];
  }
  return a;
}

export const alchemyMethods = {
  // The items Isabela can punch onto a card: the paired item tokens (see pairDeck.js). Blank cards are not items;
  // they live in the cards panel.
  punchableItems() {
    return this.pairedTokens().filter((t) => t !== BLANK_TOKEN && t !== DECK_TOKEN);
  },

  // Punches one item onto a blank card. The item must be paired, and so must the Captchalogue Card. The item is not
  // used up (its captcha code is read); the blank card is. Returns { ok, message }. Saves on success.
  punchCard(token) {
    const a = this.alchemy;
    if (!isItemToken(token)) return { ok: false, message: 'Isabela has nothing like that to punch' };
    if (!this.isPaired(token)) return { ok: false, message: lonelyMessage(token, 'punched') };
    if (!this.isPaired(BLANK_TOKEN)) return { ok: false, message: lonelyMessage(BLANK_TOKEN, 'used to punch') };
    if (a.punched.includes(token)) return { ok: false, message: `You already have a card for the ${tokenName(token)}` };
    if (a.blankCards < 1) return { ok: false, message: 'You have no blank punch cards' };
    a.blankCards -= 1;
    a.punched.push(token);
    this.save();
    return { ok: true, message: `Punched a card for the ${tokenName(token)}!` };
  },

  // What the card(s) in the slots would make, for the window. null when both are empty. With one card it is a
  // duplicate of that item; with two it is the recipe for (a, op, b), else a Perfectly Generic Object. A lonely card
  // in a slot is blocked. { kind: 'recipe' | 'duplicate' | 'generic' | 'lonely', recipe, token, name, cost, costText,
  // canAfford, missing, blocked }. `blocked` is why it cannot be made even with the grist (a note for the window), else null.
  alchemyPreview(tokenA, tokenB, op = '&&') {
    const tokens = [tokenA, tokenB].filter(Boolean);
    if (tokens.length === 2 && tokens[0] === tokens[1]) tokens.pop();
    if (!tokens.length) return null;
    const lonely = tokens.find((t) => !this.isPaired(t));
    if (lonely) {
      return this.previewOf({ kind: 'lonely', recipe: null, token: 'generic', name: GENERIC_NAME, cost: {}, blocked: lonelyMessage(lonely, 'alchemized') });
    }
    if (tokens.length === 1) return this.duplicatePreview(tokens[0]);
    const recipe = findRecipe(tokens[0], tokens[1], op);
    if (!recipe) return this.previewOf({ kind: 'generic', recipe: null, token: 'generic', name: GENERIC_NAME, cost: {}, blocked: 'It cannot be made' });
    return this.recipePreview(recipe);
  },

  recipePreview(recipe) {
    const { kind, id } = recipe.result;
    let blocked = null;
    if (kind === 'weapon' && (this.alchemy.isabelaWeapons.includes(id) || this.sylladexCount(`weapon:${id}`) > 0)) {
      blocked = `Isabela already has the ${AXES[id].name}`;
    }
    if (kind === 'potion' && this.getPotion(id) >= POTION_MAX) blocked = `You already hold ${POTION_MAX} ${POTIONS[id].name}s`;
    const token = resultToken(recipe.result);
    return this.previewOf({ kind: 'recipe', recipe, token, name: tokenName(token), cost: recipe.cost, blocked });
  },

  // One card in the Alchemiter: a copy of its item (see duplicateCost). The Captchalogue Deck cannot be copied; a
  // potion stops at POTION_MAX.
  duplicatePreview(token) {
    const [kind, id] = token.split(':');
    let blocked = null;
    if (token === DECK_TOKEN) blocked = "The Captchalogue Deck can't be duplicated";
    if (kind === 'potion' && this.getPotion(id) >= POTION_MAX) blocked = `You already hold ${POTION_MAX} ${POTIONS[id].name}s`;
    const cost = duplicateCost(token) || {};
    return this.previewOf({ kind: 'duplicate', recipe: null, token, name: tokenName(token), cost, blocked });
  },

  previewOf(p) {
    return { ...p, costText: formatCost(p.cost), canAfford: this.canAffordGrist(p.cost, ALCHEMIST), missing: this.missingGrist(p.cost, ALCHEMIST) };
  },

  // Makes whatever the card(s) in the slots combine into. The cards must be punched and paired. The cards are never
  // used up. The result enters the sylladex as a new card (lonely or paired, then settled); a duplicated blank card
  // only adds to the blank count. Returns { ok, message }. Saves on success.
  alchemizeCards(tokenA, tokenB, op = '&&') {
    const preview = this.alchemyPreview(tokenA, tokenB, op);
    if (!preview) return { ok: false, message: 'Put a card in a slot first' };
    for (const t of [tokenA, tokenB]) {
      if (t && !this.alchemy.punched.includes(t)) return { ok: false, message: `You have no punched card for the ${tokenName(t)}` };
    }
    if (preview.blocked) return { ok: false, message: `${preview.blocked}` };
    if (!preview.canAfford) return { ok: false, message: `Not enough ${preview.missing.join(' and ')} grist` };
    this.spendGrist(preview.cost, ALCHEMIST);
    const token = preview.token;
    const [kind, id] = token.split(':');
    let note = '';
    if (preview.kind === 'duplicate' && token === BLANK_TOKEN) {
      this.alchemy.blankCards += 1;
    } else {
      this.addSylladexCard(token);
      if (!this.isPaired(token)) note = ` It is locked until it can be fetched.`;
    }
    // The Axe of Zillyhoo is the weapon upgrade Isabela's quest asks for (step isabela_5, check weapon_upgrade).
    if (kind === 'weapon' && id === 'zillyhooAxe') {
      if (!this.weaponUpgrades) this.weaponUpgrades = {};
      this.weaponUpgrades.isabela = true;
    }
    this.save();
    return { ok: true, message: `${preview.kind === 'duplicate' ? 'Duplicated' : 'Alchemized'} ${preview.name}!${note}` };
  },

  equipIsabelaWeapon(id) {
    if (!this.alchemy.isabelaWeapons.includes(id)) return false;
    this.alchemy.isabelaEquipped = id;
    this.save();
    return true;
  },

  // The name of the weapon Alexis takes from a character ('Inferior Rifle'), or null (STOLEN_WEAPONS).
  stolenWeaponName(ownerId) {
    return WEAPON_DATABASE[STOLEN_WEAPONS[ownerId]]?.name || null;
  },

  // Axes Isabela can hand Alexis: the ones she has made, minus the plain Axe and the Axe of Zillyhoo.
  alexisAxeChoices() {
    return this.alchemy.isabelaWeapons.filter((id) => AXES[id]?.forAlexis);
  },

  // Isabela hands Alexis a copy of one axe (replacing any axe Alexis had from her). Saves on success.
  giveAxeToAlexis(id) {
    if (!this.alexisAxeChoices().includes(id)) return false;
    if (this.alchemy.alexisStart === this.alchemy.alexisAxe) this.alchemy.alexisStart = id;
    this.alchemy.alexisAxe = id;
    this.save();
    return true;
  },

  // Chooses the weapon a character starts a battle holding, from their strife deck (the strife portfolio in the
  // Items window). Isabela: which axe she holds. Alexis: any weapon in her deck. Returns false otherwise.
  setStartingWeapon(characterId, weaponId) {
    if (characterId === 'isabela') return this.equipIsabelaWeapon(weaponId);
    if (characterId === 'alexis' && this.getWeaponDeck('alexis').includes(weaponId)) {
      this.alchemy.alexisStart = weaponId;
      this.save();
      return true;
    }
    return false;
  },

  // The weapon a character starts a battle holding, or null to use DEFAULT_WEAPONS (battle/battleCombatData.js).
  getEquippedWeapon(characterId) {
    if (characterId === 'isabela') return this.alchemy.isabelaEquipped;
    if (characterId === 'alexis') {
      const deck = this.getWeaponDeck('alexis');
      return deck.includes(this.alchemy.alexisStart) ? this.alchemy.alexisStart : ALEXIS_BASE_WEAPON;
    }
    return null;
  },

  // A character's strife deck (ALTERNATE cycles it), or null to use [their default weapon].
  getWeaponDeck(characterId) {
    if (characterId === 'isabela') return [...this.alchemy.isabelaWeapons];
    if (characterId === 'alexis') {
      // Her own whip and RPG, one weapon per person she has stolen from (in steal order), then the axe from Isabela.
      const stolen = (this.stolenWeapons?.stolen || []).map((owner) => STOLEN_WEAPONS[owner]).filter(Boolean);
      const deck = [...ALEXIS_OWN_WEAPONS, ...new Set(stolen)];
      if (this.alchemy.alexisAxe) deck.push(this.alchemy.alexisAxe);
      return deck;
    }
    return null;
  }
};
