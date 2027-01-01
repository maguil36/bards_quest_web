// keyboard.js: keyboard and mouse input. The mapping functions are pure (no DOM) so Node can test them. What a key or
// button does comes from input/bindings.js (the controls table). Ctrl, Meta and Alt are never bound. Spec:
// docs/game-black-king-rework.md section 2.
import { TUNING } from '../data/tuning.js';
import { pressesFor, moveFor, keysOf, onBindings, isBindableCode } from './bindings.js';

const MENU_BUTTONS = ['pause', 'deck', 'controls', 'quests'];   // the only buttons a key presses in menu mode
// Keys the menu itself uses (move, choose, change page): there they never close it, whatever they are bound to.
const MENU_KEYS = /^(Enter|Space|Tab|Arrow\w+|Bracket\w+|Numpad[1-6])$/;
const CAPTURE_SWALLOW = 0.1;             // seconds after a captured mouse button is let go in which its click is eaten

// Which buttons a key code triggers. Digits 1-7 are weapons, 8 is her bare hands (while a weapon is missing); with the anthem held, 1-5 are fraymotifs instead.
// Returns [] for keys we do not bind.
export function keyButtons(code, anthemHeld = false) {
  const m = /^Digit([1-8])$/.exec(code);
  if (m) {
    const n = Number(m[1]);
    if (anthemHeld) return n <= 5 ? [`motif${n}`] : [];
    return [`weapon${n}`];
  }
  return pressesFor(code);
}

// Mouse buttons: 0 left, 1 middle, 2 right, 3 and 4 the side buttons. Whatever the table binds them to.
export function mouseButtons(button) {
  return pressesFor(`Mouse${button}`);
}

// Movement from the set of held move keys. x is right, y is forward, each -1..1.
export function moveFromKeys(codes) {
  const has = (c) => (codes.has ? codes.has(c) : codes.includes(c));
  const held = (id) => keysOf(id).some(has);
  const x = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
  const y = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0);
  return { x, y };
}

// Keys with a Ctrl, Meta or Alt modifier are left alone, so Ctrl+W still closes the tab.
export function isBindable(e) {
  return !(e.ctrlKey || e.metaKey || e.altKey);
}

// Keys the page must not use for scrolling or focus while the game runs.
const PAGE_KEYS = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Wheel notches. A trackpad sends many small deltas, so they add up until one notch's worth is reached. Each full
// notch swaps weapon once. Returns { steps, acc }: steps is signed (+1 = wheel down = next).
export const WHEEL_NOTCH = 100;
export function wheelSteps(acc, deltaY, deltaMode = 0) {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 100 : deltaY;
  let next = acc + px;
  // A change of direction starts the count again, so a flick back does not swap.
  if (Math.sign(px) !== Math.sign(acc) && acc !== 0) next = px;
  let steps = 0;
  while (next >= WHEEL_NOTCH) { steps++; next -= WHEEL_NOTCH; }
  while (next <= -WHEEL_NOTCH) { steps--; next += WHEEL_NOTCH; }
  return { steps, acc: next };
}

