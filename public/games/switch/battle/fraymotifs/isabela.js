// isabela.js: Isabela's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Definitions: docs/game-switch-balance-sheet.md and the stage 2 spec (Part B, Isabela).
import { createFraymotifCtx } from '../battleFraymotifCtx.js';
import { addTimedStage, statLabel } from '../battleCombatShared.js';
import { POTIONS } from '../../map/mapGrist.js';

const isAlive = (b) => !!b && b.hp > 0;
const isFull = (b) => !!b && b.hp >= b.maxHp;
const findAlly = (ctx, id) => ctx.allies.find((b) => b.id === id && isAlive(b)) || null;

// A cast by another battler (a partner, or an ally in Bloodborne Ballad): the same hit rules as the caster's own strikes,
// through the ctx helpers with that battler as the attacker. Its hits are read back with joinSummaries.
const actorCtx = (ctx, actor) => createFraymotifCtx(ctx.combat, actor);

// The summary of this cast plus the strikes the other actors made in it: one damage total and one list of hits.
function joinSummaries(ctx, others = []) {
  const parts = [ctx.summary(), ...others.map((c) => c.summary())];
  return {
    damage: parts.reduce((sum, p) => sum + p.damage, 0),
    hits: parts.reduce((sum, p) => sum + p.hits, 0),
    hitResults: parts.flatMap((p) => p.hitResults)
  };
}

// The potions of Vein Vibrato's stat boosts: each potion's stat stage (POTIONS[id].stage).
const VEIN_STAT_POTIONS = ['atk', 'def', 'spatk', 'spdef', 'speed'];

