// battleBossAI.js: the item choice of the bosses (docs/game-switch-battle-enemies.md, "Bosses"). pickBossMoveIndex is called
// from battleEnemyAI.js pickKitMoveIndex. A boss in a charge repeats its charged item; a boss in a cool-off (Golf Club) returns
// the Golf Club (the turn is skipped by battleCombatBoss.js). Otherwise the choice follows its phase and its loadout (battleBossData.js):
// an item not in the current phase's five is never picked. Phase numbers are 1-based (battler.bossPhase).

import { BOSS_THRESHOLDS } from './battleBossData.js';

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

// Courtyard Droll. A raised stat on Tyson: Crook first. Otherwise the phase's items by weight: Hat while DEF is below +2, Umbrella
// and BPC while the target is not already lowered, one C-4 and one Time Bomb pending at a time, Gummy Bears below 45% HP, and
// the Golf Club and TNT weighted up in phase 3 (the supercharged turns).
function cdItem(boss, player) {
  if (boss.cooling) return has(boss, 'golf') ? 'golf' : 'crook';
  if (hasRaised(player) && has(boss, 'crook')) return 'crook';
  // Gummy Bears are a treat (aiWeight 0): picked directly below 45% HP while uses are left.
  if (frac(boss) < 0.45 && has(boss, 'gummy') && usesLeft(boss, 'gummy') > 0) return 'gummy';
  const lowered = (player.stages.attack || 0) < 0 || (player.stages.specialAttack || 0) < 0;
  const dropped = (player.stages.defense || 0) < 0 || (player.stages.specialDefense || 0) < 0;
  const phase3 = boss.bossPhase === 3;
  const weights = {
    crook: weigh(boss, 'crook'),
    billyClub: weigh(boss, 'billyClub'),
    bat: weigh(boss, 'bat'),
    hat: weigh(boss, 'hat', (boss.stages.defense || 0) < 2),
    umbrella: weigh(boss, 'umbrella', !lowered),
    bpc: weigh(boss, 'bpc', !dropped),
    c4: weigh(boss, 'c4', !boss.bombPending),
    timeBomb: weigh(boss, 'timeBomb', !boss.timeBombPending),
    golf: weigh(boss, 'golf', true, phase3 ? 2 : 1),
    tnt: weigh(boss, 'tnt', true, phase3 ? 2 : 1)
  };
  return pickWeighted(weights);
}

// Hegemonic Brute. Phase 1: Spare Hat when his DEF or SP.DEF stage is -2 or lower, Wax Lips below 45%, else the TV Antenna 2 :
// Mace 1 : Battle Axe 1. Phase 2: Red Cheeks once per phase, Wax Lips below 45%, else TV Antenna 2 : Double Axe 1 : Morning Star 1
// (every one charges first, battleCombatBoss.js). Phase 3: no choice here: each strike of his turn is picked by pickStrikeItem.
function hbItem(boss) {
  const stage = boss.stages || {};
  if (boss.bossPhase === 1) {
    if ((stage.defense || 0) <= -2 || (stage.specialDefense || 0) <= -2) {
      if (has(boss, 'spareHat')) return 'spareHat';
    }
    if (frac(boss) < 0.45 && usesLeft(boss, 'waxLips') > 0) return 'waxLips';
    return pickWeighted({ antenna: weigh(boss, 'antenna'), mace: weigh(boss, 'mace'), battleAxe: weigh(boss, 'battleAxe') });
  }
  if (boss.bossPhase === 2) {
    if (boss.cheeksPhase !== boss.bossPhase && has(boss, 'redCheeks')) {
      boss.cheeksPhase = boss.bossPhase;
      return 'redCheeks';
    }
    if (frac(boss) < 0.45 && usesLeft(boss, 'waxLips') > 0) return 'waxLips';
    return pickWeighted({ antenna: weigh(boss, 'antenna'), doubleAxe: weigh(boss, 'doubleAxe'), morningStar: weigh(boss, 'morningStar') });
  }
  return pickStrikeItem(boss, false);
}

// Hegemonic Brute's phase 3 strike: one damage item by weight (TV Antenna 2, Spiked Club 1, Morning Star 1, War Hammer 1, and the
// Executioner's Axe 1 while it has not come up this turn: koUsed).
export function pickStrikeItem(boss, koUsed) {
  return pickWeighted({
    antenna: weigh(boss, 'antenna'),
    spikedClub: weigh(boss, 'spikedClub'),
    morningStar: weigh(boss, 'morningStar'),
    warHammer: weigh(boss, 'warHammer'),
    executionersAxe: koUsed ? 0 : weigh(boss, 'executionersAxe')
  }) || boss.moves[0].itemId;
}

// Draconian Dignitary. The Spare Suit when he has two or more lowered stages or a negative status (any phase), Swedish Fish below
// 45% with uses left. Phase 1 (lazy): the Cuestick every fourth turn or when no minion is left, else the Gray Ladies and the Radio
// evenly. Phase 2: Sniper Rifle 2 : Pistol 2 : Cuestick 1. Phase 3: the Machine Gun first (it fires for its 2 or 3 turns once it has
// started), then Assault Rifle 2 : Pistol 1 : Cuestick 1, never the Cuestick twice running.
function ddItem(boss) {
  const minions = boss.group ? boss.group().enemies.filter(e => e !== boss && e.hp > 0).length : 0;
  if (boss.sprayLeft > 0) return 'machineGun';
  if (boss.bossPhase === 3 && has(boss, 'machineGun') && !boss.sprayStarted) return 'machineGun';
  if (has(boss, 'spareSuit') && (negativeStages(boss) >= 2 || hasNegativeStatus(boss))) return 'spareSuit';
  if (frac(boss) < 0.45 && usesLeft(boss, 'fish') > 0 && has(boss, 'fish')) return 'fish';
  if (boss.bossPhase === 1) {
    if (((boss.phaseTurn || 0) + 1) % 4 === 0 || minions === 0) return 'cuestick';
    return pickWeighted({ ladies: weigh(boss, 'ladies'), radio: weigh(boss, 'radio') });
  }
  if (boss.bossPhase === 2) {
    return pickWeighted({ sniper: weigh(boss, 'sniper'), pistol: weigh(boss, 'pistol'), cuestick: weigh(boss, 'cuestick') });
  }
  return pickWeighted({
    assault: weigh(boss, 'assault'),
    pistol: weigh(boss, 'pistol'),
    cuestick: boss.lastPick === 'cuestick' ? 0 : weigh(boss, 'cuestick')
  });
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
