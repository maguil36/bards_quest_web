// austine.js: Austine's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Austine reads the battlefield: planned enemy moves, expected damage, and who hit whom this round.
import { WEAPON_DATABASE } from '../battleCombatData.js';
import { POTIONS } from '../../map/mapGrist.js';

const ALL_UP = { atk: 1, def: 1, spatk: 1, spdef: 1, speed: 1, acc: 1 };
const ALL_DOWN = { atk: -1, def: -1, spatk: -1, spdef: -1, speed: -1, acc: -1 };

// The four crossbow bolts, in the order Harmonic Hypothesis fires them. type: the stat pair the bolt hits with.
// defense: the defence it is resisted by. boost: the stat its optimal hit raises (red Atk, yellow Def, green Sp.Atk, blue Sp.Def).
const BOLTS = {
  red: { weapon: 'crossbow', type: 'special', defense: 'specialDefense', boost: 'atk' },
  yellow: { weapon: 'crossbowYellow', type: 'special', defense: 'defense', boost: 'def' },
  green: { weapon: 'crossbowGreen', type: 'physical', defense: 'specialDefense', boost: 'spatk' },
  blue: { weapon: 'crossbowBlue', type: 'physical', defense: 'defense', boost: 'spdef' }
};
const BOLT_ORDER = ['red', 'yellow', 'green', 'blue'];
const BOLT_BY_WEAPON = Object.fromEntries(BOLT_ORDER.map((c) => [BOLTS[c].weapon, c]));

// The defender as a damage formula sees it. A bolt resisted by the other defence swaps it in for the natural one of its
// damage type. ignoreRaised hides the positive DEF / SP.DEF stages. Only reads: the real battler is never changed.
function defenceView(victim, type, defenseKey, ignoreRaised = false) {
  const view = Object.create(victim);
  const natural = type === 'physical' ? 'defense' : 'specialDefense';
  const stages = { ...victim.stages };
  if (defenseKey !== natural) {
    view[natural] = victim[defenseKey];
    stages[natural] = victim.stages[defenseKey];
  }
  if (ignoreRaised) {
    stages.defense = Math.min(0, stages.defense);
    stages.specialDefense = Math.min(0, stages.specialDefense);
  }
  view.stages = stages;
  return view;
}

// The expected damage of a loaded bolt colour on one enemy: the mean roll, no crit (the estimate the conditions compare).
function boltExpected(ctx, colour, victim) {
  const b = BOLTS[colour];
  const power = WEAPON_DATABASE[b.weapon].power;
  const dmg = ctx.combat.calculateDamage(ctx.caster, defenceView(victim, b.type, b.defense), { power, type: b.type }, false, true);
  return ctx.combat.bossCap(victim, dmg);
}

// One bolt shot at 1x with that bolt's damage rules and a normal crit roll. The hit goes through ctx.hit (accuracy, KO, log).
function fireBolt(ctx, colour, victim) {
  if (!victim || victim.hp <= 0) return 0;
  const b = BOLTS[colour];
  const crit = ctx.combat.checkCritical(ctx.caster, victim);
  const power = WEAPON_DATABASE[b.weapon].power;
  const dmg = ctx.combat.bossCap(victim, ctx.combat.calculateDamage(ctx.caster, defenceView(victim, b.type, b.defense), { power, type: b.type }, crit));
  const dealt = ctx.hit(victim, { flat: dmg });
  if (crit && dealt > 0) ctx.log('Critical hit!');
  return dealt;
}

// Nicholas's shot at 2x rifle power that cannot miss. bonus: it always crits and ignores the target's raised DEF / SP.DEF.
// Light Destroyer's x2 comes from calculateWeaponDamage itself.
function fireRifle(ctx, nicholas, victim, bonus) {
  if (!victim || victim.hp <= 0) return 0;
  const rifle = WEAPON_DATABASE[nicholas.weapon];
  const crit = bonus || ctx.combat.checkCritical(nicholas, victim);
  const defenseKey = rifle.type === 'physical' ? 'defense' : 'specialDefense';
  const view = defenceView(victim, rifle.type, defenseKey, bonus);
  const dmg = ctx.combat.bossCap(victim, ctx.combat.calculateWeaponDamage(nicholas, view, rifle.power * 2, 1, crit));
  const dealt = ctx.hit(victim, { flat: dmg, alwaysHit: true });
  if (crit && dealt > 0) ctx.log('Critical hit!');
  return dealt;
}

