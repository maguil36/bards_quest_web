// overkill.js: the OVERKILL counter, the MASH and the title card for an Abuse finisher. Reads the events and the world, never
// changes them. MASH stands there as long as a press counts. The counter sits on the right, 38% down, and grows and changes colour with each hit. The title card
// slams in at the final hit. Pure helpers at the top are tested in Node (tests/overkill.test.mjs). Animates with
// transform and opacity only.
import { mashOpen } from '../sim/abuse.js';

export const TALLY_S = 0.15;       // the shown number runs up to the real one in this time
const PUNCH_S = 0.18;       // a hit punches the counter from HIT_PUNCH back to 1
const HIT_PUNCH = 1.25;
const MASH_PUNCH = 1.08, MASH_TEXT_PUNCH = 1.35;
const GROW_PER_HIT = 0.05;  // the counter gets a little bigger with each hit...
const GROW_MAX = 1.5;       // ...up to this
const TITLE_IN_S = 0.14;    // the title slams from 1.8 to 1
const END_HOLD_S = 0.5;     // the counter and title start to leave this long after abuseEnd
const LEAVE_S = 0.25;       // fade and slide out

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// 1234567 -> '1,234,567'.
export function formatThousands(n) {
  const s = String(Math.max(0, Math.floor(Number(n) || 0)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Colour tier: white for hits 1-2, yellow 3-4, orange 5-6, hot purple 7 and up. Returns 0..3.
export function overkillTier(hitCount) {
  const n = Number(hitCount) || 0;
  return n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
}

// How big the counter is for this many hits: 1 at the first hit, up to GROW_MAX.
export function overkillScale(hitCount) {
  const n = Number(hitCount) || 0;
  return Math.min(GROW_MAX, 1 + GROW_PER_HIT * Math.max(0, n - 1));
}

// The number shown t seconds after it was set to `to` from `from`: ease-out over TALLY_S, whole numbers, exact at the end.
export function tallyValue(from, to, t) {
  const p = clamp01(t / TALLY_S);
  const e = 1 - (1 - p) * (1 - p) * (1 - p);
  return Math.round(from + (to - from) * e);
}

// The title's font size as a CSS value: 7.5vh, or smaller so a long name fits 48vw on one line (caps about 0.62em wide).
export function titleFontSize(name) {
  const n = Math.max(1, String(name || '').length);
  return `min(7.5vh, ${(77 / n).toFixed(2)}vw)`;
}

const reducedMotion = () => !!(globalThis.matchMedia && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches);
const mk = (doc, tag, cls, text) => {
  const el = doc.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const cancelAnims = (el) => { if (el.getAnimations) el.getAnimations().forEach((a) => a.cancel()); };

export function createOverkill(parent, doc = globalThis.document) {
  if (!parent || !doc) return null;
  const stack = mk(doc, 'div', 'bk-ok-stack');
  const counter = mk(doc, 'div', 'bk-ok');
  const num = mk(doc, 'div', 'bk-ok-num', '0');
  counter.append(mk(doc, 'div', 'bk-ok-label', 'OVERKILL'), num);
  const mash = mk(doc, 'div', 'bk-ok-mash'), mashText = mk(doc, 'div', 'bk-ok-mash-text', 'MASH');
  mash.append(mashText);
  stack.append(counter);
  const title = mk(doc, 'div', 'bk-ok-title');
  const titleText = mk(doc, 'div', 'bk-ok-title-text');
  title.append(mk(doc, 'div', 'bk-ok-title-bar'), titleText);
  parent.append(stack, mash, title);

  const s = {
    shown: 0, from: 0, to: 0, tallyT: TALLY_S,   // the tally runs for tallyT seconds, done at TALLY_S
    hits: 0, tier: -1, scale: -1,
    mashOn: false,
    counterOn: false, titleOn: false,
    endT: -1, leaving: false, leaveT: 0           // endT counts from abuseEnd; leaving once END_HOLD_S has passed
  };

  const setShown = (v) => { if (v !== s.shown) { s.shown = v; num.textContent = formatThousands(v); } };
  const setTo = (v) => { s.from = s.shown; s.to = Number(v) || 0; s.tallyT = 0; };
  const punch = (peak, el = num) => {
    if (reducedMotion() || typeof el.animate !== 'function') return;
    el.animate([{ transform: `scale(${peak})` }, { transform: 'scale(1)' }],
      { duration: PUNCH_S * 1000, easing: 'ease-out' });
  };
  const showCounter = () => { if (!s.counterOn) { s.counterOn = true; counter.classList.add('bk-on'); } };
  const hideCounter = () => {
    s.counterOn = false;
    cancelAnims(counter);
    counter.classList.remove('bk-on', 'bk-leave');
  };
  const showTitle = (name) => {
    if (!name) return;
    cancelAnims(title);
    titleText.textContent = name;
    title.style.fontSize = titleFontSize(name);
    title.classList.remove('bk-leave');
    title.classList.add('bk-on');
    s.titleOn = true;
    if (!reducedMotion() && typeof title.animate === 'function') {
      title.animate([
        { transform: 'translate(-50%, -50%) rotate(-4deg) scale(1.8)', opacity: 0 },
        { transform: 'translate(-50%, -50%) rotate(-4deg) scale(1)', opacity: 1 }
      ], { duration: TITLE_IN_S * 1000, easing: 'ease-out' });
    }
  };
  const clearTitle = () => {
    cancelAnims(title);
    title.classList.remove('bk-on', 'bk-leave');
    s.titleOn = false;
  };
  // Everything off the screen, the count at 0 and no Abuse running.
  const clear = () => {
    clearTitle();
    hideCounter();
    Object.assign(s, {
      endT: -1, leaving: false, leaveT: 0,
      hits: 0, shown: 0, from: 0, to: 0, tallyT: TALLY_S,
    });
    num.textContent = '0';
  };
  const syncMash = (a) => {
    const want = mashOpen(a);
    if (want !== s.mashOn) { s.mashOn = want; mash.classList.toggle('bk-on', want); }
  };
  const syncTier = (hits) => {
    const tier = overkillTier(hits);
    const scale = overkillScale(hits);
    if (tier !== s.tier) {
      if (s.tier >= 0) counter.classList.remove(`bk-ok-t${s.tier}`);
      s.tier = tier;
      counter.classList.add(`bk-ok-t${tier}`);
    }
    if (scale !== s.scale) { s.scale = scale; num.style.scale = String(scale); }
  };

  return {
    // Events from this frame, in order. `world` is read only for the abuse's name and hit count.
    handle(events, world) {
      const a = world && world.player && world.player.abuse;
      for (const e of events || []) {
        if (e.type === 'abuseStart') {
          clear();
          s.name = String(e.name || (a && a.name) || '');
        } else if (e.type === 'abuseHit') {
          if (e.overkill === undefined) continue;   // Fury Fugue's ending, which counts nothing
          if (a && a.hitCount != null) s.hits = a.hitCount; else s.hits += 1;
          setTo(e.overkill);
          showCounter();
          punch(HIT_PUNCH);
          if (e.last) showTitle(s.name || (a && a.name) || '');
        } else if (e.type === 'abuseMash') {
          setTo(e.overkill);
          punch(MASH_PUNCH);
          punch(MASH_TEXT_PUNCH, mashText);
        } else if (e.type === 'abuseEnd') {
          s.endT = 0;
        }
      }
      syncMash(a);
    },

    // Once per frame. Touches the DOM only when a value has changed.
    update(dt, world) {
      const a = world && world.player && world.player.abuse;
      if (a && a.hitCount != null) s.hits = a.hitCount;
      if (s.tallyT < TALLY_S) {
        s.tallyT += dt;
        setShown(tallyValue(s.from, s.to, s.tallyT));
      }
      syncTier(s.hits);
      syncMash(a);
      if (s.endT >= 0) {
        s.endT += dt;
        if (!s.leaving && s.endT >= END_HOLD_S) {
          s.leaving = true;
          s.leaveT = 0;
          if (s.counterOn) counter.classList.add('bk-leave');
          if (s.titleOn) title.classList.add('bk-leave');
        }
      }
      if (s.leaving) {
        s.leaveT += dt;
        if (s.leaveT >= LEAVE_S) {
          hideCounter();
          clearTitle();
          s.leaving = false;
          s.endT = -1;
        }
      }
    },

    reset() {
      clear();
      syncMash(null);
    }
  };
}
