// Input mapping tests. No DOM: the keyboard binder runs against a small fake window and canvas.
import { test, eq, ok, near } from './kit.mjs';
import { createActionState, createInput } from '../input/input.js';
import { keyButtons, moveFromKeys, wheelSteps, attachKeyboard, isBindable, mouseButtons, WHEEL_NOTCH } from '../input/keyboard.js';
import { readPad, createPadMemory, radialDeadzone, sectorFor, padButtons, readPadMenu, createPadMenuMemory } from '../input/gamepad.js';
import { rebind, resetBindings } from '../input/bindings.js';

// A fake event target: enough for addEventListener, dispatch and the pointer-lock check.
function fakeTarget() {
  const map = {};
  return {
    addEventListener(type, fn) { (map[type] ||= []).push(fn); },
    removeEventListener(type, fn) { map[type] = (map[type] || []).filter((f) => f !== fn); },
    fire(type, e = {}) { for (const fn of map[type] || []) fn({ preventDefault() {}, stopImmediatePropagation() {}, ...e }); }
  };
}
function bindKeys() {
  const win = fakeTarget(), canvas = fakeTarget();
  canvas.requestPointerLock = null;
  const doc = { pointerLockElement: null };
  const actions = createActionState();
  const kb = attachKeyboard(win, doc, canvas, actions, () => {});
  const key = (code, extra = {}) => win.fire('keydown', { code, ...extra });
  const keyUp = (code) => win.fire('keyup', { code });
  return { win, canvas, actions, kb, key, keyUp };
}

// Press/hold state
test('a press shows in exactly one sample', () => {
  const a = createActionState();
  a.press('jump');
  ok(a.sample({ x: 0, y: 0, z: -1 }).pressed.jump === true, 'first sample has the press');
  ok(a.sample({ x: 0, y: 0, z: -1 }).pressed.jump === undefined, 'second sample does not');
});
test('a press between two samples is not lost', () => {
  const a = createActionState();
  a.sample({ x: 0, y: 0, z: -1 });
  a.press('light');
  a.setHeld('light', 'mouse:0', true);
  a.setHeld('light', 'mouse:0', false);
  const s = a.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.light, 'press survives a full down and up between samples');
  ok(!s.held.light, 'released before the sample');
});
test('two presses in one gap collapse into one sample entry', () => {
  const a = createActionState();
  a.press('weaponNext'); a.press('weaponNext');
  ok(a.sample({ x: 0, y: 0, z: -1 }).pressed.weaponNext === true);
});
test('held stays true while any source holds the button', () => {
  const a = createActionState();
  a.setHeld('heal', 'key:KeyF', true);
  a.setHeld('heal', 'pad', true);
  a.setHeld('heal', 'key:KeyF', false);
  ok(a.sample({ x: 0, y: 0, z: -1 }).held.heal, 'still held by the pad');
  a.setHeld('heal', 'pad', false);
  ok(!a.sample({ x: 0, y: 0, z: -1 }).held.heal);
});
test('sample carries move and a unit camera forward', () => {
  const a = createActionState();
  a.setMove({ x: 0.5, y: 2 });
  const s = a.sample({ x: 0, y: 0, z: -4 });
  eq(s.move.y, 1, 'move clamped');
  near(s.look.z, -1, 1e-9, 'look normalised');
});

// Keyboard
test('F sends both abuse and heal, and holds heal while down', () => {
  const { key, keyUp, actions } = bindKeys();
  key('KeyF');
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.abuse && s.pressed.heal, 'both pressed');
  ok(s.held.heal, 'heal held while F is down');
  keyUp('KeyF');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.heal, 'heal released with F');
});
test('key repeat does not press again', () => {
  const { key, actions } = bindKeys();
  key('KeyF');
  actions.sample({ x: 0, y: 0, z: -1 });
  key('KeyF', { repeat: true });
  key('KeyF', { repeat: true });
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).pressed.abuse, 'no repeat press');
});
test('blur clears held keys and movement', () => {
  const { win, key, actions } = bindKeys();
  key('KeyW'); key('KeyD'); key('KeyF'); key('ShiftLeft');
  const before = actions.sample({ x: 0, y: 0, z: -1 });
  ok(before.held.heal && before.held.avenge && before.move.y === 1, 'held before blur');
  win.fire('blur');
  const after = actions.sample({ x: 0, y: 0, z: -1 });
  eq(Object.keys(after.held).length, 0, 'nothing held after blur');
  eq(after.move.x + after.move.y, 0, 'no movement after blur');
});
test('Ctrl combinations are never bound', () => {
  const { key, actions } = bindKeys();
  key('KeyF', { ctrlKey: true });
  ok(!isBindable({ ctrlKey: true }) && !isBindable({ metaKey: true }) && !isBindable({ altKey: true }));
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  eq(Object.keys(s.pressed).length, 0, 'Ctrl+F presses nothing');
});
test('digits give weapons, and motifs while the anthem is held', () => {
  eq(keyButtons('Digit3')[0], 'weapon3');
  eq(keyButtons('Digit4', true)[0], 'motif4');
  eq(keyButtons('Digit6', true).length, 0, 'no motif on 6');
  eq(keyButtons('Digit7')[0], 'weapon7');
});
test('the Z key holds anthem and changes digits through the binder', () => {
  const { key, keyUp, actions } = bindKeys();
  key('KeyZ');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.anthem, 'anthem held');
  key('Digit2');
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.motif2 && !s.pressed.weapon2, 'digit 2 is motif2 under R');
  keyUp('Digit2'); keyUp('KeyZ');
});
test('move keys build a camera-relative move', () => {
  eq(moveFromKeys(['KeyW', 'KeyD']).x, 1);
  eq(moveFromKeys(['KeyW', 'KeyD']).y, 1);
  eq(moveFromKeys(['KeyW', 'KeyS']).y, 0, 'opposites cancel');
});
test('mouse buttons: left light, right heavy, middle lock', () => {
  eq(mouseButtons(0)[0], 'light'); eq(mouseButtons(2)[0], 'heavy'); eq(mouseButtons(1)[0], 'lock');
});

