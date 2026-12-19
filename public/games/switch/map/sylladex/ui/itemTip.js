// itemTip.js: the hover and keyboard-focus tooltip for item cards (the sylladex page, the stats window's areas). A card
// gets its text with setItemTip(node, info); one floating box, shown under the card, follows the pointer or focus.
// It shows the item's name, its description, and the howTo line (what it does and what to do with it) when it has one.
// Styles: css/switch-sylladex-binary.css (.syl-item-tip). No inline style attributes (CSP): position is set with CSSOM.

const TIPS = new WeakMap();
let tipEl = null;
let shownFor = null;

function tipBox() {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'syl-item-tip';
    tipEl.setAttribute('role', 'tooltip');
    tipEl.hidden = true;
    document.body.append(tipEl);
  }
  return tipEl;
}

// Shows the tooltip under `node` (above it when there is no room below), kept inside the viewport.
function show(node) {
  const info = TIPS.get(node);
  if (!info) return;
  const box = tipBox();
  box.replaceChildren();
  const name = document.createElement('div');
  name.className = 'syl-item-tip-name';
  name.textContent = info.name;
  box.append(name);
  if (info.description) {
    const desc = document.createElement('div');
    desc.className = 'syl-item-tip-desc';
    desc.textContent = info.description;
    box.append(desc);
  }
  if (info.howTo) {
    const how = document.createElement('div');
    how.className = 'syl-item-tip-how';
    how.textContent = info.howTo;
    box.append(how);
  }
  box.hidden = false;
  shownFor = node;
  const r = node.getBoundingClientRect();
  const w = box.offsetWidth;
  const h = box.offsetHeight;
  const left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
  const below = r.bottom + 6 + h <= window.innerHeight;
  const top = below ? r.bottom + 6 : Math.max(6, r.top - h - 6);
  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(top)}px`;
}

function hide(node) {
  if (node && shownFor !== node) return;
  if (tipEl) tipEl.hidden = true;
  shownFor = null;
}

// Gives `node` its tooltip text: { name, description, howTo }. Calling it again replaces the text.
export function setItemTip(node, info) {
  if (!node || !info?.name) return;
  TIPS.set(node, { name: info.name, description: info.description || '', howTo: info.howTo || '' });
  node.dataset.itemTip = '1';
  if (!installed) install();
}

let installed = false;
function install() {
  installed = true;
  const owner = (target) => target?.closest?.('[data-item-tip]') || null;
  document.addEventListener('pointerover', (e) => { const n = owner(e.target); if (n) show(n); });
  document.addEventListener('pointerout', (e) => { const n = owner(e.target); if (n && !n.contains(e.relatedTarget)) hide(n); });
  document.addEventListener('focusin', (e) => { const n = owner(e.target); if (n) show(n); });
  document.addEventListener('focusout', (e) => { const n = owner(e.target); if (n) hide(n); });
  // A re-render replaces the card under the pointer: the box goes with it.
  window.addEventListener('scroll', () => hide(null), true);
}
