// bindings.js: which button each control is bound to now. data/controls.js is the default; the player's changes live here.
// Pure: no DOM, so Node tests drive it directly. Module-level state, one game at a time.
import { CONTROLS } from '../data/controls.js';

const BY_ID = Object.fromEntries(CONTROLS.map((c) => [c.id, c]));

// Pad buttons a control may take: all but LT (6, weapons), Start (9), 10, and the anthem's D-pad left (14).
const PAD_BINDABLE = new Set([0, 1, 2, 3, 4, 5, 7, 8, 11, 12, 13, 15]);
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'Left stick click', 'Right stick click',
  'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const KEY_NAMES = {
  Space: 'Space', Tab: 'Tab', Enter: 'Enter', ShiftLeft: 'Shift', Escape: 'Esc',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';',
  Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\'
};
const MOUSE_NAMES = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5' };
const BINDABLE_KEYS = new Set(['Space', 'Tab', 'Enter', 'ShiftLeft', 'Digit8', 'Digit9', 'Digit0', 'ArrowUp', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'Backquote', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma',
  'Period', 'Slash', 'Backslash']);

let keys = {};   // control id -> [codes], one per slot
let pads = {};   // control id -> pad button index (undefined: none)
const listeners = new Set();

function fresh() {
  const k = {}, p = {};
  for (const c of CONTROLS) { k[c.id] = (c.keys || []).slice(); p[c.id] = c.pad; }
  return { keys: k, pads: p };
}
function setAll(next) { keys = next.keys; pads = next.pads; }
function changed() { for (const fn of [...listeners]) fn(); }

const fixedKey = (c) => c.fixed === true;
const fixedPad = (c) => c.fixed === true || c.fixed === 'pad';
const normal = (code) => (code === 'ShiftRight' ? 'ShiftLeft' : code);
const presses = (c) => (c.press ? c.press.slice() : [c.id]);

// Which key codes may be bound to a control. Escape, F-keys, Digits 1-7, Ctrl, Meta, Alt and CapsLock may not.
export function isBindableCode(code) {
  if (typeof code !== 'string') return false;
  return /^Key[A-Z]$/.test(code) || /^Numpad[0-9]$/.test(code) || /^Mouse[0-4]$/.test(code) || BINDABLE_KEYS.has(code);
}
export function isBindablePad(index) { return PAD_BINDABLE.has(index); }

// The control that holds a code, and its slot.
function findKey(code, exceptId, exceptSlot) {
  for (const id of Object.keys(keys)) {
    const slot = keys[id].indexOf(code);
    if (slot >= 0 && !(id === exceptId && slot === exceptSlot)) return { id, slot };
  }
  return null;
}
function controlFor(code) {
  const id = Object.keys(keys).find((k) => keys[k].includes(code));
  return id ? BY_ID[id] : null;
}

export function keysOf(id) { return (keys[id] || []).slice(); }
export function padOf(id) { return pads[id]; }

// Button names a key or mouse code presses. Moves give none (see moveFor).
export function pressesFor(code) {
  const c = controlFor(normal(code));
  return c && !c.move ? presses(c) : [];
}
export function moveFor(code) {
  const c = controlFor(normal(code));
  return c && c.move ? [c.move[0], c.move[1]] : null;
}
export function padPresses(index) {
  const id = Object.keys(pads).find((k) => pads[k] === index);
  return id && !BY_ID[id].move ? presses(BY_ID[id]) : [];
}

// Puts a key on a slot of a control. If another slot has it, the two swap.
export function rebind(id, slot, code) {
  const c = BY_ID[id];
  if (!c || !Number.isInteger(slot) || slot < 0 || slot >= keys[id].length) return { ok: false };
  if (!isBindableCode(code) || fixedKey(c)) return { ok: false };
  const hit = findKey(code, id, slot);
  if (hit && fixedKey(BY_ID[hit.id])) return { ok: false };
  const old = keys[id][slot];
  keys[id][slot] = code;
  if (hit) keys[hit.id][hit.slot] = old;
  changed();
  return { ok: true, swapped: hit && hit.id !== id ? hit.id : null };
}

