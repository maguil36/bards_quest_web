// overkill.js: the OVERKILL counter and the title card for an Abuse finisher. Reads the events and the world, never changes them.
// The counter sits on the right, 38% down, and grows and changes colour with each hit. The title card slams in at the final
// hit. Pure helpers at the top are tested in Node (tests/overkill.test.mjs). Animates with transform and opacity only.

export const TALLY_S = 0.15;       // the shown number runs up to the real one in this time
export const PUNCH_S = 0.18;       // a hit punches the counter from HIT_PUNCH back to 1
export const HIT_PUNCH = 1.25;
export const MASH_PUNCH = 1.08;
export const GROW_PER_HIT = 0.05;  // the counter gets a little bigger with each hit...
export const GROW_MAX = 1.5;       // ...up to this
export const TITLE_IN_S = 0.14;    // the title slams from 1.8 to 1
export const END_HOLD_S = 0.5;     // the counter and title start to leave this long after abuseEnd
export const LEAVE_S = 0.25;       // fade and slide out
export const MASH_HINT_LIMIT = 3;  // the MASH hint goes after this many abuseMash events, ever (no storage)
export const TIER_NAMES = ['white', 'yellow', 'orange', 'purple'];

let mashCount = 0;                 // module-level: the player's abuseMash events so far in this page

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

// The MASH hint shows until the final hit has landed and the player has mashed MASH_HINT_LIMIT times.
export function mashHintOn(count, landed) {
  return !landed && count < MASH_HINT_LIMIT;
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
  const hint = mk(doc, 'div', 'bk-ok-mash', 'MASH!');
  stack.append(counter, hint);
  const title = mk(doc, 'div', 'bk-ok-title');
  const titleText = mk(doc, 'div', 'bk-ok-title-text');
  title.append(mk(doc, 'div', 'bk-ok-title-bar'), titleText);
  parent.append(stack, title);

  const s = {
    shown: 0, from: 0, to: 0, tallyT: TALLY_S,   // the tally runs for tallyT seconds, done at TALLY_S
    hits: 0, tier: -1, scale: -1,
    active: false, landed: false, hintOn: false,
    counterOn: false, titleOn: false,
    endT: -1, leaving: false, leaveT: 0           // endT counts from abuseEnd; leaving once END_HOLD_S has passed
  };

  const setShown = (v) => { if (v !== s.shown) { s.shown = v; num.textContent = formatThousands(v); } };
  const setTo = (v) => { s.from = s.shown; s.to = Number(v) || 0; s.tallyT = 0; };
  const punch = (peak) => {
    if (reducedMotion() || typeof num.animate !== 'function') return;
    num.animate([{ transform: `scale(${peak})` }, { transform: 'scale(1)' }], { duration: PUNCH_S * 1000, easing: 'ease-out' });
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
  // Writes the MASH hint only when it changes.
  const syncHint = () => {
    const want = s.active && mashHintOn(mashCount, s.landed);
    if (want !== s.hintOn) { s.hintOn = want; hint.classList.toggle('bk-on', want); }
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
          clearTitle();
          hideCounter();
          s.active = true; s.landed = false; s.endT = -1; s.leaving = false; s.leaveT = 0;
          s.hits = 0; s.shown = 0; s.from = 0; s.to = 0; s.tallyT = TALLY_S;
          num.textContent = '0';
          s.name = String(e.name || (a && a.name) || '');
        } else if (e.type === 'abuseHit') {
          if (a && a.hitCount != null) s.hits = a.hitCount; else s.hits += 1;
          setTo(e.overkill);
          showCounter();
          punch(HIT_PUNCH);
          if (e.last) { s.landed = true; showTitle(s.name || (a && a.name) || ''); }
        } else if (e.type === 'abuseMash') {
          mashCount += 1;
          setTo(e.overkill);
          punch(MASH_PUNCH);
        } else if (e.type === 'abuseEnd') {
          s.active = false;
          s.endT = 0;
        }
      }
      syncHint();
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
      syncHint();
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
      mashCount = 0;
      clearTitle();
      hideCounter();
      s.active = false; s.landed = false; s.endT = -1; s.leaving = false; s.leaveT = 0;
      s.hits = 0; s.shown = 0; s.from = 0; s.to = 0; s.tallyT = TALLY_S;
      num.textContent = '0';
      syncHint();
    }
  };
}
