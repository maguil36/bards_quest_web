// battleUIIntel.js: Austine's counter preview while he holds the Ability Amulet. The box shows the enemy's planned move
// (NEXT) and the best strife option for it (BEST), and the BEST button gets the strife-best class.
// Mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance. Styles: css/switch-battle.css.
// Built with DOM calls (no innerHTML, no style attributes) so it runs under the site CSP.

import { bestCounterOption } from './battleAI.js';
import { STRIFE_OPTIONS } from './battleCombatData.js';

const AMULET = 'ability_amulet';

export const intelMethods = {
  // The preview is on only while Austine is the fighter and holds the amulet.
  isIntelActive() {
    const player = this.combatData?.player;
    return !!player && player.id === 'austine' && this.gameState.canUseItem('austine', AMULET);
  },

  // Called after every render (battleUI.render). Rebuilds the box from the current state, or removes it.
  mountIntelPanel() {
    const host = this.container ? this.container.querySelector('.battle-screen') : null;
    if (!host || !this.combatData) return;

    // Hidden while the fraymotif menu covers the battlefield; the render that closes it mounts it again.
    if (!this.isIntelActive() || this.currentPhase === 'fraymotif') {
      this.removeIntelPanel();
      return;
    }

    if (!this.intelEl) {
      this.intelEl = document.createElement('div');
      this.intelEl.className = 'battle-intel';
      this.intelEl.setAttribute('aria-live', 'polite');
      this.intelNextEl = document.createElement('p');
      this.intelNextEl.className = 'battle-intel-next';
      this.intelBestEl = document.createElement('p');
      this.intelBestEl.className = 'battle-intel-best';
      this.intelEl.append(this.intelNextEl, this.intelBestEl);
    }
    host.appendChild(this.intelEl);

    const { player, enemy } = this.combatData;
    // The planned index is only set between the player's choice and the enemy's move (see BattleController._beginPlayerTurn).
    const plannedIndex = enemy.plannedMoveIndex;
    const planned = Number.isInteger(plannedIndex) && enemy.moves ? enemy.moves[plannedIndex] || null : null;
    const best = planned ? bestCounterOption(player, enemy, planned, STRIFE_OPTIONS[player.id] || []) : null;

    this.intelNextEl.textContent = `NEXT: ${planned ? planned.name : '...'}`;
    this.intelBestEl.textContent = `BEST: ${best ? best.name : '--'}`;
    this.highlightBestStrife(best);
  },

  // Gold pulse on the best option's button, only while the player is choosing.
  highlightBestStrife(best) {
    if (!this.container) return;
    this.container.querySelectorAll('.action-button.strife-best').forEach(button => {
      button.classList.remove('strife-best');
    });
    if (!best || this.currentPhase !== 'selecting') return;
    const button = this.container.querySelector(`.action-button[data-action="${best.id}"]`);
    if (button) button.classList.add('strife-best');
  },

  removeIntelPanel() {
    if (this.intelEl) this.intelEl.remove();
    this.intelEl = null;
    this.intelNextEl = null;
    this.intelBestEl = null;
  }
};
