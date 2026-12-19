// battleUIAlternate.js: the ALTERNATE picker (Alexis swaps weapon from her strife deck, Austine picks a bolt type). ALTERNATE
// opens this list instead of cycling; the turn is only used when a choice is made. BACK or Escape closes it unused.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.
// Same pattern as the potion menu (battleUIPotions.js). The swap itself is BattleController.useStrifeAction('alternate', id).

import { escapeHtml } from './battleUIShared.js';

export const alternateMethods = {
  // [{ id, name, detail, current }] from the combat system (battleCombatStrifeStatus.js getAlternateChoices).
  getAlternateChoices() {
    const combat = this.gameState && this.gameState.combatSystem;
    return combat && combat.player ? combat.getAlternateChoices() : [];
  },

  // The ALTERNATE button. With nothing to switch to the menu does not open: a notice shows and the turn stays.
  openAlternateMenu() {
    const combat = this.gameState && this.gameState.combatSystem;
    const reason = combat ? combat.strifeBlockReason('alternate') : '';
    if (reason) {
      this.showStrifeNotice(reason);
      return;
    }
    this.showAlternateUI();
  },

  showAlternateUI(notice = '') {
    const choices = this.getAlternateChoices();
    // Start on the first choice that is not already in use.
    const first = choices.findIndex(c => !c.current);
    this.focusedButtonIndex = Math.max(0, first);
    this.currentPhase = 'alternate';
    this.commandPrompt = '==> Choose with ALTERNATE...';
    this.alternateNotice = notice;
    this.render();
  },

  closeAlternateMenu() {
    this.alternateNotice = '';
    this.currentPhase = 'selecting';
    this.commandPrompt = '==> What will you do?';
    this.render();
  },

  handleAlternateSelection(choiceId) {
    const choice = this.getAlternateChoices().find(c => c.id === choiceId);
    if (!choice) return;
    if (choice.current) {
      this.showAlternateUI(`${choice.name} is already in use!`);
      return;
    }
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Switching...';
    this.alternateNotice = '';
    this.render();
    if (this.onAlternateSelected) this.onAlternateSelected(choiceId);
  },

  getAlternateTooltip(choice) {
    return [choice.name.toUpperCase(), choice.detail, choice.current ? 'In use right now' : 'Pick to switch (uses the turn)'].join('\n');
  },

  // One row per choice (name, type and power, an IN USE mark on the current one) and BACK.
  renderAlternateSelection() {
    const choices = this.getAlternateChoices();
    const rows = choices.map((choice, index) => `
        <button class="alt-button${choice.current ? ' is-current' : ''}" data-alt-index="${index}" data-alt-id="${escapeHtml(choice.id)}" data-tooltip="${escapeHtml(this.getAlternateTooltip(choice))}">
          <span class="alt-name">${escapeHtml(choice.name)}</span>
          <span class="alt-detail">${escapeHtml(choice.detail)}</span>
          <span class="alt-mark">${choice.current ? 'IN USE' : ''}</span>
        </button>
      `).join('');

    return `
      <div class="alt-panel">
        <div class="alt-panel-title">ALTERNATE</div>
        ${rows}
        <div class="alt-notice">${escapeHtml(this.alternateNotice || '')}</div>
        <button class="alt-back-button">&lt; BACK TO STRIFE</button>
      </div>
    `;
  },

  // Click handlers for the rows and BACK. Called from attachButtonHandlers (battleUIHandlers.js).
  attachAlternateHandlers() {
    this.container.querySelectorAll('.alt-button').forEach((button) => {
      button.addEventListener('click', () => {
        if (this.buttonCooldownActive || this.currentPhase !== 'alternate') return;
        this.handleAlternateSelection(button.dataset.altId);
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });

    const backButton = this.container.querySelector('.alt-back-button');
    if (backButton) {
      backButton.addEventListener('click', () => this.closeAlternateMenu());
      this.bindHover(backButton);
    }
  }
};
