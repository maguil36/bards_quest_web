// discordant-crescendo.js: Discordant Crescendo. During the countdown she swaps weapons instantly (combat.js reads
// p.instantSwap) and flies (player.js reads p.canFly). A weapon is done once it has dealt `perWeapon` damage with it.
// With all seven done, one last swap in the finale and a blow with what she swapped to unlock Rage Mode. That begins with a
// little film (UNLOCK; the camera is render/cinema.js), and its time runs from the end of it. In Rage Mode (p.rageMode)
// her Rage is full and stays full (rage.js), what it does is doubled, anybody can be Abused (abuse.js), and she takes less
// damage; flight and swaps stay. finish undoes everything on every way of ending. Numbers: data/fraymotifs.js. Spec:
// docs/game-black-king.md sections 3, 4 and 7.
import { FRAYMOTIFS, UNLOCK as U } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { WEAPONS, WEAPON_ORDER } from '../../data/weapons.js';
import { beginEnding } from './flow.js';
import { v, sub, len } from '../vec.js';
import { emit, alive, planeDir } from '../common.js';
import { setState } from '../player.js';
import { setUp } from '../gravity.js';
import { groundAt } from '../ground.js';
import { cancelAttack, damageEnemy } from '../combat.js';
import { onWeapon } from '../hands.js';

const T = FRAYMOTIFS['discordant-crescendo'];
const ease = (u) => u * u * (3 - 2 * u);

// How high over the floor she is, `t` s into the film. She begins at `from`.
function height(t, from) {
  const burst = U.gather, down = burst + U.hang;
  if (t < burst) { const u = ease(Math.max(0, t / burst * 1.4 - 0.4)); return from + (U.rise - from) * (from > 0.3 ? ease(t / burst) : u); }
  if (t < down) return U.rise + 0.12 * Math.sin(((t - burst) / U.hang) * Math.PI);
  const u = Math.min(1, (t - down) / U.land);
  return U.rise * (1 - u * u);
}

// The burst: Rage Mode is on, and whoever stands near is thrown off their feet, away from her.
function burst(world) {
  const p = world.player;
  p.rageMode = true;
  p.rage = TUNING.rage.max;
  p.motifDamage = T.rageDamage;
  p.motifTaken = T.rageTaken;
  world.enemyTimeScale = 1;
  world.projectiles = world.projectiles.filter((s) => s.owner === 'player');
  for (const e of world.enemies) {
    if (!alive(e) || len(sub(e.pos, p.pos)) > U.push) continue;
    damageEnemy(world, e, { amount: U.damage, kind: 'abuse', knock: U.knock, lift: U.lift, from: p.pos, hitstop: 0, canKill: false });
  }
  emit(world, 'rageBurst', { pos: { ...p.pos }, radius: U.push });
}

function endFilm(world, m) {
  const p = world.player, f = m.data.finish;
  m.film = false;
  m.data.finish = null;
  world.timeScale = 1;
  world.enemyTimeScale = 1;
  p.staged = false;
  p.motifHold = null;
  p.pos.y = f.floor;
  p.vel = v();
  p.grounded = true;
  p.flying = false;
  if (p.state === 'abuse') setState(p, 'free');
}

// In the finale: has she made the last swap, so that a hit now unlocks Rage Mode?
export const lastSwapDone = (world) => {
  const held = world.motif?.data?.held;
  return !!held && onWeapon(world.player) !== held;
};

export default {
  start(world, m) {
    const p = world.player;
    m.data.byWeapon = Object.fromEntries(WEAPON_ORDER.map((id) => [id, 0]));
    m.data.done = [];
    m.data.held = null;   // in the finale: the weapon she came into it with
    p.canFly = true;
    p.instantSwap = T.swapStartup;
  },

  update(world, m) {
    if (!m.armed) m.data.held = null;
    else if (!m.data.held) m.data.held = onWeapon(world.player);
  },

  hook(world, m, name, data) {
    if (name !== 'damage' || m.ending) return;
    const w = data.weapon;
    // Only once she has swapped: a fuse or an arrow from before can land late, and it is of another weapon too.
    if (m.armed && WEAPONS[w] && w !== m.data.held && lastSwapDone(world)) { beginEnding(world, T.rageTime); return; }
    if (m.data.byWeapon[w] === undefined) return;
    m.data.byWeapon[w] += data.amount;
    if (m.data.done.includes(w) || m.data.byWeapon[w] < T.perWeapon) return;
    m.data.done.push(w);
    m.progress = m.data.done.length;
    emit(world, 'motifWeapon', { weapon: w, count: m.progress });
  },

  // The film. Everybody else stands still until it bursts out of her.
  beginEnding(world, m) {
    const p = world.player;
    cancelAttack(p, world);
    p.buffer = null;
    p.stance = null;
    if (p.up.y < 0.99) setUp(p, v(0, 1, 0));
    p.vel = v();
    p.flying = false;
    p.staged = true;
    p.motifHold = m.id;
    setState(p, 'abuse');
    world.enemyTimeScale = 0;
    const floor = groundAt(world, p.pos.x, p.pos.z), dur = U.gather + U.hang + U.land + U.after;
    m.film = true;
    m.data.finish = {
      kind: 'rage', t: 0, dur, floor, from: Math.max(0, p.pos.y - floor), at: v(p.pos.x, floor, p.pos.z),
      fwd: planeDir(p.facing, p.up) || v(0, 0, -1), marks: { burst: U.gather, down: U.gather + U.hang, stand: U.gather + U.hang + U.land }
    };
    emit(world, 'fugueClip', { clip: `${p.weapon}_rageUnlock`, duration: dur });
    emit(world, 'rageGather', { duration: U.gather });
  },

  updateEnding(world, m, input, dt) {
    const f = m.data.finish, p = world.player;
    if (!f) return;
    const was = f.t, { burst: at, down, stand } = f.marks;
    f.t += dt;
    m.endingTime = m.endingDuration;   // Rage Mode's own time has not begun
    p.vel = v();
    p.pos.y = f.floor + height(f.t, f.from);
    if (was < at && f.t >= at) burst(world);
    if (was < stand && f.t >= stand) emit(world, 'quake', { pos: { ...f.at }, radius: 4 });
    world.timeScale = f.t >= at && f.t < at + U.slowFor * U.slow ? U.slow : 1;
    if (f.t >= f.dur) endFilm(world, m);
  },

  // Runs once however the motif ends (expiry, death, win, restart). Flight ends here; the fall after it is safe.
  finish(world, m) {
    const p = world.player;
    if (m.data.finish) endFilm(world, m);
    if (p.flying) {
      p.flying = false;
      if (!p.grounded) p.safeFall = true;
    }
    p.canFly = false;
    p.instantSwap = null;
    p.rageMode = false;
    p.motifDamage = 1;
    p.motifTaken = 1;
  }
};
