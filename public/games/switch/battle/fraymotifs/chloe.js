// chloe.js: Chloe's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Spec: scratchpad stage2-fraymotifs.md, Part B, Chloe. Ids are kept from the pre-rebuild definitions.

const STATS = ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed', 'accuracy', 'evasion'];

// One strike by an ally who is not the caster (Resonant Rise: Nicholas's extra shot). ctx.hit only uses the caster's
// weapon, so this does the same steps with `attacker` (accuracy with Light Destroyer, crit, damage, boss cap, KO) locally.
function partnerShot(ctx, attacker, victim, mult) {
  const combat = ctx.combat;
  if (!victim || victim.hp <= 0) return 0;
  const weapon = combat.getWeapon(attacker);
  if (!weapon) return 0;
  if (!combat.checkAccuracy(attacker, victim, 100)) {
    attacker.missedThisBattle = true;
    ctx.log(`${ctx.name(attacker)}'s shot missed ${ctx.name(victim)}!`);
    return 0;
  }
  const crit = combat.checkCritical(attacker, victim);
  const raw = combat.calculateDamage(attacker, victim, { power: Math.floor(weapon.power * mult), type: weapon.type }, crit);
  const dealt = Math.max(0, Math.floor(combat.bossCap(victim, raw)));
  const before = victim.hp;
  victim.hp = Math.max(0, victim.hp - dealt);
  victim.damageTakenThisRound = (victim.damageTakenThisRound || 0) + (before - victim.hp);
  if (crit) ctx.log('Critical hit!');
  ctx.log(`Dealt ${dealt} damage to ${ctx.name(victim)}!`);
  if (before > 0 && victim.hp <= 0) {
    ctx.log(`${ctx.name(victim)} was knocked out!`);
    combat.fireKO(victim, attacker);
  }
  return dealt;
}

// Sets a battler's HP directly (Vital Variation). Keeps each living battler at 1 HP or more, and never over its max.
function setHpShare(battler, value) {
  battler.hp = Math.max(1, Math.min(battler.maxHp, Math.floor(value)));
}

export const FRAYMOTIFS = [
  {
    id: 'lush_legato',
    name: 'Lush Legato',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 0,
    targeting: 'any',
    base: 'Removes all stat changes from the chosen battler, then gives every ally those same changes for {turn:4 turns}.',
    condition: '',
    bonus: '',
    usable(ctx) { return true; },
    run(ctx) {
      const target = ctx.target;
      if (!target || target.hp <= 0) return;
      // Take the whole set off the chosen battler: every stage to 0, and its timers dropped with them.
      const taken = {};
      for (const stat of STATS) {
        const value = target.stages[stat] || 0;
        if (value) taken[stat] = value;
        target.stages[stat] = 0;
      }
      target.stageModifiers = [];
      if (!Object.keys(taken).length) {
        ctx.log(`${ctx.name(target)} had no stat changes to remove.`);
        return;
      }
      ctx.log(`${ctx.name(target)}'s stat changes were removed!`);
      // Every living ally gets that same set for 4 turns.
      for (const ally of ctx.allies) ctx.stat(ally, taken, 4);
    }
  },
  {
    id: 'rejuvenating_recitative',
    name: 'Rejuvenating Recitative',
    cost: 1000,
    partners: [],
    category: 'heal',
    priority: 0,
    targeting: 'ally',
    base: 'Chloe takes 20% of her max HP as damage (stopping at 1 HP), and the chosen ally heals {heal:50% HP}.',
    condition: 'The heal fills that ally to full HP.',
    bonus: 'That ally gets {up:DEF +2} and {up:SP.DEF +2} for {turn:4 turns}.',
    usable(ctx) { return true; },
    run(ctx) {
      const caster = ctx.caster;
      const target = ctx.target;
      ctx.selfDamage(caster, Math.floor(caster.maxHp * 0.2));
      if (!target || target.hp <= 0) return;
      ctx.heal(target, Math.floor(target.maxHp * 0.5));
      if (target.hp >= target.maxHp) {
        ctx.log('Condition met: the heal filled HP to the max!');
        ctx.stat(target, { defense: 2, specialDefense: 2 }, 4);
      }
    }
  },
  {
    id: 'vital_variation',
    name: 'Vital Variation',
    cost: 1000,
    partners: [
      'austine'
    ],
    category: 'heal',
    priority: 0,
    targeting: 'enemy',
    base: 'Pools the HP of Chloe, Austine and the target: Chloe and Austine get 25% each, and the target gets 50%, each capped at max HP.',
    condition: '',
    bonus: '',
    usable(ctx) { return true; },
    run(ctx) {
      const caster = ctx.caster;
      const enemy = ctx.target;
      const austine = ctx.allies.find((b) => b.id === 'austine');
      if (!austine || !enemy || enemy.hp <= 0) {
        ctx.log('Vital Variation needs Austine and a living enemy.');
        return;
      }
      const pool = caster.hp + austine.hp + enemy.hp;
      setHpShare(caster, pool * 0.25);
      setHpShare(austine, pool * 0.25);
      setHpShare(enemy, pool * 0.5);
      ctx.log(`HP pooled at ${pool}: ${ctx.name(caster)} ${caster.hp}, ${ctx.name(austine)} ${austine.hp}, ${ctx.name(enemy)} ${enemy.hp}.`);
    }
  },
  {
    id: 'breathless_beat',
    name: 'Breathless Beat',
    cost: 1000,
    partners: [
      'isabela'
    ],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Deals {dmg:250 damage} to the target.',
    condition: 'The target is under 50% HP after the hit.',
    bonus: 'The target gets {down:SPEED -1}, {down:ATK -1} and {down:DEF -1} for {turn:4 turns}.',
    usable(ctx) { return true; },
    run(ctx) {
      const target = ctx.target;
      if (!target || target.hp <= 0) return;
      ctx.hit(target, { flat: 250 });
      if (target.hp < target.maxHp * 0.5) {
        ctx.log('Condition met: the enemy is under half health!');
        ctx.stat(target, { speed: -1, attack: -1, defense: -1 }, 4);
      }
    }
  },
  {
    id: 'resonant_rise',
    name: 'Resonant Rise',
    cost: 1000,
    partners: [
      'nicholas'
    ],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Nicholas fires an extra shot at the target for {dmg:2x power}.',
    condition: 'The shot KOs the target.',
    bonus: 'Chloe and Nicholas each get {up:SPEED +1}, {up:ATK +1} and {up:SP.ATK +1} for {turn:4 turns}.',
    usable(ctx) { return true; },
    run(ctx) {
      const nicholas = ctx.allies.find((b) => b.id === 'nicholas');
      const target = ctx.target;
      if (!nicholas || !target || target.hp <= 0) {
        ctx.log('Resonant Rise needs Nicholas and a living enemy.');
        return;
      }
      partnerShot(ctx, nicholas, target, 2);
      if (target.hp <= 0) {
        ctx.log('Condition met: the target was KO\'d!');
        const boost = { speed: 1, attack: 1, specialAttack: 1 };
        ctx.stat(ctx.caster, boost, 4);
        ctx.stat(nicholas, boost, 4);
      }
    }
  }
];