// Wheel
test('one wheel notch is one weapon swap', () => {
  const r = wheelSteps(0, WHEEL_NOTCH, 0);
  eq(r.steps, 1); eq(r.acc, 0);
});
test('wheel direction: down is next, up is previous', () => {
  eq(wheelSteps(0, 100).steps, 1);
  eq(wheelSteps(0, -100).steps, -1);
});
test('trackpad: many small deltas add up to one swap per notch', () => {
  let acc = 0, total = 0;
  for (let i = 0; i < 40; i++) { const r = wheelSteps(acc, 12); acc = r.acc; total += r.steps; }
  eq(total, 4, 'about 480 px gives 4 swaps');
});
test('a flick back starts the count again', () => {
  const r1 = wheelSteps(0, 60);
  const r2 = wheelSteps(r1.acc, -20);
  eq(r2.steps, 0);
});
test('wheel events on the binder swap weapon once per notch', () => {
  const { canvas, actions } = bindKeys();
  canvas.fire('wheel', { deltaY: 100, deltaMode: 0 });
  canvas.fire('wheel', { deltaY: 100, deltaMode: 0 });
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.weaponNext, 'next pressed');
});

// Gamepad
test('radial dead zone: inside 0.18 reads zero', () => {
  const r = radialDeadzone(0.1, 0.1);
  eq(r.x, 0); eq(r.y, 0);
});
test('radial dead zone: outside rescales from zero, no jump at the edge', () => {
  const edge = radialDeadzone(0.1801, 0);
  ok(edge.x < 0.01, 'just past the edge is near zero');
  const full = radialDeadzone(1, 0);
  near(full.x, 1, 1e-9, 'full stick is full');
});
test('weapon wheel: sector 0 is up, the rest follow clockwise', () => {
  eq(sectorFor(0, 1), 0);
  eq(sectorFor(1, 0), 2, 'right is the third sector clockwise');
  eq(sectorFor(0, -1), 4, 'down');
  eq(sectorFor(0.1, 0.1), -1, 'too small to pick');
});
test('controller A sends jump, and motif1 while D-pad left is held', () => {
  eq(padButtons(0)[0], 'jump');
  eq(padButtons(0, true)[0], 'motif1');
  eq(padButtons(5, true)[0], 'motif5');
  eq(padButtons(12)[0], 'antagonize');
});
test('controller B sends abuse and heal, and heal is held', () => {
  const mem = createPadMemory();
  const pad = (b) => ({ buttons: Array.from({ length: 16 }, (_, i) => i === 1 ? b : false), axes: [0, 0, 0, 0] });
  const down = readPad(pad(true), mem, 0);
  ok(down.pressed.includes('abuse') && down.pressed.includes('heal'), 'both pressed');
  ok(down.held.includes('heal'), 'heal held');
  const up = readPad(pad(false), mem, 0.1);
  eq(up.held.length, 0, 'released');
});
test('controller press is one entry, not repeated while held', () => {
  const mem = createPadMemory();
  const pad = { buttons: Array.from({ length: 16 }, (_, i) => i === 0), axes: [0, 0, 0, 0] };
  eq(readPad(pad, mem, 0).pressed.length, 1);
  eq(readPad(pad, mem, 0.016).pressed.length, 0, 'held button not pressed again');
});
test('D-pad left remaps A to motif1 while held, and back when released', () => {
  const mem = createPadMemory();
  const buttons = (list) => Array.from({ length: 16 }, (_, i) => list.includes(i));
  const r1 = readPad({ buttons: buttons([14, 0]), axes: [] }, mem, 0);
  ok(r1.pressed.includes('motif1') && !r1.pressed.includes('jump'), 'motif, not jump');
  ok(r1.held.includes('anthem'), 'anthem held');
  readPad({ buttons: buttons([]), axes: [] }, mem, 0.1);
  const r3 = readPad({ buttons: buttons([0]), axes: [] }, mem, 0.2);
  ok(r3.pressed.includes('jump'), 'A is jump again');
});
test('LT tap is next weapon; LT with a stick pick is not', () => {
  const mem = createPadMemory();
  const press = (lt, axes = [0, 0, 0, 0]) => ({ buttons: Array.from({ length: 16 }, (_, i) => i === 6 && lt), axes });
  readPad(press(true), mem, 0);
  const tap = readPad(press(false), mem, 0.1);
  ok(tap.pressed.includes('weaponNext'), 'quick tap is next');

  readPad(press(true), mem, 1);
  const pick = readPad(press(true, [0, 0, 0, -1]), mem, 1.05); // right stick up = sector 0 = weapon1
  ok(pick.pressed.includes('weapon1'), 'stick up picks weapon1');
  const release = readPad(press(false), mem, 1.1);
  ok(!release.pressed.includes('weaponNext'), 'no next after a pick');
});
test('LT held: the right stick picks, and does not turn the camera', () => {
  const mem = createPadMemory();
  const r = readPad({ buttons: Array.from({ length: 16 }, (_, i) => i === 6), axes: [0, 0, 0.9, 0] }, mem, 0);
  eq(r.look.x, 0, 'no look while LT held');
});
test('stick radial zero keeps move at zero', () => {
  const r = readPad({ buttons: [], axes: [0.05, 0.05, 0, 0] }, createPadMemory(), 0);
  eq(r.move.x, 0); eq(r.move.y, 0);
});
test('left stick up is forward', () => {
  const r = readPad({ buttons: [], axes: [0, -1, 0, 0] }, createPadMemory(), 0);
  ok(r.move.y > 0.9, 'forward is positive y');
});

