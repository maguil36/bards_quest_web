// battleSquad.js: the pure rules of a party / squad battle (up to 4 allies against up to 4 enemies): who joins, which
// actions need a target, how an enemy picks which ally to hit, and the HP scaling of the extra enemies.
// No combat-system or DOM state here, so the headless balance sim (tools/switch-test/lib/squadSim.mjs) shares it.

export const MAX_SIDE = 4;            // allies and enemies, each
export const JOIN_RADIUS_TILES = 6;   // a follower this close (same floor) joins the fight

// HP multiplier of every enemy in a squad fight (the map guard too), by how many enemies fight. A lone guard keeps its base
// HP (1 vs 1 balance is untouched). Tuned with the headless sim (tools/switch-test/lib/squadSim.mjs, docs/game-switch-battle-core.md,
// "Squads"): a lone character must still win the squads they can reach, a team wins easily.
export const SQUAD_HP_SCALE = { 1: 1, 2: 0.6, 3: 0.3, 4: 0.25 };

// Strife options that act on the user (or open a menu) and so never ask for a target.
export const SELF_STRIFE_IDS = ['abjure', 'avenge', 'apparate', 'abscond', 'abstain', 'ameliorate', 'avoid', 'aggress', 'accuse',
  'analyze', 'align', 'alternate', 'alchemize', 'anthem'];
// Fraymotif effect types that only change the caster.
const SELF_FRAYMOTIF_TYPES = ['statBoost', 'defenseDouble', 'regeneration', 'heal', 'doubleStages', 'priorityBoost',
  'temporaryAccuracyCrit', 'alternateStatCalculation', 'animalCompanion'];

export function strifeNeedsTarget(actionId) {
  return !SELF_STRIFE_IDS.includes(actionId);
}

export function fraymotifNeedsTarget(ability) {
  const effect = (ability && ability.effect) || {};
  if (effect.target === 'self') return false;
  return !SELF_FRAYMOTIF_TYPES.includes(effect.type) || effect.target === 'enemy';
}

// Followers that join an encounter: the ids of party members in mode 'follow', on the player's floor, within
// JOIN_RADIUS_TILES of the player, in party (join) order, at most MAX_SIDE - 1. `game` provides gameState, npcs, player,
// tileSize, currentFloor and getFloorAt (the map game object).
export function pickBattleAllies(game) {
  const gs = game && game.gameState;
  if (!gs || !gs.partyIds || !game.player) return [];
  const t = game.tileSize || 32;
  const px = game.player.x + (game.player.width || t) / 2;
  const py = game.player.y + (game.player.height || t) / 2;
  const ids = [];
  for (const id of gs.partyIds()) {
    if (id === gs.currentCharacter || gs.partyMode(id) !== 'follow') continue;
    const npc = (game.npcs || []).find(n => n.id === id);
    if (!npc || !npc.position) continue;
    const floor = game.getFloorAt(npc.position.x + t / 2, npc.position.y + t / 2);
    if (floor !== game.currentFloor) continue;
    const dist = Math.hypot(npc.position.x + t / 2 - px, npc.position.y + t / 2 - py) / t;
    if (dist > JOIN_RADIUS_TILES) continue;
    const saved = gs.characters && gs.characters[id] && gs.characters[id].currentHp;
    if (saved !== undefined && saved <= 0) continue;
    ids.push(id);
    if (ids.length >= MAX_SIDE - 1) break;
  }
  return ids;
}

// Which living ally an enemy attacks: weighted toward the ones low on HP (weight 1 at full HP up to 4 at 0).
export function chooseAllyTarget(allies, rng = Math.random) {
  const living = allies.filter(a => a.hp > 0);
  if (living.length === 0) return null;
  if (living.length === 1) return living[0];
  const weights = living.map(a => 1 + 3 * (1 - Math.max(0, Math.min(1, a.hp / a.maxHp))));
  let roll = rng() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < living.length; i++) {
    roll -= weights[i];
    if (roll < 0) return living[i];
  }
  return living[living.length - 1];
}

// A random living battler (the retarget when the chosen target fainted before the action resolved).
export function randomLiving(list, rng = Math.random) {
  const living = list.filter(b => b.hp > 0);
  return living.length ? living[Math.floor(rng() * living.length)] : null;
}

// Enemy data (the combatant-data shape: health, maxHealth, ...) for a whole fight: `types[0]` is the map guard, the rest its
// squad (at most MAX_SIDE in all; unknown types are dropped). Every enemy's HP is scaled by SQUAD_HP_SCALE for the fight's size.
// `squadScale` is the guard's `squadHp` (floor data) and applies to the squad members only; `leaderScale` is its
// `leaderHp` and applies to the guard (the first entry). `getData(type)` is getCombatantData.
export function squadFightData(types, getData, squadScale = 1, leaderScale = 1) {
  const datas = (types || []).slice(0, MAX_SIDE).map(type => getData(type)).filter(Boolean);
  const count = SQUAD_HP_SCALE[datas.length] ?? 1;
  return datas.map((base, i) => {
    const own = i === 0 ? leaderScale : squadScale;
    const maxHealth = Math.round(base.maxHealth * count * (own > 0 ? own : 1));
    return { ...base, health: maxHealth, maxHealth };
  });
}

// Two guards of one type are "DerseGuard A" and "DerseGuard B" in the log and on the cards.
export function nameDuplicates(enemies) {
  const counts = {};
  enemies.forEach(e => { counts[e.id] = (counts[e.id] || 0) + 1; });
  const seen = {};
  enemies.forEach((e) => {
    if (counts[e.id] < 2) return;
    seen[e.id] = (seen[e.id] || 0) + 1;
    e.name = `${e.name} ${String.fromCharCode(64 + seen[e.id])}`;
  });
}
