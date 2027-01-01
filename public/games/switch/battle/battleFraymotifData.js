// battleFraymotifData.js: Fraymotif ability definitions and the per-character Fraymotif backgrounds.
// The definitions live in battle/fraymotifs/<character>.js (the registry: battle/fraymotifs/registry.js; the API for
// builders: battle/fraymotifs/README.md). This module collects them into FRAYMOTIF_ABILITIES for the menus and the engine.
// Joint fraymotifs: an ability may carry `partners: ['alexis']`, the other characters who must be in the same strife
// and alive (hp > 0) for the caster to use it. It is listed under the caster. `partners: 'party'` means every living ally
// (KO'd allies are ignored, and their charge does not count). The cost comes from the pooled charge of the caster and
// those partners: the caster pays first, then each partner in order (pooledCharge, spendPooledCharge).
// Helpers below: fraymotifCast, missingPartners, partnerNames, pooledCharge, chargeShares, spendPooledCharge,
// getFraymotifPartnerHexes.

import { getCharacterAspect } from '../constants.js';
import { registerFraymotifs } from './fraymotifs/registry.js';
import { FRAYMOTIFS as ALEXIS } from './fraymotifs/alexis.js';
import { FRAYMOTIFS as TYSON } from './fraymotifs/tyson.js';
import { FRAYMOTIFS as CHLOE } from './fraymotifs/chloe.js';
import { FRAYMOTIFS as ISABELA } from './fraymotifs/isabela.js';
import { FRAYMOTIFS as OPAL } from './fraymotifs/opal.js';
import { FRAYMOTIFS as NICHOLAS } from './fraymotifs/nicholas.js';
import { FRAYMOTIFS as AUSTINE } from './fraymotifs/austine.js';

const FRAYMOTIF_BACKGROUNDS = {
  opal: 'fraymotifs/fraymotif_space.webp',
  isabela: 'fraymotifs/fraymotif_blood.webp',
  tyson: 'fraymotifs/fraymotif_doom.webp',
  chloe: 'fraymotifs/fraymotif_life.webp',
  austine: 'fraymotifs/fraymotif_mind.webp',
  nicholas: 'fraymotifs/fraymotif_light.webp',
  alexis: 'fraymotifs/fraymotif_rage.webp'
};

// Victor has no fraymotifs (no module).
const FRAYMOTIF_MODULES = { alexis: ALEXIS, tyson: TYSON, chloe: CHLOE, isabela: ISABELA, opal: OPAL, nicholas: NICHOLAS, austine: AUSTINE };
registerFraymotifs(FRAYMOTIF_MODULES);

// Each ability is its registry entry plus `character` (the caster's id).
const FRAYMOTIF_ABILITIES = Object.fromEntries(
  Object.entries(FRAYMOTIF_MODULES).map(([id, list]) => [id, list.map((entry) => ({ ...entry, character: id }))])
);

// Menu order: a character's solo fraymotifs first, the joint ones (with partners) after them, each group in the order
// written above. Every menu and index (data-fraymotif-index, executeFraymotif) reads this order.
for (const list of Object.values(FRAYMOTIF_ABILITIES)) {
  list.sort((a, b) => Number(!!a.partners?.length) - Number(!!b.partners?.length));
}

function getFraymotifAbilities(characterId) {
  return FRAYMOTIF_ABILITIES[characterId] || [];
}

function getFraymotifBackground(characterId) {
  return FRAYMOTIF_BACKGROUNDS[characterId] || FRAYMOTIF_BACKGROUNDS.opal;
}

// The partner hexagons of a character's fraymotif screen: [{ aspect, path }] (path under images/battleUI/), one per
// aspect of a joint fraymotif's partner. Every background has the same hexagon banner, and hex/<aspect>.png is a
// full-size transparent image holding only that aspect's coloured hexagon, cut from fraymotif_<aspect>.webp, so laid
// over the background with the same background-size and position it lands exactly on the banner. The screen keeps them
// hidden and shows one only while a joint fraymotif with that partner is hovered or focused
// (css/switch-fraymotif-hover.css, .fm-hex). Only aspects with a background have a hexagon file.
// `allyIds` (the living party, for 'party' fraymotifs): a 'party' fraymotif shows the hexagon of each of them.
const HEX_ASPECTS = new Set(Object.keys(FRAYMOTIF_BACKGROUNDS).map((id) => getCharacterAspect(id)));
function getFraymotifPartnerHexes(characterId, allyIds = []) {
  const own = getCharacterAspect(characterId);
  const aspects = getFraymotifAbilities(characterId)
    .flatMap((a) => (isParty(a) ? allyIds : partnerIds(a)))
    .map((id) => getCharacterAspect(id))
    .filter((aspect) => aspect !== own && HEX_ASPECTS.has(aspect));
  return [...new Set(aspects)].map((aspect) => ({ aspect, path: `fraymotifs/hex/${aspect}.png` }));
}