// Whole input
test('createInput returns the contract shape and dispose works without a DOM pad', () => {
  const canvas = fakeTarget();
  canvas.requestPointerLock = null;
  const win = fakeTarget();
  const doc = { pointerLockElement: null };
  const input = createInput(canvas, win, doc, { getGamepads: () => [null] });
  const s = input.sample({ x: 0, y: 0, z: -1 });
  ok(s.move && s.look && s.pressed && s.held, 'shape');
  ok(!input.usingGamepad, 'keyboard by default');
  input.dispose();
});
test('a controller press counts as the last device used', () => {
  const canvas = fakeTarget();
  const win = fakeTarget();
  const pad = { connected: true, buttons: Array.from({ length: 16 }, (_, i) => i === 0), axes: [0, 0, 0, 0] };
  const input = createInput(canvas, win, { pointerLockElement: null }, { getGamepads: () => [pad] });
  const s = input.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.jump, 'pad jump press reaches the step');
  ok(input.usingGamepad, 'now using the controller');
  input.dispose();
});
test('in the menu the device changes at once: before the pad press is handed on, and before a key moves the focus', () => bound(() => {
  const pad = padSnap(), win = fakeTarget(), log = [];
  const input = createInput(fakeTarget(), win, { pointerLockElement: null }, fakeNav(pad));
  input.onDeviceChange((on) => log.push(on));
  input.setUi(true);
  input.sample({ x: 0, y: 0, z: -1 });
  pad.buttons[13] = true;
  ok(input.sample({ x: 0, y: 0, z: -1 }).pressed.menuDown && log.join() === 'true', 'told while the press was read');
  input.sample({ x: 0, y: 0, z: -1 });
  eq(log.join(), 'true', 'once');
  pad.buttons[13] = false;
  input.sample({ x: 0, y: 0, z: -1 });
  win.fire('keydown', { code: 'ArrowDown', preventDefault() {} });
  eq(log.join(), 'true,false', 'an arrow key brings the keyboard back, in the key event itself');
  pad.buttons[13] = true;
  input.sample({ x: 0, y: 0, z: -1 });
  input.useKeyboard();
  eq(log.join(), 'true,false,true,false', 'and so does choosing it');
  input.dispose();
}));
test('mouse look is zero until the pointer is locked', () => {
  const canvas = fakeTarget();
  const win = fakeTarget();
  const doc = { pointerLockElement: null };
  const input = createInput(canvas, win, doc, { getGamepads: () => [] });
  win.fire('mousemove', { movementX: 100, movementY: 0 });
  eq(input.lookDelta().x, 0, 'not locked');
  doc.pointerLockElement = canvas;
  win.fire('mousemove', { movementX: 100, movementY: 0 });
  ok(input.lookDelta().x > 0, 'locked: looks');
  input.dispose();
});

// Rework section 2: C and LB are gone; I and Back open the deck; a double-tapped move key starts a ninja run.
test('C, E and Q send their pages, LB the sylladex; Back sends deck', () => {
  eq(keyButtons('KeyC')[0], 'controls', 'C');
  eq(keyButtons('KeyQ')[0], 'quests', 'Q');
  eq(padButtons(4)[0], 'item', 'LB');
  eq(keyButtons('KeyE')[0], 'deck', 'E');
  eq(padButtons(8)[0], 'deck', 'Back');
  eq(padButtons(7)[0], 'ninja', 'RT');
  eq(keyButtons('Escape')[0], 'pause', 'Escape stays pause');
});

test('gamepad RT holds ninja while down', () => {
  const mem = createPadMemory();
  const pad = (down) => ({ buttons: Array.from({ length: 16 }, (_, i) => i === 7 && down), axes: [0, 0, 0, 0] });
  const r1 = readPad(pad(true), mem, 0);
  ok(r1.pressed.includes('ninja') && r1.held.includes('ninja'), 'pressed and held');
  eq(readPad(pad(true), mem, 0.1).pressed.length, 0, 'not pressed again');
  ok(readPad(pad(false), mem, 0.2).held.length === 0, 'released');
});

