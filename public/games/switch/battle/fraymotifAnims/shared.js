// shared.js: framework for Fraymotif animations: overlay stage, pixel pen, tweens, timeline runner, landing of real results, auras.
// Everything is visual only. It reads the battle result, never changes combat data, and cleans up in stopFraymotifFx().

import { getAspectColor, getCharacterAspect, GAME_CONSTANTS } from '../../constants.js';
import { reducedMotion } from '../reducedMotion.js';

const LOGICAL_W = 320;            // the overlay canvas is 320 px wide; the height follows the battle box
export const NAME_LEAD_MS = 650;         // the name banner gets this long on its own before the animation starts
export const REDUCED_MS = 300;           // prefers-reduced-motion: one static frame for this long

export const PAL = {
  void: '#03040d', deep: '#10174a', blue: '#26308f', haze: '#4a4fb8',
  lav: '#c9c1ff', lavDark: '#8f86d8', white: '#ffffff', gold: GAME_CONSTANTS.COLORS?.GOLD || '#FFD700',
  ember: '#ff9a3c'
};


// ---- Math and easing ----
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, b) => clamp((t - a) / (b - a));          // 0..1 progress of t inside [a, b]
export const ease = {
  out: k => 1 - (1 - k) * (1 - k),
  in: k => k * k,
  inOut: k => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)),
  back: k => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
};
export function rng(seed) {                                          // small seeded random, so frames are repeatable
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Pixel pen: every call lands on whole pixels ----
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const patterns = new Map();
function ditherPattern(ctx, color, level) {
  const key = `${color}|${level}`;
  if (!patterns.has(key)) {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 4;
    const p = c.getContext('2d');
    p.fillStyle = color;
    BAYER.forEach((v, i) => { if (v < level) p.fillRect(i % 4, Math.floor(i / 4), 1, 1); });
    patterns.set(key, ctx.createPattern(c, 'repeat'));
  }
  return patterns.get(key);
}

export class Pen {
  constructor(ctx, w, h) { this.ctx = ctx; this.w = w; this.h = h; ctx.imageSmoothingEnabled = false; }
  clear() { this.ctx.clearRect(0, 0, this.w, this.h); }
  _a(a) { this.ctx.globalAlpha = clamp(a); }
  rect(x, y, w, h, color, a = 1) {
    this._a(a); this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  px(x, y, color, a = 1, size = 1) { this.rect(x, y, size, size, color, a); }
  // Ordered-dither fill: level 0..16 is how much of the area is covered (gives a pixel-art gradient, no soft alpha).
  dither(x, y, w, h, color, level, a = 1) {
    const lv = Math.round(clamp(level, 0, 1) * 16);
    if (lv <= 0) return;
    this._a(a); this.ctx.fillStyle = lv >= 16 ? color : ditherPattern(this.ctx, color, lv);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  fill(color, a = 1) { this.rect(0, 0, this.w, this.h, color, a); }
  line(x0, y0, x1, y1, color, a = 1, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, guard = 0;
    this._a(a); this.ctx.fillStyle = color;
    for (;;) {
      this.ctx.fillRect(x0, y0, th, th);
      if ((x0 === x1 && y0 === y1) || ++guard > 2000) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // Part of a line, from fraction k0 to k1 (used to grow a line from one end).
  lineGrow(x0, y0, x1, y1, k, color, a = 1, th = 1) {
    if (k <= 0) return;
    this.line(x0, y0, lerp(x0, x1, clamp(k)), lerp(y0, y1, clamp(k)), color, a, th);
  }
  disc(cx, cy, r, color, a = 1, ry = r) {
    this._a(a); this.ctx.fillStyle = color;
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r); ry = Math.round(ry);
    for (let y = -ry; y <= ry; y++) {
      const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
      this.ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
    }
  }
  ring(cx, cy, r, color, a = 1, ry = r, th = 1) {
    this._a(a); this.ctx.fillStyle = color;
    const steps = Math.max(12, Math.round((r + ry) * 3.2));
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      this.ctx.fillRect(Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * ry), th, th);
    }
  }
  // Sparkle: size 0 one pixel, 1 a plus, 2 a longer plus with a bright core, 3 adds diagonals.
  star(x, y, size, color, a = 1) {
    x = Math.round(x); y = Math.round(y);
    this._a(a); this.ctx.fillStyle = color;
    if (size <= 0) { this.ctx.fillRect(x, y, 1, 1); return; }
    const arm = size === 1 ? 1 : size === 2 ? 3 : 5;
    this.ctx.fillRect(x - arm, y, arm * 2 + 1, 1);
    this.ctx.fillRect(x, y - arm, 1, arm * 2 + 1);
    if (size >= 3) {
      for (let i = 1; i <= 2; i++) {
        this.ctx.fillRect(x - i, y - i, 1, 1); this.ctx.fillRect(x + i, y - i, 1, 1);
        this.ctx.fillRect(x - i, y + i, 1, 1); this.ctx.fillRect(x + i, y + i, 1, 1);
      }
    }
    if (size >= 2) { this.ctx.fillStyle = PAL.white; this.ctx.globalAlpha = clamp(a); this.ctx.fillRect(x, y, 1, 1); }
  }
  polyFill(points, color, a = 1) {
    this._a(a); this.ctx.fillStyle = color;
    this.ctx.beginPath();
    points.forEach(([x, y], i) => (i ? this.ctx.lineTo(Math.round(x) + 0.5, Math.round(y) + 0.5) : this.ctx.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5)));
    this.ctx.closePath(); this.ctx.fill();
  }
  // Draws an offscreen sprite (from silhouette()) at whole-pixel coordinates.
  blit(img, x, y, a = 1) { this._a(a); this.ctx.drawImage(img, Math.round(x), Math.round(y)); }
  done() { this.ctx.globalAlpha = 1; }
}

// Flat-colour copy of a battle sprite at overlay resolution (ghosts, silhouettes). Returns null if the image is not ready.
// `wash` (0..1) keeps the sprite's own detail under a colour wash instead of a flat fill.
export function silhouette(img, w, h, color, outline = null, wash = 0) {
  if (!img || !img.naturalWidth) return null;
  const pad = outline ? 1 : 0;
  const c = document.createElement('canvas');
  c.width = w + pad * 2; c.height = h + pad * 2;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const tint = (col, dx, dy, k = 0) => {
    const t = document.createElement('canvas');
    t.width = w; t.height = h;
    const tx = t.getContext('2d');
    tx.imageSmoothingEnabled = false;
    tx.drawImage(img, 0, 0, w, h);
    tx.globalCompositeOperation = k ? 'source-atop' : 'source-in';
    tx.globalAlpha = k || 1;
    tx.fillStyle = col; tx.fillRect(0, 0, w, h);
    x.drawImage(t, pad + dx, pad + dy);
  };
  if (outline) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => tint(outline, dx, dy));
  tint(color, 0, 0, wash);
  return c;
}

