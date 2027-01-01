// hud.js: the on-screen interface. Reads the world and its events, never changes them. Writes to the DOM only when a
// value changes. The pure view functions at the top are testable in Node.
import { TUNING } from '../data/tuning.js';
import { FRAYMOTIFS, RITARDANDO } from '../data/fraymotifs.js';
import { MOTIFS, finaleIn, lacksRage, lacksHands } from '../sim/motifs/index.js';
import { threats, guardOf } from '../sim/avenge.js';
import { findBroken, openToAbuse } from '../sim/abuse.js';
import { lastSwapDone } from '../sim/motifs/discordant-crescendo.js';
import { rageFor, rageSpeed } from '../sim/rage.js';
import { arrowsNear } from '../sim/arrows.js';
import { axeNear } from '../sim/throwAxe.js';
import { ready, handsFull } from '../sim/hands.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { COMBO_NAMES } from './deckData.js';
import { createStrifeDeck } from './strifeDeck.js';
import { createVials } from './vials.js';
import { cardNear } from '../sim/sylladex.js';
import { createSylladexHud, cardPrompt, cardToast, freeHands } from './sylladexHud.js';
import { createGristHud } from './gristHud.js';
import { fill, label } from '../input/bindings.js';

// A control's key as a prompt names it: capitals, and the left mouse button as CLICK.
const promptKey = (id, pad = false) => fill(`{${id}}`, pad).toUpperCase().replace('LEFT CLICK', 'CLICK');

export const MOTIF_NAMES = {
  'fury-fugue': 'Fury Fugue', 'tempest-tonic': 'Tempest Tonic', 'vengeful-vibrato': 'Vengeful Vibrato',
  'raucous-ritardando': 'Raucous Ritardando', 'discordant-crescendo': 'Discordant Crescendo'
};
// The finale (the last FINALE seconds, with the goal met): the one thing that is still to do, as the cue shows it.
export const ARMED_TEXT = {
  'fury-fugue': 'FINAL ABUSE', 'tempest-tonic': 'FINAL DODGE', 'vengeful-vibrato': 'FINAL COUNTER',
  'raucous-ritardando': 'FINAL CUT', 'discordant-crescendo': 'FINAL SWAP'
};
const FINALE_NOTE = {
  'fury-fugue': 'ALL OF THEM GO WITH IT', 'tempest-tonic': 'AND TIME SLOWS DOWN', 'vengeful-vibrato': 'TIME IT WELL: THEY ALL PAY',
  'raucous-ritardando': 'CUT ONE, CUT THEM ALL', 'discordant-crescendo': 'SWAP, THEN HIT: RAGE MODE'
};
// What the number of each fraymotif counts.
const GOAL_UNIT = {
  'fury-fugue': 'ABUSED', 'tempest-tonic': 'DODGED', 'vengeful-vibrato': 'BLOCKED', 'raucous-ritardando': 'DAMAGE', 'discordant-crescendo': 'WEAPONS'
};
const RAGE_FLAME_AT = 85; // flames show from this much Rage
const MOTIF_IDS = Object.keys(FRAYMOTIFS);       // motif1..motif5, in this order
const PAD_LABELS = ['A', 'B', 'X', 'Y', 'RB'];   // the controller button for each motif slot

const isAlive = (e) => e && e.state !== 'dead' && e.hp > 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Short messages for the sim's events, shown as a toast below the middle for a moment.
export const SHORT_MESSAGES = { guardBreak: 'GUARD BROKEN' };
const MISSING = { bow: 'NO ARROWS', rpg: 'NO ROCKETS', axe: 'THE AXE IS OUT THERE' };   // a weapon she reaches for and has not got
export const SHORT_SECONDS = 0.6;
const NOTE_SECONDS = 3.2;   // a quest step notice stays this long

// The guard meter (player.guard, 0 to 1, missing = full). Shown below 99.5% or while she is in the guard. Red under 30%.
export function guardView(p) {
  const g = p && p.guard != null ? Math.max(0, Math.min(1, p.guard)) : 1;
  return {
    show: g < 0.995 || (!!p && p.state === 'block'),
    frac: Math.round(g * 1000) / 1000,
    low: g < 0.3,
    down: !!(p && p.guardDown),
  };
}

