// battleUIVictory.js: the victory panel shown over the battle screen after a won fight (VICTORY!, the defeated enemy,
// the XP, a level-up line and a blinking SPACE prompt). It only shows; GameOrchestrator awards the XP after the battle.
// Mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance. Styles: css/switch-battle.css.
// The panel is built with DOM calls (no innerHTML, no style attributes) so it runs under the site CSP.
import { fill } from '../gameKeys.js';

// A click is ignored for this long after the panel opens, so the click that ended the fight cannot dismiss it at once.
const VICTORY_INPUT_LOCK_MS = 300;
// The keys that dismiss the panel. A key already held down when the panel opens cannot dismiss it until it is released and
// pressed again (auto-repeat never counts). Keys held right now are tracked from page start, so the panel knows them.
const VICTORY_KEYS = [' ', 'Spacebar', 'Enter'];
const heldKeys = new Set();
document.addEventListener('keydown', (e) => { heldKeys.add(e.key); }, true);
document.addEventListener('keyup', (e) => { heldKeys.delete(e.key); }, true);
window.addEventListener('blur', () => heldKeys.clear());

export const victoryMethods = {
  isVictoryOpen() {
    return !!this.victoryEl;
  },

  // data: { enemyName, xp, maxed, levelLine } (levelLine is null when no level is gained; maxed is a character at level 100,
  // shown as LV MAX instead of the XP gain).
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
    if (data.maxed) addLine('battle-victory-xp', 'LV MAX');
    else if (data.xp > 0) addLine('battle-victory-xp', `XP +${data.xp.toLocaleString()}`);
    if (data.levelLine) addLine('battle-victory-level', data.levelLine);
    addLine('battle-victory-prompt', fill('{interact} to continue'));

    panel.appendChild(box);
    this.victoryEl = panel;
    this.victoryOnDismiss = onDismiss || null;
    this.victoryDismissing = false;
    this.victoryOpenedAt = Date.now();

    // Keys down when the panel opens are blocked until their keyup (see heldKeys above).
    this.victoryBlockedKeys = new Set(heldKeys);
    this.victoryKeyListener = (e) => {
      if (!this.victoryEl) return;
      if (!VICTORY_KEYS.includes(e.key)) return;
      // Taking the key here stops it reaching the map or the strife keys underneath.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || this.victoryBlockedKeys.has(e.key)) return;
      this.dismissVictory();
    };
    this.victoryKeyUpListener = (e) => {
      if (this.victoryBlockedKeys) this.victoryBlockedKeys.delete(e.key);
    };
    this.victoryClickListener = () => this.dismissVictoryFromClick();
    document.addEventListener('keydown', this.victoryKeyListener, true);
    document.addEventListener('keyup', this.victoryKeyUpListener, true);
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

  dismissVictoryFromClick() {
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
    if (this.victoryKeyUpListener) {
      document.removeEventListener('keyup', this.victoryKeyUpListener, true);
      this.victoryKeyUpListener = null;
    }
    this.victoryBlockedKeys = null;
    if (this.victoryEl && this.victoryClickListener) {
      this.victoryEl.removeEventListener('click', this.victoryClickListener);
    }
    this.victoryClickListener = null;
  }
};
