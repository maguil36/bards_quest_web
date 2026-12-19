// attacks.js: the damaging strife options: AGGRIEVE (and its wound-up ball and chain smash), ASSAULT, ASSAIL, ANNIHILATE, ADJUDGE.
// Each is { duration, hitAt, still?, run(s) } for runStrifeAnim (shared.js). Times are ms from the start, in 40 ms frames.
// `s.info.didHit === false` is a miss: no impact flash or knock (the engine plays the target's dodge and MISS at hitAt).

import { FRAME, rim } from './shared.js';
import { ART, ringArt } from './art.js';

const F = FRAME;

// The target is knocked back along the line of the attack and recovers in stepped frames.
export function knockback(s, t, d = 34, tilt = 12) {
  const at = (p, r, flash) => ({ x: s.ux * d * s.sc * p, y: s.uy * d * s.sc * p * 0.3, r: s.dir * tilt * r, filter: flash ? 'brightness(1.6) saturate(1.4)' : '' });
  s.pose('T', t, [at(0.4, 0.35, true), at(0.8, 0.75, true), at(1, 1, true), null, null, null, null, at(0.6, 0.6), at(0.3, 0.25), {}, 'rest']);
}

// The attacker's hop back from the contact pose to where it stood, 3 stepped frames.
export function hopBack(s, t) {
  s.pose('A', t, [s.lunge(0.66, { y: -10 * s.sc, s: 1.04 }), s.lunge(0.33, { y: -14 * s.sc }), s.lunge(0.08, { y: -5 * s.sc }), 'rest']);
}

// A slash streak across `box`: a bar through its centre at `deg`, grown from one end in 2 frames, thinned, gone.
export function slash(s, t, box, deg, { len = 0.8, cls = 'sfx-slash', dx = 0, dy = 0 } = {}) {
  const L = Math.max(box.w, box.h) * len;
  const rad = deg * Math.PI / 180;
  const cx = box.x + dx, cy = box.y + dy;
  s.at(t, () => {
    const b = s.bar(cls, cx - Math.cos(rad) * L / 2, cy - Math.sin(rad) * L / 2, cx + Math.cos(rad) * L / 2, cy + Math.sin(rad) * L / 2, 5 * s.sc);
    s.steps(b, t, [{ sx: 0.35 }, { sx: 1 }, { sx: 1, sy: 0.5 }, { sx: 1, sy: 0.25, o: 0.7 }, { remove: true }]);
  });
}

// ---- AGGRIEVE: the standard weapon strike. A wind-up, a dash with speed lines, a white slash across the target. ----
export const AGGRIEVE = {
  duration: 720,
  hitAt: 160,
  run(s) {
    const hit = s.info.didHit !== false;
    const back = (p) => ({ x: -s.ux * p * s.sc, y: -s.uy * p * s.sc });
    s.pose('A', 0, [{ ...back(6), sx: 1.04, sy: 0.95 }, { ...back(12), sx: 1.06, sy: 0.92 }, null,
      s.lunge(0.55, { sx: 1.18, filter: 'brightness(1.3)' }), s.lunge(1, { s: 1.1 })]);
    // Speed lines behind the dash.
    s.at(120, () => {
      [-0.3, 0, 0.3].forEach((k, i) => {
        const x = s.A.x + s.lungeV.x * 0.4 - s.uy * k * s.A.h, y = s.A.y + s.lungeV.y * 0.4 + s.ux * k * s.A.h;
        const len = (50 + i * 14) * s.sc;
        const ln = s.bar('sfx-speedline', x, y, x - s.ux * len, y - s.uy * len, 2 * s.sc + 1);
        s.steps(ln, 120, [{}, { x: s.lungeV.x * 0.45, y: s.lungeV.y * 0.45 }, { x: s.lungeV.x * 0.5, y: s.lungeV.y * 0.5, o: 0.5 }, { remove: true }]);
      });
    });
    if (hit) {
      s.flash(160);
      slash(s, 160, s.T, s.dir > 0 ? 35 : 145);
      knockback(s, 160);
    } else {
      slash(s, 160, s.T, s.dir > 0 ? 35 : 145, { dy: -s.T.h * 0.55, cls: 'sfx-slash sfx-whiff' });
    }
    hopBack(s, hit ? 320 : 200);
  }
};

// ---- AGGRIEVE with the ball and chain wound up (x3): the standard strike, then an orange flash, a heavy shake and "x3". ----
export const CHAIN_SMASH = {
  ...AGGRIEVE,
  run(s) {
    AGGRIEVE.run(s);
    if (s.info.didHit === false) return;
    s.flash(160, '#ff8a00', 0.45);
    s.shake(160, 9);
    s.at(200, () => s.kill(s.text('x3', s.T.x, s.T.top - 14 * s.sc, 'sfx-text-o', 18), 640));
  }
};

