// kit.mjs: the tiny test kit. A test file registers tests; run.mjs runs them.
import { step, emptyInput, DT, createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { v } from '../sim/vec.js';
import { KIT } from '../data/kit.js';
export const tests = [];
export const test = (name, fn) => tests.push({ name, fn });
// Runs fn with KIT[name] on (a part of data/kit.js), then puts the old value back. fn runs as a plain call, not awaited.
export function withKit(name, fn) {
  const old = KIT[name];
  KIT[name] = true;
  try { return fn(); } finally { KIT[name] = old; }
}
export const ok = (cond, msg = 'expected true') => { if (!cond) throw new Error(msg); };
export const eq = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
export const near = (a, b, tol = 0.01, msg = '') => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg} expected ${b} ±${tol}, got ${a}`); };
// input: a partial input object held for the whole run (its `pressed` counts on the first step only), or (tick, world) => partial.
export function run(world, seconds, input = {}) {
  const events = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const part = typeof input === 'function' ? input(i, world) || {} : i === 0 ? input : { ...input, pressed: {} };
    step(world, { ...emptyInput(), ...part });
    for (const e of world.events) events.push({ ...e });
  }
  return events;
}

const input = (o) => ({ ...emptyInput(), ...o });

// The stick pushed toward a point (or away from it): look runs from her to the point, and move y 1 is forward.
export function stickAt(p, at, away = false) {
  return { look: v(at.x - p.pos.x, 0, at.z - p.pos.z), move: { x: 0, y: away ? -1 : 1 } };
}

// Puts her in the guard by hand, as a click on the glint does: she stands ready for `t` s, the parry window is open.
export function inStance(world, t = 1) {
  const p = world.player;
  p.state = 'block';
  p.blockTime = 0;
  p.stance = { until: world.time + t, spent: false };
  return p;
}

const PARRY_EVENTS = ['parry', 'blocked', 'playerHurt', 'deflect'];

// Plays until the red glint of the first blow ('tell'). `react` s later, one light click, with the stick pushed at that
// enemy the whole time. mode: 'toward' | 'away' | 'none'. Stops at the outcome, or `after` s past the click (default 0.6).
// Returns the events, and the state right after the click step.
export function clickOnGlint(w, react, { mode = 'toward', after = 0.6 } = {}) {
  const log = [];
  let tellId = null, at = -1, clickStep = -1, atClick = null;
  for (let i = 0; i < 20 * 60; i++) {
    if (tellId === null) {
      const t = w.events.find((e) => e.type === 'tell');
      if (t) { tellId = t.enemyId; at = i + Math.round(react * 60); }
    }
    const foe = tellId !== null ? w.enemies.find((e) => e.id === tellId) : null;
    let move = { x: 0, y: 0 }, look = v(0, 0, -1);
    if (foe && mode !== 'none') ({ move, look } = stickAt(w.player, foe.pos, mode === 'away'));
    const click = i === at;
    step(w, input({ move, look, pressed: click ? { light: true } : {}, held: click ? { light: true } : {} }));
    log.push(...w.events);
    if (click) { clickStep = i; atClick = { state: w.player.state, stance: w.player.stance, attack: w.player.attack }; }
    if (clickStep >= 0 && (log.some((e) => PARRY_EVENTS.includes(e.type)) || i >= clickStep + Math.round(after * 60))) break;
  }
  return { log, atClick, w };
}

// A world on the empty scenario, god mode on or off.
export const emptyWorld = (seed, god = false) => { const w = createWorld({ seed, scenario: 'empty' }); w.debug.god = god; return w; };
// A world on the empty scenario with her at the origin at full health.
export const fightWorld = (seed) => {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.pos = v(0, 0, 0);
  w.player.hp = w.player.maxHp;
  return w;
};
// A world on the empty scenario with her weapon, the AI frozen.
export const frozenWorld = (weapon) => { const w = createWorld({ seed: 4, scenario: 'empty', weapon }); w.debug.freezeAI = true; return w; };
// A pawn (or another type) at pos, standing still, with the AI frozen.
export const foeAt = (world, pos, type = 'pawn') => {
  world.debug.freezeAI = true;
  const e = spawnEnemy(world, type, v(pos.x, pos.y, pos.z));
  e.vel = v();
  return e;
};
// What is drawn: the object and every object above it are visible.
export const drawn = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