test('W tap-tap-hold runs: a double-tapped move key holds ninja while it stays down', () => {
  let now = 10;
  const { actions, keyUp, key } = bindKeysClock(() => now);
  key('KeyW'); keyUp('KeyW'); now += 0.15;
  const second = actions.sample({ x: 0, y: 0, z: -1 });
  ok(!second.held.ninja, 'nothing yet, the second press has not come');
  key('KeyW');
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.ninja && s.held.ninja, 'ninja pressed and held on the second tap');
  now += 1;
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'held while W stays down');
  keyUp('KeyW');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'released with the keys');
});

test('a single tap, or two taps too far apart, is not a ninja run', () => {
  let now = 0;
  const { actions, keyUp, key } = bindKeysClock(() => now);
  key('KeyD'); keyUp('KeyD'); now += 0.3;
  key('KeyD');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'too slow');
  keyUp('KeyD');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'no ninja after release');
});

test('a second move key held with the double-tapped one keeps ninja on when the first lets go', () => {
  let now = 0;
  const { actions, keyUp, key } = bindKeysClock(() => now);
  key('KeyW'); keyUp('KeyW'); now += 0.1; key('KeyW');
  key('KeyA');
  keyUp('KeyW');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'still held while A is down');
  keyUp('KeyA');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.ninja, 'released with the last move key');
});

// The keyboard binder with a fake clock.
function bindKeysClock(clock) {
  const win = fakeTarget(), canvas = fakeTarget();
  canvas.requestPointerLock = null;
  const doc = { pointerLockElement: null };
  const actions = createActionState();
  attachKeyboard(win, doc, canvas, actions, () => {}, clock);
  return { win, actions, key: (code) => win.fire('keydown', { code }), keyUp: (code) => win.fire('keyup', { code }) };
}

// The game sits in a small frame in the comic page, so it can lose the keyboard while Shift is down.
const heldNow = (a) => !!a.sample({ x: 0, y: 0, z: -1 }).held.avenge;
test('Shift still down when the keyboard comes back: the next mouse move brings the guard back, letting go drops it', () => {
  const { win, canvas, actions, key, keyUp } = bindKeys();
  key('ShiftLeft', { shiftKey: true });
  ok(heldNow(actions), 'held');
  win.fire('blur');
  ok(!heldNow(actions), 'dropped with the focus');
  win.fire('mousemove', { shiftKey: true });
  ok(heldNow(actions), 'back with the mouse move');
  canvas.fire('mousedown', { button: 0, shiftKey: true });
  ok(heldNow(actions), 'and through a click');
  keyUp('ShiftLeft');
  ok(!heldNow(actions), 'let go');
});
test('Shift let go while the keyboard was away does not leave the guard stuck', () => {
  const { win, actions } = bindKeys();
  win.fire('mousemove', { shiftKey: true });
  ok(heldNow(actions));
  win.fire('mousemove', { shiftKey: false });
  ok(!heldNow(actions));
});
test('a normal Shift hold is not touched by mouse events', () => {
  const { win, actions, key, keyUp } = bindKeys();
  key('ShiftLeft', { shiftKey: true });
  win.fire('mousemove', { shiftKey: true });
  ok(heldNow(actions));
  keyUp('ShiftLeft');
  ok(!heldNow(actions));
});

// Browsers that hide Shift (LibreWolf, Tor, Firefox with resistFingerprinting): no key event for Shift, only shiftKey
// on mouse events. Until a Shift key event comes, the first mouse event with shiftKey presses the guard.
// Counts the presses of one button, by wrapping actions.press.
const countPresses = (actions, id) => {
  const n = { n: 0 };
  const press = actions.press;
  actions.press = (b) => { if (b === id) n.n++; press(b); };
  return n;
};
test('hidden Shift: a mouse move with shiftKey presses the guard once; more such moves press nothing; a move without lets go; the next presses again', () => {
  const { win, actions } = bindKeys();
  const n = countPresses(actions, 'avenge');
  win.fire('mousemove', { shiftKey: true });
  eq(n.n, 1, 'pressed once');
  ok(heldNow(actions), 'held');
  for (let i = 0; i < 10; i++) win.fire('mousemove', { shiftKey: true });
  eq(n.n, 1, 'ten more moves press nothing');
  ok(heldNow(actions), 'still held');
  win.fire('mousemove', { shiftKey: false });
  ok(!heldNow(actions), 'a move without shiftKey lets go');
  win.fire('mousemove', { shiftKey: true });
  eq(n.n, 2, 'the next move with shiftKey presses again');
  ok(heldNow(actions), 'held again');
});
test('hidden Shift: a mouse button with shiftKey presses the guard too', () => {
  const { canvas, win, actions } = bindKeys();
  const n = countPresses(actions, 'avenge');
  canvas.fire('mousedown', { button: 0, shiftKey: true });
  eq(n.n, 1, 'pressed once by the click');
  ok(heldNow(actions), 'held');
  win.fire('mouseup', { button: 0 });
  win.fire('mousemove', { shiftKey: false });
  ok(!heldNow(actions), 'let go');
});
test('hidden Shift: key events with shiftKey true or false between mouse moves change nothing', () => {
  const { win, actions, key, keyUp } = bindKeys();
  const n = countPresses(actions, 'avenge');
  win.fire('mousemove', { shiftKey: true });
  key('KeyP', { shiftKey: true });
  key('KeyP', { shiftKey: false });
  keyUp('KeyP');
  eq(n.n, 1, 'no extra press');
  ok(heldNow(actions), 'still held: no release');
  key('KeyP', { shiftKey: false });
  keyUp('KeyP');
  ok(heldNow(actions), 'a key with shiftKey false does not release it either');
});
test('after one real Shift key event, mouse events with shiftKey never press (they only hold)', () => {
  const { win, actions, key, keyUp } = bindKeys();
  key('ShiftLeft');
  keyUp('ShiftLeft');
  const n = countPresses(actions, 'avenge');
  win.fire('mousemove', { shiftKey: true });
  eq(n.n, 0, 'no press');
  ok(heldNow(actions), 'held');
  win.fire('mousemove', { shiftKey: false });
  ok(!heldNow(actions), 'let go');
});
test('hidden Shift: a mouse event with metaKey, or in menu mode, does not press the guard', () => {
  const { win, actions, kb } = bindKeys();
  const n = countPresses(actions, 'avenge');
  win.fire('mousemove', { shiftKey: true, metaKey: true });
  eq(n.n, 0, 'metaKey: no press');
  win.fire('mousemove', { shiftKey: false });
  kb.setUi(true);
  win.fire('mousemove', { shiftKey: true });
  eq(n.n, 0, 'menu mode: no press');
});

