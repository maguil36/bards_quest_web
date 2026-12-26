// The renderer asks for clips by name. A wrong name only shows as a missing animation, so check them all here.
import { test, ok } from './kit.mjs';
import { CLIPS } from '../anims/index.js';
import { CLIP_NAMES, ENEMY_CLIPS } from '../data/visuals.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
test('every clip the renderer names exists', () => {
  const names = [...Object.values(CLIP_NAMES), ...Object.values(ENEMY_CLIPS).flatMap((c) => [c.clip, c.move].filter(Boolean))];
  for (const l of Object.values(ENEMY_LOOK)) for (const set of [l.clips, l.brokenClips]) for (const c of Object.values(set || {})) names.push(c.clip, ...(c.move ? [c.move] : []));
  for (const l of Object.values(ENEMY_LOOK)) for (const a of Object.values(l.attacks || {})) names.push(a.clip);
  for (const w of Object.values(WEAPONS)) { for (const m of Object.values(w.moves)) names.push(m.clip); for (const a of ABUSES[w.id]) names.push(a.clip); }
  const missing = names.filter((n) => !CLIPS[n]);
  ok(!missing.length, `missing: ${missing.join(', ')}`);
});
test('the whip tip flies out to each move\'s real reach', () => {
  for (const [k, m] of Object.entries(WEAPONS.whip.moves)) {
    const far = Math.max(...CLIPS[m.clip].balls.map((b) => Math.hypot(b.ball[0], b.ball[2])));
    ok(Math.abs(far - m.reach) < 0.01, `${k}: tip ${far}, reach ${m.reach}`);
    for (let i = 1; i < CLIPS[m.clip].balls.length; i++) ok(CLIPS[m.clip].balls[i].t > CLIPS[m.clip].balls[i - 1].t, `${k}: tip times out of order`);
  }
});
