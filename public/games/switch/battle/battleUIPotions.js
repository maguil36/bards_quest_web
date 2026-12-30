// battleUIPotions.js: the ALCHEMIZE potion menu (Isabela drinks a potion from the Alchemizer), the strife-menu notice and
// the potion button handlers. Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.
// Potions come from the GameState (map/mapGrist.js); the drink itself is BattleController.usePotion (battleController.js).

import { fill } from '../gameKeys.js';
import { POTIONS, POTION_IDS } from '../map/mapGrist.js';
import { POTION_STAGE_MAX } from './battleCombatShared.js';
import { escapeHtml } from './battleUIShared.js';
import { battlerName } from './battleNames.js';

export const noPotionsMessage = () => fill('No potions! Brew some in the Alchemizer ({alchemy}).');
export const LONELY_POTION_MESSAGE = 'That potion is lonely: it needs a partner first';

export const potionMethods = {
  // Only paired potions can be drunk (usablePotion).
  hasAnyPotion() {
    return POTION_IDS.some((id) => this.gameState.usablePotion(id) > 0);
  },

  // Why a potion cannot be drunk right now, or '' when it can. Empty and capped potions are dimmed but still
  // focusable; pressing one shows this reason instead of drinking.
  potionBlockReason(potionId, target = null) {
    const potion = POTIONS[potionId];
    if (!potion) return 'Unknown potion!';
    if (this.gameState.usablePotion(potionId) <= 0) {
      return this.gameState.getPotion(potionId) > 0 ? LONELY_POTION_MESSAGE : `No ${potion.name} left!`;
    }
    const player = target || this.combatData?.player;
    if (potion.heal) {
      if (player && player.hp >= player.maxHp) return 'HP is already full!';
      return '';
    }
    const stage = player?.stages?.[potion.stage] || 0;
    if (stage >= POTION_STAGE_MAX) return `${potion.stat.split(' ')[1]} cannot rise any higher!`;
    return '';
  },

  // The ALCHEMIZE button. With no potion held the menu does not open: the notice shows on the strife menu and the
  // turn stays with the player.
  openPotionMenu() {
    if (!this.hasAnyPotion()) {
      const held = POTION_IDS.some((id) => this.gameState.getPotion(id) > 0);
      this.showStrifeNotice(held ? LONELY_POTION_MESSAGE : noPotionsMessage());
      return;
    }
    this.showPotionUI();
  },

  showPotionUI(notice = '') {
    this.focusedButtonIndex = 0;
    this.currentPhase = 'potion';
    this.commandPrompt = '==> Drink a POTION...';
    this.potionNotice = notice;
    this.render();
  },

  // Shows a line on the strife menu (the battle log is only drawn while a turn plays) and gives the menu back.
  showStrifeNotice(message) {
    this.strifeNotice = message;
    this.currentPhase = 'selecting';
    this.commandPrompt = '==> What will you do?';
    this.render();
  },

  // Shown on the strife menu only; any other phase drops it, and the next strife click clears it.
  renderStrifeNotice() {
    if (this.currentPhase !== 'selecting' || !this.strifeNotice) return '';
    return `<div class="strife-notice">${escapeHtml(this.strifeNotice)}</div>`;
  },

  closePotionMenu() {
    if (this.potionPick) { this.potionPick.onCancel(); return; }
    this.potionNotice = '';
    this.currentPhase = 'selecting';
    this.commandPrompt = '==> What will you do?';
    this.render();
  },

  // A potion picked: in a squad with living allies the target step comes first (ALCHEMIZE targets self or an ally).
  handlePotionSelection(potionId) {
    // A fraymotif that asks for a potion (potionThenEnemy) takes the pick; nothing is drunk here.
    if (this.potionPick) { this.potionPick.onPick(potionId); return; }
    if (this.livingAllyTargets().length > 1) {
      this.showPotionTargetUI(potionId);
      return;
    }
    this.givePotion(potionId, null);
  },

  givePotion(potionId, targetId) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Drinking a potion...';
    this.potionNotice = '';
    this.render();

    if (this.onPotionSelected) {
      this.onPotionSelected(potionId, targetId);
    }
  },

  // The living party members a potion can go to (the squad allies; empty in a 1 vs 1 fight).
  livingAllyTargets() {
    const combat = this.gameState && this.gameState.combatSystem;
    if (!combat || !combat.isSquad) return [];
    return combat.allies.filter(a => a.hp > 0);
  },

  // The target step: one button per living ally (who gets the potion) and BACK to the potion list.
  showPotionTargetUI(potionId) {
    this.pendingPotionId = potionId;
    this.currentPhase = 'potionTarget';
    this.commandPrompt = `==> Give the ${POTIONS[potionId].name} to...`;
    this.render();
  },

  renderPotionTargets() {
    const potionId = this.pendingPotionId;
    const potion = POTIONS[potionId];
    const rows = this.livingAllyTargets().map((ally) => {
      const reason = this.potionBlockReason(potionId, ally);
      const blocked = !!reason;
      return `
        <button class="potion-button potion-target-button${blocked ? ' is-capped' : ''}" data-potion-target-id="${escapeHtml(ally.id)}" data-tooltip="${escapeHtml([battlerName(ally), `HP ${ally.hp}/${ally.maxHp}`, reason || potion.stat].join('\n'))}">
          <span class="potion-name">${escapeHtml(battlerName(ally))}</span>
          <span class="potion-effect">HP ${ally.hp}/${ally.maxHp}</span>
        </button>`;
    }).join('');
    return `
      <div class="potion-panel">
        <div class="potion-panel-title">GIVE ${escapeHtml(potion ? potion.name.toUpperCase() : '')}</div>
        ${rows}
        <div class="potion-notice">${escapeHtml(this.potionNotice || '')}</div>
        <button class="potion-target-back-button">&lt; BACK TO POTIONS</button>
      </div>
    `;
  },

  attachPotionTargetHandlers() {
    this.container.querySelectorAll('.potion-target-button').forEach((button) => {
      button.addEventListener('click', () => {
        if (this.buttonCooldownActive || this.currentPhase !== 'potionTarget') return;
        const ally = this.livingAllyTargets().find(a => a.id === button.dataset.potionTargetId);
        const reason = ally ? this.potionBlockReason(this.pendingPotionId, ally) : 'That ally is down!';
        if (reason) {
          this.potionNotice = reason;
          this.render();
          return;
        }
        this.givePotion(this.pendingPotionId, ally.id);
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });
    const back = this.container.querySelector('.potion-target-back-button');
    if (back) {
      back.addEventListener('click', () => { this.potionNotice = ''; this.showPotionUI(); });
      this.bindHover(back);
    }
  },

  getPotionTooltip(potion, count, usable) {
    const lines = [
      potion.name.toUpperCase(),
      potion.heal ? `Effect: ${potion.stat}` : `Effect: ${potion.stat} for 4 turns`,
      `Held: ${count}`
    ];
    if (usable < count) lines.push(`Usable now: ${usable} (the rest need a partner)`);
    const reason = this.potionBlockReason(potion.id);
    lines.push(reason || 'Ready to drink');
    return lines.join('\n');
  },

  // One row per potion (name, effect, count) and the BACK button. Empty or capped rows get classes; the fill is static CSS.
  renderPotionSelection() {
    const notice = this.potionNotice || '';

    const rows = POTION_IDS.map((id, index) => {
      const potion = POTIONS[id];
      const count = this.gameState.getPotion(id);
      const usable = this.gameState.usablePotion(id);
      const blocked = !!this.potionBlockReason(id);
      const classes = ['potion-button', `potion-${potion.accent}`];
      if (usable <= 0) classes.push('is-empty');
      else if (blocked) classes.push('is-capped');
      return `
        <button class="${classes.join(' ')}" data-potion-index="${index}" data-potion-id="${id}" data-tooltip="${escapeHtml(this.getPotionTooltip(potion, count, usable))}">
          <span class="potion-name">${escapeHtml(potion.name)}</span>
          <span class="potion-effect">${escapeHtml(potion.stat)}</span>
          <span class="potion-count">x${count}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="potion-panel">
        <div class="potion-panel-title">ALCHEMIZE</div>
        ${rows}
        <div class="potion-notice">${escapeHtml(notice)}</div>
        <button class="potion-back-button">&lt; BACK TO STRIFE</button>
      </div>
    `;
  },

  // Click handlers for the potion rows and BACK. Called from attachButtonHandlers (battleUIHandlers.js).
  attachPotionHandlers() {
    this.container.querySelectorAll('.potion-button').forEach((button) => {
      button.addEventListener('click', () => {
        if (this.buttonCooldownActive || this.currentPhase !== 'potion') return;
        const potionId = button.dataset.potionId;
        const reason = this.potionBlockReason(potionId);
        if (reason) {
          this.potionNotice = reason;
          this.render();
          return;
        }
        this.handlePotionSelection(potionId);
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });

    const backButton = this.container.querySelector('.potion-back-button');
    if (backButton) {
      backButton.addEventListener('click', () => this.closePotionMenu());
      this.bindHover(backButton);
    }
  }
};
