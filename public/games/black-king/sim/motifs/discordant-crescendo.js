// discordant-crescendo.js: Discordant Crescendo. During the countdown she swaps weapons instantly (combat.js reads
// p.instantSwap) and flies (player.js reads p.canFly). A weapon is done once it has dealt `perWeapon` damage with
// it. With all seven done the motif arms: when time runs out, Rage Mode begins instead of a failure. Rage Mode
// changes p.motifDamage and p.motifTaken; flight and swaps stay. finish undoes everything on every way of ending.
// Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md sections 3, 4 and 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { WEAPON_ORDER } from '../../data/weapons.js';
import { arm, beginEnding } from './flow.js';

const T = FRAYMOTIFS['discordant-crescendo'];
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

export default {
  start(world, m) {
    const p = world.player;
    m.data.byWeapon = Object.fromEntries(WEAPON_ORDER.map((id) => [id, 0]));
    m.data.done = [];
    p.canFly = true;
    p.instantSwap = T.swapStartup;
  },

  // Runs before updateMotifs' expiry check, so the countdown's last step can still begin Rage Mode.
  update(world, m) {
    if (m.ending) return;
    if (m.armed && m.time >= m.duration) beginEnding(world, T.rageTime);
  },

  hook(world, m, name, data) {
    if (name !== 'damage') return;
    const w = data.weapon;
    if (m.data.byWeapon[w] === undefined) return;
    m.data.byWeapon[w] += data.amount;
    if (m.data.done.includes(w) || m.data.byWeapon[w] < T.perWeapon) return;
    m.data.done.push(w);
    m.progress = m.data.done.length;
    emit(world, 'motifWeapon', { weapon: w, count: m.progress });
    if (m.progress >= m.goal) arm(world);
  },

  beginEnding(world) {
    world.player.motifDamage = T.rageDamage;
    world.player.motifTaken = T.rageTaken;
  },

  // Runs once however the motif ends (expiry, death, win, restart). Flight ends here; the fall after it is safe.
  finish(world) {
    const p = world.player;
    if (p.flying) {
      p.flying = false;
      if (!p.grounded) p.safeFall = true;
    }
    p.canFly = false;
    p.instantSwap = null;
    p.motifDamage = 1;
    p.motifTaken = 1;
  }
};
