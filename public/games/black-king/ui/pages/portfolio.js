// portfolio.js: the Strife Portfolio page, the combo page: pick a weapon in the portfolio, and it tells you its
// facts, its combos and its Links. Left: the portfolio art and the weapon's box (what runs out, if anything). Right:
// the combos, then the Links.
import { createFolio } from '../deckFolio.js';
import { ammoItems, SHIELD_TEXT } from '../pageData.js';
import { WEAPON_NAMES, PURPOSE, LINK_EXPLAINER, speedOf, reachOf, comboRows, linksFrom, openingCauses, weaponConditions } from '../deckData.js';
import { WEAPONS } from '../../data/weapons.js';
import { OPENINGS } from '../../data/links.js';
import { fill } from '../../input/bindings.js';
import { inputIcons } from '../comboIcons.js';
import { el } from '../../../shared/dom.js';

const row = (label, value) => {
  const r = el('div', 'bk-pf-row');
  r.append(el('div', 'bk-pf-label', label), el('div', 'bk-pf-value', value));
  return r;
};

export function draw(ctx) {
  const pad = !!ctx.pad, w = ctx.weapon, name = WEAPON_NAMES[w];
  const root = el('div', 'bk-pt');

  // Left: the art and the weapon's box.
  const left = el('section', 'bk-pt-left');
  const folio = createFolio((x) => ctx.pick(x));
  folio.refresh(ctx.held, w);
  const art = el('div', 'bk-pt-folio');
  art.append(folio.node);
  const box = el('div', 'bk-pt-box');
  box.dataset.scroll = `facts-${w}`;
  const title = el('div', 'bk-pt-ctop');
  title.append(el('div', 'bk-pf-name', name));
  const ammo = ammoItems(ctx.world).find((x) => x.id === w);
  if (ammo) title.append(el('span', 'bk-pt-dmg', `${ammo.name} ${ammo.now} / ${ammo.max}`));
  box.append(title, el('div', 'bk-pf-text', fill(PURPOSE[w], pad)));
  box.append(
    row('Speed', speedOf(w).text),
    row('Reach', `${reachOf(w).toFixed(1)} m`),
    row('Parry', `press at most ${WEAPONS[w].guard.window.toFixed(2)} s before the blow`),
    row('Block', `costs ${Math.round(WEAPONS[w].guard.cost * 100)}% of the guard`),
    row('Shields', fill(SHIELD_TEXT[w] || 'Nothing', pad)),
    row('Inflicts', weaponConditions(w).join(', ') || 'Nothing'),
  );
  if (ammo) box.append(row(ammo.name, fill(ammo.text, pad)));
  left.append(art, box);

  // Right: the combos, then the Links, in one list.
  const right = el('section', 'bk-pt-right');
  right.append(el('div', 'bk-pf-heading', `Combos: ${name}`));
  const list = el('div', 'bk-pt-list');
  list.dataset.scroll = `combos-${w}`;
  for (const c of comboRows(w)) {
    const r = el('div', 'bk-pt-combo');
    const top = el('div', 'bk-pt-ctop');
    top.append(el('span', 'bk-pt-cname', c.name), el('span', 'bk-pt-dmg', `Damage ${c.damage}`));
    // Under the damage, right-aligned: one tag for each condition the combo inflicts.
    const keys = el('div', 'bk-pt-keys');
    keys.append(inputIcons(c.inputs, pad));
    r.append(top, keys);
    if (c.conditions.length) {
      const tags = el('div', 'bk-pt-tags');
      for (const x of c.conditions) tags.append(el('span', `bk-pt-tag is-${x.toLowerCase().replace(/ /g, '-')}`, x));
      r.append(tags);
    }
    r.append(el('div', 'bk-pt-ctext', c.text));
    list.append(r);
  }
  list.append(el('div', 'bk-pf-heading', 'Links'), el('div', 'bk-pt-ctext', LINK_EXPLAINER));
  for (const l of linksFrom(w)) {
    const r = el('div', 'bk-pt-ctext');
    r.append(el('b', '', l.name), ` Hit an enemy another weapon left ${l.opening}.`);
    list.append(r);
  }
  const opens = [...new Set(Object.values(WEAPONS[w].moves).map((m) => m.opens).filter(Boolean))];
  if (opens.length) list.append(el('div', 'bk-pt-label', 'For the other weapons, it leaves enemies'));
  for (const id of opens) {
    const r = el('div', 'bk-pt-ctext');
    r.append(el('b', '', OPENINGS[id].label), ` ${openingCauses(id).filter((c) => c.weapon === w).map((c) => c.name).join(', ')}`);
    list.append(r);
  }
  right.append(list);

  root.append(left, right);
  return root;
}
