// battleBossDD.js: Draconian Dignitary's squad tactics (docs/game-switch-battle-enemies.md, "Draconian Dignitary"). Reinforcements
// (phase 1 every round, phases 2 and 3 every other round, and a fill at the start of phase 3), the Gray Ladies (ATK +1 and the
// coordinated focus, flinching it), the Ten-Four Radio (SP.ATK +1, a summoned minion and the coordinated focus), the phase 2 focus
// (the weakest member, every turn), the Cuestick (one target, ignoring its defensive stages), the Dual Wield Assault Rifle (two
// targets) and the Mounted Machine Gun's strikes. Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is
// the combat system. The decisions (which item, which focus, who attacks whom) are in battleBossDDBrain.js; the round start is in
// battleControllerBoss.js (_bossRoundSetup).

import { battlerName, enemyDisplayName } from './battleNames.js';
import { getCombatantData } from './battleCombatData.js';
import { playArrival, playMarked, fxElsOf } from './battleEnemyFx.js';
import { MAX_SIDE, SQUAD_HP_SCALE, nameDuplicates } from './battleSquad.js';

const BUFF_CAP = 3;               // The Gray Ladies and the Radio: +1 per use, at most +3 from each source per battler
export const REINFORCE_EVERY = 2; // phases 2 and 3: a reinforcement on every second squad round (2, 4, 6...). Phase 1: every round.
export const MARKED_SCALE = 1.2;  // every enemy's hit on the focused party member (the phase 2 focus, the coordinated focus)
export const DD_PHASE3_SCALE = 1.5; // phase 3: every one of the Dignitary's own attacks (flags.damageBoost, battleBossJack.js)

// The reinforcement's type roll: 60% Derse Guard, 30% Derse Agent, 10% Derse High Agent.
function reinforcementType() {
  const roll = Math.random() * 100;
  if (roll < 60) return 'derseGuard';
  if (roll < 90) return 'derseAgent';
  return 'derseArchagent';
}

const frac = (b) => (b && b.maxHp ? b.hp / b.maxHp : 1);

// The Dignitary's fight avoids Isabela (ABJURE) and Alexis (AVENGE) unless the block was used last round (lastActions): that round
// she is a valid target, and may be preferred. If they are the only living party members, they are targeted normally.
const AVOID_UNLESS = { isabela: 'abjure', alexis: 'avenge' };

