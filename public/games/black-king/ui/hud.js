// hud.js: the on-screen interface. Reads the world and its events, never changes them.
// Writes to the DOM only when a value changes. The pure view functions at the top are testable in Node.
import { TUNING } from '../data/tuning.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { MOTIFS } from '../sim/motifs/index.js';
import { findBroken } from '../sim/abuse.js';
import { WEAPON_NAMES, COMBO_NAMES } from './deckData.js';
import { createStrifeDeck } from './strifeDeck.js';

export { WEAPON_NAMES };
export const MOTIF_NAMES = {
  'fury-fugue': 'Fury Fugue', 'tempest-tonic': 'Tempest Tonic', 'vengeful-vibrato': 'Vengeful Vibrato',
  'raucous-ritardando': 'Raucous Ritardando', 'discordant-crescendo': 'Discordant Crescendo'
};
// What to do once a fraymotif's condition is met (spec section 7).
export const ARMED_TEXT = {
  'fury-fugue': 'ABUSE NOW', 'tempest-tonic': 'PERFECT DODGE NOW', 'vengeful-vibrato': 'ABUSE NOW',
  'raucous-ritardando': 'ANNIHILATE NOW', 'discordant-crescendo': 'RAGE MODE WHEN TIME RUNS OUT'
};
export const RAGE_FLAME_AT = 85; // flames show from this much Rage
const MOTIF_IDS = Object.keys(FRAYMOTIFS);       // motif1..motif5, in this order
const PAD_LABELS = ['A', 'B', 'X', 'Y', 'RB'];   // the controller button for each motif slot

const isAlive = (e) => e && e.state !== 'dead' && e.hp > 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Short messages for the sim's events, shown as a toast below the middle for a moment.
export const SHORT_MESSAGES = { guardBreak: 'GUARD BROKEN', tooEarly: 'TOO EARLY' };
export const SHORT_SECONDS = 0.6;

// The guard meter (player.guard, 0 to 1, missing = full). Shown below 99.5% or while she holds the guard. Red under 30%.
export function guardView(p) {
  const g = p && p.guard != null ? Math.max(0, Math.min(1, p.guard)) : 1;
  return { show: g < 0.995 || (!!p && p.state === 'block'), frac: Math.round(g * 1000) / 1000, low: g < 0.3, down: !!(p && p.guardDown) };
}

// The enemy a press would Abuse right now (the whip reaches further), or null.
export function abuseTarget(world) {
  const p = world.player;
  if (p.state === 'abuse' || p.state === 'dead') return null;
  return findBroken(world);
}

// 'open' while an attack is a counter: she has just blocked. Null otherwise.
export function counterCue(world) {
  const p = world.player, r = p.riposte;
  if (!r || world.time > r.until || !p.grounded || (p.state !== 'block' && p.state !== 'free')) return null;
  const e = (world.enemies || []).find((x) => x.id === r.id);
  return isAlive(e) && dist(e.pos, p.pos) <= TUNING.avenge.riposteRange ? 'open' : null;
}

// The lock-on marker: the locked enemy if it is alive, else null.
export function lockMarkerData(world) {
  const id = world.player && world.player.lockId;
  if (id == null) return null;
  const e = (world.enemies || []).find((en) => en.id === id);
  return isAlive(e) ? { id: e.id, pos: e.pos, broken: !!e.broken, hp: e.hp, maxHp: e.maxHp } : null;
}

// Between waves: no living enemies and no wave running. The heal prompt shows then.
export function isBetweenWaves(world) {
  const anyAlive = (world.enemies || []).some(isAlive);
  const waveRunning = !!(world.wave && world.wave.active);
  return !anyAlive && !waveRunning;
}