// Bind keyboard and mouse to an action state. `actions` comes from input.js (press, setHeld, setMove, clearHeld).
// Returns { takeMouseLook, capture, setUi, dispose }. Listeners go on window so keys work whatever has focus. `clock`
// returns seconds; it times the double-tap that starts a ninja run.
export function attachKeyboard(win, doc, canvas, actions, onDevice,
  clock = () => (globalThis.performance ? performance.now() : Date.now()) / 1000) {
  const moveCodes = new Set();
  const heldKeys = new Map(); // code -> buttons it holds
  let anthemHeld = false;
  let wheelAcc = 0;
  let lookX = 0, lookY = 0;
  const lastMoveDown = {};   // move key code -> clock time of its last press
  let ninjaOn = false;       // a double-tapped move key starts a ninja run, held while move keys stay down
  let menu = false;          // menu mode: only the pause and deck buttons respond (setUi)
  let capturing = null;      // the fn of a capture waiting for the next key or button
  let captureBox = null;     // the element a mouse button must be pressed on to count; elsewhere it cancels (null: anywhere)
  let swallowKey = null;     // key whose key-up is eaten after a capture took its key-down
  // until this clock time, a click, auxclick or contextmenu is eaten after a captured mouse button
  let swallowUntil = 0;
  let shiftHidden = true;   // no key event of Shift has come yet: this browser may hide it

  const syncMove = () => actions.setMove(moveFromKeys(moveCodes));
  const syncNinja = () => {
    if (!moveCodes.size) ninjaOn = false;
    actions.setHeld('ninja', 'keys', ninjaOn);
  };
  const isAnthemKey = (code) => keysOf('anthem').includes(code);

  // The guard follows the Shift key itself, not only its key-down: if focus was away while Shift went down (or was
  // held), the next key or mouse event over the game still says that it is down. A Mac sends no repeats for Shift. It
  // holds what ShiftLeft is bound to, unless that is a move direction (the key-down path does those).
  // LibreWolf, Tor and Firefox with privacy.resistFingerprinting send no key event for Shift, only shiftKey on mouse
  // events. So until a Shift key event comes, the first mouse event with shiftKey counts as the press, and key events
  // (their shiftKey is made up there) are not asked. Those browsers do send the letters: with Shift down a letter comes
  // as a capital, so shiftFromLetter reads Shift from that.
  let shiftSeen = false;
  const shiftKeyDown = () => heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
  const shiftButtons = () => (moveFor('ShiftLeft') ? [] : pressesFor('ShiftLeft'));
  const setShift = (down, e) => {
    if (down === shiftSeen) return;
    shiftSeen = down;
    for (const b of shiftButtons()) {
      if (down && shiftHidden && !menu && isBindable(e)) actions.press(b);
      actions.setHeld(b, 'shift', down);
    }
  };
  const syncShift = (e, mouse = false) => {
    if (shiftHidden && !mouse) return;
    setShift(!!e.shiftKey && !shiftKeyDown(), e);
  };
  let upper = null;   // whether the last letter came as a capital (hidden Shift only)
  // Where Shift is hidden a letter gives it away: held, its repeats turn from w to W. Only a change counts, so Caps
  // Lock is no Shift. Not in the menu and not during a capture.
  const shiftFromLetter = (e) => {
    if (menu || capturing || !shiftHidden || !/^Key[A-Z]$/.test(e.code)) return;
    if ((e.key || '').length !== 1 || e.getModifierState?.('CapsLock')) return;
    const was = upper;
    upper = e.key !== e.key.toLowerCase();
    if (was !== null && was !== upper) setShift(upper, e);
  };

  // Starts what a key or mouse button does. Moves, the double-tap that starts a ninja run, and the held buttons included.
  const pressCode = (code, repeat, kind) => {
    if (moveFor(code)) {
      if (!repeat) {
        const now = clock();
        const prev = lastMoveDown[code];
        lastMoveDown[code] = now;
        if (prev !== undefined && now - prev < TUNING.input.doubleTap) { ninjaOn = true; actions.press('ninja'); }
      }
      moveCodes.add(code);
      syncMove();
      syncNinja();
      onDevice(kind);
      return;
    }
    if (repeat) return; // key repeat keeps a held button held but does not press it again
    if (isAnthemKey(code)) anthemHeld = true;
    const buttons = keyButtons(code, anthemHeld);
    if (!buttons.length) return;
    onDevice(kind);
    if (heldKeys.has(code)) return;
    heldKeys.set(code, buttons);
    for (const b of buttons) { actions.press(b); actions.setHeld(b, `key:${code}`, true); }
  };

  // Lets go of what a key or mouse button held.
  const releaseCode = (code) => {
    if (moveCodes.delete(code)) { syncMove(); syncNinja(); }
    if (isAnthemKey(code)) anthemHeld = false;
    const buttons = heldKeys.get(code);
    if (buttons) {
      heldKeys.delete(code);
      for (const b of buttons) actions.setHeld(b, `key:${code}`, false);
    }
  };

  // Capture: a key or mouse button that may be bound goes to the waiting fn and nothing else. Escape gives null.
  // Returns true when the key-down was taken.
  const takeKey = (e) => {
    if (e.code !== 'Escape' && !(isBindable(e) && isBindableCode(e.code))) return false;
    // A repeat of a key held since before (the Enter that chose the cap) is not the answer.
    if (e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return true; }
    const fn = capturing;
    capturing = null;
    e.preventDefault(); e.stopImmediatePropagation();
    swallowKey = e.code;
    fn(e.code === 'Escape' ? null : { code: e.code });
    return true;
  };

  const onKeyDown = (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftHidden = false;
    swallowKey = null;
    if (capturing && takeKey(e)) return;
    if (menu) {
      onDevice('keyboard');
      if (isBindable(e) && !e.repeat && !MENU_KEYS.test(e.code)) {
        for (const b of pressesFor(e.code)) if (MENU_BUTTONS.includes(b)) actions.press(b);
      }
      return;
    }
    if (!isBindable(e)) return;
    shiftFromLetter(e);
    if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') syncShift(e);
    if (PAGE_KEYS.has(e.code) || moveFor(e.code) || keyButtons(e.code, anthemHeld).length) e.preventDefault();
    pressCode(e.code, e.repeat, 'keyboard');
    syncShift(e);
  };

  const onKeyUp = (e) => {
    if (swallowKey === e.code) {
      swallowKey = null;
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    releaseCode(e.code);
    if (shiftSeen) syncShift(e);
    shiftFromLetter(e);
  };

  const onMouseDown = (e) => {
    if (menu) return;
    onDevice('keyboard');
    syncShift(e, true);
    if (e.button === 1) e.preventDefault();
    const code = `Mouse${e.button}`;
    if (heldKeys.has(code)) releaseCode(code); // a lost mouse-up: this press starts again
    pressCode(code, false, 'keyboard');
  };
  const onMouseUp = (e) => {
    if (swallowUntil === Infinity) swallowUntil = clock() + CAPTURE_SWALLOW;
    releaseCode(`Mouse${e.button}`);
  };
  // Window, capture phase: a captured mouse button never reaches the page, and its click is eaten, however long it is held.
  const onCaptureMouse = (e) => {
    swallowUntil = 0;
    if (!capturing || !isBindableCode(`Mouse${e.button}`)) return;
    const fn = capturing;
    capturing = null;
    if (captureBox && !captureBox.contains(e.target)) { fn(null); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    swallowUntil = Infinity;
    fn({ code: `Mouse${e.button}` });
  };
  const onSwallow = (e) => {
    if (clock() >= swallowUntil) return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  const onWheel = (e) => {
    if (menu) return;
    e.preventDefault();
    const r = wheelSteps(wheelAcc, e.deltaY, e.deltaMode);
    wheelAcc = r.acc;
    onDevice('keyboard');
    for (let i = 0; i < Math.abs(r.steps); i++) actions.press(r.steps > 0 ? 'weaponNext' : 'weaponPrev');
  };
  const onMouseMove = (e) => {
    syncShift(e, true);
    if (doc.pointerLockElement !== canvas) return;
    lookX += e.movementX || 0;
    lookY += e.movementY || 0;
  };
  const onContext = (e) => e.preventDefault();

  // Drops everything held. Used when focus is lost and when the bindings change (a held key may now mean something else).
  const dropHeld = () => {
    moveCodes.clear();
    syncMove();
    ninjaOn = false;
    syncNinja();
    for (const [code, buttons] of heldKeys) for (const b of buttons) actions.setHeld(b, `key:${code}`, false);
    heldKeys.clear();
    shiftSeen = false;
    anthemHeld = false;
    actions.clearHeld();
  };
  const onBlur = () => dropHeld();

  const offBindings = onBindings(dropHeld);

  win.addEventListener('keydown', onKeyDown, { capture: true });
  win.addEventListener('keyup', onKeyUp, { capture: true });
  win.addEventListener('mousedown', onCaptureMouse, { capture: true });
  for (const type of ['click', 'auxclick', 'contextmenu']) win.addEventListener(type, onSwallow, { capture: true });
  win.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  win.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  win.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', onContext);

  return {
    // Mouse look since the last call, in pixels. The caller scales it.
    takeMouseLook() {
      const r = { x: lookX, y: lookY };
      lookX = 0; lookY = 0;
      return r;
    },
    // fn({ code }) for the next key or mouse button that may be bound, or fn(null) for Escape. Returns a cancel that
    // is silent. A second capture cancels the first with fn(null). box: see captureBox.
    capture(fn, box = null) {
      if (capturing) { const prev = capturing; capturing = null; prev(null); }
      capturing = fn;
      captureBox = box;
      return () => { if (capturing === fn) capturing = null; };
    },
    // Menu mode: key-down presses only the pause and deck buttons for their keys. Key-up is still handled.
    setUi(on) {
      menu = !!on;
    },
    dispose() {
      offBindings();
      win.removeEventListener('keydown', onKeyDown, { capture: true });
      win.removeEventListener('keyup', onKeyUp, { capture: true });
      win.removeEventListener('mousedown', onCaptureMouse, { capture: true });
      for (const type of ['click', 'auxclick', 'contextmenu']) win.removeEventListener(type, onSwallow, { capture: true });
      win.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      win.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      win.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('contextmenu', onContext);
    }
  };
}