// What Rage adds, for the badge right of the bar. Rounded down, so it never promises more than
// she has: damage to one decimal, speed always to two, so the word after it stands still while
// it climbs. Hidden while Rage does nothing for the weapon in her hand.
export function rageBoost(p) {
  const at = { rage: (p && p.rage) || 0, weapon: p && p.weapon, rageMode: !!(p && p.rageMode) };
  const down = (x, m = 10) => Math.floor(x * m + 1e-6) / m;
  const damage = down(rageFor(at, TUNING.rage.damageMax) * (at.rageMode ? p.motifDamage || 1 : 1)), full = at.rage >= TUNING.rage.max;
  const speed = rageSpeed(at, TUNING.rage.attackSpeedMax, at.weapon);
  return {
    show: damage > 1,
    full,
    damage: `x${damage} DAMAGE`,
    speed: `x${full ? down(speed) : down(speed, 100).toFixed(2)} SPEED`,
  };
}

// Rage that is fading (no hit for 10 s, p.rageFading): no flame, and the bar looks dying (ui/hud.css).
export function rageFadeView(p) {
  const fading = !!(p && p.rageFading);
  return { fading, flames: ((p && p.rage) || 0) >= RAGE_FLAME_AT && !fading };
}

// The arrows she can take now, as the prompt reads. Hidden during a fraymotif and when an Abuse
// is offered on the same button.
export function arrowsView(world, gamepad, abusing = false) {
  const n = world.motif || abusing || world.player.state === 'abuse' || world.player.state === 'dead'
    ? 0
    : arrowsNear(world);
  if (!n) return { count: 0, text: '' };
  const body = n > 1 ? `PICK UP ${n} ARROWS` : 'PICK UP ARROWS';
  return { count: n, text: `${promptKey('abuse', gamepad)}  ${body}` };
}

