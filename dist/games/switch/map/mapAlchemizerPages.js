// mapAlchemizerPages.js: the three pages of the Alchemizer window (mapAlchemizerUI.js): Grist Cache, Punch Designix
// and the Alchemiter. Each returns the three panels the page shows. A method object mixed into MapAlchemizerUI with
// Object.assign, so `this` is the window. Everything focusable goes through this.nav() (mapAlchemizerRender.js).
import { gristType, formatGristAmount } from './mapGrist.js';
import { gristTorrentEl } from './mapGristTorrent.js';
import { tokenPic, tokenName, lonelyMessage, isItemToken, BLANK_TOKEN, DECK_TOKEN, GENERIC_NAME } from './mapAlchemy.js';
import { el } from './mapStrifeUI.js';
import { captchaCard } from './sylladex/ui/kit.js';

const DRAG_TYPE = 'text/plain';

// A punched card in the card lists: the kit's punched captchalogue card (punch holes on the face, see
// css/switch-sylladex-kit.css). Its lonely mark and drag and click are added by the callers, as before.
function punchedCardEl(token) {
  const card = captchaCard({ punched: true, pic: tokenPic(token), name: tokenName(token), palette: 'recipe', size: 'sm' });
  card.classList.add('sb-card', 'sb-punched');
  return card;
}

// The LONELY tag with a padlock, laid over a lonely card or item (css/switch-alchemy.css). Its text is for screen readers
// and tests as well as the look.
function lonelyTagEl() {
  const tag = el('span', 'sb-lonely');
  tag.append(el('span', 'sb-lock'), document.createTextNode('LOCKED'));
  return tag;
}

// The cost of a preview as grist icons with amounts. Types the player is short of are marked.
function costEl(gs, cost) {
  const row = el('div', 'sb-cost');
  for (const [type, n] of Object.entries(cost)) {
    const t = gristType(type);
    const part = el('span', `sb-cost-part${gs.getGrist(type, 'isabela') < n ? ' is-short' : ''}`);
    const icon = document.createElement('img');
    icon.src = t.icon;
    icon.alt = '';
    part.append(icon, `${formatGristAmount(n)} ${t.name}`);
    row.append(part);
  }
  return row;
}

