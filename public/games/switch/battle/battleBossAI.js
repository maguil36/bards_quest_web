// battleBossAI.js: the item choice of the bosses (docs/game-switch-battle-enemies.md, "Bosses"). pickBossMoveIndex is called
// from battleEnemyAI.js pickKitMoveIndex. A boss in a charge repeats its charged item; a boss in a cool-off (Golf Club) returns
// the Golf Club (the turn is skipped by battleCombatBoss.js). Otherwise the choice follows its phase and its loadout (battleBossData.js):
// an item not in the current phase's five is never picked. Phase numbers are 1-based (battler.bossPhase).

import { BOSS_THRESHOLDS } from './battleBossData.js';
import { ddItem } from './battleBossDDBrain.js';

const frac = (b) => (b && b.maxHp ? b.hp / b.maxHp : 1);
const hasRaised = (b) => Object.values(b.stages || {}).some(v => v > 0);
const hasNegativeStatus = (b) => ['poison', 'bleed', 'residualDamage'].some(key => b.statusEffects && b.statusEffects[key]);
const negativeStages = (b) => Object.values(b.stages || {}).filter(v => v < 0).length;

// Whether the phase's list holds the item.
const has = (boss, id) => boss.moves.some(m => m.itemId === id);

// Uses left of a treat (null uses = unlimited). Counts only the uses the battler has made (itemUses, kept across phases).
function usesLeft(boss, id) {
  const move = boss.moves.find(m => m.itemId === id);
  if (!move) return 0;
  if (move.uses == null) return Infinity;
  return move.uses - ((boss.itemUses || {})[id] || 0);
}

function aiWeight(boss, id) {
  const move = boss.moves.find(m => m.itemId === id);
  return move ? (move.aiWeight ?? 1) : 0;
}

// Weighted random over { id: weight }. A zero or missing weight is never picked.
function pickWeighted(weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0) return null;
  let roll = Math.random() * total;
  for (const [id, w] of entries) {
    roll -= w;
    if (roll < 0) return id;
  }
  return entries[entries.length - 1][0];
}

// The item's weight this turn: its aiWeight (battleBossData.js) times `mult`, when the condition holds and the phase has the item.
const weigh = (boss, id, cond = true, mult = 1) => (cond && has(boss, id) ? aiWeight(boss, id) * mult : 0);

// Expected damage of an attacker's physical hit of `power` on `defender` at the average roll (a rough estimate, the stages left out).
function expectedHit(attacker, defender, power) {
  if (!attacker || !defender) return 0;
  const level = attacker.level || 50;
  const defense = Math.max(1, defender.defense || 1);
  return Math.floor(((level * 2 / 5) + 2) * power * ((attacker.attack || 1) / defense) / 50 * 0.925);
}

// Courtyard Droll. Phase 1 ('Playing around') and phase 3 ('Overcharged'): close to uniform over the loadout (every item weighs the
// same). Phase 2 ('The joke's on you'): smart. Gummy Bears when HP is under 40%, or when his next hit would take him under 25%, and
// never above 70%. The bombs (C4, Time Bomb) only on a plant turn: his turn count is even (bossTurn + 1), so the detonation lands on
// the odd turn, which the Ability Amulet's random2 charge fires on (battleCombatBoss.js bossAmulet) when the even turn did not fire.
function cdItem(boss, target) {
  if (boss.bossPhase !== 2) return pickWeighted(Object.fromEntries(boss.moves.map(m => [m.itemId, usesLeft(boss, m.itemId) > 0 && m.itemId !== 'gummy' ? 1 : 0])));
  const f = frac(boss);
  const danger = f <= 0.7 && f - expectedHit(target, boss, 60) / Math.max(1, boss.maxHp) < 0.25;
  if (f <= 0.7 && usesLeft(boss, 'gummy') > 0 && (f < 0.4 || danger)) return 'gummy';
  const plant = ((boss.bossTurn || 0) + 1) % 2 === 0;
  const lowered = !!target && (target.stages?.defense || 0) < 0;
  return pickWeighted({
    crook: weigh(boss, 'crook'),
    bpc: weigh(boss, 'bpc', !lowered),
    c4: weigh(boss, 'c4', plant && !boss.bombPending),
    timeBomb: weigh(boss, 'timeBomb', plant && !boss.timeBombPending)
  }) || boss.moves[0].itemId;
}