// ---- Stars ----
export function makeStars(n, seed, w, h) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({
    x: Math.floor(r() * w), y: Math.floor(r() * h), p: r() * 6.28, sp: 0.004 + r() * 0.006,
    sz: r() < 0.12 ? 1 : 0, c: r() < 0.7 ? PAL.white : PAL.lav
  }));
}
export function drawStars(g, stars, t, a = 1, dx = 0) {
  stars.forEach((s) => {
    const tw = 0.55 + 0.45 * Math.sin(s.p + t * s.sp);
    g.star(((s.x + dx) % g.w + g.w) % g.w, s.y, s.sz, s.c, a * tw);
  });
}

// ---- Stage: overlay canvas aligned with the (scaled) battle box ----
function boxRect(ui) { return ui.container?.getBoundingClientRect(); }

function placeCanvas(canvas, rect) {
  const key = `${Math.round(rect.left)}|${Math.round(rect.top)}|${Math.round(rect.width)}|${Math.round(rect.height)}`;
  if (canvas._key === key) return;
  canvas._key = key;
  canvas.style.left = `${rect.left}px`; canvas.style.top = `${rect.top}px`;
  canvas.style.width = `${rect.width}px`; canvas.style.height = `${rect.height}px`;
}

// Battler anchor in overlay pixels: centre, size, feet. The battle box is scaled by stageFit, so everything goes
// through getBoundingClientRect (already scaled) and is divided by the box's own scale.
function anchorOf(ui, side, rect = boxRect(ui)) {
  const el = ui.container?.querySelector(`.${side}-sprite-container`);
  const r = el?.getBoundingClientRect();
  const k = rect.width / LOGICAL_W;
  if (!r || !r.width) return { x: LOGICAL_W * (side === 'enemy' ? 0.82 : 0.2), y: 150, w: 50, h: 60, top: 120, feet: 180 };
  return {
    x: Math.round((r.left + r.width / 2 - rect.left) / k), y: Math.round((r.top + r.height / 2 - rect.top) / k),
    w: Math.round(r.width / k), h: Math.round(r.height / k),
    top: Math.round((r.top - rect.top) / k), feet: Math.round((r.bottom - rect.top) / k)
  };
}

