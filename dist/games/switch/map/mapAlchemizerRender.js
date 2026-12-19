// mapAlchemizerRender.js: the frame of the Alchemizer window (mapAlchemizerUI.js): the tab, the toolbar, the keyboard
// registry, the message line and the small pieces the pages share (pictures, cards). A method object mixed into
// MapAlchemizerUI with Object.assign, so `this` is the window. The three pages are in mapAlchemizerPages.js.
import { tokenName, tokenPic, BLANK_TOKEN } from './mapAlchemy.js';
import { captchaCode } from './mapStrife.js';
import { el } from './mapStrifeUI.js';

// The seven toolbar tools, left to right. `usable: false` ones only show the error line.
export const TOOLS = [
  { id: 'select', title: 'Select', usable: false },
  { id: 'revise', title: 'Revise', usable: false },
  { id: 'deploy', title: 'Deploy', usable: false },
  { id: 'registry', title: 'Phernalia Registry', usable: false },
  { id: 'grist', title: 'Grist Cache', usable: true },
  { id: 'punch', title: 'Punch Designix', usable: true },
  { id: 'alchemize', title: 'Alchemiter', usable: true }
];
export const TOOL_ERROR = "You can't use that right now.";

const TOOL_DIR = 'images/sburb/ui/'; // cut from the reference image (see docs/game-switch-map-characters.md)
const toolIcon = (id) => `${TOOL_DIR}tool-${id}.png`;
// The tab shows the active tool at its toolbar size; Alchemiter has its own cut from the tab of the reference image.
const tabIcon = (id) => (id === 'alchemize' ? `${TOOL_DIR}tab-alchemize.png` : toolIcon(id));

export const alchemizerRenderMethods = {
  render() {
    if (!this.modal) return;
    this.navs = [];
    this.renderTab();
    this.renderToolbar();
    this.renderPage();
    this.renderMessage();
    if (!this.navs.some((n) => n.key === this.focusKey)) this.focusKey = `tool:${this.tool}`;
    this.setFocus(this.focusKey);
  },

  // Registers a focusable thing for the keyboard and the mouse.
  nav(key, node, action) {
    node.dataset.key = key;
    this.navs.push({ key, el: node, action });
    node.addEventListener('mousedown', (e) => e.preventDefault()); // clicks do not steal focus from the window
    node.addEventListener('click', () => { this.setFocus(key); action(); });
    return node;
  },

  // The top-left tab: the back arrow (the close button) and the current tool's icon.
  renderTab() {
    const tool = TOOLS.find((t) => t.id === this.tool);
    this.tabIconEl.src = tabIcon(tool.id);
    this.tabIconEl.title = tool.title;
    this.navs.push({ key: 'back', el: this.closeBtn, action: () => this.close() }); // its click handler is set once
  },

  renderToolbar() {
    this.toolbarEl.replaceChildren(...TOOLS.map((t) => {
      const b = el('button', `sb-tool${t.id === this.tool ? ' is-active' : ''}${t.usable ? '' : ' is-locked'}`);
      b.type = 'button';
      b.tabIndex = -1;
      b.title = t.title;
      b.setAttribute('aria-label', t.title);
      b.append(this.pic(toolIcon(t.id)));
      return this.nav(`tool:${t.id}`, b, () => this.chooseTool(t.id));
    }));
  },

  renderMessage() {
    this.messageEl.textContent = this.message;
    this.messageEl.classList.toggle('is-error', this.messageIsError);
  },

  // Clears the page and builds the panels of the current tool. The message line goes in the last panel.
  renderPage() {
    const panels = this.tool === 'grist' ? this.gristPanels() : this.tool === 'punch' ? this.punchPanels() : this.alchemizePanels();
    panels[panels.length - 1].append(this.messageEl);
    this.pageEl.replaceChildren(...panels);
  },

  // ---- Shared pieces ----

  panel(cls = '') {
    return el('section', `sb-panel${cls ? ` ${cls}` : ''}`);
  },

  pic(src) {
    const node = document.createElement('img');
    node.src = src;
    node.alt = '';
    node.draggable = false;
    return node;
  },

  // A light grey picture square (as in the Sburb client) holding an item picture, or nothing.
  square(src, cls = '') {
    const node = el('div', `sb-square${cls ? ` ${cls}` : ''}`);
    if (src) node.append(this.pic(src));
    return node;
  },

  // A card face: red outline, the item's picture and its captcha code. `punched` adds the punch holes (a pattern
  // read from the code); a blank card has no holes and shows a count instead of a code.
  cardEl(token, { count } = {}) {
    const blank = token === BLANK_TOKEN && count !== undefined;
    const card = el('div', `sb-card${blank ? ' is-blank' : ''}`);
    card.title = tokenName(token);
    card.append(this.pic(tokenPic(token)));
    if (blank) {
      card.append(el('span', 'sb-card-count', `x${count}`));
      return card;
    }
    const code = captchaCode(token);
    const holes = el('div', 'sb-holes');
    for (let i = 0; i < 16; i++) {
      holes.append(el('i', (code.charCodeAt(i >> 1) >> (i % 8)) & 1 ? 'is-hole' : ''));
    }
    card.append(holes, el('div', 'sb-card-code', code));
    return card;
  }
};
