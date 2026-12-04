// battleUI.js: BattleUI core (constructor, state, show/hide, render dispatch, data updates).
// Rendering, tooltips, Fraymotif menu, log, animations and input wiring live in battleUI*.js helper modules and are
// mixed into the prototype below, so every method keeps its original name and `this` binding.

import { BattleUIInput } from './battleUIInput.js';
import { getCharacterAspect, getAspectColor } from '../constants.js';
import { panelMethods } from './battleUIPanels.js';
import { badgeMethods } from './battleUIBadges.js';
import { fraymotifMethods } from './battleUIFraymotif.js';
import { logMethods } from './battleUILog.js';
import { animationMethods } from './battleUIAnimations.js';
import { handlerMethods } from './battleUIHandlers.js';
import { effectMethods } from './battleUIEffects.js';

class BattleUI {
  constructor(gameState) {
    this.gameState = gameState;
    this.container = null;
    this.isVisible = false;
    this.currentPhase = 'selecting';
    this.animating = false;
    this.commandPrompt = '';
    this.focusedButtonIndex = 0;
    this.keyboardNavigationEnabled = true;
    this.lastPlayerHP = null;
    this.lastEnemyHP = null;
    this.messageDisplayTimeout = null;
    this.waitingForSpace = false;
    this.buttonCooldownActive = false;
    this.cooldownDuration = 4500;

    this.textRenderer = new BattleTextRenderer();
    this.textRenderer.onTypeUpdate = (index) => this.refreshBattleLog(index);
    this.fraymotifNotice = '';
    this.animations = new BattleAnimations();
    this.inputHandler = new BattleUIInput(this);

    this.init();
  }

  get battleMessages() {
    return this.textRenderer.getMessages();
  }

  set battleMessages(messages) {
    this.textRenderer.setMessages(messages);
  }

  clearMessages() {
    this.textRenderer.clearMessages();
  }

  init() {
    this.container = document.getElementById('combatUI');
    if (!this.container) {
      console.error('Combat UI container not found');
      return;
    }

    this.animations.setContainer(this.container);
    this.setupEventListeners();
  }
  
  
  show(combatData) {
    this.isVisible = true;
    this.combatData = combatData;
    this.currentPhase = 'intro';
    this.container.style.display = 'block';
    this.fxClear();
    this.fxBaseline(combatData);

    // Initialize HP tracking for animations
    this.lastPlayerHP = combatData.player.hp;
    this.lastEnemyHP = combatData.enemy.hp;

    this.render();

    this.playIntroAnimation(() => {
      this.currentPhase = 'selecting';
      this.render();
    });
  }
  
  hide() {
    this.isVisible = false;
    this.container.style.display = 'none';
    this.fxClear();
    this.inputHandler.cleanup();
  }
  
  
  getAspectColor(characterId) {
    const aspect = getCharacterAspect(characterId);
    return getAspectColor(aspect);
  }
  
  render() {
    if (!this.combatData) return;

    const { player, enemy } = this.combatData;
    const aspectColor = this.getAspectColor(player.id);

    this.container.innerHTML = `
      <div class="battle-screen" style="position: relative; width: 100%; height: 100%; display: flex; flex-direction: column;">
        ${this.renderActionPanel(player, aspectColor)}
        ${this.currentPhase !== 'fraymotif' ? this.renderBattleField(player, enemy, aspectColor) : this.renderFragmotifBackground(player, aspectColor)}
        ${this.renderTooltipElement(aspectColor)}
      </div>
    `;

    this.attachMoveHandlers();
    this.renderHealthVitals(player, enemy);
    this.inputHandler.setupKeyboardNavigation();
    this.startButtonCooldown();
    this.fxAfterRender();
  }

  
  

  
  

  
  updateCombatData(combatData, opts = {}) {
    if (!combatData) return;
    this.fxOnHpChange(combatData, opts);

    const oldPlayerHP = this.lastPlayerHP !== null ? this.lastPlayerHP : combatData.player.hp;
    const oldEnemyHP = this.lastEnemyHP !== null ? this.lastEnemyHP : combatData.enemy.hp;

    this.combatData = combatData;
    this.fxRefreshBadges();

    if (oldPlayerHP !== combatData.player.hp) {
      this.animations.animateHealthBar('player', oldPlayerHP, combatData.player.hp, combatData.player.maxHp, this.container);
    }

    if (oldEnemyHP !== combatData.enemy.hp) {
      this.animations.animateHealthBar('enemy', oldEnemyHP, combatData.enemy.hp, combatData.enemy.maxHp, this.container);
    }

    this.lastPlayerHP = combatData.player.hp;
    this.lastEnemyHP = combatData.enemy.hp;
  }

  updateHealthBars() {
    if (!this.combatData) return;

    const { player, enemy } = this.combatData;
    const playerHPPercent = (player.hp / player.maxHp) * 100;
    const enemyHPPercent = (enemy.hp / enemy.maxHp) * 100;

    const playerDamageBar = this.container.querySelector('.player-panel .hp-bar > div > div:first-child');
    const playerHealthBar = this.container.querySelector('.player-panel .hp-bar > div > div:last-child');
    const enemyDamageBar = this.container.querySelector('.enemy-panel .hp-bar > div > div:first-child');
    const enemyHealthBar = this.container.querySelector('.enemy-panel .hp-bar > div > div:last-child');

    if (playerDamageBar && playerHealthBar) {
      playerDamageBar.style.width = `${100 - playerHPPercent}%`;
      playerHealthBar.style.width = `${playerHPPercent}%`;
    }

    if (enemyDamageBar && enemyHealthBar) {
      enemyDamageBar.style.width = `${100 - enemyHPPercent}%`;
      enemyHealthBar.style.width = `${enemyHPPercent}%`;
    }

  }

}

Object.assign(BattleUI.prototype, panelMethods, badgeMethods, fraymotifMethods, logMethods, animationMethods, handlerMethods, effectMethods);

export { BattleUI };
