// pageStrife.js: the page's rage sprite and the game share one weapon. Only when the game is embedded in the comic
// page. The page (src/components/GameStrifeBridge.astro) asks for the portfolio and sets the primary weapon; both
// games use the same messages. The choice is stored under the page's key, so the game starts with it.
import { WEAPON_ORDER, HAND } from '../data/weapons.js';
import { canHold } from '../sim/hands.js';
import { WEAPON_NAMES, KIND_LABEL, CARDS, artOf } from './deckData.js';

export const PRIMARY_KEY = 'mspa:strife-primary:alexis';
const DEFAULT_WEAPON = 'whip';

// The portfolio message: one card per weapon, in WEAPON_ORDER, each with that one weapon, and her hands while she fights
// with them. `primary` is the held one. On the page a weapon goes by the name of its picture (artOf).
export function strifeSnapshot(weapon) {
  return {
    type: 'SWITCH_STRIFE', character: 'alexis', primary: artOf(weapon), canChoose: true, locked: false,
    cards: (weapon === HAND ? CARDS : WEAPON_ORDER).map((id) => ({ kind: KIND_LABEL[id], weapons: [{ id: artOf(id), name: WEAPON_NAMES[id] }] }))
  };
}

// The weapon she starts with: the stored choice when it is one of this game's weapons, else the whip. Storage may throw.
export function startWeapon(storage) {
  try {
    const id = storage ? storage.getItem(PRIMARY_KEY) : null;
    return WEAPON_ORDER.includes(id) ? id : DEFAULT_WEAPON;
  } catch (e) {
    return DEFAULT_WEAPON;
  }
}

// Embedded only. getWorld() -> the world (or null); swap(world, id) -> the sim's swapWeapon; refused(world, id): she cannot
// hold the one picked on the page; paused() -> true while paused.
export function createPageStrife({ getWorld, swap, refused = () => {}, paused = () => false, win = window }) {
  const embedded = !!win && win.parent !== win;
  let wanted = null;        // the weapon the page asked for and she does not hold yet
  let lastHeld = null;      // what she held at the last update
  let sentWeapon = null;    // what the page was last told

  const storeChoice = (id) => { try { win.localStorage.setItem(PRIMARY_KEY, id); } catch (e) { /* private mode */ } };
  const send = (weapon) => win.parent.postMessage(strifeSnapshot(weapon), win.location.origin);

  function onMessage(event) {
    if (event.source !== win.parent || event.origin !== win.location.origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SWITCH_STRIFE_REQUEST') {
      const world = getWorld();
      send(wanted || (world && world.player ? world.player.weapon : startWeapon(win.localStorage)));
      return;
    }
    if (data.type === 'SWITCH_STRIFE_SET' && WEAPON_ORDER.includes(data.weapon)) {
      storeChoice(data.weapon);
      wanted = data.weapon;
      const world = getWorld();
      if (world && world.player) lastHeld = world.player.weapon;   // the held weapon when the set came in
      sentWeapon = wanted; send(wanted);   // the sprite shows the choice at once, also while the game is paused
    }
  }

  if (embedded) win.addEventListener('message', onMessage);

  return {
    // The weapon picked on the page that she does not hold yet, or null. A reset starts with it.
    get wanted() { return wanted; },
    // A new fight: a choice still waiting for her is dropped; the new world starts with the stored choice.
    reset() { wanted = null; lastHeld = null; sentWeapon = null; },
    // Once per rendered frame, also while paused (then nothing swaps; the choice waits).
    update() {
      if (!embedded) return;
      const world = getWorld();
      if (!world || !world.player) return;
      const held = world.player.weapon;
      if (lastHeld !== null && held !== lastHeld) {
        // A change to anything but the weapon asked for is her own swap: the request is dropped.
        if (wanted && held !== wanted) wanted = null;
      }
      lastHeld = held;
      if (wanted && held === wanted) wanted = null;
      if (wanted && !canHold(world, wanted)) { refused(world, wanted); wanted = null; }   // the page goes back to what she holds
      const shown = wanted || held;
      if (shown !== sentWeapon) { sentWeapon = shown; send(shown); }
      if (wanted && !paused()) swap(world, wanted);
    }
  };
}
