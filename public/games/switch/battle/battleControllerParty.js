// battleControllerParty.js: BattleController flow of a party / squad battle (up to 4 allies against up to 4 enemies).
// A squad round is: every living ally in order picks an action (and a target enemy when two or more enemies live; Escape
// goes back to the previous ally), then every combatant acts in the order priority, speed (battleTurnOrder.js), then the
// end-of-turn effects run and the next round opens. Each action runs the unchanged 1 vs 1 code: the combat system swaps
// the acting pair (`combatSystem.player` / `.enemy`) before it (battleCombatSquad.js `setActors`).
// A plain 1 vs 1 battle (`combatSystem.isSquad` false) never touches this file.
// Methods are mixed into BattleController.prototype by battleController.js; `this` is the controller.

import { resolveTurnOrder } from './battleTurnOrder.js';
import { isBoss } from './battleBossData.js';
import { chooseAllyTarget, randomLiving, strifeNeedsTarget, fraymotifNeedsTarget } from './battleSquad.js';
import { getFraymotifAbilities } from './battleFraymotifData.js';
import { placeNearLanding } from '../map/mapFollow.js';
import { battlerName, logColor } from './battleNames.js';

const nameOf = (b) => (b ? battlerName(b) : '?');

export const partyFlowMethods = {
  // ---- Start ----

  // Called from startAgentCombat once the combat system is built.
  _startSquadState() {
    this.cmds = new Map();
    this.lastTarget = null;
    const cs = this.combatSystem;
    cs.setActors(cs.allies[0], cs.enemies[0]);
    this.battleUI.setSquadView(cs.allies, cs.enemies);
    // A minion called in mid-fight (battleBossDD.js reinforce) gets its card.
    cs.onRosterChange = () => { this.battleUI.setSquadView(cs.allies, cs.enemies); this.battleUI.render(); };
  },

  // ---- Faints and the end of the fight ----

  // Logs each combatant that has just fainted, once.
  _noteFaints() {
    const cs = this.combatSystem;
    if (!cs.isSquad) return;
    cs.allies.forEach((a) => {
      if (a.hp <= 0 && !a._fainted) { a._fainted = true; this.battleUI.addLogMessage(`${nameOf(a)} fainted!`, logColor(a)); }
    });
    cs.enemies.forEach((e) => {
      if (e.hp <= 0 && !e._fainted) { e._fainted = true; this.battleUI.addLogMessage(`${nameOf(e)} was defeated!`, logColor(e)); }
    });
  },

  // True (and the victory starts) when `enemy` has fainted and, in a squad battle, so has every other enemy.
  _enemyDown(enemy) {
    const cs = this.combatSystem;
    if (cs.isSquad) {
      this._noteFaints();
      if (!cs.allEnemiesDown()) return false;
    } else if (enemy.hp > 0) {
      return false;
    }
    cs.inCombat = false;
    setTimeout(() => this.showVictory(), 1000);
    return true;
  },

  // True (and the defeat starts) when the ally has fainted and, in a squad battle, so has every other ally.
  _allyDown(ally) {
    const cs = this.combatSystem;
    if (cs.isSquad) {
      this._noteFaints();
      if (!cs.allAlliesDown()) return false;
    } else if (ally.hp > 0) {
      return false;
    }
    this._playerLoses();
    return true;
  },

  // ---- Targets ----

  // The log suffix naming who an action hit (squad battles only).
  _at(target) {
    return this.combatSystem.isSquad && target ? ` on ${nameOf(target)}` : '';
  },

  // Runs `proceed` straight away, or after the player picked a target enemy when the action needs one and two or more
  // enemies are standing. `proceed` then runs with `combatSystem.enemy` set to the pick.
  _withTarget(needsTarget, proceed) {
    const cs = this.combatSystem;
    const living = cs.livingEnemies();
    if (!cs.isSquad || !needsTarget || living.length < 2) {
      if (cs.isSquad && living.length === 1) cs.setActors(cs.player, living[0]);
      proceed();
      return;
    }
    const start = living.includes(cs.enemy) ? cs.enemy : living[0];
    this.battleUI.beginTargetSelect(living, start, {
      onMove: (enemy) => { cs.setActors(cs.player, enemy); this.battleUI.setActors(cs); },
      onPick: (enemy) => { cs.setActors(cs.player, enemy); this.battleUI.setActors(cs); proceed(); },
      onCancel: () => { this._reopenMenu(); }
    });
  },

  // The strife menu of the commanded ally again (after a cancelled target pick).
  _reopenMenu() {
    this.battleUI.currentPhase = 'selecting';
    this.battleUI.commandPrompt = '==> What will you do?';
    this.battleUI.render();
  },

  _strifeTargeted(action) {
    const blocked = this.combatSystem.strifeBlockReason(action);
    return strifeNeedsTarget(action) && !blocked;
  },

  _fraymotifTargeted(index) {
    const player = this.combatSystem.player;
    return fraymotifNeedsTarget(player && getFraymotifAbilities(player.id)[index]);
  },

  // ---- Command phase ----

  // A new round: nobody has chosen yet. With Austine's amulet every enemy plans its move and target now (_planSquadAmulet).
  _beginSquadRound() {
    this.cmds = new Map();
    this._planSquadAmulet();
    this._nextCommand();
  },

  // Austine with the Ability Amulet, in a squad: at the start of the round every regular enemy picks its move and its target,
  // and that target is locked for the round (enemy.lockedTarget, shown under the enemy). Bosses keep their own rules.
  _planSquadAmulet() {
    const cs = this.combatSystem;
    if (!this._enemyPreviewActive()) return;
    for (const enemy of cs.livingEnemies()) {
      if (isBoss(enemy.id)) continue;
      const target = chooseAllyTarget(cs.enemyTargetPool());
      if (!target) continue;
      enemy.lockedTarget = target;
      this.battleAI.planEnemyMove(enemy, target);
    }
  },

  // Opens the menu of the next living ally without a command, or starts the round when everyone has chosen.
  _nextCommand() {
    const cs = this.combatSystem;
    const next = cs.allies.find(a => a.hp > 0 && !this.cmds.has(a));
    if (next) this._openCommand(next);
    else this._resolveRound();
  },

  _openCommand(ally) {
    const cs = this.combatSystem;
    const living = cs.livingEnemies();
    const target = (this.lastTarget && this.lastTarget.hp > 0) ? this.lastTarget : living[0];
    cs.setActors(ally, target);
    // Austine's preview needs the plans of every enemy he may target.
    if (this._enemyPreviewActive()) {
      living.forEach(e => { if (e.plannedMoveIndex === undefined) this.battleAI.planEnemyMove(e, ally); });
    }
    this.battleUI.canCancelCommand = this.cmds.size > 0;
    this.battleUI.setActors(cs);
    this.battleUI.currentPhase = 'selecting';
    this.battleUI.commandPrompt = cs.livingAllies().length > 1 ? `==> What will ${nameOf(ally)} do?` : '==> What will you do?';
    this.battleUI.render();
  },

  // The chosen action of the commanded ally is stored instead of played; the round starts once everyone has chosen.
  _squadCommit(action, runPlayer) {
    const cs = this.combatSystem;
    this.cmds.set(cs.player, { ally: cs.player, target: cs.enemy, action, runPlayer });
    this.lastTarget = cs.enemy;
    this._nextCommand();
  },

  // Escape in the menu: the previous ally chooses again.
  _cancelCommand() {
    const cs = this.combatSystem;
    const done = [...this.cmds.keys()].filter(a => a.hp > 0);
    const last = done[done.length - 1];
    if (!last) return false;
    this.cmds.delete(last);
    this._openCommand(last);
    return true;
  },

  // Whether a chosen action is aimed at an enemy (a move, a strife option that needs a target, a targeted Fraymotif).
  _targetsEnemy(action) {
    if (!action) return false;
    if (action.type === 'move') return true;
    if (action.type === 'potion') return false;
    if (action.type === 'fraymotif') return !!action.targeted;
    return strifeNeedsTarget(action.type);
  },

  // ---- Resolving the round ----

  _resolveRound() {
    const cs = this.combatSystem;
    const entries = [];
    cs.enemies.forEach((enemy, i) => { enemy._slot = `e${i}`; });
    this._bossRoundSetup();
    for (const [ally, cmd] of this.cmds) {
      entries.push({ id: ally.id, side: 'player', battler: ally, action: cmd.action, foeId: cmd.target._slot, cmd });
    }
    for (const enemy of cs.livingEnemies()) {
      // A locked target (Austine's amulet) stands for the round while it is still up; otherwise the enemy picks now.
      const pool = cs.enemyTargetPool();
      const locked = enemy.lockedTarget;
      delete enemy.lockedTarget;
      const pickedTarget = locked && pool.includes(locked) ? locked : chooseAllyTarget(pool);
      if (!pickedTarget) continue;
      // The Dignitary's move was picked in _bossRoundSetup; a forced target (the mark, the call) replaces the pick.
      const moveIndex = enemy.roundMove !== undefined ? enemy.roundMove : this.battleAI.selectEnemyMove(enemy, pickedTarget);
      delete enemy.roundMove;
      const targetAlly = cs.forcedTargetFor(enemy, enemy.moves[moveIndex]) || pickedTarget;
      entries.push({ id: enemy._slot, side: 'enemy', battler: enemy, action: { type: 'move', move: enemy.moves[moveIndex] },
        foeId: targetAlly.id, targetAlly, moveIndex });
    }
    const order = resolveTurnOrder(entries, cs.turnOrderContext());
    this.lastTurnOrder = order.map(e => e.side);
    this.turn = { squad: true, queue: order };
    this.battleUI.currentPhase = 'animating';
    this._nextInTurn();
  },

  // Plays the next combatant's action. A fainted actor is skipped; a target that fainted is replaced by a random living
  // opponent (with a log line).
  _squadNext() {
    const cs = this.combatSystem;
    const turn = this.turn;
    // A boss that reached its threshold changes phase before the next action (battleControllerBoss.js).
    if (this._bossGate(() => this._squadNext())) return;
    const item = turn.queue.shift();
    if (!item) { this._finishTurn(); return; }
    const actor = item.battler;
    if (actor.hp <= 0) { this._squadNext(); return; }

    const ally = item.side === 'player';
    // A flinched ally loses its action (battleControllerTurns.js _playerFlinched does the same for a 1 vs 1 turn).
    // The Gray Ladies' focus flinches here if it has not acted yet this round (battleBossDDBrain.js planRound).
    if (ally && cs.flinchFocus === actor) {
      cs.flinchFocus = null;
      actor.flinched = true;
    }
    if (ally && actor.flinched) {
      actor.flinched = false;
      this.battleUI.addLogMessage(`${nameOf(actor)} flinched and couldn't move!`, logColor(actor));
      this._beatThen(() => this._squadNext());
      return;
    }
    let target = ally ? item.cmd.target : item.targetAlly;
    // An enemy's single-target move follows the mark or the call as they stand when it acts (a phase change may have moved them).
    if (!ally) {
      const forced = cs.forcedTargetFor(actor, item.action && item.action.move);
      if (forced) target = forced;
    }
    let retargeted = null;
    if (target.hp <= 0) {
      target = ally ? randomLiving(cs.enemies) : chooseAllyTarget(cs.enemyTargetPool());
      retargeted = target;
    }
    if (!target) { this._finishTurn(); return; }
    // A boss's charged hit keeps the target picked at the windup (battleCombatBoss.js bossTargetFor).
    if (!ally && actor.charging) target = cs.bossTargetFor(actor, target);
    // A Shield (battleCombatEnemyItems.js) takes the hits aimed at its allies.
    const guard = ally && this._targetsEnemy(item.cmd.action) ? cs.shieldRedirect(target) : null;
    if (guard) target = guard;

    if (ally) cs.setActors(actor, target);
    else cs.setActors(target, actor);
    this.battleUI.setActors(cs);
    this.battleUI.clearMessages();
    this._flushRoundNotes(logColor(actor));
    if (retargeted) this.battleUI.addLogMessage(`${nameOf(actor)} turns on ${nameOf(retargeted)}!`, logColor(actor));
    if (guard) this.battleUI.addLogMessage(`${nameOf(guard)}'s Shield takes the hit!`, logColor(guard));

    if (ally) {
      item.cmd.runPlayer();
    } else {
      turn.enemyMoveIndex = item.moveIndex;
      this._enemyPhase();
    }
  },

  // ---- Leaving the fight ----

  // Everyone who fought: fainted allies get up at 1 HP, HP and charge are saved.
  _saveAlliesAtEnd() {
    const cs = this.combatSystem;
    if (!cs || !cs.allies || cs.allies.length < 2) return;
    cs.persistAllies({ faintedTo1: true });
    this.gameState.save();
  },

  // The character whose home a flight returns to: whoever you are playing (an ally's APPARATE takes the whole party).
  _leaderId(fallback) {
    return this.combatSystem.isSquad ? (this.gameState.currentCharacter || fallback) : fallback;
  },

  // After a flight the allies who fought stand next to the leader again (their NPCs, wherever they were).
  _bringAlliesAlong(home) {
    const game = this.game;
    if (!game || !this.combatSystem.isSquad) return;
    const t = game.tileSize;
    const spot = { x: home.x, y: home.y };
    for (const ally of this.combatSystem.allies.slice(1)) {
      const npc = (game.npcs || []).find(n => n.id === ally.id);
      if (npc && npc.position) placeNearLanding(game, npc, spot, spot);
    }
  },

  // ---- Saves ----

  // The squad's state for a reload mid-fight (GameState.pendingCombat). A save without these fields is a plain 1 vs 1.
  _saveSquadSnapshot() {
    const cs = this.combatSystem;
    const pc = this.gameState.pendingCombat;
    if (!cs.isSquad || !pc) return;
    cs.persistAllies();
    pc.allyIds = cs.allies.slice(1).map(a => a.id);
    pc.allyStages = Object.fromEntries(cs.allies.map(a => [a.id, { ...a.stages }]));
    pc.squadEnemies = cs.enemies.slice(1).map(e => ({ id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, stages: { ...e.stages } }));
  },

  // Puts a saved squad's HP and stages back (startAgentCombat, after the combat system was built from the same ids).
  _restoreSquadSnapshot(pc) {
    const cs = this.combatSystem;
    if (!pc || !cs.isSquad) return;
    (pc.squadEnemies || []).forEach((saved, i) => {
      const enemy = cs.enemies[i + 1];
      if (!enemy || enemy.id !== saved.id) return;
      enemy.hp = Math.max(0, Math.min(enemy.maxHp, saved.hp));
      Object.assign(enemy.stages, saved.stages || {});
    });
    cs.allies.forEach((ally) => {
      const stages = pc.allyStages && pc.allyStages[ally.id];
      if (stages) Object.assign(ally.stages, stages);
    });
  }
};