// The thrown axe, when the same button would take it back now (the sim takes it before any arrows, sim/abuse.js; with full
// hands after them and the cards).
export function axeView(world, gamepad, abusing = false) {
  if (world.motif || abusing || world.player.state === 'abuse' || world.player.state === 'dead' || !axeNear(world)) return '';
  if (handsFull(world) && (arrowsNear(world) || cardNear(world))) return '';
  return `${promptKey('abuse', gamepad)}  ${world.axe.state === 'stuck' ? 'PULL OUT THE AXE' : 'PICK UP THE AXE'}`;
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

// The cue (motifCue): the key of a button that does something new now, with its verb beside it.
const CUE_MOTIFS = new Set(['tempest-tonic', 'raucous-ritardando']);   // the two that change what a button does, from their start
const CUE_BIG_SECONDS = 3;   // the cue is huge in the middle this long after the motif starts
const FINALE_BIG_SECONDS = 1.6;   // and this long when the finale opens

// True when a dodge now would count: somebody is attacking her, or a shot is on its way.
export const dodgeNow = (world) => threats(world).length > 0;

// Raucous Ritardando's Abuse is Annihilate while she has the Rage, the blade is out, or in its ending: the Abuse prompt waits.
export function annihilating(world) {
  const m = world.motif;
  if (!m || m.id !== 'raucous-ritardando') return false;
  if (handsFull(world) && !m.ending) return false;   // the axe is refused, an ordinary Abuse is not
  return !!m.ending || !!(m.data && m.data.blade) || (world.player.rage || 0) >= RITARDANDO.bladeCost;
}

// The blade mode's controls, as the cue lists them: [key, text] rows.
function bladeRows(gamepad) {
  if (gamepad) {
    return [['RIGHT STICK', 'TURN THE LINE, LET GO TO CUT'], [promptKey('light', true), 'CUT ALONG IT'],
      [promptKey('heavy', true), 'CUT DOWN'], ['LEFT STICK', 'LOOK']];
  }
  const moves = ['forward', 'left', 'back', 'right'].map((id) => label(id).toUpperCase());
  const keys = moves.every((k) => k.length === 1) ? moves.join('') : moves.join('/');
  return [['MOUSE', 'TURN THE LINE, SWING ACROSS TO CUT'], [promptKey('light'), 'CUT ALONG IT'],
    [promptKey('heavy'), 'CUT DOWN'], [keys, 'LOOK']];
}

// The finale's cue: the last deed. 'hot' when it can be done this moment.
function finaleCue(world, gamepad) {
  const m = world.motif, p = world.player, cue = { state: 'ready', key: promptKey('abuse', gamepad), verb: ARMED_TEXT[m.id], note: FINALE_NOTE[m.id], rows: [] };
  if (m.id === 'tempest-tonic') return { ...cue, state: dodgeNow(world) ? 'hot' : 'ready', key: promptKey('avenge', gamepad) };
  if (m.id === 'discordant-crescendo') {
    // Swapped already: now the blow.
    if (lastSwapDone(world)) return { ...cue, state: 'hot', key: promptKey('light', gamepad), verb: 'NOW HIT SOMEONE', note: 'RAGE MODE' };
    return { ...cue, key: gamepad ? 'LT' : '1-7' };
  }
  if (m.id === 'raucous-ritardando') return { ...cue, state: 'hot' };
  // Now, if a click this moment would be well timed for a blow.
  if (m.id === 'vengeful-vibrato') return { ...cue, key: promptKey('light', gamepad), state: threats(world).some((t) => t.left <= guardOf(p).window) ? 'hot' : 'ready' };
  if (findBroken(world)) return { ...cue, state: 'hot' };
  return { ...cue, note: 'GET TO SOMEONE BROKEN' };
}

// The cue for the running fraymotif, or null: with no motif, when she is dead, while an ending plays out by itself, and
// before the finale of a motif that changes no button. state: 'ready', 'hot' (do it now) or 'off'. rows: [key, text] pairs,
// only in blade mode.
export function motifCue(world, gamepad) {
  const m = world.motif, p = world.player;
  if (!m || m.film || p.state === 'dead') return null;
  const blade = !!(m.data && m.data.blade), tempest = m.id === 'tempest-tonic';
  // Out of Rage: Annihilate (raucous) or a dodge (Tempest Tonic, unless debug mode makes it free) is not there.
  const broke = (m.id === 'raucous-ritardando' && (p.rage || 0) < RITARDANDO.bladeCost)
    || (tempest && !world.debug?.freeDodge && (p.rage || 0) < TUNING.dodge.cost);
  // Annihilate is the axe: a card in her hands has to go first.
  if (m.id === 'raucous-ritardando' && !m.ending && handsFull(world)) return { state: 'off', key: '', verb: 'HANDS FULL', note: freeHands(world, gamepad), rows: [] };
  if (m.armed && !m.ending && !blade && !broke) return finaleCue(world, gamepad);
  if (!tempest && (m.id !== 'raucous-ritardando' || m.ending)) return null;
  if (blade) return { state: 'ready', key: '', verb: m.armed ? ARMED_TEXT[m.id] : '', note: m.armed ? FINALE_NOTE[m.id] : '', rows: bladeRows(gamepad) };
  if (broke) return { state: 'off', key: '', verb: tempest ? 'NO RAGE TO DODGE' : 'NO RAGE TO ANNIHILATE', note: 'ABUSE SOMEONE TO GET SOME', rows: [] };
  if (tempest) return { state: dodgeNow(world) ? 'hot' : 'ready', key: promptKey('avenge', gamepad), verb: 'DODGE', note: 'ANY TIME. A BLOW THAT MISSES COUNTS', rows: [] };
  return { state: 'ready', key: promptKey('abuse', gamepad), verb: 'ANNIHILATE', note: 'TAP: ONE CUT   HOLD: BLADE MODE', rows: [] };
}

// The lock-on marker: the locked enemy if it is alive, else null.
function lockMarkerData(world) {
  const id = world.player && world.player.lockId;
  if (id == null) return null;
  const e = (world.enemies || []).find((en) => en.id === id);
  return isAlive(e) ? { id: e.id, pos: e.pos, broken: openToAbuse(world, e), hp: e.hp, maxHp: e.maxHp } : null;
}

// Between waves: no living enemies and no wave running. The heal prompt shows then.
function isBetweenWaves(world) {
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
    // s until the finale opens, once the goal is met; 0 when it is not, or the finale is on.
    wait: !ending && goal > 0 && (motif.progress || 0) >= goal ? finaleIn(motif) : 0,
    ending,
    counterDamage: (motif.data && motif.data.counterDamage) || 0
  };
}

