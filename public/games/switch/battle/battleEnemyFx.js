// battleEnemyFx.js: the visual effects of enemy and boss items (docs/game-switch-battle-animations.md, "Enemy item effects"), plus the
// boss specials (detonation, auras, strike count, execution, tripod, arrivals, the mark, flinch). Every effect is a flat MS Paint
// style overlay in #efxLayer (css/switch-battle-enemyfx.css): white flashes, black outlines, speed lines, a screen shake on heavy hits.
// Each returns a Promise that resolves when the effect is over (about 300 to 700 ms). None of them throw or reject: a failure only
// skips the picture. Nothing here changes combat data.
//
// playItemFx({ itemId, enemyId, userEl, targetEls, crit, hits, phase, speed }) is the entry point for an item's strike. `phase`
// 'charge' (or 'windup') marks a sniper's charge turn (the aim laser); anything else is the strike (the thick tracer).
// `speed` (optional, default 1) shortens the effect: 2 is twice as fast. setEnemyFxSpeed sets the default for every call.

const NS = 'http://www.w3.org/2000/svg';
const LAYER_ID = 'efxLayer';

let fxSpeed = 1;
export function setEnemyFxSpeed(n) { fxSpeed = Number(n) > 0 ? Number(n) : 1; }

const spOf = (arg) => (Number(arg?.speed) > 0 ? Number(arg.speed) : fxSpeed);
const tm = (ms, sp) => Math.max(40, Math.round(ms / sp));
const rnd = (a, b) => a + Math.random() * (b - a);
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const listOf = (v) => (Array.isArray(v) ? v : (v ? [v] : []));

// ---- The item table: every enemy item (battleEnemyItems.js) and boss item (battleBossData.js) -> the effect kind. ----
export const ENEMY_ITEM_FX = {
  // melee: impact star, slash arc, hit flash; heavy ones shake
  beatStick: 'melee', letterOfTheLaw: 'melee', swordOfDamocles: 'melee', caseClosed: 'melee',
  billyClub: 'melee', bat: 'melee', spikedClub: 'melee',
  battleAxe: 'melee', doubleAxe: 'melee', executionersAxe: 'melee',
  mace: 'melee', morningStar: 'melee', warHammer: 'melee', crook: 'melee', golf: 'melee',
  cuestick: 'melee', antenna: 'melee', sword: 'melee', switchblade: 'melee', wit: 'melee', hitcher: 'melee',
  // shot: tracer and spark
  pistol: 'shot', pieceOfMind: 'shot',
  // sniper: aim laser on the charge turn, thick tracer on the strike
  sniper: 'sniper',
  // burst: rapid tracers, one per hit
  chicagoTypewriter: 'burst', assault: 'burst', dualWield: 'burst', machineGun: 'burst',
  // throw: arc to the target; C4 and time bomb stick with a light; TNT blasts everyone; smoke and gas clouds
  c4: 'throw', timeBomb: 'throw', tnt: 'throw', smokeAndMirrors: 'throw', gaslighter: 'throw',
  // buff: aura and up arrows on the user
  riotAct: 'buff', scopeCreep: 'buff', razor: 'buff', hat: 'buff', spareHat: 'buff', spareSuit: 'buff',
  ladies: 'buff', radio: 'buff', redCheeks: 'buff', waxLips: 'buff', gummy: 'buff', fish: 'buff', scotty: 'buff',
  // debuff: beam (or a dance bounce), then down arrows on the target
  lightInterrogation: 'debuff', redTape: 'debuff', umbrella: 'debuff', bpc: 'debuff'
};

// Heavy weapons shake the screen on a hit (a crit shakes harder too).
const HEAVY = new Set(['mace', 'warHammer', 'battleAxe', 'doubleAxe', 'morningStar', 'executionersAxe', 'golf', 'swordOfDamocles',
  'crook', 'hitcher', 'spikedClub', 'cuestick', 'tnt']);

// ---- DOM helpers ----
function layer() {
  let node = document.getElementById(LAYER_ID);
  if (!node) {
    node = document.createElement('div');
    node.id = LAYER_ID;
    document.body.appendChild(node);
  }
  return node;
}

function el(tag, cls, parent) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (parent) parent.appendChild(node);
  return node;
}

function put(node, x, y, w, h) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  if (w != null) node.style.width = `${w}px`;
  if (h != null) node.style.height = `${h}px`;
  return node;
}

