// tyson.js: Tyson's fraymotifs (registry: battle/fraymotifs/registry.js, API: battle/fraymotifs/README.md).
// Numbers and text follow the stage 2 spec (Part B, Tyson).
import { WEAPON_DATABASE } from '../battleCombatData.js';
import { battlerName } from '../battleNames.js';

// Doom: the enemy's statusEffects.doomed = { turnsRemaining }. The badge system shows it as DOOMED with turn pips.
const DOOM_KEY = 'doomed';
const DOOM_TURNS = 4;
const DOOM_TICK = 100;

// -1 (or +1) to every stat the spec means: atk, def, sp.atk, sp.def, speed and accuracy.
function everyStat(n) {
  return { atk: n, def: n, spatk: n, spdef: n, speed: n, acc: n };
}

// A strike by a battler other than the caster (Alexis in Crisis Chaconne). ctx.hit only strikes as the caster, so this mirrors
// it: accuracy roll, crit, the damage formula, the damage log and KO through fireKO. stopAtOne keeps the victim on 1 HP.
// Returns { dealt, landed, ko }.
function strikeAs(ctx, attacker, victim, power, { stopAtOne = false } = {}) {
  const combat = ctx.combat;
  const weapon = WEAPON_DATABASE[attacker.weapon] || null;
  const type = weapon && weapon.type ? weapon.type : 'physical';
  if (!combat.checkAccuracy(attacker, victim, 100)) {
    attacker.missedThisBattle = true;
    ctx.log(`${battlerName(attacker)}'s attack missed ${battlerName(victim)}!`);
    return { dealt: 0, landed: false, ko: false };
  }
  const crit = combat.checkCritical(attacker, victim);
  const damage = Math.max(0, Math.floor(combat.bossCap(victim, combat.calculateDamage(attacker, victim, { power, type }, crit))));
  const before = victim.hp;
  victim.hp = Math.max(stopAtOne ? Math.min(1, before) : 0, before - damage);
  const dealt = before - victim.hp;
  victim.damageTakenThisRound = (victim.damageTakenThisRound || 0) + dealt;
  if (crit) ctx.log('Critical hit!');
  ctx.log(`Dealt ${dealt} damage to ${battlerName(victim)}!`);
  const ko = before > 0 && victim.hp <= 0;
  if (ko) {
    ctx.log(`${battlerName(victim)} was knocked out!`);
    combat.fireKO(victim, attacker);
  }
  return { dealt, landed: true, ko };
}

// Doom tick at round end: each Doomed enemy loses 100 HP, then its turns count down (expiring at 0). Guarded per round, so
// several registered copies of the hook do not tick twice.
function tickDoom(combat) {
  const stamp = combat.roundSnapshot || combat;
  combat.doomTicked = combat.doomTicked || new WeakSet();
  if (combat.doomTicked.has(stamp)) return;
  combat.doomTicked.add(stamp);

  const doomed = combat.enemies.filter((e) => e.hp > 0 && e.statusEffects && e.statusEffects[DOOM_KEY]);
  for (const foe of doomed) {
    if (foe.hp <= 0 || !foe.statusEffects[DOOM_KEY]) continue;
    const before = foe.hp;
    foe.hp = Math.max(0, before - DOOM_TICK);
    foe.damageTakenThisRound = (foe.damageTakenThisRound || 0) + (before - foe.hp);
    combat.addLog(`Doom dealt ${before - foe.hp} damage to ${battlerName(foe)}!`);
    if (foe.hp <= 0) {
      combat.addLog(`${battlerName(foe)} was knocked out!`);
      combat.fireKO(foe, null);
    }
  }
  for (const foe of doomed) {
    const status = foe.statusEffects && foe.statusEffects[DOOM_KEY];
    if (!status || foe.hp <= 0) continue;
    status.turnsRemaining -= 1;
    if (status.turnsRemaining <= 0) {
      delete foe.statusEffects[DOOM_KEY];
      combat.addLog(`${battlerName(foe)}'s Doom wore off.`);
    }
  }
}

// A Doomed enemy KO'd (by anyone, the doom tick included): it is no longer Doomed, and every other Doomed enemy resets to
// DOOM_TURNS.
function onDoomedKO(combat, battler) {
  const status = battler.statusEffects && battler.statusEffects[DOOM_KEY];
  if (!status) return;
  delete battler.statusEffects[DOOM_KEY];
  combat.addLog(`Condition met: ${battlerName(battler)} was KO'd while Doomed!`);
  for (const foe of combat.enemies) {
    const other = foe.statusEffects && foe.statusEffects[DOOM_KEY];
    if (foe === battler || foe.hp <= 0 || !other) continue;
    other.turnsRemaining = DOOM_TURNS;
    combat.addLog(`${battlerName(foe)}'s Doom resets to ${DOOM_TURNS} turns.`);
  }
}

// The Doom tick and the KO reset live on the combat for the whole fight: registered once (on the first Sombre Syncopation),
// they do nothing while no enemy is Doomed.
function ensureDoomHooks(ctx) {
  const combat = ctx.combat;
  if (combat.sombreDoomHooks) return;
  combat.sombreDoomHooks = true;
  ctx.onRoundEnd(() => tickDoom(combat), { turns: 9999 });
  ctx.onKO((battler) => onDoomedKO(combat, battler), { turns: 9999 });
}