export const alchemizerPageMethods = {
  // A drop target that calls onDrop(token) with the token of a dragged card or item.
  dropTarget(node, onDrop) {
    node.ondragover = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; };
    node.ondrop = (e) => { e.preventDefault(); onDrop(e.dataTransfer.getData(DRAG_TYPE)); };
  },

  // Makes a card or item draggable, carrying its token.
  dragSource(node, token) {
    node.draggable = true;
    node.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData(DRAG_TYPE, token);
      e.dataTransfer.effectAllowed = 'copy';
    });
    return node;
  },

  // ---- Grist Cache: the gristTorrent view (one panel; the message line goes in it, see mapAlchemizerRender.js) ----
  gristPanels() {
    const p = this.panel('sb-tall gt-panel');
    p.append(gristTorrentEl(this.game.gameState));
    return [p];
  },

  // ---- Punch Designix ----
  punchPanels() {
    const gs = this.game.gameState;
    const blanks = gs.alchemy.blankCards;
    const bench = this.panel('sb-bench');
    const eq = el('div', 'sb-eq');

    // [blank card] + [item] = [punched card] and PUNCH
    const blankSq = this.square(null, 'sb-slot');
    if (blanks > 0 && this.punchBlank) blankSq.append(this.cardEl(BLANK_TOKEN, { count: blanks }));
    this.nav('bench-blank', blankSq, () => this.togglePunchBlank());
    blankSq.title = 'Blank punch card (click to pick or put back)';
    this.dropTarget(blankSq, (t) => { if (t === BLANK_TOKEN) { this.punchBlank = true; this.render(); } });

    const itemSq = this.square(this.punchItem ? tokenPic(this.punchItem) : null, 'sb-slot');
    this.nav('bench-item', itemSq, () => { if (this.punchItem) this.pickPunchItem(this.punchItem); });
    itemSq.title = this.punchItem ? 'Click to put the item back' : 'Pick an item below';
    this.dropTarget(itemSq, (t) => { if (gs.punchableItems().includes(t)) { this.punchItem = t; this.say(''); this.render(); } });

    const outSq = this.square(null, 'sb-slot is-result');
    if (this.punchItem) outSq.append(this.cardEl(this.punchItem));

    const go = el('button', 'sb-button', 'PUNCH');
    go.type = 'button';
    go.tabIndex = -1;
    go.disabled = !this.punchItem;
    this.nav('punch', go, () => { if (this.punchItem) this.punch(); });
    eq.append(blankSq, el('div', 'sb-op op-plus is-static', '+'), itemSq, el('div', 'sb-op op-eq is-static', '='), outSq, go);
    bench.append(eq);

    // Your cards: the blank stack, then every punched card.
    const cards = this.panel('sb-scroll sb-short');
    const list = el('div', 'sb-cards');
    const stack = this.cardEl(BLANK_TOKEN, { count: blanks });
    stack.classList.toggle('is-picked', blanks > 0 && this.punchBlank);
    stack.classList.toggle('is-zero', blanks === 0);
    this.nav('blank-stack', stack, () => this.togglePunchBlank());
    this.dragSource(stack, BLANK_TOKEN);
    list.append(stack, ...gs.alchemy.punched.map((t) => punchedCardEl(t)));
    cards.append(list);

    // The inventory: what Isabela can punch.
    const inv = this.panel('sb-scroll sb-tall');
    const grid = el('div', 'sb-items');
    const lonely = gs.lonelyItems().filter((t) => isItemToken(t) && t !== BLANK_TOKEN && t !== DECK_TOKEN);
    for (const t of [...gs.punchableItems(), ...lonely]) {
      const isLonely = !gs.isPaired(t);
      const item = el('div', `sb-item${this.punchItem === t ? ' is-picked' : ''}${gs.alchemy.punched.includes(t) ? ' is-done' : ''}${isLonely ? ' is-lonely' : ''}`);
      item.title = isLonely ? `${tokenName(t)} (locked: fetch it first)` : `${tokenName(t)}${gs.alchemy.punched.includes(t) ? ' (already punched)' : ''}`;
      const sq = this.square(tokenPic(t));
      if (isLonely) sq.append(lonelyTagEl());
      item.append(sq, el('div', 'sb-item-name', tokenName(t)));
      if (isLonely) {
        this.nav(`item:${t}`, item, () => { this.say(lonelyMessage(t, 'punched'), true); this.render(); });
      } else {
        this.dragSource(item, t);
        this.nav(`item:${t}`, item, () => this.pickPunchItem(t));
      }
      grid.append(item);
    }
    inv.append(grid);
    return [bench, cards, inv];
  },

  // ---- Alchemiter ----
  alchemizePanels() {
    const gs = this.game.gameState;
    const top = this.panel('sb-bench');
    const eq = el('div', 'sb-eq');
    const slot = (i) => {
      const token = this.slots[i];
      const sq = this.square(null, 'sb-slot');
      if (token) sq.append(this.cardEl(token));
      sq.title = token ? 'Click to take the card out' : 'Pick a card below';
      this.nav(`slot:${i}`, sq, () => { if (this.slots[i]) this.clearSlot(i); });
      this.dropTarget(sq, (t) => this.setSlot(i, t));
      return sq;
    };
    const preview = gs.alchemyPreview(this.slots[0], this.slots[1], this.op);
    const op = el('button', `sb-op ${this.op === '&&' ? 'op-and' : 'op-or'}`, this.op);
    op.type = 'button';
    op.tabIndex = -1;
    op.title = 'Click to switch between && and ||';
    this.nav('op', op, () => this.toggleOp());
    const result = this.square(preview ? tokenPic(preview.token) : null, 'sb-slot is-result');
    eq.append(slot(0), op, slot(1), el('div', 'sb-op op-eq is-static', '='), result);
    top.append(eq);

    // Punched cards to pick from.
    const cards = this.panel('sb-scroll');
    const list = el('div', 'sb-cards');
    for (const t of gs.alchemy.punched) {
      const card = punchedCardEl(t);
      if (!gs.isPaired(t)) {
        card.classList.add('is-lonely');
        card.title = `${tokenName(t)} (locked: fetch it first)`;
        card.append(lonelyTagEl());
        this.nav(`have:${t}`, card, () => { this.say(lonelyMessage(t, 'alchemized'), true); this.render(); });
        list.append(card);
        continue;
      }
      card.classList.toggle('is-picked', this.slots.includes(t));
      this.dragSource(card, t);
      this.nav(`have:${t}`, card, () => this.placeCard(t));
      list.append(card);
    }
    if (!gs.alchemy.punched.length) list.append(el('div', 'sb-empty', 'No punched cards yet. Use the Punch Designix.'));
    cards.append(list);

    // The result: name, cost, ALCHEMIZE.
    const info = this.panel('sb-info');
    const text = el('div', 'sb-info-text');
    const ready = !!(preview && !preview.blocked && preview.canAfford);
    if (!preview) {
      text.append(el('div', 'sb-name is-dim', 'Put a card in a slot'));
    } else {
      text.append(el('div', 'sb-name', preview.name));
      if (preview.kind !== 'generic' && Object.keys(preview.cost).length) text.append(costEl(gs, preview.cost));
      if (preview.blocked) text.append(el('div', 'sb-note', preview.kind === 'generic' ? `${GENERIC_NAME}: ${preview.blocked}` : preview.blocked));
      else if (!preview.canAfford) text.append(el('div', 'sb-note', `Need more ${preview.missing.join(', ')}`));
    }
    const go = el('button', 'sb-button', 'ALCHEMIZE');
    go.type = 'button';
    go.tabIndex = -1;
    go.disabled = !ready;
    this.nav('alchemize', go, () => { if (ready) this.alchemize(); });
    const row = el('div', 'sb-info-row');
    row.append(text, go);
    info.append(row);
    return [top, cards, info];
  }
};
