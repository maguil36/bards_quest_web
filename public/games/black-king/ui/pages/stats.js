// stats.js: the Stats page, as the Switch game's Stats area: her picture with the still health vial over its corner,
// under it the wave and the current quest; on the right what she is doing now, and what each number means.
import { statNow, statTexts, waveNow } from '../pageData.js';
import { stillVial } from '../vials.js';
import { fill } from '../../input/bindings.js';
import { el } from '../../../shared/dom.js';
import { img } from '../strifeCard.js';

const PIC = new URL('../../../switch/images/characters/alexis/talk_1.png', import.meta.url).href;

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
  right.dataset.scroll = 'stats';
  right.append(el('div', 'bk-pf-heading', 'Right now'));
  const grid = el('div', 'bk-st-grid');
  for (const [k, v] of statNow(w)) grid.append(cellOf(k, v));
  right.append(grid, el('div', 'bk-pf-heading', 'What it means'));
  for (const [name, text] of statTexts()) {
    const item = el('p', 'bk-st-item');
    item.append(el('strong', '', name), ` ${fill(text, pad)}`);
    right.append(item);
  }
  root.append(left, right);
  return root;
}

function cellOf(k, v) {
  const c = el('div', 'bk-st-cell');
  c.append(el('div', 'bk-st-k', k), el('div', 'bk-st-v', v));
  return c;
}
