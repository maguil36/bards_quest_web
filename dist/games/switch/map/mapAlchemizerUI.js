// mapAlchemizerUI.js: the Alchemizer window (G, Isabela only), laid out like the Sburb client: a tab with a back arrow
// and the current tool's icon, a toolbar of seven tool icons, and three stacked panels below. Only the last three tools
// work: Grist Cache (the grist list), Punch Designix (punch items onto blank cards) and the Alchemiter (two punched
// cards joined by && or || make a result). The other four show an error line. Keyboard: arrows or WASD move a focus
// ring over everything clickable, Space or Enter presses it, Backspace or Delete empties the Alchemiter slots, Escape
// or G closes. While open the map is paused (GameOrchestrator.update skips it). Drawing is in mapAlchemizerRender.js
// (frame) and mapAlchemizerPages.js (the three pages); the look is css/switch-alchemy.css. Game rules are in
// map/mapAlchemy.js (GameState methods punchCard, alchemyPreview, alchemizeCards).
import { alchemizerRenderMethods, TOOLS, TOOL_ERROR } from './mapAlchemizerRender.js';
import { alchemizerPageMethods } from './mapAlchemizerPages.js';
import { OPS } from './mapAlchemy.js';

const DIRECTIONS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0]
};

const centre = (node) => {
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

export class MapAlchemizerUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('alchemizerModal');
    this.toolbarEl = document.getElementById('alchemizerToolbar');
    this.pageEl = document.getElementById('alchemizerPage');
    this.tabIconEl = document.getElementById('alchemizerTabIcon');
    this.closeBtn = document.getElementById('alchemizerClose');
    this.messageEl = document.createElement('div');
    this.messageEl.id = 'alchemizerMessage';
    this.messageEl.className = 'sb-message';
    this.messageEl.setAttribute('role', 'status');
    this.tool = 'alchemize';
    this.slots = [null, null]; // card tokens in the Alchemiter, see mapAlchemy.js
    this.op = OPS[0]; // '&&' or '||'
    this.punchItem = null; // the item picked on the punch page
    this.punchBlank = true; // the blank card is picked
    this.navs = []; // focusable things rebuilt on every render: { key, el, action }
    this.focusKey = null;
    this.message = '';
    this.messageIsError = false;

    if (this.closeBtn) this.closeBtn.addEventListener('click', () => this.close());
    // Registered when the game object is built, before the game's own key listeners. While open, this window
    // takes the keys it uses and stops the rest (movement, E, Q, Escape menu) from reacting.
    document.addEventListener('keydown', (e) => this.handleKey(e));
  }

  isOpen() {
    return !!this.modal && this.modal.style.display === 'block';
  }

  open() {
    if (!this.modal || this.isOpen()) return;
    this.tool = 'alchemize';
    this.slots = [null, null];
    this.op = OPS[0];
    this.punchItem = null;
    this.punchBlank = true;
    this.message = '';
    this.messageIsError = false;
    this.focusKey = `tool:${this.tool}`;
    this.modal.style.display = 'block';
    this.modal.classList.add('show');
    this.render();
    this.game.syncChrome?.();
  }

  close() {
    if (!this.isOpen()) return;
    this.modal.style.display = 'none';
    this.modal.classList.remove('show');
    this.game.syncChrome?.();
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  handleKey(e) {
    if (!this.isOpen()) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Backquote') return; // the debug toggle still works
    e.stopImmediatePropagation();
    const key = e.code;
    if (key === 'Escape' || key === 'KeyG') {
      e.preventDefault();
      this.close();
    } else if (DIRECTIONS[key]) {
      e.preventDefault();
      this.moveFocus(DIRECTIONS[key]);
    } else if (key === 'Space' || key === 'Enter' || key === 'NumpadEnter') {
      e.preventDefault();
      if (!e.repeat) this.activate(this.focusKey);
    } else if (key === 'Backspace' || key === 'Delete') {
      e.preventDefault();
      if (this.tool === 'alchemize') this.clearSlots();
    }
  }

  // Moves the focus to the nearest focusable thing in the direction pressed (by centre points on screen).
  moveFocus([dx, dy]) {
    const cur = this.navs.find((n) => n.key === this.focusKey);
    if (!cur) {
      this.setFocus(this.navs[0]?.key);
      return;
    }
    const c = centre(cur.el);
    let best = null;
    let bestScore = Infinity;
    for (const n of this.navs) {
      if (n === cur || n.el.getClientRects().length === 0) continue;
      const p = centre(n.el);
      const along = (p.x - c.x) * dx + (p.y - c.y) * dy;
      if (along <= 0) continue;
      const across = Math.abs((p.x - c.x) * dy) + Math.abs((p.y - c.y) * dx);
      const score = along + across * 2;
      if (score < bestScore) {
        best = n;
        bestScore = score;
      }
    }
    if (best) this.setFocus(best.key);
  }

  setFocus(key) {
    if (!key) return;
    this.focusKey = key;
    const nav = this.navs.find((n) => n.key === key);
    this.navs.forEach((n) => n.el.classList.toggle('is-focus', n === nav));
    nav?.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  // Runs the action of the focused thing (Space or Enter).
  activate(key) {
    this.navs.find((n) => n.key === key)?.action();
  }

  say(text, isError = false) {
    this.message = text;
    this.messageIsError = isError;
  }

  // A toolbar click. The four unfinished tools only show the error line; the other three switch the page.
  chooseTool(id) {
    const tool = TOOLS.find((t) => t.id === id);
    if (!tool) return;
    if (!tool.usable) {
      this.say(TOOL_ERROR, true);
    } else {
      this.tool = id;
      this.say('');
    }
    this.render();
  }

  // ---- Alchemiter ----

  // A card clicked in the card list: out of its slot if it is in one, else into the first empty slot (slot 2 is
  // replaced when both are full).
  placeCard(token) {
    const at = this.slots.indexOf(token);
    if (at >= 0) this.clearSlot(at);
    else this.setSlot(this.slots[0] ? 1 : 0, token);
  }

  setSlot(index, token) {
    if (!this.game.gameState.alchemy.punched.includes(token)) return;
    const other = this.slots.indexOf(token);
    if (other >= 0 && other !== index) this.slots[other] = null; // a card is in one slot at a time
    this.slots[index] = token;
    this.say('');
    this.render();
  }

  clearSlot(index) {
    this.slots[index] = null;
    this.say('');
    this.render();
  }

  clearSlots() {
    this.slots = [null, null];
    this.say('');
    this.render();
  }

  toggleOp() {
    this.op = this.op === OPS[0] ? OPS[1] : OPS[0];
    this.say('');
    this.render();
  }

  // ALCHEMIZE: pays the cost and makes the result. The cards stay in the slots.
  alchemize() {
    const [a, b] = this.slots;
    this.showResult(this.game.gameState.alchemizeCards(a, b, this.op));
  }

  // ---- Punch Designix ----

  pickPunchItem(token) {
    this.punchItem = this.punchItem === token ? null : token;
    this.say('');
    this.render();
  }

  togglePunchBlank() {
    this.punchBlank = !this.punchBlank;
    this.say('');
    this.render();
  }

  punch() {
    if (!this.punchItem) return;
    if (!this.punchBlank) {
      this.showResult({ ok: false, message: 'Pick a blank punch card first' });
      return;
    }
    const res = this.game.gameState.punchCard(this.punchItem);
    if (res.ok) this.punchItem = null;
    this.showResult(res);
  }

  // Called after a punch or an alchemize. Re-renders and shows the message.
  showResult(result) {
    this.say(result.message, !result.ok);
    if (this.isOpen()) this.render();
  }
}

Object.assign(MapAlchemizerUI.prototype, alchemizerRenderMethods, alchemizerPageMethods);
