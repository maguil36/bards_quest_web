// gamepad.js: controller mapping. The readers are pure (a pad snapshot in, actions out) so Node can test them.
// Which button does what comes from input/bindings.js. Standard mapping: buttons 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT,
// 8 Back, 9 Start, 10 left stick click, 11 right stick click, 12-15 D-pad up/down/left/right. Axes 0-1 left stick, 2-3 right stick.
import { padOf, padPresses } from './bindings.js';

export const PAD_DEADZONE = 0.18;
export const PAD_PICK_MAGNITUDE = 0.6; // right stick this far out picks a weapon while LT is held
export const PAD_TAP_TIME = 0.3; // LT released sooner than this, with no pick, is a tap (next weapon)
export const WEAPON_SECTORS = 7;
export const MENU_STICK = 0.6;       // a stick this far over picks a menu direction
export const MENU_FIRST_REPEAT = 0.4; // seconds a menu direction is held before it repeats
export const MENU_REPEAT = 0.12;      // seconds between repeats after that

const LT = 6;
// Buttons that send a motif while the anthem button is held (A, B, X, Y, RB = motif1..5).
const MOTIF_BUTTONS = { 0: 'motif1', 1: 'motif2', 2: 'motif3', 3: 'motif4', 5: 'motif5' };
// What a button does in the menu.
const MENU_BUTTONS = { 0: 'menuOk', 1: 'menuBack', 4: 'menuPrev', 5: 'menuNext', 8: 'deck', 9: 'pause' };

// The buttons a controller button triggers. anthemHeld is true while the anthem button is down.
export function padButtons(index, anthemHeld = false) {
  if (anthemHeld && MOTIF_BUTTONS[index]) return [MOTIF_BUTTONS[index]];
  return padPresses(index);
}

// Radial dead zone: inside `dz` the stick reads zero, outside it rescales to 0..1 without a jump.
export function radialDeadzone(x, y, dz = PAD_DEADZONE) {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = Math.min(1, (m - dz) / (1 - dz)) / m;
  return { x: x * scale, y: y * scale };
}

