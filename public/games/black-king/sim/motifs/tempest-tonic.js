// tempest-tonic.js: Avenge becomes a dodge (avenge.js). A dodge that a hit misses opens the counter window, and the
// damage done in that window is counted. A perfect dodge in the last few seconds starts the ending: enemies and
// projectiles slow down, and she does not. Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md section 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { arm, disarm, beginEnding } from './flow.js';

const T = FRAYMOTIFS['tempest-tonic'];
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

export default {
  start(world, m) {
    m.data.counterDamage = 0;
  },

  // Runs each step of the countdown. Checked every step, so an Extend that pushes the time left above the window
  // takes the arming away again.
  update(world, m) {
    if (m.ending) return;
    const left = m.duration - m.time;
    if (left <= T.lastWindow) arm(world);
    else disarm(world);
  },

  hook(world, m, name, data) {
    if (name === 'damage') {
      // Only damage dealt while the counter window is open counts.
      if (!data.counter) return;
      m.data.counterDamage += data.amount;
      emit(world, 'motifCounter', { amount: data.amount, total: m.data.counterDamage });
    } else if (name === 'dodge') {
      // Only a perfect dodge while armed starts the ending. Before the window it gives a counter and nothing more.
      if (!data.perfect || !m.armed || m.ending) return;
      m.progress = 1;
      beginEnding(world, T.endingTime);
    }
  },

  // Slow the enemies for the whole ending. She stays at full speed, so her dodges and attacks keep their timing.
  beginEnding(world) {
    world.enemyTimeScale = T.slow;
  },

  finish(world) {
    world.enemyTimeScale = 1;
  }
};