// Adds the battler's Attack stat to its fraymotif charge (capped at 1000, as everywhere else).
function gainAttackCharge(ctx, battler) {
  const gain = Math.max(0, Math.floor(battler.attack));
  battler.fraymotifCharge = Math.min(1000, (battler.fraymotifCharge || 0) + gain);
  ctx.log(`${ctx.name(battler)} gained ${gain} fraymotif charge!`);
}

// The potion's effect on one battler: a heal potion heals its normal share of max HP, a stat potion raises its stat by 2.
function applyPotion(ctx, battler, potion, stat) {
  if (potion.heal) ctx.heal(battler, Math.floor(battler.maxHp * potion.heal));
  else ctx.stat(battler, { [stat]: 2 }, 4);
}

export const FRAYMOTIFS = [
  {
    id: 'intellectual_interval',
    name: 'Intellectual Interval',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 0,
    targeting: 'none',
    base: 'Austine gets {up:+1 to every stat} for {turn:4 turns}, or {up:+2} with Tactician.',
    condition: 'Two or more different enemies hit Austine this round.',
    bonus: 'At round end, Austine heals {heal:50% HP}.',
    usable(ctx) { return true; },
    run(ctx) {
      const me = ctx.caster;
      ctx.stat(me, { ...ALL_UP }, 4);
      const hitters = new Set();
      ctx.onAllyHit((ally, enemy, damage, missed) => {
        if (ally === me && !missed) hitters.add(enemy);
      });
      ctx.onRoundEnd(() => {
        if (hitters.size < 2) return;
        ctx.log('Condition met: two or more enemies hit Austine!');
        ctx.heal(me, Math.floor(me.maxHp * 0.5));
      });
    }
  },
  {
    id: 'cognitive_cadence',
    name: 'Cognitive Cadence',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 1,
    targeting: 'enemy',
    base: 'The target gets {down:every stat -1} for {turn:4 turns}.',
    condition: 'The target\'s planned attack deals the most damage of all enemies this round.',
    bonus: 'The target {status:flinches} and loses its turn.',
    usable(ctx) { return true; },
    run(ctx) {
      const target = ctx.target;
      ctx.planEnemyMoves();
      // Judged before the stat drop, so the target's own Attack loss does not change its planned damage.
      const top = ctx.plannedDamage(target);
      const met = !!target && top > 0 && ctx.enemies.every((e) => ctx.plannedDamage(e) <= top);
      ctx.stat(target, { ...ALL_DOWN }, 4);
      if (met) {
        ctx.log('Condition met: the target planned the most damage this round!');
        ctx.flinch(target);
      }
    }
  },
  {
    id: 'cerebral_coda',
    name: 'Cerebral Coda',
    cost: 1000,
    partners: ['isabela'],
    category: 'status',
    priority: 0,
    targeting: 'potionThenEnemy',
    base: 'Austine uses the chosen potion for free: {up:+2} ({up:+3} with Tactician) to its stat for {turn:4 turns}, or {heal:25% HP} for a heal potion. Then he hits the chosen enemy for {dmg:1x power}.',
    condition: 'DEF, SP.DEF or heal potion: enemies attack Austine more than any other ally this round. ATK, SP.ATK or SPEED potion: he could hurt the chosen enemy more than any other.',
    bonus: 'Isabela gets the same potion effect.',
    usable(ctx) { return true; },
    run(ctx) {
      const me = ctx.caster;
      const target = ctx.target;
      const isabela = ctx.allies.find((b) => b.id === 'isabela');
      const potion = POTIONS[ctx.picks.potionId];
      if (!potion) ctx.log('No potion was chosen!');

      const stat = potion ? potion.stage : null;
      const offensive = !!potion && !potion.heal && ['attack', 'specialAttack', 'speed'].includes(stat);
      let met = false;
      let applyBonus = () => {};

      if (offensive) {
        // Judged on cast, before the potion. The chosen enemy must be the one with the highest expected damage from Austine.
        const chosen = ctx.expectedDamage(me, target);
        met = ctx.enemies.every((e) => ctx.expectedDamage(me, e) <= chosen);
        if (met) ctx.log('Condition met: the chosen enemy is the one Austine could hurt most!');
      } else if (potion) {
        // Judged at round end: who the enemies attacked this round.
        const incoming = new Map();
        ctx.onAllyHit((ally) => incoming.set(ally, (incoming.get(ally) || 0) + 1));
        ctx.onRoundEnd(() => {
          const mine = incoming.get(me) || 0;
          const others = ctx.allies.filter((b) => b !== me).map((b) => incoming.get(b) || 0);
          if (mine > 0 && others.every((n) => mine > n) && isabela && isabela.hp > 0) {
            ctx.log('Condition met: Austine drew the most enemy attacks!');
            applyPotion(ctx, isabela, potion, stat);
          }
        });
      }

      if (potion) applyPotion(ctx, me, potion, stat);
      if (offensive && met && isabela) applyPotion(ctx, isabela, potion, stat);

      ctx.hit(target, { mult: 1 });
    }
  },
  {
    id: 'perceptive_pizzicato',
    name: 'Perceptive Pizzicato',
    cost: 1000,
    partners: ['nicholas'],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Austine fires his loaded bolt at the target for {dmg:1x power}, then Nicholas fires a shot for {dmg:2x power} that cannot miss.',
    condition: 'Austine\'s bolt would deal the most damage to the target of any enemy.',
    bonus: 'Nicholas\'s shot always crits and ignores the target\'s raised DEF and SP.DEF, and Austine and Nicholas each gain fraymotif charge equal to their ATK.',
    usable(ctx) { return true; },
    run(ctx) {
      const me = ctx.caster;
      const target = ctx.target;
      const nicholas = ctx.allies.find((b) => b.id === 'nicholas');
      const loaded = BOLT_BY_WEAPON[me.weapon] || 'red';
      const mine = boltExpected(ctx, loaded, target);
      const met = ctx.enemies.every((e) => e === target || boltExpected(ctx, loaded, e) <= mine);

      fireBolt(ctx, loaded, target);
      if (met) ctx.log('Condition met: the bolt hit the enemy it would hurt most!');
      if (nicholas) fireRifle(ctx, nicholas, target, met);
      if (met) {
        gainAttackCharge(ctx, me);
        if (nicholas) gainAttackCharge(ctx, nicholas);
      }
    }
  },
  {
    id: 'harmonic_hypothesis',
    name: 'Harmonic Hypothesis',
    cost: 1000,
    partners: ['chloe'],
    category: 'special',
    priority: 0,
    targeting: 'bolts4',
    base: 'Austine fires four bolts (red, yellow, green, blue) at four picked enemies for {dmg:1x power} each, with that bolt\'s damage rules. Chloe does not attack.',
    condition: 'Each bolt is optimal if its enemy takes the most damage from that colour of all enemies.',
    bonus: 'For each optimal bolt, Austine and Chloe each get {up:+1} to ATK (red), DEF (yellow), SP.ATK (green) or SP.DEF (blue) for {turn:4 turns}.',
    usable(ctx) { return true; },
    run(ctx) {
      const me = ctx.caster;
      const chloe = ctx.allies.find((b) => b.id === 'chloe');
      const picked = BOLT_ORDER.map((c, i) => ctx.targets[i] || ctx.target);
      // Every bolt's optimal check is judged before any bolt lands.
      const optimal = BOLT_ORDER.map((c, i) => {
        const best = Math.max(...ctx.enemies.map((e) => boltExpected(ctx, c, e)));
        return boltExpected(ctx, c, picked[i]) >= best;
      });
      BOLT_ORDER.forEach((c, i) => fireBolt(ctx, c, picked[i]));
      BOLT_ORDER.forEach((c, i) => {
        if (!optimal[i]) return;
        const stat = BOLTS[c].boost;
        ctx.log(`Condition met: the ${c} bolt hit the enemy it would hurt most!`);
        ctx.stat(me, { [stat]: 1 }, 4);
        if (chloe) ctx.stat(chloe, { [stat]: 1 }, 4);
      });
    }
  }
];