// The fraymotifs she can start now, one line each, with the button that starts it. Built motifs only. '' when none.
function readyList(world, gamepad) {
  const p = world.player;
  const lines = [];
  MOTIF_IDS.forEach((id, i) => {
    if (!MOTIFS[id]) return;
    const key = gamepad ? PAD_LABELS[i] : String(i + 1);
    lines.push(`${key}  ${MOTIF_NAMES[id] || id}${lacksHands(world, id) ? '  (NEEDS FREE HANDS)' : lacksRage(p, id) ? '  (NEEDS RAGE)' : ''}`);
  });
  if (!lines.length) return '';
  return [`HOLD ${promptKey('anthem', gamepad)} + ${gamepad ? 'A B X Y RB' : '1-5'}`, ...lines].join('\n');
}

// Plain-language fields for the heal prompt.
export function healView(world) {
  const rage = world.player.rage || 0;
  const cost = Math.min(rage, TUNING.rage.max);
  const missing = (world.player.maxHp || 0) - world.player.hp;
  const gain = Math.min(missing, (cost / TUNING.rage.max) * TUNING.rage.healPerRage * (world.player.maxHp || 0));
  return { rage, gain, show: isBetweenWaves(world) && rage > 0 && world.player.hp < world.player.maxHp };
}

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

  // Top left: Rage, then Anthem. Her health is the vial over her head (ui/vials.js), so there is no health bar here.
  const top = h('div', 'bk-top-left');
  q.guard = bar('bk-guard');
  q.guardFill = bar('bk-guard-fill');
  q.guard.append(q.guardFill);
  const rage = h('div', 'bk-rage');
  q.rageFill = bar('bk-rage-fill');
  q.rageLabel = h('span', 'bk-rage-label', 'RAGE');
  q.rageInv = h('span', 'bk-invuln', 'INVINCIBLE');
  // Shown while Rage fades (no hit for 10 s); hidden while invincible, as INVINCIBLE is.
  q.rageFade = h('span', 'bk-fade-tag', 'FADING');
  rage.append(q.rageFill, q.rageLabel, q.rageInv, q.rageFade);
  const anthem = h('div', 'bk-anthem');
  q.anthemFill = bar('bk-anthem-fill');
  q.anthemLabel = h('span', 'bk-anthem-label', 'ANTHEM');
  anthem.append(q.anthemFill, q.anthemLabel);
  // Beside the bar and out of the flow, so nothing moves when it grows.
  q.boost = h('div', 'bk-boost');
  q.boostDamage = h('div', 'bk-boost-damage', '');
  q.boostSpeed = h('div', 'bk-boost-speed', '');
  q.boost.append(q.boostDamage, q.boostSpeed);
  // the guard meter hangs under the bars, out of the flow, so nothing moves when it shows
  top.append(rage, anthem, q.boost, q.guard);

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
  // Arrows she can take (F, B on a pad). Shares the Abuse prompt's place: only one of them shows, Abuse wins.
  q.arrows = h('div', 'bk-prompt bk-arrows', '');
  q.heal = h('div', 'bk-prompt bk-heal', '');
  q.counter = h('div', 'bk-prompt bk-counter', '');
  // The cue: the key that does something new, with its verb (motifCue). Huge in the middle while new, small under it after.
  q.cue = h('div', 'bk-cue');
  q.cueMain = h('div', 'bk-cue-main');
  q.cueKey = h('span', 'bk-cue-key', '');
  q.cueVerb = h('span', 'bk-cue-verb', '');
  q.cueMain.append(q.cueKey, q.cueVerb);
  q.cueNote = h('div', 'bk-cue-note', '');
  q.cueRows = h('div', 'bk-cue-rows');
  q.cue.append(q.cueMain, q.cueNote, q.cueRows);
  q.lock = h('div', 'bk-lock');
  q.banner = h('div', 'bk-banner', '');
  q.toast = h('div', 'bk-toast', '');
  q.note = h('div', 'bk-quest-note');
  q.noteHead = h('div', 'bk-quest-note-head', '');
  q.noteName = h('div', 'bk-quest-note-name', '');
  q.note.append(q.noteHead, q.noteName);

  root.classList.add('bk-hud');
  // The health vials over heads: under every panel and prompt, so they sit right after the tint.
  q.vials = createVials(document);
  root.append(
    q.tint, q.vials.el, top, topRight, bottom, motif, q.callout, q.ready,
    q.abuse, q.arrows, q.heal, q.counter, q.cue, q.lock, q.banner, q.toast, q.note,
  );

  q.sylladex = createSylladexHud(root);
  q.grist = createGristHud(root);   // the grist she takes, in the corner

  let projector = null, headProjector = null;
  let usingGamepad = false;
  let bannerTime = 0, toastTime = 0, bannerPersist = false, prevDeath = false;
  let cueNewTime = 0;   // s the cue stays huge in the middle
  let calloutTime = 0, calloutLow = null;
  let noteTime = 0;
  const notes = [];   // quest step notices waiting to show: { head, name }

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

  // The next quest notice in the queue, or none (hidden).
  function nextNote() {
    const n = notes.shift();
    noteTime = n ? NOTE_SECONDS : 0;
    q.note.classList.toggle('bk-show', !!n);
    if (n) { q.noteHead.textContent = n.head; q.noteName.textContent = n.name; }
  }

  // Events become banners and toasts. Only the latest one wins.
  function readEvents(events, world) {
    for (const e of events || []) {
      // In Raucous Ritardando the cue says that her hands are full already, so it says it big.
      const inCue = e.type === 'locked' && e.why === 'hands' && world.motif?.id === 'raucous-ritardando' && !world.motif.ending;
      const card = inCue ? null : cardToast(e, world, usingGamepad);
      if (inCue) cueNewTime = 1.2;
      if (card) setToast(...card);
      switch (e.type) {
        case 'waveStart': setBanner(`WAVE ${e.n}`, 1.6); break;
        case 'waveClear': setBanner(`WAVE ${e.n} CLEARED`, 2.2); break;
        // the page's victory screen says it
        case 'gameWon': setBanner('', 0); setToast('', 0); break;
        case 'status':
          if (e.actorId === 0 && e.on && e.id === 'hex') setToast('HEXED: SLOW AND WEAK', 1.8);
          break;
        case 'motifStart':   // its name is render/motifFx.js's
          setBanner('', 0);
          if (CUE_MOTIFS.has(e.id)) cueNewTime = CUE_BIG_SECONDS;
          break;
        case 'noRage':
          if (e.why === 'motif') setToast(`${MOTIF_NAMES[e.id]} NEEDS SOME RAGE`.toUpperCase(), 1.2);
          else cueNewTime = 1.2;   // no Rage to Annihilate or to dodge: the cue says it already, so it says it big
          break;
        case 'dodge': {
          const m = world.motif;
          if (m && m.id === 'tempest-tonic' && !m.ending) setToast(m.progress < m.goal ? `DODGED  ${m.progress} / ${m.goal}` : 'DODGED', 0.8);
          break;
        }
        // The finale is open: the cue says what is left to do, big.
        case 'motifArmed': setToast('', 0); cueNewTime = FINALE_BIG_SECONDS; break;
        // The ending starts the ability: the prompt goes at once.
        case 'motifEnding': setToast('', 0); break;
        // motifEnd with success shows nothing extra: the motif's panel just closes.
        case 'anthemFull': setToast('ANTHEM READY', 1.6); break;
        case 'rageFull': setToast('RAGE FULL', 1.2); break;
        case 'cardStored': case 'cardThrown': setToast('', 0); break;   // her hands are free: no word about them any more
        case 'heal': setToast(`+${Math.round(e.amount)} HP`, 1); break;
        case 'combo': showCallout('COMBO', COMBO_NAMES[e.id] || e.id, 1.2, false); break;
        case 'link': showCallout('LINK', e.name || '', 1.8, true); break;
        case 'guardBreak': setToast(SHORT_MESSAGES[e.type], SHORT_SECONDS); break;
        case 'locked': if (e.why !== 'hands') setToast(MISSING[e.weapon] || '', 1); break;   // else cardToast says it
        default: break;
      }
    }
  }

  function update(world, events = [], dt = 0) {
    const p = world.player;
    readEvents(events, world);
    q.vials.update(world, dt);
    const rageFrac = Math.max(0, Math.min(1, (p.rage || 0) / TUNING.rage.max));
    // Rage that is fading: no flame, a dying bar, and the damage badge dimmed.
    const fade = rageFadeView(p);
    put(cache, 'rageFill', q.rageFill, (el, v) => { el.style.width = `${v * 100}%`; }, rageFrac);
    put(cache, 'rageFading', rage, (el, on) => { el.classList.toggle('bk-fading', on); }, fade.fading);
    put(cache, 'rageFlames', rage, (el, on) => { el.classList.toggle('bk-flames', on); }, fade.flames);
    put(cache, 'rageInv', rage, (el, on) => { el.classList.toggle('bk-invincible', on); }, !!p.invincible);
    const boost = rageBoost(p);
    put(cache, 'boostOn', q.boost, (el, on) => { el.classList.toggle('bk-show', on); }, boost.show);
    put(cache, 'boostFading', q.boost, (el, on) => { el.classList.toggle('bk-fading', on); }, fade.fading);
    put(cache, 'boostFull', q.boost, (el, on) => { el.classList.toggle('bk-full', on); }, boost.full);
    put(cache, 'boostDamage', q.boostDamage, (el, t) => { el.textContent = t; }, boost.damage);
    put(cache, 'boostSpeed', q.boostSpeed, (el, t) => { el.textContent = t; }, boost.speed);

    const anthemFrac = Math.max(0, Math.min(1, (p.anthem || 0) / 100));
    put(cache, 'anthemFill', q.anthemFill, (el, v) => { el.style.width = `${v * 100}%`; }, anthemFrac);
    put(cache, 'anthemFull', anthem, (el, on) => { el.classList.toggle('bk-full', on); }, anthemFrac >= 1);

    const waveNo = world.wave?.n ?? 0;
    put(cache, 'wave', q.wave, (el, t) => { el.textContent = waveNo ? `WAVE ${waveNo}` : 'SKAIA'; }, waveNo);
    const left = (world.enemies || []).filter(isAlive).length;
    put(cache, 'left', q.left, (el, t) => { el.textContent = left ? `${left} LEFT` : ''; }, left);

    // Weapons the running fraymotif has finished (data.done, a list of ids) get a stripe. Empty outside a motif.
    const doneIds = (world.motif && world.motif.data && world.motif.data.done) || [];
    q.deck.update(p.weapon, doneIds, p, WEAPON_ORDER.filter((id) => !ready(world, id)));

    // The guard meter under the Anthem bar: width only when it changes, flashing while it is down.
    const guard = guardView(p);
    put(cache, 'guardOn', q.guard, (el, on) => { el.classList.toggle('bk-show', on); }, guard.show);
    put(cache, 'guardFill', q.guardFill, (el, v) => { el.style.width = `${v * 100}%`; }, guard.frac);
    put(cache, 'guardLow', q.guard, (el, on) => { el.classList.toggle('bk-low', on); }, guard.low);
    put(cache, 'guardDown', q.guard, (el, on) => { el.classList.toggle('bk-down', on); }, guard.down);

    const mv = motifView(world.motif);
    // The callout sits under the fraymotif panel while that panel shows.
    if (calloutLow !== !!mv) { calloutLow = !!mv; q.callout.classList.toggle('bk-low', calloutLow); }
    const tempest = !!mv && mv.id === 'tempest-tonic';
    put(cache, 'tint', q.tint, (el, t) => { el.className = `bk-tint${t ? ` bk-${t}` : ''}`; },
      p.rageMode ? 'rage-on' : !tempest ? '' : mv.ending ? 'end' : 'on');
    // Anthem full and no motif running: the list of fraymotifs she can start.
    // An overlay, so nothing around it moves.
    const readyText = anthemFrac >= 1 && !world.motif && !world.wave?.won ? readyList(world, usingGamepad) : '';
    put(cache, 'ready', q.ready, (el, t) => { el.textContent = t; el.classList.toggle('bk-show', !!t); }, readyText);
    put(cache, 'motifOn', motif, (el, on) => { el.classList.toggle('bk-show', on); }, !!mv);
    if (mv) {
      put(cache, 'motifName', q.motifName, (el, t) => { el.textContent = t; }, mv.name);
      put(cache, 'motifTime', q.motifTime, (el, t) => { el.textContent = `${mv.seconds.toFixed(1)} s`; },
        mv.seconds.toFixed(1));
      put(cache, 'motifFill', q.motifFill, (el, v) => { el.style.width = `${v * 100}%`; }, mv.frac);
      const condText = mv.ending ? (p.rageMode ? 'RAGE MODE' : 'UNLEASHED')
        : mv.armed ? ARMED_TEXT[mv.id] || 'READY'
          : mv.wait > 0 ? `FINALE IN ${Math.ceil(mv.wait)} s`
            : `${Math.floor(mv.progress)} / ${mv.goal} ${GOAL_UNIT[mv.id] || ''}`;
      put(cache, 'motifCond', q.motifCond, (el, t) => { el.textContent = t; }, condText);
      put(cache, 'motifCondFill', q.motifCondFill, (el, v) => { el.style.width = `${v * 100}%`; }, mv.progressFrac);
      put(cache, 'motifFinale', motif, (el, on) => { el.classList.toggle('bk-finale', on); }, mv.armed && !mv.ending);
      put(cache, 'motifEnd', motif, (el, on) => { el.classList.toggle('bk-ending', on); }, mv.ending);
      const counterText = tempest ? `COUNTER ${Math.round(mv.counterDamage)}` : '';
      put(cache, 'motifCounter', q.motifCounter,
        (el, t) => { el.textContent = t; el.classList.toggle('bk-show', !!t); }, counterText);
    }

    const cueNow = motifCue(world, usingGamepad);
    // Not in a finale: there the cue names the one thing left to do (the Abuse itself, in Fury Fugue).
    const lastDeed = !!cueNow && !!world.motif.armed && cueNow.state !== 'off';
    const target = annihilating(world) || lastDeed ? null : abuseTarget(world);
    put(cache, 'abuse', q.abuse, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; },
      target ? `${promptKey('abuse', usingGamepad)}  ABUSE` : '');
    const arrowText = axeView(world, usingGamepad, !!target) || arrowsView(world, usingGamepad, !!target).text
      || cardPrompt(world, usingGamepad, !!target || world.motif?.id === 'raucous-ritardando');
    q.sylladex.update(world, events, dt);
    q.grist.update(events, dt);
    put(cache, 'arrows', q.arrows, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; }, arrowText);
    const cue = counterCue(world);
    put(cache, 'counter', q.counter, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; },
      cue === 'open' && cueNewTime <= 0 ? `${promptKey('light', usingGamepad)}  COUNTER` : '');   // the big cue is in its place
    const heal = healView(world);
    const healText = heal.show ? `HOLD ${promptKey('abuse', usingGamepad)} TO HEAL  +${Math.round(heal.gain)} HP` : '';
    put(cache, 'heal', q.heal, (el, t) => { el.textContent = t; el.style.display = t ? 'block' : 'none'; }, healText);

    // The cue. The new one stays huge until its time is up, or until the blade comes out or the motif ends.
    const bladeOut = !!(world.motif && world.motif.data && world.motif.data.blade);
    // The name's banner makes room for the blade.
    if (bladeOut && bannerTime > 0 && !bannerPersist && q.banner.textContent === MOTIF_NAMES[world.motif.id]) setBanner('', 0);
    put(cache, 'cueBlade', q.cue, (el, on) => { el.classList.toggle('is-blade', on); }, bladeOut);
    if (!cueNow || bladeOut) cueNewTime = 0;
    else if (cueNewTime > 0) cueNewTime -= dt;
    updateCue(cueNow);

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
    if (noteTime > 0) {
      noteTime -= dt;
      if (noteTime <= 0) nextNote();
    }
    const dead = p.state === 'dead';
    if (dead !== prevDeath) {
      prevDeath = dead;
      if (dead) setBanner('DEFEATED', 0, true); else setBanner('', 0);
    }
  }

  // The cue (motifCue): shown, hot, off and new as classes; the rows are rebuilt only when their text changes.
  function updateCue(c) {
    const rows = c ? c.rows : [];
    put(cache, 'cueOn', q.cue, (el, on) => { el.classList.toggle('bk-show', on); }, !!c);
    put(cache, 'cueHot', q.cue, (el, on) => { el.classList.toggle('is-hot', on); }, !!c && c.state === 'hot');
    put(cache, 'cueOff', q.cue, (el, on) => { el.classList.toggle('is-off', on); }, !!c && c.state === 'off');
    put(cache, 'cueNew', q.cue, (el, on) => { el.classList.toggle('is-new', on); }, cueNewTime > 0);
    put(cache, 'cueKey', q.cueKey, (el, t) => { el.textContent = t; el.style.display = t ? '' : 'none'; }, c ? c.key : '');
    put(cache, 'cueVerb', q.cueVerb, (el, t) => { el.textContent = t; }, c ? c.verb : '');
    put(cache, 'cueNote', q.cueNote, (el, t) => { el.textContent = t; }, c ? c.note : '');
    const rowsText = rows.map((r) => r.join('\t')).join('\n');
    put(cache, 'cueRows', q.cueRows, (el) => {
      el.replaceChildren(...rows.map(([key, text]) => {
        const row = h('span', 'bk-cue-row');
        row.append(h('span', 'bk-cue-cap', key), text);
        return row;
      }));
    }, rowsText);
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
    // A quest step is done: its notice shows after the ones waiting.
    // (Not cleared by reset: a step is not part of the fight.)
    questStep({ step, at, total }) {
      notes.push({ head: at === total ? 'QUEST COMPLETE' : `QUEST STEP DONE  ${at}/${total}`, name: step });
      if (noteTime <= 0) nextNote();
    },
    // The menu opens: the row would lie behind it, and what is done on the page would not show in it.
    hideRow() { q.sylladex.reset(); },
    // A new world: no banner or toast from the old one.
    reset() {
      put(cache, 'tint', q.tint, (el) => { el.className = 'bk-tint'; }, '');
      setBanner('', 0);
      setToast('', 0);
      q.vials.reset();
      q.sylladex.reset();
      q.grist.reset();
      calloutTime = 0;
      q.callout.classList.remove('bk-show');
      cueNewTime = 0;
      prevDeath = false;
    },
    // fn(pos) -> { x, y, visible } in root pixels. Supplied by the renderer.
    setProjector(fn) { projector = fn; },
    // fn(entity) -> { x, y, visible } in root pixels, for the vial over an entity's head. Set by main.js.
    setHeadProjector(fn) { headProjector = fn; },
    // Once per rendered frame, after the actors are drawn: positions only.
    place(world, dt) { q.vials.place(world, headProjector, dt); },
    setDevice(gamepad) { usingGamepad = !!gamepad; },
    dispose() { root.replaceChildren(); root.classList.remove('bk-hud'); }
  };
}
