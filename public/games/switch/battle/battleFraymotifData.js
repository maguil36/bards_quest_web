// battleFraymotifData.js: Fraymotif ability definitions and the per-character Fraymotif backgrounds.
// Joint fraymotifs: an ability may carry `partners: ['alexis']`, the other characters who must be in the same strife
// and alive (hp > 0) for the caster to use it. It is listed under the caster. The cost comes from the pooled charge of
// the caster and those partners: the caster pays first, then each partner in order (pooledCharge, spendPooledCharge).
// Twelve are joint (docs/game-switch-battle-fraymotifs.md, "Joint fraymotifs"). Helpers below: fraymotifCast,
// missingPartners, partnerNames, pooledCharge, chargeShares, spendPooledCharge, getFraymotifPartnerHexes.

import { getCharacterAspect } from '../constants.js';
const FRAYMOTIF_BACKGROUNDS = {
  opal: 'fraymotifs/fraymotif_space.png',
  isabela: 'fraymotifs/fraymotif_blood.png',
  tyson: 'fraymotifs/fraymotif_doom.png',
  chloe: 'fraymotifs/fraymotif_life.png',
  austine: 'fraymotifs/fraymotif_mind.png',
  nicholas: 'fraymotifs/fraymotif_light.png',
  alexis: 'fraymotifs/fraymotif_rage.png'
};

