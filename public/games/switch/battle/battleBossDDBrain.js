// battleBossDDBrain.js: the Draconian Dignitary's decisions (docs/game-switch-battle-enemies.md, "Draconian Dignitary"). Three parts:
//  - ddItem(dd): which item he uses. Survival first (Spare Suit, Swedish Fish), then a KO on a weak member (the engine's damage at
//    the average roll, the hit chance, no overkill), then the phase's list (phase 1: the Gray Ladies or the Ten-Four Radio).
//  - planRound(cs, dd): the coordinated round (phase 2 focus, the Gray Ladies, the Radio): one focus, the flinch, and each enemy's
//    target so that the focus is KO'd without overkill, the rest going to the next target.
//  - the scores in FOCUS_WEIGHTS and the thresholds below are the only tuning knobs here.
// The combat system is kept on the Dignitary as `dd.combat` (battleControllerBoss.js _bossRoundSetup), so the item choice (made
// inside the AI, which has no combat system) can use the engine's own damage and accuracy.

import { MAX_SIDE } from './battleSquad.js';

// The focus scores (coordinated rounds, phase 1). One table; edit these to change who he picks.
export const FOCUS_WEIGHTS = {
  lowHp: 10,     // x (1 - HP fraction): a weaker member is a likelier focus
  koable: 30,    // a Dignitary item would KO this member (expected damage at the average roll covers its HP)
  threat: 40,    // x the member's expected hit on the Dignitary as a fraction of his max HP (threat removed)
  actsFirst: 2   // a member faster than the Dignitary acts before him: its KO matters first
};
// The Gray Ladies' flinch rule: he flinches a member he outspeeds whose expected hit on him is this fraction of his max HP or more.
export const FLINCH_THRESHOLD = 0.12;
// A KO is planned when the expected hit kills the member and the hit lands at least this often.
const KO_HIT_CHANCE = 0.5;
// A party member's hit on the Dignitary (its threat), a generic physical hit of power 60 (the party's kit is not in the enemy list).
const PARTY_HIT = { type: 'physical', power: 60, accuracy: 100 };

const frac = (b) => (b && b.maxHp ? b.hp / b.maxHp : 1);
const hasItem = (b, id) => (b.moves || []).some(m => m.itemId === id);
function usesLeft(b, id) {
  const m = (b.moves || []).find(x => x.itemId === id);
  if (!m) return 0;
  if (m.uses == null) return Infinity;
  return m.uses - ((b.itemUses || {})[id] || 0);
}

// The engine's damage at the average roll (0.925 of the range, calculateDamage's random factor pinned for one call), with the
// Dignitary's bossDamageScale (phase 3 x1.5, the mark, the phase 1 speed bonus of the boss only).
function avgDamage(cs, attacker, defender, move) {
  const saved = Math.random;
  Math.random = () => 0.5;
  try {
    return cs.calculateDamage(attacker, defender, move, false) * cs.bossDamageScale(attacker, defender, move, null);
  } finally {
    Math.random = saved;
  }
}

// The chance a hit lands: the move's accuracy times the engine's stage multiplier (accuracy against evasion). A move that cannot
// miss (accuracy null, the Sniper Rifle; or neverMiss) is 1.
function hitChance(cs, attacker, defender, move) {
  if (move.neverMiss || move.accuracy == null) return 1;
  const acc = Number.isFinite(move.accuracy) ? move.accuracy : 100;
  const mult = cs.getAccuracyEvasionMultiplier(attacker.stages.accuracy || 0, defender.stages.evasion || 0);
  return Math.min(1, (acc * mult) / 100);
}

// Hits per use: the Assault Rifle's average of 2 to 5.
const avgHits = (move) => (move.effect && move.effect.type === 'multihit' ? (move.effect.min + move.effect.max) / 2 : 1);

// The Dignitary's single-target damage items (not the machine gun's spray, not the dual wield's two targets).
const singleTargetItems = (dd) => (dd.moves || []).filter(m => m.itemId && m.power > 0 && m.effect?.type !== 'spray' && m.effect?.type !== 'dualWield');