function makeCanvas(ui, cls) {
  const rect = boxRect(ui);
  if (!rect || !rect.width) return null;
  const canvas = document.createElement('canvas');
  const h = Math.round(LOGICAL_W * rect.height / rect.width);
  canvas.width = LOGICAL_W; canvas.height = h;
  canvas.className = `fray-canvas ${cls}`;
  placeCanvas(canvas, rect);
  ui.fxLayer().appendChild(canvas);
  return { canvas, g: new Pen(canvas.getContext('2d'), LOGICAL_W, h), rect, w: LOGICAL_W, h };
}

// Per-UI bookkeeping lives on ui._fray: { run, aura, busy }.
const state = (ui) => (ui._fray = ui._fray || { run: null, aura: null, busy: false, hidden: new Set(), nudged: new Set() });

function restoreSprites(ui) {
  const st = state(ui);
  ui.container?.classList.remove('fray-hide-player', 'fray-hide-enemy');
  st.nudged.forEach((el) => { el.style.removeProperty('transform'); });
  st.nudged.clear();
}

// Stops any running animation and aura and removes their DOM. Safe to call at any time (fxClear calls it).
export function stopFraymotifFx(ui) {
  const st = state(ui);
  if (st.run) { const run = st.run; st.run = null; run.cancel(); }
  stopAuras(ui);
  restoreSprites(ui);
  st.busy = false;
  document.querySelectorAll('#battleFxLayer .fray-canvas').forEach(el => el.remove());
}

// ---- Landing the real result ----
// Animations call s.land(...) at their impact moments. The numbers, HP bars, MISS and stat arrows all come from the
// normal battle UI (updateCombatData), fed a snapshot that shows only the parts that have landed so far.
function makeLander(ui, info) {
  const { player, enemy, before } = info;
  const hits = info.hits;
  const landed = { hits: 0, stats: false, self: false, any: false };
  const snapshot = () => {
    const cum = hits.slice(0, landed.hits).reduce((n, h) => n + (h.damage || 0), 0);
    const allHits = hits.length > 0 && landed.hits >= hits.length;
    const enemyHp = hits.length
      ? (allHits ? enemy.hp : Math.max(0, before.enemyHp - cum))
      : (landed.any ? enemy.hp : before.enemyHp);
    return {
      player: Object.assign(Object.create(Object.getPrototypeOf(player)), player,
        { hp: landed.self ? player.hp : before.playerHp, stages: landed.stats ? { ...player.stages } : { ...before.playerStages } }),
      enemy: Object.assign(Object.create(Object.getPrototypeOf(enemy)), enemy,
        { hp: enemyHp, stages: landed.stats ? { ...enemy.stages } : { ...before.enemyStages } })
    };
  };
  const whiff = () => {
    const sprite = ui.container?.querySelector('.enemy-sprite-container');
    ui.fxFloat('enemy', 'MISS', 'fx-miss');
    if (sprite && !reducedMotion()) {
      sprite.classList.remove('fx-dodge-right'); void sprite.offsetWidth; sprite.classList.add('fx-dodge-right');
      setTimeout(() => sprite.classList.remove('fx-dodge-right'), 380);
    }
  };
  // opts: { hit: i } strike number i (0-based) | { stats: true } | { self: true } | { all: true }
  return (opts = {}) => {
    if (!ui.isVisible) return;
    landed.any = true;
    if (opts.all) { landed.hits = hits.length; landed.stats = true; landed.self = true; }
    if (opts.stats) landed.stats = true;
    if (opts.self) landed.self = true;
    let miss = false;
    if (opts.hit !== undefined) {
      const h = hits[opts.hit];
      landed.hits = Math.max(landed.hits, opts.hit + 1);
      if (h && !h.hit) miss = true;
      ui.noteAttackResult({ critical: !!(h && h.crit) });
    }
    ui.updateCombatData(snapshot());
    if (miss) whiff();
  };
}

