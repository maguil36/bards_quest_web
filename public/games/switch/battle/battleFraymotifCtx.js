// battleFraymotifCtx.js: the ctx object every fraymotif runner (battle/fraymotifs/*.js run(ctx)) receives, and its helpers.
// The API is documented for the character builders in battle/fraymotifs/README.md. Built per cast by
// FraymotifExecutor (battleCombatFrayMotif.js) through createFraymotifCtx.
import { WEAPON_DATABASE } from './battleCombatData.js';
import { pickEnemyMoveIndex } from './battleAI.js';
import { chooseAllyTarget } from './battleSquad.js';
import { battlerName } from './battleNames.js';

// Stat names a runner may use in stat(): short keys and the engine's own stage names, lowercase, letters only.
const STAT_KEYS = {
  atk: 'attack', attack: 'attack',
  def: 'defense', defense: 'defense',
  spatk: 'specialAttack', specialattack: 'specialAttack',
  spdef: 'specialDefense', specialdefense: 'specialDefense',
  speed: 'speed', spd: 'speed',
  acc: 'accuracy', accuracy: 'accuracy',
  eva: 'evasion', evasion: 'evasion'
};

// Maps { atk: -1, spAtk: 2, ... } to engine stage names. Unknown keys throw, so a typo never fails silently.
export function toStageChanges(changes) {
  const out = {};
  for (const [key, value] of Object.entries(changes || {})) {
    const stat = STAT_KEYS[String(key).toLowerCase().replace(/[^a-z]/g, '')];
    if (!stat) throw new Error(`fraymotif stat '${key}' is not a stat`);
    out[stat] = (out[stat] || 0) + value;
  }
  return out;
}

// The damage power and type of a hit. `weaponHit` is true when the power comes from the weapon (mult, or type 'weapon'):
// those hits roll accuracy with Light Destroyer's halving; fixed and flat hits do not.
function powerOf(caster, opts) {
  if (opts.flat !== undefined) return { flat: Math.floor(opts.flat), weaponHit: false, type: 'physical' };
  const weapon = WEAPON_DATABASE[caster.weapon] || null;
  if (opts.fixedPower !== undefined) {
    return { power: opts.fixedPower, weaponHit: false, type: opts.type && opts.type !== 'weapon' ? opts.type : 'physical' };
  }
  const base = weapon ? weapon.power : 50;
  const mult = opts.mult !== undefined ? opts.mult : 1;
  const weaponType = weapon && weapon.type ? weapon.type : 'physical';
  const type = opts.type && opts.type !== 'weapon' ? opts.type : weaponType;
  return { power: Math.floor(base * mult), weaponHit: true, type };
}