// Hidden Shift from a letter (LibreWolf): with Shift down a held letter comes as a capital (W, not w), repeats too.
const capsLock = { getModifierState: (k) => k === 'CapsLock' };
test('hidden Shift: a held letter that turns from w to W presses the guard once, and turning back lets go', () => {
  const { win, actions, key } = bindKeys();
  const n = countPresses(actions, 'avenge');
  key('KeyP', { key: 'p' });
  key('KeyP', { key: 'p', repeat: true });
  key('KeyP', { key: 'P', repeat: true });
  eq(n.n, 1, 'pressed once when the letter came as W');
  ok(heldNow(actions), 'held');
  key('KeyP', { key: 'P', repeat: true });
  eq(n.n, 1, 'a repeat of W presses nothing');
  key('KeyP', { key: 'p', repeat: true });
  ok(!heldNow(actions), 'back to w: let go');
  win.fire('keyup', { code: 'KeyP', key: 'p' });
  eq(n.n, 1, 'still one press');
});
test('hidden Shift: a letter that starts as W (Caps Lock on) presses nothing, and Caps Lock is no Shift', () => {
  const { actions, key } = bindKeys();
  const n = countPresses(actions, 'avenge');
  key('KeyP', { key: 'P', ...capsLock });
  key('KeyP', { key: 'P', repeat: true, ...capsLock });
  key('KeyP', { key: 'p', repeat: true, ...capsLock });
  eq(n.n, 0, 'no press');
  ok(!heldNow(actions), 'not held');
});
test('hidden Shift: W on a fresh letter after w on another presses once; a mouse move with shiftKey in between presses no more', () => {
  const { win, actions, key } = bindKeys();
  const n = countPresses(actions, 'avenge');
  key('KeyP', { key: 'p' });
  key('KeyA', { key: 'A' });
  eq(n.n, 1, 'W on another key presses once');
  ok(heldNow(actions), 'held');
  win.fire('mousemove', { shiftKey: true });
  key('KeyP', { key: 'P', repeat: true });
  key('KeyA', { key: 'A', repeat: true });
  eq(n.n, 1, 'no second press after the mouse move');
  ok(heldNow(actions), 'still held');
});
test('hidden Shift: after one real Shift key event, letters never press', () => {
  const { actions, key, keyUp } = bindKeys();
  key('ShiftLeft');
  keyUp('ShiftLeft');
  const n = countPresses(actions, 'avenge');
  key('KeyP', { key: 'p' });
  key('KeyP', { key: 'P' });
  key('KeyP', { key: 'p' });
  eq(n.n, 0, 'no press from letters');
});

// Rebinding, menu mode, the menu's pad reader and capture. Each test puts the bindings back to the table.
const padSnap = (down = {}, axes = [0, 0, 0, 0]) => {
  const buttons = Array.from({ length: 16 }, (_, i) => !!down[i]);
  return { buttons, axes };
};
const fakeNav = (snap) => ({ getGamepads: () => [snap] });
const bound = (fn) => { try { fn(); } finally { resetBindings(); } };

