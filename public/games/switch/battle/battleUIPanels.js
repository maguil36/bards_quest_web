// battleUIPanels.js: main battle panels: health vitals, command prompt, battle field, action panel, main menu, abscond message, items and move selection.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { escapeHtml } from './battleUIShared.js';

export const panelMethods = {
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
  },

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
  },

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
  },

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
  },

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
  },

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
  },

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
  },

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
};