const FRAYMOTIF_ABILITIES = {
  alexis: [
    {
      id: 'fury_fugue',
      name: 'Fury Fugue',
      description: 'Multi-hit attack (2-5 hits based on user HP, +1 hit with a double-hit weapon). Lower HP = more hits. 0.8x weapon power per hit.',
      category: 'physical',
      cost: 1000,
      power: { type: 'weapon', multiplier: 0.8 },
      effect: {
        type: 'multiHit',
        hitsBasedOnHP: true,
        hpThresholds: [
          { maxHP: 0.25, hits: 5 },
          { maxHP: 0.50, hits: 4 },
          { maxHP: 0.75, hits: 3 },
          { maxHP: 1.00, hits: 2 }
        ],
        doubleHitBonus: 1
      }
    },
    {
      id: 'tempest_tonic',
      name: 'Tempest Tonic',
      description: 'High priority physical attack. 1.25x weapon power, +2 priority.',
      category: 'physical',
      cost: 1000,
      power: { type: 'weapon', multiplier: 1.25 },
      effect: { type: 'priorityBoost', bonus: 2 }
    },
    {
      id: 'vengeful_vibrato',
      name: 'Vengeful Vibrato',
      description: 'Raises Attack and Sp. Attack by 2 stages for 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statBoost',
        target: 'self',
        stats: { attack: 2, specialAttack: 2 },
        duration: 4
      }
    },
    {
      id: 'raucous_ritardando',
      name: 'Raucous Ritardando',
      description: 'Lowers enemy Defense, Sp. Defense, and Speed by 1 stage for 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { defense: -1, specialDefense: -1, speed: -1 },
        duration: 4
      }
    },
    {
      id: 'discordant_crescendo',
      name: 'Discordant Crescendo',
      description: 'Escalating attack over 3 turns (1x → 2x → 4x weapon power). Locks the user into repeating it, free of charge, on the next two turns.',
      category: 'physical',
      cost: 1000,
      power: { type: 'weapon', multiplier: 1 },
      effect: {
        type: 'crescendo',
        duration: 3,
        locked: true,
        powerMultipliers: [1, 2, 4]
      }
    }
  ],
  tyson: [
    {
      id: 'oblivion_oratorio',
      name: 'Oblivion Oratorio',
      description: 'Special attack. Damage is 1.25x the user\'s missing HP (at least 1), ignoring defense.',
      category: 'special',
      cost: 1000,
      partners: ['opal'],
      power: { type: 'damageScaling', multiplier: 1.25 },
      effect: { type: 'damageBasedOnMissingHP' }
    },
    {
      id: 'dire_dissonance',
      name: 'Dire Dissonance',
      description: 'Lowers enemy Defense and Sp. Defense by 2 stages for 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { defense: -2, specialDefense: -2 },
        duration: 4
      }
    },
    {
      id: 'final_fugato',
      name: 'Final Fugato',
      description: 'Fixed 200 power special attack. Lowers enemy Defense by 1 stage for 4 turns.',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 200 },
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { defense: -1 },
        duration: 4
      }
    },
    {
      id: 'sombre_syncopation',
      name: 'Sombre Syncopation',
      description: 'Lowers enemy Attack and Sp. Attack by 2 stages for 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { attack: -2, specialAttack: -2 },
        duration: 4
      }
    },
    {
      id: 'crisis_chaconne',
      name: 'Crisis Chaconne',
      description: 'Multi-hit attack (2 base + 1 per enemy stat stage lowered, max 5 hits). 0.8x weapon power per hit.',
      category: 'physical',
      cost: 1000,
      partners: ['alexis'],
      power: { type: 'weapon', multiplier: 0.8 },
      effect: {
        type: 'multiHit',
        hitsBasedOnEnemyDebuffs: true,
        baseHits: 2
      }
    }
  ],
  chloe: [
    {
      id: 'vital_variation',
      name: 'Vital Variation',
      description: 'Equalizes HP between user and enemy (average of both).',
      category: 'status',
      cost: 1000,
      partners: ['austine'],
      effect: {
        type: 'hpEqualize',
        description: 'Sum up the remaining hp of both the enemy and the rogue of life. Split it in half, and both go with what remains.'
      }
    },
    {
      id: 'lush_legato',
      name: 'Lush Legato',
      description: 'Lowers enemy Attack/Sp. Attack by 1. Raises user Defense/Sp. Defense by 1. 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'dualStatChange',
        target: 'enemy',
        enemyStats: { attack: -1, specialAttack: -1 },
        selfStats: { defense: 1, specialDefense: 1 },
        duration: 4
      }
    },
    {
      id: 'rejuvenating_recitative',
      name: 'Rejuvenating Recitative',
      description: 'Fixed 100 power special attack. Heals user for 50% of damage dealt.',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 100 },
      effect: { type: 'lifeSteal', percent: 0.5 }
    },
    {
      id: 'breathless_beat',
      name: 'Breathless Beat',
      description: 'Fixed 200 power special attack. Damage scales with the user\'s missing HP (10% of full damage at full health, 100% near death).',
      category: 'special',
      cost: 1000,
      partners: ['isabela'],
      power: { type: 'fixed', amount: 200 },
      effect: {
        type: 'damageScaledByMissingHP',
        minPercent: 0.1
      }
    },
    {
      id: 'resonant_rise',
      name: 'Resonant Rise',
      description: 'Animal companion attack (3x the companion\'s 200 power). Always hits. ADJUDGE is disabled for 4 turns.',
      category: 'physical',
      cost: 1000,
      partners: ['nicholas'],
      power: { type: 'animalCompanion', multiplier: 3 },
      effect: {
        type: 'disableAnimalCompanion',
        duration: 4,
        alwaysHits: true
      }
    }
  ],
  isabela: [
    {
      id: 'crimson_cantata',
      name: 'Crimson Cantata',
      description: 'Fixed 150 power special attack. Doubles stat stages for damage calculation.',
      category: 'special',
      cost: 1000,
      partners: ['alexis'],
      power: { type: 'fixed', amount: 150 },
      effect: { type: 'doubleStages' }
    },
    {
      id: 'vein_vibrato',
      name: 'Vein Vibrato',
      description: 'Lowers enemy Defense/Sp. Def by 2 AND raises user Atk/Sp. Atk by 2 and Speed by 1. 4 turns.',
      category: 'status',
      cost: 1000,
      partners: ['chloe'],
      effect: {
        type: 'complexStatChange',
        targetSelection: true,
        negativeStats: { defense: -2, specialDefense: -2 },
        positiveStats: { attack: 2, specialAttack: 2, speed: 1 },
        duration: 4
      }
    },
    {
      id: 'pulse_pizzicato',
      name: 'Pulse Pizzicato',
      description: '3-hit physical attack. 1.2x weapon power. Disables the user\'s weapon abilities for 3 turns.',
      category: 'physical',
      cost: 1000,
      partners: ['nicholas'],
      power: { type: 'weapon', multiplier: 1.2 },
      effect: {
        type: 'multiHit',
        hits: 3,
        disableWeaponAbilities: true
      }
    },
    {
      id: 'scarlet_serenade',
      name: 'Scarlet Serenade',
      description: 'Heals the user for 50% of max HP.',
      category: 'status',
      cost: 1000,
      partners: ['austine'],
      effect: {
        type: 'heal',
        targetSelection: true,
        percent: 0.5
      }
    },
    {
      id: 'bloodborne_ballad',
      name: 'Bloodborne Ballad',
      description: 'Regeneration: Heals 12.5% HP per turn for 5 turns. Stat drops are blocked while it lasts.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'regeneration',
        healPerTurn: 0.125,
        statProtection: true,
        duration: 5
      }
    }
  ],
  opal: [
    {
      id: 'celestial_cadenza',
      name: 'Celestial Cadenza',
      description: 'Fixed 130 power special attack. Raises Sp. Attack and Sp. Defense by 1 for 4 turns.',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 130 },
      effect: {
        type: 'statBoost',
        target: 'self',
        stats: { specialAttack: 1, specialDefense: 1 },
        duration: 4
      }
    },
    {
      id: 'spatial_sonata',
      name: 'Spatial Sonata',
      description: 'Doubles Defense and Sp. Defense for damage calculations for 5 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'defenseDouble',
        duration: 5
      }
    },
    {
      id: 'vortex_valse',
      name: 'Vortex Valse',
      description: 'Fixed 90 power special attack. Inflicts 6.25% residual damage per turn for 5 turns.',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 90 },
      effect: {
        type: 'residualDamage',
        damagePerTurn: 0.0625,
        duration: 5
      }
    },
    {
      id: 'quantum_quasi',
      name: 'Quantum Quasi',
      description: '1.5x weapon power physical attack. Lowers enemy Attack and Defense by 1 for 4 turns.',
      category: 'physical',
      cost: 1000,
      power: { type: 'weapon', multiplier: 1.5 },
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { attack: -1, defense: -1 },
        duration: 4
      }
    },
    {
      id: 'cosmic_canon',
      name: 'Cosmic Canon',
      description: 'Fixed 250 power physical attack. Lowers enemy Speed by 1 for 4 turns.',
      category: 'physical',
      cost: 1000,
      power: { type: 'fixed', amount: 250 },
      effect: {
        type: 'statLower',
        target: 'enemy',
        stats: { speed: -1 },
        duration: 4
      }
    }
  ],
  nicholas: [
    {
      id: 'blinding_bolero',
      name: 'Blinding Bolero',
      description: 'Fixed 30 power special attack. +3 priority. Lowers enemy Accuracy by 3 for 4 turns and makes it flinch (it loses its next move).',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 30 },
      effect: {
        type: 'accuracyLowerAndFlinch',
        target: 'enemy',
        accuracy: -3,
        flinch: true,
        priority: 3,
        duration: 4
      }
    },
    {
      id: 'lucid_lament',
      name: 'Lucid Lament',
      description: '1x weapon power special attack. Temporarily raises Accuracy by 2 and guarantees critical hit.',
      category: 'special',
      cost: 1000,
      power: { type: 'weapon', multiplier: 1 },
      effect: {
        type: 'temporaryAccuracyCrit',
        accuracyBoost: 2,
        guaranteedCrit: true
      }
    },
    {
      id: 'radiant_rhapsody',
      name: 'Radiant Rhapsody',
      description: '1x weapon power special attack. Raises Sp. Attack by 3 stages for 4 turns.',
      category: 'special',
      cost: 1000,
      power: { type: 'weapon', multiplier: 1 },
      effect: {
        type: 'statBoost',
        target: 'self',
        stats: { specialAttack: 3 },
        duration: 4
      }
    },
    {
      id: 'solar_sforzando',
      name: 'Solar Sforzando',
      description: 'Fixed 300 power special attack. Always hits.',
      category: 'special',
      cost: 1000,
      power: { type: 'fixed', amount: 300 },
      effect: { type: 'alwaysHits' }
    },
    {
      id: 'flare_fugue',
      name: 'Flare Fugue',
      description: '10-hit special attack. 0.25x weapon power per hit. Each hit has independent accuracy.',
      category: 'special',
      cost: 1000,
      power: { type: 'weapon', multiplier: 0.25 },
      effect: {
        type: 'multiHit',
        hits: 10,
        independentAccuracy: true
      }
    }
  ],
  austine: [
    {
      id: 'cerebral_coda',
      name: 'Cerebral Coda',
      description: '1.5x weapon power special attack. Uses Sp. Defense stat instead of Sp. Attack for damage.',
      category: 'special',
      cost: 1000,
      partners: ['isabela'],
      power: { type: 'weapon', multiplier: 1.5 },
      effect: {
        type: 'alternateStatCalculation',
        useDefenseForAttack: true,
        special: true
      }
    },
    {
      id: 'perceptive_pizzicato',
      name: 'Perceptive Pizzicato',
      description: '3-hit physical attack. 0.75x weapon power. Uses Defense stat instead of Attack.',
      category: 'physical',
      cost: 1000,
      partners: ['nicholas'],
      power: { type: 'weapon', multiplier: 0.75 },
      effect: {
        type: 'multiHitDefensive',
        hits: 3,
        useDefenseForAttack: true
      }
    },
    {
      id: 'intellectual_interval',
      name: 'Intellectual Interval',
      description: 'Raises all stats (Attack, Defense, Sp. Attack, Sp. Defense, Speed) by 1 for 4 turns.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statBoost',
        target: 'self',
        stats: { attack: 1, defense: 1, specialAttack: 1, specialDefense: 1, speed: 1 },
        duration: 4
      }
    },
    {
      id: 'cognitive_cadence',
      name: 'Cognitive Cadence',
      description: 'Swaps Defense and Sp. Defense stats between user and enemy.',
      category: 'status',
      cost: 1000,
      effect: {
        type: 'statSwap',
        swapDefenseStats: true
      }
    },
    {
      id: 'harmonic_hypothesis',
      name: 'Harmonic Hypothesis',
      description: 'Swaps Attack and Sp. Attack stats between user and enemy.',
      category: 'status',
      cost: 1000,
      partners: ['chloe'],
      effect: {
        type: 'statSwap',
        swapAttackStats: true
      }
    }
  ]
};

