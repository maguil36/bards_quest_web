// The renderer asks for clips by name. A wrong name only shows as a missing animation, so check them all here.
import { test, ok, eq } from './kit.mjs';
import { CLIPS } from '../anims/index.js';
import { CLIP_NAMES, ENEMY_CLIPS } from '../data/visuals.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { WEAPONS } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
import { faults, weaponOf } from '../tools/checkClips.mjs';
import { isPair } from '../anims/index.js';
test('every clip the renderer names exists', () => {
  const names = [...Object.values(CLIP_NAMES), ...Object.values(ENEMY_CLIPS).flatMap((c) => [c.clip, c.move, c.landed].flat().filter(Boolean))];
  for (const l of Object.values(ENEMY_LOOK)) for (const set of [l.clips, l.brokenClips]) for (const c of Object.values(set || {})) names.push(...[c.clip, c.move, c.enraged].flat().filter(Boolean));
  for (const l of Object.values(ENEMY_LOOK)) for (const a of Object.values(l.attacks || {})) names.push(a.clip);
  for (const w of Object.values(WEAPONS)) { for (const m of Object.values(w.moves)) names.push(m.clip); for (const a of ABUSES[w.id]) if (!a.draft) names.push(a.clip); }
  const missing = names.filter((n) => !CLIPS[n]);
  ok(!missing.length, `missing: ${missing.join(', ')}`);
});
test('the whip tip flies out to each move\'s real reach', () => {
  for (const [k, m] of Object.entries(WEAPONS.whip.moves)) {
    if (!m.reach) continue;   // a throw: the one on the whip flies, not the tip
    const far = Math.max(...CLIPS[m.clip].balls.map((b) => Math.hypot(b.ball[0], b.ball[2])));
    ok(Math.abs(far - m.reach) < 0.01, `${k}: tip ${far}, reach ${m.reach}`);
    for (let i = 1; i < CLIPS[m.clip].balls.length; i++) ok(CLIPS[m.clip].balls[i].t > CLIPS[m.clip].balls[i - 1].t, `${k}: tip times out of order`);
  }
});

test('no clip pushes a weapon or a foot through the floor, and no joint snaps', () => {
  const bad = [], lim = { weapon: 0.7, body: 0.2, turn: 80 };   // looser than the tool: a slam may bite into the floor
  for (const [name, c] of Object.entries(CLIPS)) {
    const id = weaponOf(name);
    // The limit is a turning speed: a clip of 4 s turns further in 1/120 of its length than one of 2.6 s.
    const l2 = { ...lim, turn: lim.turn * Math.max(1, c.duration / 2.6) };
    const list = isPair(c) ? [...faults(name, c.attacker, id, false, l2), ...faults(name, c.victim, null, true, l2)] : faults(name, c, id, false, lim);
    if (list.length) bad.push(`${name}: ${list.join('; ')}`);
  }
  eq(bad.join(' | '), '', 'faults (node tools/checkClips.mjs lists them)');
});
