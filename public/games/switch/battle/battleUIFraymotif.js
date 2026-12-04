// battleUIFraymotif.js: Fraymotif selection menu, its charge meter and the Fraymotif background.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities, getFraymotifBackground } from './battleFraymotifData.js';
import { escapeHtml } from './battleUIShared.js';

// Charge is capped at 1000 (the full bar).
export const FRAYMOTIF_CHARGE_MAX = 1000;

export const fraymotifMethods = {
  // Charge bar for the fraymotif menu. Its fill width is set by applyDynamicStyles (battleUI.js).
  renderFragmotifMeter(player) {
    const charge = Math.max(0, Math.min(FRAYMOTIF_CHARGE_MAX, player?.fraymotifCharge || 0));

    return `
      <div class="fraymotif-meter">
        <div class="fraymotif-meter-labels">
          <span>CHARGE</span>
          <span>${charge}/${FRAYMOTIF_CHARGE_MAX}</span>
        </div>
        <div class="fraymotif-meter-track">
          <div class="fraymotif-meter-fill"></div>
        </div>
      </div>
    `;
  },

  renderFragmotifSelection(player, aspectColor) {
    const fraymotifAbilities = getFraymotifAbilities(player.id);
    const charge = player.fraymotifCharge || 0;
    const notice = this.fraymotifNotice || '';

    // Names are drawn to canvas after insertion, like the other menus.
    setTimeout(() => {
      fraymotifAbilities.forEach((ability, index) => {
        const abilityButton = document.querySelector(`[data-fraymotif-index="${index}"]`);
        if (abilityButton) {
          abilityButton.innerHTML = '';
          const canvas = this.createPixelatedText(ability.name, {
            color: charge >= ability.cost ? '#ffd700' : '#888',
            bgColor: 'transparent',
            shadowColor: null,
            shadowOffset: 0,
            scale: 1.75,
            dilate: false,
            baseFontSize: 14
          });
          // Long names shrink to fit the button instead of overflowing it.
          canvas.style.maxWidth = '100%';
          canvas.style.height = 'auto';
          abilityButton.appendChild(canvas);
        }
      });

      const backButton = document.querySelector('.fraymotif-back-button');
      if (backButton) {
        backButton.innerHTML = '';
        const canvas = this.createPixelatedText('< BACK TO STRIFE', {
          color: '#ffffff',
          bgColor: 'transparent',
          shadowColor: null,
          shadowOffset: 0,
          scale: 1.5,
          dilate: false,
          baseFontSize: 14
        });
        backButton.appendChild(canvas);
      }

      this.inputHandler.setupKeyboardNavigation();
    }, 0);

    return `
      <div class="fraymotif-panel">
        ${this.renderFragmotifMeter(player)}

        ${fraymotifAbilities.map((ability, index) => {
          const ready = charge >= ability.cost;
          return `
            <button class="fraymotif-ability-button${ready ? ' is-ready' : ''}" data-fraymotif-index="${index}" data-tooltip="${escapeHtml(this.getFraymotifTooltip(ability, charge))}"></button>
          `;
        }).join('')}

        <div class="fraymotif-notice">${escapeHtml(notice)}</div>

        <button class="fraymotif-back-button"></button>
      </div>
    `;
  },

  renderFragmotifBackground() {
    return '<div class="fraymotif-background"></div>';
  },

  showFraymotifUI() {
    this.focusedButtonIndex = 0;
    this.currentPhase = 'fraymotif';
    this.commandPrompt = '==> Choose a FRAYMOTIF...';
    this.fraymotifNotice = '';
    this.render();
  },

  handleFragmotifSelection(abilityIndex) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Activating FRAYMOTIF...';
    this.render();

    if (this.onFragmotifSelected) {
      this.onFragmotifSelected(abilityIndex);
    }
  },

  // Sets the Fraymotif background image for the player (used after the background element is rendered).
  fraymotifBackgroundUrl(playerId) {
    return `url('/games/switch/images/battleUI/${getFraymotifBackground(playerId)}')`;
  }
};