// The party members who act before the Dignitary, by effective speed (the turn order's tiebreak).
const actsBefore = (cs, a, dd) => cs.getEffectiveSpeed(a) > cs.getEffectiveSpeed(dd);

// Every living member the Dignitary can KO with one item, with the item and the hit chance. Best first: the member who acts
// first, then the surer hit.
export function koOptions(cs, dd) {
  const out = [];
  for (const move of singleTargetItems(dd)) {
    for (const target of cs.enemyTargetPool()) {
      const total = avgDamage(cs, dd, target, move) * avgHits(move);
      const chance = hitChance(cs, dd, target, move);
      if (total >= target.hp && chance >= KO_HIT_CHANCE) out.push({ id: move.itemId, target, chance, first: actsBefore(cs, target, dd) });
    }
  }
  return out.sort((x, y) => (y.first - x.first) || (y.chance - x.chance));
}

// The threat a member poses to the Dignitary: its expected hit as a fraction of his max HP (PARTY_HIT).
function threatOf(cs, a, dd) {
  return Math.max(0, avgDamage(cs, a, dd, PARTY_HIT) * hitChance(cs, a, dd, PARTY_HIT)) / Math.max(1, dd.maxHp);
}

// The Gray Ladies / Radio focus score of one member (FOCUS_WEIGHTS).
function focusScore(cs, dd, a, koSet) {
  let score = FOCUS_WEIGHTS.lowHp * (1 - frac(a)) + FOCUS_WEIGHTS.threat * threatOf(cs, a, dd);
  if (koSet.has(a)) score += FOCUS_WEIGHTS.koable;
  if (actsBefore(cs, a, dd)) score += FOCUS_WEIGHTS.actsFirst;
  return score;
}

// ---- The item ----

// The item the Dignitary uses now (the AI's chooser in battleBossAI.js).
export function ddItem(dd) {
  const cs = dd.combat;
  const phase = dd.bossPhase;
  // Phase 3 opens with the Machine Gun and keeps firing for its turns (battleBossDD.js bossSpray).
  if (phase === 3 && hasItem(dd, 'machineGun') && (dd.sprayLeft > 0 || (!dd.sprayStarted && usesLeft(dd, 'machineGun') > 0))) return 'machineGun';
  if (!cs) return ddFallback(dd, phase);
  // Survival: a Spare Suit when two or more stages are lowered or a status is on him.
  const lowered = Object.values(dd.stages || {}).filter(v => v < 0).length;
  if ((lowered >= 2 || Object.keys(dd.statusEffects || {}).length > 0) && hasItem(dd, 'spareSuit')) return 'spareSuit';
  if (frac(dd) < 0.45 && usesLeft(dd, 'fish') > 0) return 'fish';
  // A KO on a weak member, before it acts (the first of koOptions).
  const ko = koOptions(cs, dd)[0];
  if (ko) return ko.id;
  if (phase === 1) return phaseOneItem(cs, dd);
  return ddFallback(dd, phase);
}

// Phase 1: the Ladies to flinch a member he outspeeds that threatens him (the Ladies' focus, planRound), the Radio to summon when
// a slot is free; the Ladies when the slots are full. Every fourth turn the Cuestick (a single target, ignoring defensive stages).
function phaseOneItem(cs, dd) {
  if (((dd.phaseTurn || 0) + 1) % 4 === 0) return 'cuestick';
  const dangerous = cs.enemyTargetPool().filter(a => !actsBefore(cs, a, dd) && threatOf(cs, a, dd) >= FLINCH_THRESHOLD);
  if (dangerous.length) return 'ladies';
  const free = cs.livingEnemies().length < MAX_SIDE;
  return free ? 'radio' : 'ladies';
}

