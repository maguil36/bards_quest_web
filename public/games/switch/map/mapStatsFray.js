// mapStatsFray.js: the Fraymotifs area of the character window (E), full width. Called from areaContentEl in
// map/mapStatsAreas.js. Styles: css/switch-stats-fray.css. No inline style attributes (CSP): CSSOM only.
// Look copied from the battle's Fraymotif menu (battle/battleUIFraymotif.js, battle/battleUI.js, css/switch-battle.css).
import { FRAYMOTIF_ABILITIES, getFraymotifBackground, fraymotifCast, partnerNames, missingPartners, pooledCharge, chargeShares } from '../battle/battleFraymotifData.js';
import { fraymotifPlainText } from '../battle/fraymotifs/registry.js';
import { isPartyFraymotif } from '../battle/battleFraymotifData.js';
import { paintFraymotifButton, paintChargeBar, buildPartnerHexes, chargeColor } from '../battle/fraymotifStyle.js';
import { el } from './mapStrifeUI.js';
import { TOUCH } from '../gameKeys.js';

// Same value as the battle's full charge bar (battle/battleUIFraymotif.js; not imported: that module pulls in battleUIShared.js).
const CHARGE_MAX = 1000;
const HINT = TOUCH ? 'Tap a fraymotif to see what it does' : 'Hover a fraymotif to see what it does';
const NO_FRAYMOTIFS = 'No fraymotifs.';
const BACKGROUND_DIR = '/games/switch/images/battleUI/';

// Pixel font for the button names, drawn with the battle's settings (BitmapFontRenderer is a classic script global).
let nameFont = null;
function nameCanvas(text, color) {
  if (typeof BitmapFontRenderer === 'undefined') return null;
  if (!nameFont) {
    nameFont = new BitmapFontRenderer({
      fontFamily: '"Courier New", monospace',
      fontWeight: '900',
      baseFontSize: 14,
      scale: 8,
      opacityThreshold: 200
    });
  }
  const canvas = nameFont.renderText(text, color, 'transparent', null, 0, 1.75, false, 14);
  canvas.style.maxWidth = '100%';
  canvas.style.height = 'auto';
  return canvas;
}

// ui: the MapCharacterStatsUI (ui.gameState). Returns a fresh element.
export function fraymotifAreaEl(ui, characterId) {
  const wrap = el('div', 'stats-area stats-area-fraymotifs');
  // As in battle: this character's background, and each joint partner's hexagon as a hidden layer over it, shown while
  // a joint fraymotif with that partner is hovered or focused (css/switch-fraymotif-hover.css .fm-hex).
  wrap.style.backgroundImage = `url('${BACKGROUND_DIR}${getFraymotifBackground(characterId)}')`;
  wrap.append(...buildPartnerHexes(characterId, BACKGROUND_DIR));

  const panel = el('div', 'fraymotif-panel');
  panel.style.setProperty('--fm-panel', chargeColor(characterId));
  wrap.append(panel);

  const fraymotifs = FRAYMOTIF_ABILITIES[characterId] || [];
  const bar = el('div', 'fraymotif-desc');
  const showHint = () => {
    bar.replaceChildren(el('div', 'fraymotif-desc-text is-hint', HINT));
  };

  if (fraymotifs.length === 0) {
    bar.replaceChildren(el('div', 'fraymotif-desc-text is-hint', NO_FRAYMOTIFS));
    panel.append(bar);
    return wrap;
  }

  const charge = Math.max(0, Math.min(CHARGE_MAX, ui.gameState?.characters?.[characterId]?.fraymotifCharge || 0));

  // Buttons (battle: renderFragmotifSelection), painted in the caster's aspect colours (battle/fraymotifStyle.js), each
  // with its own thin charge bar under it, as in battle (no shared meter): every contributor's share in their colour.
  // Ready when the charge covers that fraymotif's cost. A joint one needs its partners with you (the current character
  // and the party stand in for "in the strife" here) and pools their saved charge with this character's.
  const gs = ui.gameState;
  const together = [gs?.currentCharacter, ...(gs?.partyIds?.() || [])].filter(Boolean);
  const companions = together.filter((id) => id !== characterId)
    .map((id) => ({ id, hp: 1, fraymotifCharge: Math.min(CHARGE_MAX, gs?.characters?.[id]?.fraymotifCharge || 0) }));
  const withYou = together.includes(characterId);
  const list = el('div', 'fraymotif-list');
  fraymotifs.forEach((ability) => {
    const joint = !!ability.partners?.length;
    const missing = joint ? (withYou ? missingPartners(ability, companions) : ability.partners) : [];
    const lenders = missing.length ? [] : companions;
    const pool = pooledCharge(ability, charge, lenders);
    const shares = chargeShares(ability, characterId, charge, lenders);
    const slot = el('div', 'fraymotif-slot');
    const chargeBar = paintChargeBar(el('div', 'fraymotif-charge'), ability.cost, shares);
    chargeBar.setAttribute('aria-hidden', 'true');
    const button = el('button', 'fraymotif-ability-button');
    button.type = 'button';
    button.setAttribute('aria-label', ability.name);
    paintFraymotifButton(button, fraymotifCast(ability, characterId), {
      ready: !missing.length && pool >= ability.cost,
      name: ability.name,
      makeCanvas: nameCanvas,
      party: isPartyFraymotif(ability)
    });

    const showAbility = () => {
      const head = el('div', 'fraymotif-desc-head');
      head.append(el('span', 'fraymotif-desc-name', ability.name.toUpperCase()));
      if (joint) head.append(el('span', 'fraymotif-desc-with', `With ${partnerNames(ability.partners)}`));
      // The charge toward it: "700/1000", or "700 + Chloe 300 = 1000/1000" when a partner lends theirs.
      const sum = shares.length > 1
        ? `${shares[0].amount} + ${shares.slice(1).map((x) => `${partnerNames([x.id])} ${x.amount}`).join(' + ')} = ${pool}`
        : `${charge}`;
      head.append(el('span', 'fraymotif-desc-cost', `Charge: ${sum}/${ability.cost}`));
      const text = joint
        ? `${fraymotifPlainText(ability.base)} Needs ${partnerNames(ability.partners)} in the strife; their charge adds to yours (${missing.length ? `not with you now` : `pooled now: ${pool}`}).`
        : fraymotifPlainText(ability.base);
      bar.replaceChildren(head, el('div', 'fraymotif-desc-text', text));
    };
    button.addEventListener('mouseenter', showAbility);
    button.addEventListener('focus', showAbility);
    button.addEventListener('mouseleave', showHint);
    button.addEventListener('blur', showHint);
    slot.append(button, chargeBar);
    list.append(slot);
  });

  showHint();
  panel.append(list, bar);
  return wrap;
}
