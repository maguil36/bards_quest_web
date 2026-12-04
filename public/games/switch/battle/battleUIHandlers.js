// battleUIHandlers.js: event wiring: document keyboard listeners, the click-to-finish log, and the click and hover
// handlers of the strife, Fraymotif and back buttons.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities } from './battleFraymotifData.js';

export const handlerMethods = {
  setupEventListeners() {
    // Capture phase: SPACE finishes a line that is still typing before the
    // wait-for-input and strife keyboard handlers see the same press.
    document.addEventListener('keydown', (e) => {
      if (!this.isVisible || e.repeat) return;
      if ((e.key === ' ' || e.key === 'Spacebar') && this.textRenderer.isTyping()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.textRenderer.finishTyping();
      }
    }, true);

    // Clicking the battle log finishes the line that is typing.
    this.container.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('.battle-log') && this.textRenderer.isTyping()) {
        this.textRenderer.finishTyping();
      }
    });
  },

  attachButtonHandlers() {
    if (!this.container) {
      console.warn('attachButtonHandlers: container is null or undefined');
      return;
    }

    this.container.querySelectorAll('.action-button').forEach((button) => {
      button.addEventListener('click', (e) => {
        // Buttons are disabled for the cooldown, so mashing does not skip the animations.
        if (this.buttonCooldownActive) return;

        const action = e.currentTarget.dataset.action;

        if (action === 'anthem') {
          this.showFraymotifUI();
          return;
        }

        if (this.onStrifeAction) {
          this.onStrifeAction(action);
        }
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });

    this.container.querySelectorAll('.fraymotif-ability-button').forEach((button) => {
      button.addEventListener('click', (e) => {
        const abilityIndex = parseInt(e.currentTarget.dataset.fraymotifIndex);
        const player = this.combatData?.player;
        const fraymotifCharge = player?.fraymotifCharge || 0;
        const ability = getFraymotifAbilities(player?.id)[abilityIndex];

        if (!isNaN(abilityIndex) && ability) {
          if (fraymotifCharge >= ability.cost) {
            this.handleFragmotifSelection(abilityIndex);
          } else {
            this.fraymotifNotice = `Not enough charge (${fraymotifCharge}/${ability.cost})`;
            this.render();
          }
        }
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });

    const fraymotifBackButton = this.container.querySelector('.fraymotif-back-button');
    if (fraymotifBackButton) {
      fraymotifBackButton.addEventListener('click', () => {
        this.currentPhase = 'selecting';
        this.commandPrompt = '==> What will you do?';
        this.fraymotifNotice = '';
        this.render();
      });
      this.bindHover(fraymotifBackButton);
    }
  },

  // Hovering a button moves the keyboard focus to it (so the focus ring and tooltip follow the mouse).
  bindHover(button) {
    button.addEventListener('mouseenter', () => {
      const allButtons = this.inputHandler.getNavigableButtons();
      const buttonIndex = allButtons.indexOf(button);
      if (buttonIndex !== -1) {
        this.focusedButtonIndex = buttonIndex;
        this.inputHandler.updateButtonFocus(allButtons);
      }
    });
  }
};