// Puts a controller button on a control. If another control has it, the two swap. Move directions have no button to change.
export function rebindPad(id, index) {
  const c = BY_ID[id];
  if (!c || c.move || fixedPad(c) || !isBindablePad(index)) return { ok: false };
  const hitId = Object.keys(pads).find((k) => k !== id && pads[k] === index) || null;
  if (hitId && fixedPad(BY_ID[hitId])) return { ok: false };
  const old = pads[id];
  pads[id] = index;
  if (hitId) pads[hitId] = old;
  changed();
  return { ok: true, swapped: hitId };
}

export function resetBindings() {
  setAll(fresh());
  changed();
}

export function isDefault() {
  const d = fresh();
  return CONTROLS.every((c) => keys[c.id].join() === d.keys[c.id].join() && pads[c.id] === d.pads[c.id]);
}

// Only what differs from the table. Plain JSON.
export function savedBindings() {
  const d = fresh(), out = { keys: {}, pad: {} };
  for (const c of CONTROLS) {
    if (keys[c.id].join() !== d.keys[c.id].join()) out.keys[c.id] = keys[c.id].slice();
    if (pads[c.id] !== d.pads[c.id]) out.pad[c.id] = pads[c.id];
  }
  return out;
}

// Applies a saved set. Unknown ids, wrong slots, codes that may not be bound and fixed controls are skipped. A set that
// leaves a key or a button on two controls is dropped whole. Returns true when the saved set was kept.
export function loadBindings(saved) {
  const next = fresh();
  let kept = true;
  const sk = saved && typeof saved.keys === 'object' && saved.keys ? saved.keys : {};
  const sp = saved && typeof saved.pad === 'object' && saved.pad ? saved.pad : {};
  for (const id of Object.keys(sk)) {
    const c = BY_ID[id], arr = sk[id];
    if (!c || fixedKey(c) || !Array.isArray(arr)) continue;
    arr.forEach((code, slot) => {
      if (slot < next.keys[id].length && isBindableCode(code)) next.keys[id][slot] = code;
    });
  }
  for (const id of Object.keys(sp)) {
    const c = BY_ID[id], index = sp[id];
    if (!c || c.move || fixedPad(c) || !isBindablePad(index)) continue;
    next.pads[id] = index;
  }
  const codes = CONTROLS.flatMap((c) => next.keys[c.id]);
  const padIndexes = CONTROLS.map((c) => next.pads[c.id]).filter((p) => p !== undefined);
  if (new Set(codes).size !== codes.length || new Set(padIndexes).size !== padIndexes.length) {
    setAll(fresh());
    kept = false;
  } else {
    setAll(next);
  }
  changed();
  return kept;
}

// Called after every change. Returns the function that stops it.
export function onBindings(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// The name of a key or mouse code, as the player reads it.
export function codeLabel(code) {
  if (!code) return '';
  if (MOUSE_NAMES[code]) return MOUSE_NAMES[code];
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(\d)$/.exec(code);
  if (m) return `Num ${m[1]}`;
  return KEY_NAMES[code] || code;
}
export function padLabel(index) {
  return PAD_NAMES[index] || '';
}

// The first key (or the controller button) of a control. A move direction with no button reads 'Stick'.
export function label(id, pad = false) {
  const c = BY_ID[id];
  if (!c) return '';
  if (pad) {
    if (pads[id] === undefined) return c.move ? 'Stick' : '';
    return padLabel(pads[id]);
  }
  return keys[id][0] ? codeLabel(keys[id][0]) : '';
}

// Replaces each {id} by the label of that control. Unknown ids stay as they are.
export function fill(text, pad = false) {
  return String(text).replace(/\{(\w+)\}/g, (m, id) => (BY_ID[id] ? label(id, pad) : m));
}

setAll(fresh());
