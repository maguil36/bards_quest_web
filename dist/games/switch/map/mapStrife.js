// mapStrife.js: strife specibi for the Items and Alchemizer windows. Which kind (abstratus) each weapon belongs to,
// its icon in public/images/rage, a character's strife cards (one per kind they hold), and captcha codes for items.
// Data and pure functions only; weapon ownership lives in GameState (mapAlchemy.js getWeaponDeck/getEquippedWeapon).

import { DEFAULT_WEAPONS } from '../battle/battleCombatData.js';

export const RAGE_DIR = '../../images/rage/';
export const STRIFE_CARD_IMAGE = RAGE_DIR + 'Strifecard.webp';

// Two kinds of picture: the KIND icon (a black silhouette, Strifecard window: the specibus) and the WEAPON art
// (full colour, images/rage/weapons/<weaponId>.webp: the actual item). kind: the abstratus word on the card
// ("axe" -> "axekind").
const WEAPON_STRIFE = {
  fist: { kind: 'fist' },
  polearm: { kind: 'polearm' },
  whip: { kind: 'whip' },
  dualKnife: { kind: 'knife' },
  rifle: { kind: 'rifle' },
  crossbow: { kind: 'crossbow' },
  ballAndChain: { kind: 'ballandchain' },
  glitchDisc: { kind: 'disc' },
  rpg: { kind: 'rpg' },
  axe: { kind: 'axe' },
  chainAxe: { kind: 'axe' },
  diamondAxe: { kind: 'axe' },
  flameAxe: { kind: 'axe' },
  zillyhooAxe: { kind: 'axe' },
  inferiorPolearm: { kind: 'polearm' },
  inferiorRifle: { kind: 'rifle' },
  inferiorCrossbow: { kind: 'crossbow' },
  inferiorDualKnife: { kind: 'knife' },
  inferiorBallAndChain: { kind: 'ballandchain' }
};

// The kind's own card picture (the plain weapon of that kind).
const KIND_ICON = { ballandchain: 'Ballandchainkind.webp', fist: 'Fistkind.webp', polearm: 'Polearmkind.webp', whip: 'Whipkind.webp', knife: 'Knifekind.webp', rifle: 'Riflekind.webp', crossbow: 'Crossbowkind.webp', disc: 'Disckind.webp', rpg: 'Rpgkind.webp', axe: 'Axekind.webp', blade: 'Bladekind.webp', bow: 'Bowkind.webp' };

export function weaponKind(weaponId) {
  return WEAPON_STRIFE[weaponId]?.kind || 'fist';
}

// The weapon's colour art. Every id in WEAPON_STRIFE has a file; anything else shows the fist.
export function weaponIcon(weaponId) {
  return `${RAGE_DIR}weapons/${WEAPON_STRIFE[weaponId] ? weaponId : 'fist'}.webp`;
}

export function kindIcon(kind) {
  return RAGE_DIR + (KIND_ICON[kind] || 'Fistkind.webp');
}

// A character's strife deck and the weapon they start a battle holding (GameState first, then DEFAULT_WEAPONS).
export function strifeDeck(gameState, charId) {
  const start = gameState.getEquippedWeapon?.(charId) || DEFAULT_WEAPONS[charId] || 'fist';
  const deck = gameState.getWeaponDeck?.(charId) || [start];
  return { deck, start };
}

// One strife card per kind the character holds, in deck order:
// [{ kind, label: 'axekind', icon, weapons: [ids of that kind], active: id shown in the card window, isStart }].
// The card's window shows the starting weapon if it is of this kind, else the kind's first weapon.
export function strifeCards(gameState, charId) {
  const { deck, start } = strifeDeck(gameState, charId);
  const cards = [];
  for (const id of deck) {
    const kind = weaponKind(id);
    let card = cards.find((c) => c.kind === kind);
    if (!card) {
      card = { kind, label: `${kind}kind`, icon: kindIcon(kind), weapons: [], active: id, isStart: false };
      cards.push(card);
    }
    card.weapons.push(id);
    if (id === start) { card.active = id; card.isStart = true; }
  }
  return cards;
}

// Homestuck-style 8-character captcha code for an item id (stable, made from the id).
const CODE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?';
export function captchaCode(itemId) {
  let h = 2166136261;
  for (const ch of String(itemId)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  let code = '';
  for (let i = 0; i < 8; i++) { code += CODE_CHARS[h % CODE_CHARS.length]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; }
  return code;
}