// Turns a node about an origin ('0 50%' for a bar that grows from its left end, '50% 50%' for the middle).
function turn(node, deg, origin = '50% 50%') {
  node.style.transform = `rotate(${deg}deg)`;
  node.style.transformOrigin = origin;
  return node;
}

function boxOf(node) {
  if (!node || !node.isConnected || !node.getBoundingClientRect) return null;
  const r = node.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { l: r.left, t: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
}

// Target boxes, each with its element (el) for the sprite flash.
const boxes = (nodes) => listOf(nodes).map((n) => { const b = boxOf(n); return b ? { ...b, el: n } : null; }).filter(Boolean);

// Runs build({ g, sp, at, arg }) inside a fresh group on the layer and removes the group when the effect is over. build may return
// the effect's length in ms (0 to skip it); otherwise `ms` is used. `at(t, fn)` runs fn at t ms (scaled by speed) while the group lives.
function scene(ms, arg, build) {
  return new Promise((resolve) => {
    let g = null;
    const timers = [];
    try {
      const sp = spOf(arg);
      g = el('div', 'efx-group', layer());
      const at = (t, fn) => { timers.push(setTimeout(() => { if (g.isConnected) fn(); }, tm(t, sp))); };
      const r = build({ g, sp, at, arg });
      const total = typeof r === 'number' ? r : ms;
      timers.push(setTimeout(() => { timers.forEach(clearTimeout); g.remove(); resolve(); }, tm(total, sp)));
    } catch (err) {
      timers.forEach(clearTimeout);
      if (g) g.remove();
      resolve();
    }
  });
}

// The whole battle screen shakes (the screen's own class; a squad battle shakes the same root).
function shake(c, hard = false) {
  if (reduced()) return;
  const root = document.querySelector('.battle-screen') || document.body;
  const cls = hard ? 'efx-shake-hard' : 'efx-shake';
  root.classList.remove('efx-shake', 'efx-shake-hard');
  void root.offsetWidth;
  root.classList.add(cls);
  setTimeout(() => root.classList.remove(cls), tm(hard ? 500 : 360, c.sp));
}

// A white screen flash (whole screen, or one box).
function flash(c) {
  return el('div', 'efx-flash', c.g);
}

// The hit flash on the target's own sprite: a one-frame white silhouette (css efx-sprite-flash), so only the sprite's pixels light up,
// never a box over the container.
function hitSprite(c, b) {
  const node = b && b.el && (b.el.querySelector('img') || b.el);
  if (!node) return;
  node.classList.add('efx-sprite-flash');
  setTimeout(() => node.classList.remove('efx-sprite-flash'), tm(180, c.sp));
}

// A flat star at (cx, cy). Drawn as an SVG polygon with a black outline.
function starPts(spikes, inner) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 ? 50 * inner : 50;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function star(parent, cx, cy, size, { fill = '#fff', spikes = 9, inner = 0.42 } = {}) {
  const wrap = put(el('div', 'efx-abs', parent), cx - size / 2, cy - size / 2, size, size);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'efx-svg');
  const poly = document.createElementNS(NS, 'polygon');
  poly.setAttribute('points', starPts(spikes, inner));
  poly.setAttribute('fill', fill);
  poly.setAttribute('stroke', '#000');
  poly.setAttribute('stroke-width', '7');
  poly.setAttribute('stroke-linejoin', 'miter');
  svg.appendChild(poly);
  wrap.appendChild(svg);
  return wrap;
}

// Speed lines radiating from (cx, cy).
function speedLines(c, cx, cy, n, r0, len, color) {
  for (let i = 0; i < n; i++) {
    const a = (360 / n) * i + rnd(-8, 8);
    const rad = (a * Math.PI) / 180;
    const s = put(el('div', 'efx-speed', c.g), cx + r0 * Math.cos(rad), cy + r0 * Math.sin(rad) - 2, len, 4);
    if (color) s.style.background = color;
    turn(s, a, '0 50%');
  }
}

// A slash arc: a white bar across (cx, cy) at an angle.
function slash(c, cx, cy, len, angle, thick = false) {
  const h = thick ? 15 : 9;
  // The holder carries the angle; the bar inside carries the draw animation (an animation's transform would replace the angle).
  const holder = turn(put(el('div', 'efx-abs', c.g), cx - len / 2, cy - h / 2, len, h), angle, '50% 50%');
  el('div', `efx-slash${thick ? ' thick' : ''}`, holder);
  return holder;
}

