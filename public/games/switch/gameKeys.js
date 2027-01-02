// gameKeys.js: the player's keys. The table of controls (the Controls page reads it), the saved set (switchControls) and
// the translation that makes the game see its own keys: the game reads fixed key codes in about 25 places, so the player's
// key is turned into the table's key before any other listener sees it. This file must be the FIRST module script in
// index.html, so its window capture listeners run before every other one. It loads in Node too (the map tools import it).
import { createBindings } from '../shared/bindings.js';

export const CONTROL_GROUPS = [
  { id: 'move', name: 'Move' },
  { id: 'act', name: 'Act' },
  { id: 'windows', name: 'Windows' }
];

// One row per control. `keys` are the table's keys: the game's own codes, which it reads everywhere.
export const CONTROLS = [
  { id: 'up', group: 'move', row: 'Up', move: [0, -1], keys: ['KeyW', 'ArrowUp'] },
  { id: 'left', group: 'move', row: 'Left', move: [-1, 0], keys: ['KeyA', 'ArrowLeft'] },
  { id: 'down', group: 'move', row: 'Down', move: [0, 1], keys: ['KeyS', 'ArrowDown'] },
  { id: 'right', group: 'move', row: 'Right', move: [1, 0], keys: ['KeyD', 'ArrowRight'] },
  { id: 'run', group: 'move', row: 'Run (hold)', keys: ['ControlLeft', 'ShiftLeft'] },
  { id: 'interact', group: 'act', row: 'Talk, act, choose', keys: ['Space'] },
  { id: 'party', group: 'act', row: 'Switch character', keys: ['Tab'] },
  { id: 'alchemy', group: 'act', row: 'Alchemizer (Isabela)', keys: ['KeyG'] },
  { id: 'controls', group: 'windows', row: 'Controls', keys: ['KeyC'] },
  { id: 'stats', group: 'windows', row: 'Stats', keys: ['KeyE'] },
  { id: 'quests', group: 'windows', row: 'Quests', keys: ['KeyQ'] },
  { id: 'pause', group: 'windows', row: 'Settings, back', keys: ['Escape'], fixed: true }
];

// Things done with the keys rather than by one: a line each on the Controls page.
export const TRICKS = [
  { group: 'act', name: 'Abilities', keys: 'Click the map: Opal warps there, Isabela makes grist' },
  { group: 'windows', name: 'Stats pages', keys: '1 to 6, or [ and ]' }
];

// The Controls page on a touch screen: one row per on-screen button (touchControls.js). `label` is the button's text.
export const TOUCH_CONTROLS = [
  { id: 'move', group: 'move', row: 'Move', label: 'D-pad' },
  { id: 'run', group: 'move', row: 'Run (on or off)', label: 'Run' },
  { id: 'interact', group: 'act', row: 'Talk, act, choose', label: 'A' },
  { id: 'party', group: 'act', row: 'Switch character', label: 'Switch' },
  { id: 'alchemy', group: 'act', row: 'Alchemizer (Isabela)', label: 'Alchemy' },
  { id: 'stats', group: 'windows', row: 'Stats', label: 'Stats' },
  { id: 'quests', group: 'windows', row: 'Quests', label: 'Quests' },
  { id: 'pause', group: 'windows', row: 'Settings, back', label: 'B' }
];
export const TOUCH_TRICKS = [
  { group: 'act', name: 'Abilities', keys: 'Tap the map: Opal warps there, Isabela makes grist' },
  { group: 'windows', name: 'Stats pages', keys: 'Tap a tab' }
];

// Enter, Backquote and the brackets are taken by the menus and the stats pages. Ctrl is allowed for the run key.
export const keys = createBindings(CONTROLS, {
  allow: ['ControlLeft'],
  deny: ['Enter', 'Backquote', 'BracketLeft', 'BracketRight'],
  mouse: false
});
const bindings = keys;

const STORAGE_KEY = 'switchControls';
const HAS_STORAGE = typeof localStorage !== 'undefined';
const HAS_WINDOW = typeof window !== 'undefined';
// True on a phone or touch screen: touchControls.js put the sw-touch class on html. Then the texts name the on-screen buttons.
export const TOUCH = HAS_WINDOW && typeof document !== 'undefined' && document.documentElement.classList.contains('sw-touch');

function saveControls() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings.savedBindings())); } catch (_) { /* no storage: keep playing */ }
}
if (HAS_STORAGE) {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved) bindings.loadBindings(saved);
    } catch (_) { /* a broken saved set: the defaults stay */ }
    bindings.onBindings(saveControls);
}

// ---- Names in texts ----
const DEFAULT_KEYS = Object.fromEntries(CONTROLS.map((c) => [c.id, c.keys.slice()]));
const MOVE_IDS = ['up', 'left', 'down', 'right'];

// The moves as the player reads them: the arrows and WASD by default, else the first key of each move.
function moveText(upper) {
    if (MOVE_IDS.every((id) => bindings.keysOf(id).join() === DEFAULT_KEYS[id].join())) return 'Arrows or WASD';
    const names = MOVE_IDS.map((id) => bindings.keysOf(id)[0]).filter(Boolean).map((code) => bindings.codeLabel(code));
    const text = names.join(names.every((n) => n.length === 1) ? '' : ', ');
    return upper ? text.toUpperCase() : text;
}