// The partner list of an ability as an array: [] for a solo one, and for 'party' (see isParty).
function partnerIds(ability) {
  return Array.isArray(ability?.partners) ? ability.partners : [];
}

// partners: 'party' (Bloodborne Ballad): every living ally, whoever they are.
function isParty(ability) {
  return ability?.partners === 'party';
}

// Everyone who takes part in a fraymotif: the caster, then the ability's partners (deduped). A 'party' fraymotif takes
// the caster and every living ally (`allies`, battlers with .id and .hp).
function fraymotifCast(ability, casterId, allies = null) {
  if (isParty(ability)) {
    const living = (allies || []).filter((b) => b && b.hp > 0).map((b) => b.id);
    return [...new Set([casterId, ...living])];
  }
  return [...new Set([casterId, ...partnerIds(ability)])];
}

// Partner ids that are not present among `allies` (battlers with .id and .hp) or are down (hp <= 0). A 'party' fraymotif
// never lacks partners: KO'd allies are simply left out.
function missingPartners(ability, allies) {
  if (isParty(ability)) return [];
  const partners = [...new Set(partnerIds(ability))];
  return partners.filter((id) => !(allies || []).some((b) => b && b.id === id && b.hp > 0));
}

// The partner battlers who can lend charge: each partner present among `allies` and alive (first match per id). For a
// 'party' fraymotif: every living ally except the caster (`ability.character`).
function lendingPartners(ability, allies) {
  if (isParty(ability)) {
    return (allies || []).filter((b) => b && b.hp > 0 && b.id !== ability.character);
  }
  return [...new Set(partnerIds(ability))]
    .map((id) => (allies || []).find((b) => b && b.id === id && b.hp > 0))
    .filter(Boolean);
}

// The charge a cast can draw on: the caster's own (`casterCharge`) plus every living partner's in the strife.
// For a solo fraymotif it is just the caster's.
function pooledCharge(ability, casterCharge, allies) {
  return lendingPartners(ability, allies).reduce((sum, b) => sum + (b.fraymotifCharge || 0), casterCharge || 0);
}

// Who would put how much toward the fraymotif, in paying order: the caster's charge, then each partner in `allies`
// (alive) with theirs. [{ id, amount }]; a solo fraymotif, or one whose partners are away, has the caster only.
function chargeShares(ability, casterId, casterCharge, allies) {
  return [{ id: casterId, amount: casterCharge || 0 }]
    .concat(lendingPartners(ability, allies).map((b) => ({ id: b.id, amount: b.fraymotifCharge || 0 })));
}

// Takes `cost` out of the pool: the caster's charge first, then each partner's in order. Returns who paid what,
// [{ id, paid }] (the caster first, partners only when they paid something). The caller checks the pool covers it.
function spendPooledCharge(ability, caster, allies, cost = ability?.cost || 0) {
  const paid = [];
  let left = cost;
  for (const b of [caster, ...lendingPartners(ability, allies).filter((p) => p !== caster)]) {
    const take = Math.max(0, Math.min(left, b.fraymotifCharge || 0));
    b.fraymotifCharge = (b.fraymotifCharge || 0) - take;
    left -= take;
    if (b === caster || take > 0) paid.push({ id: b.id, paid: take });
    if (left <= 0) break;
  }
  return paid;
}

const capitalise = (id) => (id ? id.charAt(0).toUpperCase() + id.slice(1) : '');

// "Alexis" / "Alexis and Tyson" / "A, B and C".
function partnerNames(ids) {
  const names = (Array.isArray(ids) ? ids : []).map(capitalise);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export {
  FRAYMOTIF_ABILITIES,
  FRAYMOTIF_BACKGROUNDS,
  getFraymotifAbilities,
  getFraymotifBackground,
  getFraymotifPartnerHexes,
  isParty as isPartyFraymotif,
  fraymotifCast,
  chargeShares,
  missingPartners,
  partnerNames,
  pooledCharge,
  spendPooledCharge
};

if (typeof window !== 'undefined') {
  window.getFraymotifAbilities = getFraymotifAbilities;
  window.getFraymotifBackground = getFraymotifBackground;
}
