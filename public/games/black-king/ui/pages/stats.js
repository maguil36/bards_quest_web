// stats.js: the Stats page, as the Switch game's Stats area: her picture with the still health vial over its corner,
// under it the wave and the current quest; on the right the five bars, and under them how the picked bar is filled and what it is for.
import { statBars, waveNow } from '../pageData.js';
import { stillVial } from '../vials.js';
import { fill } from '../../input/bindings.js';
import { el } from '../../../shared/dom.js';
import { img } from '../strifeCard.js';

const PIC = new URL('../../../switch/images/characters/alexis/talk_1.png', import.meta.url).href;
// The bar picked last. It stays when the pointer leaves, and over redraws.
let picked = 'rage';

export function draw(ctx) {
  const w = ctx.world, p = w.player, pad = !!ctx.pad;
  const root = el('div', 'bk-st');

  const left = el('section', 'bk-st-left');
  const frame = el('div', 'bk-st-pic');
  frame.append(img(PIC, 'bk-st-img'));
  const hp = el('div', 'bk-st-hp', `${Math.max(0, Math.round(p.hp))} / ${p.maxHp}`);
  const vial = el('div', 'bk-st-vial');
  vial.append(stillVial(document, p.maxHp ? p.hp / p.maxHp : 0));
  frame.append(hp, vial);
  left.append(frame, el('div', 'bk-st-name', 'Alexis'));
  const wave = waveNow(w);
  const box = el('div', 'bk-st-wave');
  box.append(el('div', 'bk-st-wtitle', wave.title), el('div', 'bk-st-wtext', wave.text));
  left.append(box);
  const quest = ctx.quests && ctx.quests.current();
  if (quest) {
    const qbox = el('div', 'bk-st-wave bk-st-quest');
    qbox.append(el('div', 'bk-st-wtitle', quest.name), el('div', 'bk-st-wtext', fill(quest.text, pad)));
    left.append(qbox);
  }

  const right = el('section', 'bk-st-right');
  const bars = statBars(w);
  const detail = el('div', 'bk-st-detail');
  detail.setAttribute('aria-live', 'polite');
  const buttons = new Map();
  const pick = (id) => {
    picked = id;
    for (const [bid, b] of buttons) b.classList.toggle('is-picked', bid === id);
    const bar = bars.find((x) => x.id === id);
    detail.replaceChildren(...rowsOf(bar, pad));
  };
  for (const bar of bars) {
    const b = barOf(bar, pad);
    b.addEventListener('mouseenter', () => pick(bar.id));
    b.addEventListener('focus', () => pick(bar.id));
    b.addEventListener('click', () => pick(bar.id));
    buttons.set(bar.id, b);
    right.append(b);
  }
  right.append(detail);
  pick(picked);
  root.append(left, right);
  return root;
}

// One bar: its name and now, the bar itself (or its five steps), and its line.
function barOf(bar, pad) {
  const b = el('button', `bk-st-bar is-${bar.id}`);
  b.type = 'button';
  b.dataset.nav = `stat-${bar.id}`;
  const top = el('div', 'bk-st-btop');
  top.append(el('span', 'bk-st-bname', bar.name), el('span', 'bk-st-bnow', bar.now));
  const track = el('div', 'bk-st-track');
  if (bar.steps) {
    track.classList.add('is-steps');
    for (let i = 0; i < bar.steps.of; i++) track.append(el('span', i < bar.steps.on ? 'bk-st-step is-on' : 'bk-st-step', ''));
  } else {
    const bit = el('div', 'bk-st-fill');
    bit.style.width = `${Math.round(bar.frac * 100)}%`;
    track.append(bit);
  }
  b.append(top, track, el('div', 'bk-st-bline', fill(bar.line, pad)));
  return b;
}

// The detail box: each row's label (left empty when it is the same as the row above), the key and the text, and the cost.
function rowsOf(bar, pad) {
  const out = [];
  let last = null;
  for (const r of bar.rows) {
    const row = el('div', 'bk-st-row');
    row.append(el('div', 'bk-st-rlabel', r.label === last ? '' : r.label));
    last = r.label;
    const text = el('div', 'bk-st-rtext');
    const key = pad && r.padKey ? r.padKey : r.key;
    if (key) text.append(el('kbd', 'bk-st-rkey', fill(key, pad)));
    text.append(fill(r.text, pad));
    row.append(text);
    if (r.cost) row.append(el('div', 'bk-st-rcost', fill(r.cost, pad)));
    out.push(row);
  }
  return out;
}
