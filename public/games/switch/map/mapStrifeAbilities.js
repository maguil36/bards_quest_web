// mapStrifeAbilities.js: the plain-language ability line of every strife weapon, for the Strife Portfolio page of the
// Items window (mapItemsStrife.js). Built from the weapon's `ability` code, `onHit` and `protectStats` in WEAPON_DATABASE
// (battle/battleCombatData.js) exactly as the battle code applies them (battleCombatStrife.js, battleCombatDamage.js,
// battleTurnOrder.js). The WEAPON_DATABASE `description` is NOT used: some of it is flavour only. To change a line, edit
// ABILITY_TEXT (per ability code), the stat/on-hit phrasing below, or WEAPON_TEXT (a whole line for one weapon).
import { WEAPON_DATABASE } from '../battle/battleCombatData.js';

export const NO_ABILITY = 'No special ability';

const STAT_NAME = { attack: 'ATK', defense: 'DEF', specialAttack: 'SP. ATK', specialDefense: 'SP. DEF', speed: 'SPEED', accuracy: 'ACC', evasion: 'EVA' };

// One line per `ability` code.
const ABILITY_TEXT = {
  doubleHit: 'Hits twice per attack, each hit at full power',
  tripleHit: 'Hits three times per attack, each hit at full power',
  priority: '+1 priority against physical attacks (acts first)',
  sniper: 'Critical hits deal an extra 1.5x damage (2.25x in all)',
  lowerSpeed: "Lowers the enemy's SPEED by 1 stage on hit",
  critBoost: '+1 critical hit stage while it is held',
  hitsSpecialDef: 'Physical damage that is resisted by SP. DEF instead of DEF',
  ignorePositiveModifiers: "Ignores the enemy's DEF boosts",
  windUp: 'A turn without attacking or changing stats (ABSTAIN, AVENGE) winds it up: next turn deals x3 damage'
};

// A whole line for one weapon, used instead of the built one. Weapons with no entry get the built line.
const WEAPON_TEXT = {
  animalCompanion: 'Acts after others (-1 priority)'
};

// Phrases for the `onHit` and `protectStats` fields.
function onHitParts(weapon) {
  const parts = [];
  const hit = weapon.onHit || {};
  for (const [stat, n] of Object.entries(hit.enemyStats || {})) {
    const s = STAT_NAME[stat] || stat;
    const k = Math.abs(n);
    const chance = hit.chance !== undefined && hit.chance < 1 ? ` (${Math.round(hit.chance * 100)}% chance)` : '';
    parts.push(`${n < 0 ? 'Lowers' : 'Raises'} the enemy's ${s} by ${k} stage${k === 1 ? '' : 's'} on hit${chance}`);
  }
  if (hit.critStage) parts.push(`+${hit.critStage} crit stage on hit`);
  if (hit.maxHpDamage) parts.push(`Burns the enemy for ${Math.round(hit.maxHpDamage * 100)}% of its max HP on hit`);
  for (const stat of weapon.protectStats || []) parts.push(`The wielder's ${STAT_NAME[stat] || stat} cannot be lowered`);
  return parts;
}

// The ability line of a weapon id ("No special ability" when it has none). A weapon with `jujuOnHit` leaves its onHit
// parts out: those belong to the JUJU (see jujuAbilityText), not the weapon itself.
export function weaponAbilityText(weaponId) {
  if (WEAPON_TEXT[weaponId]) return WEAPON_TEXT[weaponId];
  const weapon = WEAPON_DATABASE[weaponId];
  if (!weapon) return NO_ABILITY;
  const parts = [];
  if (weapon.ability) parts.push(ABILITY_TEXT[weapon.ability] || weapon.ability);
  if (!weapon.jujuOnHit) parts.push(...onHitParts(weapon));
  return parts.length ? parts.join('. ') : NO_ABILITY;
}

// The JUJU's ability line of a weapon id: for a `jujuOnHit` weapon its onHit parts (the JUJU's own effect), otherwise
// its weaponAbilityText. '' for a weapon that is not a JUJU.
export function jujuAbilityText(weaponId) {
  const weapon = WEAPON_DATABASE[weaponId];
  if (!weapon?.juju) return '';
  if (weapon.jujuOnHit) return onHitParts(weapon).join('. ');
  return weaponAbilityText(weaponId);
}

// Name, power, accuracy, damage type and ability of a weapon id.
export function weaponFacts(weaponId) {
  const w = WEAPON_DATABASE[weaponId];
  return {
    id: weaponId,
    name: w?.name || weaponId,
    power: w?.power ?? null,
    accuracy: w?.accuracy ?? null,
    type: w?.type || null,
    ability: weaponAbilityText(weaponId)
  };
}
