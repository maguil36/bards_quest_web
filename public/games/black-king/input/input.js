// input.js: turns keyboard, mouse and controller into one input object per sim step. Contract:
// docs/game-black-king-contracts.md ("Input"). Call sample() once per sim step, not once per frame.
import { attachKeyboard } from './keyboard.js';
import { readPad, readPadMenu, createPadMemory, createPadMenuMemory, readFirstPad, padDown, markPadDown } from './gamepad.js';
import { onBindings, isBindablePad } from './bindings.js';

const MOUSE_SENSITIVITY = 0.0025; // radians per pixel of mouse movement
const PAD_LOOK_SPEED = 2.8; // radians per second at full right stick
// Blade mode (Raucous Ritardando) swaps the devices: the mouse draws the blade, the move keys turn the view.
const BLADE_PIXELS = 110;   // mouse movement from the middle to the rim of the blade stick
const BLADE_LOOK_SPEED = 2.2; // radians a second the move keys turn the view in blade mode

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

// The press and hold bookkeeping. Pure: no DOM, so tests drive it directly.
// press(name): the next sample reports `pressed[name]` once, however many samples follow.
// setHeld(name, source, down): a button is held while any source holds it.
export function createActionState() {
  let pending = {};
  const sources = {};
  let move = { x: 0, y: 0 };
  return {
    get move() { return move; },
    press(name) { pending[name] = true; },
    // Drops the presses not yet sampled (the menu mode changed).
    dropPressed() { pending = {}; },
    setHeld(name, source, down) {
      const set = sources[name] || (sources[name] = new Set());
      if (down) set.add(source); else set.delete(source);
    },
    setMove(m) { move = { x: m.x, y: m.y }; },
    clearHeld() { for (const k of Object.keys(sources)) sources[k].clear(); },
    // Builds the step object. look is the camera forward, so move is camera-relative.
    sample(cameraForward, extraMove = { x: 0, y: 0 }) {
      const pressed = pending;
      pending = {};
      const held = {};
      for (const k of Object.keys(sources)) if (sources[k].size) held[k] = true;
      const f = cameraForward || { x: 0, y: 0, z: -1 };
      const len = Math.hypot(f.x, f.y, f.z) || 1;
      const x = clamp1(move.x + extraMove.x);
      const y = clamp1(move.y + extraMove.y);
      return {
        move: { x, y },
        look: { x: f.x / len, y: f.y / len, z: f.z / len },
        pressed,
        held
      };
    }
  };
}

