// battleUIVictory.js: the victory panel shown over the battle screen after a won fight (VICTORY!, the defeated enemy,
// the XP, a level-up line and a blinking SPACE prompt). It only shows; GameOrchestrator awards the XP after the battle.
// Mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance. Styles: css/switch-battle.css.
// The panel is built with DOM calls (no innerHTML, no style attributes) so it runs under the site CSP.

// Input is ignored for this long after the panel opens, so a key held down from the fight cannot dismiss it at once.
const VICTORY_INPUT_LOCK_MS = 300;

export const victoryMethods = {
  isVictoryOpen() {
    return !!this.victoryEl;
  },

  // data: { enemyName, xp, levelLine } (levelLine is null when no level is gained).
  // onDismiss runs once, when the player presses SPACE or Enter or clicks the panel. The caller then closes it
  // (hideVictoryPanel) and ends the battle.
  showVictoryPanel(data, onDismiss) {
    this.hideVictoryPanel();

    const panel = document.createElement('div');
    panel.className = 'battle-victory';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Victory');

    const box = document.createElement('div');
    box.className = 'battle-victory-box';

    const addLine = (cls, text) => {
      const p = document.createElement('p');
      p.className = cls;
      p.textContent = text;
      box.appendChild(p);
      return p;
    };

    addLine('battle-victory-title', 'VICTORY!');
    addLine('battle-victory-line', `${data.enemyName} was defeated!`);
    if (data.xp > 0) addLine('battle-victory-xp', `XP +${data.xp.toLocaleString()}`);
    if (data.levelLine) addLine('battle-victory-level', data.levelLine);
    addLine('battle-victory-prompt', 'SPACE to continue');

    panel.appendChild(box);
    this.victoryEl = panel;
    this.victoryOnDismiss = onDismiss || null;
    this.victoryDismissing = false;
    this.victoryOpenedAt = Date.now();

    this.victoryKeyListener = (e) => {
      if (!this.victoryEl) return;
      if (e.key !== ' ' && e.key !== 'Spacebar' && e.key !== 'Enter') return;
      // Taking the key here stops it reaching the map or the strife keys underneath.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      this.dismissVictoryFromInput();
    };
    this.victoryClickListener = () => this.dismissVictoryFromInput();
    document.addEventListener('keydown', this.victoryKeyListener, true);
    panel.addEventListener('click', this.victoryClickListener);

    this.mountVictoryPanel();
    return panel;
  },

  // Puts the panel back into the screen after a render replaced the screen's markup.
  mountVictoryPanel() {
    if (!this.victoryEl || !this.container) return;
    const host = this.container.querySelector('.battle-screen') || this.container;
    host.appendChild(this.victoryEl);
  },

  dismissVictoryFromInput() {
    if (Date.now() - (this.victoryOpenedAt || 0) < VICTORY_INPUT_LOCK_MS) return;
    this.dismissVictory();
  },

  // Runs the panel's dismiss callback (the controller then hides the panel and ends the battle). Returns false when no
  // panel is open. Also used by the debug harness so the auto tests do not hang on the panel.
  dismissVictory() {
    if (!this.victoryEl || this.victoryDismissing) return false;
    this.victoryDismissing = true;
    this.detachVictoryListeners();
    const callback = this.victoryOnDismiss;
    this.victoryOnDismiss = null;
    if (callback) callback();
    else this.hideVictoryPanel();
    return true;
  },

  hideVictoryPanel() {
    this.detachVictoryListeners();
    if (this.victoryEl) this.victoryEl.remove();
    this.victoryEl = null;
    this.victoryOnDismiss = null;
    this.victoryDismissing = false;
  },

  detachVictoryListeners() {
    if (this.victoryKeyListener) {
      document.removeEventListener('keydown', this.victoryKeyListener, true);
      this.victoryKeyListener = null;
    }
    if (this.victoryEl && this.victoryClickListener) {
      this.victoryEl.removeEventListener('click', this.victoryClickListener);
    }
    this.victoryClickListener = null;
  }
};
