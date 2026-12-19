// shared.js: the engine behind the strife option animations (battle/strifeAnims/). Every option plays a short sequence drawn the
// Homestuck strife flash's way: 25 fps (40 ms) frames, every pose a jump (no easing), flat colours and hard pixel shapes.
//
// A sequence is an object { duration, hitAt?, still?, run(s) } (see index.js). `run` builds DOM pieces on an overlay stage and
// schedules stepped frames with `s.at` / `s.steps` / `s.pose`. The stage is a div in #battleFxLayer laid over the battle box at
// the box's own (unscaled) size and scaled like it, so every position is in the battle box's 700x500 pixels. Sprites are read
// through the 1 vs 1 selectors (.player-sprite = the actor, .enemy-sprite = the target); on the squad stage the acting pair
// carries them, so the same code plays from the actor's real place to the target's.
//
// Rules: visual only (never touches combat data); no Math.random (a seeded rng, so seeded battles stay reproducible); no style
// attributes in markup (CSSOM only, the CSP); `done` runs exactly once: at the end, when replaced by another sequence, or when the
// battle hides (stopStrifeFx, called from fxClear). prefers-reduced-motion: one static frame (the events up to `still`, no sprite
// movement, no flash or shake) for REDUCED_MS.

export const FRAME = 40;
export const REDUCED_MS = 350;

