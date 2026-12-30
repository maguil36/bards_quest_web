// fraymotifs.js: the Fraymotifs page, the Switch game's (map/mapStatsFray.js). Her five fraymotifs as the Switch
// game's buttons (rage look, charge bar under each) painted by battle/fraymotifStyle.js; the hover animation is
// css/switch-fraymotif-hover.css. Hovering or focusing a button (mouse, keys or controller) lights it and shows what
// it does in the bar under the list, one at a time: a hover takes the focus from the button that has it, and keys put
// the pointer out of play (.is-keys) until it moves. The bar: the keys, her Anthem, and the text. Nothing is picked
// and nothing is played from here.
import { withSwitch, hostEl, nameCanvas } from '../switchPages.js';
import { fraymotifTexts } from '../pageData.js';
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { label, fill } from '../../input/bindings.js';
import { el } from '../../../shared/dom.js';

const BG_DIR = new URL('../../../switch/images/battleUI/', import.meta.url).href;
const HINT = 'Hover a fraymotif to see how to play it';
const COST = 100;   // a fraymotif costs a full Anthem bar, as in the Switch game
const PAD_KEYS = ['A', 'B', 'X', 'Y', 'RB'];

export function draw(ctx) {
  return withSwitch(ctx, ({ style, data }) => {
    const anthem = Math.max(0, Math.min(COST, ctx.world.player.anthem || 0));
    const pad = !!ctx.pad;
    const texts = fraymotifTexts();
    const running = texts.findIndex((t) => t.id === (ctx.world.motif && ctx.world.motif.id));

    const wrap = el('div', 'stats-area stats-area-fraymotifs');
    wrap.style.backgroundImage = `url('${BG_DIR}${data.getFraymotifBackground('alexis')}')`;
    const panel = el('div', 'fraymotif-panel');
    panel.style.setProperty('--fm-panel', style.chargeColor('alexis'));
    const list = el('div', 'fraymotif-list');
    const bar = el('div', 'fraymotif-desc');

    const keysOf = (i) => (pad ? `${label('anthem', true)} + ${PAD_KEYS[i]}` : `${label('anthem')} + ${i + 1}`);
    const hint = () => bar.replaceChildren(el('div', 'fraymotif-desc-text is-hint', HINT));
    // The bar's text for the fraymotif at index i: name, keys and Anthem on one line, then what it does.
    const describe = (i) => {
      const t = texts[i];
      const head = el('div', 'fraymotif-desc-head');
      const side = el('span', 'fraymotif-desc-side');
      side.append(el('span', 'fraymotif-desc-keys', keysOf(i)), el('span', 'fraymotif-desc-cost', `Anthem ${Math.floor(anthem)}%`));
      head.append(el('span', 'fraymotif-desc-name', FRAYMOTIFS[t.id].name.toUpperCase()), side);
      bar.replaceChildren(head, el('div', 'fraymotif-desc-text', fill(t.text, pad)));
    };
    // Resting: the one that runs, if any, else the hint.
    const rest = () => (running >= 0 ? describe(running) : hint());

    const buttons = [];
    let hovering = false;   // the focus comes from a hover
    // Lights button i alone (-1: none) and writes its text.
    const show = (i) => {
      buttons.forEach((b, k) => b.classList.toggle('is-focused', k === i));
      if (i < 0) rest(); else describe(i);
    };
    list.addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) list.classList.remove('is-keys'); });
    texts.forEach((t, i) => {
      const slot = el('div', 'fraymotif-slot');
      const button = el('button', 'fraymotif-ability-button');
      button.type = 'button';
      button.dataset.nav = `fm-${t.id}`;
      button.setAttribute('aria-label', FRAYMOTIFS[t.id].name);
      style.paintFraymotifButton(button, ['alexis'], { ready: anthem >= COST, name: FRAYMOTIFS[t.id].name, makeCanvas: nameCanvas });
      const charge = style.paintChargeBar(el('div', 'fraymotif-charge'), COST, [{ id: 'alexis', amount: anthem }]);
      charge.setAttribute('aria-hidden', 'true');
      buttons.push(button);
      button.addEventListener('mouseenter', () => {
        if (!list.contains(document.activeElement)) { show(i); return; }
        hovering = true;
        button.focus({ preventScroll: true });
        hovering = false;
      });
      button.addEventListener('mouseleave', () => show(buttons.indexOf(document.activeElement)));
      button.addEventListener('focus', () => { list.classList.toggle('is-keys', !hovering); show(i); });
      button.addEventListener('blur', () => show(-1));
      slot.append(button, charge);
      list.append(slot);
    });

    rest();
    panel.append(list, bar);
    wrap.append(panel);
    return hostEl(wrap);
  });
}