export const ddMethods = {
  // The living Draconian Dignitary (a boss in the enemy list), or null.
  ddBoss() {
    return this.enemies.find(e => e.id === 'dd' && e.hp > 0 && this.isBossBattler(e)) || null;
  },

  // The living party member with the lowest HP fraction (ties: the first in party order).
  weakestAlly() {
    let best = null;
    for (const a of this.livingAllies()) if (!best || frac(a) < frac(best)) best = a;
    return best;
  },

  // Sets the round's focus: the member every enemy's damage hits this round (x MARKED_SCALE, battleBossJack.js). Only the phase 2
  // focus is a persistent mark (persistent: the MARKED chip, `marked`, and the "marks X!" line). The Gray Ladies and the Radio
  // focus for their round only: no chip, no line.
  setFocus(focus, persistent = false) {
    this.focus = focus || null;
    for (const a of this.allies) a.marked = persistent && a === focus;
    if (persistent && focus && focus !== this.lastMark) {
      this.noteRound(`Draconian Dignitary marks ${battlerName(focus)}!`);
      try { playMarked(fxElsOf(this, focus)[0]); } catch (err) { /* an effect never breaks the battle */ }
    }
    this.lastMark = persistent && focus ? focus : null;
  },

  // Whether the Dignitary's side avoids this member (AVOID_UNLESS): a boss fight, the block not used last round, and another living
  // member the side does not avoid. A member the side avoids is still a target when nobody else is left.
  avoidsAlly(a) {
    const need = AVOID_UNLESS[a.id];
    if (!need || !this.isSquad || !this.ddBoss()) return false;
    if (this.lastActions && this.lastActions.get(a) === need) return false;
    const basic = (o) => !!AVOID_UNLESS[o.id] && !(this.lastActions && this.lastActions.get(o) === AVOID_UNLESS[o.id]);
    return this.livingAllies().some(o => o !== a && !basic(o));
  },

  // The members the Dignitary's side picks from this round (every enemy's target, the focus, the brain's KO options).
  enemyTargetPool() {
    const all = this.livingAllies();
    const pool = all.filter(a => !this.avoidsAlly(a));
    return pool.length ? pool : all;
  },

  // The guard on duty this round (boss fights): exactly one guard raises its Riot Act (a Shield) each round. The duty passes to the next living
  // guard in slot order every round. A guard that is flinched keeps the duty for the next round. If the duty guard has died, the
  // next living guard takes it the same round. With one guard left it alternates Riot Act and Beat Stick (guardTakesShield).
  assignGuardDuty() {
    const prev = this.dutyGuard || null;
    const bossFight = this.isSquad && this.enemies.some(e => this.isBossBattler(e) && e.hp > 0);
    if (!bossFight) { this.dutyGuard = null; return; }
    if (prev && prev.hp > 0 && prev.flinched && this.enemies.includes(prev)) return;
    const n = this.enemies.length;
    const slot = prev ? this.enemies.indexOf(prev) : -1;
    let next = null;
    for (let k = 1; k <= n && !next; k++) {
      const e = this.enemies[(slot + k + n) % n];
      if (e && e.id === 'derseGuard' && e.hp > 0) next = e;
    }
    this.dutyGuard = next;
  },

  // Arrivals (a reinforcement on its schedule, or a Radio summon) are queued and come in at the end of the round, after every
  // action and end-of-turn effect (flushArrivals). Nothing appears mid-round.
  queueArrival() {
    this.arrivalsQueued = (this.arrivalsQueued || 0) + 1;
  },

  // The end of a squad round: the phase 3 fill (when DD is alone at the start of phase 3), then the queued arrivals.
  flushArrivals() {
    const dd = this.ddBoss();
    if (!dd) { this.arrivalsQueued = 0; return; }
    this.fillSlotsIfEmpty(dd);
    const n = this.arrivalsQueued || 0;
    this.arrivalsQueued = 0;
    for (let i = 0; i < n; i++) this.reinforce(dd);
  },

  // A line for the start of the round (the battle log shows it with the first action).
  noteRound(line) {
    if (!this.roundNotes) this.roundNotes = [];
    this.roundNotes.push(line);
  },

  // A new enemy (reinforcementType) takes the first fainted slot (or a new one) at the squad's HP scale for four enemies.
  // Skipped when the four slots are full. Runs in every phase (battleControllerBoss.js _bossRoundSetup) and from the Radio.
  reinforce(dd) {
    if (this.livingEnemies().length >= MAX_SIDE) return false;
    const type = reinforcementType();
    const base = getCombatantData(type);
    const maxHealth = Math.round(base.maxHealth * SQUAD_HP_SCALE[MAX_SIDE]);
    const foe = this.initBattler(false, null, { ...base, health: maxHealth, maxHealth });
    this.attachEnemyGroup(foe);
    const slot = this.enemies.findIndex(e => e.hp <= 0);
    if (slot >= 0) this.enemies[slot] = foe;
    else this.enemies.push(foe);
    // Names are rebuilt from the type first: nameDuplicates adds a letter to each duplicate's name once.
    this.enemies.forEach(e => { if (e.id !== 'dd') e.name = enemyDisplayName(e.id); });
    nameDuplicates(this.enemies);
    this.noteRound(`Reinforcements arrive: a ${enemyDisplayName(type)}!`);
    if (this.onRosterChange) this.onRosterChange();
    try { playArrival(fxElsOf(this, foe)[0]); } catch (err) { /* an effect never breaks the battle */ }
    return true;
  },

  // Phase 1: a reinforcement every round. Phases 2 and 3: every REINFORCE_EVERY-th round.
  reinforcementDue() {
    const dd = this.ddBoss();
    if (!dd) return false;
    if (dd.bossPhase === 1) return true;
    return this.squadRound > 0 && this.squadRound % REINFORCE_EVERY === 0;
  },

  // Phase 3 start (once; bossAdvance sets dd.fillSlots): every empty slot is refilled, at the round's end (flushArrivals). If any
  // minion is gone, reinforcements spawn until all four slots are full; with no free slot nothing spawns.
  fillSlotsIfEmpty(dd) {
    if (!dd || !dd.fillSlots) return;
    dd.fillSlots = false;
    while (this.livingEnemies().length < MAX_SIDE && this.reinforce(dd)) { /* each call adds one */ }
  },

  // One buff of a stat for the Dignitary and every living minion, at most BUFF_CAP from this source each (lady or radio).
  // `key` is the counter on each battler (ladyBuffs, radioBuffs); the stat is raised by one stage.
  _squadBuff(key, stat, results) {
    const dd = this.ddBoss();
    for (const m of [dd, ...this.enemies.filter(e => e !== dd)]) {
      if (!m || m.hp <= 0) continue;
      if ((m[key] || 0) >= BUFF_CAP || m.stages[stat] >= 6) continue;
      m[key] = (m[key] || 0) + 1;
      m.stages[stat] += 1;
      results.messages.push(`${battlerName(m)}'s ${stat === 'attack' ? 'ATK' : 'SP.ATK'} rose!`);
    }
  },

  // The Gray Ladies: ATK +1 for the Dignitary and every living minion (at most +3 each from this source). The minions use their
  // physical damage items this round (battleEnemyAI.js, group.ladyRound) and go for the coordinated focus (battleBossDDBrain.js).
  // The focus flinches if it has not acted yet (flinchFocus, battleControllerParty.js _squadNext).
  ladiesBuff(dd, results) {
    this._squadBuff('ladyBuffs', 'attack', results);
  },

  // The Ten-Four Radio: a minion summoned into a free slot (reinforce, 60/30/10), then SP.ATK +1 for the Dignitary and every
  // minion (at most +3 each from this source). The minions go for the coordinated focus (battleBossDDBrain.js).
  radioBuff(dd, results) {
    this.queueArrival();
    this._squadBuff('radioBuffs', 'specialAttack', results);
  },

  // The Cuestick's target: the Dignitary's single-target hit (battleBossDDBrain.js handles the plan; this is the move's own check).
  // Returns the planned target of an enemy's damage move this round, or null to keep the enemy's own pick. Sweeps and status
  // items keep their logic. Every enemy's damage goes to the planned target while a plan is set (phase 2 and coordinated rounds).
  forcedTargetFor(enemy, move) {
    if (!this.isSquad || !move || !(move.power > 0) || move.sweep) return null;
    const planned = this.coordPlan && this.coordPlan.get(enemy);
    return planned && planned.hp > 0 ? planned : null;
  },

  // The Cuestick's sweep (the Dignitary's sweeps: none; Courtyard Droll's TNT in CD's battleBossData.js still sweeps).
  bossSweep(attacker, move, results) {
    let total = 0;
    for (const ally of this.livingAllies()) {
      const dmg = this.bloodborneBlock(ally, Math.max(0, Math.round(this.calculateDamage(attacker, ally, move, false) * this.bossDamageScale(attacker, ally, move, null))), results);
      ally.hp = Math.max(0, ally.hp - dmg);
      total += dmg;
      results.messages.push(`Hits ${battlerName(ally)} for ${dmg}!`);
    }
    results.damage = total;
  },

  // The Dual Wield Assault Rifle: two different living party members (one if only one is left), 2 to 5 hits on each, each hit
  // with its own accuracy (move.accuracy).
  bossDualWield(attacker, move, results) {
    const { min, max } = move.effect;
    const pool = this.livingAllies();
    const picks = [];
    while (pool.length && picks.length < 2) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    let total = 0;
    for (const target of picks) {
      const hits = min + Math.floor(Math.random() * (max - min + 1));
      let landed = 0;
      for (let i = 0; i < hits && target.hp > 0; i++) {
        if (Math.random() * 100 >= (move.accuracy ?? 100)) continue;
        const dmg = this.bloodborneBlock(target, Math.max(0, Math.round(this.calculateDamage(attacker, target, move, false) * this.bossDamageScale(attacker, target, move, null))), results);
        target.hp = Math.max(0, target.hp - dmg);
        landed += dmg;
      }
      total += landed;
      results.messages.push(`Hits ${battlerName(target)} for ${landed}!`);
    }
    results.damage = total;
    results.messages.push(`Fires on ${picks.length === 2 ? 'two' : 'one'} target${picks.length === 2 ? 's' : ''}!`);
  },

  // The Mounted Machine Gun: 5 to 15 hits in one turn, each with its own accuracy (move.accuracy), each hit at a random living
  // party member. Every hit is its own roll (no coordinated focus in this turn).
  bossSpray(attacker, move, results) {
    const { min, max } = move.effect;
    const hits = min + Math.floor(Math.random() * (max - min + 1));
    const landed = new Map();
    let total = 0;
    for (let i = 0; i < hits; i++) {
      const pool = this.livingAllies();
      if (!pool.length) break;
      const hitRoll = Math.random() * 100;
      if (hitRoll >= (move.accuracy ?? 100)) continue;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const dmg = this.bloodborneBlock(target, Math.max(0, Math.round(this.calculateDamage(attacker, target, move, false) * this.bossDamageScale(attacker, target, move, null))), results);
      target.hp = Math.max(0, target.hp - dmg);
      total += dmg;
      landed.set(target, (landed.get(target) || 0) + dmg);
    }
    for (const [target, dmg] of landed) results.messages.push(`Hits ${battlerName(target)} for ${dmg}!`);
    results.damage = total;
    results.hits = hits;
    results.messages.push(`Fires ${hits} times!`);
  }
};