// Hegemonic Brute (plain if-statements, no damage math). Every phase: Wax Lips on the fight's first turn, and whenever his HP is
// under 45% (uses left). Phase 1: a Spare Hat when his DEF or SP.DEF stage is lowered; a member under 30% HP: the TV Antenna if it
// acts before him, else his strongest item (Battle Axe); otherwise TV Antenna 2 : Mace 1 : Battle Axe 1. Phase 2: Red Cheeks once
// (every attack charges first, battleCombatBoss.js); a member under 30%: the TV Antenna if it acts before him, else the Double Axe;
// otherwise TV Antenna 2 : Double Axe 1 : Morning Star 1. Phase 3: from his third turn of the phase, the Executioner's Axe every
// turn; before that the turn's item by pickStrikeItem (no Axe in the first two turns).
function hbItem(boss, target) {
  const stage = boss.stages || {};
  const phase = boss.bossPhase;
  if (phase === 3 && (boss.phaseTurn || 0) >= 2) return 'executionersAxe';
  if (boss.bossTurn === 0 && has(boss, 'waxLips') && usesLeft(boss, 'waxLips') > 0) return 'waxLips';
  if (frac(boss) < 0.45 && usesLeft(boss, 'waxLips') > 0) return 'waxLips';
  if (phase === 1 && ((stage.defense || 0) < 0 || (stage.specialDefense || 0) < 0) && has(boss, 'spareHat')) return 'spareHat';
  if (phase === 2 && boss.cheeksPhase !== boss.bossPhase && has(boss, 'redCheeks')) {
    boss.cheeksPhase = boss.bossPhase;
    return 'redCheeks';
  }
  if (phase === 3) return pickStrikeItem(boss, true);
  const low = !!target && target.hp > 0 && frac(target) < 0.3;
  if (low) {
    const first = (target.speed || 0) > (boss.speed || 0);
    if (first && has(boss, 'antenna')) return 'antenna';
    return phase === 1 ? 'battleAxe' : 'doubleAxe';
  }
  if (phase === 1) return pickWeighted({ antenna: weigh(boss, 'antenna'), mace: weigh(boss, 'mace'), battleAxe: weigh(boss, 'battleAxe') });
  return pickWeighted({ antenna: weigh(boss, 'antenna'), doubleAxe: weigh(boss, 'doubleAxe'), morningStar: weigh(boss, 'morningStar') });
}

// Hegemonic Brute's strike item for a turn (weights: TV Antenna 2, Spiked Club 1, Morning Star 1, War Hammer 1, and the Executioner's
// Axe 1 unless noAxe).
export function pickStrikeItem(boss, noAxe) {
  return pickWeighted({
    antenna: weigh(boss, 'antenna'),
    spikedClub: weigh(boss, 'spikedClub'),
    morningStar: weigh(boss, 'morningStar'),
    warHammer: weigh(boss, 'warHammer'),
    executionersAxe: noAxe ? 0 : weigh(boss, 'executionersAxe')
  }) || boss.moves[0].itemId;
}

// Jack Noir: phase 1 Switchblade 3 : Wit 1, one Scotty Dog below 70%. Phase 2 one Scotty Dog below 45%, else a stance: the one that
// his read of your last three actions calls for (majority; a tie or no record is damage), taken 70% of the time, else the other.
// Phase 3 the Cast Iron Horse Hitcher.
function ssItem(boss) {
  const dog = () => { boss.dogPhase = boss.bossPhase; return 'scotty'; };
  const dogOpen = usesLeft(boss, 'scotty') > 0 && boss.dogPhase !== boss.bossPhase;
  if (boss.bossPhase === 1) {
    if (frac(boss) < 0.7 && dogOpen) return dog();
    return pickWeighted({ switchblade: aiWeight(boss, 'switchblade'), wit: aiWeight(boss, 'wit') });
  }
  if (boss.bossPhase === 2) {
    if (frac(boss) < 0.45 && dogOpen) return dog();
    const last = (boss.playerHistory || []).slice(-3);
    const damage = last.filter(k => k === 'damage').length;
    const predicted = damage * 2 >= last.length ? 'damage' : 'other';
    const pick = Math.random() < 0.7 ? predicted : (predicted === 'damage' ? 'other' : 'damage');
    return pick === 'damage' ? 'razor' : 'sword';
  }
  return 'hitcher';
}

// The index in boss.moves of the item this boss uses now.
export function pickBossMoveIndex(boss, target) {
  if (boss.charging) return Math.max(0, boss.moves.findIndex(m => m.itemId === boss.charging.itemId));
  const choosers = { cd: cdItem, hb: hbItem, dd: ddItem, ss: ssItem };
  const id = choosers[boss.id](boss, target);
  boss.lastPick = id;
  const index = boss.moves.findIndex(m => m.itemId === id);
  return index >= 0 ? index : 0;
}
