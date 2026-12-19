// battleUIInput.js: BattleUIInput: keyboard navigation (arrows, W/S, Space, Enter) and the focus ring over the visible buttons.
// Mixed into a BattleUI instance as `inputHandler` (created by battleUI.js).

export class BattleUIInput {
  constructor(battleUI) {
    this.battleUI = battleUI;
    this.keydownListener = null;
  }

  setupKeyboardNavigation() {
    if (this.keydownListener) {
      document.removeEventListener('keydown', this.keydownListener);
    }

    this.keydownListener = (e) => {
      const buttons = this.getNavigableButtons();
      if (buttons.length === 0) return;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        this.battleUI.focusedButtonIndex = (this.battleUI.focusedButtonIndex - 1 + buttons.length) % buttons.length;
        this.updateButtonFocus(buttons);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        this.battleUI.focusedButtonIndex = (this.battleUI.focusedButtonIndex + 1) % buttons.length;
        this.updateButtonFocus(buttons);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (e.repeat || this.battleUI.buttonCooldownActive) return;
        buttons[this.battleUI.focusedButtonIndex]?.click();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!this.battleUI.buttonCooldownActive) {
          buttons[this.battleUI.focusedButtonIndex]?.click();
        }
      }
    };

    document.addEventListener('keydown', this.keydownListener);

    const buttons = this.getNavigableButtons();
    if (buttons.length > 0) {
      this.updateButtonFocus(buttons);
    }
  }

  // The buttons that can take focus, in order: strife options, Fraymotif abilities and back, then potion rows and back, then the ALTERNATE rows and back.
  getNavigableButtons() {
    const container = this.battleUI.container;
    const buttons = [
      ...container.querySelectorAll('.action-button'),
      ...container.querySelectorAll('.fraymotif-ability-button'),
      ...container.querySelectorAll('.fraymotif-back-button'),
      ...container.querySelectorAll('.potion-button'),
      ...container.querySelectorAll('.potion-back-button'),
      ...container.querySelectorAll('.alt-button'),
      ...container.querySelectorAll('.alt-back-button')
    ];
    return buttons.filter(btn => btn.offsetParent !== null);
  }

  updateButtonFocus(buttons) {
    buttons.forEach((btn, index) => {
      // The focused button also gets the is-focused class (css/switch-battle.css styles the aspect-coloured Fraymotif buttons with it).
      btn.classList.toggle('is-focused', index === this.battleUI.focusedButtonIndex);
      if (index === this.battleUI.focusedButtonIndex) {
        btn.style.transform = 'scale(1.05)';
        btn.style.boxShadow = '0 0 20px currentColor';
      } else {
        btn.style.transform = 'scale(1)';
        btn.style.boxShadow = 'none';
      }
    });

    // Keyboard focus and hover both show the focused option's tooltip.
    this.battleUI.showTooltipForButton(buttons[this.battleUI.focusedButtonIndex]);
  }

  cleanup() {
    if (this.keydownListener) {
      document.removeEventListener('keydown', this.keydownListener);
      this.keydownListener = null;
    }
  }
}
