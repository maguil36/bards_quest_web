// sylladexHud.js: her sylladex on the HUD, bottom right: the 18 slots as small cards (the ones the gate lets out are lit,
// and the next one blinks), her two hands under them, and what the item button does right now, in one line. It turns red
// when the next card would jam the deck. Reads the world, never changes it.
import { el } from '../../shared/dom.js';
import { SYLLADEX_GATE, SYLLADEX_GRID, HAND_SIZE } from '../../switch/map/sylladex/modi.js';
import { fetchSlot, isJammed } from '../../switch/map/sylladex/binary.js';
import { cardNear, fetchable, healOf, itemName, nextFetch } from '../sim/sylladex.js';
import { fill } from '../input/bindings.js';

const GATE = SYLLADEX_GATE.alexis;
const key = (id, pad) => fill(`{${id}}`, pad).toUpperCase();

// What the widget shows: { slots: ['' | 'full' | 'out' | 'next'], hands: [item | null], verb, name, jam }.
export function sylladexView(world) {
  const { deck } = world.sylladex, p = world.player, out = fetchable(deck), next = nextFetch(deck), top = deck.hand[deck.hand.length - 1];
  const slots = deck.slots.map((s, i) => (!s.item ? '' : !top && i === next ? 'next' : out.includes(i) ? 'out' : 'full'));
  const hands = Array.from({ length: HAND_SIZE }, (_, i) => (deck.hand[i] ? deck.hand[i].item : null));
  if (top) return { slots, hands, verb: healOf(top.item) ? 'EAT' : 'THROW', name: itemName(top.item), jam: false, idle: !!healOf(top.item) && p.hp >= p.maxHp };
  if (next < 0) return { slots, hands, verb: '', name: '', jam: false, idle: true };
  return { slots, hands, verb: 'FETCH', name: itemName(deck.slots[next].item), jam: isJammed(GATE, fetchSlot(GATE, deck, next).deck), idle: false };
}

// The prompt beside a card she can take: 'F  PICK UP COLD PIZZA', or '' (the axe, the arrows and an Abuse come first, and
// so does a fraymotif that is armed or ending).
export function cardPrompt(world, pad, busy = false) {
  const p = world.player, m = world.motif, c = busy || (m && (m.armed || m.ending)) || p.state === 'abuse' || p.state === 'dead' ? null : cardNear(world);
  return c ? `${key('abuse', pad)}  PICK UP ${itemName(c.item).toUpperCase()}` : '';
}

// Toasts for the events of the sylladex.
export function cardToast(e) {
  switch (e.type) {
    case 'sylladexJam': return ['SYLLADEX JAMMED!', 1.4];
    case 'cardsLoose': return [e.count > 1 ? 'CARDS KNOCKED LOOSE' : 'CARD KNOCKED LOOSE', 1.1];
    case 'sylladexFull': return ['SYLLADEX FULL', 1];
    case 'cardRefused': return [e.why === 'full' ? 'NOT HUNGRY' : 'SYLLADEX EMPTY', 0.9];
    default: return null;
  }
}

export function createSylladexHud(parent) {
  const root = el('div', 'bk-syl'), line = el('div', 'bk-syl-line'), grid = el('div', 'bk-syl-grid'), hands = el('div', 'bk-syl-hands');
  const cap = el('span', 'bk-syl-key', ''), verb = el('span', 'bk-syl-verb', ''), name = el('div', 'bk-syl-name', '');
  line.append(cap, verb);
  grid.style.setProperty('--cols', SYLLADEX_GRID.alexis.cols);
  const cells = [], palms = [], last = {};
  const put = (id, value, fn) => { if (last[id] !== value) { last[id] = value; fn(value); } };
  for (let i = 0; i < HAND_SIZE; i++) { const n = el('span', 'bk-syl-palm', ''); palms.push(n); hands.append(n); }
  const row = el('div', 'bk-syl-row');
  row.append(hands, grid);
  root.append(line, name, row);
  parent.append(root);
  let shake = 0;

  return {
    update(world, events, dt, pad) {
      const view = sylladexView(world);
      while (cells.length < view.slots.length) { const n = el('span', 'bk-syl-slot'); cells.push(n); grid.append(n); }
      view.slots.forEach((s, i) => put(`s${i}`, s, (v) => { cells[i].className = `bk-syl-slot${v ? ` is-${v}` : ''}`; }));
      view.hands.forEach((item, i) => put(`h${i}`, item, (v) => {
        palms[i].classList.toggle('is-full', !!v);
        palms[i].textContent = v ? itemName(v).split(/[\s-]+/).slice(0, 2).map((w) => w[0]).join('') : '';
      }));
      put('key', key('item', pad), (t) => { cap.textContent = t; });
      put('verb', view.jam ? `${view.verb} (JAMS!)` : view.verb, (t) => { verb.textContent = t; });
      put('name', view.name, (t) => { name.textContent = t; });
      put('none', !view.verb, (on) => { root.classList.toggle('is-none', on); });
      put('idle', view.idle, (on) => { root.classList.toggle('is-idle', on); });
      put('jam', view.jam, (on) => { root.classList.toggle('is-jam', on); });
      // Out of the way in an Abuse, and while the blade's controls or a fraymotif's ending are up.
      put('away', world.player.state === 'abuse' || !!(world.motif && (world.motif.ending || world.motif.data.blade)), (on) => { root.classList.toggle('is-away', on); });
      for (const e of events) if (e.type === 'sylladexJam' || e.type === 'cardsLoose') shake = 0.5;
      if (shake > 0) shake -= dt;
      put('shake', shake > 0, (on) => { root.classList.toggle('is-shaken', on); });
    }
  };
}
