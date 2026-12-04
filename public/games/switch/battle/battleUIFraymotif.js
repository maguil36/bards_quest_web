// battleUIFraymotif.js: Fraymotif selection menu, Fraymotif charge meter and background.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities, getFraymotifBackground } from './battleFraymotifData.js';
import { escapeHtml } from './battleUIShared.js';

export const fraymotifMethods = {
  // Charge bar for the fraymotif menu (charge is capped at 1000).
  renderFragmotifMeter(player) {
    const charge = Math.max(0, Math.min(1000, player?.fraymotifCharge || 0));
    const percent = (charge / 1000) * 100;

    return `
      <div class="fraymotif-meter" style="width: 100%; box-sizing: border-box;">
        <div style="
          display: flex;
          justify-content: space-between;
          font: 9px 'Press Start 2P', monospace;
          color: #ffd700;
          margin-bottom: 6px;
        ">
          <span>CHARGE</span>
          <span>${charge}/1000</span>
        </div>
        <div style="
          background: #222;
          border: 2px solid #ffd700;
          height: 14px;
          overflow: hidden;
        ">
          <div style="
            width: ${percent}%;
            height: 100%;
            background: linear-gradient(90deg, #ffd700 0%, #ffed4e 100%);
            transition: width 0.3s ease-out;
          "></div>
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
      <div class="fraymotif-panel" style="
        position: absolute;
        left: 16px;
        top: 140px;
        width: 384px;
        box-sizing: border-box;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        background: rgba(0,0,0,0.85);
        border: 3px solid #ffd700;
        z-index: 10;
      ">
        ${this.renderFragmotifMeter(player)}

        ${fraymotifAbilities.map((ability, index) => {
          const ready = charge >= ability.cost;
          return `
            <button class="fraymotif-ability-button" data-fraymotif-index="${index}" data-tooltip="${escapeHtml(this.getFraymotifTooltip(ability, charge))}" style="
              background: ${ready ? 'rgba(255,215,0,0.08)' : 'rgba(255,255,255,0.03)'};
              border: 2px solid ${ready ? '#ffd700' : '#555'};
              padding: 4px 10px;
              min-height: 36px;
              box-sizing: border-box;
              width: 100%;
              cursor: pointer;
              text-align: left;
              display: flex;
              align-items: center;
              opacity: ${ready ? 1 : 0.6};
              transition: all 0.2s;
            "></button>
          `;
        }).join('')}

        <div class="fraymotif-notice" style="
          min-height: 12px;
          font: 9px 'Press Start 2P', monospace;
          color: #ff6b6b;
        ">${escapeHtml(notice)}</div>

        <button class="fraymotif-back-button" style="
          background: transparent;
          border: none;
          padding: 4px 0;
          cursor: pointer;
          display: block;
          text-align: left;
        "></button>
      </div>
    `;
  },

  renderFragmotifBackground(player, aspectColor) {
    const backgroundImage = getFraymotifBackground(player.id);

    return `
      <div class="fraymotif-background" style="
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: center;
        background-image: url('/games/switch/images/battleUI/${backgroundImage}');
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
      ">
      </div>
    `;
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
  }
};
