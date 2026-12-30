// strife.js: the Strife Options page, as the Switch game's: the six option pictures two a row, and the description
// bar pinned to the bottom. Hover, focus or click shows an option's text there; leaving it, or its blur, shows the
// hint again.
import { strifeOptions } from '../pageData.js';
import { fill } from '../../input/bindings.js';
import { el } from '../../../shared/dom.js';
import { img } from '../strifeCard.js';

const ART = new URL('../../../switch/images/battleUI/strife_options/', import.meta.url).href;
const HINT = 'Hover an option to see what it does';

export function draw(ctx) {
  const p = ctx.world.player, pad = !!ctx.pad;
  const root = el('div', 'bk-sf');
  const grid = el('div', 'bk-sf-grid');

  const bar = el('div', 'bk-sf-desc');
  const head = el('div', 'bk-sf-head');
  const name = el('span', 'bk-sf-name');
  const keys = el('span', 'bk-sf-keys');
  const text = el('div', 'bk-sf-text');
  head.append(name, keys);
  bar.append(head, text);
  const hint = () => { name.textContent = ''; keys.textContent = ''; text.textContent = HINT; };
  const show = (o) => {
    name.textContent = o.name;
    keys.textContent = fill(pad && o.pad !== undefined ? o.pad : o.keys, pad);
    text.textContent = fill(o.text, pad);
  };

  const pct = Math.max(0, Math.min(100, p.anthem || 0));
  for (const o of strifeOptions()) {
    const b = el('button', 'bk-sf-opt');
    b.type = 'button';
    b.title = o.name;
    b.dataset.nav = `opt-${o.id}`;
    const src = `${ART}${o.id}.png`;
    if (o.id === 'anthem') {
      // ANTHEM: the coloured picture shows her charge, from the left.
      const art = el('div', 'bk-sf-art');
      const color = img(src, 'bk-sf-pic');
      color.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      art.append(img(src, 'bk-sf-pic is-grey'), color);
      b.append(art);
    } else {
      b.append(img(src, 'bk-sf-pic'));
    }
    b.addEventListener('mouseenter', () => show(o));
    b.addEventListener('mouseleave', hint);
    b.addEventListener('focus', () => show(o));
    b.addEventListener('blur', hint);
    b.addEventListener('click', () => show(o));
    grid.append(b);
  }
  hint();
  root.append(grid, bar);
  return root;
}