// Menu order: a character's solo fraymotifs first, the joint ones (with partners) after them, each group in the order
// written above. Every menu and index (data-fraymotif-index, executeFraymotif) reads this order.
for (const list of Object.values(FRAYMOTIF_ABILITIES)) {
  list.sort((a, b) => Number(!!a.partners?.length) - Number(!!b.partners?.length));
}

function getFraymotifAbilities(characterId) {
  return FRAYMOTIF_ABILITIES[characterId] || FRAYMOTIF_ABILITIES.opal;
}

function getFraymotifBackground(characterId) {
  return FRAYMOTIF_BACKGROUNDS[characterId] || FRAYMOTIF_BACKGROUNDS.opal;
}

// The partner hexagons of a character's fraymotif screen: [{ aspect, path }] (path under images/battleUI/), one per
// aspect of a joint fraymotif's partner. Every background has the same hexagon banner, and hex/<aspect>.png is a
// full-size transparent image holding only that aspect's coloured hexagon, cut from fraymotif_<aspect>.png, so laid
// over the background with the same background-size and position it lands exactly on the banner. The screen keeps them
// hidden and shows one only while a joint fraymotif with that partner is hovered or focused
// (css/switch-fraymotif-hover.css, .fm-hex). Only aspects with a background have a hexagon file.
const HEX_ASPECTS = new Set(Object.keys(FRAYMOTIF_BACKGROUNDS).map((id) => getCharacterAspect(id)));
function getFraymotifPartnerHexes(characterId) {
  const own = getCharacterAspect(characterId);
  const aspects = getFraymotifAbilities(characterId)
    .flatMap((a) => a.partners || [])
    .map((id) => getCharacterAspect(id))
    .filter((aspect) => aspect !== own && HEX_ASPECTS.has(aspect));
  return [...new Set(aspects)].map((aspect) => ({ aspect, path: `fraymotifs/hex/${aspect}.png` }));
}

// Everyone who takes part in a fraymotif: the caster, then the ability's partners (deduped).
function fraymotifCast(ability, casterId) {
  return [...new Set([casterId, ...(ability?.partners || [])])];
}

// Partner ids that are not present among `allies` (battlers with .id and .hp) or are down (hp <= 0).
function missingPartners(ability, allies) {
  const partners = [...new Set(ability?.partners || [])];
  return partners.filter((id) => !(allies || []).some((b) => b && b.id === id && b.hp > 0));
}

// The partner battlers who can lend charge: each partner present among `allies` and alive (first match per id).
function lendingPartners(ability, allies) {
  return [...new Set(ability?.partners || [])]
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
  const names = (ids || []).map(capitalise);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export {
  FRAYMOTIF_ABILITIES,
  FRAYMOTIF_BACKGROUNDS,
  getFraymotifAbilities,
  getFraymotifBackground,
  getFraymotifPartnerHexes,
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
