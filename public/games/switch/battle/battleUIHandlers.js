// battleUIHandlers.js: event wiring: keyboard/click listeners, move button handlers and move selection.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities } from './battleFraymotifData.js';

export const handlerMethods = {
  setupEventListeners() {

    document.addEventListener('keydown', (e) => {
      if (!this.isVisible) return;

      if (e.key === 'Escape' && this.currentPhase === 'menu') {
        this.currentPhase = 'selecting';
        this.render();
      }
    });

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

  attachMoveHandlers() {
    if (!this.container) {
      console.warn('attachMoveHandlers: container is null or undefined');
      return;
    }

    const actionButtons = this.container.querySelectorAll('.action-button');
    actionButtons.forEach((button, index) => {
      button.addEventListener('click', (e) => {
        if (this.buttonCooldownActive) {
          const remainingMs = this.cooldownDuration - this.cooldownElapsed;
          const remainingSec = (remainingMs / 1000).toFixed(2);
          console.log('[COOLDOWN] ❌ Button click BLOCKED - cooldown still active');
          console.log('[COOLDOWN] Remaining time:', remainingSec + 's');
          console.log('[COOLDOWN] Action attempted:', e.currentTarget.dataset.action);
          return;
        }

        const action = e.currentTarget.dataset.action;
        console.log('[COOLDOWN] ✅ Button click ALLOWED - cooldown inactive');
        console.log('[COOLDOWN] Action selected:', action);

        if (action === 'anthem') {
          this.showFraymotifUI();
          return;
        }

        if (this.onStrifeAction) {
          this.onStrifeAction(action);
        }
      });

      button.addEventListener('mouseenter', (e) => {
        const allButtons = this.inputHandler.getNavigableButtons();
        const buttonIndex = allButtons.indexOf(e.currentTarget);
        if (buttonIndex !== -1) {
          this.focusedButtonIndex = buttonIndex;
          this.inputHandler.updateButtonFocus(allButtons);
        }
      });

      button.addEventListener('mouseleave', (e) => {
        // Keep the focus on this button for keyboard nav continuity; only the tooltip goes.
        this.hideTooltip();
      });
    });

    const fraymotifButtons = this.container.querySelectorAll('.fraymotif-ability-button');
    fraymotifButtons.forEach(button => {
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

      button.addEventListener('mouseenter', (e) => {
        const allButtons = this.inputHandler.getNavigableButtons();
        const buttonIndex = allButtons.indexOf(e.currentTarget);
        if (buttonIndex !== -1) {
          this.focusedButtonIndex = buttonIndex;
          this.inputHandler.updateButtonFocus(allButtons);
        }
      });

      button.addEventListener('mouseleave', (e) => {
        this.hideTooltip();
      });
    });

    const moveButtons = this.container.querySelectorAll('.move-button');
    moveButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const moveIndex = parseInt(e.currentTarget.dataset.moveIndex);
        const fraymotifIndex = parseInt(e.currentTarget.dataset.fraymotifIndex);

        if (!isNaN(moveIndex)) {
          this.handleMoveSelection(moveIndex);
        } else if (!isNaN(fraymotifIndex)) {
          this.handleMoveSelection(fraymotifIndex);
        }
      });

      button.addEventListener('mouseenter', (e) => {
        const allButtons = this.inputHandler.getNavigableButtons();
        const buttonIndex = allButtons.indexOf(e.currentTarget);
        if (buttonIndex !== -1) {
          this.focusedButtonIndex = buttonIndex;
          this.inputHandler.updateButtonFocus(allButtons);
        }
      });

      button.addEventListener('mouseleave', (e) => {
        // Keep the focus on this button for keyboard nav continuity
      });
    });

    const backButton = this.container.querySelector('.back-button');
    if (backButton) {
      backButton.addEventListener('click', () => {
        this.currentPhase = 'selecting';
        this.commandPrompt = '==> What will you do?';
        this.render();
      });

      backButton.addEventListener('mouseenter', () => {
        const allButtons = this.inputHandler.getNavigableButtons();
        const buttonIndex = allButtons.indexOf(backButton);
        if (buttonIndex !== -1) {
          this.focusedButtonIndex = buttonIndex;
          this.inputHandler.updateButtonFocus(allButtons);
        }
      });

      backButton.addEventListener('mouseleave', () => {
        // Keep the focus on this button for keyboard nav continuity
      });
    }

    const fraymotifBackButton = this.container.querySelector('.fraymotif-back-button');
    if (fraymotifBackButton) {
      fraymotifBackButton.addEventListener('click', () => {
        this.currentPhase = 'selecting';
        this.commandPrompt = '==> What will you do?';
        this.fraymotifNotice = '';
        this.render();
      });

      fraymotifBackButton.addEventListener('mouseenter', () => {
        const allButtons = this.inputHandler.getNavigableButtons();
        const buttonIndex = allButtons.indexOf(fraymotifBackButton);
        if (buttonIndex !== -1) {
          this.focusedButtonIndex = buttonIndex;
          this.inputHandler.updateButtonFocus(allButtons);
        }
      });

      fraymotifBackButton.addEventListener('mouseleave', () => {
        // Keep the focus on this button for keyboard nav continuity
      });
    }
  },

  handleMoveSelection(moveIndex) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Engaging in STRIFE...';
    this.render();

    if (this.onMoveSelected) {
      this.onMoveSelected(moveIndex);
    }
  }
};