// What the fraymotif panel shows. Null when no motif runs. In the ending the time shown is the ending's time left.
export function motifView(motif) {
  if (!motif) return null;
  const ending = !!motif.ending;
  const duration = (ending ? motif.endingDuration : motif.duration) || 0;
  const left = Math.max(0, ending ? (motif.endingTime || 0) : duration - (motif.time || 0));
  const goal = motif.goal || 0;
  const progress = Math.min(goal || Infinity, motif.progress || 0);
  return {
    id: motif.id,
    name: MOTIF_NAMES[motif.id] || motif.id,
    seconds: left,
    frac: duration ? Math.max(0, Math.min(1, left / duration)) : 0,
    progress,
    goal,
    progressFrac: goal ? Math.max(0, Math.min(1, progress / goal)) : 0,
    armed: !!motif.armed,
    ending,
    counterDamage: (motif.data && motif.data.counterDamage) || 0
  };
}

// The fraymotifs she can start now, one line each, with the button that starts it. Built motifs only. '' when none.
export function readyList(gamepad) {
  const lines = [];
  MOTIF_IDS.forEach((id, i) => {
    if (!MOTIFS[id]) return;
    const key = gamepad ? PAD_LABELS[i] : String(i + 1);
    lines.push(`${key}  ${MOTIF_NAMES[id] || id}`);
  });
  if (!lines.length) return '';
  return [gamepad ? 'HOLD D-PAD LEFT + A B X Y RB' : 'HOLD R + 1-5', ...lines].join('\n');
}

// Plain-language fields for the heal prompt.
export function healView(world) {
  const rage = world.player.rage || 0;
  const cost = Math.min(rage, TUNING.rage.max);
  const missing = (world.player.maxHp || 0) - world.player.hp;
  const gain = Math.min(missing, (cost / TUNING.rage.max) * TUNING.rage.healPerRage * (world.player.maxHp || 0));
  return { rage, gain, show: isBetweenWaves(world) && rage > 0 && world.player.hp < world.player.maxHp };
}

// The controls table (spec section 2): one row per action.
export const PAUSE_ROWS = [
  ['Move / camera', 'WASD / mouse', 'Left stick / right stick'],
  ['Light / heavy', 'Left / right click', 'X / Y'],
  ['Jump', 'Space, once from the ground', 'A'],
  ['Zero gravity', 'Double-tap Space and hold: you keep drifting the way you were going', 'Double-tap A and hold'],
  ['Stop dead', 'The same double tap while drifting', 'Same'],
  ['Air combo', 'Back and right click launches; keep holding it to go up too, then left click', 'Back and Y, held, then X'],
  ['Wall and ceiling', 'Sprint into a wall to run up it, or push toward it and press Space; hold Space to push off', 'Same with A'],
  ['Avenge: guard', 'Hold Shift: nothing gets through; each blow wears the guard meter', 'Hold RB; each blow wears the guard meter'],
  ['Avenge: counter', 'Shift held, click right after the block; early clicks do not count', 'RB held, X or Y right after the block; early presses do not count'],
  ['Avenge: parry', 'Tap Shift just as the enemy glints red; missed taps shut the window for a moment', 'Tap RB just as the enemy glints red; missed taps shut the window for a moment'],
  ['Cancel a fall', 'Hold Shift in the air', 'Hold RB'],
  ['Ninja run', 'Double-tap a direction, keep holding it', 'Hold RT'],
  ['Alternate', '1-7 or wheel', 'Hold LT + right stick, tap LT'],
  ['Deck and combos', 'I', 'Back'],
  ['Abuse', 'F at a staggering enemy, then mash attacks', 'B, then mash X and Y'],
  ['Heal', 'Hold F between waves', 'Hold B'],
  ['Antagonize', 'E: she taunts one enemy, and if nobody stops her it loses its temper', 'D-pad up'],
  ['Anthem', 'Hold R, then 1-5', 'Hold D-pad left, then A B X Y RB'],
  ['Extend fraymotif', 'X', 'D-pad right'],
  ['Invincibility', 'V', 'D-pad down'],
  ['Lock on', 'Middle click or Tab', 'Right stick click'],
  ['Pause', 'Esc', 'Start']
];

const h = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

