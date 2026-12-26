// nicholas.js: Nicholas's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Rebuilt on the ctx API. Definitions from the stage 2 spec (Part B, Nicholas), agreed with docs/game-switch-balance-sheet.md.

export const FRAYMOTIFS = [
  {
    id: 'blinding_bolero',
    name: 'Blinding Bolero',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 2,
    targeting: 'none',
    base: 'Every enemy gets {down:ACCURACY -2} for {turn:4 turns}.',
    condition: 'Nicholas is faster than every enemy.',
    bonus: 'Every enemy {status:flinches}.',
    usable(ctx) { return true; },
    run(ctx) {
      const caster = ctx.caster;
      const foes = ctx.combat.livingEnemies();
      const fastest = foes.every((e) => ctx.combat.getEffectiveSpeed(caster) > ctx.combat.getEffectiveSpeed(e));
      for (const enemy of foes) ctx.stat(enemy, { acc: -2 }, 4);
      if (fastest && foes.length) {
        ctx.log('Condition met: Nicholas is faster than every enemy!');
        for (const enemy of foes) ctx.flinch(enemy);
      }
    }
  },
  {
    id: 'lucid_lament',
    name: 'Lucid Lament',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 3,
    targeting: 'enemy',
    base: 'Hits the target for {dmg:1x power} that always hits and always crits.',
    condition: 'Nicholas has missed at least once this battle.',
    bonus: 'The hit does {dmg:double damage}.',
    usable(ctx) { return true; },
    run(ctx) {
      const missed = ctx.caster.missedThisBattle === true;
      if (missed) ctx.log('Condition met: Nicholas has missed this battle, so the hit does x2 damage!');
      ctx.hit(ctx.target, { mult: 1, alwaysHit: true, alwaysCrit: true, damageMult: missed ? 2 : 1 });
    }
  },
  {
    id: 'radiant_rhapsody',
    name: 'Radiant Rhapsody',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'none',
    base: 'Every enemy takes {dmg:0.5x power}, and Nicholas gets {up:SP.ATK +2} for {turn:4 turns}.',
    condition: 'Each enemy Nicholas is faster than takes {dmg:1x power} instead.',
    bonus: '',
    usable(ctx) { return true; },
    run(ctx) {
      const caster = ctx.caster;
      for (const enemy of ctx.combat.livingEnemies()) {
        const faster = ctx.combat.getEffectiveSpeed(caster) > ctx.combat.getEffectiveSpeed(enemy);
        if (faster) ctx.log(`Condition met: Nicholas is faster than ${ctx.name(enemy)}, so it takes 1x!`);
        ctx.hit(enemy, { mult: faster ? 1 : 0.5 });
      }
      ctx.stat(caster, { spatk: 2 }, 4);
    }
  },
  {
    id: 'solar_sforzando',
    name: 'Solar Sforzando',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Hits the target for {dmg:400 power} that always hits. Nicholas must recharge and loses his next turn.',
    condition: 'The target is KO\'d before it acts this round.',
    bonus: 'Nicholas does not have to recharge.',
    usable(ctx) { return true; },
    run(ctx) {
      const target = ctx.target;
      const targetActed = !!(target && target.actedThisRound);
      const dealt = ctx.hit(target, { fixedPower: 400, type: 'special', alwaysHit: true });
      const koBeforeActing = dealt > 0 && target.hp <= 0 && !targetActed;
      if (koBeforeActing) {
        ctx.log('Condition met: the target was KO\'d before it acted, so Nicholas does not have to recharge!');
        return;
      }
      ctx.caster.statusEffects = ctx.caster.statusEffects || {};
      ctx.caster.statusEffects.recharge = true;
      ctx.log(`${ctx.name(ctx.caster)} must recharge next turn.`);
    }
  },
  {
    id: 'flare_fugue',
    name: 'Flare Fugue',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'none',
    base: 'Fires ten shots for {dmg:0.3x power} each, each at a random enemy with its own accuracy roll.',
    condition: 'All ten shots hit.',
    bonus: 'Every enemy that was hit gets {down:ACCURACY -1} for {turn:4 turns}.',
    usable(ctx) { return true; },
    run(ctx) {
      const hitEnemies = new Set();
      let allLanded = true;
      for (let shot = 0; shot < 10; shot += 1) {
        const pool = ctx.combat.livingEnemies();
        if (!pool.length) { allLanded = false; break; }
        const victim = pool[Math.floor(Math.random() * pool.length)];
        ctx.hit(victim, { mult: 0.3 });
        const last = ctx.summary().hitResults.at(-1);
        if (last && last.hit) hitEnemies.add(victim);
        else allLanded = false;
      }
      if (allLanded && hitEnemies.size) {
        ctx.log('Condition met: all 10 shots landed!');
        for (const enemy of hitEnemies) ctx.stat(enemy, { acc: -1 }, 4);
      }
    }
  }
];
