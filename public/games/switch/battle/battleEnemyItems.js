// battleEnemyItems.js: the item kits of the regular enemies (Derse Guard, Derse Agent, Derse High Agent) and the bosses' phase lists. An enemy's turn is
// using one of its items (docs/game-switch-battle-enemies.md). Each item: { id, name, kind: 'weapon' | 'tool' | 'treat',
// action (the move fields the engine reads: type, power, accuracy, priority, effect, riders, critBonus), aiWeight, uses }.
// enemyKitMoves(id) turns a kit into the move list the battler carries (battleCombat.js, battleCombatData.js).
// Enemy item names never reuse a player strife option. Imports only battleBossData.js (pure data).
import { BOSS_DEFS, BOSS_ITEMS, isBoss } from './battleBossData.js';
//
// Effect types an item action may use (the engine reads them in battleCombatMoves.js / battleCombatEnemyItems.js):
//   statChange {target: 'enemy'|'self', stats, (duration)}  the usual timed stage change
//   partyStatChange {stats, turns}                          the same on every party member, with a smoke status
//   poisonParty {percent, turns}                            poison (residual damage per turn) on every party member
//   shield {turns, reduction}                               the user takes less damage; squad hits on its allies are redirected
//   aim                                                     the next damaging move cannot miss and is a critical hit
//   multihit {min, max}                                     2 to 4 hits (the Tommy Gun)
// Riders (move.riders) apply after a damage hit that landed: { type: 'flinch', chance } or { type: 'bleed', chance, percent, turns }.
// move.priority adds to the action's priority (Knife +1); move.critBonus raises the critical stage for that hit (Bastard Sword).

export const ENEMY_ITEMS = {
  derseGuard: [
    { id: 'baton', name: 'Baton', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 90, accuracy: 95, riders: [{ type: 'flinch', chance: 0.3 }] } },
    { id: 'shield', name: 'Shield', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, priority: 3, effect: { type: 'shield', turns: 2, reduction: 0.4 } } }
  ],
  derseAgent: [
    { id: 'pistol', name: 'Pistol', kind: 'weapon', aiWeight: 3,
      action: { type: 'special', power: 85, accuracy: 95 } },
    { id: 'scope', name: 'Scope', kind: 'tool', aiWeight: 0.6,
      action: { type: 'status', accuracy: null, effect: { type: 'aim' } } },
    { id: 'flashlight', name: 'Flashlight', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: 90, effect: { type: 'statChange', target: 'enemy', stats: { accuracy: -1 } } } },
    { id: 'knife', name: 'Knife', kind: 'weapon', aiWeight: 0.4,
      action: { type: 'physical', power: 55, accuracy: 100, priority: 1, riders: [{ type: 'bleed', chance: 0.3, percent: 6, turns: 3 }] } }
  ],
  derseArchagent: [
    { id: 'tommyGun', name: 'Tommy Gun', kind: 'weapon', aiWeight: 3,
      action: { type: 'special', power: 40, accuracy: 90, effect: { type: 'multihit', min: 2, max: 4 } } },
    { id: 'smokeGrenade', name: 'Smoke Grenade', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'partyStatChange', stats: { accuracy: -1 }, turns: 3 } } },
    { id: 'bastardSword', name: 'Bastard Sword', kind: 'weapon', aiWeight: 0,
      action: { type: 'physical', power: 140, accuracy: 85, critBonus: 1 } },
    { id: 'poisonGas', name: 'Poison Gas', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'poisonParty', percent: 6, turns: 4 } } }
  ]
};

// A bosses' kit is the item list of their current phase (battleBossData.js); bossMoveList rebuilds it on a phase change.
export function hasEnemyKit(id) {
  return Object.prototype.hasOwnProperty.call(ENEMY_ITEMS, id) || isBoss(id);
}

function kitMoves(items) {
  return items.map(item => ({
    ...item.action,
    name: item.name,
    itemId: item.id,
    kind: item.kind,
    aiWeight: item.aiWeight ?? 1,
    uses: item.uses ?? null,
    phaseLimit: item.phaseLimit ?? null
  }));
}

// The move list of a boss in phase `phaseIndex` (0 = phase 1), fresh objects per battler.
export function bossMoveList(id, phaseIndex) {
  const ids = BOSS_DEFS[id].phases[phaseIndex].items;
  return kitMoves(ids.map(itemId => BOSS_ITEMS[id].find(item => item.id === itemId)));
}

// Every item a boss has, each tagged with `bossPhase` (the first phase, 1-based, that holds it). For the debug move list and
// the enemy-moves suite; a battler's own list is the current phase (bossMoveList).
export function bossAllMoves(id) {
  if (!isBoss(id)) return null;
  const seen = new Set();
  const out = [];
  BOSS_DEFS[id].phases.forEach((phase, p) => {
    for (const itemId of phase.items) {
      if (seen.has(itemId)) continue;
      seen.add(itemId);
      const item = BOSS_ITEMS[id].find(it => it.id === itemId);
      out.push({ ...kitMoves([item])[0], bossPhase: p + 1 });
    }
  });
  return out;
}

// The move list of an item-kit enemy (fresh objects per battler). Null for an enemy without a kit.
export function enemyKitMoves(id) {
  if (isBoss(id)) return bossMoveList(id, 0);
  if (!Object.prototype.hasOwnProperty.call(ENEMY_ITEMS, id)) return null;
  return kitMoves(ENEMY_ITEMS[id]);
}