export const FRAYMOTIFS = [
  {
    id: 'dire_dissonance',
    name: 'Dire Dissonance',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: -1,
    targeting: 'enemy',
    base: 'The target gets {down:every stat -1} for {turn:4 turns}.',
    condition: 'Tyson has already taken damage this round.',
    bonus: 'For each full 10% of Tyson\'s max HP he lost this round, the target gets a further {down:every stat -1} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      const tyson = ctx.caster;
      const foe = ctx.target;
      ctx.stat(foe, everyStat(-1), 4);

      const lost = tyson.damageTakenThisRound || 0;
      if (lost <= 0) return {};
      ctx.log(`Condition met: Tyson lost ${lost} HP this round!`);
      const steps = Math.floor((lost * 10) / tyson.maxHp);
      if (steps > 0) {
        ctx.log(`${steps} full 10% step${steps === 1 ? '' : 's'}: a further -${steps} to every stat.`);
        ctx.stat(foe, everyStat(-steps), 4);
      }
      return {};
    }
  },
  {
    id: 'final_fugato',
    name: 'Final Fugato',
    cost: 1000,
    partners: [],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'A special hit with {dmg:power equal to the HP Tyson has lost} (at least 1).',
    condition: 'It KOs the target.',
    bonus: 'Every other living enemy of the same kind is KO\'d too.',
    usable() { return true; },
    run(ctx) {
      const tyson = ctx.caster;
      const target = ctx.target;
      const lost = Math.max(1, tyson.maxHp - tyson.hp);
      ctx.hit(target, { fixedPower: lost, type: 'special' });
      if (target.hp > 0) return {};

      ctx.log(`Condition met: ${battlerName(target)} was KO'd!`);
      for (const other of ctx.combat.livingEnemies()) {
        if (other === target || other.id !== target.id) continue;
        ctx.hit(other, { flat: other.hp, alwaysHit: true });
      }
      return {};
    }
  },
  {
    id: 'sombre_syncopation',
    name: 'Sombre Syncopation',
    cost: 1000,
    partners: [],
    category: 'status',
    priority: 0,
    targeting: 'none',
    base: 'Tyson pays 33% of his max HP to make every enemy {status:Doomed} for {turn:4 turns}, losing {dmg:100 HP} at each round end.',
    condition: 'A Doomed enemy is KO\'d.',
    bonus: 'Every other Doomed enemy has its Doom reset to {turn:4 turns}.',
    usable(ctx) {
      return ctx.caster.hp > ctx.caster.maxHp * 0.33 || 'Its cost would KO Tyson.';
    },
    run(ctx) {
      const tyson = ctx.caster;
      ctx.selfDamage(tyson, Math.floor(tyson.maxHp * 0.33));

      ensureDoomHooks(ctx);
      for (const foe of ctx.combat.livingEnemies()) {
        foe.statusEffects = foe.statusEffects || {};
        foe.statusEffects[DOOM_KEY] = { turnsRemaining: DOOM_TURNS };
        ctx.log(`${battlerName(foe)} is Doomed for ${DOOM_TURNS} turns!`);
      }
      return {};
    }
  },
  {
    id: 'oblivion_oratorio',
    name: 'Oblivion Oratorio',
    cost: 1000,
    partners: ['opal'],
    category: 'special',
    priority: 0,
    targeting: 'enemy',
    base: 'Hits the target for {dmg:flat damage} equal to Tyson\'s and Opal\'s missing HP combined.',
    condition: 'It KOs the target.',
    bonus: 'Tyson and Opal each get {up:ATK +1} and {up:SP.ATK +1} for {turn:4 turns}.',
    usable() { return true; },
    run(ctx) {
      const tyson = ctx.caster;
      const opal = ctx.allies.find((a) => a.id === 'opal');
      const missing = (tyson.maxHp - tyson.hp) + (opal ? opal.maxHp - opal.hp : 0);
      const target = ctx.target;
      ctx.hit(target, { flat: Math.max(0, missing) });
      if (target.hp > 0) return {};

      ctx.log(`Condition met: ${battlerName(target)} was KO'd!`);
      ctx.stat(tyson, { atk: 1, spatk: 1 }, 4);
      if (opal) ctx.stat(opal, { atk: 1, spatk: 1 }, 4);
      return {};
    }
  },
  {
    id: 'crisis_chaconne',
    name: 'Crisis Chaconne',
    cost: 1000,
    partners: ['alexis'],
    category: 'physical',
    priority: 0,
    targeting: 'none',
    base: 'Alexis hits Tyson for {dmg:0.5x power} (stopping at 1 HP), then hits every enemy for {dmg:1x power, plus 1% per HP Tyson lost}.',
    condition: 'An enemy is KO\'d by these hits.',
    bonus: 'Alexis gets {up:SPEED +1} for {turn:4 turns} for each enemy KO\'d.',
    usable() { return true; },
    run(ctx) {
      const tyson = ctx.caster;
      const alexis = ctx.allies.find((a) => a.id === 'alexis');
      if (!alexis) return {};
      const base = (WEAPON_DATABASE[alexis.weapon] || { power: 50 }).power;

      const first = strikeAs(ctx, alexis, tyson, Math.floor(base * 0.5), { stopAtOne: true });
      const D = first.dealt;
      const power = Math.floor(base * (1 + D / 100));
      ctx.log(`Tyson took ${D} damage, so Alexis hits every enemy at ${1 + D / 100}x her weapon power.`);

      let kos = 0;
      for (const foe of ctx.enemies) {
        if (foe.hp <= 0) continue;
        if (strikeAs(ctx, alexis, foe, power).ko) kos += 1;
      }
      if (kos > 0) {
        ctx.log(`Condition met: ${kos} enemy KO'd!`);
        for (let i = 0; i < kos; i += 1) ctx.stat(alexis, { speed: 1 }, 4);
      }
      return {};
    }
  }
];
