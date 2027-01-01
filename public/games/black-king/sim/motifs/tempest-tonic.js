// tempest-tonic.js: the goal and the ending of Tempest Tonic. Shift dodges while this motif runs (avenge.js), and only then,
// on the floor and in the air. Every attack she dodges counts toward the goal, and opens whoever made it to
// a counter; the damage done in that window is counted too. With the goal met, one last dodge in the finale starts the
// ending: enemies and projectiles slow down, and she does not. Numbers: data/fraymotifs.js. Spec: docs/game-black-king.md
// section 7.
import { FRAYMOTIFS } from '../../data/fraymotifs.js';
import { beginEnding } from './flow.js';
import { emit } from '../common.js';

const T = FRAYMOTIFS['tempest-tonic'];

export default {
  start(world, m) {
    m.data.counterDamage = 0;
  },

  hook(world, m, name, data) {
    if (name === 'damage') {
      // Only damage dealt while the counter window is open counts.
      if (!data.counter) return;
      m.data.counterDamage += data.amount;
      emit(world, 'motifCounter', { amount: data.amount, total: m.data.counterDamage });
    } else if (name === 'dodge' && !m.ending) {
      m.progress += 1;
      if (m.armed) beginEnding(world, T.endingTime);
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
