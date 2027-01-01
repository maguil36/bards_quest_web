// vials.js: the health vials over heads, ported from the Switch game's HEALTH VIAL
// (public/games/switch/battle/battleVial.js). Two of them: hers, always (hidden while she is dead, gel #6600ff), and
// the enemy her next attack would go for (black gel). Both pulse, as hers does there. Geometry is in reference pixels of the Switch vial's 160 px
// box, each times --vu (one CSS length per reference pixel, set in vials.css). Pure functions first (testable in
// Node); the DOM part is createVials, which writes only when a value changes.
import { autoTarget } from '../sim/autoTarget.js';

const VIAL_GEL = 148;      // gel length at full health
export const LINGER = 0.6;        // s the last target stays after it is lost, and a dead one after its death
const OVER_HOLD = 0.3;            // s hers stays see-through after it has left the enemy's body, so it does not flicker
const CLIP_L = 2;                 // the capsule's inside: x 2 to 158
const ROD_LEN = 156;              // the rod fills that inside at full health
const ROD_ZERO = 0;               // where the rod's end is at 0 health: out past the left wall
const ROD_BASE = 10;              // where it is at "0+" health (gel start 5, plus the outline and gap past the gel end)
const SLIDE_MS = 120;             // the rod slides over about 3 frames
const POP_MS = 384;               // the capsule pop: 8 steps

const isDead = (e) => e.state === 'dead' || !(e.hp > 0);
const clamp01 = (f) => (Number.isFinite(f) ? Math.max(0, Math.min(1, f)) : 0);

// The rod's shift and the gel's width, in reference pixels, for `frac` (0 to 1) of health. The rod shift is 0 at
// full, -158 at 0.
export function vialGeometry(frac) {
  const f = clamp01(frac);
  const rod = (f > 0 ? ROD_BASE + VIAL_GEL * f : ROD_ZERO) - CLIP_L - ROD_LEN;
  return { rod, gel: VIAL_GEL * f };
}

// Which enemy the enemy vial shows, given the one it showed last (`held`: { id, time, dead } or null) and the step's
// dt. A new autoTarget is shown at once. With none, the last one stays LINGER seconds; a dead one stays LINGER
// seconds from its death (so the rod slides out and the capsule pops), even if a new target has come up. An abused
// one is dropped at once.
export function vialTarget(world, held, dt = 0) {
  const shown = held ? (world.enemies || []).find((e) => e.id === held.id) : null;
  if (held && (!shown || shown.state === 'abused')) return null;
  if (shown && isDead(shown)) {
    const time = (held.dead ? held.time : LINGER) - dt;
    return time > 0 ? { id: shown.id, time, dead: true } : null;
  }
  const target = autoTarget(world);
  if (target) return { id: target.id, time: LINGER, dead: false };
  if (!shown) return null;
  const time = held.time - dt;
  return time > 0 ? { id: shown.id, time, dead: false } : null;
}

// Two vials of w x h px, each with its bottom centre on its point. Gives the y for the enemy's (moved up if it would
// touch hers) and `over`: whether hers lies over the enemy's body (from its vial down to its feet).
export function vialClear(mine, its, w, h) {
  const dx = Math.abs(mine.x - its.x);
  const y = dx < w && Math.abs(mine.y - its.y) < h + 2 ? mine.y - h - 2 : its.y;
  return { y, over: dx < w * 0.75 && mine.y > y && mine.y - h < its.foot };
}

const put = (cache, key, fn, value) => {
  if (cache[key] === value) return;
  cache[key] = value;
  fn(value);
};