// ---- ASSAULT: a heavy charge. A crouch with a red rim, a long charge with a red trail, a shockwave and a big knock. ----
export const ASSAULT = {
  duration: 1120,
  hitAt: 400,
  run(s) {
    const hit = s.info.didHit !== false;
    const red = rim('#ff1744', 2), red3 = rim('#ff1744', 3);
    const back = (p) => ({ x: -s.ux * p * s.sc, y: -s.uy * p * s.sc });
    s.pose('A', 0, [
      { ...back(6), sx: 1.05, sy: 0.93, filter: red }, { ...back(10), sx: 1.08, sy: 0.9 }, { ...back(14), sx: 1.1, sy: 0.87, filter: red },
      { ...back(14), sx: 1.1, sy: 0.87 }, { ...back(16), sx: 1.12, sy: 0.85, filter: red3 }, { ...back(16), sx: 1.12, sy: 0.85 },
      { ...back(18), sx: 1.12, sy: 0.84, filter: red3 },
      s.lunge(0.35, { sx: 1.25, sy: 0.92, filter: 'brightness(1.4)' }), s.lunge(0.75, { sx: 1.25, sy: 0.92, filter: 'brightness(1.4)' }),
      s.lunge(hit ? 1.04 : 1.25, { s: 1.12 })]);
    // Dust kicked up behind the feet while it crouches.
    s.at(80, () => {
      [0, 1].forEach((i) => {
        const p = s.el('sfx-smoke', { x: s.A.x - s.ux * s.A.w * (0.3 + i * 0.2), y: s.A.feet - 8 * s.sc, w: 8 * s.u, h: 7 * s.u, art: ART.smoke });
        s.steps(p, 80 + i * F, [{ s: 0.6 }, { s: 0.9, y: -4 * s.sc }, { s: 1, y: -8 * s.sc, o: 0.7 }, { s: 1.1, y: -12 * s.sc, o: 0.4 }, { remove: true }], 2 * F);
      });
    });
    // The red trail of the charge.
    s.at(280, () => {
      const tr = s.bar('sfx-trail', s.A.x, s.A.y, s.A.x + s.lungeV.x, s.A.y + s.lungeV.y, 12 * s.sc);
      s.steps(tr, 280, [{ sx: 0.35 }, { sx: 0.75 }, { sx: 1 }, null, { sx: 1, sy: 0.6, o: 0.7 }, { sx: 1, sy: 0.35, o: 0.4 }, { remove: true }]);
    });
    if (hit) {
      s.flash(400, '#fff', 0.7);
      s.shake(400, 8);
      s.at(400, () => {
        const sz = s.T.h * 0.7;
        const ring = s.el('sfx-ring', { x: s.T.x, y: s.T.y, w: sz, h: sz, art: ringArt(16, '#ffffff', { thick: 2 }) });
        s.steps(ring, 400, [{ s: 0.6 }, { s: 1.2 }, { s: 1.8, o: 0.8 }, { s: 2.3, o: 0.5 }, { s: 2.7, o: 0.25 }, { remove: true }]);
        const ring2 = s.el('sfx-ring', { x: s.T.x, y: s.T.y, w: sz, h: sz, art: ringArt(16, '#ff1744', { thick: 2 }) });
        s.steps(ring2, 440, [{ s: 0.5 }, { s: 1 }, { s: 1.4, o: 0.7 }, { s: 1.8, o: 0.35 }, { remove: true }]);
      });
      knockback(s, 400, 54, 16);
      s.pose('A', 640, [s.lunge(0.6, { y: -8 * s.sc }), s.lunge(0.3, { y: -10 * s.sc }), s.lunge(0.05), 'rest']);
    } else {
      s.pose('A', 480, [s.lunge(1.1), s.lunge(0.6, { y: -8 * s.sc }), s.lunge(0.3, { y: -10 * s.sc }), s.lunge(0.05), 'rest']);
    }
  }
};

