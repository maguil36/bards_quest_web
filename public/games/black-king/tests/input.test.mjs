// Input mapping tests. No DOM: the keyboard binder runs against a small fake window and canvas.
import { test, eq, ok, near } from './kit.mjs';
import { createActionState, createInput } from '../input/input.js';
import { keyButtons, moveFromKeys, wheelSteps, attachKeyboard, isBindable, mouseButtons, WHEEL_NOTCH } from '../input/keyboard.js';
import { readPad, createPadMemory, radialDeadzone, sectorFor, padButtons } from '../input/gamepad.js';

// A fake event target: enough for addEventListener, dispatch and the pointer-lock check.
function fakeTarget() {
  const map = {};
  return {
    addEventListener(type, fn) { (map[type] ||= []).push(fn); },
    removeEventListener(type, fn) { map[type] = (map[type] || []).filter((f) => f !== fn); },
    fire(type, e = {}) { for (const fn of map[type] || []) fn({ preventDefault() {}, ...e }); }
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
test('digits give weapons, and motifs while R is held', () => {
  eq(keyButtons('Digit3')[0], 'weapon3');
  eq(keyButtons('Digit4', true)[0], 'motif4');
  eq(keyButtons('Digit6', true).length, 0, 'no motif on 6');
  eq(keyButtons('Digit7')[0], 'weapon7');
});
test('the R key holds anthem and changes digits through the binder', () => {
  const { key, keyUp, actions } = bindKeys();
  key('KeyR');
  ok(actions.sample({ x: 0, y: 0, z: -1 }).held.anthem, 'anthem held');
  key('Digit2');
  const s = actions.sample({ x: 0, y: 0, z: -1 });
  ok(s.pressed.motif2 && !s.pressed.weapon2, 'digit 2 is motif2 under R');
  keyUp('Digit2'); keyUp('KeyR');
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
test('C and LB are unbound, and I and Back send deck', () => {
  eq(keyButtons('KeyC').length, 0, 'C');
  eq(padButtons(4).length, 0, 'LB');
  eq(keyButtons('KeyI')[0], 'deck', 'I');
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
