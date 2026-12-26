// battleCombatFrayMotif.js: Fraymotif execution. The cast is checked (partners, charge, usable), paid for, then the
// fraymotif's runner (battle/fraymotifs/registry.js) plays it with a ctx (battleFraymotifCtx.js).
import { getFraymotifAbilities, pooledCharge, spendPooledCharge, missingPartners, partnerNames } from './battleFraymotifData.js';
import { battlerName, characterDisplayName } from './battleNames.js';
import { getFraymotifRunner } from './fraymotifs/registry.js';
import { createFraymotifCtx } from './battleFraymotifCtx.js';

export class FraymotifExecutor {
  constructor(combatSystem) {
    this.combat = combatSystem;
  }

  // `allies`: the battlers in the strife (the combat system's allies). A joint fraymotif's living partners among them
  // lend their charge: the cost comes out of the caster's charge first, then theirs. `picks` (optional): the targets the
  // player chose { target, targets, ally } (targeting kinds other than 'enemy').
  executeFraymotif(fraymotifId, attacker, defender, allies = [], picks = null) {
    const abilities = getFraymotifAbilities(attacker.id);
    const fraymotif = abilities.find(f => f.id === fraymotifId);

    if (!fraymotif) {
      console.error(`Fraymotif ${fraymotifId} not found for ${battlerName(attacker)}`);
      return { success: false };
    }

    const missing = missingPartners(fraymotif, allies);
    if (missing.length) return { success: false, message: `Needs ${partnerNames(missing)} in the strife!` };

    if (pooledCharge(fraymotif, attacker.fraymotifCharge, allies) < fraymotif.cost) {
      return { success: false, message: 'Not enough charge!' };
    }

    const ctx = this.makeCtx(fraymotif, attacker, defender, allies, picks);
    const blocked = this.usableReason(fraymotif, ctx);
    if (blocked !== true) return { success: false, message: blocked };

    const paid = spendPooledCharge(fraymotif, attacker, allies);

    this.combat.addLog(`${battlerName(attacker)} used ${fraymotif.name}!`);
    for (const { id, paid: amount } of paid) {
      if (id !== attacker.id) this.combat.addLog(`${characterDisplayName(id)} added ${amount} charge!`);
    }

    attacker.actedThisRound = true;
    const result = this.executeEffect(fraymotif, attacker, defender, ctx);

    return { success: true, result };
  }

  // The ctx of one cast (battleFraymotifCtx.js). The picked targets must still be standing; otherwise the cast falls back to
  // the default enemy.
  makeCtx(fraymotif, attacker, defender, allies, picks) {
    const alive = (b) => !!b && b.hp > 0;
    const pickedTargets = (picks?.targets || []).filter(alive);
    const target = alive(picks?.target) ? picks.target : defender;
    const ctx = createFraymotifCtx(this.combat, attacker, {
      target,
      targets: pickedTargets.length ? pickedTargets : [target],
      allies: this.combat.livingAllies(),
      enemies: this.combat.livingEnemies(),
      picks: { ...(picks || {}), target, targets: pickedTargets.length ? pickedTargets : [target] }
    });
    ctx.fraymotif = fraymotif;
    return ctx;
  }

  // true when the fraymotif can be cast now, else the reason (its usable(ctx) hook). Used by the menu and the cast.
  usableReason(fraymotif, ctx) {
    if (typeof fraymotif.usable !== 'function') return true;
    const verdict = fraymotif.usable(ctx);
    return verdict === true || verdict === undefined ? true : String(verdict);
  }

  // The same check for the menu: `caster` and its strife (allies, enemy), without a cast.
  fraymotifUsableReason(fraymotif, caster, enemy = this.combat.enemy) {
    const ctx = this.makeCtx(fraymotif, caster, enemy, this.combat.allies, null);
    return this.usableReason(fraymotif, ctx);
  }

  // Plays the cast through its runner. A fraymotif without one (never after the port) plays nothing.
  executeEffect(fraymotif, attacker, defender, ctx = this.makeCtx(fraymotif, attacker, defender, this.combat.allies, null)) {
    const run = getFraymotifRunner(fraymotif.id);
    if (!run) {
      console.error(`No runner registered for fraymotif ${fraymotif.id}`);
      return {};
    }
    const returned = run(ctx) || {};
    return { ...ctx.summary(), ...returned };
  }
}

export function createFraymotifExecutor(combatSystem) {
  return new FraymotifExecutor(combatSystem);
}