export function createFraymotifCtx(combat, caster, { target = null, targets = null, allies = null, enemies = null, picks = null } = {}) {
  const hitResults = [];
  const acc = { damage: 0, healed: 0, hitResults, statChanges: {} };
  const ctx = {
    caster,
    target: target || (targets && targets[0]) || null,
    targets: targets || (target ? [target] : []),
    allies: allies || combat.livingAllies(),
    enemies: enemies || combat.livingEnemies(),
    combat,
    isSquad: !!combat.isSquad,
    picks: picks || {},
    fraymotif: null
  };

  ctx.log = (msg) => combat.addLog(msg);

  // Accuracy, crit and damage of one strike (see battleFraymotifCtx header). Returns damage dealt (0 on a miss).
  ctx.hit = (victim, opts = {}) => {
    if (!victim || victim.hp <= 0) return 0;
    const name = battlerName(victim);
    const power = powerOf(caster, opts);
    // Flat damage is exact HP with no formula; it still rolls accuracy unless alwaysHit.
    const landed = opts.alwaysHit || checkHit(combat, caster, victim, power, opts);
    if (!landed) {
      caster.missedThisBattle = true;
      hitResults.push({ hit: false, damage: 0, crit: false });
      ctx.log(`${battlerName(caster)}'s attack missed ${name}!`);
      return 0;
    }

    let dealt;
    let crit = false;
    if (power.flat !== undefined) {
      dealt = power.flat;
    } else {
      crit = !!opts.alwaysCrit || combat.checkCritical(caster, victim);
      // lowerDefense: the hit uses whichever of the target's DEF / SP.DEF is lower (and the matching attack stat).
      const type = opts.lowerDefense ? (victim.defense <= victim.specialDefense ? 'physical' : 'special') : power.type;
      let damage = combat.calculateDamage(caster, victim, {
        power: power.power, type, ignoresPositiveDefense: !!opts.ignoreRaised
      }, crit);
      if (opts.damageMult !== undefined) damage = Math.max(1, Math.floor(damage * opts.damageMult));
      dealt = combat.bossCap(victim, damage);
    }
    dealt = Math.max(0, Math.floor(dealt));
    const before = victim.hp;
    victim.hp = Math.max(0, victim.hp - dealt);
    victim.damageTakenThisRound = (victim.damageTakenThisRound || 0) + (before - victim.hp);
    acc.damage += dealt;
    hitResults.push({ hit: true, damage: dealt, crit });
    if (crit) ctx.log('Critical hit!');
    ctx.log(`Dealt ${dealt} damage to ${name}!`);
    if (before > 0 && victim.hp <= 0) {
      ctx.log(`${name} was knocked out!`);
      combat.fireKO(victim, caster);
    }
    return dealt;
  };

  // A stat change through the engine's changeStats (caps at +-6, Tactician's raise bonus, Bloodborne's protection).
  ctx.stat = (battler, changes, turns = 4) => {
    if (!battler || battler.hp <= 0) return [];
    const stages = toStageChanges(changes);
    const msgs = combat.changeStats(battler, stages, null, turns);
    msgs.forEach((m) => ctx.log(m));
    if (battler === combat.enemy) Object.assign(acc.statChanges, stages);
    return msgs;
  };

  ctx.heal = (battler, amount) => {
    if (!battler || battler.hp <= 0) return 0;
    const before = battler.hp;
    battler.hp = Math.min(battler.maxHp, battler.hp + Math.max(0, Math.floor(amount)));
    const healed = battler.hp - before;
    acc.healed += healed;
    ctx.log(`${battlerName(battler)} recovered ${healed} HP!`);
    return healed;
  };

  ctx.flinch = (battler) => {
    if (!battler || battler.actedThisRound || battler.hp <= 0) return false;
    battler.flinched = true;
    ctx.log(`${battlerName(battler)} flinched!`);
    return true;
  };

  ctx.confuse = (battler, turns = 3) => {
    if (!battler || battler.hp <= 0) return [];
    const msgs = combat.applyConfusion(battler, turns);
    msgs.forEach((m) => ctx.log(m));
    return msgs;
  };

  // Damage to the battler itself. Without canKO it stops at 1 HP.
  ctx.selfDamage = (battler, amount, { canKO = false } = {}) => {
    if (!battler || battler.hp <= 0) return 0;
    const before = battler.hp;
    const floor = canKO ? 0 : 1;
    battler.hp = Math.max(Math.min(floor, before), before - Math.max(0, Math.floor(amount)));
    const dealt = before - battler.hp;
    ctx.log(`${battlerName(battler)} lost ${dealt} HP!`);
    if (before > 0 && battler.hp <= 0) combat.fireKO(battler, null);
    return dealt;
  };

  // The deterministic estimate: the formula with no crit and the mean random factor. opts: { mult, weaponId, fixedPower,
  // type, move (an enemy move: its power and type), ignoreRaised, lowerDefense }.
  ctx.expectedDamage = (attacker, defender, opts = {}) => {
    if (!attacker || !defender) return 0;
    let power, type;
    if (opts.move) {
      power = opts.move.power || 0;
      type = opts.move.type === 'physical' ? 'physical' : 'special';
    } else if (opts.fixedPower !== undefined) {
      power = opts.fixedPower;
      type = opts.type || 'physical';
    } else {
      const weapon = WEAPON_DATABASE[opts.weaponId || attacker.weapon] || null;
      power = Math.floor((weapon ? weapon.power : 50) * (opts.mult !== undefined ? opts.mult : 1));
      type = opts.type && opts.type !== 'weapon' ? opts.type : (weapon && weapon.type) || 'physical';
    }
    const resolved = opts.lowerDefense ? (defender.defense <= defender.specialDefense ? 'physical' : 'special') : type;
    const dmg = combat.calculateDamage(attacker, defender, { power, type: resolved, ignoresPositiveDefense: !!opts.ignoreRaised }, false, true);
    return combat.bossCap(defender, dmg);
  };

  // Every enemy picks its move and target now and keeps them for the round (bosses keep their own rules).
  ctx.planEnemyMoves = () => {
    for (const enemy of combat.livingEnemies()) {
      if (combat.isBossBattler && combat.isBossBattler(enemy)) continue;
      const pool = combat.enemyTargetPool();
      const target = chooseAllyTarget(pool);
      if (!target) continue;
      enemy.lockedTarget = target;
      delete enemy.plannedMoveIndex;
      const index = pickEnemyMoveIndex(enemy, target);
      if (index >= 0) enemy.plannedMoveIndex = index;
    }
  };

  // The expected damage of an enemy's planned move (0 for a status move or none planned).
  ctx.plannedDamage = (enemy) => {
    const move = enemy && enemy.moves ? enemy.moves[enemy.plannedMoveIndex] : null;
    if (!move || move.type === 'status' || !(move.power > 0)) return 0;
    const target = enemy.lockedTarget && enemy.lockedTarget.hp > 0 ? enemy.lockedTarget : combat.livingAllies()[0];
    return ctx.expectedDamage(enemy, target, { move });
  };

  // Round hooks (see battleCombatRoundHooks.js). opts.turns: how many rounds it stays (default: this round).
  ctx.onRoundEnd = (fn, opts) => combat.addRoundHook('roundEnd', fn, opts);
  ctx.onAllyHit = (fn, opts) => combat.addRoundHook('allyHit', fn, opts);
  ctx.onAllyAttack = (fn, opts) => combat.addRoundHook('allyAttack', fn, opts);
  ctx.onKO = (fn, opts) => combat.addRoundHook('ko', fn, opts);
  ctx.onTurnStart = (battler, fn, turns = 1) => combat.addRoundHook('turnStart', fn, { turns, battler });

  ctx.enemySlot = (battler) => combat.enemies.indexOf(battler);
  ctx.lastAction = (battler) => (combat.lastActions && combat.lastActions.get(battler)) || null;
  ctx.previousRoundSnapshot = (battler) => combat.previousSnapshot(battler);
  ctx.name = battlerName;

  // Summary read by the executor after run(ctx).
  ctx.summary = () => ({
    damage: acc.damage, hits: hitResults.length, hitResults,
    healAmount: acc.healed || undefined,
    statChanges: Object.keys(acc.statChanges).length ? acc.statChanges : undefined
  });
  return ctx;
}

// Whether a strike lands. Weapon-power hits use the engine's accuracy roll (Light Destroyer halves it for Nicholas).
function checkHit(combat, caster, victim, power, opts) {
  return combat.checkAccuracy(caster, victim, 100, {
    ignoreAbility: !power.weaponHit, ignoreEvasion: !!opts.ignoreEvasion
  });
}