test('a rebound jump works through the keyboard, and the old key does nothing', () => bound(() => {
  const { actions, key, keyUp } = bindKeys();
  ok(rebind('jump', 0, 'KeyZ').ok, 'rebind');
  key('KeyZ');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.jump === true, 'Q jumps');
  keyUp('KeyZ');
  key('Space');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).pressed.jump, 'Space does nothing now');
  keyUp('Space');
}));
test('a rebound jump works on a mouse button, and the old key does nothing', () => bound(() => {
  const { win, canvas, actions, key, keyUp } = bindKeys();
  ok(rebind('jump', 0, 'Mouse3').ok, 'rebind to a side button');
  canvas.fire('mousedown', { button: 3 });
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.jump === true, 'side button jumps');
  canvas.fire('mousedown', { button: 0 });
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).pressed.jump, 'left click no longer jumps');
  win.fire('mouseup', { button: 3 });
  key('KeyA'); keyUp('KeyA');
}));
test('a mouse button can be a move key, and double-tap runs', () => bound(() => {
  const { actions, canvas, win } = bindKeys();
  let t = 0;
  const kb = attachKeyboard(win, { pointerLockElement: null }, canvas, actions, () => {}, () => t);
  rebind('forward', 0, 'Mouse3');
  canvas.fire('mousedown', { button: 3 });
  ok(actions.sample({ x: 0, y: 0, z: -1 }).move.y === 1, 'side button moves forward');
  win.fire('mouseup', { button: 3 });
  ok(actions.sample({ x: 0, y: 0, z: -1 }).move.y === 0, 'let go stops');
  t = 0.1; canvas.fire('mousedown', { button: 3 }); win.fire('mouseup', { button: 3 });
  t = 0.2; canvas.fire('mousedown', { button: 3 });
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.ninja === true, 'double-tap starts a ninja run');
  kb.dispose();
}));
test('the anthem on another key turns the digits into motifs', () => bound(() => {
  const { actions, key, keyUp } = bindKeys();
  rebind('anthem', 0, 'KeyH');
  key('KeyH');
  key('Digit2');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.motif2 === true, 'Digit2 is motif2 with G held');
  keyUp('Digit2');
  keyUp('KeyH');
  key('Digit2');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.weapon2 === true, 'Digit2 is weapon2 again');
  keyUp('Digit2');
}));
test('rebinding while a key is held drops its button', () => bound(() => {
  const { actions, key, keyUp } = bindKeys();
  key('KeyF');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.abuse, 'F holds abuse');
  rebind('abuse', 0, 'KeyZ');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).held.abuse, 'the change lets go of it');
  keyUp('KeyF');
}));
test('menu mode: only pause and deck respond, and the page keys are left alone', () => bound(() => {
  const { actions, kb, key, keyUp, win } = bindKeys();
  kb.setUi(true);
  let prevented = false;
  win.fire('keydown', { code: 'ArrowLeft', preventDefault() { prevented = true; } });
  ok(!prevented, 'ArrowLeft is not prevented in menu mode');
  win.fire('keydown', { code: 'Tab', preventDefault() { prevented = true; } });
  ok(!prevented, 'Tab is not prevented in menu mode');
  key('KeyW');
  const s1 = actions.sample({ x: 0, y: 0, z: -1 });
  ok(!s1.pressed.forward && s1.move.y === 0, 'W does not move in menu mode');
  key('KeyE');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.deck === true, 'E presses deck');
  key('Escape');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed.pause === true, 'Escape presses pause');
  key('KeyF');
  ok(!actions.sample({ x: 0, y: 0, z: -1 }).pressed.abuse, 'F does not press abuse in menu mode');
  keyUp('KeyF'); keyUp('KeyW');
  kb.setUi(false);
}));
test('menu mode: C, E and Q reach the menu as controls, deck and quests', () => bound(() => {
  const { actions, kb, key, keyUp } = bindKeys();
  kb.setUi(true);
  for (const [code, name] of [['KeyC', 'controls'], ['KeyE', 'deck'], ['KeyQ', 'quests']]) {
    key(code);
    ok(actions.sample({ x: 0, y: 0, z: -1 }).pressed[name] === true, `${code} presses ${name}`);
    keyUp(code);
  }
  kb.setUi(false);
}));
test('W held before the menu and let go during it is not held after', () => bound(() => {
  const { actions, kb, key, keyUp } = bindKeys();
  key('KeyW');
  kb.setUi(true);
  keyUp('KeyW');
  kb.setUi(false);
  ok(actions.sample({ x: 0, y: 0, z: -1 }).move.y === 0, 'no forward after the menu');
}));
test('readPadMenu: the D-pad repeats at once, after 0.4 s, then every 0.12 s', () => {
  const mem = createPadMenuMemory();
  const at = (t, down) => readPadMenu(padSnap(down), mem, t).pressed;
  eq(at(0, { 12: true }).join(), 'menuUp', 'first at once');
  eq(at(0.39, { 12: true }).join(), '', 'not yet');
  eq(at(0.4, { 12: true }).join(), 'menuUp', 'repeat after 0.4 s');
  eq(at(0.51, { 12: true }).join(), '', 'not yet');
  eq(at(0.52, { 12: true }).join(), 'menuUp', 'then every 0.12 s');
  eq(at(0.64, { 12: true }).join(), 'menuUp', 'again');
  eq(at(0.7, {}).join(), '', 'let go');
  eq(at(0.8, { 12: true }).join(), 'menuUp', 'a new press is at once');
});
test('readPadMenu: the left stick past 0.6 moves, and A, B, LB, RB, Back and Start press their menu buttons', () => {
  const mem = createPadMenuMemory();
  eq(readPadMenu(padSnap({}, [0, 0.8]), mem, 0).pressed.join(), 'menuDown', 'stick down');
  eq(readPadMenu(padSnap({}, [0.5, 0]), mem, 1).pressed.join(), '', 'under 0.6 does nothing');
  eq(readPadMenu(padSnap({ 0: true, 1: true, 4: true, 5: true, 8: true, 9: true }), mem, 2).pressed.join(),
    'menuOk,menuBack,menuPrev,menuNext,deck,pause', 'buttons');
});
test('a pad A that chose Resume does not jump when the menu ends, and a held B does not Abuse', () => bound(() => {
  const pad = padSnap();
  const input = createInput(fakeTarget(), fakeTarget(), { pointerLockElement: null }, fakeNav(pad));
  input.setUi(true);
  input.sample({ x: 0, y: 0, z: -1 });
  pad.buttons[0] = true;
  eq(input.sample({ x: 0, y: 0, z: -1 }).pressed.menuOk, true, 'A chooses');
  input.setUi(false);
  ok(!input.sample({ x: 0, y: 0, z: -1 }).pressed.jump, 'A held on leaving does not jump');
  pad.buttons[0] = false;
  input.sample({ x: 0, y: 0, z: -1 });
  pad.buttons[0] = true;
  ok(input.sample({ x: 0, y: 0, z: -1 }).pressed.jump, 'a new A jumps');
  input.dispose();
}));
test('capture: a key goes to the waiting fn, its key-up is eaten, and Escape gives null', () => bound(() => {
  const { win, canvas } = bindKeys();
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(null));
  const got = [];
  input.capture((r) => got.push(r));
  win.fire('keydown', { code: 'KeyZ' });
  eq(JSON.stringify(got), '[{"code":"KeyZ"}]', 'Z is captured');
  let eaten = false;
  win.fire('keyup', { code: 'KeyZ', preventDefault() { eaten = true; } });
  ok(eaten, 'its key-up is eaten');
  input.capture((r) => got.push(r));
  win.fire('keydown', { code: 'Escape' });
  eq(got[1], null, 'Escape gives null');
  input.dispose();
}));
test('capture: F5 is passed on and the capture keeps waiting; a second capture cancels the first', () => bound(() => {
  const { win, canvas } = bindKeys();
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(null));
  const first = [], second = [];
  input.capture((r) => first.push(r));
  let prevented = false;
  win.fire('keydown', { code: 'F5', preventDefault() { prevented = true; } });
  eq(first.length, 0, 'F5 is not taken');
  ok(!prevented, 'F5 is not prevented');
  input.capture((r) => second.push(r));
  eq(JSON.stringify(first), '[null]', 'the first is cancelled with null');
  win.fire('keydown', { code: 'KeyZ' });
  eq(JSON.stringify(second), '[{"code":"KeyZ"}]', 'the second gets the key');
  input.dispose();
}));
test('capture: a mouse button goes to the waiting fn, and its click is eaten', () => bound(() => {
  const { win, canvas } = bindKeys();
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(null));
  const got = [];
  input.capture((r) => got.push(r));
  win.fire('mousedown', { button: 2 });
  eq(JSON.stringify(got), '[{"code":"Mouse2"}]', 'right button');
  let eaten = false;
  win.fire('click', { preventDefault() { eaten = true; } });
  ok(eaten, 'the click is eaten');
  input.dispose();
}));
test('capture: a repeat of a held key does not count, and a press outside the box cancels without eating the click', () => bound(() => {
  const { win, canvas } = bindKeys();
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(null));
  const got = [], cap = {}, box = { contains: (n) => n === cap };
  input.capture((r) => got.push(r), box);
  win.fire('keydown', { code: 'Enter', repeat: true });
  eq(got.length, 0, 'the held Enter that chose the cap is not taken');
  win.fire('mousedown', { button: 0, target: {} });
  eq(JSON.stringify(got), '[null]', 'a press elsewhere cancels');
  let eaten = false;
  win.fire('click', { preventDefault() { eaten = true; } });
  ok(!eaten, 'its click goes through');
  input.capture((r) => got.push(r), box);
  win.fire('mousedown', { button: 0, target: cap });
  eq(JSON.stringify(got[1]), '{"code":"Mouse0"}', 'on the box it counts');
  input.dispose();
}));
test('capture: a pad button that goes down after the capture began is taken; one already down does not count', () => bound(() => {
  const { win, canvas } = bindKeys();
  const pad = padSnap({ 0: true });
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(pad));
  const got = [];
  input.capture((r) => got.push(r));
  input.sample({ x: 0, y: 0, z: -1 });
  eq(got.length, 0, 'A already down does not count');
  pad.buttons[0] = false;
  input.sample({ x: 0, y: 0, z: -1 });
  pad.buttons[6] = true;
  input.sample({ x: 0, y: 0, z: -1 });
  eq(got.length, 0, 'LT may not be bound, so it is passed on');
  pad.buttons[6] = false;
  pad.buttons[1] = true;
  input.sample({ x: 0, y: 0, z: -1 });
  eq(JSON.stringify(got), '[{"pad":1}]', 'B is taken');
  input.dispose();
}));
test('menu mode: Enter bound to the window chooses in the menu and does not close it', () => bound(() => {
  const { win, canvas } = bindKeys();
  const input = createInput(canvas, win, { pointerLockElement: null }, fakeNav(null));
  rebind('deck', 0, 'Enter');
  input.setUi(true);
  win.fire('keydown', { code: 'Enter' });
  ok(!input.sample({ x: 0, y: 0, z: -1 }).pressed.deck, 'not in the menu');
  input.setUi(false);
  win.fire('keyup', { code: 'Enter' });
  win.fire('keydown', { code: 'Enter' });
  ok(input.sample({ x: 0, y: 0, z: -1 }).pressed.deck, 'in the fight it opens the window');
  input.dispose();
}));

