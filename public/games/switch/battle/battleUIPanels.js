// battleUIPanels.js: battle field (sprites, HEALTH VIAL gauges) and the action panel (main strife menu with its option art).
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.
// Static styling lives in css/switch-battle.css. Values that change (HP widths, colours) are set with CSSOM in battleUI.js.

import { escapeHtml } from './battleUIShared.js';
import { spriteUrl } from './battleUIParty.js';
import { vialMarkup } from './battleVial.js';

export const panelMethods = {
  renderBattleField(player, enemy) {
    // A squad battle draws every combatant (battleUIParty.js); a 1 vs 1 keeps the two-sprite stage below, unchanged.
    if (this.squadView) return this.renderSquadField();
    return `
      <div class="battlefield">
        <!-- Enemy sprite and HP panel -->
        <div class="enemy-sprite-container">
          <div class="enemy-sprite">
            <img src="${spriteUrl(enemy.id)}" alt="Enemy" class="battle-sprite-img">
          </div>
        </div>

        <div class="enemy-panel">
          ${this.renderBattlerBadges(enemy, 'enemy')}
          <div class="enemy-info-box">
            <div class="hp-wrap hp-wrap-enemy">${vialMarkup()}</div>
          </div>
        </div>

        <!-- Player sprite and HP panel -->
        <div class="player-sprite-container">
          <div class="player-sprite">
            <img src="/games/switch/images/battleUI/battle_sprites/${player.id}_idle_0.png" alt="Player" class="battle-sprite-img">
          </div>
        </div>

        <div class="player-panel">
          ${this.renderBattlerBadges(player, 'player')}
          <div class="hp-wrap hp-wrap-player">${vialMarkup()}</div>
        </div>
      </div>
    `;
  },

  // Lifts each 1 vs 1 HEALTH VIAL to just over its battler's head: the sprite box's height (its image may still be loading, so
  // again on load). A squad stage places its vials in CSS (switch-battle-party.css).
  placeSoloPanels() {
    if (this.squadView || !this.container) return;
    for (const side of ['player', 'enemy']) {
      const box = this.container.querySelector(`.${side}-sprite-container`);
      const panel = this.container.querySelector(`.${side}-panel`);
      const img = box && box.querySelector('img');
      if (!panel || !img) continue;
      const place = () => {
        if (!panel.isConnected) return;
        const h = box.offsetHeight;
        if (h > 40) panel.style.bottom = `${20 + h + 2}px`; // the container's own 20 px, then 2 px of air
      };
      if (img.complete) place();
      else img.addEventListener('load', place, { once: true });
    }
  },

  renderActionPanel(player, aspectColor) {
    if (this.currentPhase === 'intro' || this.currentPhase === 'selecting') {
      return this.renderMainMenu(aspectColor);
    } else if (this.currentPhase === 'fraymotif') {
      return this.renderFragmotifSelection(player, aspectColor);
    } else if (this.currentPhase === 'potion') {
      return this.renderPotionSelection(player);
    } else if (this.currentPhase === 'potionTarget') {
      return this.renderPotionTargets();
    } else if (this.currentPhase === 'alternate') {
      return this.renderAlternateSelection();
    } else if (this.currentPhase === 'animating') {
      return this.renderBattleLog();
    }

    return '';
  },

  // Strife options as art buttons. The ANTHEM (fraymotif) option is drawn with a charge fill (clip-path).
  renderMainMenu(aspectColor) {
    // The commanded ally (in a 1 vs 1 battle that is the character you play).
    const characterId = this.combatData?.player?.id || this.gameState.getCurrentCharacter().id;
    const strifeOptions = window.STRIFE_OPTIONS[characterId] || window.STRIFE_OPTIONS.opal;

    const buttons = strifeOptions.map(option => ({
      id: option.id,
      label: option.name,
      description: option.tooltip,
      image: `strife_options/${option.id}.png`
    }));

    // The art is built after insertion, so the buttons exist before their images load.
    setTimeout(() => {
      buttons.forEach(btn => {
        const buttonElement = document.querySelector(`[data-action="${btn.id}"]`);
        if (!buttonElement) return;
        buttonElement.innerHTML = '';

        if (btn.id === 'anthem') {
          const fraymotifCharge = this.combatData?.player?.fraymotifCharge || 0;
          const chargePercent = Math.min(100, (fraymotifCharge / 1000) * 100);

          const container = document.createElement('div');
          container.className = 'anthem-art';

          const imgGreyed = document.createElement('img');
          imgGreyed.src = `/games/switch/images/battleUI/${btn.image}`;
          imgGreyed.className = 'action-icon anthem-grey';
          container.appendChild(imgGreyed);

          const imgColor = document.createElement('img');
          imgColor.src = `/games/switch/images/battleUI/${btn.image}`;
          imgColor.className = 'action-icon anthem-color';
          imgColor.style.clipPath = `inset(0 ${100 - chargePercent}% 0 0)`;
          container.appendChild(imgColor);

          buttonElement.appendChild(container);
        } else {
          const img = document.createElement('img');
          img.src = `/games/switch/images/battleUI/${btn.image}`;
          img.className = 'action-icon';
          img.onerror = () => {
            const label = document.createElement('div');
            label.className = 'action-label';
            label.textContent = `>${btn.label.toUpperCase()}`;
            label.style.borderColor = aspectColor;
            img.replaceWith(label);
          };
          buttonElement.appendChild(img);
        }
      });

      this.inputHandler.setupKeyboardNavigation();
    }, 0);

    return `
      <div class="actions">
        ${buttons.map(btn => `<button class="action-button" data-action="${btn.id}" data-tooltip="${escapeHtml(btn.description || '')}"></button>`).join('')}
      </div>
    `;
  }
};
