// keyboard.js: keyboard and mouse bindings. The mapping functions are pure (no DOM) so Node can test them.
// Spec: docs/game-black-king-rework.md section 2. Ctrl, Meta and Alt are never bound.
import { TUNING } from '../data/tuning.js';

export const MOVE_KEYS = { KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right' };

// Key code -> buttons it presses. Digits 1-7 are weapons; with R held, 1-5 are fraymotifs instead.
const KEY_BUTTONS = {
  Space: ['jump'], KeyI: ['deck'], ShiftLeft: ['avenge'], ShiftRight: ['avenge'],
  KeyF: ['abuse', 'heal'], KeyE: ['antagonize'], KeyX: ['extend'], KeyV: ['invincible'],
  Tab: ['lock'], Escape: ['pause'], KeyR: ['anthem'],
  Digit1: ['weapon1'], Digit2: ['weapon2'], Digit3: ['weapon3'], Digit4: ['weapon4'],
  Digit5: ['weapon5'], Digit6: ['weapon6'], Digit7: ['weapon7']
};

// Which buttons a key code triggers. anthemHeld is true while R is down.
// Returns [] for keys we do not bind.
export function keyButtons(code, anthemHeld = false) {
  const m = /^Digit([1-7])$/.exec(code);
  if (m) {
    const n = Number(m[1]);
    if (anthemHeld) return n <= 5 ? [`motif${n}`] : [];
    return [`weapon${n}`];
  }
  return KEY_BUTTONS[code] ? KEY_BUTTONS[code].slice() : [];
}

// Mouse buttons: 0 left = light, 1 middle = lock on, 2 right = heavy.
export function mouseButtons(button) {
  if (button === 0) return ['light'];
  if (button === 2) return ['heavy'];
  if (button === 1) return ['lock'];
  return [];
}

// Movement from the set of held move keys. x is right, y is forward, each -1..1.
export function moveFromKeys(codes) {
  const has = (c) => (codes.has ? codes.has(c) : codes.includes(c));
  const x = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0);
  const y = (has('KeyW') ? 1 : 0) - (has('KeyS') ? 1 : 0);
  return { x, y };
}

// Keys with a Ctrl, Meta or Alt modifier are left alone, so Ctrl+W still closes the tab.
export function isBindable(e) {
  return !(e.ctrlKey || e.metaKey || e.altKey);
}

// Keys the page must not use for scrolling or focus while the game runs.
export const PAGE_KEYS = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Wheel notches. A trackpad sends many small deltas, so they add up until one notch's worth is reached.
// Each full notch swaps weapon once. Returns { steps, acc }: steps is signed (+1 = wheel down = next).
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

// Bind keyboard and mouse to an action state. `actions` comes from input.js (press, setHeld, setMove).
// Returns a dispose function. Listeners go on window so keys work whatever has focus.
// `clock` returns seconds; it times the double-tap that starts a ninja run.
export function attachKeyboard(win, doc, canvas, actions, onDevice, clock = () => (globalThis.performance ? performance.now() : Date.now()) / 1000) {
  const moveCodes = new Set();
  const heldKeys = new Map(); // code -> buttons it holds
  let anthemHeld = false;
  let wheelAcc = 0;
  let lookX = 0, lookY = 0;
  const lastMoveDown = {};   // move key code -> clock time of its last press
  let ninjaOn = false;       // a double-tapped move key starts a ninja run, held while move keys stay down

  const syncMove = () => actions.setMove(moveFromKeys(moveCodes));
  const syncNinja = () => {
    if (!moveCodes.size) ninjaOn = false;
    actions.setHeld('ninja', 'keys', ninjaOn);
  };

  // The guard follows the Shift key itself, not only its key-down: if focus was away while Shift went down (or was held),
  // the next key or mouse event over the game still says that it is down. A Mac sends no repeats for Shift.
  let shiftSeen = false;
  const shiftKeyDown = () => heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
  const syncShift = (e) => {
    const down = !!e.shiftKey && !shiftKeyDown();
    if (down === shiftSeen) return;
    shiftSeen = down;
    actions.setHeld('avenge', 'shift', down);
  };

  const onKeyDown = (e) => {
    if (!isBindable(e)) return;
    if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') syncShift(e);
    if (PAGE_KEYS.has(e.code)) e.preventDefault();
    if (MOVE_KEYS[e.code]) {
      if (!e.repeat) {
        const now = clock();
        const prev = lastMoveDown[e.code];
        lastMoveDown[e.code] = now;
        if (prev !== undefined && now - prev < TUNING.input.doubleTap) { ninjaOn = true; actions.press('ninja'); }
      }
      moveCodes.add(e.code); syncMove(); syncNinja(); onDevice('keyboard');
      return;
    }
    if (e.repeat) return; // key repeat keeps a held button held but does not press it again
    if (e.code === 'KeyR') anthemHeld = true;
    const buttons = keyButtons(e.code, anthemHeld);
    if (!buttons.length) return;
    onDevice('keyboard');
    if (heldKeys.has(e.code)) return;
    heldKeys.set(e.code, buttons);
    for (const b of buttons) { actions.press(b); actions.setHeld(b, `key:${e.code}`, true); }
    syncShift(e);
  };

  const onKeyUp = (e) => {
    if (MOVE_KEYS[e.code]) { moveCodes.delete(e.code); syncMove(); syncNinja(); }
    if (e.code === 'KeyR') anthemHeld = false;
    const buttons = heldKeys.get(e.code);
    if (buttons) {
      heldKeys.delete(e.code);
      for (const b of buttons) actions.setHeld(b, `key:${e.code}`, false);
    }
    if (shiftSeen) syncShift(e);
  };

  const onMouseDown = (e) => {
    onDevice('keyboard');
    syncShift(e);
    if (e.button === 1) e.preventDefault();
    const buttons = mouseButtons(e.button);
    for (const b of buttons) { actions.press(b); actions.setHeld(b, `mouse:${e.button}`, true); }
  };
  const onMouseUp = (e) => {
    for (const b of mouseButtons(e.button)) actions.setHeld(b, `mouse:${e.button}`, false);
  };
  const onWheel = (e) => {
    e.preventDefault();
    const r = wheelSteps(wheelAcc, e.deltaY, e.deltaMode);
    wheelAcc = r.acc;
    onDevice('keyboard');
    for (let i = 0; i < Math.abs(r.steps); i++) actions.press(r.steps > 0 ? 'weaponNext' : 'weaponPrev');
  };
  const onMouseMove = (e) => {
    syncShift(e);
    if (doc.pointerLockElement !== canvas) return;
    lookX += e.movementX || 0;
    lookY += e.movementY || 0;
  };
  const onContext = (e) => e.preventDefault();

  // Losing focus means the key-up never arrives. Drop everything that is held.
  const onBlur = () => {
    moveCodes.clear(); syncMove(); ninjaOn = false; syncNinja();
    for (const [code, buttons] of heldKeys) for (const b of buttons) actions.setHeld(b, `key:${code}`, false);
    heldKeys.clear();
    shiftSeen = false;
    anthemHeld = false;
    actions.clearHeld();
  };

  win.addEventListener('keydown', onKeyDown, { capture: true });
  win.addEventListener('keyup', onKeyUp, { capture: true });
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
    dispose() {
      win.removeEventListener('keydown', onKeyDown, { capture: true });
      win.removeEventListener('keyup', onKeyUp, { capture: true });
      win.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      win.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      win.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('contextmenu', onContext);
    }
  };
}
