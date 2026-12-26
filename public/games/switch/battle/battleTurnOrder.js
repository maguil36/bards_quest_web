// battleTurnOrder.js: who acts first in a turn. Pure functions (no combat-system state), written for any number of
// combatants so a later 4 vs 4 battle can reuse them: give every combatant its chosen action, get the acting order back.
//
// Order = priority (highest first), then effective speed (highest first), then a random draw for exact ties.
//
// A combatant entry:  { id, side: 'player' | 'enemy', battler, action, foeId? }
//   foeId   the id of the entry it acts against (a squad battle); without it the first entry of the other side is the foe
// An action:          { type, move?, priority? }
//   type      the strife option id ('aggrieve', 'abjure', ...), or 'move' / 'fraymotif' / 'potion'
//   move      the enemy or player move being used ({ type: 'physical' | 'special' | 'status', priority? })
//   priority  extra priority carried by the action itself (a Fraymotif's priority, Tempest Tonic's +2, ...)
// ctx:                { getWeapon(battler), getSpeed(battler) } (the combat system supplies both)

// Strife options that always act first.
export const BLOCK_OPTION_IDS = ['abjure', 'avenge'];
export const PRIORITY_3_OPTION_IDS = ['abjure', 'avenge', 'apparate'];
// Strife options that act after others: Tyson's ABSTAIN (he holds back to wind up his ball and chain).
export const PRIORITY_MINUS_1_OPTION_IDS = ['abstain'];
// Strife options at priority 1: Chloe's AMBUSH (her animal companion follows at the same priority).
export const PRIORITY_1_OPTION_IDS = ['ambush'];
// Strife options that are weapon attacks (the Polearm's +1 priority applies to these).
export const WEAPON_ATTACK_IDS = ['aggrieve', 'assault', 'assail', 'annihilate', 'ambush'];

// A Fraymotif's own priority: the `priority` field of its entry (battle/fraymotifs/<character>.js). 0 when none.
export function fraymotifPriority(ability) {
  return (ability && Number.isFinite(ability.priority)) ? ability.priority : 0;
}

// Priority of one combatant's action. opponentAction is the action of the combatant it is facing (null when unknown).
export function getActionPriority(battler, action, opponentAction, ctx) {
  let priority = 0;
  if (!action) return priority;

  if (PRIORITY_3_OPTION_IDS.includes(action.type)) priority += 3;
  if (PRIORITY_MINUS_1_OPTION_IDS.includes(action.type)) priority -= 1;
  if (PRIORITY_1_OPTION_IDS.includes(action.type)) priority += 1;
  if (Number.isFinite(action.priority)) priority += action.priority;
  if (action.move && Number.isFinite(action.move.priority)) priority += action.move.priority;

  // The Polearm: weapon attacks gain +1 priority when the opponent is using a physical attack.
  const weapon = ctx && ctx.getWeapon ? ctx.getWeapon(battler) : null;
  const isWeaponAttack = WEAPON_ATTACK_IDS.includes(action.type) || (action.type === 'move' && action.move && action.move.type !== 'status');
  if (weapon && weapon.ability === 'priority' && isWeaponAttack) {
    if (opponentAction && opponentAction.move) {
      if (opponentAction.move.type === 'physical') priority += 1;
    } else {
      priority += 1;
    }
  }

  return priority;
}

// Orders the entries that have an action. Returns new entry objects { ...entry, priority, speed } in acting order.
export function resolveTurnOrder(entries, ctx, rng = Math.random) {
  const acting = entries.filter(e => e && e.action && e.battler);
  const rows = acting.map(entry => {
    const foe = (entry.foeId && acting.find(o => o.id === entry.foeId)) || acting.find(o => o.side !== entry.side) || null;
    return {
      ...entry,
      priority: getActionPriority(entry.battler, entry.action, foe ? foe.action : null, ctx),
      speed: ctx.getSpeed(entry.battler),
      tie: rng()
    };
  });
  rows.sort((a, b) => (b.priority - a.priority) || (b.speed - a.speed) || (b.tie - a.tie));
  return rows;
}

// Convenience for the two-sided battle: 'player' or 'enemy' acts first.
export function firstToAct(playerEntry, enemyEntry, ctx, rng = Math.random) {
  return resolveTurnOrder([playerEntry, enemyEntry], ctx, rng)[0].side;
}