// ---- ASSAIL: a flurry. The attacker blinks onto the target and strikes once per hit, each slash at a new angle. ----
const ASSAIL_ANGLES = [-35, 30, -70, 60, 10, -50];
const assailHits = (s) => (s.info.didHit === false ? 1 : Math.max(1, Math.min(6, s.info.hits || 3)));
export const ASSAIL = {
  duration: (s) => 200 + assailHits(s) * 160 + 280,
  hitAt: 200,
  run(s) {
    const hit = s.info.didHit !== false;
    const n = assailHits(s);
    s.pose('A', 0, [{ x: -s.ux * 8 * s.sc, sx: 1.04, sy: 0.94 }, null, { x: -s.ux * 10 * s.sc, filter: 'brightness(2.2)' }, s.lunge(1, { filter: 'brightness(1.5)' }), s.lunge(1)]);
    // The blink leaves a white afterimage where the attacker stood.
    s.at(120, () => {
      const g = s.ghost(s.A, '#ffffff');
      s.steps(g, 120, [{ o: 0.8 }, { o: 0.5 }, { o: 0.25 }, { remove: true }]);
    });
    for (let i = 0; i < n; i++) {
      const t = 200 + i * 160;
      const side = i % 2 ? 1 : -1;
      s.pose('A', t, [s.lunge(1, { x: s.ux * 6 * s.sc, r: s.dir * (side > 0 ? 8 : -6), sx: 1.08 }), null, s.lunge(0.94, { r: 0 })]);
      const dx = (s.rand() - 0.5) * s.T.w * 0.35, dy = (s.rand() - 0.5) * s.T.h * 0.35;
      if (hit) {
        slash(s, t, s.T, ASSAIL_ANGLES[i % ASSAIL_ANGLES.length], { len: 0.6, dx, dy, cls: i % 2 ? 'sfx-slash sfx-slash-y' : 'sfx-slash' });
        s.at(t + F, () => {
          const sp = s.el('sfx-star', { x: s.T.x + dx, y: s.T.y + dy, w: 7 * s.u, h: 7 * s.u, art: ART.star });
          s.steps(sp, t + F, [{ s: 0.8 }, { s: 1.4 }, { s: 1, o: 0.6 }, { remove: true }]);
        });
        s.pose('T', t, [{ x: s.ux * 8 * s.sc * (i % 2 ? 0.6 : 1), r: s.dir * (i % 2 ? -4 : 5), filter: 'brightness(1.7)' }, null, { x: s.ux * 3 * s.sc, r: 0 }]);
      } else {
        slash(s, t, s.T, ASSAIL_ANGLES[0], { len: 0.6, dy: -s.T.h * 0.6, cls: 'sfx-slash sfx-whiff' });
      }
    }
    const end = 200 + n * 160;
    if (hit) { s.flash(end - 160, '#fff', 0.4); s.pose('T', end, ['rest']); }
    hopBack(s, end);
  }
};

// ---- ANNIHILATE: a big wind-up beam. An orb gathers at the weapon with sparks drawn in, then a thick beam crosses. ----
export const ANNIHILATE = {
  duration: 1180,
  hitAt: 560,
  run(s) {
    const hit = s.info.didHit !== false;
    const M = { x: s.A.x + s.dir * s.A.w * 0.42, y: s.A.y - s.A.h * 0.08 };
    const glow = rim('#fff59d', 2);
    const aim = [];
    for (let i = 0; i < 12; i++) aim.push({ x: -s.ux * 4 * s.sc, sx: 1.02, sy: 0.99, filter: i % 2 ? '' : glow });
    s.pose('A', 0, aim);
    // The orb grows in stepped sizes.
    const orbSize = 12 * s.u;
    const orb = s.el('sfx-orb', { x: M.x, y: M.y, w: orbSize, h: orbSize, art: ringArt(11, '#ffffff', { thick: 2, fill: '#ffe600' }) });
    const grow = [];
    for (let i = 0; i < 12; i++) grow.push({ s: 0.25 + i * 0.08, o: i % 2 ? 0.8 : 1 });
    s.steps(orb, 0, grow);
    // Sparks drawn into the orb, two waves.
    [0, 200].forEach((t0) => {
      s.at(t0, () => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + t0;
          const R = 60 * s.sc;
          const b = s.el('sfx-bit', { x: M.x + Math.cos(a) * R, y: M.y + Math.sin(a) * R, w: 2 * s.u, h: 2 * s.u });
          s.steps(b, t0, [0, 1, 2, 3, 4].map((k) => ({ x: -Math.cos(a) * R * k / 5, y: -Math.sin(a) * R * k / 5 })).concat([{ remove: true }]));
        }
      });
    });
    // The beam: from the orb through the target (a miss passes over its head).
    const tgt = hit ? { x: s.T.x, y: s.T.y } : { x: s.T.x, y: s.T.top - 30 * s.sc };
    const d = Math.hypot(tgt.x - M.x, tgt.y - M.y) || 1;
    const end = { x: tgt.x + (tgt.x - M.x) / d * s.T.w * 0.7, y: tgt.y + (tgt.y - M.y) / d * s.T.w * 0.7 };
    s.at(480, () => {
      const beam = s.bar('sfx-beam', M.x, M.y, end.x, end.y, 22 * s.sc);
      const core = document.createElement('div');
      core.className = 'sfx-beam-core';
      beam.appendChild(core);
      s.steps(beam, 480, [{ sx: 0.35, sy: 0.3 }, { sx: 1, sy: 0.6 }, { sx: 1, sy: 1 }, { sx: 1, sy: 0.75 }, { sx: 1, sy: 1.1 }, { sx: 1, sy: 0.8 },
        { sx: 1, sy: 1 }, { sx: 1, sy: 0.55 }, { sx: 1, sy: 0.25 }, { remove: true }]);
    });
    s.steps(orb, 480, [{ s: 1.4 }, { s: 1.3 }, null, null, null, null, null, { s: 0.9 }, { s: 0.5 }, { remove: true }]);
    s.pose('A', 480, [{ x: -s.ux * 10 * s.sc, sx: 0.96, filter: 'brightness(1.6)' }, { x: -s.ux * 9 * s.sc }, null, null, null, null, null, { x: -s.ux * 4 * s.sc }, 'rest']);
    if (hit) {
      s.flash(560, '#fff', 0.6);
      s.shake(560, 7);
      s.at(560, () => {
        const b = s.el('sfx-burst', { x: s.T.x, y: s.T.y, w: 11 * s.u * 1.4, h: 11 * s.u * 1.4, art: ART.burst });
        s.steps(b, 560, [{ s: 0.6 }, { s: 1.2 }, { s: 1.6 }, { s: 1.3, o: 0.6 }, { remove: true }]);
      });
      knockback(s, 560, 26, 9);
    }
  }
};

