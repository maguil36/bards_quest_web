// battleUI.js: BattleUI core (constructor, state, show/hide, render dispatch, data updates and the dynamic styles).
// The victory panel (battleUIVictory.js) is mounted into the screen after each render, so a render never removes it.
// Rendering, tooltips, Fraymotif menu, log, animations and input wiring live in battleUI*.js helper modules and are
// mixed into the prototype below, so every method keeps its original name and `this` binding.

import { playStatFx } from './battleStatFx.js';
import { BattleUIInput } from './battleUIInput.js';
import { getCharacterAspect, getAspectColor } from '../constants.js';
import { panelMethods } from './battleUIPanels.js';
import { badgeMethods } from './battleUIBadges.js';
import { fraymotifMethods } from './battleUIFraymotif.js';
import { logMethods } from './battleUILog.js';
import { animationMethods } from './battleUIAnimations.js';
import { handlerMethods } from './battleUIHandlers.js';
import { effectMethods } from './battleUIEffects.js';
import { victoryMethods } from './battleUIVictory.js';
import { intelMethods } from './battleUIIntel.js';
import { potionMethods } from './battleUIPotions.js';
import { alternateMethods } from './battleUIAlternate.js';
import { partyMethods } from './battleUIParty.js';
import { setVial, paintVial } from './battleVial.js';

class BattleUI {
  // The phase gates input; leaving the idle menu ('animating' while a turn resolves, 'intro', the target step, a sub-menu)
  // takes the strife tooltip away at once (and cancels its 2 s wait), see showTooltipForButton in battleUIBadges.js.
  get currentPhase() { return this._phase; }
  set currentPhase(phase) {
    // A new menu or turn: a tap on an option is a first tap again (firstTap in battleUIHandlers.js).
    if (phase !== this._phase) this.tapArmed = null;
    this._phase = phase;
    if (phase !== 'selecting') this.hideTooltip();
  }