// Which of the weapon sectors a stick points into, or -1 when it is not pushed far enough.
// x is right, y is up. Sector 0 is centred on up, and the rest follow clockwise.
export function sectorFor(x, y, magnitude = PAD_PICK_MAGNITUDE, count = WEAPON_SECTORS) {
  if (Math.hypot(x, y) < magnitude) return -1;
  const step = (Math.PI * 2) / count;
  const a = (Math.atan2(x, y) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor((a + step / 2) / step) % count;
}

// Which of the 16 buttons are down, as booleans.
export function padDown(pad) {
  const down = [];
  for (let i = 0; i < 16; i++) down.push(buttonDown((pad.buttons || [])[i]));
  return down;
}

// Reads one pad snapshot. pad: { buttons: [bool | number | {pressed, value}], axes: [number] }.
// mem: state kept between calls, created by createPadMemory(). now: seconds.
// Returns { move, look, pressed: [name], held: [name], active }.
export function readPad(pad, mem, now) {
  const down = padDown(pad);
  const axes = pad.axes || [];
  const move = radialDeadzone(axes[0] || 0, -(axes[1] || 0));
  const stick = radialDeadzone(axes[2] || 0, -(axes[3] || 0));
  const pressed = [];
  let active = move.x !== 0 || move.y !== 0 || stick.x !== 0 || stick.y !== 0;

  // LT: hold it and push the right stick to pick a weapon; tap it for the next weapon.
  const lt = down[LT];
  if (lt && !mem.lt) { mem.lt = true; mem.ltDown = now; mem.ltPicked = false; mem.ltSector = -1; active = true; }
  if (lt) {
    const sector = sectorFor(stick.x, stick.y);
    if (sector >= 0 && sector !== mem.ltSector) {
      mem.ltSector = sector;
      mem.ltPicked = true;
      pressed.push(`weapon${sector + 1}`);
    }
  } else if (mem.lt) {
    mem.lt = false;
    if (!mem.ltPicked && now - mem.ltDown < PAD_TAP_TIME) pressed.push('weaponNext');
  }

  // Other buttons: a press sends its buttons and a release lets go of exactly those.
  const anthemPad = padOf('anthem');
  const anthemHeld = anthemPad !== undefined && !!down[anthemPad];
  for (let i = 0; i < 16; i++) {
    if (i === LT || i === 10) continue; // LT is handled above; the left stick click is unbound
    const was = mem.heldBy[i];
    if (down[i] && !was) {
      const names = padButtons(i, anthemHeld && i !== anthemPad);
      mem.heldBy[i] = names;
      for (const n of names) pressed.push(n);
      active = true;
    } else if (!down[i] && was) {
      delete mem.heldBy[i];
    }
  }
  const held = [];
  for (const k of Object.keys(mem.heldBy)) for (const n of mem.heldBy[k]) if (!held.includes(n)) held.push(n);
  // While LT is held, the right stick picks weapons, so it does not move the camera.
  return { move, look: lt ? { x: 0, y: 0 } : stick, pressed, held, active };
}

export function createPadMemory() {
  return { lt: false, ltDown: 0, ltPicked: false, ltSector: -1, heldBy: {} };
}

// Used when the menu hands the pad back to play: a button still down has already been pressed (the A that chose
// Resume does not jump, and a B that was down does not Abuse), so it sends nothing until it is let go.
export function markPadDown(pad, mem) {
  const down = padDown(pad);
  for (let i = 0; i < 16; i++) if (down[i] && i !== LT && i !== 10 && !mem.heldBy[i]) mem.heldBy[i] = [];
  if (down[LT]) { mem.lt = true; mem.ltPicked = true; }
}

// The menu's memory: which buttons and directions are down. A pad already down when the menu opens counts as pressed,
// so a Start that opened the menu does not close it at once.
export function createPadMenuMemory(pad = null) {
  const mem = { dirs: {}, btn: {} };
  if (!pad) return mem;
  const down = padDown(pad);
  for (let i = 0; i < 16; i++) if (down[i]) mem.btn[i] = true;
  for (const [name, on] of Object.entries(menuDirections(pad, down))) {
    if (on) mem.dirs[name] = { on: true, next: Infinity };
  }
  return mem;
}

function menuDirections(pad, down) {
  const axes = pad.axes || [];
  const sx = axes[0] || 0, sy = -(axes[1] || 0);
  return {
    menuUp: !!down[12] || sy > MENU_STICK,
    menuDown: !!down[13] || sy < -MENU_STICK,
    menuLeft: !!down[14] || sx < -MENU_STICK,
    menuRight: !!down[15] || sx > MENU_STICK
  };
}

// Reads one pad snapshot in the menu. The D-pad or left stick moves the menu: at once, again after MENU_FIRST_REPEAT, then
// every MENU_REPEAT. A, B, LB, RB, Back and Start press their menu buttons. Returns { pressed: [name], active }.
export function readPadMenu(pad, mem, now) {
  const down = padDown(pad);
  const want = menuDirections(pad, down);
  const pressed = [];
  for (const name of Object.keys(want)) {
    const d = mem.dirs[name] || (mem.dirs[name] = { on: false, next: 0 });
    if (!want[name]) { d.on = false; continue; }
    if (!d.on) { d.on = true; d.next = now + MENU_FIRST_REPEAT; pressed.push(name); }
    else if (now >= d.next) { d.next = now + MENU_REPEAT; pressed.push(name); }
  }
  for (const key of Object.keys(MENU_BUTTONS)) {
    const i = Number(key);
    if (down[i] && !mem.btn[i]) pressed.push(MENU_BUTTONS[i]);
    mem.btn[i] = !!down[i];
  }
  const active = Object.values(want).some(Boolean) || Object.keys(MENU_BUTTONS).some((k) => down[Number(k)]);
  return { pressed, active };
}

function buttonDown(b) {
  if (typeof b === 'number') return b > 0.5;
  if (typeof b === 'boolean') return b;
  return !!b && (!!b.pressed || b.value > 0.5);
}

// Returns the first connected controller snapshot, or null. Safe to call without a browser.
export function readFirstPad(nav) {
  const list = nav && nav.getGamepads ? nav.getGamepads() : null;
  if (!list) return null;
  for (const p of list) if (p && p.connected !== false) return p;
  return null;
}
