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
//   shield {turns, reduction}                               the user takes less damage; squad hits on its allies are redirected
//   aim                                                     the next damaging move cannot miss and is a critical hit
//   multihit {min, max}                                     2 to 5 hits (the Chicago Typewriter)
//   confuseParty {chance, turns}                            every party member becomes confused (Gaslighter)
//   ignoresEvasion / breaksBlock (move fields)              Case Closed: the target's evasion does not count; its ABJURE, AVENGE or
//                                                           Riot Act is broken first and the hit lands in full
// Riders (move.riders) apply after a damage hit that landed: { type: 'flinch', chance }.
// move.priority adds to the action's priority (Letter of the Law +1); move.critBonus raises the critical stage for that hit (Sword of Damocles).

export const ENEMY_ITEMS = {
  derseGuard: [
    { id: 'beatStick', name: 'Beat Stick', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 60, accuracy: 95, riders: [{ type: 'flinch', chance: 0.3 }] } },
    { id: 'riotAct', name: 'Riot Act', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, priority: 3, effect: { type: 'shield', turns: 2, reduction: 0.5 } } }
  ],
  derseAgent: [
    { id: 'pieceOfMind', name: 'Piece of Mind', kind: 'weapon', aiWeight: 3,
      action: { type: 'special', power: 60, accuracy: 95 } },
    { id: 'scopeCreep', name: 'Scope Creep', kind: 'tool', aiWeight: 0.6,
      action: { type: 'status', accuracy: null, effect: { type: 'statChange', target: 'self', stats: { accuracy: 1 }, turns: 4 } } },
    { id: 'lightInterrogation', name: 'Light Interrogation', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: 90, effect: { type: 'statChange', target: 'enemy', stats: { accuracy: -1 }, turns: 4 } } },
    { id: 'letterOfTheLaw', name: 'Letter of the Law', kind: 'weapon', aiWeight: 0.4,
      action: { type: 'physical', power: 55, accuracy: 100, priority: 1 } },
    { id: 'redTape', name: 'Red Tape', kind: 'tool', aiWeight: 0.5,
      action: { type: 'status', accuracy: 95, effect: { type: 'statChange', target: 'enemy', stats: { speed: -1 }, turns: 4 } } }
  ],
  derseArchagent: [
    { id: 'chicagoTypewriter', name: 'Chicago Typewriter', kind: 'weapon', aiWeight: 3,
      action: { type: 'special', power: 30, accuracy: 90, effect: { type: 'multihit', min: 2, max: 5 } } },
    { id: 'smokeAndMirrors', name: 'Smoke and Mirrors', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'partyStatChange', stats: { accuracy: -1 }, turns: 4 } } },
    { id: 'swordOfDamocles', name: 'Sword of Damocles', kind: 'weapon', aiWeight: 0,
      action: { type: 'physical', power: 80, accuracy: 85, critBonus: 1 } },
    { id: 'gaslighter', name: 'Gaslighter', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'confuseParty', chance: 1.0, turns: 4 } } },
    // Ignores the target's evasion and breaks its block (ABJURE, AVENGE, a Riot Act shield); the hit then lands in full.
    { id: 'caseClosed', name: 'Case Closed', kind: 'weapon', aiWeight: 0,
      action: { type: 'physical', power: 100, accuracy: 95, ignoresEvasion: true, breaksBlock: true } }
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