  constructor(gameState) {
    this.gameState = gameState;
    this.container = null;
    this.isVisible = false;
    this.currentPhase = 'selecting';
    this.combatData = null;
    this.focusedButtonIndex = 0;
    this.lastPlayerHP = null;
    this.lastEnemyHP = null;
    this.vialPrev = {};   // the fraction each HEALTH VIAL last showed, so a redraw keeps a slide going
    this.buttonCooldownActive = false;
    this.cooldownDuration = 600;
    this.fraymotifNotice = '';
    this.potionNotice = '';
    this.strifeNotice = '';
    this.alternateNotice = '';
    this.tooltipTimer = null;
    this.tooltipButton = null;
    this.tapArmed = null;   // the option a first touch tap has picked; the next tap on it uses it
    // Party / squad battles (battleUIParty.js): null in a 1 vs 1 battle.
    this.squadView = null;
    this.targetMode = null;
    this.canCancelCommand = false;
    this.onCancelCommand = null;

    this.textRenderer = new BattleTextRenderer();
    this.textRenderer.onTypeUpdate = (index) => this.refreshBattleLog(index);
    this.animations = new BattleAnimations();
    this.animations.statFx = playStatFx;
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

  // ---- Lifecycle ----

  init() {
    this.container = document.getElementById('combatUI');
    if (!this.container) {
      console.error('Combat UI container not found');
      return;
    }

    this.animations.setContainer(this.container);
    this.setupEventListeners();
    this.setupPartyKeys();
  }

  show(combatData) {
    this.hideVictoryPanel();
    this.isVisible = true;
    this.combatData = combatData;
    this.currentPhase = 'intro';
    this.container.style.display = 'block';
    // A new battle: anything still waiting on the last one's animations is dropped (battleUIAnimations.js).
    this.battleSerial = (this.battleSerial || 0) + 1;
    this.fxClear();
    this.fxBaseline(combatData);

    // Initialize HP tracking for animations
    this.vialPrev = {};
    this.lastPlayerHP = combatData.player.hp;
    this.lastEnemyHP = combatData.enemy.hp;

    this.render();

    this.playIntroAnimation(() => {
      this.currentPhase = 'selecting';
      this.render();
    });
  }

  hide() {
    this.hideVictoryPanel();
    this.cancelBossVs();
    this.isVisible = false;
    this.targetMode = null;
    this.container.style.display = 'none';
    this.fxClear();
    this.inputHandler.cleanup();
  }

  getAspectColor(characterId) {
    const aspect = getCharacterAspect(characterId);
    return getAspectColor(aspect);
  }

  // ---- Render ----

  // Rebuilds the screen for the current phase. Values that depend on data (HP widths, the Fraymotif meter and
  // background) are set with CSSOM right after the markup is inserted, before anything reads layout.
  render() {
    if (!this.combatData) return;

    const { player, enemy } = this.combatData;
    const aspectColor = this.getAspectColor(player.id);

    this.container.innerHTML = `
      <div class="battle-screen${this.targetMode ? ' targeting' : ''}${this.squadView ? ' squad' : ''}">
        ${this.renderActionPanel(player, aspectColor)}
        ${this.renderStrifeNotice()}
        ${this.renderBossPhaseBanner()}
        ${this.currentPhase !== 'fraymotif' ? this.renderBattleField(player, enemy) : this.renderFragmotifBackground()}
        ${this.renderSquadBanner()}
        ${this.renderTooltipElement()}
      </div>
    `;

    this.mountVictoryPanel();
    this.mountIntelPanel();
    this.applyDynamicStyles();
    this.attachButtonHandlers();
    this.attachSquadHandlers();
    this.inputHandler.setupKeyboardNavigation();
    this.startButtonCooldown();
    this.fxAfterRender();
  }

  // Sets the inline values that change with the battle state. Static styling is in css/switch-battle.css.
  applyDynamicStyles() {
    const { player } = this.combatData;

    this.updateHealthBars();
    this.placeSoloPanels();

    const background = this.container.querySelector('.fraymotif-background');
    if (background) {
      background.style.backgroundImage = this.fraymotifBackgroundUrl(player.id);
    }
  }

  // ---- Data updates ----

  // Animates HP changes (the bars and the floating numbers), then keeps the new HP as the baseline.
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
    this.refreshRoster();
  }

  // Sets both HEALTH VIALs (1 vs 1) and every squad battler's vial: the rod end and gel follow the HP, an empty vial pops.
  updateHealthBars() {
    if (!this.combatData) return;

    this.refreshRoster();
    // A squad stage's vials are all set by refreshRoster: the acting pair also carries the 1 vs 1 panel classes, so setting them
    // here too would fight it (two values, the slide restarting on every update).
    if (this.squadView) return;
    const { player, enemy } = this.combatData;
    for (const [side, b] of [['player', player], ['enemy', enemy]]) {
      this.setSideVial(side, b.hp / b.maxHp);
    }
  }

  // Moves the 1 vs 1 vial of `side` ('player' or 'enemy') to `frac` of full HP (a squad stage has no such vial: refreshRoster does it).
  setSideVial(side, frac) {
    const vial = this.container && this.container.querySelector(`.${side}-panel .hp-vial`);
    if (!vial) return;
    paintVial(vial, this.combatData && this.combatData[side], side);
    // On a squad stage the acting pair's slots carry these panel classes: keep the slot's own memory (refreshRoster's key).
    const slot = vial.closest('.sq-slot');
    const key = slot ? `${slot.dataset.side}${slot.dataset.slot}` : side;
    setVial(vial, frac, this.vialPrev[key]);
    this.vialPrev[key] = Math.max(0, Math.min(1, frac));
  }
}

Object.assign(BattleUI.prototype, panelMethods, badgeMethods, fraymotifMethods, logMethods, animationMethods, handlerMethods, effectMethods, victoryMethods, intelMethods, potionMethods, alternateMethods, partyMethods);

export { BattleUI };
