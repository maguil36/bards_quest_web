// opal.js: Opal's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Every entry is solo. Spatial Sonata's anchor and holder state lives in a WeakMap here (the engine has no slot for it).

// Caster -> the token of their live Spatial Sonata. A new Sonata supersedes the old one's transfer hook.
const sonataTokens = new WeakMap();

export const FRAYMOTIFS = [
  {
    id: 'celestial_cadenza',
    name: 'Celestial Cadenza',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 0,
    targeting: 'ordered3',
    base: 'Hits the three picked enemies in order for {dmg:1.5x power}, {dmg:1x power} and {dmg:0.5x power}.',
    condition: '',
    bonus: '',
    usable() { return true; },
    run(ctx) {
      // With one enemy left the pick is a single target; the three hits all go to it.
      const picks = ctx.targets.length ? ctx.targets : [ctx.target];
      [1.5, 1, 0.5].forEach((mult, i) => {
        const victim = picks[Math.min(i, picks.length - 1)];
        if (!victim || victim.hp <= 0) {
          ctx.log('The target is already down, so the hit is lost.');
          return;
        }
        ctx.hit(victim, { mult });
      });
    }
  },
  {
    id: 'spatial_sonata',
    name: 'Spatial Sonata',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 3,
    targeting: 'enemy',
    base: 'Opal\'s DEF and SP.DEF are doubled for {turn:5 turns}, and the target becomes the anchor.',
    condition: 'Another ally attacks the anchor enemy.',
    bonus: 'The doubling moves to that ally with the turns it has left.',
    usable() { return true; },
    run(ctx) {
      const caster = ctx.caster;
      const anchor = ctx.target;
      const token = {};
      sonataTokens.set(caster, token);
      let holder = caster;
      caster.statusEffects.defenseDouble = { multiplier: 2, turnsRemaining: 5 };
      ctx.log(`${ctx.name(caster)}'s defenses doubled while the Sonata is anchored on ${ctx.name(anchor)}!`);

      // Lasts 5 round ends. The doubling itself is the defenseDouble status, which the end-of-turn tick counts down.
      ctx.onAllyAttack((ally, enemy) => {
        if (sonataTokens.get(caster) !== token) return;
        if (enemy !== anchor || ally === holder || anchor.hp <= 0 || ally.hp <= 0) return;
        const status = holder.statusEffects.defenseDouble;
        if (!status || status.turnsRemaining <= 0) return;
        delete holder.statusEffects.defenseDouble;
        ally.statusEffects.defenseDouble = { multiplier: 2, turnsRemaining: status.turnsRemaining };
        ctx.log(`Condition met: ${ctx.name(ally)} attacked ${ctx.name(anchor)}! The Sonata moves to ${ctx.name(ally)}.`);
        holder = ally;
      }, { turns: 5 });
    }
  },
  {
    id: 'vortex_valse',
    name: 'Vortex Valse',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Hits the target for {dmg:100 power} special, and it gets {status:Vortex} for {turn:4 turns}, losing 6% max HP each round.',
    condition: 'Another enemy still has a Vortex running.',
    bonus: 'The target\'s Vortex lasts as long as that one.',
    usable() { return true; },
    run(ctx) {
      const target = ctx.target;
      const dealt = ctx.hit(target, { fixedPower: 100, type: 'special' });
      if (dealt <= 0 || target.hp <= 0) return;

      // A Vortex still lasting on another living enemy (read before this one is set).
      const running = ctx.combat.enemies
        .filter(e => e !== target && e.hp > 0 && e.statusEffects.residualDamage && e.statusEffects.residualDamage.turnsRemaining > 0)
        .map(e => e.statusEffects.residualDamage.turnsRemaining);
      const remaining = running.length ? Math.max(...running) : 0;

      target.statusEffects.residualDamage = { damagePerTurn: 0.06, turnsRemaining: 4 };
      ctx.log(`${ctx.name(target)} fell into the Vortex!`);
      if (remaining > 0) {
        target.statusEffects.residualDamage = { damagePerTurn: 0.06, turnsRemaining: remaining };
        ctx.log(`Condition met: the Vortex lasts! ${ctx.name(target)} is pulled in for ${remaining} turns.`);
      }
    }
  },
  {
    id: 'quantum_quasi',
    name: 'Quantum Quasi',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 1,
    targeting: 'enemy',
    base: 'Hits the target for {dmg:1.5x power} using the lower of its DEF and SP.DEF, and it gets {down:ATK -1} and {down:DEF -1} for {turn:4 turns}.',
    condition: 'It deals {dmg:400 damage} or more.',
    bonus: 'The same strike hits a second random enemy, or the same enemy in a 1v1.',
    usable() { return true; },
    run(ctx) {
      const target = ctx.target;
      const dealt = ctx.hit(target, { mult: 1.5, lowerDefense: true });
      if (dealt > 0) ctx.stat(target, { atk: -1, def: -1 }, 4);
      if (dealt < 400) return;

      const others = ctx.combat.livingEnemies().filter(e => e !== target);
      const second = others.length ? others[Math.floor(Math.random() * others.length)] : target;
      ctx.log(`Condition met: ${dealt} damage! The strike hits again.`);
      ctx.hit(second, { mult: 1.5, lowerDefense: true });
    }
  },
  {
    id: 'cosmic_canon',
    name: 'Cosmic Canon',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'blast',
    base: 'Deals {dmg:300 damage} to the target. Enemies one slot away take {dmg:100 damage}, two slots away take {dmg:50 damage}, and farther enemies take nothing.',
    condition: '',
    bonus: '',
    usable() { return true; },
    run(ctx) {
      const main = ctx.target;
      ctx.hit(main, { flat: 300 });
      const mainSlot = ctx.enemySlot(main);
      if (mainSlot < 0) return;
      ctx.combat.enemies.forEach((enemy, slot) => {
        if (enemy === main || enemy.hp <= 0) return;
        const distance = Math.abs(slot - mainSlot);
        const damage = distance === 1 ? 100 : distance === 2 ? 50 : 0;
        if (damage) ctx.hit(enemy, { flat: damage });
      });
    }
  }
];