export const reducedMotion = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Small seeded random, so the frames are repeatable and Math.random (seeded by the debug tools) is never drawn from.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (id) => [...String(id)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

const r1 = (v) => Math.round(v * 10) / 10;

// ---- Frames ----
// A frame is { x, y, r, s | sx, sy, o, filter, vis, art, text, cls, style, remove }. x / y / r / s are a stepped transform
// (stage pixels, degrees, scale) on top of the element's base (el._base, set by s.bar for its angle); o is opacity.
function applyFrame(el, fr, f = 1) {
  if (!el || !fr) return;
  if (fr.remove) { el.remove(); return; }
  const base = el._base || {};
  if (['x', 'y', 'r', 's', 'sx', 'sy'].some((k) => k in fr) || el._base) {
    const x = (fr.x ?? 0) / f, y = (fr.y ?? 0) / f;
    const r = (base.r || 0) + (fr.r ?? 0);
    const sx = fr.sx ?? fr.s ?? 1, sy = fr.sy ?? fr.s ?? 1;
    el.style.transform = `translate(${r1(x)}px, ${r1(y)}px) rotate(${r1(r)}deg) scale(${sx}, ${sy})`;
  }
  if ('o' in fr) el.style.opacity = String(fr.o);
  if ('filter' in fr) el.style.filter = fr.filter;
  if ('vis' in fr) el.style.visibility = fr.vis ? 'visible' : 'hidden';
  if (fr.art) el.style.backgroundImage = fr.art.url;
  if ('text' in fr) el.textContent = fr.text;
  if (fr.cls) el.classList.add(...String(fr.cls).split(' '));
  if (fr.uncls) el.classList.remove(...String(fr.uncls).split(' '));
  if (fr.style) Object.assign(el.style, fr.style);
}

// A pixel outline (four hard drop-shadows) in `c`, `w` px wide, for the sprite filters.
export const rim = (c, w = 2) => `drop-shadow(${w}px 0 0 ${c}) drop-shadow(-${w}px 0 0 ${c}) drop-shadow(0 ${w}px 0 ${c}) drop-shadow(0 -${w}px 0 ${c})`;

// ---- Geometry ----
function boxOf(el, rect, k) {
  const img = el.querySelector?.('img') || el;
  const r = img.getBoundingClientRect();
  const x = (r.left - rect.left) / k, y = (r.top - rect.top) / k, w = r.width / k, h = r.height / k;
  return { x: x + w / 2, y: y + h / 2, w, h, top: y, feet: y + h, left: x, right: x + w, src: img.currentSrc || img.src || '' };
}

// ---- Running ----
// The run in progress is ui._strifeRun ({ id, finish }).
export function stopStrifeFx(ui) {
  if (ui && ui._strifeRun) ui._strifeRun.finish(true);
  document.querySelectorAll('#battleFxLayer .sfx-stage').forEach((el) => el.remove());
}

// Plays `anim` for the option `id` with `info` (what happened: didHit, hits, heavy, ...). `done({ cancelled })` runs once.
export function runStrifeAnim(ui, id, anim, info = {}, done = null) {
  stopStrifeFx(ui);
  let finished = false;
  const once = (cancelled) => { if (done) { const d = done; done = null; d({ cancelled }); } };

  const c = ui && ui.container;
  const attacker = c && c.querySelector('.player-sprite');
  const rect = c && c.getBoundingClientRect();
  if (!anim || !c || !attacker || !rect || !rect.width || !c.offsetWidth || ui.isVisible === false) { once(false); return null; }
  const target = c.querySelector('.enemy-sprite');
  const k = rect.width / c.offsetWidth;

  const stage = document.createElement('div');
  stage.className = `sfx-stage sfx-${id}`;
  stage.dataset.anim = id;
  stage.style.left = `${rect.left}px`;
  stage.style.top = `${rect.top}px`;
  stage.style.width = `${c.offsetWidth}px`;
  stage.style.height = `${c.offsetHeight}px`;
  stage.style.transform = `scale(${k})`;
  ui.fxLayer().appendChild(stage);

  const reduced = reducedMotion();
  // info.seekMs (contact sheets and tests): every event up to that time runs at once and the frame holds until stopStrifeFx.
  const seek = Number.isFinite(info.seekMs) ? info.seekMs : null;
  const timers = new Set();
  const t0 = performance.now();
  const saved = new Map();        // sprite element -> its inline styles before the first pose
  const classed = [];             // [element, class] added outside the stage
  const queue = [];               // reduced motion: the events up to `still`, run at once

  const A = boxOf(attacker, rect, k);
  const T = target ? boxOf(target, rect, k) : { x: A.x + 300, y: A.y, w: A.w, h: A.h, top: A.top, feet: A.feet, left: A.x + 300 - A.w / 2, right: A.x + 300 + A.w / 2, src: '' };
  const dir = Math.sign(T.x - A.x) || 1;
  // Sprite-local pixels per stage pixel (1 unless a slot is itself scaled).
  const fOf = (el) => { const r = (el.querySelector('img') || el).getBoundingClientRect(); const ow = (el.querySelector('img') || el).offsetWidth; return ow ? (r.width / ow) / k : 1; };
  const fA = fOf(attacker), fT = target ? fOf(target) : 1;
  const sc = Math.max(0.4, A.w / 128);   // 1 on the 1 vs 1 stage, 0.56 on the squad stage

  // The attacker's lunge onto the target, as squadLungeVector: centre to centre, stopping where the sprites just overlap.
  const dx = T.x - A.x, dy = T.y - A.y, dist = Math.hypot(dx, dy) || 1;
  const keep = Math.min(dist, (A.w + T.w) / 2 * 0.55);
  const lungeV = { x: dx * (dist - keep) / dist, y: dy * (dist - keep) / dist };

  const durationOf = typeof anim.duration === 'function' ? anim.duration : () => anim.duration;
  const s = {
    id, ui, info, stage, reduced, A, T, dir, sc, u: 4 * sc, W: c.offsetWidth, H: c.offsetHeight,
    attacker, target, lungeV, ux: dx / dist, uy: dy / dist, rand: rng(seedOf(id) + (info.hits || 0) * 7 + (info.heavy ? 13 : 0)),

    // Runs fn at `ms` after the start (absolute, also when called from inside another event).
    at(ms, fn) {
      if (reduced || seek !== null) { if (ms <= (seek !== null ? seek : still)) queue.push([ms, fn]); return; }
      const t = setTimeout(() => {
        timers.delete(t);
        if (finished) return;
        try { fn(); } catch (e) { console.warn(`[strife fx] ${id}:`, e); }
      }, Math.max(0, ms - (performance.now() - t0)));
      timers.add(t);
    },

    // A piece on the stage. at: 'c' centred on (x, y), 'bc' bottom-centre, 'lc' left-centre, 'tl' top-left.
    el(cls, { x = 0, y = 0, w = 8, h = 8, at = 'c', art = null, text = null, parent = null, origin = null, o = null } = {}) {
      const d = document.createElement('div');
      d.className = `sfx ${cls}`;
      const left = at === 'tl' || at === 'lc' ? x : x - w / 2;
      const top = at === 'tl' ? y : at === 'bc' ? y - h : y - h / 2;
      d.style.left = `${r1(left)}px`;
      d.style.top = `${r1(top)}px`;
      d.style.width = `${r1(w)}px`;
      d.style.height = `${r1(h)}px`;
      if (art) d.style.backgroundImage = art.url;
      if (text !== null) d.textContent = text;
      if (origin) d.style.transformOrigin = origin;
      if (o !== null) d.style.opacity = String(o);
      (parent || stage).appendChild(d);
      return d;
    },

    // A line of pixel text centred on (x, y), `size` px at 1 vs 1 scale.
    text(str, x, y, cls = '', size = 10) {
      const d = s.el(`sfx-text ${cls}`, { x, y, w: 0, h: 0 });
      d.textContent = str;
      d.style.fontSize = `${Math.round(size * 1.4 * Math.max(sc, 0.7))}px`;
      return d;
    },

    // A straight bar from (x1, y1) toward (x2, y2), `th` thick, turning about its start. Frames keep its angle.
    bar(cls, x1, y1, x2, y2, th) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const d = s.el(cls, { x: x1, y: y1, w: len, h: th, at: 'lc', origin: '0 50%' });
      d._base = { r: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI };
      applyFrame(d, {});
      return d;
    },

    // A battler's silhouette in one flat colour (its own image as a mask), on the stage at its box: an afterimage.
    ghost(box, tint = '#ffffff', cls = 'sfx-ghost') {
      const d = s.el(cls, { x: box.x, y: box.y, w: box.w, h: box.h });
      d.style.backgroundColor = tint;
      if (box.src) { d.style.maskImage = `url("${box.src}")`; d.style.webkitMaskImage = `url("${box.src}")`; }
      return d;
    },

    // Stepped frames for a stage piece, `step` ms apart from t0 (null holds the last frame).
    steps(el, t0, frames, step = FRAME) {
      frames.forEach((fr, i) => { if (fr) s.at(t0 + i * step, () => applyFrame(el, fr)); });
    },
    set(el, t, fr) { s.at(t, () => applyFrame(el, fr)); },
    kill(el, t) { s.at(t, () => el.remove()); },

    // Stepped poses for a sprite ('A' the actor, 'T' the target). A frame of {} is the neutral pose; 'rest' gives back its own
    // styles (idle included). No movement with reduced motion.
    pose(who, t0, frames, step = FRAME) {
      const el = who === 'T' ? target : who === 'A' ? attacker : who;
      if (!el || reduced) return;
      const f = el === attacker ? fA : el === target ? fT : 1;
      frames.forEach((fr, i) => {
        if (!fr) return;
        s.at(t0 + i * step, () => {
          if (!saved.has(el)) {
            saved.set(el, { transform: el.style.transform, filter: el.style.filter, animation: el.style.animation, transition: el.style.transition, opacity: el.style.opacity, visibility: el.style.visibility });
            el.style.animation = 'none';
            el.style.transition = 'none';
          }
          if (fr === 'rest') { Object.assign(el.style, saved.get(el)); return; }
          el.style.animation = 'none';
          applyFrame(el, { x: 0, y: 0, filter: '', ...fr }, f);
        });
      });
    },
    // The attacker's pose at fraction `p` of its lunge, plus an offset and extra frame keys.
    lunge(p, extra = {}) { return { ...extra, x: lungeV.x * p + (extra.x || 0), y: lungeV.y * p + (extra.y || 0) }; },

    // A class on an element outside the stage (taken off at the end).
    classOn(el, cls, t = 0) {
      if (!el) return;
      s.at(t, () => { el.classList.add(cls); classed.push([el, cls]); });
    },

    // The whole frame washes to `color` for a frame, then once more weaker (the strife flash's impact). Not with reduced motion.
    flash(t, color = '#fff', peak = 0.55) {
      if (reduced) return;
      s.at(t, () => {
        const d = s.el('sfx-flash', { x: 0, y: 0, w: s.W, h: s.H, at: 'tl' });
        d.style.background = color;
        s.steps(d, t, [{ o: peak }, { o: 0 }, { o: peak * 0.6 }, { o: 0 }, { remove: true }]);
      });
    },
    // Shakes the battle box (and this stage with it) in stepped frames.
    shake(t, px = 6) {
      if (reduced) return;
      s.at(t, () => ui.fxShake?.(px));
      const q = px * k;
      [[-q, q * 0.4], [q, -q * 0.5], [-q * 0.7, q * 0.3], [q * 0.5, 0], [0, 0]].forEach(([x, y], i) => {
        s.at(t + i * 80, () => { stage.style.translate = x || y ? `${r1(x)}px ${r1(y)}px` : ''; });
      });
    },

    // Living squad allies other than the actor (AMELIORATE's party heal): [{ box, el }]; [] in a 1 vs 1.
    otherAllies() {
      return [...c.querySelectorAll('.sq-slot.sq-ally:not(.sq-down) .sq-sprite')].map((el) => ({ box: boxOf(el, rect, k), el }));
    },
    // The squad slot holding the actor (lifted while it moves, like the melee's sq-acting).
    actorSlot: attacker.closest('.sq-slot')
  };

  const total = Math.max(FRAME, durationOf(s) || 0);
  const still = Math.min(total, anim.still ?? anim.hitAt ?? Math.round(total * 0.5));
  s.duration = total;

  const finish = (cancelled) => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    timers.clear();
    stage.remove();
    saved.forEach((st, el) => Object.assign(el.style, st));
    classed.forEach(([el, cls]) => el.classList.remove(cls));
    if (ui._strifeRun === handle) ui._strifeRun = null;
    once(cancelled);
  };
  const handle = { id, finish, stage, duration: total };
  ui._strifeRun = handle;

  if (s.actorSlot) s.classOn(s.actorSlot, 'sq-acting', 0);
  try {
    anim.run(s);
    // A miss: the target's sidestep and MISS land with the strike (fxMiss waits 250 ms itself).
    if (info.didHit === false && anim.hitAt !== undefined) s.at(Math.max(0, anim.hitAt - 250), () => ui.fxMiss?.(true));
    if (reduced || seek !== null) {
      for (let guard = 0; queue.length && guard < 5000; guard++) {
        queue.sort((a, b) => a[0] - b[0]);
        const [, fn] = queue.shift();
        try { fn(); } catch (e) { console.warn(`[strife fx] ${id}:`, e); }
      }
      if (seek === null) { const t = setTimeout(() => finish(false), REDUCED_MS); timers.add(t); }
    } else {
      const t = setTimeout(() => finish(false), total);
      timers.add(t);
    }
  } catch (e) {
    console.warn(`[strife fx] ${id}:`, e);
    finish(false);
  }
  return handle;
}
