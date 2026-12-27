// checkAbuse.mjs <weapon> [n]: numbers for the Abuses of one weapon. Faults, the pose at both ends of the loop, and what touches at each hit.
import { compileClip, sampleCompiled } from '../render/clipMath.js';
import { POSED_BONES } from '../anims/bones.js';
import { pointAt } from '../anims/fk.js';
import { toHer } from '../anims/abuses/stage.js';
import { ABUSES } from '../data/abuses.js';
import { faults } from './checkClips.mjs';
const w = process.argv[2], only = Number(process.argv[3] || 0), mod = (await import('../anims/index.js')).ABUSES;
const LEN = { whip: 0.3, polearm: 2.95, dualKnife: 0.66, rpg: 0.97, bow: 0.7, ballAndChain: 0.5, axe: 0.95 };
const at = (b, t) => { let i = 0; while (i < b.length - 2 && b[i + 1].t <= t) i++; const A = b[i], B = b[i + 1] || A, u = Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t || 1))); return A.ball.map((v, k) => v + (B.ball[k] - v) * u); };
ABUSES[w].forEach((D, i) => {
  const c = mod[D.clip]; if (!c || (only && only !== i + 1)) return;
  const lim = { weapon: 0.6, body: 0.18, turn: 115 };
  const out = [...faults(D.clip, c.attacker, w, false, lim).map((f) => 'HER ' + f), ...faults(D.clip, c.victim, null, true, lim).map((f) => 'VICTIM ' + f)];
  for (const who of ['attacker', 'victim']) {
    const k = compileClip(c[who], POSED_BONES), n = POSED_BONES.length, q = [0, 1].map(() => new Float64Array(n * 4)), h = [0, 1].map(() => new Float64Array(3));
    D.loop.forEach((t, j) => sampleCompiled(k, t / D.duration, n, q[j], h[j]));
    const off = Math.hypot(...[0, 1, 2].map((j) => h[0][j] - h[1][j]));
    if (off > 0.12) out.push(`LOOP ${who} hips jump ${off.toFixed(2)} m`);
    POSED_BONES.forEach((b, j) => { if (b.startsWith('hand')) return; const d = Math.abs([0, 1, 2, 3].reduce((s, m) => s + q[0][j * 4 + m] * q[1][j * 4 + m], 0)), g = (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI; if (g > 45) out.push(`LOOP ${who} ${b} jumps ${g.toFixed(0)} deg`); });
  }
  const touch = D.hits.map((s) => {
    const t = s / D.duration, vic = POSED_BONES.map((b) => [b, toHer(pointAt(c.victim, b, t))]), her = ['hand.R', 'hand.L', 'foot.R', 'foot.L', 'hips'].map((b) => [b, pointAt(c.attacker, b, t)]);
    for (const H of w === 'dualKnife' ? ['R', 'L'] : w === 'bow' ? ['L'] : ['R']) for (let a = 0.15; a <= LEN[w] + 0.01; a += 0.1) her.push([`weapon ${H} ${a.toFixed(2)}`, pointAt(c.attacker, { hand: H, along: a }, t)]);
    if (c.attacker.balls) her.push([w === 'whip' ? 'whip end' : 'ball', at(c.attacker.balls, t)]);
    let best = [9]; for (const [a, p] of her) for (const [b, q] of vic) { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < best[0]) best = [d, a, b]; }
    const low = Math.min(...vic.map(([, q]) => q[1]));
    return `${s}s ${best[1]}>${best[2]} ${best[0].toFixed(2)}m${low < 0.15 ? '' : ` (victim ${low.toFixed(1)} m up)`}`;
  });
  console.log(`${D.clip} ${D.name}: ${out.length ? out.join('; ') : 'no faults'}\n   hits: ${touch.join(' | ')}`);
});