// Writes a value only when it differs from the last one written to that slot.
function put(cache, key, el, fn, value) {
  if (cache[key] === value) return;
  cache[key] = value;
  fn(el, value);
}

export function createHud(root) {
  const cache = {};
  const q = {};
  const bar = (cls) => h('div', cls);

  const top = h('div', 'bk-top-left');
  const health = h('div', 'bk-health');
  q.healthGhost = bar('bk-health-ghost');
  q.healthFill = bar('bk-health-fill');
  q.healthText = h('span', 'bk-health-text');
  q.guard = bar('bk-guard');
  q.guardFill = bar('bk-guard-fill');
  q.guard.append(q.guardFill);
  health.append(q.healthGhost, q.healthFill, q.healthText, q.guard);
  const rage = h('div', 'bk-rage');
  q.rageFill = bar('bk-rage-fill');
  q.rageLabel = h('span', 'bk-rage-label', 'RAGE');
  q.rageInv = h('span', 'bk-invuln', 'INVINCIBLE');
  rage.append(q.rageFill, q.rageLabel, q.rageInv);
  const anthem = h('div', 'bk-anthem');
  q.anthemFill = bar('bk-anthem-fill');
  q.anthemLabel = h('span', 'bk-anthem-label', 'ANTHEM');
  anthem.append(q.anthemFill, q.anthemLabel);
  top.append(health, rage, anthem);

  const topRight = h('div', 'bk-top-right');
  q.wave = h('div', 'bk-wave', 'WAVE 1');
  q.left = h('div', 'bk-left', '');
  topRight.append(q.wave, q.left);

  // Her strife deck, bottom left (ui/strifeDeck.js): the weapon's name above the strife portfolio.
  const bottom = h('div', 'bk-bottom-left');
  q.deck = createStrifeDeck(bottom);

  // Combo and Link callouts: right side, under the wave count. Pushed lower while a fraymotif panel shows.
  q.callout = h('div', 'bk-callout');
  q.calloutTag = h('div', 'bk-callout-tag', '');
  q.calloutName = h('div', 'bk-callout-name', '');
  q.callout.append(q.calloutTag, q.calloutName);

  // Blue wash over the scene during Tempest Tonic, stronger in its ending. First child, so the panels sit above it.
  q.tint = h('div', 'bk-tint');

  const motif = h('div', 'bk-motif');
  q.motifName = h('div', 'bk-motif-name', '');
  q.motifTime = h('div', 'bk-motif-time', '');
  const motifBar = h('div', 'bk-motif-bar');
  q.motifFill = bar('bk-motif-fill');
  motifBar.append(q.motifFill);
  q.motifCond = h('div', 'bk-motif-cond', '');
  q.motifCondBar = h('div', 'bk-motif-cond-bar');
  q.motifCondFill = bar('bk-motif-cond-fill');
  q.motifCondBar.append(q.motifCondFill);
  q.motifCounter = h('div', 'bk-motif-counter', '');
  motif.append(q.motifName, q.motifTime, motifBar, q.motifCond, q.motifCondBar, q.motifCounter);
  q.ready = h('div', 'bk-ready', '');

  q.abuse = h('div', 'bk-prompt bk-abuse', '');
  q.heal = h('div', 'bk-prompt bk-heal', '');
  q.counter = h('div', 'bk-prompt bk-counter', '');
  q.lock = h('div', 'bk-lock');
  q.banner = h('div', 'bk-banner', '');
  q.toast = h('div', 'bk-toast', '');

  const pause = h('div', 'bk-pause');
  const pauseBox = h('div', 'bk-pause-box');
  pauseBox.append(h('div', 'bk-pause-title', 'PAUSED'), h('div', 'bk-pause-hint', 'Click, Esc or Start to resume'));   // on top: the small comic frame cuts off the end
  const table = h('table', 'bk-pause-table');
  const head = h('tr');
  for (const t of ['Action', 'Keyboard and mouse', 'Controller']) head.append(h('th', null, t));
  table.append(head);
  for (const row of PAUSE_ROWS) {
    const tr = h('tr');
    row.forEach((cell) => tr.append(h('td', null, cell)));
    table.append(tr);
  }
  pauseBox.append(table);
  pause.append(pauseBox);
  q.pause = pause;

  root.classList.add('bk-hud');
  root.append(q.tint, top, topRight, bottom, motif, q.callout, q.ready, q.abuse, q.heal, q.counter, q.lock, q.banner, q.toast, pause);
  pause.style.display = 'none';

  let projector = null;
  let usingGamepad = false;
  let bannerTime = 0, toastTime = 0, bannerPersist = false, prevDeath = false, ghost = null;
  let calloutTime = 0, calloutLow = null;
  let showPause = false;

  // A combo's or a Link's name at the side for a moment. A Link is bigger and gold.
  function showCallout(tag, name, seconds, link) {
    calloutTime = seconds;
    q.callout.classList.toggle('is-link', link);
    q.callout.classList.add('bk-show');
    put(cache, 'calloutTag', q.calloutTag, (el, t) => { el.textContent = t; }, tag);
    put(cache, 'calloutName', q.calloutName, (el, t) => { el.textContent = t; }, name);
  }

  function setBanner(text, seconds, persist = false) {
    bannerTime = seconds; bannerPersist = persist;
    put(cache, 'banner', q.banner, (el, t) => { el.textContent = t; }, text);
  }
  function setToast(text, seconds) {
    toastTime = seconds;
    put(cache, 'toast', q.toast, (el, t) => { el.textContent = t; }, text);
  }

  // Events become banners and toasts. Only the latest one wins.
  function readEvents(events) {
    for (const e of events || []) {
      switch (e.type) {
        case 'waveStart': setBanner(`WAVE ${e.n}`, 1.6); break;
        case 'waveClear': setBanner(`WAVE ${e.n} CLEARED`, 2.2); break;
        case 'gameWon': setBanner('', 0); setToast('', 0); break;   // the page's victory screen says it
        case 'status':
          if (e.actorId === 0 && e.on && e.id === 'hex') setToast('HEXED: SLOW AND WEAK', 1.8);
          break;
        case 'motifStart': setBanner(MOTIF_NAMES[e.id] || e.id, 1.8); break;
        case 'motifArmed': setToast(ARMED_TEXT[e.id] || 'READY', 2); break;
        // The ending starts the ability: the prompt goes at once, and so does the name banner if it is still up.
        case 'motifEnding':
          setToast('', 0);
          if (bannerTime > 0 && !bannerPersist && q.banner.textContent === (MOTIF_NAMES[e.id] || e.id)) setBanner('', 0);
          break;
        // motifEnd with success shows nothing extra: the motif's panel just closes.
        case 'anthemFull': setToast('ANTHEM READY', 1.6); break;
        case 'rageFull': setToast('RAGE FULL', 1.2); break;
        case 'heal': setToast(`+${Math.round(e.amount)} HP`, 1); break;
        case 'combo': showCallout('COMBO', COMBO_NAMES[e.id] || e.id, 1.2, false); break;
        case 'link': showCallout('LINK', e.name || '', 1.8, true); break;
        case 'guardBreak': case 'tooEarly': setToast(SHORT_MESSAGES[e.type], SHORT_SECONDS); break;
        default: break;
      }
    }
  }

  function update(world, events = [], dt = 0) {
    const p = world.player;
    readEvents(events);
    const hpFrac = p.maxHp ? Math.max(0, Math.min(1, p.hp / p.maxHp)) : 0;
    if (ghost === null) ghost = hpFrac;
    ghost = hpFrac > ghost ? hpFrac : Math.max(hpFrac, ghost - dt * 0.35);
    put(cache, 'hpFill', q.healthFill, (el, v) => { el.style.width = `${v * 100}%`; }, hpFrac);
    put(cache, 'hpGhost', q.healthGhost, (el, v) => { el.style.width = `${v * 100}%`; }, Math.round(ghost * 1000) / 1000);
    put(cache, 'hpText', q.healthText, (el, t) => { el.textContent = t; }, `${Math.ceil(p.hp)} / ${p.maxHp}`);

    const rageFrac = Math.max(0, Math.min(1, (p.rage || 0) / TUNING.rage.max));
    put(cache, 'rageFill', q.rageFill, (el, v) => { el.style.width = `${v * 100}%`; }, rageFrac);
    put(cache, 'rageFlames', rage, (el, on) => { el.classList.toggle('bk-flames', on); }, (p.rage || 0) >= RAGE_FLAME_AT);
    put(cache, 'rageInv', rage, (el, on) => { el.classList.toggle('bk-invincible', on); }, !!p.invincible);

    const anthemFrac = Math.max(0, Math.min(1, (p.anthem || 0) / 100));
    put(cache, 'anthemFill', q.anthemFill, (el, v) => { el.style.width = `${v * 100}%`; }, anthemFrac);
    put(cache, 'anthemFull', anthem, (el, on) => { el.classList.toggle('bk-full', on); }, anthemFrac >= 1);

    const wave = world.wave || {};
    const waveNo = wave.n != null ? wave.n : wave.number != null ? wave.number : 0;
    put(cache, 'wave', q.wave, (el, t) => { el.textContent = waveNo ? `WAVE ${waveNo}` : 'SKAIA'; }, waveNo);
    const left = (world.enemies || []).filter(isAlive).length;
    put(cache, 'left', q.left, (el, t) => { el.textContent = left ? `${left} LEFT` : ''; }, left);

    // Weapons the running fraymotif has finished (data.done, a list of ids) get a stripe. Empty outside a motif.
    const doneIds = (world.motif && world.motif.data && world.motif.data.done) || [];
    q.deck.update(p.weapon, doneIds, p);

    // The guard meter under the health bar: width only when it changes, flashing while it is down.
    const guard = guardView(p);
    put(cache, 'guardOn', q.guard, (el, on) => { el.classList.toggle('bk-show', on); }, guard.show);
    put(cache, 'guardFill', q.guardFill, (el, v) => { el.style.width = `${v * 100}%`; }, guard.frac);
    put(cache, 'guardLow', q.guard, (el, on) => { el.classList.toggle('bk-low', on); }, guard.low);
    put(cache, 'guardDown', q.guard, (el, on) => { el.classList.toggle('bk-down', on); }, guard.down);

    const mv = motifView(world.motif);
    // The callout sits under the fraymotif panel while that panel shows.
    if (calloutLow !== !!mv) { calloutLow = !!mv; q.callout.classList.toggle('bk-low', calloutLow); }
    const tempest = !!mv && mv.id === 'tempest-tonic';
    put(cache, 'tint', q.tint, (el, t) => { el.className = `bk-tint${t ? ` bk-${t}` : ''}`; }, !tempest ? '' : mv.ending ? 'end' : 'on');
    // Anthem full and no motif running: the list of fraymotifs she can start. An overlay, so nothing around it moves.
    const readyText = anthemFrac >= 1 && !world.motif && !wave.won ? readyList(usingGamepad) : '';
    put(cache, 'ready', q.ready, (el, t) => { el.textContent = t; el.classList.toggle('bk-show', !!t); }, readyText);
    put(cache, 'motifOn', motif, (el, on) => { el.classList.toggle('bk-show', on); }, !!mv);
    if (mv) {
      put(cache, 'motifName', q.motifName, (el, t) => { el.textContent = t; }, mv.name);
      put(cache, 'motifTime', q.motifTime, (el, t) => { el.textContent = `${mv.seconds.toFixed(1)} s`; }, mv.seconds.toFixed(1));
      put(cache, 'motifFill', q.motifFill, (el, v) => { el.style.width = `${v * 100}%`; }, mv.frac);
      const condText = mv.ending ? 'UNLEASHED' : mv.armed ? ARMED_TEXT[mv.id] || 'READY' : `${Math.floor(mv.progress)} / ${mv.goal}`;
      put(cache, 'motifCond', q.motifCond, (el, t) => { el.textContent = t; }, condText);
      put(cache, 'motifCondFill', q.motifCondFill, (el, v) => { el.style.width = `${v * 100}%`; }, mv.progressFrac);
      put(cache, 'motifEnd', motif, (el, on) => { el.classList.toggle('bk-ending', on); }, mv.ending);
      const counterText = tempest ? `COUNTER ${Math.round(mv.counterDamage)}`
        : mv.id === 'raucous-ritardando' ? (mv.ending ? '' : usingGamepad ? 'HOLD B: X CUT, Y CROSS CUT, STICK TILTS' : 'HOLD F: CLICK CUT, RIGHT CLICK CROSS CUT, A/D TILT')
        : '';
      put(cache, 'motifCounter', q.motifCounter, (el, t) => { el.textContent = t; el.classList.toggle('bk-show', !!t); }, counterText);
    }

    const target = abuseTarget(world);
    put(cache, 'abuse', q.abuse, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; },
      target ? (usingGamepad ? 'B  ABUSE' : 'F  ABUSE') : '');
    const cue = counterCue(world);
    put(cache, 'counter', q.counter, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; },
      cue === 'open' ? (usingGamepad ? 'X  COUNTER' : 'CLICK  COUNTER') : '');
    const heal = healView(world);
    const healText = heal.show ? `${usingGamepad ? 'HOLD B' : 'HOLD F'} TO HEAL  +${Math.round(heal.gain)} HP` : '';
    put(cache, 'heal', q.heal, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; }, healText);

    updateLock(world);

    if (bannerTime > 0 && !bannerPersist) {
      bannerTime -= dt;
      if (bannerTime <= 0) put(cache, 'banner', q.banner, (el, t) => { el.textContent = t; }, '');
    }
    if (toastTime > 0) {
      toastTime -= dt;
      if (toastTime <= 0) put(cache, 'toast', q.toast, (el, t) => { el.textContent = t; }, '');
    }
    if (calloutTime > 0) {
      calloutTime -= dt;
      if (calloutTime <= 0) q.callout.classList.remove('bk-show');
    }
    const dead = p.state === 'dead';
    if (dead !== prevDeath) {
      prevDeath = dead;
      if (dead) setBanner('DEFEATED', 0, true); else setBanner('', 0);
    }
  }

  // Lock-on marker: drawn where the projector puts the enemy. No projector, no marker.
  function updateLock(world) {
    const m = lockMarkerData(world);
    const pt = m && projector ? projector(m.pos) : null;
    const show = !!(pt && pt.visible);
    put(cache, 'lockOn', q.lock, (el, on) => { el.style.display = on ? 'block' : 'none'; }, show);
    if (!show) return;
    // The CSS `translate` property, so the diamond's own rotate in hud.css is kept.
    const xy = `${Math.round(pt.x)}px ${Math.round(pt.y)}px`;
    put(cache, 'lockXY', q.lock, (el, v) => { el.style.translate = v; }, xy);
    put(cache, 'lockBroken', q.lock, (el, on) => { el.classList.toggle('bk-broken', on); }, m.broken);
  }

  return {
    update,
    // A new world: no banner, toast or health ghost from the old one.
    reset() { setBanner('', 0); setToast('', 0); calloutTime = 0; q.callout.classList.remove('bk-show'); prevDeath = false; ghost = null; },
    // fn(pos) -> { x, y, visible } in root pixels. Supplied by the renderer.
    setProjector(fn) { projector = fn; },
    setDevice(gamepad) { usingGamepad = !!gamepad; },
    setPaused(on) {
      showPause = !!on;
      q.pause.style.display = showPause ? 'flex' : 'none';
    },
    onPauseClick(fn) { q.pause.addEventListener('click', fn); },
    get paused() { return showPause; },
    dispose() { root.replaceChildren(); root.classList.remove('bk-hud'); }
  };
}
