// battleBossDD.js: Draconian Dignitary's squad tactics (docs/game-switch-battle-enemies.md, "Draconian Dignitary"). Reinforcements
// (every other round, into a free slot), The Gray Ladies (ATK +1 and physical minions), the Ten-Four Radio (SP.ATK +1 and the called
// target), the mark (phases 2 and 3), the Cuestick sweep and the Mounted Machine Gun's strikes. Methods are mixed into
// PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system. The round-start work (marks, the called target,
// reinforcements) is in battleControllerBoss.js (_bossRoundSetup).

import { battlerName, enemyDisplayName } from './battleNames.js';
import { getCombatantData } from './battleCombatData.js';
import { MAX_SIDE, SQUAD_HP_SCALE, nameDuplicates } from './battleSquad.js';

const BUFF_CAP = 3;          // The Gray Ladies and the Radio: +1 per use, at most +3 from each source per battler
export const REINFORCE_EVERY = 2; // phases 2 and 3: a reinforcement on every second squad round (2, 4, 6...). Phase 1: every round.
export const MARKED_SCALE = 1.2;  // every enemy's hit on the marked party member (the mark, phase 2)
const LOW_POWER = 60;             // phase 3 weapons of this power or less get the phase's lowPowerBoost (Pistol, Assault, Machine Gun)

// The mark's score, one weight per term. The higher the score, the more likely the member is to fall, so the Dignitary marks it.
// Edit these to change who he picks. Ties go to the first in party order.
export const MARK_WEIGHTS = {
  lowHp: 10,      // x (1 - HP fraction): the lower the HP, the higher the score
  lowDefense: 1,  // per stage that DEF and SP.DEF are below 0 (both added): a weakened member is a better target
  threat: 1,      // per stage that ATK and SP.ATK are above 0 (both added): a hard hitter is worth marking
  blocking: -8    // this round's action is a block (ABJURE, APPARATE, AVENGE): it will not take the hit, so pick someone else
};
// The block actions the mark looks for (battleControllerBoss.js fills roundActions before the mark is scored).
const BLOCK_ACTIONS = ['abjure', 'apparate', 'avenge'];

// The reinforcement's type roll: 60% Derse Guard, 30% Derse Agent, 10% Derse High Agent.
function reinforcementType() {
  const roll = Math.random() * 100;
  if (roll < 60) return 'derseGuard';
  if (roll < 90) return 'derseAgent';
  return 'derseArchagent';
}

const frac = (b) => (b && b.maxHp ? b.hp / b.maxHp : 1);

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

  // The mark's score for one living member (MARK_WEIGHTS). The member's chosen action this round is known before the enemies act.
  markScore(ally) {
    const stage = ally.stages || {};
    const lowDefense = Math.max(0, -(stage.defense || 0)) + Math.max(0, -(stage.specialDefense || 0));
    const threat = Math.max(0, stage.attack || 0) + Math.max(0, stage.specialAttack || 0);
    const action = this.roundActions ? this.roundActions.get(ally) : undefined;
    let score = MARK_WEIGHTS.lowHp * (1 - frac(ally)) + MARK_WEIGHTS.lowDefense * lowDefense + MARK_WEIGHTS.threat * threat;
    if (BLOCK_ACTIONS.includes(action)) score += MARK_WEIGHTS.blocking;
    return score;
  },

  // The mark (phase 2 only: flags.mark): re-scored at the start of each round, the living member with the highest markScore.
  // Called at the start of each round; a change logs its line for the round.
  refreshMarks() {
    const dd = this.ddBoss();
    this.markActive = !!(dd && this.bossPhaseDef(dd).flags.mark);
    let mark = null;
    if (this.markActive) {
      let best = -Infinity;
      for (const a of this.livingAllies()) {
        const s = this.markScore(a);
        if (s > best) { best = s; mark = a; }
      }
    }
    for (const a of this.allies) a.marked = a === mark;
    if (mark && mark !== this.lastMark) this.noteRound(`Draconian Dignitary marks ${battlerName(mark)}!`);
    this.lastMark = mark;
  },

  // A line for the start of the round (the battle log shows it with the first action).
  noteRound(line) {
    if (!this.roundNotes) this.roundNotes = [];
    this.roundNotes.push(line);
  },

  // A new enemy (reinforcementType) takes the first fainted slot (or a new one) at the squad's HP scale for four enemies.
  // Skipped when the four slots are full. Runs in every phase (battleControllerBoss.js _bossRoundSetup).
  reinforce(dd) {
    if (this.livingEnemies().length >= MAX_SIDE) return;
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
  },

  // Phase 1: a reinforcement every round. Phases 2 and 3: every REINFORCE_EVERY-th round.
  reinforcementDue() {
    const dd = this.ddBoss();
    if (!dd) return false;
    if (dd.bossPhase === 1) return true;
    return this.squadRound > 0 && this.squadRound % REINFORCE_EVERY === 0;
  },

  // Phase 3 weapons of power 60 or less (the Pistol, the Assault Rifle per hit, the Machine Gun per hit) get the phase's
  // lowPowerBoost. Other items (the Cuestick's 70, the Sniper's charged 120) keep their damage.
  ddPowerScale(attacker, move) {
    const boost = this.bossPhaseDef(attacker).flags.lowPowerBoost || 0;
    return boost && move.power > 0 && move.power <= LOW_POWER ? boost : 1;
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

  // The Gray Ladies: ATK +1 for the Dignitary and every living minion (at most +3 each from this source). This round the minions
  // use their physical damage items (battleEnemyAI.js, group.ladyRound); the flag is set in _bossRoundSetup.
  ladiesBuff(dd, results) {
    this._squadBuff('ladyBuffs', 'attack', results);
  },

  // The Ten-Four Radio: SP.ATK +1 for the Dignitary and every minion (at most +3 each from this source). The called target
  // (this.calledTarget, set at the round start) is the one every single-target damage item hits this round.
  radioBuff(dd, results) {
    this._squadBuff('radioBuffs', 'specialAttack', results);
    const called = this.calledTarget;
    if (called && called.hp > 0) results.messages.push(`${battlerName(dd)} calls the shots: ${battlerName(called)}!`);
  },

  // The target an enemy's single-target damage move is forced onto this round: the mark (phases 2 and 3), or the called member
  // (the Radio, phase 1). null keeps the enemy's own pick. Sweeps and status items keep their logic.
  forcedTargetFor(enemy, move) {
    if (!this.isSquad || !move || !(move.power > 0) || move.sweep) return null;
    if (this.markActive) {
      const marked = this.livingAllies().find(a => a.marked);
      if (marked) return marked;
    }
    if (this.calledTarget && this.calledTarget.hp > 0 && enemy.id !== 'dd') return this.calledTarget;
    return null;
  },

  // The Cuestick: one hit on every living party member (its power, the usual damage formula each).
  bossSweep(attacker, move, results) {
    let total = 0;
    for (const ally of this.livingAllies()) {
      const dmg = Math.max(0, Math.round(this.calculateDamage(attacker, ally, move, false) * this.bossDamageScale(attacker, ally, move, null)));
      ally.hp = Math.max(0, ally.hp - dmg);
      total += dmg;
      results.messages.push(`Hits ${battlerName(ally)} for ${dmg}!`);
    }
    results.damage = total;
  },

  // The Mounted Machine Gun: 5 to 15 hits of power 50 in one turn, each with its own 80% accuracy (move.accuracy), each hit at a
  // random living party member.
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
      const dmg = Math.max(0, Math.round(this.calculateDamage(attacker, target, move, false) * this.bossDamageScale(attacker, target, move, null)));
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