// ---- ADJUDGE: the animal companion bounds in from behind, pounces, rakes three claw marks and leaps away. ----
export const ADJUDGE = {
  duration: 1120,
  hitAt: 560,
  run(s) {
    const hit = s.info.didHit !== false;
    s.pose('A', 0, [{ x: s.ux * 4 * s.sc, r: s.dir * 4 }, null, null, { x: s.ux * 6 * s.sc, r: s.dir * 6 }, null, null, null, null, null, null, null, null, null, 'rest']);
    const w = 21 * s.u * 1.2, h = 12 * s.u * 1.2;
    const start = { x: s.A.x - s.dir * s.A.w * 0.6, y: s.A.feet - h / 2 };
    const stop = { x: s.T.x - s.dir * s.T.w * 0.75, y: s.T.feet - h / 2 };
    const beast = s.el('sfx-beast', { x: start.x, y: start.y, w, h, art: ART.beastA });
    const fr = [];
    for (let i = 0; i < 10; i++) {
      const p = i / 9;
      fr.push({ x: (stop.x - start.x) * p, y: (stop.y - start.y) * p - Math.abs(Math.sin(i * Math.PI / 2)) * 12 * s.sc, sx: s.dir, art: i % 2 ? ART.beastB : ART.beastA });
    }
    s.steps(beast, 80, fr);
    // The pounce: up and onto the target.
    const onT = { x: s.T.x - start.x, y: s.T.y - s.T.h * 0.15 - start.y };
    s.steps(beast, 480, [{ x: (onT.x + stop.x - start.x) / 2, y: onT.y - s.T.h * 0.35, r: s.dir * -20, sx: s.dir, art: ART.beastA },
      { x: onT.x, y: onT.y, r: s.dir * 12, sx: s.dir }, null, null, null]);
    if (hit) {
      [0, 1, 2].forEach((i) => {
        const t = 560 + i * F;
        s.at(t, () => {
          const off = (i - 1) * 14 * s.sc;
          const x1 = s.T.x - s.dir * 18 * s.sc + off, y1 = s.T.y - s.T.h * 0.3;
          const c = s.bar('sfx-claw', x1, y1, x1 + s.dir * 22 * s.sc, y1 + s.T.h * 0.55, 4 * s.sc);
          s.steps(c, t, [{ sx: 0.4 }, { sx: 1 }, null, { sx: 1, sy: 0.5, o: 0.7 }, { remove: true }]);
        });
      });
      s.flash(560, '#fff', 0.45);
      knockback(s, 560, 24, 8);
    }
    // The leap away, back past the attacker and out.
    const away = (p, up) => ({ x: onT.x + (start.x - s.dir * 140 * s.sc - start.x - onT.x) * p, y: onT.y * (1 - p) - up * s.sc, sx: -s.dir, art: p < 0.5 ? ART.beastA : ART.beastB });
    s.steps(beast, 720, [away(0.15, 30), away(0.35, 40), away(0.55, 30), away(0.75, 12), away(1, 0), { remove: true }]);
  }
};
