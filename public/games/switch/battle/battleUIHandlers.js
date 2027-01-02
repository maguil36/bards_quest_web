// battleUIHandlers.js: event wiring: document keyboard listeners, the click-to-finish log, and the click and hover
// handlers of the strife, Fraymotif, potion and back buttons.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities, missingPartners, partnerNames, pooledCharge } from './battleFraymotifData.js';
import { TOUCH } from '../gameKeys.js';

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

    // Escape in a sub-menu (Fraymotif, potion, ALTERNATE) goes back to the main strife menu without using the turn, as
    // its BACK TO STRIFE button does. Capture phase and stopped, so the same press does not also open the settings
    // window. On the main menu Esc is left alone: the global listener (gameInput.js) opens the settings window (in a
    // squad, battleUIParty.js first takes it to undo the previous ally's pick). The target step has its own Esc.
    const backToStrife = { fraymotif: () => this.closeFraymotifMenu(), potion: () => this.closePotionMenu(), alternate: () => this.closeAlternateMenu(), potionTarget: () => this.closePotionMenu() };
    document.addEventListener('keydown', (e) => {
      if (!this.isVisible || e.key !== 'Escape' || this.targetMode) return;
      const close = backToStrife[this.currentPhase];
      if (!close) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) close();
    }, true);

    // Clicking the battle log finishes the line that is typing.
    this.container.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('.battle-log') && this.textRenderer.isTyping()) {
        this.textRenderer.finishTyping();
      }
    });

    // On a touch screen a tap outside the options takes back a first tap: the next tap on an option is a first tap again.
    document.addEventListener('pointerdown', (e) => {
      if (!TOUCH || !this.tapArmed || e.pointerType === 'mouse') return;
      if (e.target.closest && e.target.closest('.action-button, .fraymotif-ability-button')) return;
      this.tapArmed = null;
      this.hideTooltip();
    }, true);
  },

  attachButtonHandlers() {
    if (!this.container) {
      console.warn('attachButtonHandlers: container is null or undefined');
      return;
    }

    this.container.querySelectorAll('.action-button').forEach((button) => {
      button.addEventListener('click', (e) => {
        if (this.firstTap(e, button)) return;
        // Buttons are disabled for the 600 ms cooldown after each render, and only the 'selecting' phase takes a
        // choice: during the intro (which the cooldown can end before) or a turn in progress, a click does nothing.
        if (this.buttonCooldownActive || this.currentPhase !== 'selecting') return;

        const action = e.currentTarget.dataset.action;
        this.strifeNotice = '';

        if (action === 'anthem') {
          this.showFraymotifUI();
          return;
        }

        if (action === 'alchemize') {
          this.openPotionMenu();
          return;
        }

        if (action === 'alternate') {
          this.openAlternateMenu();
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
        if (this.firstTap(e, button)) return;
        const abilityIndex = parseInt(e.currentTarget.dataset.fraymotifIndex);
        const player = this.combatData?.player;
        const fraymotifCharge = player?.fraymotifCharge || 0;
        const ability = getFraymotifAbilities(player?.id)[abilityIndex];

        if (!isNaN(abilityIndex) && ability) {
          const allies = this.strifeAllies();
          const missing = missingPartners(ability, allies);
          const pool = pooledCharge(ability, fraymotifCharge, allies);
          if (missing.length) {
            this.fraymotifNotice = `Needs ${partnerNames(missing)} in the strife!`;
            this.render();
          } else if (pool < ability.cost) {
            this.fraymotifNotice = `Not enough charge (${pool}/${ability.cost})`;
            this.render();
          } else {
            this.handleFragmotifSelection(abilityIndex);
          }
        }
      });
      this.bindHover(button);
      button.addEventListener('mouseleave', () => this.hideTooltip());
    });

    const fraymotifBackButton = this.container.querySelector('.fraymotif-back-button');
    if (fraymotifBackButton) {
      fraymotifBackButton.addEventListener('click', () => this.closeFraymotifMenu());
      this.bindHover(fraymotifBackButton);
    }

    this.attachPotionHandlers();
    this.attachPotionTargetHandlers();
    this.attachAlternateHandlers();
  },

  // On a touch screen a finger cannot hover, so a tap on a strife option or a Fraymotif ability is a first tap: it moves
  // the focus there and shows its tooltip at once, ending with "Tap again to use it". The next tap on that button uses
  // it. Only real taps count (e.isTrusted): a keyboard press uses the focused button at once. Returns true when the
  // click must stop here. A strife option that cannot be used now (the cooldown, or another phase) only shows its tooltip.
  firstTap(e, button) {
    if (!TOUCH || !e.isTrusted) return false;
    const isStrife = button.classList.contains('action-button');
    const unusable = isStrife && (this.buttonCooldownActive || this.currentPhase !== 'selecting');
    if (!unusable && this.tapArmed === button) {
      this.tapArmed = null;
      return false;
    }
    this.tapArmed = unusable ? null : button;
    const allButtons = this.inputHandler.getNavigableButtons();
    const buttonIndex = allButtons.indexOf(button);
    if (buttonIndex !== -1) {
      this.focusedButtonIndex = buttonIndex;
      this.inputHandler.updateButtonFocus(allButtons);
    }
    // The focus above starts a 2 s wait for a strife option; a tap shows the tooltip at once instead.
    this.cancelTooltipDelay();
    if (isStrife) {
      this.tooltipButton = button;
      button.classList.add('tip-shown');
    }
    this.displayTooltip(button);
    return true;
  },

  // Hovering a button moves the keyboard focus to it (so the focus ring and tooltip follow the mouse).
  bindHover(button) {
    button.addEventListener('mouseenter', () => {
      // Entering a button starts its tooltip wait afresh, even if keyboard focus was already resting on it.
      this.hideTooltip();
      const allButtons = this.inputHandler.getNavigableButtons();
      const buttonIndex = allButtons.indexOf(button);
      if (buttonIndex !== -1) {
        this.focusedButtonIndex = buttonIndex;
        this.inputHandler.updateButtonFocus(allButtons);
      }
    });
  }
};
