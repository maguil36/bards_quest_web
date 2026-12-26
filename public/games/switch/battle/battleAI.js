// Enemy move selection. Each enemy move can carry an `aiWeight` (default 1) that sets how often
// the enemy picks it. The rules below adjust those weights for the current situation.
import { hasEnemyKit } from './battleEnemyItems.js';
import { pickKitMoveIndex } from './battleEnemyAI.js';

const BOSS_IDS = ['dd', 'cd', 'hb', 'ss'];
const PLAYER_LOW_HP = 0.35;   // below this, the player is close to losing: favour big hits
const BOSS_HEAL_HP = 0.5;     // bosses start healing at half HP
const AGENT_HEAL_HP = 0.3;    // regular enemies heal only when nearly dead

// Returns the index of the move the enemy should use this turn, or -1 if it has no moves.
export function pickEnemyMoveIndex(enemy, player) {
  const moves = enemy && enemy.moves ? enemy.moves : [];
  if (moves.length === 0) return -1;
  // Regular enemies pick an item from their kit (battleEnemyAI.js).
  if (hasEnemyKit(enemy.id)) return pickKitMoveIndex(enemy, player, enemy.group ? enemy.group() : null);

  const isBoss = BOSS_IDS.includes(enemy.id);
  const enemyHpFraction = enemy.hp / enemy.maxHp;
  const playerHpFraction = player ? player.hp / player.maxHp : 1;
  const playerLow = playerHpFraction <= PLAYER_LOW_HP;

  const weights = moves.map(move => {
    const base = move.aiWeight ?? 1;

    if (move.effect && move.effect.type === 'heal') {
      const healAt = isBoss ? BOSS_HEAL_HP : AGENT_HEAL_HP;
      return enemyHpFraction <= healAt ? base * 3 : base * 0.05;
    }

    if (move.effect && move.effect.type === 'statChange') {
      const target = move.effect.target === 'self' ? enemy : player;
      const stats = Object.keys(move.effect.stats);
      // Do not keep piling on a stat that is already raised (or lowered) two stages.
      const saturated = stats.some(s => Math.sign(move.effect.stats[s]) * (target.stages[s] || 0) >= 2);
      if (saturated) return 0;
      return isBoss ? base * 1.5 : base;
    }

    // Damage moves: when the player is low, lean toward the strongest attacks.
    if (playerLow) return base * (1 + (move.power || 0) / 100);
    return base;
  });

  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) {
    // Nothing scored above zero: fall back to the first damaging move, else the first move.
    const firstAttack = moves.findIndex(m => (m.power || 0) > 0);
    return firstAttack >= 0 ? firstAttack : 0;
  }

  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
}

// Planned move. At the start of each player turn the enemy's move is picked and stored as enemy.plannedMoveIndex
// (BattleAI.planEnemyMove), so the preview shown to Austine (battleUIIntel.js) is the move the enemy really makes.
// The enemy's turn takes that pick (takePlannedMoveIndex) instead of rolling again. Returns the index, or null when
// nothing valid is planned. The stored value is always cleared.
export function takePlannedMoveIndex(enemy) {
  if (!enemy) return null;
  const index = enemy.plannedMoveIndex;
  delete enemy.plannedMoveIndex;
  const moveCount = enemy.moves ? enemy.moves.length : 0;
  if (Number.isInteger(index) && index >= 0 && index < moveCount) return index;
  return null;
}

export class BattleAI {
  // Picks the enemy's next move now and keeps it for the enemy's turn.
  planEnemyMove(enemy, player = null) {
    if (!enemy) return -1;
    delete enemy.plannedMoveIndex;
    const index = pickEnemyMoveIndex(enemy, player);
    if (index >= 0) enemy.plannedMoveIndex = index;
    return index;
  }

  selectEnemyMove(enemy, player = null) {
    if (!enemy || !enemy.moves || enemy.moves.length === 0) {
      console.error('BattleAI: Invalid enemy or no moves available');
      return 0;
    }
    const planned = takePlannedMoveIndex(enemy);
    if (planned !== null) return planned;
    return pickEnemyMoveIndex(enemy, player);
  }
}

// ---- Counter preview (Austine with the Ability Amulet) ----
// Pure and deterministic: given the enemy's planned move, pick the strife option Austine should use.
// `options` are his STRIFE_OPTIONS entries. Returns the option object, or null when none fits.

// Options that block, evade or leave the fight (ids from battleCombatData.js). AVENGE and ABJURE are blocks: the engine makes a
// repeated use fail (2nd in a row 75%, 3rd always, battleCombatBlocks.js); this preview does not track that.
const DEFENSIVE_OPTION_IDS = ['abjure', 'avenge', 'avoid', 'apparate', 'abscond'];
// Options that lower the enemy's attack stats (stat keys as used by the combat engine).
const ENEMY_ATTACK_DOWN_OPTIONS = { accost: ['attack'], apologize: ['attack', 'specialAttack'] };
// Damage ranking: rough power times hit count. ANTHEM ranks top, but only with a full fraymotif charge.
const DAMAGE_RANK = { annihilate: 2, assault: 1.5, assail: 1.75, aggrieve: 1, ambush: 1.2, anthem: 3 };
const FRAYMOTIF_CHARGE_FULL = 1000;
// Options that raise the player's own stats (stat keys as used by the combat engine; 'crit' is critStage).
const SELF_BUFF_OPTIONS = { aggress: 'attack', accuse: 'specialAttack', analyze: 'crit' };

export function bestCounterOption(player, enemy, plannedMove, options) {
  if (!player || !Array.isArray(options) || options.length === 0) return null;

  const charge = player.fraymotifCharge || 0;
  // Items are not fights, and ANTHEM only counts with a full charge.
  const usable = options.filter(opt => {
    if (opt.category === 'item') return false;
    if (opt.id === 'anthem') return charge >= FRAYMOTIF_CHARGE_FULL;
    return true;
  });

  const strongest = usable
    .filter(opt => DAMAGE_RANK[opt.id] !== undefined)
    .reduce((best, opt) => (!best || DAMAGE_RANK[opt.id] > DAMAGE_RANK[best.id] ? opt : best), null);

  // 1. A heal: hit as hard as possible so the heal is worth less.
  if (!plannedMove || plannedMove.effect?.type === 'heal') return strongest;

  // 2. A stat move does no damage, so this turn is free: power up (a self-buff not yet at +2), else attack.
  if (!(plannedMove.power > 0)) {
    const buff = usable.find(opt => {
      const stat = SELF_BUFF_OPTIONS[opt.id];
      if (!stat) return false;
      const stage = stat === 'crit' ? (player.critStage || 0) : (player.stages?.[stat] || 0);
      return stage < 2;
    });
    return buff || strongest;
  }

  const playerHpFraction = player.maxHp ? player.hp / player.maxHp : 1;
  // 3. A damaging move while the player is low: a defensive option if Austine has one.
  if (playerHpFraction <= PLAYER_LOW_HP) {
    const defensive = usable.find(opt => DEFENSIVE_OPTION_IDS.includes(opt.id));
    return defensive || strongest;
  }

  // 4. A damaging move while healthy: lower the matching enemy attack stat, if it is not already at -2.
  const attackStat = plannedMove.type === 'special' ? 'specialAttack' : 'attack';
  const stage = enemy && enemy.stages ? (enemy.stages[attackStat] || 0) : 0;
  if (stage > -2) {
    const lowering = usable.find(opt => (ENEMY_ATTACK_DOWN_OPTIONS[opt.id] || []).includes(attackStat));
    if (lowering) return lowering;
  }
  return strongest;
}