export const FRAYMOTIFS = [
  {
    id: 'bloodborne_ballad',
    name: 'Bloodborne Ballad',
    cost: 1000,
    partners: 'party',
    category: 'status',
    priority: 3,
    targeting: 'none',
    base: 'Isabela blocks all damage this round. Each ally that did not use a fraymotif makes an extra {dmg:1x power} attack after its action, or at round end if it did not attack.',
    condition: 'Every enemy is down and the battle ends.',
    bonus: 'Every living ally heals {heal:25% HP}.',
    run(ctx) {
      const { combat, caster } = ctx;
      // Everyone standing at the start of the cast, Isabela included.
      const members = ctx.allies.filter(isAlive);
      const extraAttacker = (ally) => members.includes(ally) && ally !== caster
        && combat.roundActions?.get(ally) !== 'fraymotif';

      // The block: every living ally gets the flag now. The enemy damage path (battleCombatBlocks.js bloodborneBlock) reads it,
      // so a shielded hit does 0 and KO checks see 0. The flag comes off everyone at round end.
      for (const ally of members) ally.statusEffects.bloodborneShield = true;

      // An ally's own attack on an enemy: its extra 1x hit follows right away, on the same enemy.
      const attacked = new Set();
      ctx.onAllyAttack((ally, enemy) => {
        if (!members.includes(ally)) return;
        attacked.add(ally);
        if (!extraAttacker(ally) || !isAlive(ally) || !isAlive(enemy)) return;
        actorCtx(ctx, ally).hit(enemy, { mult: 1 });
      });

      // The end of the round: the allies who did not attack (healing, items, statuses) hit Isabela's chosen enemy.
      // Runs before the end-of-turn effects. The battle may already be over; then nothing is left standing to hit.
      let resolved = false;
      const finish = () => {
        if (resolved || combat.livingEnemies().length > 0) return;
        resolved = true;
        ctx.log('Condition met: the battle is over!');
        for (const ally of members) {
          if (isAlive(ally)) ctx.heal(ally, Math.floor(ally.maxHp * 0.25));
        }
      };
      ctx.onRoundEnd(() => {
        for (const ally of new Set([...members, ...ctx.allies])) delete ally.statusEffects.bloodborneShield;
        for (const ally of members) {
          if (!extraAttacker(ally) || !isAlive(ally) || attacked.has(ally)) continue;
          const enemy = isAlive(ctx.target) ? ctx.target : combat.livingEnemies()[0];
          if (enemy && isAlive(enemy)) actorCtx(ctx, ally).hit(enemy, { mult: 1 });
        }
        finish();
      });

      // The battle can end in the middle of the round (the last enemy goes down in an action); the round end never comes then.
      ctx.onKO(finish);
    }
  },
  {
    id: 'crimson_cantata',
    name: 'Crimson Cantata',
    cost: 1000,
    partners: ['alexis'],
    category: 'physical',
    priority: 0,
    targeting: 'enemy',
    base: 'Alexis and Isabela each hit the target for {dmg:1.5x power} with their own weapons.',
    condition: 'The two hits deal more than {dmg:500 damage} in total.',
    bonus: 'Alexis and Isabela each get {up:ATK +1} and {up:SPEED +1} for {turn:4 turns}.',
    run(ctx) {
      const alexis = findAlly(ctx, 'alexis');
      if (!alexis) { ctx.log('Alexis is not in the strife!'); return {}; }
      const target = ctx.target;
      const mine = ctx.hit(target, { mult: 1.5 });
      const partner = actorCtx(ctx, alexis);
      const theirs = partner.hit(target, { mult: 1.5 });
      if (mine + theirs > 500) {
        ctx.log('Condition met: 500+ damage!');
        ctx.stat(ctx.caster, { atk: 1, speed: 1 }, 4);
        ctx.stat(alexis, { atk: 1, speed: 1 }, 4);
      }
      return joinSummaries(ctx, [partner]);
    }
  },
  {
    id: 'vein_vibrato',
    name: 'Vein Vibrato',
    cost: 1000,
    partners: ['chloe'],
    category: 'status',
    priority: 0,
    targeting: 'none',
    base: 'Every ally except Chloe and Isabela gets {up:+1} to each stat Isabela has a potion for, for {turn:4 turns}, and heals {heal:50% HP} if she has a heal potion. Those potions are spent.',
    condition: 'Chloe and Isabela are both at full HP.',
    bonus: 'No potion is spent.',
    run(ctx) {
      const gs = ctx.combat.gameState;
      const have = (id) => (gs && gs.usablePotion ? gs.usablePotion(id) : 0);
      const caster = ctx.caster;
      const chloe = findAlly(ctx, 'chloe');
      const noSpend = isFull(caster) && isFull(chloe);

      const statIds = VEIN_STAT_POTIONS.filter((id) => have(id) > 0);
      const healHeld = have('heal') > 0;
      const recipients = ctx.allies.filter((b) => isAlive(b) && b.id !== 'chloe' && b !== caster);

      for (const ally of recipients) {
        for (const id of statIds) ctx.stat(ally, { [POTIONS[id].stage]: 1 }, 4);
        if (healHeld) ctx.heal(ally, Math.floor(ally.maxHp * 0.5));
      }

      if (noSpend) {
        ctx.log('Condition met: Chloe and Isabela are at full HP, so no potion is spent.');
      } else if (!recipients.length) {
        ctx.log('No ally to give the potions to, so none is spent.');
      } else {
        for (const id of [...statIds, ...(healHeld ? ['heal'] : [])]) {
          gs.usePotion(id);
          ctx.log(`One ${POTIONS[id].name} was spent.`);
        }
      }
      if (!statIds.length && !healHeld) ctx.log('Isabela has no potion to give.');
      return {};
    }
  },
  {
    id: 'pulse_pizzicato',
    name: 'Pulse Pizzicato',
    cost: 1000,
    partners: ['nicholas'],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Nicholas fires an extra shot at the target for {dmg:2x power} that always crits.',
    condition: 'The shot KOs the target.',
    bonus: 'Nicholas gets {up:ACCURACY +2} and Isabela gets {up:ATK +2} for {turn:4 turns}.',
    run(ctx) {
      const nicholas = findAlly(ctx, 'nicholas');
      if (!nicholas) { ctx.log('Nicholas is not in the strife!'); return {}; }
      const target = ctx.target;
      const shot = actorCtx(ctx, nicholas);
      shot.hit(target, { mult: 2, alwaysCrit: true });
      if (!isAlive(target)) {
        ctx.log('Condition met: the shot KOs the target!');
        ctx.stat(nicholas, { acc: 2 }, 4);
        ctx.stat(ctx.caster, { atk: 2 }, 4);
      }
      return joinSummaries(ctx, [shot]);
    }
  },
  {
    id: 'scarlet_serenade',
    name: 'Scarlet Serenade',
    cost: 1000,
    partners: ['austine'],
    category: 'status',
    priority: 0,
    targeting: 'none',
    base: 'Austine\'s HP and stat changes go back to what they were at the start of the previous round.',
    condition: 'At least one stat change is undone.',
    bonus: 'Every restored stat change lasts {turn:8 turns} instead of 4.',
    run(ctx) {
      const austine = findAlly(ctx, 'austine');
      const snap = austine ? ctx.previousRoundSnapshot(austine) : null;
      if (!austine || !snap) {
        ctx.log('There is no earlier round to go back to.');
        return {};
      }
      const name = ctx.name(austine);

      if (austine.hp !== Math.min(austine.maxHp, snap.hp)) {
        austine.hp = Math.min(austine.maxHp, snap.hp);
        ctx.log(`${name}'s HP went back to ${austine.hp}!`);
      }

      // Local: the reset sets each stage to its snapshot value and records the change as a timed stage (addTimedStage), so it
      // lasts 8 turns and merges with any timer already on that stat. ctx.stat would add Tactician's raise bonus on top.
      const restored = Object.entries(snap.stages).filter(([stat, value]) => (austine.stages[stat] || 0) !== (value || 0));
      if (restored.length) {
        ctx.log('Condition met: a stat stage changed, so it lasts 8 turns!');
        for (const [stat, value] of restored) {
          const delta = (value || 0) - (austine.stages[stat] || 0);
          austine.stages[stat] = value || 0;
          addTimedStage(austine, stat, delta, 8);
          ctx.log(`${name}'s ${statLabel(stat)} ${delta > 0 ? 'rose' : 'fell'} by ${Math.abs(delta)}!`);
        }
      }
      return {};
    }
  }
];