// The on-screen button of each control (touchControls.js), for the touch screen.
const TOUCH_NAMES = { move: 'D-pad', up: '▲', down: '▼', left: '◀', right: '▶', run: 'Run', interact: 'A', party: 'Switch', alchemy: 'Alchemy', stats: 'Stats', quests: 'Quests', controls: 'Controls', pause: 'B' };

// Words that differ on a touch screen.
const WORDS = TOUCH
    ? { click: 'tap', Click: 'Tap', howToMove: '{move} moves. {run} turns running on and off.' }
    : { click: 'click', Click: 'Click', howToMove: '{move} move. Hold {run} to run.' };

function fillWith(text, upper) {
    const worded = String(text).replace(/\{(click|Click|howToMove)\}/g, (whole, word) => WORDS[word]);
    return worded.replace(/\{(\w+)\}/g, (whole, id) => {
        if (TOUCH && Object.hasOwn(TOUCH_NAMES, id)) return upper ? TOUCH_NAMES[id].toUpperCase() : TOUCH_NAMES[id];
        if (id === 'move') return moveText(upper);
        if (id === 'run') return bindings.keysOf('run').map((code) => bindings.codeLabel(code)).join(' or ');
        if (!CONTROLS.some((c) => c.id === id)) return whole;
        const code = bindings.keysOf(id)[0];
        if (!code) return '';
        const name = bindings.codeLabel(code);
        return upper ? name.toUpperCase() : name;
    });
}

// '{interact}' becomes 'SPACE' (the key's name in capitals), '{move}' 'Arrows or WASD', '{run}' 'Ctrl or Shift'. On a
// touch screen they are the on-screen buttons: 'A', 'D-PAD', 'RUN'. '{click}' is 'click' or 'tap'.
export function fill(text) { return fillWith(text, true); }
// The same, but 'Space' and 'Tab' as written in a sentence.
export function fillPlain(text) { return fillWith(text, false); }

// ---- The translation ----
// The game's own key value for a code, as KeyboardEvent.key reports it.
function keyValue(code) {
    if (/^Key[A-Z]$/.test(code)) return code[3].toLowerCase();
    if (/^Digit[0-9]$/.test(code)) return code[5];
    if (code === 'Space') return ' ';
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
    if (code === 'ControlLeft' || code === 'ControlRight') return 'Control';
    return code;
}

// Keys a range slider keeps for itself, and so does a text field (all keys).
const RANGE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Tab']);
function inTextField(target, code) {
    if (!target) return false;
    if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
    if (target.tagName === 'INPUT') return target.type !== 'range' || RANGE_KEYS.has(code);
    return false;
}

function stop(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
}

// The one thing this translation lets through in silence: a captured key's keyup (see captureKey).
let swallowUp = null;
// The key capture that waits (the Controls page), or null: { fn, box, onDown }.
let waiting = null;

// Ends the capture with fn(result). result: { code } or null (Escape, a click outside the box, or another capture).
function endCapture(result) {
    const cur = waiting;
    if (!cur) return;
    waiting = null;
    if (HAS_WINDOW) window.removeEventListener('mousedown', cur.onDown, true);
    cur.fn(result);
}

function captureKey(e) {
    stop(e);
    // A held key's repeats do not count; a meta or alt chord is not a key to bind.
    if (e.repeat || e.metaKey || e.altKey) return;
    swallowUp = e.code;
    if (e.code === 'Escape') return endCapture(null);
    const code = bindings.normal(e.code);
    if (bindings.isBindableCode(code)) return endCapture({ code });
    swallowUp = null;
}

// Turns the player's key into the table's key and sends that on to the game. A key whose control has moved away does nothing.
function translate(e) {
    if (inTextField(e.target, e.code)) return;
    if (e.metaKey || e.altKey) return;
    // A Ctrl chord is a browser shortcut while Ctrl is not the run key.
    if (e.ctrlKey && bindings.slotOf('ControlLeft') === null && e.code !== 'ControlLeft' && e.code !== 'ControlRight') return;
    const code = e.code;
    const at = bindings.slotOf(code);
    const to = at ? bindings.tableKey(at.id, at.slot) : null;
    if (to === bindings.normal(code)) return;
    if (!at && !bindings.inTable(code)) return;
    stop(e);
    if (!to) return;
    const sent = new KeyboardEvent(e.type, {
        key: keyValue(to), code: to, bubbles: true, cancelable: true,
        repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey
    });
    (e.target || document.body).dispatchEvent(sent);
}

function onKey(e) {
    // Touch buttons, debug tools and the events the translation itself sends are left alone.
    if (!e.isTrusted) return;
    if (e.type === 'keyup') {
        if (swallowUp === e.code) {
            swallowUp = null;
            stop(e);
            return;
        }
        translate(e);
        return;
    }
    if (waiting) {
        captureKey(e);
        return;
    }
    translate(e);
}

// Waits for the player's next key (the Controls page). fn({ code }) for a key, fn(null) for Escape or a click outside
// box. Returns cancel(), which stops the wait without calling fn.
export function capture(fn, box) {
    endCapture(null);
    const cur = { fn, box, onDown: null };
    cur.onDown = (e) => {
        if (!box || !box.contains(e.target)) endCapture(null);
    };
    waiting = cur;
    window.addEventListener('mousedown', cur.onDown, true);
    return () => {
        if (waiting !== cur) return;
        waiting = null;
        window.removeEventListener('mousedown', cur.onDown, true);
    };
}

if (HAS_WINDOW) {
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    // The classic scripts (battle text, map signs) draw their key names with these.
    window.swKeys = { fill, fillPlain, touch: TOUCH };
}

export default bindings;