// ---- Running an animation ----
// anim: { duration, still, setup?(s), draw(g, t, s) }. `lead` ms pass first so the name banner can read on its own.
function runAnimation(ui, info, anim, lead = 0) {
  const st = state(ui);
  return new Promise((resolve) => {
    const reduced = reducedMotion();
    let cv = null, timer = 0, raf = 0, done = false;
    const finish = (cancelled) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      cv?.canvas.remove();
      restoreSprites(ui);
      if (st.run === handle) st.run = null;
      st.busy = false;
      resolve({ cancelled });
    };
    const handle = { cancel: () => finish(true) };
    st.run = handle;
    st.busy = true;                       // auras wait until the animation has landed its results

    const begin = () => {
      cv = makeCanvas(ui, 'fray-stage');
      if (!cv) { finish(false); return; }
      const events = [];
      let flashUntil = 0, flashLen = 1, flashColor = PAL.white, flashPeak = 0.9, t = 0;
      const s = {
        ui, g: cv.g, W: cv.w, H: cv.h, info, hits: info.hits, color: info.color, reduced, scratch: {},
        player: anchorOf(ui, 'player', cv.rect), enemy: anchorOf(ui, 'enemy', cv.rect),
        get t() { return t; },
        // Run fn once when the timeline passes `ms`. In reduced motion every event fires together near the start.
        at(ms, fn) { events.push({ ms, fn, fired: false }); events.sort((a, b) => a.ms - b.ms); },
        land: makeLander(ui, info),
        hit(i = 0) { return this.hits[i] || { hit: this.info.hasDamage, damage: 0, crit: false }; },
        shake(px) { if (!reduced) ui.fxShake(px); },
        flash(ms = 260, color = PAL.white, peak = 0.9) { if (!reduced) { flashUntil = t + ms; flashLen = ms; flashColor = color; flashPeak = peak; } },
        hideSprite(side, hide = true) { if (!reduced) ui.container?.classList.toggle(`fray-hide-${side}`, hide); },
        // Offsets a battler's sprite by whole screen pixels (cleaned up when the animation ends).
        nudge(side, dx, dy) {
          const el = ui.container?.querySelector(`.${side}-sprite`);
          if (!el || reduced) return;
          el.style.transform = dx || dy ? `translate(${Math.round(dx)}px, ${Math.round(dy)}px)` : '';
          st.nudged.add(el);
        },
        sprite(side) { return ui.container?.querySelector(`.${side}-sprite img`); }
      };
      if (anim.setup) anim.setup(s);
      const fire = (limit) => events.forEach((e) => { if (!e.fired && e.ms <= limit) { e.fired = true; e.fn(s); } });

      if (reduced) {
        // Static version: one still frame, results landed together, gone after REDUCED_MS.
        t = anim.still ?? anim.duration * 0.6;
        cv.g.clear(); anim.draw(cv.g, t, s); cv.g.done();
        timer = setTimeout(() => {
          fire(Infinity);
          timer = setTimeout(() => finish(false), REDUCED_MS - 120);
        }, 120);
        return;
      }
      const t0 = performance.now();
      const frame = (now) => {
        if (done) return;
        t = now - t0;
        const rect = boxRect(ui);
        if (rect && rect.width) placeCanvas(cv.canvas, rect);
        fire(t);
        cv.g.clear();
        anim.draw(cv.g, t, s);
        if (t < flashUntil) cv.g.fill(flashColor, flashPeak * (1 - (flashLen - (flashUntil - t)) / flashLen));
        cv.g.done();
        if (t >= anim.duration) { fire(Infinity); finish(false); return; }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    if (lead > 0 && !reduced) timer = setTimeout(begin, lead);
    else begin();
  });
}

// ---- Auras: small persistent effects while a multi-turn effect is active ----
// spec: { id, side: 'player'|'enemy', active(battler) -> bool, draw(g, t, box, s) }. Re-evaluated on every render.
function stopAuras(ui) {
  const a = state(ui).aura;
  if (!a) return;
  cancelAnimationFrame(a.raf);
  a.cv.canvas.remove();
  state(ui).aura = null;
}

// The fraymotif menu covers the battlefield, so no aura shows while it is open; the next render after it closes
// (battleUI.render -> fxAfterRender) brings them back.
export function syncAuras(ui, specs) {
  const st = state(ui);
  const cd = ui.combatData;
  if (ui.currentPhase === 'fraymotif') { stopAuras(ui); return; }
  if (!ui.isVisible || !cd || st.busy) return;
  const active = specs.filter((sp) => {
    const b = cd[sp.side];
    return b && b.hp > 0 && sp.active(b);
  });
  if (!active.length) { stopAuras(ui); return; }
  if (!st.aura) {
    const cv = makeCanvas(ui, 'fray-aura');
    if (!cv) return;
    st.aura = { cv, raf: 0, active, t0: performance.now() };
    const loop = (now) => {
      const a = st.aura;
      if (!a) return;
      const rect = boxRect(ui);
      if (rect && rect.width) placeCanvas(a.cv.canvas, rect);
      a.cv.g.clear();
      const t = now - a.t0;
      a.active.forEach(sp => sp.draw(a.cv.g, t, anchorOf(ui, sp.side, rect), { W: a.cv.w, H: a.cv.h }));
      a.cv.g.done();
      if (!reducedMotion()) a.raf = requestAnimationFrame(loop);
    };
    st.aura.loop = loop;
  }
  st.aura.active = active;
  cancelAnimationFrame(st.aura.raf);
  st.aura.raf = requestAnimationFrame(st.aura.loop);
}

// Everything a character module needs to build info for the runner.
export function buildInfo(args) {
  const { characterId, result = {}, player, enemy, before } = args;
  let hits = Array.isArray(result.hitResults) ? result.hitResults : null;
  const hasDamage = !!(hits ? hits.length : result.damage > 0);
  if (!hits) hits = result.damage > 0 ? [{ hit: true, damage: result.damage, crit: !!result.critical }] : [];
  return {
    ...args, result, hits, hasDamage,
    color: getAspectColor(getCharacterAspect(characterId)),
    before: before || { playerHp: player.hp, enemyHp: enemy.hp, playerStages: { ...player.stages }, enemyStages: { ...enemy.stages } }
  };
}

export { runAnimation };

// True when the battler has a stage modifier on `stat` with turns left, raised (sign 1) or lowered (sign -1).
export function hasMod(b, stat, sign) {
  return (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);
}

// Moves a battler's sprite container by overlay pixels (restored by the framework's sprite cleanup).
export function shove(s, side, dx, dy) {
  const el = s.ui.container?.querySelector(`.${side}-sprite-container`);
  if (!el || s.reduced) return;
  const u = (s.ui.container.offsetWidth || 640) / s.W;
  el.style.transform = dx || dy ? `translate(${Math.round(dx * u)}px, ${Math.round(dy * u)}px)` : '';
  s.ui._fray.nudged.add(el);
}