// One vial: its element, the classes that show it, and the rod and gel positions.
function makeVial(doc, kind) {
  const el = doc.createElement('div');
  el.className = `bk-vial bk-vial-${kind} bk-vial-off`;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', kind === 'hero' ? 'Her health' : 'Enemy health');
  el.innerHTML = '<div class="bk-vial-capsule"></div>'
    + '<div class="bk-vial-rodclip"><div class="bk-vial-rod"></div></div>'
    + '<div class="bk-vial-rodclip bk-vial-rodclip-out"><div class="bk-vial-rod bk-vial-rod-out"></div></div>'
    + '<div class="bk-vial-gel"></div>';
  const rods = el.querySelectorAll('.bk-vial-rod');
  const gel = el.querySelector('.bk-vial-gel');
  const slot = { el, id: undefined, frac: -1, shown: false, pos: '', popTimer: 0, goneTimer: 0 };

  // Sets the rod and gel. `snap` jumps with no slide (a new target, or the first show).
  function paint(frac, snap) {
    const g = vialGeometry(frac);
    if (snap) el.classList.add('bk-vial-snap');
    rods.forEach((rod) => { rod.style.transform = `translateX(calc(${g.rod} * var(--vu)))`; });
    gel.style.width = `calc(${g.gel} * var(--vu))`;
    if (snap) {
      void rods[0].offsetWidth;   // commit the start position with no transition
      el.classList.remove('bk-vial-snap');
    }
  }

  function clearPop() {
    clearTimeout(slot.popTimer);
    clearTimeout(slot.goneTimer);
    slot.popTimer = 0;
    slot.goneTimer = 0;
    el.classList.remove('bk-vial-pop', 'bk-vial-gone');
  }

  function setShown(on) {
    if (slot.shown === on) return;
    slot.shown = on;
    el.classList.toggle('bk-vial-off', !on);
    if (!on) { clearPop(); slot.id = undefined; slot.frac = -1; }
  }

  // Health `frac` for the battler `id`. A new id snaps; a health of 0 slides the rod out, then the capsule pops.
  function set(id, frac) {
    setShown(true);
    if (slot.id !== id) {
      slot.id = id;
      clearPop();
      paint(frac, true);
      slot.frac = frac;
    } else if (slot.frac !== frac) {
      paint(frac, false);
      slot.frac = frac;
    }
    if (frac > 0) { clearPop(); return; }
    if (el.classList.contains('bk-vial-pop') || el.classList.contains('bk-vial-gone') || slot.popTimer) return;
    slot.popTimer = setTimeout(() => {
      el.classList.add('bk-vial-pop');
      slot.goneTimer = setTimeout(() => el.classList.add('bk-vial-gone'), POP_MS);
    }, SLIDE_MS + 10);
  }

  // Moves the vial to a point in HUD pixels; hidden when the point is not on screen. Only writes a changed position.
  function place(pt) {
    if (!slot.shown) return;
    const seen = !!(pt && pt.visible);
    el.classList.toggle('bk-vial-unseen', !seen);
    if (!seen) return;
    // The CSS `translate` property: centred on the point, bottom edge on it.
    const pos = `calc(${Math.round(pt.x)}px - 50%) calc(${Math.round(pt.y)}px - 100%)`;
    if (pos !== slot.pos) { slot.pos = pos; el.style.translate = pos; }
  }

  return { el, set, place, setShown, paint, slot };
}

// A vial that stays where it is (the Stats page's picture): full or empty as `frac` says, no pop. Its box is the 160
// px capsule times --vu, set by the page's CSS. Hers, so the hero colours.
export function stillVial(doc, frac) {
  const v = makeVial(doc, 'hero');
  v.setShown(true);
  v.paint(clamp01(frac), true);
  return v.el;
}

export function createVials(doc) {
  const el = doc.createElement('div');
  el.className = 'bk-vials';
  const hero = makeVial(doc, 'hero');
  const foe = makeVial(doc, 'enemy');
  el.append(hero.el, foe.el);
  let held = null, foeEntity = null, size = { at: 0, w: 0, h: 0 };   // size: a vial's px, read again when the window changes
  // how far the enemy's vial is moved up, eased; s that hers still stays see-through
  let shift = 0, shiftId = null, overLeft = 0;
  const cache = {};

  // Once per sim step: picks the enemy and sets both health fractions.
  function update(world, dt = 0) {
    const p = world.player;
    held = vialTarget(world, held, dt);
    foeEntity = held ? (world.enemies || []).find((e) => e.id === held.id) || null : null;
    const heroOn = !!p && p.state !== 'dead';
    put(cache, 'heroOn', (on) => hero.setShown(on), heroOn);
    if (heroOn) hero.set('hero', p.maxHp ? clamp01(p.hp / p.maxHp) : 0);
    put(cache, 'foeOn', (on) => foe.setShown(on), !!foeEntity);
    if (foeEntity) foe.set(foeEntity.id, foeEntity.maxHp ? clamp01(foeEntity.hp / foeEntity.maxHp) : 0);
  }

  // Once per rendered frame: positions only. `project(entity, dt)` gives { x, y, visible, foot } in HUD pixels, or
  // null. The enemy stands behind her head most of the time: its vial keeps clear of hers, and hers turns see-through
  // over its body.
  function place(world, project, dt = 0) {
    if (!project) return;
    const mine = hero.slot.shown ? project(world.player, dt) : null;
    const its = foeEntity && foe.slot.shown ? project(foeEntity, dt) : null;
    let over = false;
    if (mine && its && mine.visible && its.visible) {
      if (size.at !== globalThis.innerWidth) size = { at: globalThis.innerWidth, w: hero.el.offsetWidth, h: hero.el.offsetHeight };
      const spot = vialClear(mine, its, size.w, size.h);
      if (shiftId !== foeEntity.id) { shiftId = foeEntity.id; shift = spot.y - its.y; }
      shift += (spot.y - its.y - shift) * Math.min(1, dt * 14);   // eased, so it does not jump as they come together
      its.y += shift;
      overLeft = spot.over ? OVER_HOLD : overLeft - dt;
      over = overLeft > 0;
    }
    if (mine) hero.place(mine);
    if (its) foe.place(its);
    put(cache, 'over', (on) => hero.el.classList.toggle('bk-vial-over', on), over);
  }

  return {
    el, update, place,
    reset() {
      held = null;
      foeEntity = null;
      hero.setShown(false);
      foe.setShown(false);
      cache.heroOn = cache.foeOn = undefined;
    }
  };
}