// Blade mode (Raucous Ritardando): the mouse draws the blade stick and the move keys turn the view.
// A short busy wait, so the look's own clock (performance.now) has moved on between two calls.
function spin(ms) { const t = performance.now(); while (performance.now() - t < ms) { /* wait */ } }
function lockedInput(pad = null) {
  const canvas = fakeTarget(), win = fakeTarget();
  canvas.requestPointerLock = null;
  const doc = { pointerLockElement: null };
  const nav = { getGamepads: () => (pad ? [pad] : []) };
  const input = createInput(canvas, win, doc, nav);
  input.lookDelta();   // starts the look clock
  return { input, canvas, win, doc };
}

test('blade mode: mouse movement goes to sample().blade and not to the look', () => {
  const { input, win, doc, canvas } = lockedInput();
  doc.pointerLockElement = canvas;
  input.setBlade(true);
  win.fire('mousemove', { movementX: 55, movementY: 0 });
  eq(input.lookDelta().x, 0, 'the mouse does not turn the view');
  near(input.sample({ x: 0, y: 0, z: -1 }).blade.x, 0.5, 1e-9, 'the blade stick is half way right');
  input.dispose();
});

test('blade mode: the blade stick is clamped to length 1, and up is positive y', () => {
  const { input, win, doc, canvas } = lockedInput();
  doc.pointerLockElement = canvas;
  input.setBlade(true);
  win.fire('mousemove', { movementX: 500, movementY: -500 });
  input.lookDelta();
  const b = input.sample({ x: 0, y: 0, z: -1 }).blade;
  near(Math.hypot(b.x, b.y), 1, 1e-9, 'length 1');
  ok(b.x > 0 && b.y > 0, 'right and up');
  input.dispose();
});

