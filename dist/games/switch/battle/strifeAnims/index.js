// index.js: the strife option animations, one per option id (ANTHEM excluded: it opens the Fraymotif menu, and Fraymotifs have
// their own animations in battle/fraymotifAnims/). Each plays before the option's result shows (damage numbers, the HP vial,
// the stat raise / lower effect), from the acting battler (.player-sprite) to its target (.enemy-sprite), 1 vs 1 or squad.
//
// Entry points: playStrifeAnimation(ui, id, info, done) and stopStrifeFx(ui). `info` describes what happened (strifeAnimInfo):
// { didHit, hits, heavy, failed, fromName, choiceName, potion, counter }. `done({ cancelled })` runs exactly once.

import { runStrifeAnim, stopStrifeFx } from './shared.js';
import { AGGRIEVE, CHAIN_SMASH, ASSAULT, ASSAIL, ANNIHILATE, ADJUDGE } from './attacks.js';
import { AGGRESS, ACCOST, ABUSE, AVOID, ALIGN, ANALYZE, AMELIORATE, ANTAGONIZE, APOLOGIZE, ABSTAIN, ACCUSE, AFFLICT } from './status.js';
import { AVENGE, AVENGE_COUNTER, ABJURE, APPARATE, ABSCOND, ALTERNATE, ALCHEMIZE } from './utility.js';
import { WEAPON_DATABASE } from '../battleCombatData.js';

export const STRIFE_ANIMATIONS = {
  aggrieve: AGGRIEVE,
  alternate: ALTERNATE,
  antagonize: ANTAGONIZE,
  abuse: ABUSE,
  avenge: AVENGE,
  aggress: AGGRESS,
  accost: ACCOST,
  assail: ASSAIL,
  apparate: APPARATE,
  align: ALIGN,
  accuse: ACCUSE,
  afflict: AFFLICT,
  annihilate: ANNIHILATE,
  ameliorate: AMELIORATE,
  avoid: AVOID,
  adjudge: ADJUDGE,
  abstain: ABSTAIN,
  apologize: APOLOGIZE,
  abscond: ABSCOND,
  abjure: ABJURE,
  alchemize: ALCHEMIZE,
  analyze: ANALYZE,
  assault: ASSAULT
};

// Variants picked by what happened: an AGGRIEVE tripled by the ball and chain's wind-up smashes; AVENGE's counter is its own cut.
export function resolveStrifeAnimation(id, info = {}) {
  if (id === 'aggrieve' && info.heavy) return CHAIN_SMASH;
  if (id === 'avenge' && info.counter) return AVENGE_COUNTER;
  return STRIFE_ANIMATIONS[id] || null;
}

export function playStrifeAnimation(ui, id, info, done) {
  return runStrifeAnim(ui, id, resolveStrifeAnimation(id, info || {}), info || {}, done);
}

export { stopStrifeFx };

// What the animation needs to know from before the action (the action changes these): a wound-up ball and chain, the weapon.
export function strifeAnimBefore(player) {
  const fx = (player && player.statusEffects) || {};
  return { wound: fx.windUp?.phase === 'ready', weapon: player && player.weapon };
}

// The info for playStrifeAnimation from the action's result and the `before` snapshot.
export function strifeAnimInfo(action, player, result, before = {}) {
  const didHit = !(result && result.messages && result.messages.some((m) => m.includes('missed')));
  const info = { didHit, hits: result && result.hits, failed: !!(result && result.blockFailed), crit: !!(result && result.critical) };
  if (before.wound && result && result.damage > 0) info.heavy = true;
  if (action === 'alternate') {
    info.fromName = WEAPON_DATABASE[before.weapon]?.name || '';
    info.choiceName = WEAPON_DATABASE[player && player.weapon]?.name || '';
  }
  return info;
}
