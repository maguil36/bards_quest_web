// gamepad.js: controller mapping. The reader is pure (a pad snapshot in, actions out) so Node can test it.
// Standard mapping: buttons 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 11 right stick click,
// 12-15 D-pad up/down/left/right. Axes 0-1 left stick, 2-3 right stick.

export const PAD_DEADZONE = 0.18;
export const PAD_PICK_MAGNITUDE = 0.6; // right stick this far out picks a weapon while LT is held
export const PAD_TAP_TIME = 0.3; // LT released sooner than this, with no pick, is a tap (next weapon)
export const WEAPON_SECTORS = 7;

const LT = 6;
const DPAD_LEFT = 14;
// Buttons that send a motif while D-pad left is held (A, B, X, Y, RB = motif1..5).
const MOTIF_BUTTONS = { 0: 'motif1', 1: 'motif2', 2: 'motif3', 3: 'motif4', 5: 'motif5' };
const BUTTONS = {
  0: ['jump'], 1: ['abuse', 'heal'], 2: ['light'], 3: ['heavy'], 5: ['avenge'], 7: ['ninja'], 8: ['deck'],
  9: ['pause'], 11: ['lock'], 12: ['antagonize'], 13: ['invincible'], 14: ['anthem'], 15: ['extend']
};

// The buttons a controller button triggers. anthemHeld is true while D-pad left is down.
export function padButtons(index, anthemHeld = false) {
  if (anthemHeld && MOTIF_BUTTONS[index]) return [MOTIF_BUTTONS[index]];
  return BUTTONS[index] ? BUTTONS[index].slice() : [];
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

// Reads one pad snapshot. pad: { buttons: [bool | number | {pressed, value}], axes: [number] }.
// mem: state kept between calls, created by createPadMemory(). now: seconds.
// Returns { move, look, pressed: [name], held: [name], active }.
export function readPad(pad, mem, now) {
  const down = [];
  for (let i = 0; i < 16; i++) down.push(buttonDown(pad.buttons[i]));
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
  const anthemHeld = down[DPAD_LEFT];
  for (let i = 0; i < 16; i++) {
    if (i === LT || i === 10) continue; // LT is handled above; the left stick click is unbound
    const was = mem.heldBy[i];
    if (down[i] && !was) {
      const names = padButtons(i, anthemHeld && i !== DPAD_LEFT);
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
