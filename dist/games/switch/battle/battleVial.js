// battleVial.js: the Homestuck HEALTH VIAL, the battle HP gauge (1 vs 1 panels and every squad battler's small gauge).
// A grey glass capsule (images/battleUI/vial/capsule.png, cut from the strife flash) stays put; a white rod with a black outline
// fills the capsule at full HP and its right end marks the HP; the rod's inside is pink gel. The rod never changes length: losing
// HP slides the whole rod left, out through the capsule's left wall. The part that has slid off sticks out left of the capsule in
// grey: the rod is drawn twice with the same offset, white in a clip that is the glass's inside and grey in a clip left of it.
// At 0 HP the whole rod is out and grey, and the capsule breaks. Sizes are the reference's own pixels (160x44 box,
// the capsule's width): capsule 160x33 at x 0, its inside (the white rod's clip) x 2 to 158, the grey rod's clip x -158 to 2, the gel (full HP) 148 px from x 5, the rod
// 156 px long and 14 px tall. Offsets and the gel width are set with CSSOM only (the CSP forbids style attributes). Styling,
// flicker and pop keyframes: css/switch-battle-vial.css.
// Colours (paintVial): a hero's gel is the hero's colour and its capsule is tinted with it; an enemy's gel is black.

import { CHARACTERS } from '../map/mapCharacters.js';

export const VIAL_W = 160;      // the capsule's width
export const VIAL_GEL = 148;    // gel length at full HP
const CLIP_L = 2;               // the capsule's inside, which clips the rod: x 2 to 158
const ROD_LEN = 156;            // the rod fills that inside at full HP
const ROD_ZERO = 0;             // where the rod's end is at 0 HP: past the left wall, out of the capsule
const ROD_BASE = 10;            // where it is at "0+" HP (gel start 5 plus the 5 px outline and gap past the gel end)
const SLIDE_MS = 120;           // the rod slides over about 3 frames (150 ms in the reference)
const POP_MS = 384;             // the capsule pop: 8 captured frames

// `cls` adds classes (e.g. 'sq-vial' for the small squad gauge). `label` false leaves out the HEALTH VIAL caption.
export function vialMarkup(cls = '', label = true) {
  return `<div class="hp-vial ${cls}" role="img" aria-label="Health vial">`
    + '<div class="vial-capsule"></div>'
    + '<div class="hp-track vial-track"></div>'
    + '<div class="vial-rodclip"><div class="vial-rod"></div></div>'
    + '<div class="vial-rodclip vial-rodclip-out"><div class="vial-rod vial-rod-out"></div></div>'
    + '<div class="hp-current vial-gel"></div>'
    + (label ? '<div class="vial-label"></div>' : '')
    + '</div>';
}

// The rod's end for `frac`, as a left shift of the full-length rod; the gel is the part of the strip left of that end.
const rodShift = (frac) => `translateX(${(frac > 0 ? ROD_BASE + VIAL_GEL * Math.min(1, frac) : ROD_ZERO) - CLIP_L - ROD_LEN}px)`;
const gelPx = (frac) => `${VIAL_GEL * Math.min(1, Math.max(0, frac))}px`;
const place = (vial, gel, frac) => {
  const shift = rodShift(frac);
  vial.querySelectorAll('.vial-rod').forEach((rod) => { rod.style.transform = shift; });
  if (gel) gel.style.width = gelPx(frac);
};

// Moves a vial to `frac` (0..1) of full HP. `prev` is the fraction this gauge showed before (a re-render makes a new element),
// so a slide or a faint that started before the redraw still plays. A new vial that is already empty stays gone.
export function setVial(vial, frac, prev = null) {
  const rod = vial && vial.querySelector('.vial-rod');
  if (!rod) return;
  const gel = vial.querySelector('.vial-gel');
  frac = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0));
  if (!vial.dataset.vial) {
    vial.dataset.vial = '1';
    const from = prev == null ? frac : prev;
    if (from <= 0 && frac <= 0) vial.classList.add('vial-gone');
    vial.classList.add('vial-snap');
    place(vial, gel, from);
    void rod.offsetWidth; // commit the start position with no transition
    vial.classList.remove('vial-snap');
  }
  place(vial, gel, frac);
  vial.dataset.hp = String(frac);
  if (frac > 0) {
    clearTimeout(vial._popTimer);
    vial.classList.remove('vial-pop', 'vial-gone');
    return;
  }
  if (vial.classList.contains('vial-gone') || vial.classList.contains('vial-pop')) return;
  // The rod is out after the slide; then the capsule pops and the vial is gone.
  vial._popTimer = setTimeout(() => {
    if (!vial.isConnected || Number(vial.dataset.hp) > 0) return;
    vial.classList.add('vial-pop');
    vial._popTimer = setTimeout(() => { if (Number(vial.dataset.hp) <= 0) vial.classList.add('vial-gone'); }, POP_MS);
  }, SLIDE_MS + 10);
}

// Paints a vial for `battler` on `side` ('player' or 'enemy'): a hero's gel takes the hero's colour (CHARACTERS[id].color, the same
// colour as the stats window) and the capsule gets the vial-hero tint; an enemy's gel is black (vial-enemy). A battler with no
// colour keeps the default pink.
export function paintVial(vial, battler, side) {
  if (!vial) return;
  if (side === 'enemy') {
    vial.classList.add('vial-enemy');
    vial.classList.remove('vial-hero');
    vial.style.removeProperty('--vial-gel');
    return;
  }
  const color = battler && CHARACTERS[battler.id] && CHARACTERS[battler.id].color;
  if (color) {
    vial.style.setProperty('--vial-gel', color);
    vial.classList.add('vial-hero');
    vial.classList.remove('vial-enemy');
  } else {
    vial.classList.remove('vial-hero', 'vial-enemy');
    vial.style.removeProperty('--vial-gel');
  }
}
