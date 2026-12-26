// input.js: turns keyboard, mouse and controller into one input object per sim step.
// Contract: docs/game-black-king-contracts.md ("Input"). Call sample() once per sim step, not once per frame.
import { attachKeyboard } from './keyboard.js';
import { readPad, createPadMemory, readFirstPad } from './gamepad.js';

export const MOUSE_SENSITIVITY = 0.0025; // radians per pixel of mouse movement
export const PAD_LOOK_SPEED = 2.8; // radians per second at full right stick

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

// The press and hold bookkeeping. Pure: no DOM, so tests drive it directly.
// press(name): the next sample reports `pressed[name]` once, however many samples follow.
// setHeld(name, source, down): a button is held while any source holds it.
export function createActionState() {
  let pending = {};
  const sources = {};
  let move = { x: 0, y: 0 };
  return {
    press(name) { pending[name] = true; },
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
  let lastLookTime = nowSec();
  const padHeldNames = new Set();
  const padClock = { t: 0 };
  const onDevice = (kind) => { usingGamepad = kind === 'pad'; };

  const kb = attachKeyboard(win, doc, canvas, actions, onDevice);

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
    const r = readPad(snap, pad, padClock.t);
    for (const n of r.pressed) actions.press(n);
    const nowHeld = new Set(r.held);
    for (const n of padHeldNames) if (!nowHeld.has(n)) { actions.setHeld(n, 'pad', false); padHeldNames.delete(n); }
    for (const n of nowHeld) if (!padHeldNames.has(n)) { actions.setHeld(n, 'pad', true); padHeldNames.add(n); }
    padLook = r.look;
    padMove = r.move;
    if (r.active) usingGamepad = true;
  }

  return {
    // One input object for one sim step. cameraForward is the camera's world forward vector.
    sample(cameraForward) {
      pollPad();
      return actions.sample(cameraForward, padMove);
    },
    // Camera turn since the last call: x is yaw (positive = turn right), y is pitch (positive = look up), in radians.
    lookDelta() {
      const t = nowSec();
      const dt = Math.min(0.1, Math.max(0, t - lastLookTime));
      lastLookTime = t;
      const m = kb.takeMouseLook();
      const locked = doc && doc.pointerLockElement === canvas;
      const mx = locked ? m.x * MOUSE_SENSITIVITY : 0;
      const my = locked ? -m.y * MOUSE_SENSITIVITY : 0;
      return { x: mx + padLook.x * PAD_LOOK_SPEED * dt, y: my + padLook.y * PAD_LOOK_SPEED * dt };
    },
    get usingGamepad() { return usingGamepad; },
    // Asks the browser to lock the pointer to the canvas. Needs a user gesture.
    // The browser may refuse (the page is not in front): then the next click asks again.
    requestLock() { canvas.requestPointerLock?.()?.catch?.(() => {}); },
    pointerLocked() { return !!doc && doc.pointerLockElement === canvas; },
    dispose() {
      kb.dispose();
      actions.clearHeld();
    }
  };
}

function nowSec() {
  return (globalThis.performance ? performance.now() : Date.now()) / 1000;
}
