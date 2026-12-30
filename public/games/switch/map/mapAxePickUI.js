// mapAxePickUI.js: the "Which axe?" list. Opened after Alexis asks Isabela for an axe (dialogueLogic.js, steal option).
// It lists the axes Isabela can give (gameState.alexisAxeChoices()), marks the one Alexis holds as "(yours)", and ends
// with "Never mind". Keyboard: arrows or WASD move, Space or Enter picks, Escape cancels; mouse click works too. While
// open, the map is paused (GameOrchestrator.update skips it) and this takes the keys, so they do not reach the map.
// Built with createElement and textContent; the look comes from css/switch-menus.css.
import { fillPlain } from '../gameKeys.js';
import { AXES } from './mapAlchemy.js';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class MapAxePickUI {
  // onPick(id, name) runs after the list has closed, when the player picks an axe.
  constructor(game, onPick) {
    this.game = game;
    this.onPick = onPick;
    this.root = null;
    this.options = [];
    this.buttonEls = [];
    this.selected = 0;
    this.handler = (e) => this.handleKey(e);
  }

  isOpen() {
    return !!this.root;
  }

  open() {
    if (this.isOpen()) return;
    const gs = this.game.gameState;
    const held = gs.alchemy?.alexisAxe;
    this.options = gs.alexisAxeChoices().map((id) => ({ id, name: AXES[id].name, held: id === held }));
    this.options.push({ id: null, name: 'Never mind', held: false });
    this.selected = 0;
    this.buildDom();
    // Capture on window: this runs before the game's own key listeners on document, and stops them.
    window.addEventListener('keydown', this.handler, true);
  }

  close() {
    if (!this.isOpen()) return;
    window.removeEventListener('keydown', this.handler, true);
    this.root.remove();
    this.root = null;
    this.buttonEls = [];
  }

  buildDom() {
    // The backdrop covers the whole stage, so a click outside the panel does not reach the canvas either.
    const backdrop = el('div', 'axe-pick-backdrop');
    const panel = el('div', 'sw-panel axe-pick');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Which axe?');
    const list = el('div', 'axe-pick-list');

    this.buttonEls = this.options.map((opt, index) => {
      const btn = el('button', opt.id ? 'sw-button axe-pick-option' : 'sw-button axe-pick-option axe-pick-cancel');
      btn.type = 'button';
      btn.tabIndex = -1; // keys go through handleKey, so the button never takes focus
      btn.append(el('span', 'axe-pick-name', opt.name));
      if (opt.held) btn.append(el('span', 'axe-pick-tag', '(yours)'));
      btn.addEventListener('click', () => {
        this.selected = index;
        this.choose();
      });
      list.append(btn);
      return btn;
    });

    panel.append(
      el('div', 'sw-title axe-pick-title', 'Which axe?'),
      list,
      el('div', 'axe-pick-hint', fillPlain('Arrows choose, {interact} picks, Esc cancels'))
    );
    backdrop.append(panel);
    this.root = backdrop;

    const stage = document.getElementById('gameStage') || document.body;
    stage.append(backdrop);
    this.updateSelection();
  }

  handleKey(e) {
    if (!this.isOpen()) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Backquote') return; // the debug toggle still works
    e.stopImmediatePropagation();
    const key = e.code;
    if (key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if (key === 'ArrowUp' || key === 'ArrowLeft' || key === 'KeyW' || key === 'KeyA') {
      e.preventDefault();
      this.move(-1);
    } else if (key === 'ArrowDown' || key === 'ArrowRight' || key === 'KeyS' || key === 'KeyD') {
      e.preventDefault();
      this.move(1);
    } else if (key === 'Space' || key === 'Enter' || key === 'NumpadEnter') {
      e.preventDefault();
      if (!e.repeat) this.choose();
    }
  }

  move(step) {
    const n = this.options.length;
    this.selected = (this.selected + step + n) % n;
    this.updateSelection();
  }

  updateSelection() {
    this.buttonEls.forEach((btn, i) => btn.classList.toggle('is-selected', i === this.selected));
  }

  // Closes the list, then hands the pick to the caller. "Never mind" just closes.
  choose() {
    const opt = this.options[this.selected];
    this.close();
    if (opt && opt.id) this.onPick(opt.id, opt.name);
  }
}
