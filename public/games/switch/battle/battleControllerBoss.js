// battleControllerBoss.js: the boss phase change in the battle flow. Each point where the next action starts checks for a boss
// that has reached its threshold (battleCombatBoss.js bossPhasePending); if there is one, the phase changes and its cut-in plays
// (battleBossCutin.js), and then the flow goes on exactly where it stopped. Methods are mixed into BattleController.prototype
// by battleController.js; `this` is the controller.

import { playBossPhaseCutIn } from './battleBossCutin.js';
import { BOSS_DEFS } from './battleBossData.js';
import { logColor } from './battleNames.js';
import { planRound } from './battleBossDDBrain.js';

export const bossFlowMethods = {
  // The boss's next action was picked in the old phase: pick it again from the new item list. Covers its turn in a 1 vs 1 fight
  // (this.turn.enemyMoveIndex) and its entries still in a squad round's queue.
  _repickBossAction(boss) {
    const cs = this.combatSystem;
    if (!this.turn) return;
    if (this.turn.squad) {
      for (const entry of this.turn.queue) {
        if (entry.side !== 'enemy' || entry.battler !== boss) continue;
        entry.moveIndex = this.battleAI.selectEnemyMove(boss, entry.targetAlly);
        entry.action = { type: 'move', move: boss.moves[entry.moveIndex] };
      }
    } else if (!this.turn.enemyDone && cs.enemy === boss) {
      this.turn.enemyMoveIndex = this.battleAI.selectEnemyMove(boss, cs.player);
    }
  },

  // Start of a squad round, before the minions choose: the round count, the last round's and this round's chosen party actions
  // (the focus rule reads them), the innate evasion, the phase 3 fill, a reinforcement when due, the Dignitary's own move (picked
  // here so the call holds for the minions this round), and the round's plan (battleBossDDBrain.js planRound: the focus, the flinch,
  // and each minion's target).
  _bossRoundSetup() {
    const cs = this.combatSystem;
    cs.roundNotes = [];
    cs.squadRound = (cs.squadRound || 0) + 1;
    cs.ladyRound = false;
    cs.lastActions = cs.roundActions || new Map();
    cs.roundActions = new Map();
    for (const [ally, cmd] of this.cmds) cs.roundActions.set(ally, cmd.action?.type);
    this._syncBossBanner();
    // The guard on duty is set for every boss fight (Hegemonic Brute's lone guard too), before anything else this round.
    cs.assignGuardDuty();
    const dd = cs.ddBoss();
    if (!dd) { cs.setFocus(null); return; }
    // The item AI (battleBossDDBrain.js) reads the combat system through the Dignitary (not enumerable, so saves ignore it).
    Object.defineProperty(dd, 'combat', { value: cs, configurable: true, writable: true, enumerable: false });
    cs.applyInnateEvasion(dd);
    // Arrivals are queued and come in at the round's end (battleBossDD.js flushArrivals); the guard on duty is set now.
    if (cs.reinforcementDue()) cs.queueArrival();
    dd.roundMove = this.battleAI.selectEnemyMove(dd, cs.livingAllies()[0]);
    const effect = dd.moves[dd.roundMove].effect;
    if (effect?.type === 'ladies') cs.ladyRound = true;
    planRound(cs, dd);
  },

  // The round's notes (the marks) go in the log with its first action.
  _flushRoundNotes(color) {
    const cs = this.combatSystem;
    const notes = cs.roundNotes || [];
    cs.roundNotes = [];
    notes.forEach(line => this.battleUI.addLogMessage(line, color));
  },

  // A 1 vs 1 player action against Jack Noir: his stance is read first. A right guess stops the action (battleBossJack.js
  // resolveStance) and the turn goes on; otherwise the action runs as usual. Every action is recorded for his read.
  _jackWrap(action, run) {
    const cs = this.combatSystem;
    const boss = cs.enemy;
    if (cs.isSquad || !cs.isBossBattler(boss) || boss.id !== 'ss') return run;
    return () => {
      const out = cs.resolveStance(action, boss);
      cs.noteStanceRead(action, boss);
      boss.stance = null;
      if (out) out.messages.forEach(m => this.battleUI.addLogMessage(m, logColor(boss)));
      if (out && out.stopped) {
        this._beatThen(() => this._nextInTurn());
        return;
      }
      run();
    };
  },

  // The boss phase banner shows the boss's current phase. It is synced at the start of a turn or round, and again after a cut-in,
  // so a phase change shows once the cut-in has run.
  _syncBossBanner() {
    const cs = this.combatSystem;
    const boss = cs.isSquad ? cs.enemies.find(e => cs.isBossBattler(e) && e.hp > 0) : (cs.isBossBattler(cs.enemy) && cs.enemy.hp > 0 ? cs.enemy : null);
    if (!boss) { this.battleUI.bossBanner = null; return; }
    const def = BOSS_DEFS[boss.id];
    this.battleUI.bossBanner = { phase: boss.bossPhase, phaseName: def.phases[boss.bossPhase - 1].name };
  },

  // Returns true when a cut-in started; `then` runs when it ends (and the caller stops). False when no boss has a change due.
  _bossGate(then) {
    const cs = this.combatSystem;
    this._syncBossBanner();
    const boss = cs.bossPhasePending();
    if (!boss) return false;
    const change = cs.bossAdvance(boss);
    this._repickBossAction(boss);
    this.battleUI.render();
    playBossPhaseCutIn({
      bossId: boss.id,
      bossName: BOSS_DEFS[boss.id].name,
      phaseName: change.phase.name,
      line: change.phase.line,
      onDone: () => {
        // Every phase change swaps the boss's whole loadout (battleBossData.js: five items per phase).
        this.battleUI.addLogMessage(`${BOSS_DEFS[boss.id].name} swaps out his loadout!`, logColor(boss));
        this._syncBossBanner();
        this.battleUI.render();
        then();
      }
    });
    return true;
  }
};
