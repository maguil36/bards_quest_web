// The renderer asks for clips by name. A wrong name only shows as a missing animation, so check them all here.
import { test, ok } from './kit.mjs';
import { CLIPS } from '../anims/index.js';
import { CLIP_NAMES, ENEMY_CLIPS } from '../data/visuals.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
test('every clip the renderer names exists', () => {
  const names = [...Object.values(CLIP_NAMES), ...Object.values(ENEMY_CLIPS).flatMap((c) => [c.clip, c.move].filter(Boolean))];
  for (const w of Object.values(WEAPONS)) { for (const m of Object.values(w.moves)) names.push(m.clip); for (const a of ABUSES[w.id]) names.push(a.clip); }
  const missing = names.filter((n) => !CLIPS[n]);
  ok(!missing.length, `missing: ${missing.join(', ')}`);
});
