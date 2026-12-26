// alexis.js: Alexis's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// All five are solo. Numbers and text follow the stage 2 spec (Part B, Alexis).
import { WEAPON_DATABASE } from '../battleCombatData.js';

// Vengeful Vibrato: every enemy hit on the caster this round is reduced by 50. It does not stack with AVENGE: while AVENGE
// still has block left, AVENGE absorbs and this does nothing more. The ctx has no damage-reduction hook, so this wraps
// combat.absorbWithAvenge (the step every enemy damage move on the player goes through, battleCombatBlocks.js) for the round
// and removes the wrapper again at round end.
const VENGEFUL_REDUCTION = 50;

function installVengefulShield(ctx, caster) {
  const combat = ctx.combat;
  const original = combat.absorbWithAvenge;
  const shield = function (defender, damage, results) {
    const avengeUp = defender?.statusEffects?.avenge?.remaining > 0;
    if (defender !== caster || damage <= 0 || avengeUp) return original.call(this, defender, damage, results);
    const cut = Math.min(VENGEFUL_REDUCTION, damage);
    ctx.log(`Vengeful Vibrato cut ${cut} damage!`);
    return original.call(this, defender, damage - cut, results);
  };
  combat.absorbWithAvenge = shield;
  ctx.onRoundEnd(() => {
    if (combat.absorbWithAvenge === shield) delete combat.absorbWithAvenge;
  });
}

export const FRAYMOTIFS = [
  {
    id: 'fury_fugue',
    name: 'Fury Fugue',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 0,
    targeting: 'none',
    base: 'Confuses every enemy, gives each {up:ATK +1} for {turn:4 turns}, then hits each for {dmg:0.5x power}. Alexis gets {up:ATK +2} for {turn:4 turns}.',
    condition: 'The hits total {dmg:500 damage} or more.',
    bonus: 'Every enemy gets {down:DEF -1} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      // Opportunist does not fire for this cast: Alexis's ATK +2 below is the whole gain.
      ctx.combat.opportunistUsed = true;

      const foes = ctx.combat.livingEnemies();
      for (const enemy of foes) {
        ctx.confuse(enemy);
        ctx.stat(enemy, { atk: 1 });
      }
      let total = 0;
      for (const enemy of foes) total += ctx.hit(enemy, { mult: 0.5 });

      ctx.stat(ctx.caster, { atk: 2 });

      if (total >= 500) {
        ctx.log(`Condition met: ${total} damage!`);
        for (const enemy of ctx.combat.livingEnemies()) ctx.stat(enemy, { def: -1 });
      }
      return {};
    }
  },
  {
    id: 'tempest_tonic',
    name: 'Tempest Tonic',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 3,
    targeting: 'none',
    base: 'Alexis gets {up:EVASION +2} for {turn:4 turns}. Until round end, each enemy whose attack on her misses takes a {dmg:1.5x power} counter that always hits.',
    condition: 'The counters total {dmg:500 damage} or more by round end.',
    bonus: 'Alexis gets {up:SPEED +2} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      const me = ctx.caster;
      ctx.stat(me, { eva: 2 });

      let countered = 0;
      ctx.onAllyHit((ally, enemy, damage, missed) => {
        if (ally !== me || !missed) return;
        countered += ctx.hit(enemy, { mult: 1.5, alwaysHit: true });
      });

      ctx.onRoundEnd(() => {
        if (countered < 500) return;
        ctx.log(`Condition met: counters total ${countered}!`);
        ctx.stat(me, { speed: 2 });
      });
      return {};
    }
  },
  {
    id: 'vengeful_vibrato',
    name: 'Vengeful Vibrato',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 3,
    targeting: 'none',
    base: 'Each enemy hit on Alexis this round deals {dmg:50 less damage}, not stacking with AVENGE. Each enemy that attacks her takes a {dmg:1x power} counter that always hits.',
    condition: 'The counters total {dmg:500 damage} or more.',
    bonus: 'The enemy whose counter crossed 500 immediately takes a {dmg:2x power} hit.',
    usable() { return true; },
    run(ctx) {
      const me = ctx.caster;
      installVengefulShield(ctx, me);

      let total = 0;
      let crossed = false;
      ctx.onAllyHit((ally, enemy) => {
        if (ally !== me) return;
        total += ctx.hit(enemy, { mult: 1, alwaysHit: true });
        if (!crossed && total >= 500) {
          crossed = true;
          ctx.log(`Condition met: counters total ${total}!`);
          ctx.hit(enemy, { mult: 2 });
        }
      });
      return {};
    }
  },
  {
    id: 'raucous_ritardando',
    name: 'Raucous Ritardando',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 0,
    targeting: 'enemy',
    base: 'Hits the chosen enemy for {dmg:2x power} and gives it {down:DEF -1} for {turn:4 turns}.',
    condition: 'That hit deals {dmg:500 damage} or more.',
    bonus: 'Each other enemy takes {dmg:1x power}, then every enemy gets {down:ACCURACY -1}, {down:ATK -1} and {down:SP.ATK -1} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      const target = ctx.target;
      const dealt = ctx.hit(target, { mult: 2 });
      ctx.stat(target, { def: -1 });

      if (dealt < 500) return {};
      ctx.log('Condition met: 500+ damage!');
      for (const enemy of ctx.combat.livingEnemies()) {
        if (enemy !== target) ctx.hit(enemy, { mult: 1 });
      }
      for (const enemy of ctx.combat.livingEnemies()) {
        ctx.stat(enemy, { acc: -1, atk: -1, spatk: -1 });
      }
      return {};
    }
  },
  {
    id: 'discordant_crescendo',
    name: 'Discordant Crescendo',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 0,
    targeting: 'none',
    base: 'Alexis makes one hit for each weapon in her strife deck, each on a random enemy for {dmg:1x power} of that weapon.',
    condition: 'The total damage is {dmg:1000 damage} or more.',
    bonus: 'Alexis gets {up:+1 to every stat} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      const me = ctx.caster;
      const deck = me.weaponDeck && me.weaponDeck.length ? me.weaponDeck : [me.weapon];
      let total = 0;
      for (const id of deck) {
        const weapon = WEAPON_DATABASE[id];
        const foes = ctx.combat.livingEnemies();
        if (!weapon || !foes.length) continue;
        const foe = foes[Math.floor(Math.random() * foes.length)];
        ctx.log(`${weapon.name} strikes ${ctx.name(foe)}!`);
        total += ctx.hit(foe, {
          fixedPower: weapon.power,
          type: weapon.type === 'special' ? 'special' : 'physical'
        });
      }

      if (total >= 1000) {
        ctx.log(`Condition met: ${total} damage!`);
        ctx.stat(me, { atk: 1, def: 1, spatk: 1, spdef: 1, speed: 1, acc: 1 });
      }
      return {};
    }
  }
];