test('blade mode: the move keys turn the view, and the move stick does not move the blade', () => {
  const { input, win, doc, canvas } = lockedInput();
  doc.pointerLockElement = canvas;
  input.setBlade(true);
  input.lookDelta();
  win.fire('keydown', { code: 'KeyD', preventDefault() {} });
  input.sample({ x: 0, y: 0, z: -1 });
  spin(20);
  ok(input.lookDelta().x > 0, 'D turns the view right');
  eq(input.sample({ x: 0, y: 0, z: -1 }).blade.x, 0, 'the blade stays where it was');
  input.dispose();
});

test('blade mode: a move key already held when the blade comes out does not turn the view until it is let go', () => {
  const { input, win, doc, canvas } = lockedInput();
  doc.pointerLockElement = canvas;
  win.fire('keydown', { code: 'KeyW', preventDefault() {} });
  input.sample({ x: 0, y: 0, z: -1 });
  input.setBlade(true);
  input.lookDelta();
  spin(20);
  eq(input.lookDelta().y, 0, 'the run is not a look up');
  win.fire('keydown', { code: 'KeyD', preventDefault() {} });
  input.sample({ x: 0, y: 0, z: -1 });
  spin(20);
  const side = input.lookDelta();
  ok(side.x > 0 && side.y === 0, 'a new key turns the view, the old one still does not');
  win.fire('keyup', { code: 'KeyW', preventDefault() {} });
  input.sample({ x: 0, y: 0, z: -1 });
  input.lookDelta();
  win.fire('keydown', { code: 'KeyW', preventDefault() {} });
  input.sample({ x: 0, y: 0, z: -1 });
  spin(20);
  ok(input.lookDelta().y > 0, 'pressed again it does');
  input.dispose();
});

test('blade mode off: sample().blade is zero and the mouse looks as before', () => {
  const { input, win, doc, canvas } = lockedInput();
  doc.pointerLockElement = canvas;
  input.setBlade(true);
  win.fire('mousemove', { movementX: 55, movementY: 0 });
  input.lookDelta();
  input.setBlade(false);
  eq(input.sample({ x: 0, y: 0, z: -1 }).blade.x, 0, 'blade zero when off');
  win.fire('mousemove', { movementX: 100, movementY: 0 });
  near(input.lookDelta().x, 100 * 0.0025, 1e-9, 'mouse looks normally again');
  input.dispose();
});

test('blade mode with a pad: the right stick is the blade, the left stick turns the view', () => {
  const pad = { connected: true, buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 1, 0] };
  const { input, doc, canvas } = lockedInput(pad);
  doc.pointerLockElement = canvas;
  input.setBlade(true);
  const s = input.sample({ x: 0, y: 0, z: -1 });
  ok(input.usingGamepad, 'the pad is in use');
  ok(s.blade.x > 0.9, `the right stick draws the blade: ${s.blade.x}`);
  pad.axes = [1, 0, 0, 0];
  input.sample({ x: 0, y: 0, z: -1 });
  spin(20);
  ok(input.lookDelta().x > 0, 'the left stick turns the view');
  input.dispose();
});