// Phases 2 and 3 without a KO: weighted by the loadout (weights as in the phase's notes, battleBossData.js). Phase 2 has no
// coordinated item of its own; phase 3 never uses the Cuestick twice running (lastPick).
function ddFallback(dd, phase) {
  const weights = phase === 2
    ? { sniper: 2, assault: 2, cuestick: 1 }
    : { dualWield: 2, pistol: 1, cuestick: dd.lastPick === 'cuestick' ? 0 : 1 };
  const pool = Object.entries(weights).filter(([id, w]) => w > 0 && hasItem(dd, id) && usesLeft(dd, id) > 0);
  if (!pool.length) return hasItem(dd, 'cuestick') ? 'cuestick' : dd.moves[0].itemId;
  const total = pool.reduce((s, [, w]) => s + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of pool) {
    roll -= w;
    if (roll < 0) return id;
  }
  return pool[pool.length - 1][0];
}

// ---- The coordinated round ----

// Phase 2 focus: the weakest member of the target pool (the avoidance rule is in battleBossDD.js avoidsAlly).
export function phaseTwoFocus(cs) {
  const ranked = cs.enemyTargetPool().slice().sort((a, b) => frac(a) - frac(b));
  return ranked[0] || null;
}

// The Gray Ladies / Radio focus: a dangerous member he outspeeds for the Ladies (the flinch); otherwise the best focusScore.
function coordinatedFocus(cs, dd, ladies) {
  const allies = cs.enemyTargetPool();
  if (!allies.length) return null;
  if (ladies) {
    const dangerous = allies.filter(a => !actsBefore(cs, a, dd) && threatOf(cs, a, dd) >= FLINCH_THRESHOLD);
    if (dangerous.length) return dangerous.reduce((best, a) => (threatOf(cs, a, dd) > threatOf(cs, best, dd) ? a : best));
  }
  const koSet = new Set(koOptions(cs, dd).map(o => o.target));
  return allies.reduce((best, a) => (focusScore(cs, dd, a, koSet) > focusScore(cs, dd, best, koSet) ? a : best));
}

// The first damage move of an enemy's kit (its item and the expected damage of it).
function damageMoveOf(enemy) {
  return (enemy.moves || []).find(m => m.itemId && m.power > 0 && m.effect?.type !== 'spray');
}

// Assigns each attacker ({ battler, move }) to the focus until the focus is covered (expected damage, hit chance), then to the next
// weakest member. No overkill: an attacker whose target is already covered goes to the next target.
export function planMinions(cs, focus, attackers) {
  const plan = new Map();
  const others = cs.enemyTargetPool().filter(a => a !== focus).sort((a, b) => frac(a) - frac(b));
  const order = [focus, ...others];
  const left = new Map(order.map(a => [a, a.hp]));
  for (const { battler, move } of attackers) {
    if (!move) continue;
    const target = order.find(a => left.get(a) > 0);
    if (!target) break;
    plan.set(battler, target);
    left.set(target, left.get(target) - avgDamage(cs, battler, target, move) * hitChance(cs, battler, target, move));
  }
  return plan;
}

// The round's plan (battleControllerBoss.js _bossRoundSetup, after the Dignitary's move is picked): the focus, the flinch (the
// Ladies), and the minions' targets (cs.coordPlan). Phase 2 focuses every turn, the Ladies and the Radio focus their round, phase 3
// does not coordinate (every attack is its own choice).
export function planRound(cs, dd) {
  const move = dd.roundMove != null ? dd.moves[dd.roundMove] : null;
  const effect = move && move.effect;
  const flags = cs.bossPhaseDef(dd).flags;
  const ladies = effect?.type === 'ladies';
  const coordinated = flags.mark || ladies || effect?.type === 'radio';
  cs.flinchFocus = null;
  cs.coordPlan = new Map();
  if (!coordinated) { cs.setFocus(null); return; }
  const focus = flags.mark ? phaseTwoFocus(cs) : coordinatedFocus(cs, dd, ladies);
  cs.setFocus(focus, !!flags.mark);
  if (!focus) return;
  if (ladies) cs.flinchFocus = focus;
  const own = dd.moves[dd.roundMove];
  const attackers = [{ battler: dd, move: own && own.power > 0 ? own : null }];
  for (const e of cs.livingEnemies()) if (e !== dd) attackers.push({ battler: e, move: damageMoveOf(e) });
  for (const [battler, target] of planMinions(cs, focus, attackers)) cs.coordPlan.set(battler, target);
}
