// sylladexHud.js: her sylladex over the fight. Nothing of it is on the screen until a card goes into a slot or comes out of
// one: then the row of that slot comes up from the bottom edge for a moment, drawn by the Switch game's own page code
// (map/sylladex/ui), so it looks as it does in the stats window. Also the prompt beside a card, and the toasts. Reads the
// world, never changes it.
import { el } from '../../shared/dom.js';
import { SYLLADEX_GATE, SYLLADEX_GRID, SYLLADEX_PALETTES } from '../../switch/map/sylladex/modi.js';
import { modusTitle } from '../../switch/map/sylladex/ui/kit.js';
import { emptyIndex } from '../../switch/map/sylladex/binary.js';
import { cardNear, fetchable, healOf, itemName } from '../sim/sylladex.js';
import { fill } from '../input/bindings.js';

const GATE = SYLLADEX_GATE.alexis, COLS = SYLLADEX_GRID.alexis.cols;
const ROW_SECONDS = 2;    // the row stays up this long
const TOP = 6;            // px of the deck shown over the row
const key = (id, pad) => fill(`{${id}}`, pad).toUpperCase();

// Two letters for a card, as the Switch game's page has them.
export function initials(name) {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

// What the row shows for the events of a step, or null when no card went in or out: { slot, item, way: 'in' | 'out', burst }.
// burst: the deck jammed right after it, and this is what was in its slots.
export function rowView(events) {
  let view = null;
  for (const e of events) {
    if ((e.type === 'cardTaken' && e.where === 'slot') || e.type === 'cardStored') view = { slot: e.slot, item: e.item, way: 'in', burst: null };
    else if (e.type === 'cardFetched') view = { slot: e.slot, item: e.item, way: 'out', burst: null };
    else if (e.type === 'sylladexJam' && view) view.burst = e.slots;
  }
  return view;
}

// The prompt beside a card she can take: 'F  PICK UP COLD PIZZA', or '' (the axe, the arrows and an Abuse come first, and
// so does a fraymotif that is armed or ending).
export function cardPrompt(world, pad, busy = false) {
  const p = world.player, m = world.motif, c = busy || (m && (m.armed || m.ending)) || p.state === 'abuse' || p.state === 'dead' ? null : cardNear(world);
  return c ? `${key('abuse', pad)}  PICK UP ${itemName(c.item).toUpperCase()}` : '';
}

// How she gets the card out of her hands, or '' when there is none. With no empty slot she can only get rid of it.
export function freeHands(world, pad) {
  const { deck } = world.sylladex, card = deck.hand.at(-1);
  if (!card) return '';
  const G = key('item', pad), name = itemName(card.item).toUpperCase();
  return emptyIndex(deck) >= 0 ? `HOLD ${G} TO PUT THE ${name} AWAY` : `TAP ${G} TO ${healOf(card.item) ? 'EAT' : 'THROW'} THE ${name}`;
}

// Toasts for the events of the sylladex, and for a weapon she reaches for with a card in her hands.
export function cardToast(e, world, pad) {
  switch (e.type) {
    case 'sylladexJam': return ['SYLLADEX JAMMED!', 1.4];
    case 'sylladexFull': return ['SYLLADEX FULL', 1];
    case 'cardRefused': return [e.why === 'full' ? 'NOT HUNGRY' : 'SYLLADEX EMPTY', 0.9];
    case 'locked': {
      const how = e.why === 'hands' && freeHands(world, pad);
      return how ? [`HANDS FULL: FISTKIND ONLY\n${how}`, 2.2] : null;
    }
    default: return null;
  }
}

export function createSylladexHud(parent) {
  const root = el('div', 'bk-syl'), strip = el('div', 'syl-kit-deckstrip'), count = el('span', 'syl-kit-deck-count', '');
  const shown = el('div', 'bk-syl-window'), pal = SYLLADEX_PALETTES[GATE];
  for (const [name, value] of Object.entries({ '--kit-frame': pal.frame, '--kit-shade': pal.shade, '--kit-ink': pal.ink })) root.style.setProperty(name, value);
  strip.append(el('span', 'syl-kit-deck-title', `sylladex :: ${modusTitle(GATE, 'alexis')} modus`), count);
  root.append(strip, shown);
  parent.append(root);

  // The page's parts load while the first cards come down: they bring a lot of the Switch game with them.
  let parts = null, loading = null, left = 0, drawn = 0;
  const load = () => (loading ||= import('../../switch/map/sylladex/ui/binaryParts.js').then((m) => { parts = m; }));

  // The whole deck as the page draws it, wires too, moved so that only the row shows.
  function draw(world, view) {
    const { deck } = world.sylladex, out = fetchable(deck), row = Math.floor(view.slot / COLS);
    const grid = el('div', 'syl-bin-grid'), wires = parts.makeWireLayer();
    const cardOf = (item, state) => parts.itemCard({ charId: 'alexis', token: item, info: { name: itemName(item), initials: initials(itemName(item)) }, gate: GATE, bit: 1, state });
    grid.style.setProperty('--bin-cols', String(COLS));
    grid.append(wires);
    const cells = deck.slots.map((slot, i) => {
      const cell = el('div', 'syl-bin-cell'), here = i === view.slot;
      cell.append(el('span', 'syl-bin-idx', `[${i}]`), slot.item ? cardOf(slot.item, out.includes(i) ? 'fetchable' : 'locked') : parts.emptyCard('sm', slot.bit));
      // A card on its way out lies over its empty slot: the one she fetched, or all in the row in a jam.
      const gone = view.burst && Math.floor(i / COLS) === row && view.burst[i] ? view.burst[i] : here && view.way === 'out' ? view.item : null;
      if (gone) { const card = cardOf(gone, 'fetchable'); card.classList.add('bk-syl-gone'); cell.append(card); }
      if (Math.floor(i / COLS) !== row) cell.style.visibility = 'hidden';   // only its wires: the glow of a card would reach into the row
      cell.classList.toggle('is-selected', here);
      cell.classList.toggle('is-in', here && view.way === 'in');
      cell.classList.toggle('is-burst', !!view.burst);
      return cell;
    });
    grid.append(...cells);
    shown.replaceChildren(grid);
    parts.drawWires(wires, grid, cells);
    grid.style.transform = `translateY(${TOP - cells[row * COLS].offsetTop}px)`;
    count.textContent = `${deck.slots.filter((slot) => slot.item).length}/${deck.slots.length}`;
    root.classList.add('is-up');
    left = ROW_SECONDS;
  }

  return {
    update(world, events, dt) {
      if (left > 0 && (left -= dt) <= 0) root.classList.remove('is-up');
      if (!loading && events.some((e) => e.type === 'cardLand')) load().catch(() => {});
      const view = rowView(events);
      if (!view) return;
      const mine = ++drawn;
      if (parts) draw(world, view);
      else load().then(() => { if (mine === drawn) draw(world, view); }).catch((e) => console.error('The sylladex row did not load', e));
    },
    reset() { left = 0; drawn++; root.classList.remove('is-up'); }
  };
}