export function createInput(canvas, win = globalThis.window, doc = globalThis.document, nav = globalThis.navigator) {
  const actions = createActionState();
  const pad = createPadMemory();
  let usingGamepad = false;
  let padLook = { x: 0, y: 0 };
  let padMove = { x: 0, y: 0 };
  let blade = false;                      // blade mode on (set by main.js each frame)
  let bladeStick = { x: 0, y: 0 };        // the mouse's blade stick, x right, y up, length at most 1
  let running = { x: 0, y: 0 };           // the way she was already going when the blade came out: that is not a look
  let lastLookTime = nowSec();
  const padHeldNames = new Set();
  const padClock = { t: 0 };
  let menuOn = false;
  let menuJustEnded = false;
  let menuMem = createPadMenuMemory();
  let current = null;   // the capture waiting now: { finish }
  let padCap = null;    // while a capture waits for a controller button: { check(snap) }
  // The device in use, told to the listener at once: a list for the new device is up before the press that brought it
  // moves in it.
  let deviceChanged = () => {};
  const onDevice = (kind) => {
    if (usingGamepad === (kind === 'pad')) return;
    usingGamepad = !usingGamepad;
    deviceChanged(usingGamepad);
  };

  const kb = attachKeyboard(win, doc, canvas, actions, onDevice);

  // A binding changed: a button held now may mean something else, so nothing stays held.
  const offBindings = onBindings(() => {
    for (const n of padHeldNames) actions.setHeld(n, 'pad', false);
    padHeldNames.clear();
    for (const k of Object.keys(pad.heldBy)) pad.heldBy[k] = [];
  });

  // True when a controller button that may be bound went down (since the capture began) and the capture took it.
  function padCaptureCheck(snap, seen) {
    const down = padDown(snap);
    for (let i = 0; i < 16; i++) {
      if (!down[i]) { seen.delete(i); continue; }
      if (seen.has(i) || !isBindablePad(i)) continue;
      padCap.take(i);
      return true;
    }
    return false;
  }

  function pollPad() {
    const snap = readFirstPad(nav);
    if (!snap) {
      // Controller gone: release whatever it held and forget its state.
      for (const n of padHeldNames) actions.setHeld(n, 'pad', false);
      padHeldNames.clear();
      Object.assign(pad, createPadMemory());
      padLook = { x: 0, y: 0 }; padMove = { x: 0, y: 0 };
      return;
    }
    padClock.t = nowSec();
    if (menuOn) {
      const r = readPadMenu(snap, menuMem, padClock.t);
      if (padCap && padCaptureCheck(snap, padCap.seen)) return;
      for (const n of r.pressed) actions.press(n);
      padLook = { x: 0, y: 0 }; padMove = { x: 0, y: 0 };
      if (r.active) onDevice('pad');
      return;
    }
    if (menuJustEnded) { menuJustEnded = false; markPadDown(snap, pad); }
    const r = readPad(snap, pad, padClock.t);
    if (padCap && padCaptureCheck(snap, padCap.seen)) return;
    for (const n of r.pressed) actions.press(n);
    const nowHeld = new Set(r.held);
    for (const n of padHeldNames) if (!nowHeld.has(n)) { actions.setHeld(n, 'pad', false); padHeldNames.delete(n); }
    for (const n of nowHeld) if (!padHeldNames.has(n)) { actions.setHeld(n, 'pad', true); padHeldNames.add(n); }
    padLook = r.look;
    padMove = r.move;
    if (r.active) onDevice('pad');
  }

  return {
    // One input object for one sim step. cameraForward is the camera's world forward vector.
    sample(cameraForward) {
      pollPad();
      const s = actions.sample(cameraForward, padMove);
      // The blade stick: the pad's right stick with a pad, else the mouse's. Zero outside blade mode.
      if (!blade) s.blade = { x: 0, y: 0 };
      else if (usingGamepad) s.blade = { x: padLook.x, y: padLook.y };
      else s.blade = { ...bladeStick };
      return s;
    },
    // Camera turn since the last call: x is yaw (positive = turn right), y is pitch (positive = look up), in radians.
    lookDelta() {
      const t = nowSec();
      const dt = Math.min(0.1, Math.max(0, t - lastLookTime));
      lastLookTime = t;
      const m = kb.takeMouseLook();
      const locked = doc && doc.pointerLockElement === canvas;
      if (blade) {
        // The mouse draws the blade stick (taken every call, so the movement never piles up), and the move keys
        // and left stick turn the view.
        if (locked) {
          bladeStick.x += m.x / BLADE_PIXELS;
          bladeStick.y -= m.y / BLADE_PIXELS;
          const n = Math.hypot(bladeStick.x, bladeStick.y);
          if (n > 1) { bladeStick.x /= n; bladeStick.y /= n; }
        }
        const want = { x: clamp1(actions.move.x + padMove.x), y: clamp1(actions.move.y + padMove.y) };
        for (const axis of ['x', 'y']) {
          if (want[axis] * running[axis] <= 0) running[axis] = 0;   // let go, or turned round: from here on it counts
          else want[axis] = 0;
        }
        return { x: want.x * BLADE_LOOK_SPEED * dt, y: want.y * BLADE_LOOK_SPEED * dt };
      }
      const mx = locked ? m.x * MOUSE_SENSITIVITY : 0;
      const my = locked ? -m.y * MOUSE_SENSITIVITY : 0;
      return { x: mx + padLook.x * PAD_LOOK_SPEED * dt, y: my + padLook.y * PAD_LOOK_SPEED * dt };
    },
    // Blade mode on or off. Turning it on or off puts the mouse's blade stick back to the middle.
    setBlade(on) {
      on = !!on;
      if (on === blade) return;
      blade = on;
      bladeStick = { x: 0, y: 0 };
      running = { x: actions.move.x + padMove.x, y: actions.move.y + padMove.y };
    },
    get usingGamepad() { return usingGamepad; },
    onDeviceChange(fn) { deviceChanged = fn; },
    useKeyboard() { onDevice('keyboard'); },
    // Asks the browser to lock the pointer to the canvas. Needs a user gesture.
    // The browser may refuse (the page is not in front): then the next click asks again.
    requestLock() { canvas.requestPointerLock?.()?.catch?.(() => {}); },
    pointerLocked() { return !!doc && doc.pointerLockElement === canvas; },
    // Menu mode (the settings menu): only pause, deck and the menu buttons respond. Pending presses are dropped both ways.
    setUi(on) {
      on = !!on;
      if (on === menuOn) return;
      menuOn = on;
      kb.setUi(on);
      actions.dropPressed();
      if (on) {
        menuMem = createPadMenuMemory(readFirstPad(nav));
        padLook = { x: 0, y: 0 }; padMove = { x: 0, y: 0 };
      } else {
        menuJustEnded = true;
      }
    },
    // The next key, mouse button or controller button goes to fn({ code }) or fn({ pad }) and does nothing else.
    // Escape gives fn(null), and so does a mouse button pressed outside `box` (an element; none: anywhere counts). A
    // second capture cancels the first with fn(null). Returns a silent cancel.
    capture(fn, box = null) {
      if (current) current.finish(null);
      let done = false;
      let cancelKb = () => {};
      const finish = (result) => {
        if (done) return;
        done = true;
        cancelKb();
        padCap = null;
        if (current === rec) current = null;
        fn(result);
      };
      const rec = { finish };
      current = rec;
      cancelKb = kb.capture((r) => finish(r), box);
      // A button already down does not count: only one that goes down after the capture began.
      const seen = new Set();
      const snap = readFirstPad(nav);
      if (snap) padDown(snap).forEach((d, i) => { if (d) seen.add(i); });
      padCap = { seen, take: (index) => finish({ pad: index }) };
      return () => {
        if (done) return;
        done = true;
        cancelKb();
        padCap = null;
        if (current === rec) current = null;
      };
    },
    dispose() {
      offBindings();
      kb.dispose();
      actions.clearHeld();
    }
  };
}

function nowSec() {
  return (globalThis.performance ? performance.now() : Date.now()) / 1000;
}
