import { BattleUIInput } from './battleUIInput.js';
import { ASPECT_COLORS, CHARACTER_ASPECTS, getCharacterAspect, getAspectColor } from '../constants.js';
import { getFraymotifAbilities, getFraymotifBackground } from './battleFraymotifData.js';

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const STAT_BADGE_LABELS = {
  attack: 'ATK',
  defense: 'DEF',
  specialAttack: 'SP.ATK',
  specialDefense: 'SP.DEF',
  speed: 'SPD',
  accuracy: 'ACC',
  evasion: 'EVA'
};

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
  }
  
  show(combatData) {
    this.isVisible = true;
    this.combatData = combatData;
    this.currentPhase = 'intro';
    this.container.style.display = 'block';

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
    this.inputHandler.cleanup();
  }
  
  playIntroAnimation(callback) {
    this.animations.setBattleUI(this);
    this.animations.playIntroAnimation(
      callback,
      (prompt) => {
        this.commandPrompt = prompt;
        this.render();
      },
      this.combatData.player.name
    );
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
  }

  renderHealthVitals(player, enemy) {
    const playerHPPercent = (player.hp / player.maxHp) * 100;

    if (playerHPPercent < 100) {
      const playerPanel = document.querySelector('.player-panel');

      if (playerPanel) {
        playerPanel.style.display = 'flex';
        playerPanel.style.opacity = '0';
        playerPanel.style.transition = 'opacity 0.5s ease-in';

        setTimeout(() => {
          playerPanel.style.opacity = '1';
        }, 10);

        setTimeout(() => {
          playerPanel.style.transition = 'opacity 2s ease-out';
          playerPanel.style.opacity = '0';
        }, 500);

        setTimeout(() => {
          playerPanel.style.display = 'none';
        }, 2500);
      }
    }

    const enemyVitalDiv = document.getElementById('enemy-health-vital');
    if (enemyVitalDiv) {
      // The bitmap renderer is illegible at this size, so use the pixel webfont directly.
      enemyVitalDiv.textContent = 'HEALTH VITAL';
      enemyVitalDiv.style.cssText += "; font: 10px 'Press Start 2P', monospace; color: #fff; text-shadow: 1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000;";
    }
  }
  
  renderCommandPrompt() {
    const text = this.commandPrompt || '==> What will you do?';
    const canvasId = 'commandPromptCanvas';

    setTimeout(() => {
      const container = document.getElementById(canvasId);
      if (container) {
        container.innerHTML = '';
        const canvas = this.createPixelatedText(text, 'command');
        container.appendChild(canvas);
      }
    }, 0);

    return `
      <div class="command-prompt" style="
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        background: transparent;
        border-bottom: 2px solid #fff;
        padding: 8px 0;
        display: flex;
        justify-content: flex-start;
        align-items: center;
        padding-left: 10px;
      ">
        <div id="${canvasId}"></div>
      </div>
    `;
  }
  
  renderBattleField(player, enemy, aspectColor) {
    const playerHPPercent = (player.hp / player.maxHp) * 100;
    const enemyHPPercent = (enemy.hp / enemy.maxHp) * 100;

    return `
      <div class="battlefield" style="
        flex: 1;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 20px;
        background-image: url('/games/switch/images/battleUI/derse.png');
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
      ">
        <!-- Enemy Panel -->
        <!-- Enemy Sprite (Always Visible) -->
        <div class="enemy-sprite-container" style="
          position: absolute;
          right: 20px;
          bottom: 20px;
          z-index: 8;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
        ">
          <div class="enemy-sprite" style="
            animation: float 2s ease-in-out infinite;
          ">
            <img src="/games/switch/images/battleUI/battle_sprites/${enemy.id}_idle_0.png" alt="Enemy" style="width: 128px; height: auto; display: block;">
          </div>
        </div>

        <!-- Enemy Health Bar (Above Sprite) -->
        <div class="enemy-panel" style="
          position: absolute;
          right: 20px;
          bottom: 170px;
          z-index: 9;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
        ">
          <div class="enemy-info-box" style="
            background: transparent;
            border: none;
            padding: 0;
          ">
            <div style="position: relative; width: 180px;">
              <div class="hp-bar-container" style="
                background: #333;
                border: 2px solid #666;
                height: 30px;
                position: relative;
                overflow: visible;
                width: 190px;
                border-radius: 15px;
              ">
                <div class="hp-bar" style="
                  position: absolute;
                  left: calc(${enemyHPPercent - 100}% + 3px);
                  top: 7px;
                  height: 14px;
                  width: 180px;
                  transition: left 0.5s ease-out;
                  border-radius: 6px;
                  border: 2px solid #000;
                  background: #fff;
                  padding: 1px;
                ">
                  <div style="
                    position: relative;
                    width: 100%;
                    height: 100%;
                    border-radius: 3px;
                    overflow: hidden;
                  ">
                    <div style="
                      position: absolute;
                      left: 0;
                      top: 0;
                      width: ${100 - enemyHPPercent}%;
                      height: 100%;
                      background: #999;
                    "></div>
                    <div style="
                      position: absolute;
                      right: 0;
                      top: 0;
                      width: ${enemyHPPercent}%;
                      height: 100%;
                      background: #ff0000;
                    "></div>
                  </div>
                </div>
              </div>
            </div>

            <div id="enemy-health-vital" style="
              margin-top: 3px;
              text-align: center;
            "></div>
          </div>
        </div>

        ${this.renderBattlerBadges(enemy, 'enemy')}

        <!-- Player Sprite (Always Visible) -->
        <div class="player-sprite-container" style="
          position: absolute;
          left: 20px;
          bottom: 20px;
          z-index: 8;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
        ">
          <div class="player-sprite" style="
            animation: bounce 1s ease-in-out infinite;
          ">
            <img src="/games/switch/images/battleUI/battle_sprites/${player.id}_idle_0.png" alt="Player" style="width: 128px; height: auto; display: block;">
          </div>
        </div>

        <!-- Player Health Bar (Above Sprite) -->
        <div class="player-panel" style="
          position: absolute;
          left: 20px;
          bottom: 170px;
          z-index: 9;
          display: ${playerHPPercent < 100 ? 'flex' : 'none'};
          flex-direction: column;
          align-items: flex-start;
        ">
          <div style="position: relative; width: 220px;">
              <div class="hp-bar-container" style="
                background: #333;
                border: 2px solid #666;
                height: 30px;
                position: relative;
                overflow: visible;
                width: 190px;
                border-radius: 15px;
              ">
                <div class="hp-bar" style="
                  position: absolute;
                  left: calc(${playerHPPercent - 100}% + 3px);
                  top: 7px;
                  height: 14px;
                  width: 180px;
                  transition: left 0.5s ease-out;
                  border-radius: 6px;
                  border: 2px solid #000;
                  background: #fff;
                  padding: 1px;
                ">
                  <div style="
                    position: relative;
                    width: 100%;
                    height: 100%;
                    border-radius: 3px;
                    overflow: hidden;
                  ">
                    <div style="
                      position: absolute;
                      left: 0;
                      top: 0;
                      width: ${100 - playerHPPercent}%;
                      height: 100%;
                      background: #999;
                      transition: width 0.5s ease-out;
                    "></div>
                    <div style="
                      position: absolute;
                      right: 0;
                      top: 0;
                      width: ${playerHPPercent}%;
                      height: 100%;
                      background: ${aspectColor};
                      transition: width 0.5s ease-out;
                    "></div>
                  </div>
                </div>
              </div>
            </div>

            <div id="player-health-vital" style="
              margin-top: 2px;
              text-align: center;
              display: none;
            "></div>
      </div>

        ${this.renderBattlerBadges(player, 'player')}
      </div>
    `;
  }

  renderTooltipElement(aspectColor) {
    return `
      <div id="battleTooltip" style="
        position: absolute;
        display: none;
        z-index: 40;
        pointer-events: none;
        width: 260px;
        box-sizing: border-box;
        padding: 8px 10px;
        background: #000;
        border: 2px solid ${aspectColor};
        color: #fff;
        font: 9px/15px 'Press Start 2P', monospace;
        white-space: pre-line;
      "></div>
    `;
  }

  // Stage changes (with turns left) and status effects, shown beside each HP panel.
  // Lives outside the HP panel so it stays visible when the panel is hidden at full HP.
  renderBattlerBadges(battler, side) {
    if (!battler) return '';

    const badges = [];
    const modifiers = battler.stageModifiers || [];

    Object.entries(battler.stages || {}).forEach(([stat, value]) => {
      if (!value) return;

      const label = STAT_BADGE_LABELS[stat] || stat.toUpperCase();
      const timed = modifiers.filter(mod => mod.stat === stat);
      const turns = timed.length ? Math.max(...timed.map(mod => mod.turnsRemaining)) : null;
      const shown = Number.isInteger(value) ? value : value.toFixed(1);
      const sign = value > 0 ? '+' : '';
      const suffix = turns !== null ? ` ${turns}T` : '';

      badges.push({
        text: `${label} ${sign}${shown}${suffix}`,
        color: value > 0 ? '#2e7dd7' : '#9c27b0'
      });
    });

    Object.entries(battler.statusEffects || {}).forEach(([key, effect]) => {
      const turns = effect && Number.isFinite(effect.turnsLeft) ? ` ${effect.turnsLeft}T` : '';
      badges.push({
        text: `${key.replace(/([A-Z])/g, ' $1').toUpperCase()}${turns}`,
        color: '#c2185b'
      });
    });

    if (badges.length === 0) return '';

    const anchor = side === 'enemy'
      ? 'right: 156px; align-items: flex-end;'
      : 'left: 156px; align-items: flex-start;';

    return `
      <div class="battler-badges battler-badges-${side}" style="
        position: absolute;
        bottom: 20px;
        ${anchor}
        z-index: 9;
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-width: 200px;
      ">
        ${badges.map(badge => `
          <span style="
            background: ${badge.color};
            color: #fff;
            padding: 3px 6px;
            font: 8px/12px 'Press Start 2P', monospace;
            white-space: nowrap;
            border: 1px solid #000;
          ">${escapeHtml(badge.text)}</span>
        `).join('')}
      </div>
    `;
  }

  getFraymotifTooltip(ability, charge) {
    const categoryLabels = { physical: 'Physical', special: 'Special', status: 'Status' };
    const category = categoryLabels[ability.category] || ability.category || 'Move';
    const lines = [
      ability.name.toUpperCase(),
      `Cost: ${ability.cost} charge`,
      `Type: ${category}`,
      `Power: ${this.describeFraymotifPower(ability)}`,
      ability.description
    ];
    if (charge !== undefined) {
      lines.push(charge >= ability.cost ? 'Ready to use' : `Need ${ability.cost - charge} more charge`);
    }
    return lines.join('\n');
  }

  describeFraymotifPower(ability) {
    const power = ability.power;
    if (!power) return 'none';

    switch (power.type) {
      case 'weapon':
        return `${power.multiplier}x weapon power`;
      case 'fixed':
        return `${power.amount} flat damage`;
      case 'damageScaling':
        return `${power.multiplier}x scaled damage`;
      case 'animalCompanion':
        return `${power.multiplier}x companion damage`;
      default:
        return power.multiplier ? `${power.type} ${power.multiplier}x` : power.type;
    }
  }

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
  }

  showTooltipForButton(button) {
    const tip = this.container?.querySelector('#battleTooltip');
    const frameEl = this.container?.querySelector('.battle-screen');
    const text = button?.dataset?.tooltip;
    if (!tip || !frameEl || !text) {
      this.hideTooltip();
      return;
    }

    tip.textContent = text;
    tip.style.display = 'block';

    const frame = frameEl.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;

    // Prefer the right of the button; flip to the left when there is no room.
    // In the fraymotif menu the tip sits beside the whole panel so it never covers the other names.
    const anchor = button.closest('.fraymotif-panel')?.getBoundingClientRect() || rect;
    let left = anchor.right - frame.left + 10;
    if (left + tipWidth > frame.width - 8) {
      left = Math.max(8, anchor.left - frame.left - tipWidth - 10);
    }
    const top = Math.max(8, Math.min(rect.top - frame.top + (rect.height - tipHeight) / 2, frame.height - tipHeight - 8));

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  hideTooltip() {
    const tip = this.container?.querySelector('#battleTooltip');
    if (tip) tip.style.display = 'none';
  }

  renderActionPanel(player, aspectColor) {
    if (this.currentPhase === 'intro' || this.currentPhase === 'selecting') {
      return this.renderMainMenu(aspectColor);
    } else if (this.currentPhase === 'moves') {
      return this.renderMoveSelection(player, aspectColor);
    } else if (this.currentPhase === 'fraymotif') {
      return this.renderFragmotifSelection(player, aspectColor);
    } else if (this.currentPhase === 'items') {
      return this.renderItemsSelection(player, aspectColor);
    } else if (this.currentPhase === 'abscond_message') {
      return this.renderAbscondMessage(aspectColor);
    } else if (this.currentPhase === 'animating' || this.currentPhase === 'waiting_for_space') {
      return this.renderBattleLog();
    }

    return '';
  }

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
  }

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
  }

  createPixelatedText(text, presetOrConfig = 'command') {
    return this.textRenderer.createPixelatedText(text, presetOrConfig);
  }

  renderPixelatedText(text, color = '#fff', bgColor = '#000', shadowColor = null, shadowOffset = 1, scale = 8, dilate = false, customFontSize = null) {
    return this.textRenderer.renderPixelatedText(text, color, bgColor, shadowColor, shadowOffset, scale, dilate, customFontSize);
  }

  renderMainMenu(aspectColor) {
    const characterId = this.gameState.getCurrentCharacter().id;
    const strifeOptions = window.STRIFE_OPTIONS[characterId] || window.STRIFE_OPTIONS.opal;

    const buttons = strifeOptions.map(option => ({
      id: option.id,
      label: option.name,
      description: option.tooltip,
      image: `strife_options/${option.id}.png`
    }));

    setTimeout(() => {
      buttons.forEach(btn => {
        const buttonElement = document.querySelector(`[data-action="${btn.id}"]`);
        if (buttonElement) {
          buttonElement.innerHTML = '';

          if (btn.id === 'anthem') {
            const fraymotifCharge = this.combatData?.player?.fraymotifCharge || 0;
            const chargePercent = Math.min(100, (fraymotifCharge / 1000) * 100);

            const container = document.createElement('div');
            container.style.cssText = `
              position: relative;
              width: 227px;
              height: 43px;
              overflow: hidden;
            `;

            const imgGreyed = document.createElement('img');
            imgGreyed.src = `/games/switch/images/battleUI/${btn.image}`;
            imgGreyed.style.cssText = `
              image-rendering: pixelated;
              image-rendering: -moz-crisp-edges;
              image-rendering: crisp-edges;
              display: block;
              width: 227px;
              height: 43px;
              position: absolute;
              top: 0;
              left: 0;
              filter: grayscale(100%) brightness(0.5);
            `;
            container.appendChild(imgGreyed);

            const imgColor = document.createElement('img');
            imgColor.src = `/games/switch/images/battleUI/${btn.image}`;
            imgColor.style.cssText = `
              image-rendering: pixelated;
              image-rendering: -moz-crisp-edges;
              image-rendering: crisp-edges;
              display: block;
              width: 227px;
              height: 43px;
              position: absolute;
              top: 0;
              left: 0;
              clip-path: inset(0 ${100 - chargePercent}% 0 0);
              transition: clip-path 0.3s ease-out;
            `;
            container.appendChild(imgColor);

            buttonElement.appendChild(container);
          } else {
            const img = document.createElement('img');
            img.src = `/games/switch/images/battleUI/${btn.image}`;
            img.style.cssText = `
              image-rendering: pixelated;
              image-rendering: -moz-crisp-edges;
              image-rendering: crisp-edges;
              display: block;
              width: 227px;
              height: 43px;
            `;
            img.onerror = () => {
              const label = document.createElement('div');
              label.textContent = `>${btn.label.toUpperCase()}`;
              label.style.cssText = `
                width: 227px;
                height: 43px;
                box-sizing: border-box;
                border: 5px solid ${aspectColor};
                background: #fff;
                color: #000;
                font: 18px/33px 'Press Start 2P', monospace;
                text-align: left;
                padding-left: 5px;
                white-space: nowrap;
                overflow: hidden;
              `;
              img.replaceWith(label);
            };
            buttonElement.appendChild(img);
          }
        }
      });

      this.inputHandler.setupKeyboardNavigation();
    }, 0);

    return `
      <div class="actions" style="
        position: absolute;
        left: 20px;
        bottom: 220px;
        display: flex;
        flex-direction: column;
        gap: 0;
        z-index: 10;
      ">
        ${buttons.map(btn => `
          <button class="action-button" data-action="${btn.id}" data-tooltip="${escapeHtml(btn.description || '')}" style="
            background: transparent;
            border: none;
            padding: 0;
            cursor: pointer;
            transition: all 0.2s;
            display: block;
          ">
          </button>
        `).join('')}
      </div>
    `;
  }

  renderAbscondMessage(aspectColor) {
    setTimeout(() => {
      const continueAction = () => {
        document.removeEventListener('keydown', handleSpaceKey);
        const messageDiv = this.container.querySelector('.abscond-message');
        if (messageDiv) {
          messageDiv.removeEventListener('click', continueAction);
        }
        this.currentPhase = 'selecting';
        this.commandPrompt = '==> What will you do?';
        this.focusedButtonIndex = 0;
        this.render();
      };

      const handleSpaceKey = (e) => {
        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          continueAction();
        }
      };

      document.addEventListener('keydown', handleSpaceKey);

      setTimeout(() => {
        const messageDiv = this.container.querySelector('.abscond-message');
        if (messageDiv) {
          messageDiv.addEventListener('click', continueAction);
          messageDiv.style.cursor = 'pointer';
        }
      }, 10);
    }, 0);

    return `
      <div class="abscond-message" style="
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        background: transparent;
        border-top: 3px solid ${aspectColor};
        padding: 40px;
        text-align: center;
        color: #fff;
        font-family: 'Courier New', monospace;
        font-size: 18px;
      ">
        <div style="margin-bottom: 20px;">You can't abscond!</div>
        <div style="font-size: 14px; opacity: 0.7;">Press SPACE or CLICK to continue</div>
      </div>
    `;
  }

  renderItemsSelection(player, aspectColor) {
    setTimeout(() => {
      const backButton = document.querySelector('.back-button');
      if (backButton) {
        backButton.innerHTML = '';
        const canvas = this.createPixelatedText('← BACK', 'button');
        backButton.appendChild(canvas);
      }
    }, 0);

    return `
      <div style="
        position: absolute;
        left: 20px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        flex-direction: column;
        gap: 0;
        z-index: 10;
      ">
        <button class="back-button" style="
          background: transparent;
          border: none;
          padding: 0;
          cursor: pointer;
          display: block;
        ">
        </button>
      </div>
    `;
  }
  
  renderMoveSelection(player, aspectColor) {
    const moves = player.moves || [];
    const primaryAttack = moves[0];

    const getStatAbbreviation = (stat) => {
      const abbreviations = {
        'attack': 'ATK',
        'defense': 'DEF',
        'spAttack': 'SP ATK',
        'spDefense': 'SP DEF',
        'speed': 'SPD'
      };
      return abbreviations[stat] || stat.toUpperCase();
    };

    setTimeout(() => {
      for (let index = 0; index < 4; index++) {
        const moveButton = document.querySelector(`[data-move-index="${index}"]`);
        if (moveButton) {
          moveButton.innerHTML = '';

          if (index === 0 && primaryAttack) {
            const container = document.createElement('div');
            container.style.cssText = 'display: flex; flex-direction: column; gap: 8px;';

            const nameCanvas = this.createPixelatedText(primaryAttack.name, 'button');
            container.appendChild(nameCanvas);

            let moveInfo = '';
            if (primaryAttack.power > 0) {
              moveInfo = `PWR: ${primaryAttack.power}`;
            } else if (primaryAttack.effect && primaryAttack.effect.type === 'defenseBoost') {
              moveInfo = 'DEF Boost';
            } else if (primaryAttack.effect && primaryAttack.effect.type === 'heal') {
              moveInfo = `Heal ${primaryAttack.effect.percent}%`;
            } else if (primaryAttack.effect && primaryAttack.effect.type === 'delayed') {
              moveInfo = 'Delayed ATK';
            } else if (primaryAttack.effect && primaryAttack.effect.type === 'selfKO') {
              moveInfo = 'Self KO';
            } else if (primaryAttack.effect && primaryAttack.effect.stats) {
              const statDesc = Object.entries(primaryAttack.effect.stats).map(([stat, change]) => {
                return `${getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
              }).join(', ');
              moveInfo = statDesc;
            } else {
              moveInfo = '---';
            }

            const infoContainer = document.createElement('div');
            infoContainer.style.cssText = 'display: flex; gap: 12px;';

            const typeCanvas = this.createPixelatedText(primaryAttack.type.toUpperCase(), 'button');
            const infoCanvas = this.createPixelatedText(moveInfo, 'button');

            infoContainer.appendChild(typeCanvas);
            infoContainer.appendChild(infoCanvas);
            container.appendChild(infoContainer);

            moveButton.appendChild(container);
          } else {
            const emptyCanvas = this.createPixelatedText('---', 'button');
            moveButton.appendChild(emptyCanvas);
          }
        }
      }

      const backButton = document.querySelector('.back-button');
      if (backButton) {
        backButton.innerHTML = '';
        const canvas = this.createPixelatedText('← BACK', 'button');
        backButton.appendChild(canvas);
      }
    }, 0);

    return `
      <div style="
        position: absolute;
        left: 20px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        flex-direction: column;
        gap: 0;
        z-index: 10;
      ">
        ${[0, 1, 2, 3].map((index) => `
          <button class="move-button" data-move-index="${index}" style="
            background: transparent;
            border: none;
            padding: 0;
            cursor: pointer;
            transition: all 0.2s;
            display: block;
          ">
          </button>
        `).join('')}
        <button class="back-button" style="
          background: transparent;
          border: none;
          padding: 0;
          cursor: pointer;
          display: block;
        ">
        </button>
      </div>
    `;
  }
  
  renderBattleLog() {
    const messagesHTML = this.battleMessages
      .map((msg, index) => this.renderLogMessageHTML(msg, index))
      .join('');

    return `
      <div class="battle-log" style="
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        background: transparent;
        border-bottom: 3px solid #0f0;
        padding: 20px;
        max-height: 150px;
        overflow-y: auto;
      ">
        <div id="combatLogContent">${messagesHTML}</div>
      </div>
    `;
  }

  // One log message as wrapped pixel lines. Only the first `typed` characters are drawn.
  renderLogMessageHTML(msg, index) {
    const entry = typeof msg === 'string' ? { text: msg, color: '#0f0', typed: msg.length } : msg;
    const color = entry.color || '#0f0';
    const maxWidth = Math.max(100, (this.container?.clientWidth || 700) - 40);
    const lines = this.textRenderer.getLogLines(entry, maxWidth);

    let offset = 0;
    const linesHTML = lines.map(line => {
      const shown = Math.max(0, Math.min(line.length, entry.typed - offset));
      offset += line.length;
      if (shown === 0) return '';

      const canvas = this.textRenderer.bitmapFont.renderText(
        line.slice(0, shown),
        color,
        null,
        null,
        1,
        2,
        false,
        14
      );
      return `<img src="${canvas.toDataURL()}" style="image-rendering: pixelated; display: block;" />`;
    }).join('');

    return `<div class="battle-log-msg" data-log-index="${index}" style="margin-bottom: 8px; line-height: 0;">${linesHTML}</div>`;
  }

  // Redraws the typing message (index) or, with null, the whole log. Does not re-render the
  // battle UI, so the button cooldown is not restarted on every typed character.
  refreshBattleLog(index = null) {
    const logContent = document.getElementById('combatLogContent');
    if (!logContent) return;

    if (index === null) {
      logContent.innerHTML = this.battleMessages
        .map((msg, i) => this.renderLogMessageHTML(msg, i))
        .join('');
    } else {
      const existing = logContent.querySelector(`[data-log-index="${index}"]`);
      const msg = this.battleMessages[index];
      if (!existing || !msg) return;
      existing.outerHTML = this.renderLogMessageHTML(msg, index);
    }

    const scroller = logContent.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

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
  }


  showFraymotifUI() {
    this.focusedButtonIndex = 0;
    this.currentPhase = 'fraymotif';
    this.commandPrompt = '==> Choose a FRAYMOTIF...';
    this.fraymotifNotice = '';
    this.render();
  }

  handleMoveSelection(moveIndex) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Engaging in STRIFE...';
    this.render();

    if (this.onMoveSelected) {
      this.onMoveSelected(moveIndex);
    }
  }

  handleFragmotifSelection(abilityIndex) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Activating FRAYMOTIF...';
    this.render();

    if (this.onFragmotifSelected) {
      this.onFragmotifSelected(abilityIndex);
    }
  }
  
  updateCombatData(combatData) {
    if (!combatData) return;

    const oldPlayerHP = this.lastPlayerHP !== null ? this.lastPlayerHP : combatData.player.hp;
    const oldEnemyHP = this.lastEnemyHP !== null ? this.lastEnemyHP : combatData.enemy.hp;

    this.combatData = combatData;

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
    const enemyHPBar = this.container.querySelector('.enemy-panel .hp-bar');

    if (playerDamageBar && playerHealthBar) {
      playerDamageBar.style.width = `${100 - playerHPPercent}%`;
      playerHealthBar.style.width = `${playerHPPercent}%`;
    }

    if (enemyDamageBar && enemyHealthBar) {
      enemyDamageBar.style.width = `${100 - enemyHPPercent}%`;
      enemyHealthBar.style.width = `${enemyHPPercent}%`;
    }

    if (enemyHPBar) {
      enemyHPBar.style.left = `calc(${enemyHPPercent - 100}% + 3px)`;
    }
  }

  addLogMessage(message, color = '#0f0') {
    this.textRenderer.addLogMessage(message, color, () => this.render(), this.container);
  }



  showStrifeTitle(callback) {
    this.animations.showStrifeTitle(callback);
  }

  playDamageAnimation(isPlayer = false) {
    this.animations.playDamageAnimation(isPlayer);
  }

  playVictoryAnimation(callback) {
    this.animations.playVictoryAnimation(
      callback,
      (prompt) => {
        this.commandPrompt = prompt;
      }
    );
  }

  playAttackAnimation(isPlayer = false, moveData = null, callback) {
    console.log('[BATTLEUI WRAPPER] Received:', { isPlayer, moveData, callback: typeof callback });
    if (typeof moveData === 'function') {
      console.log('[BATTLEUI WRAPPER] moveData is function, swapping parameters');
      callback = moveData;
      moveData = null;
    }
    console.log('[BATTLEUI WRAPPER] Passing to animations:', { isPlayer, moveData, callback: typeof callback });
    this.animations.playAttackAnimation(isPlayer, moveData, callback);
  }

  playAttackAnimationWithResult(isPlayer = false, moveData = null, didHit = true, callback) {
    console.log('[BATTLEUI WRAPPER] playAttackAnimationWithResult:', { isPlayer, moveData, didHit, callback: typeof callback });
    this.animations.playAttackAnimationWithResult(isPlayer, moveData, didHit, callback);
  }

  waitForInput(callback, timeout = 5000) {
    this.textRenderer.waitForInput(callback, this.container, timeout);
  }

  showMultiHitMessages(attackerName, moveName, hitData, finalCallback, isPlayerAttacking = true) {
    const combat = this.gameState.combatSystem;
    const context = {
      onRender: () => this.render(),
      container: this.container,
      onUpdateHpSnapshot: (snapshotHp) => {
        const player = combat.player;
        const enemy = combat.enemy;
        const snapshotPlayer = isPlayerAttacking
          ? { ...player }
          : { ...player, hp: snapshotHp };
        const snapshotEnemy = isPlayerAttacking
          ? { ...enemy, hp: snapshotHp }
          : { ...enemy };
        this.updateCombatData({ player: snapshotPlayer, enemy: snapshotEnemy });
      }
    };

    this.textRenderer.showMultiHitMessages(attackerName, moveName, hitData, finalCallback, context);
  }

  startButtonCooldown() {
    this.buttonCooldownActive = true;
    // render() restarts the cooldown, so drop the old timer or it ends this one early.
    clearTimeout(this.cooldownTimer);
    this.container?.classList.add('cooling-down');
    console.log('[COOLDOWN] Button cooldown started - Duration: 4.5s');
    console.log('[COOLDOWN] Cooldown active:', this.buttonCooldownActive);

    this.cooldownTimer = setTimeout(() => {
      this.buttonCooldownActive = false;
      this.container?.classList.remove('cooling-down');
      console.log('[COOLDOWN] Button cooldown ended!');
      console.log('[COOLDOWN] Cooldown active:', this.buttonCooldownActive);
    }, this.cooldownDuration);
  }

}

export { BattleUI };