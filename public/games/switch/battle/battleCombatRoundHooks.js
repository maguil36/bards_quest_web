// battleCombatRoundHooks.js: the round bookkeeping that fraymotifs read (damage taken and misses, who acted, the start-of-round
// snapshot) and the hooks they register (round end, ally hit, ally attack, KO, turn start).
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.
// The ctx side is battleFraymotifCtx.js; the API for builders is battle/fraymotifs/README.md.
import { battlerName } from './battleNames.js';

const HOOK_KINDS = ['roundEnd', 'allyHit', 'allyAttack', 'ko', 'turnStart'];

export const roundHookMethods = {
  // Registers fn for the next `opts.turns` round ends (default 1: this round). turnStart hooks take opts.battler and run at
  // the start of each round while that battler is alive.
  addRoundHook(kind, fn, opts = {}) {
    if (!HOOK_KINDS.includes(kind)) throw new Error(`unknown round hook '${kind}'`);
    if (!this.fraymotifHooks) this.fraymotifHooks = Object.fromEntries(HOOK_KINDS.map((k) => [k, []]));
    const turns = Number.isFinite(opts.turns) ? opts.turns : 1;
    this.fraymotifHooks[kind].push({ fn, turnsLeft: turns, battler: opts.battler || null });
  },

  // Start of a round (a 1 vs 1 turn, or a squad round): snapshots, the per-round counters, enemy slots, recharge and the
  // turn-start hooks. Called by the controller before anyone acts.
  beginRound() {
    if (!this.fraymotifHooks) this.fraymotifHooks = Object.fromEntries(HOOK_KINDS.map((k) => [k, []]));
    this.prevRoundSnapshot = this.roundSnapshot || null;
    this.roundSnapshot = new Map();
    const everyone = [...this.allies, ...this.enemies];
    this.enemies.forEach((e, i) => { e.enemySlot = i; });
    for (const b of everyone) {
      this.roundSnapshot.set(b.id, { hp: b.hp, stages: { ...b.stages } });
      b.actedThisRound = false;
      b.damageTakenThisRound = 0;
      if (b.statusEffects && b.statusEffects.recharge && b.hp > 0) {
        delete b.statusEffects.recharge;
        b.flinched = true;
        this.addLog(`${battlerName(b)} must recharge and loses this turn!`);
      }
    }
    for (const hook of this.fraymotifHooks.turnStart) {
      if (hook.battler && hook.battler.hp > 0) hook.fn(hook.battler);
    }
  },

  // The end of a round: after every battler has acted. Runs the round-end hooks, then counts the hook lifetimes down.
  fireRoundEnd() {
    if (!this.fraymotifHooks) return;
    for (const hook of [...this.fraymotifHooks.roundEnd]) hook.fn();
    for (const kind of HOOK_KINDS) {
      this.fraymotifHooks[kind] = this.fraymotifHooks[kind].filter((h) => {
        h.turnsLeft -= 1;
        return h.turnsLeft > 0;
      });
    }
  },

  fireAllyHit(ally, enemy, damage, missed) {
    for (const hook of [...(this.fraymotifHooks?.allyHit || [])]) hook.fn(ally, enemy, damage, missed);
  },

  fireAllyAttack(ally, enemy) {
    for (const hook of [...(this.fraymotifHooks?.allyAttack || [])]) hook.fn(ally, enemy);
  },

  fireKO(battler, killer) {
    for (const hook of [...(this.fraymotifHooks?.ko || [])]) hook.fn(battler, killer);
  },

  // The start-of-round snapshot of a battler from the round before this one (null when there is none).
  previousSnapshot(battler) {
    const snap = this.prevRoundSnapshot && battler ? this.prevRoundSnapshot.get(battler.id) : null;
    return snap ? { hp: snap.hp, stages: { ...snap.stages } } : null;
  },

  // Bookkeeping after one action of `attacker` against `defender`. info: { hpBefore, missed, skipped, fraymotif, targetsEnemy }.
  // A skipped action (flinched, confused into a self-hit) does not count as acting.
  trackAction(attacker, defender, info = {}) {
    if (!attacker || !defender || info.skipped) return;
    attacker.actedThisRound = true;
    const dealt = Math.max(0, (info.hpBefore ?? defender.hp) - defender.hp);
    defender.damageTakenThisRound = (defender.damageTakenThisRound || 0) + dealt;
    if (info.missed) attacker.missedThisBattle = true;
    if ((info.hpBefore ?? 1) > 0 && defender.hp <= 0) this.fireKO(defender, attacker);
    if (!attacker.isPlayer && defender.isPlayer) this.fireAllyHit(defender, attacker, dealt, !!info.missed);
    if (attacker.isPlayer && !defender.isPlayer && !info.fraymotif && info.targetsEnemy) this.fireAllyAttack(attacker, defender);
  }
};
