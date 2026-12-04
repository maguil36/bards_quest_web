// Enemy move selection. Each enemy move can carry an `aiWeight` (default 1) that sets how often
// the enemy picks it. The rules below adjust those weights for the current situation.

const BOSS_IDS = ['dd', 'cd', 'hb', 'ss'];
const PLAYER_LOW_HP = 0.35;   // below this, the player is close to losing: favour big hits
const BOSS_HEAL_HP = 0.5;     // bosses start healing at half HP
const AGENT_HEAL_HP = 0.3;    // regular enemies heal only when nearly dead

// Returns the index of the move the enemy should use this turn, or -1 if it has no moves.
export function pickEnemyMoveIndex(enemy, player) {
  const moves = enemy && enemy.moves ? enemy.moves : [];
  if (moves.length === 0) return -1;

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

export class BattleAI {
  selectEnemyMove(enemy, player = null) {
    if (!enemy || !enemy.moves || enemy.moves.length === 0) {
      console.error('BattleAI: Invalid enemy or no moves available');
      return 0;
    }
    return pickEnemyMoveIndex(enemy, player);
  }
}
