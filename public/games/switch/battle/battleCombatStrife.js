// battleCombatStrife.js: strife option dispatch and the weapon-based strife actions (AGGRIEVE to AFFLICT).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { WEAPON_DATABASE } from './battleCombatData.js';
import { chargeGain } from './battleCombatShared.js';
import { BLOCK_OPTION_IDS } from './battleTurnOrder.js';
import { battlerName } from './battleNames.js';
import { strifeNeedsTarget } from './battleSquad.js';

// Strife options that hit for damage (the Ability Amulet's Tyson and Chloe powers apply to these, never to fraymotifs).
export const AMULET_DAMAGE_IDS = ['aggrieve', 'assault', 'assail', 'annihilate', 'ambush'];
// Tyson's amulet power: each damaging strife attack hits this much harder and costs him 10% of his max HP.
export const TYSON_AMULET_POWER = 1.3;
export const TYSON_AMULET_COST = 0.1;
// Chloe's amulet power: her damaging strife attacks heal her this share of the damage they dealt (companion included).
export const CHLOE_AMULET_LIFESTEAL = 0.25;

export const strifeMethods = {
  // opts.choice: the weapon or bolt type picked in the ALTERNATE menu.
  // One strife option, plus the round bookkeeping the fraymotif hooks read (battleCombatRoundHooks.js trackAction).
  executeStrifeOption(strifeOptionId, opts = {}) {
    const defender = this.enemy;
    const hpBefore = defender ? defender.hp : 0;
    const results = this.executeStrifeOptionUntracked(strifeOptionId, opts);
    if (this.player && defender) {
      this.trackAction(this.player, defender, {
        hpBefore,
        missed: !!results.missed,
        skipped: !results.success,
        targetsEnemy: strifeNeedsTarget(strifeOptionId)
      });
    }
    return results;
  },

  executeStrifeOptionUntracked(strifeOptionId, opts = {}) {
    // A new player action: Alexis's Opportunist can fire once more.
    this.opportunistUsed = false;

    const wound = this.windUpMultiplier(this.player, this.enemy) > 1;
    const amulet = this.amuletPowerFor(this.player);
    const damaging = AMULET_DAMAGE_IDS.includes(strifeOptionId);
    // Tyson's amulet: the attack's power is raised for this action only (calculateWeaponDamage reads strifePowerMult).
    this.strifePowerMult = amulet === 'tyson' && damaging ? TYSON_AMULET_POWER : 1;
    let results;
    try {
      results = this.dispatchStrifeOption(strifeOptionId, opts);
    } finally {
      this.strifePowerMult = 1;
    }
    if (wound && results.damage > 0) results.messages.push('The wound-up chain triples the damage!');
    if (amulet && damaging && results.success) this.applyAmuletStrife(amulet, results);
    // The ball and chain winds up on a turn without an attack or a stat change (battleCombatWindUp.js).
    this.noteWindUp(strifeOptionId, results);
    // Any other action that was really used breaks a run of block moves (battleCombatBlocks.js). Opening a menu does not.
    if (results.success && !BLOCK_OPTION_IDS.includes(strifeOptionId) && !results.openPotions && !results.openFraymotif) {
      this.resetBlockStreak();
    }
    return results;
  },

  dispatchStrifeOption(strifeOptionId, opts = {}) {
    const results = { success: true, messages: [], damage: 0, critical: false };

    switch (strifeOptionId) {
      case 'aggrieve': {
        // Chloe's animal companion follows every attack of hers, right after it (AMBUSH calls it itself).
        const r = this.strifeAggrieve();
        if (r.success && this.player.id === 'chloe') this.companionFollowUp(r);
        return r;
      }
      case 'assault':
        return this.strifeAssault();
      case 'avenge':
        return this.strifeAvenge();
      case 'assail':
        return this.strifeAssail();
      case 'ambush':
        return this.strifeAmbush();
      case 'annihilate':
        return this.strifeAnnihilate();
      case 'abuse':
        return this.strifeAbuse();
      case 'accost':
        return this.strifeAccost();
      case 'antagonize':
        return this.strifeAntagonize();
      case 'afflict':
        return this.strifeAfflict();
      case 'aggress':
        return this.strifeAggress();
      case 'accuse':
        return this.strifeAccuse();
      case 'align':
        return this.strifeAlign();
      case 'avoid':
        return this.strifeAvoid();
      case 'analyze':
        return this.strifeAnalyze();
      case 'apologize':
        return this.strifeApologize();
      case 'abjure':
        return this.strifeAbjure();
      case 'apparate':
        return this.strifeApparate();
      case 'ameliorate':
        return this.strifeAmeliorate();
      case 'abstain':
        return this.strifeAbstain();
      case 'alternate':
        return this.strifeAlternate(opts.choice);
      case 'alchemize':
        return this.strifeAlchemize();
      case 'abscond':
        return this.strifeAbscond();
      case 'anthem':
        return this.strifeAnthem();
      default:
        results.success = false;
        results.messages.push(`Strife option ${strifeOptionId} not yet implemented!`);
        return results;
    }
  },

  strifeAggrieve() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used AGGRIEVE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);

    if (weapon.ability === 'doubleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 2; i++) {
        let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        damage = this.bossCap(this.enemy, damage);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit twice for ${totalDamage} damage!`);
    } else if (weapon.ability === 'tripleHit') {
      let totalDamage = 0;
      for (let i = 0; i < 3; i++) {
        let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, false);
        damage = this.bossCap(this.enemy, damage);
        this.enemy.hp = Math.max(0, this.enemy.hp - damage);
        totalDamage += damage;
      }
      results.damage = totalDamage;
      results.messages.push(`Hit three times for ${totalDamage} damage!`);
    } else {
      let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, isCritical);
      damage = this.bossCap(this.enemy, damage);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      results.damage = damage;

      if (isCritical) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        this.player.critStage = 0;
      }

      results.messages.push(`Dealt ${damage} damage!`);
    }

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    this.player.fraymotifCharge = Math.min(1000, this.player.fraymotifCharge + chargeGain(this.player, results.damage));

    return results;
  },

  strifeAssault() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ASSAULT!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1.5, isCritical);
    damage = this.bossCap(this.enemy, damage);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { speed: -1 });
    results.messages.push(...statMessages);

    return results;
  },

  strifeAssail() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ASSAIL!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const hits = Math.floor(Math.random() * 4) + 2;
    let totalDamage = 0;
    results.multiHitData = [];

    for (let i = 0; i < hits; i++) {
      let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 0.5, false);
      damage = this.bossCap(this.enemy, damage);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      totalDamage += damage;
      results.multiHitData.push({
        hitNumber: i + 1,
        damage: damage,
        defenderHp: this.enemy.hp
      });
    }

    results.damage = totalDamage;
    results.hits = hits;

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'self';

    return results;
  },

  // AMBUSH (Chloe): priority 1 (battleTurnOrder.js), two hits with her weapon at 1x power, then her animal companion
  // follows right after at the same priority (companionFollowUp). Charges no fraymotif points.
  strifeAmbush() {
    const results = { success: true, messages: [], damage: 0, critical: false, hits: 2 };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used AMBUSH!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    let totalDamage = 0;
    for (let i = 0; i < 2 && this.enemy.hp > 0; i++) {
      const isCritical = this.checkCritical(this.player, this.enemy);
      let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 1, isCritical);
      damage = this.bossCap(this.enemy, damage);
      this.enemy.hp = Math.max(0, this.enemy.hp - damage);
      totalDamage += damage;
      if (isCritical) {
        results.critical = true;
        results.messages.push(`A critical hit!`);
        this.player.critStage = 0;
      }
    }
    results.damage = totalDamage;
    results.messages.push(`Hit twice for ${totalDamage} damage!`);

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);
    this.companionFollowUp(results);
    return results;
  },

  // The animal companion's attack: a flat 100 damage that always hits, never charges fraymotif points. Nothing happens while
  // the companion is exhausted (Resonant Rise) or the target is down. Its damage adds to results.damage.
  companionFollowUp(results) {
    const companion = WEAPON_DATABASE.animalCompanion;
    if (this.player.statusEffects.animalCompanionDisabled || this.enemy.hp <= 0) return;
    const damage = this.bossCap(this.enemy, companion.fixedDamage);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage += damage;
    results.messages.push(`${battlerName(this.player)}'s animal companion pounces for ${damage} damage!`);
  },

  strifeAnnihilate() {
    const results = { success: true, messages: [], damage: 0, critical: false };

    const weapon = this.getWeapon(this.player);
    if (!weapon) {
      results.success = false;
      results.messages.push('No weapon equipped!');
      return results;
    }

    results.messages.push(`${battlerName(this.player)} used ANNIHILATE!`);

    if (!this.checkAccuracy(this.player, this.enemy, 100)) {
      results.messages.push(`The attack missed!`);
      return results;
    }

    const isCritical = this.checkCritical(this.player, this.enemy);
    let damage = this.calculateWeaponDamage(this.player, this.enemy, weapon.power, 2, isCritical);
    damage = this.bossCap(this.enemy, damage);
    this.enemy.hp = Math.max(0, this.enemy.hp - damage);
    results.damage = damage;

    if (isCritical) {
      results.critical = true;
      results.messages.push(`A critical hit!`);
      this.player.critStage = 0;
    }

    results.messages.push(`Dealt ${damage} damage!`);

    this.applyWeaponOnHit(this.player, this.enemy, weapon, results);

    const statMessages = this.changeStats(this.player, { specialAttack: -1, accuracy: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialAttack: -1, accuracy: -1 };
    results.statTarget = 'self';

    return results;
  },

  strifeAbuse() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ABUSE!`);

    const statMessages = this.changeStats(this.enemy, { defense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { defense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAccost() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used ACCOST!`);

    const statMessages = this.changeStats(this.enemy, { attack: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { attack: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  strifeAfflict() {
    const results = { success: true, messages: [], damage: 0 };

    results.messages.push(`${battlerName(this.player)} used AFFLICT!`);

    const statMessages = this.changeStats(this.enemy, { specialDefense: -1 });
    results.messages.push(...statMessages);

    results.statChanges = { specialDefense: -1 };
    results.statTarget = 'enemy';

    return results;
  },

  // The Ability Amulet power of a battler ('tyson' | 'chloe' | null): only the two holders, and only while the amulet is in
  // their hand (GameState.canUseItem). Austine's amulet is not a strife power (battleControllerParty.js previews it).
  amuletPowerFor(battler) {
    if (!battler || !this.gameState || !this.gameState.canUseItem) return null;
    if (battler.id !== 'tyson' && battler.id !== 'chloe') return null;
    return this.gameState.canUseItem(battler.id, 'ability_amulet') ? battler.id : null;
  },

  // After a damaging strife option of an amulet holder landed: Tyson pays 10% of his max HP (this can KO him); Chloe heals
  // 25% of the damage the option dealt. The HP change shows as a float in the battle UI (updateCombatData).
  applyAmuletStrife(amulet, results) {
    const player = this.player;
    if (amulet === 'tyson') {
      const cost = Math.max(1, Math.floor(player.maxHp * TYSON_AMULET_COST));
      player.hp = Math.max(0, player.hp - cost);
      results.messages.push(`${battlerName(player)}'s amulet takes ${cost} HP from him!`);
      results.amuletCost = cost;
      return;
    }
    if (amulet === 'chloe' && results.damage > 0) {
      const heal = Math.floor(results.damage * CHLOE_AMULET_LIFESTEAL);
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      if (player.hp > before) results.messages.push(`${battlerName(player)}'s amulet restores ${player.hp - before} HP!`);
    }
  },

  // On-hit effects of a player weapon (WEAPON_DATABASE onHit, plus the lowerSpeed ability; critBoost is a constant bonus
  // in checkCritical, not an on-hit effect). Each
  // action calls this once after its hit landed and dealt damage; a multi-hit action passes its total damage.
  // enemyStats: stat changes on the defender (chance and turns optional, see below). critStage: crit stage gained by the attacker (max 3).
  // maxHpDamage: a share of the defender's max HP, dealt on top of the hit and added to results.damage.
  applyWeaponOnHit(attacker, defender, weapon, results) {
    if (!weapon || !(results.damage > 0)) return;

    const onHit = weapon.onHit || {};
    const enemyStats = { ...(onHit.enemyStats || {}) };
    if (weapon.ability === 'lowerSpeed') {
      enemyStats.speed = (enemyStats.speed || 0) - 1;
    }
    // onHit.chance (0-1) makes the stat change a roll; onHit.turns is how long it lasts (default 4, changeStats).
    const rolled = onHit.chance === undefined || Math.random() < onHit.chance;
    if (rolled && Object.keys(enemyStats).length) {
      results.messages.push(...this.changeStats(defender, enemyStats, null, onHit.turns || 4));
    }

    if (onHit.critStage) {
      attacker.critStage = Math.min(3, (attacker.critStage || 0) + onHit.critStage);
    }

    if (onHit.maxHpDamage) {
      const before = defender.hp;
      const extra = Math.max(1, Math.floor(defender.maxHp * onHit.maxHpDamage));
      defender.hp = Math.max(0, defender.hp - this.bossCap(defender, extra));
      const burned = before - defender.hp;
      if (burned > 0) {
        results.damage += burned;
        results.messages.push(`The ${weapon.name} burns for ${burned}!`);
      }
    }
  }
};