// A tracer from (x1, y1) to (x2, y2): a black bar with a coloured core.
function beam(c, x1, y1, x2, y2, { h = 10, cls = '', color = '' } = {}) {
  const dx = x2 - x1, dy = y2 - y1;
  const w = put(el('div', `efx-beam-wrap ${cls}`, c.g), x1, y1 - h / 2, Math.hypot(dx, dy), h);
  turn(w, (Math.atan2(dy, dx) * 180) / Math.PI, '0 50%');
  const core = el('div', 'efx-beam', w);
  if (color) core.style.background = color;
  return w;
}

// A thrown node that flies from `from` to `to` on an arc (rAF, about `ms`). Resolves at the landing.
function arc(c, from, to, ms, peak, node, size) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const dur = tm(ms, c.sp);
    const step = (now) => {
      if (!node.isConnected) { resolve(); return; }
      const p = Math.min(1, (now - t0) / dur);
      const x = from.x + (to.x - from.x) * p;
      const y = from.y + (to.y - from.y) * p - Math.sin(Math.PI * p) * peak;
      put(node, x - size / 2, y - size / 2);
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

// Puffs (grey, green or white) around (cx, cy).
function cloud(c, cx, cy, cls, n = 5, spread = 36) {
  for (let i = 0; i < n; i++) {
    const size = rnd(40, 62);
    const a = rnd(0, Math.PI * 2);
    const d = rnd(0, spread);
    put(el('div', `efx-puff ${cls}`, c.g), cx + d * Math.cos(a) - size / 2, cy + d * Math.sin(a) - size / 2, size, size);
  }
}

// An arrow over (x, y). A down arrow is the wrapper turned 180 degrees; the arrow itself always rises.
function arrow(parent, x, y, { down = false, debuff = false, size = 34 } = {}) {
  const w = put(el('div', 'efx-arrow-wrap efx-arrow-outline', parent), x - size / 2, y - size / 2, size, size);
  if (down) turn(w, 180);
  return el('div', `efx-arrow${debuff ? ' debuff' : ''}`, w);
}

// ---- Item kinds. Each takes (c, a): c is the scene context, a the strike (a.ub user box, a.tb target boxes, a.tels target elements,
// a.uel user element, a.crit, a.hits, a.phase, a.heavy). Each returns the effect's length in ms (or 0 to skip it). ----
function fxMelee(c, a) {
  const big = a.crit ? 1.7 : 1;
  for (const b of a.tb) {
    hitSprite(c, b);
    star(c.g, b.cx, b.cy, (a.tb.length ? Math.max(70, Math.min(120, b.w * 0.7)) : 90) * big, { fill: a.crit ? '#ffeb3b' : '#fff', spikes: a.crit ? 11 : 9 });
    slash(c, b.cx, b.cy, b.w * 0.9 * big, rnd(-40, -20), a.crit);
    speedLines(c, b.cx, b.cy, a.crit ? 12 : 8, 34, 26);
  }
  if (a.heavy) shake(c, a.crit);
  return 380;
}

function fxShot(c, a) {
  for (const b of a.tb) {
    beam(c, a.ub.cx, a.ub.cy, b.cx, b.cy, { h: 7, color: '#fff176' });
    c.at(110, () => { hitSprite(c, b); star(c.g, b.cx, b.cy, 56, { fill: '#fff176', spikes: 7 }); });
  }
  return 360;
}

function fxSniper(c, a) {
  const charge = a.phase === 'charge' || a.phase === 'windup';
  if (charge) {
    // The aim laser: a thin red line from the sniper to the target, a red dot on the target.
    for (const b of a.tb) {
      beam(c, a.ub.cx, a.ub.cy, b.cx, b.cy, { h: 3, cls: 'laser' });
      put(el('div', 'efx-light', c.g), b.cx - 6, b.cy - 6);
    }
    return 500;
  }
  for (const b of a.tb) {
    beam(c, a.ub.cx, a.ub.cy, b.cx, b.cy, { h: 18, cls: 'thick' });
    c.at(90, () => { hitSprite(c, b); star(c.g, b.cx, b.cy, a.crit ? 200 : 130, { fill: '#ffeb3b', spikes: 10 }); });
  }
  shake(c, true);
  return 460;
}

function fxBurst(c, a) {
  const hits = Math.min(15, Math.max(1, Math.round(a.hits) || 3));
  const stagger = Math.max(22, Math.min(70, 420 / hits));
  const pickFor = (i) => (a.itemId === 'machineGun' ? a.tb[Math.floor(Math.random() * a.tb.length)] : a.tb[i % a.tb.length]);
  for (let i = 0; i < hits && a.tb.length; i++) {
    const b = pickFor(i);
    const tx = b.cx + rnd(-b.w * 0.3, b.w * 0.3);
    const ty = b.cy + rnd(-b.h * 0.3, b.h * 0.3);
    c.at(i * stagger, () => {
      beam(c, a.ub.cx, a.ub.cy, tx, ty, { h: 5, cls: 'blue' });
      star(c.g, tx, ty, 34, { fill: '#fff176', spikes: 6 });
    });
  }
  return Math.min(700, hits * stagger + 240);
}

function fxThrow(c, a) {
  const id = a.itemId;
  if (id === 'tnt') {
    for (const b of a.tb) {
      hitSprite(c, b);
      star(c.g, b.cx, b.cy, Math.max(120, b.w * 1.4), { fill: '#ffb300', spikes: 11, inner: 0.38 });
    }
    star(c.g, a.ub.cx, a.ub.cy, 64, { fill: '#ffb300', spikes: 8 });
    shake(c, true);
    return 520;
  }
  const sticks = id === 'c4' || id === 'timeBomb';
  const gas = id === 'gaslighter';
  const smoke = id === 'smokeAndMirrors';
  const dests = a.tb.length ? a.tb : [a.ub];
  dests.forEach((b) => {
    const node = el('div', `efx-proj${sticks ? ' bomb' : ''}${id === 'smokeAndMirrors' || gas ? ' round' : ''}`, c.g);
    const from = { x: a.ub.cx, y: a.ub.cy };
    const to = { x: b.cx, y: b.cy };
    arc(c, from, to, 300, 90, node, 22).then(() => {
      if (!c.g.isConnected) return;
      node.remove();
      if (sticks) {
        put(el('div', 'efx-light', c.g), b.l + b.w - 8, b.t - 6);
      } else if (smoke) {
        cloud(c, b.cx, b.cy, 'efx-cloud-grey', 6, 40);
      } else if (gas) {
        cloud(c, b.cx, b.cy, 'efx-cloud-green', 6, 40);
      }
    });
    if (gas) a.tels.forEach((e) => { e.classList.add('efx-gas-tint'); setTimeout(() => e.classList.remove('efx-gas-tint'), tm(560, c.sp)); });
  });
  return sticks ? 620 : 500;
}

function fxBuff(c, a) {
  const u = a.ub;
  put(el('div', 'efx-aura', c.g), u.cx - 70, u.cy - 70, 140, 140);
  if (a.itemId === 'ladies') {
    // The Gray Ladies: magazine pages flutter down off the user.
    for (let i = 0; i < 3; i++) {
      c.at(i * 90, () => put(el('div', 'efx-page', c.g), u.cx - 30 + i * 24, u.t - 10));
    }
  } else if (a.itemId === 'radio') {
    // The Ten-Four Radio: static rings out from the user.
    for (let i = 0; i < 3; i++) {
      c.at(i * 110, () => put(el('div', 'efx-ring static', c.g), u.cx - 50, u.cy - 50, 100, 100));
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const a2 = (Math.PI * 2 * i) / 4 + rnd(-0.3, 0.3);
      c.at(i * 60, () => star(c.g, u.cx + 52 * Math.cos(a2), u.cy + 52 * Math.sin(a2), 26, { fill: '#fff59d', spikes: 5, inner: 0.5 }));
    }
  }
  for (let i = 0; i < 3; i++) {
    c.at(60 + i * 80, () => arrow(c.g, u.cx - 36 + i * 36, u.t - 14 - i * 6));
  }
  return 600;
}

function fxDebuff(c, a) {
  const target = a.tb[0] || a.ub;
  if (a.itemId === 'umbrella') {
    // The dance: the user bounces (the Umbrella's line is a dance).
    if (a.uel) {
      a.uel.classList.add('efx-bounce');
      setTimeout(() => a.uel.classList.remove('efx-bounce'), tm(500, c.sp));
    }
  } else {
    beam(c, a.ub.cx, a.ub.cy, target.cx, target.cy, { h: 14, cls: `thick${a.itemId === 'bpc' ? ' purple' : ''}` });
  }
  c.at(220, () => {
    for (let i = 0; i < 3; i++) {
      c.at(i * 70, () => arrow(c.g, target.cx - 26 + i * 26, target.cy - 20, { down: true, debuff: true }));
    }
  });
  return 560;
}

const KIND_FX = { melee: fxMelee, shot: fxShot, sniper: fxSniper, burst: fxBurst, throw: fxThrow, buff: fxBuff, debuff: fxDebuff };

// The one entry point the battle calls at the strike frame. Resolves when the effect is over; never throws or rejects.
export function playItemFx({ itemId, enemyId, userEl, targetEls, crit, hits, phase, speed } = {}) {
  return scene(450, { speed }, (c) => {
    const ub = boxOf(userEl);
    const tb = boxes(targetEls);
    const a = {
      itemId, enemyId, crit: !!crit, hits: Number(hits) || 0, phase: phase || '', heavy: HEAVY.has(itemId),
      ub: ub || tb[0], uel: userEl, tb, tels: listOf(targetEls)
    };
    if (!a.ub) return 0;
    const fn = KIND_FX[ENEMY_ITEM_FX[itemId] || 'melee'] || fxMelee;
    return fn(c, a);
  });
}

// ---- Boss specials (no item; called from the battle where the event happens) ----

// C-4 or the Time Bomb goes off: a big burst on each target and a shake.
export function playDetonation(targetEls) {
  return scene(620, null, (c) => {
    const bs = boxes(targetEls);
    if (!bs.length) return 0;
    for (const b of bs) {
      flash(c);
      star(c.g, b.cx, b.cy, Math.max(190, b.w * 1.8), { fill: '#ffeb3b', spikes: 12, inner: 0.36 });
      c.at(100, () => star(c.g, b.cx, b.cy, 120, { fill: '#fff', spikes: 9 }));
      speedLines(c, b.cx, b.cy, 10, 40, 60);
    }
    shake(c, true);
    return 620;
  });
}

// A boss's aura. 'amulet': a pulsing glow (the Ability Amulet is on). 'supercharge': green lightning crackle (the amulet fired).
// 'windup': the HB charge aura (red and white rings closing in, a small shake).
export function playBossAura(bossEl, kind = 'amulet') {
  return scene(700, null, (c) => {
    const b = boxOf(bossEl);
    if (!b) return 0;
    const R = Math.max(b.w, b.h) * 0.8;
    if (kind === 'supercharge') {
      const pad = 40;
      for (let k = 0; k < 3; k++) {
        c.at(k * 200, () => {
          const svg = document.createElementNS(NS, 'svg');
          svg.setAttribute('class', 'efx-bolt');
          svg.setAttribute('viewBox', `0 0 ${b.w + pad * 2} ${b.h + pad * 2}`);
          put(svg, b.l - pad, b.t - pad, b.w + pad * 2, b.h + pad * 2);
          c.g.appendChild(svg);
          for (let n = 0; n < 3; n++) {
            const pts = [];
            const sx = rnd(0, b.w + pad * 2), sy = n % 2 ? 0 : b.h + pad * 2;
            for (let s = 0; s <= 6; s++) {
              const t = s / 6;
              pts.push(`${(sx + (pad + b.w / 2 - sx) * t + rnd(-16, 16)).toFixed(1)},${(sy + (pad + b.h / 2 - sy) * t + rnd(-16, 16)).toFixed(1)}`);
            }
            for (const cls of ['', 'core']) {
              const pl = document.createElementNS(NS, 'polyline');
              pl.setAttribute('points', pts.join(' '));
              if (cls) pl.setAttribute('class', cls);
              svg.appendChild(pl);
            }
          }
        });
      }
      return 640;
    }
    if (kind === 'windup') {
      for (let i = 0; i < 3; i++) {
        c.at(i * 130, () => put(el('div', 'efx-ring', c.g), b.cx - R * 0.6, b.cy - R * 0.6, R * 1.2, R * 1.2));
      }
      shake(c, false);
      return 600;
    }
    // amulet
    put(el('div', 'efx-glow amulet', c.g), b.cx - R, b.cy - R, R * 2, R * 2);
    c.at(360, () => put(el('div', 'efx-glow amulet', c.g), b.cx - R, b.cy - R, R * 2, R * 2));
    return 700;
  });
}

// An "n×" tag over the boss (the escalating or multi-strike turn).
export function playStrikeCount(bossEl, n) {
  return scene(800, null, (c) => {
    const b = boxOf(bossEl);
    if (!b) return 0;
    const tag = put(el('div', 'efx-tag', c.g), b.cx, b.t + 4);
    tag.textContent = `×${Math.max(2, Number(n) || 2)}`;
    return 800;
  });
}

// The Executioner's Axe or a KO: a big double slash across the target and a screen flash.
export function playExecutionKO(targetEl) {
  return scene(640, null, (c) => {
    const b = boxOf(targetEl);
    if (!b) return 0;
    flash(c);
    const len = Math.max(b.w, b.h) * 1.6;
    slash(c, b.cx, b.cy, len, -38, true);
    c.at(110, () => slash(c, b.cx, b.cy, len * 0.9, 24, true));
    c.at(150, () => star(c.g, b.cx, b.cy, Math.max(b.w, b.h) * 1.4, { fill: '#fff', spikes: 10, inner: 0.3 }));
    shake(c, true);
    return 640;
  });
}

// The Dignitary's Mounted Machine Gun set-up: a tripod drops in front of the boss and lands with a dust puff.
export function playTripod(bossEl) {
  return scene(700, null, (c) => {
    const b = boxOf(bossEl);
    if (!b) return 0;
    const tri = put(el('div', 'efx-tripod', c.g), b.cx - 23, b.t - 30, 46, 46);
    for (const deg of [0, -25, 25]) turn(el('i', '', tri), deg, '50% 0');
    c.at(380, () => { cloud(c, b.cx, b.b - 6, '', 5, 30); shake(c, false); });
    return 700;
  });
}

// A reinforcement arrives: a puff, and the new sprite fades in (the class fades it from transparent).
export function playArrival(enemyEl) {
  return scene(520, null, (c) => {
    const b = boxOf(enemyEl);
    if (!b) return 0;
    cloud(c, b.cx, b.cy, '', 6, 46);
    enemyEl.classList.add('efx-arrive');
    setTimeout(() => enemyEl.classList.remove('efx-arrive'), tm(500, c.sp));
    return 520;
  });
}

// The Dignitary's mark: a red crosshair that pulses over the marked member.
export function playMarked(targetEl) {
  return scene(700, null, (c) => {
    const b = boxOf(targetEl);
    if (!b) return 0;
    const R = Math.max(b.w, b.h) * 0.6 + 10;
    put(el('div', 'efx-marker', c.g), b.cx - R, b.cy - R, R * 2, R * 2);
    return 700;
  });
}

// A flinch: three small yellow stars pop over the head.
export function playFlinch(targetEl) {
  return scene(520, null, (c) => {
    const b = boxOf(targetEl);
    if (!b) return 0;
    for (let i = 0; i < 3; i++) {
      c.at(i * 70, () => star(c.g, b.cx + (i - 1) * 24, b.t + 8, 34, { fill: '#fff59d', spikes: 5, inner: 0.5 }));
    }
    return 520;
  });
}

// The battler's own elements on the battle screen, for the hooks above: the squad slot of an ally or enemy (battleUIParty.js
// data-side / data-slot, the index in combat.allies / combat.enemies), or the 1 vs 1 sprite. Returns [] when there is none.
export function fxElsOf(combat, battler) {
  try {
    if (!combat || !battler) return [];
    const root = document.querySelector('.battle-screen');
    if (!root) return [];
    if (root.classList.contains('squad')) {
      const side = combat.allies?.includes(battler) ? 'ally' : (combat.enemies?.includes(battler) ? 'enemy' : '');
      if (!side) return [];
      const list = side === 'ally' ? combat.allies : combat.enemies;
      const slot = root.querySelector(`.sq-slot[data-side="${side}"][data-slot="${list.indexOf(battler)}"]`);
      return slot ? [slot] : [];
    }
    const node = root.querySelector(battler === combat.player ? '.player-sprite' : '.enemy-sprite');
    return node ? [node] : [];
  } catch (err) {
    return [];
  }
}
