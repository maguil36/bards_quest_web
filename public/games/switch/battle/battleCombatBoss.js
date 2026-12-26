// battleCombatBoss.js: the boss phase engine (docs/game-switch-battle-enemies.md, "Bosses"). Bosses are the enemies in
// battleBossData.js. Each one has a phase (battler.bossPhase, 1-based) with its own item list (battler.moves), flags and AI
// (battleBossAI.js). The engine handles: the HP threshold (damage stops at a threshold, then the phase changes after the
// action: battleControllerBoss.js), the phase's flags (block, doubled DEF drops, charges, the amulet, drain), the items'
// boss effects (C-4, Time Bomb, Safe Door, the escalating strikes, supercharge), and the per-round ticks. Methods are mixed into
// PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { BOSS_DEFS, BOSS_THRESHOLDS, isBoss } from './battleBossData.js';
import { bossMoveList } from './battleEnemyItems.js';
import { playBossAura, playStrikeCount, playTripod, fxElsOf } from './battleEnemyFx.js';
import { battlerName } from './battleNames.js';

export const bossMethods = {
  // ---- Setup and identity ----

  // A boss battler starts in phase 1 with no charge, no bomb and no amulet. Called from attachEnemyGroup for every enemy.
  initBoss(battler) {
    battler.bossPhase = 1;
    battler.bossTurn = 0;
    battler.amulet = { glow: false, held: false };
    battler.charging = null;
    battler.bombPending = false;
    battler.blockedRound = 0;
  },

  isBossBattler(battler) {
    return !!battler && !battler.isPlayer && isBoss(battler.id) && Number.isFinite(battler.bossPhase);
  },

  bossPhaseDef(battler) {
    return BOSS_DEFS[battler.id].phases[battler.bossPhase - 1];
  },

  // The boss's item list for its current phase (fresh move objects). Also clears a charge, which belongs to the old list.
  setBossMoves(boss) {
    // Phase flag priorityBoost (Dignitary phase 3): +N priority on every action, on top of the item's own.
    const bonus = this.bossPhaseDef(boss).flags.priorityBoost || 0;
    boss.moves = bossMoveList(boss.id, boss.bossPhase - 1).map(m => (bonus ? { ...m, priority: (m.priority || 0) + bonus } : m));
    boss.charging = null;
  },

  // Phase flag innateEvasion (Dignitary, phases 2 and 3): an innate evasion stage, like Opal's. It is set when the phase starts and
  // again each round (battleControllerBoss.js), so a stage drop does not take it away.
  applyInnateEvasion(boss) {
    const n = this.bossPhaseDef(boss).flags.innateEvasion || 0;
    boss.innateEvasion = n;
    if (n > 0 && boss.stages.evasion < n) boss.stages.evasion = n;
  },

  // ---- Phase change (battleControllerBoss.js runs the cut-in) ----

  // The boss that has reached its next threshold (HP at or below it), or null. A hit is never cut short at a threshold: the
  // phase changes after the action resolves (battleControllerBoss.js _bossGate). A hit across both lines plays both cut-ins.
  bossPhasePending() {
    const list = this.isSquad ? this.enemies : [this.enemy];
    for (const boss of list) {
      if (!this.isBossBattler(boss) || boss.hp <= 0) continue;
      const threshold = BOSS_THRESHOLDS[boss.bossPhase - 1];
      if (threshold !== undefined && boss.hp <= boss.maxHp * threshold) return boss;
    }
    return null;
  },

  // Moves the boss on one phase. Returns what the cut-in shows.
  bossAdvance(boss) {
    boss.bossPhase += 1;
    boss.phaseTurn = 0;
    delete boss.plannedMoveIndex;
    boss.amulet = { glow: this.bossPhaseDef(boss).flags.amulet === 'stuck', held: false };
    this.setBossMoves(boss);
    this.applyInnateEvasion(boss);
    this.bossDoubleDefense(boss);
    boss.fillSlots = boss.bossPhase === 3;
    const def = BOSS_DEFS[boss.id];
    return { boss, name: def.name, phase: def.phases[boss.bossPhase - 1] };
  },

  // Debug (SwitchDebug.battle(id, { phase })): starts a boss at phase n with its HP at the threshold that opens it.
  bossStartPhase(boss, phase) {
    boss.bossPhase = phase;
    boss.amulet = { glow: this.bossPhaseDef(boss).flags.amulet === 'stuck', held: false };
    this.setBossMoves(boss);
    this.applyInnateEvasion(boss);
    this.bossDoubleDefense(boss);
    boss.fillSlots = phase === 3;
    if (phase > 1) boss.hp = Math.floor(boss.maxHp * BOSS_THRESHOLDS[phase - 2]);
  },

  // ---- HP ----

  // The damage a hit (or a tick, `tick`) actually does to `battler`. Bosses only: a block (HB, flatBlock), and the 1 HP floor for
  // ticks and item drains in the drain phase (CD phase 3). A hit is never cut short at a phase threshold. Other battlers: unchanged.
  bossCap(battler, damage, tick = false) {
    if (!this.isBossBattler(battler) || !(damage > 0) || battler.hp <= 0) return damage;
    const phase = this.bossPhaseDef(battler);
    let dmg = damage;
    if (!tick && phase.flags.flatBlock) {
      const blocked = Math.min(phase.flags.flatBlock, dmg - 1);
      dmg -= blocked;
      battler.blockedRound = (battler.blockedRound || 0) + blocked;
    }
    if (tick && phase.flags.drain) dmg = Math.min(dmg, Math.max(0, battler.hp - 1));
    return Math.max(0, dmg);
  },

  // CD phase 2 (flags.doubleDefense): his DEF and SP.DEF stat values are doubled for the phase; phase 3 restores them.
  bossDoubleDefense(boss) {
    const want = !!this.bossPhaseDef(boss).flags.doubleDefense;
    if (want && !boss.doubledBase) {
      boss.doubledBase = { defense: boss.defense, specialDefense: boss.specialDefense };
      boss.defense *= 2;
      boss.specialDefense *= 2;
    } else if (!want && boss.doubledBase) {
      boss.defense = boss.doubledBase.defense;
      boss.specialDefense = boss.doubledBase.specialDefense;
      boss.doubledBase = null;
    }
  },

  // ---- A boss's action (called from executeMoveCore for its items) ----

  // Runs before the item: counts the turn, handles a cool-off (Golf Club), a charge (HB phase 2, every damage item; the
  // Dignitary's sniper and machine gun), the amulet (CD), the Mounted Machine Gun's strikes, and the escalating strikes (HB phase 3).
  // Returns { early, move, defender, lines, strikes }: `early` means the turn ended here (the windup or the cool-off); `strikes` is
  // the number of strikes of an escalating turn (bossEscalate). `lines` follow the "uses" line.
  bossBeginAction(boss, move, defender, results) {
    boss.bossTurn = (boss.bossTurn || 0) + 1;
    boss.phaseTurn = (boss.phaseTurn || 0) + 1;
    const phase = this.bossPhaseDef(boss);
    if (boss.cooling) {
      boss.cooling = false;
      results.messages.push(`${battlerName(boss)} catches his breath.`);
      return { early: true };
    }

    // The machine gun's strikes after its charge are not a new charge (sprayLeft counts them down).
    const spray = move.effect?.type === 'spray';
    const sustained = spray && boss.sprayLeft > 0;
    const charges = (move.charge || (phase.flags.charge && move.power > 0)) && !sustained;
    let charged = false;
    if (charges) {
      if (!boss.charging || boss.charging.itemId !== move.itemId) {
        boss.charging = { itemId: move.itemId, target: defender };
        results.messages.push(`${battlerName(boss)} ${move.windup || `readies the ${move.name}!`}`);
        try { if (spray) playTripod(fxElsOf(this, boss)[0]); else playBossAura(fxElsOf(this, boss)[0], 'windup'); } catch (err) { /* an effect never breaks the battle */ }
        results.charging = true;
        return { early: true };
      }
      defender = this.bossTargetFor(boss, defender);
      boss.charging = null;
      charged = true;
    }

    // Escalating strikes (HB phase 3): no charge, n + 1 strikes on his n-th turn of the phase, every strike the same item (bossEscalate).
    if (phase.flags.escalate) {
      try { playStrikeCount(fxElsOf(this, boss)[0], boss.phaseTurn + 1); } catch (err) { /* an effect never breaks the battle */ }
      return { early: false, move, defender, lines: [], strikes: boss.phaseTurn + 1 };
    }

    const lines = [];
    let next = move;
    // Hegemonic Brute's charged hit (phase 2): x1.5 damage.
    if (charged && phase.flags.chargeMult && next.power > 0) next = { ...next, power: Math.round(next.power * phase.flags.chargeMult) };
    if (phase.flags.amulet) {
      let charged = this.bossAmulet(boss, phase.flags.amulet, results);
      // A treat is never supercharged: the charge waits (stays armed) for the next item that is not a treat.
      if (charged && move.kind === 'treat') {
        boss.amulet.glow = true;
        boss.amulet.held = true;
        charged = false;
      }
      if (charged) boss.amulet.firedAt = boss.bossTurn;
      try { if (charged) playBossAura(fxElsOf(this, boss)[0], 'supercharge'); else if (boss.amulet.glow) playBossAura(fxElsOf(this, boss)[0], 'amulet'); } catch (err) { /* an effect never breaks the battle */ }
      const mult = BOSS_DEFS[boss.id].superMult && BOSS_DEFS[boss.id].superMult[boss.bossPhase - 1];
      if (charged && mult) {
        next = this.bossSupercharge(move, mult);
        lines.push(`The Ability Amulet supercharges the ${move.name}!`);
      }
    }
    // Jack's phase 3 (battleBossJack.js): the n-th turn of the phase strikes n + 1 times, each strike with its own accuracy and crit.
    if (phase.flags.strikes) {
      boss.p3Turns = (boss.p3Turns || 0) + 1;
      const n = boss.p3Turns + 1;
      next = { ...next, effect: { type: 'multihit', min: n, max: n, perStrikeAccuracy: true, perStrikeCrit: true } };
      lines.push(`${battlerName(boss)} strikes ${n} times!`);
      try { playStrikeCount(fxElsOf(this, boss)[0], n); } catch (err) { /* an effect never breaks the battle */ }
    }
    // The machine gun: its first strike sets how many turns it fires (2 or 3 in all, this one included).
    if (spray) {
      if (sustained) boss.sprayLeft -= 1;
      else {
        boss.sprayLeft = 1 + Math.floor(Math.random() * 2);
        boss.sprayStarted = true;
      }
    }
    return { early: false, move: next, defender, lines };
  },

  // The amulet (CD). Phase 1 ('cycle3'): glows on the second turn of every three, fires on the third. Phase 2 ('random2'): glows
  // every second turn; the glow fires at once (50%), or is held and fires on the next turn (forced, the turn before the next glow).
  // Phase 3 ('stuck'): always on. Returns true when this turn's item is supercharged.
  bossAmulet(boss, mode, results) {
    const n = boss.bossTurn;
    const amulet = boss.amulet;
    const glowLine = () => results.messages.push('The Ability Amulet begins to glow...');
    if (mode === 'stuck') {
      amulet.glow = true;
      return true;
    }
    if (mode === 'cycle3') {
      if (n % 3 === 2) {
        amulet.glow = true;
        glowLine();
      }
      if (n % 3 === 0) {
        amulet.glow = false;
        return true;
      }
      return false;
    }
    if (n % 2 === 0) {
      amulet.glow = true;
      amulet.held = false;
      glowLine();
    }
    if (!amulet.glow) return false;
    const forced = (n + 1) % 2 === 0;
    if (forced || Math.random() < 0.5) {
      amulet.glow = false;
      amulet.held = false;
      return true;
    }
    amulet.held = true;
    return false;
  },

  // A supercharged item: damage power x mult, a stat change x3 (a status item or a stat drop rider: BPC, Umbrella, Hat), a bomb's power x mult.
  bossSupercharge(move, mult) {
    const next = { ...move };
    if (Number.isFinite(move.power) && move.power > 0) next.power = Math.round(move.power * mult);
    if (move.effect?.type === 'statChange') {
      const stats = {};
      for (const [stat, value] of Object.entries(move.effect.stats)) stats[stat] = value * 2;
      next.effect = { ...move.effect, stats };
    }
    if (move.effect?.type === 'bomb' || move.effect?.type === 'timeBomb') next.effect = { ...move.effect, power: Math.round(move.effect.power * mult) };
    if (move.riders) next.riders = move.riders.map(r => (r.type === 'lower' ? { ...r, stages: r.stages * 2 } : r));
    return next;
  },

  // After any item the boss uses (executeMove): the drain of CD's last phase. Lowers HP by a share of max HP, never below 1.
  bossAfterItem(boss, results) {
    const drain = this.bossPhaseDef(boss).flags.drain;
    if (!drain || boss.hp <= 0) return;
    const damage = this.bossCap(boss, Math.floor(boss.maxHp * drain / 100), true);
    boss.hp = Math.max(0, boss.hp - damage);
    results.messages.push(`The amulet burns ${battlerName(boss)}!`);
  },

  // The target of a boss's charged hit: the one picked at the windup, or a living ally if that one is down. Stored so that
  // every caller (the squad's target line and the hit itself) sees the same target.
  bossTargetFor(boss, target) {
    if (!boss.charging) return target;
    // A locked target the Dignitary's side avoids (battleBossDD.js avoidsAlly) is swapped for a member it does not avoid.
    if (this.isSquad && target && this.avoidsAlly(target)) {
      const pool = this.enemyTargetPool();
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    const stored = boss.charging.target;
    if (stored && stored.hp > 0) return stored;
    const pool = this.isSquad ? this.livingAllies() : [this.player];
    if (!pool.length) return target;
    boss.charging.target = pool[Math.floor(Math.random() * pool.length)];
    return boss.charging.target;
  },

  // Crook of Felony: the target's raised stat stages go to 0 (and their timers with them).
  resetPositiveStages(target, results) {
    const raised = Object.keys(target.stages).filter(stat => target.stages[stat] > 0);
    if (!raised.length) return;
    for (const stat of raised) target.stages[stat] = 0;
    target.stageModifiers = (target.stageModifiers || []).filter(m => !(m.stages > 0));
    results.messages.push(`${battlerName(target)}'s raised stats were reset!`);
  },

  // Spare Suit / Spare Hat: the listed stat stages go to 0 ('negative': only the lowered ones), negative statuses clear (Spare
  // Suit), and a heal of a share of max HP. Their timers go with them.
  resetBossStages(boss, effect, results) {
    const stats = effect.stats === 'negative' ? Object.keys(boss.stages).filter(stat => boss.stages[stat] < 0) : effect.stats;
    for (const stat of stats) boss.stages[stat] = 0;
    boss.stageModifiers = (boss.stageModifiers || []).filter(m => !stats.includes(m.stat));
    if (effect.clearStatus) for (const key of ['poison', 'bleed', 'residualDamage']) delete boss.statusEffects[key];
    if (effect.line) results.messages.push(`${battlerName(boss)} ${effect.line}`);
    if (effect.heal) {
      const healed = Math.min(boss.maxHp - boss.hp, Math.floor(boss.maxHp * effect.heal / 100));
      boss.hp += healed;
      results.messages.push(`${battlerName(boss)} restored ${healed} HP!`);
    }
  },

  // Hegemonic Brute's phase 3 (flags.escalate): `count` strikes in one turn, all with the turn's item `chosen` (picked by the AI
  // battleBossAI.js), each strike its own accuracy check, damage, riders and recoil (handleDamageMove). The Executioner's Axe comes
  // up at most once in the turn. A strike at a party member who has fallen goes to a living one.
  bossEscalate(boss, defender, count, results, chosen) {
    for (let i = 0; i < count; i++) {
      const pool = this.isSquad ? this.livingAllies() : [this.player];
      if (!pool.length) break;
      let target = defender.hp > 0 ? defender : pool[Math.floor(Math.random() * pool.length)];
      const base = chosen || boss.moves[0];
      this.noteItemUse(boss, base);
      const move = { ...base };
      results.messages.push(`${battlerName(boss)} uses ${move.name} on ${battlerName(target)}!`);
      if (!this.checkAccuracy(boss, target, move.accuracy ?? 100)) {
        results.messages.push('The attack missed!');
        if (move.missRecoil) this.bossRecoil(boss, move.missRecoil, results);
        continue;
      }
      this.handleDamageMove(boss, target, move, results);
    }
  },

  // Recoil (Double Axe, Demolition TNT) and the miss recoil (War Hammer): a share of max HP. The phase's floor applies (bossCap).
  bossRecoil(attacker, percent, results) {
    const dmg = this.bossCap(attacker, Math.floor(attacker.maxHp * percent / 100), true);
    if (dmg <= 0) return;
    attacker.hp = Math.max(0, attacker.hp - dmg);
    results.messages.push(`${battlerName(attacker)} takes ${dmg} recoil damage!`);
  },

  // The boss status effects (the items' effect types the item handler does not know): C-4 and Safe Door.
  handleBossStatus(attacker, defender, move, results) {
    const effect = move.effect;
    switch (effect.type) {
      case 'bomb':
        attacker.bombPending = true;
        this.delayedMoves.push({ move, turnsLeft: effect.turns, attacker, defender, bomb: true, power: effect.power, damageType: effect.damageType });
        results.messages.push(`${battlerName(attacker)} plants a C-4 Charge! It goes off at the end of the next round.`);
        return true;

      case 'timeBomb':
        // A countdown on the target: the badge shows it, and it hits when the count runs out (battleCombatEndTurn.js).
        attacker.timeBombPending = true;
        defender.bombTurns = effect.turns;
        this.delayedMoves.push({ move, turnsLeft: effect.turns, attacker, defender, bomb: true, timeBomb: true, power: effect.power, damageType: effect.damageType });
        results.messages.push(`${battlerName(attacker)} plants a Time Bomb on ${battlerName(defender)}!`);
        return true;

      case 'ladies':
        this.ladiesBuff(attacker, results);
        return true;

      case 'radio':
        this.radioBuff(attacker, results);
        return true;

      case 'resetStages':
        this.resetBossStages(attacker, effect, results);
        return true;

      case 'stance':
        // Jack's counter: the stance is up until the player's action (battleControllerTurns.js resolves it).
        attacker.stance = effect.stance;
        results.messages.push(`${battlerName(attacker)} ${effect.line}`);
        return true;

      case 'safeDoor':
        results.messages.push(`${battlerName(attacker)} tears a safe door off the wall and hides behind it!`);
        results.messages.push(...this.changeStats(attacker, { defense: effect.defense }, null, effect.turns));
        attacker.statusEffects.regeneration = { healPerTurn: effect.heal / 100, turnsRemaining: effect.turns };
        return true;

      default:
        return false;
    }
  },

  // The C-4 goes off (battleCombatEndTurn.js, delayed moves). Nothing if its target is down.
  // A bomb's blast on a charged round (the amulet fired that turn, or the phase's amulet is stuck on): x2, whenever it was planted.
  bombCharged(boss) {
    const amulet = boss.amulet;
    return !!amulet && (this.bossPhaseDef(boss).flags.amulet === 'stuck' || amulet.firedAt === boss.bossTurn);
  },

  detonateBomb(dm) {
    const target = dm.defender;
    if (dm.timeBomb) {
      dm.attacker.timeBombPending = false;
      delete target.bombTurns;
    } else {
      dm.attacker.bombPending = false;
    }
    const line = dm.timeBomb ? 'The Time Bomb goes off!' : 'The C-4 Charge goes off!';
    if (!target || target.hp <= 0) return [];
    const power = this.bombCharged(dm.attacker) ? dm.power * 2 : dm.power;
    const shield = { messages: [] };
    const damage = this.bloodborneBlock(target, this.calculateDamage(dm.attacker, target, { power, type: dm.damageType || 'special' }, false), shield);
    target.hp = Math.max(0, target.hp - damage);
    return [line, ...shield.messages, `${battlerName(target)} took ${damage} damage!`];
  },

  // Ticks a planted Time Bomb's count (the badge shows it). Called from the end of the round for each bomb still ticking.
  tickTimeBomb(dm) {
    if (dm.timeBomb && dm.defender && dm.turnsLeft > 0) dm.defender.bombTurns = dm.turnsLeft;
  },

  // ---- End of a round (battleCombatEndTurn.js, the enemy part) ----

  // The block's line (once a round), and the regeneration (Safe Door) of the boss.
  bossEndOfRound(boss, messages) {
    if (!this.isBossBattler(boss)) return;
    const name = battlerName(boss);
    if (boss.blockedRound > 0) {
      messages.push(`${name} shrugs off ${boss.blockedRound}!`);
      boss.blockedRound = 0;
    }
    const regen = boss.statusEffects.regeneration;
    if (!regen) return;
    const heal = Math.floor(boss.maxHp * regen.healPerTurn);
    boss.hp = Math.min(boss.maxHp, boss.hp + heal);
    messages.push(`${name} regenerated ${heal} HP!`);
    if (--regen.turnsRemaining <= 0) {
      delete boss.statusEffects.regeneration;
      messages.push(`${name}'s regeneration wore off!`);
    }
  }
};
