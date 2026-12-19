// status.js: the stat and status strife options: AGGRESS, ACCOST, ABUSE, AVOID, ALIGN, ANALYZE, AMELIORATE, ANTAGONIZE,
// APOLOGIZE, ABSTAIN, ACCUSE, AFFLICT. Each is { duration, still?, run(s) } for runStrifeAnim (shared.js); the stat raise / lower
// effect (battleStatFx.js) plays after it, as before. Times are ms from the start, in 40 ms frames.

import { FRAME, rim } from './shared.js';
import { ART, ringArt, reticleArt } from './art.js';

const F = FRAME;

// ---- AGGRESS: a power-up flex. Squash, stretch up with a red rim, rays burst out, flames lick up around the feet. ----
export const AGGRESS = {
  duration: 920,
  still: 240,
  run(s) {
    const red = rim('#ff5722', 2);
    const j = 2 * s.sc;
    s.pose('A', 0, [{ sx: 1.06, sy: 0.92 }, { sx: 1.1, sy: 0.86, y: 2 * s.sc }, { sx: 0.94, sy: 1.12, y: -6 * s.sc, filter: red },
      { sx: 0.96, sy: 1.08, y: -4 * s.sc }, { x: j, sx: 1.02, sy: 1.04, filter: red }, { x: -j, sx: 1.02, sy: 1.04 }, { x: j, sx: 1.02, sy: 1.04, filter: red },
      { x: -j, sx: 1.02, sy: 1.04 }, { x: j / 2, filter: red }, { x: -j / 2 }, { filter: red }, {}, { filter: red }, {}, 'rest']);
    // Eight rays burst out of the body.
    s.at(80, () => {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + Math.PI / 8;
        const R = s.A.h * 0.42, L = 16 * s.sc;
        const x = s.A.x + Math.cos(a) * R, y = s.A.y + Math.sin(a) * R * 0.9;
        const ray = s.bar(i % 2 ? 'sfx-ray sfx-ray-y' : 'sfx-ray', x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 3 * s.sc);
        s.steps(ray, 80, [{}, { x: Math.cos(a) * 10 * s.sc, y: Math.sin(a) * 10 * s.sc }, { x: Math.cos(a) * 18 * s.sc, y: Math.sin(a) * 18 * s.sc, o: 0.6 }, { remove: true }]);
      }
    });
    // Flame tongues rise from the feet, two waves.
    const fw = 5 * s.u * 0.9, fh = 9 * s.u * 0.9;
    [80, 400].forEach((t0, wave) => {
      for (let i = 0; i < 6; i++) {
        const t = t0 + (i % 3) * F;
        s.at(t, () => {
          const fl = s.el('sfx-flame', { x: s.A.left + s.A.w * (0.1 + i * 0.16), y: s.A.feet + 2 * s.sc, w: fw, h: fh, at: 'bc', art: ART.flame });
          const up = (k) => -k * 9 * s.sc;
          s.steps(fl, t, [{ s: 0.5 }, { s: 0.8, y: up(1) }, { s: 1, y: up(2) }, { sx: 0.8, sy: 1.1, y: up(3), o: 0.85 }, { s: 0.7, y: up(4), o: 0.6 }, { s: 0.5, y: up(5), o: 0.3 }, { remove: true }]);
        });
      }
      if (wave === 0) s.at(t0, () => s.kill(s.text('POWER UP', s.A.x, s.A.top - 14 * s.sc, 'sfx-text-r sfx-blink', 8), 760));
    });
  }
};

// ---- ACCOST: a menacing lean-in, jagged shout lines fly at the target, "!!" over the head, the target flinches. ----
export const ACCOST = {
  duration: 920,
  still: 320,
  run(s) {
    const lean = (p) => ({ x: s.ux * 26 * s.sc * p, y: s.uy * 26 * s.sc * p, r: s.dir * 8 * p, s: 1 + 0.12 * p });
    s.pose('A', 0, [{ sy: 1.04, y: -2 * s.sc }, { sx: 1.05, sy: 1.05 }, null, null, lean(0.6), lean(1), null, null, null, null, null, null, null, null, null, null,
      lean(0.5), {}, 'rest']);
    const head = { x: s.A.x + s.dir * s.A.w * 0.3 + s.ux * 26 * s.sc, y: s.A.top + s.A.h * 0.22 };
    [200, 400].forEach((t0) => {
      s.at(t0, () => {
        [-25, 0, 25].forEach((ang) => {
          const deg = (s.dir > 0 ? 0 : 180) + ang + Math.atan2(s.uy, Math.abs(s.ux)) * 180 / Math.PI * s.dir;
          const rad = deg * Math.PI / 180;
          const z = s.el('sfx-zig', { x: head.x, y: head.y, w: 12 * s.u * 0.8, h: 4 * s.u * 0.8, art: ART.zig });
          z._base = { r: deg };
          const st = 16 * s.sc;
          s.steps(z, t0, [1, 2, 3, 4].map((k) => ({ x: Math.cos(rad) * st * k, y: Math.sin(rad) * st * k, o: k > 3 ? 0.5 : 1 })).concat([{ remove: true }]));
        });
      });
    });
    s.at(200, () => {
      const t = s.text('!!', s.A.x + s.dir * s.A.w * 0.05, s.A.top - 10 * s.sc, 'sfx-text-r', 18);
      const jit = [];
      for (let i = 0; i < 11; i++) jit.push({ x: (i % 2 ? 2 : -2) * s.sc, y: (i % 3 - 1) * s.sc });
      s.steps(t, 200, jit.concat([{ remove: true }]));
    });
    s.pose('T', 240, [{ x: s.ux * 8 * s.sc, s: 0.95, r: -s.dir * 4 }, { x: s.ux * 10 * s.sc, s: 0.93, r: -s.dir * 5 }, null, null, null, null, null, null,
      { x: s.ux * 4 * s.sc, s: 0.97 }, 'rest']);
  }
};

// ---- ABUSE: armour plates lock around the target, crack, and shatter off it in tumbling pieces. ----
export const ABUSE = {
  duration: 1000,
  still: 360,
  run(s) {
    s.pose('A', 0, [{ x: -s.ux * 6 * s.sc }, s.lunge(0.25, { sx: 1.1 }), s.lunge(0.32, { sx: 1.12 }), null, s.lunge(0.1), 'rest']);
    const T = s.T, pw = T.w * 0.5, ph = T.h * 0.32;
    const plates = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const i = r * 2 + c;
        const x = T.x + (c - 0.5) * pw, y = T.y + (r - 1) * ph;
        const t = 120 + Math.floor(i / 2) * F;
        s.at(t, () => {
          const p = s.el('sfx-plate', { x, y, w: pw - 2, h: ph - 2, o: 0 });
          plates[i] = { el: p, x, y };
          s.steps(p, t, [{ o: 1, s: 1.15 }, { s: 1 }]);
        });
      }
    }
    s.at(280, () => plates.forEach((p) => p && p.el.classList.add('sfx-plate-hit')));
    s.at(320, () => plates.forEach((p) => {
      if (!p) return;
      p.el.classList.remove('sfx-plate-hit');
      const cr = document.createElement('div');
      cr.className = 'sfx-crack';
      cr.style.backgroundImage = ART.crack.url;
      p.el.appendChild(cr);
    }));
    // The shatter: each plate flies off away from the centre, spinning and falling.
    s.at(440, () => plates.forEach((p, i) => {
      if (!p) return;
      const vx = (p.x - T.x) / (pw / 2) || (i % 2 ? 1 : -1), vy = (p.y - T.y) / ph;
      const spin = (i % 2 ? 1 : -1) * (25 + i * 6);
      const fr = [];
      for (let k = 1; k <= 8; k++) fr.push({ x: vx * 10 * s.sc * k, y: (vy * 6 * k + 1.6 * k * k) * s.sc, r: spin * k, s: 1 - k * 0.06, o: k > 5 ? 1 - (k - 5) * 0.3 : 1 });
      s.steps(p.el, 440, fr.concat([{ remove: true }]));
    }));
    s.at(440, () => {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.3;
        const b = s.el('sfx-shard', { x: T.x, y: T.y, w: 3 * s.u * 0.8, h: 3 * s.u * 0.8 });
        s.steps(b, 440, [1, 2, 3, 4, 5].map((k) => ({ x: Math.cos(a) * 14 * s.sc * k, y: (Math.sin(a) * 12 * k + 2 * k * k) * s.sc, r: 45 * k })).concat([{ remove: true }]));
      }
    });
    s.flash(440, '#fff', 0.3);
    s.pose('T', 440, [{ x: s.ux * 6 * s.sc, filter: 'brightness(1.5)' }, { x: s.ux * 3 * s.sc }, {}, 'rest']);
  }
};

// ---- AVOID: quick side-steps, each leaving a cyan afterimage that fades in steps. ----
export const AVOID = {
  duration: 840,
  still: 240,
  run(s) {
    // Offsets from where it stands (negative = away from the target), back and forth, one dodge every 2 frames.
    const pts = [[-34, 0], [22, -14], [-50, -6], [14, -20], [-24, 0], [0, 0]].map(([a, b]) => ({ x: s.dir * a * s.sc, y: b * s.sc }));
    s.pose('A', 0, pts.map((p, i) => ({ x: p.x, y: p.y, filter: i % 2 ? 'brightness(1.4)' : '' })).concat(['rest']), 2 * F);
    let prev = { x: 0, y: 0 };
    pts.forEach((p, i) => {
      const t = i * 2 * F;
      const from = { ...prev };
      s.at(t, () => {
        const g = s.ghost({ ...s.A, x: s.A.x + from.x, y: s.A.y + from.y }, i % 2 ? '#40c4ff' : '#80deea');
        s.steps(g, t, [{ o: 0.6 }, { o: 0.42 }, { o: 0.25 }, { o: 0.1 }, { remove: true }], 2 * F);
      });
      prev = p;
    });
    // Whoosh ticks beside the dodges.
    s.at(80, () => {
      for (let i = 0; i < 3; i++) {
        const x = s.A.x - s.dir * s.A.w * (0.55 + i * 0.08), y = s.A.y + (i - 1) * s.A.h * 0.22;
        const ln = s.bar('sfx-speedline sfx-speedline-c', x, y, x - s.dir * 18 * s.sc, y, 2 * s.sc + 1);
        s.steps(ln, 80, [{}, { x: -s.dir * 6 * s.sc }, { x: -s.dir * 12 * s.sc, o: 0.5 }, { remove: true }], 2 * F);
      }
    });
  }
};

// ---- ALIGN: a reticle spins down onto the target and locks (green to red), a laser sight joins it to the attacker. ----
export const ALIGN = {
  duration: 900,
  still: 320,
  run(s) {
    const size = Math.max(s.T.w, s.T.h) * 0.7;
    const seek = reticleArt(17, '#00e676'), lock = reticleArt(17, '#ff1744');
    const ret = s.el('sfx-reticle', { x: s.T.x, y: s.T.y, w: size, h: size, art: seek });
    s.steps(ret, 0, [{ s: 2.6, r: 45 }, { s: 2.2, r: 36 }, { s: 1.8, r: 27 }, { s: 1.5, r: 18 }, { s: 1.25, r: 9 }, { s: 1.08, r: 0 }, { s: 1 },
      { s: 0.92, art: lock }, { s: 1 }, null, { o: 0 }, { o: 1 }, { o: 0 }, { o: 1 }, null, null, null, null, null, null, { o: 0.5 }, { remove: true }]);
    s.at(320, () => s.kill(s.text('LOCK', s.T.x, s.T.y + size / 2 + 8 * s.sc, 'sfx-text-r sfx-blink', 8), 820));
    const eye = { x: s.A.x + s.dir * s.A.w * 0.3, y: s.A.top + s.A.h * 0.25 };
    s.at(280, () => {
      const laser = s.bar('sfx-laser', eye.x, eye.y, s.T.x, s.T.y, Math.max(1.5, 2 * s.sc));
      s.steps(laser, 280, [{ o: 1 }, { o: 0.4 }, { o: 1 }, { o: 0.4 }, { o: 1 }, null, null, { o: 0.4 }, { o: 1 }, null, null, { o: 0.5 }, { remove: true }]);
    });
    s.pose('A', 0, [{ x: -s.ux * 2 * s.sc, sx: 1.02 }, null, null, null, null, null, null, { x: -s.ux * 2 * s.sc, sx: 1.02, filter: 'brightness(1.3)' }, { x: -s.ux * 2 * s.sc, sx: 1.02 }]);
    s.pose('A', 800, ['rest']);
  }
};

// ---- ANALYZE: a green scan bar sweeps the target down and up over a grid cut to its shape; the weak point is marked. ----
export const ANALYZE = {
  duration: 1000,
  still: 680,
  run(s) {
    const T = s.T;
    s.pose('A', 0, [{ x: s.ux * 6 * s.sc, r: s.dir * 3 }]);
    s.pose('A', 640, ['rest']);
    const grid = s.el('sfx-grid', { x: T.x, y: T.y, w: T.w, h: T.h, o: 0 });
    if (T.src) { grid.style.maskImage = `url("${T.src}")`; grid.style.webkitMaskImage = `url("${T.src}")`; }
    s.steps(grid, 40, [{ o: 0.55 }, null, { o: 0.35 }, { o: 0.55 }, null, null, { o: 0.4 }, { o: 0.55 }]);
    s.steps(grid, 680, [{ o: 0.3 }, { o: 0.55 }, { o: 0.2 }, null, null, null, { o: 0 }]);
    const bar = s.el('sfx-scan', { x: T.x, y: T.top, w: T.w * 1.25, h: 3 * s.sc + 1 });
    const down = [], up = [];
    for (let i = 0; i <= 8; i++) down.push({ y: T.h * i / 8 });
    for (let i = 7; i >= 0; i--) up.push({ y: T.h * i / 8 });
    s.steps(bar, 0, down.concat(up, [{ remove: true }]));
    const side = T.x - s.dir * 0 + (s.dir > 0 ? T.w * 0.55 : -T.w * 0.55);
    ['>SCAN', '>DEF ??', '>WEAK PT'].forEach((line, i) => {
      s.at(160 + i * 160, () => {
        const t = s.text(line, side + (s.dir > 0 ? 18 : -18) * s.sc, T.top + 10 * s.sc + i * 11 * s.sc, 'sfx-text-g', 7);
        t.classList.add(s.dir > 0 ? 'sfx-text-left' : 'sfx-text-right');
        s.kill(t, 960);
      });
    });
    s.at(680, () => {
      const wx = T.x - s.dir * T.w * 0.1, wy = T.y - T.h * 0.15;
      const d = s.el('sfx-diamond sfx-blink', { x: wx, y: wy, w: 7 * s.u * 0.8, h: 7 * s.u * 0.8, art: ART.diamond });
      s.steps(d, 680, [{ s: 1.6 }, { s: 1 }]);
      s.kill(d, 960);
      s.kill(s.text('CRIT+', wx, wy - 14 * s.sc, 'sfx-text-g', 8), 960);
    });
  }
};

// ---- AMELIORATE: a column of green light rises over Chloe and plus signs float up (and over every ally, whose lowered stats it restores). ----
function healColumn(s, box, t0, big) {
  const col = s.el('sfx-heal-col', { x: box.x, y: box.feet, w: box.w * 0.8, h: box.h * 1.15, at: 'bc', origin: '50% 100%' });
  s.steps(col, t0, [{ sy: 0.1 }, { sy: 0.3 }, { sy: 0.5 }, { sy: 0.7 }, { sy: 0.9 }, { sy: 1 }, null, { o: 0.75 }, null, { o: 1 }, null, null, null,
    { o: 0.7 }, { o: 0.45 }, { o: 0.2 }, { remove: true }]);
  const n = big ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const t = t0 + 80 + i * 80;
    s.at(t, () => {
      const p = s.el('sfx-plus', { x: box.left + box.w * (0.15 + 0.7 * ((i * 0.37) % 1)), y: box.feet - box.h * 0.15, w: 5 * s.u, h: 5 * s.u, art: ART.plus });
      s.steps(p, t, [1, 2, 3, 4, 5, 6].map((k) => ({ y: -k * 11 * s.sc, o: k > 4 ? 0.5 : 1 })).concat([{ remove: true }]));
    });
  }
}
export const AMELIORATE = {
  duration: 1000,
  still: 480,
  run(s) {
    const green = rim('#69f0ae', 2);
    healColumn(s, s.A, 0, true);
    const glow = [];
    for (let i = 0; i < 11; i++) glow.push({ filter: i % 2 ? '' : green, y: i < 6 ? -2 * s.sc : 0 });
    s.pose('A', 0, glow.concat(['rest']), 2 * F);
    s.otherAllies().forEach(({ box, el }, i) => {
      healColumn(s, box, 120 + i * 80, false);
      const g = [];
      for (let k = 0; k < 8; k++) g.push({ filter: k % 2 ? '' : green });
      s.pose(el, 120 + i * 80, g.concat(['rest']), 2 * F);
    });
  }
};

// ---- ANTAGONIZE: a taunting wiggle; stars swirl round the target's head and anger veins pop on it while it sways. ----
export const ANTAGONIZE = {
  duration: 1000,
  still: 400,
  run(s) {
    const w = 4 * s.sc;
    s.pose('A', 0, [{ x: -w, r: -5 }, { x: w, r: 5 }, { x: -w, r: -5 }, { x: w, r: 5 }, { y: -6 * s.sc, sy: 1.04 }, {}, 'rest'], 2 * F);
    s.at(40, () => {
      const t = s.text('NYAH!', s.A.x, s.A.top - 12 * s.sc, 'sfx-text-p', 9);
      s.steps(t, 40, [{ r: -6 }, null, { r: 6 }, null, { r: -6 }, null, { r: 6 }, null, { r: 0 }, null, null, null, { remove: true }]);
    });
    const c = { x: s.T.x, y: s.T.top + 2 * s.sc }, rx = s.T.w * 0.38, ry = 7 * s.sc;
    const arts = [ART.star, ART.swirl, ART.star];
    arts.forEach((art, i) => {
      s.at(160, () => {
        const st = s.el('sfx-orbit', { x: c.x, y: c.y, w: 6 * s.u * 0.8, h: 6 * s.u * 0.8, art });
        const fr = [];
        for (let k = 0; k < 20; k++) {
          const a = (i * 120 + k * 45) * Math.PI / 180;
          fr.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry, s: Math.sin(a) > 0 ? 1 : 0.75 });
        }
        s.steps(st, 160, fr.concat([{ remove: true }]));
      });
    });
    [[240, 0.28], [440, -0.22]].forEach(([t0, side]) => {
      s.at(t0, () => {
        const v = s.el('sfx-vein', { x: s.T.x + s.T.w * side, y: s.T.top + s.T.h * 0.16, w: 9 * s.u * 0.75, h: 9 * s.u * 0.75, art: ART.vein });
        s.steps(v, t0, [{ s: 0.6 }, { s: 1.3 }, { s: 1 }, null, { s: 1.2 }, { s: 1 }, null, null, { s: 1.2 }, { s: 1 }, null, null, { o: 0.5 }, { remove: true }]);
      });
    });
    const sway = [];
    for (let k = 0; k < 9; k++) sway.push({ r: k % 2 ? 4 : -4, x: (k % 2 ? 2 : -2) * s.sc });
    s.pose('T', 160, sway.concat(['rest']), 2 * F);
  }
};

// ---- APOLOGIZE: a deep bow with a sweat drop and "sorry...", then both sides deflate with grey puffs. ----
export const APOLOGIZE = {
  duration: 1040,
  still: 640,
  run(s) {
    const bow = (d) => ({ r: s.dir * d, sy: 1 - d / 440 });
    s.pose('A', 0, [bow(8), bow(16), bow(22), null, null, null, null, null, null, null, null, null, bow(12), bow(4), {}]);
    const deflate = [{ sx: 1.04, sy: 0.92 }, { sx: 1.06, sy: 0.86 }, { sx: 1.07, sy: 0.84 }, null, null, null, { sx: 1.03, sy: 0.94 }, {}, 'rest'];
    s.pose('A', 600, deflate);
    s.pose('T', 600, deflate);
    s.at(120, () => {
      const d = s.el('sfx-sweat', { x: s.A.x - s.dir * s.A.w * 0.18, y: s.A.top + s.A.h * 0.12, w: 5 * s.u * 0.8, h: 7 * s.u * 0.8, art: ART.sweat });
      s.steps(d, 120, [{}, { y: 4 * s.sc }, { y: 8 * s.sc }, { y: 12 * s.sc, o: 0.6 }, { remove: true }], 2 * F);
    });
    s.at(160, () => s.kill(s.text('sorry...', s.A.x, s.A.top - 10 * s.sc, 'sfx-text-grey', 8), 640));
    s.at(600, () => {
      [s.A, s.T].forEach((b) => {
        for (let i = 0; i < 3; i++) {
          const p = s.el('sfx-puff', { x: b.x + (i - 1) * b.w * 0.25, y: b.top + b.h * 0.1, w: 6 * s.u * 0.8, h: 4 * s.u * 0.8, art: ART.puff });
          s.steps(p, 600 + i * F, [{}, { x: (i - 1) * 4 * s.sc, y: -6 * s.sc }, { x: (i - 1) * 8 * s.sc, y: -12 * s.sc, o: 0.6 }, { x: (i - 1) * 10 * s.sc, y: -16 * s.sc, o: 0.3 }, { remove: true }], 2 * F);
        }
      });
    });
  }
};

// ---- ABSTAIN: Tyson holds back and swings the ball and chain round over his head while orange rings pull in (winding up). ----
export const ABSTAIN = {
  duration: 920,
  still: 360,
  run(s) {
    const orange = rim('#ff8a00', 2);
    const hold = [];
    for (let i = 0; i < 19; i++) hold.push({ sx: 1.03, sy: 0.96, y: s.sc, filter: i % 2 ? orange : '' });
    s.pose('A', 0, hold.concat(['rest']));
    // The ball circles a flat ellipse over his head, two laps in stepped frames (offsets from where it starts).
    const C = { x: s.A.x, y: s.A.top - 4 * s.sc };
    const rx = Math.max(s.A.w * 0.45, 14 * s.sc), ry = rx * 0.35;
    const size = 10 * s.u * 0.8;
    const ball = s.el('sfx-ball', { x: C.x + rx, y: C.y, w: size, h: size, art: ART.ironBall });
    const laps = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 8) * Math.PI * 2 * s.dir;
      laps.push({ x: Math.cos(a) * rx - rx, y: Math.sin(a) * ry });
    }
    s.steps(ball, 0, laps, 2 * FRAME);
    s.kill(ball, 17 * 2 * FRAME);
    [0, 280, 560].forEach((t0) => {
      s.at(t0, () => {
        const r = s.el('sfx-ring', { x: C.x, y: C.y, w: 30 * s.sc, h: 30 * s.sc, art: ringArt(13, '#ff8a00', { thick: 2 }) });
        s.steps(r, t0, [{ s: 2.2 }, { s: 1.7 }, { s: 1.2 }, { s: 0.8 }, { s: 0.4 }, { remove: true }]);
      });
    });
    s.at(120, () => s.kill(s.text('WIND UP', C.x, C.y - 24 * s.sc, 'sfx-text-o sfx-blink', 8), 800));
  }
};

// ---- ACCUSE: a lean and a pointing hand, a dotted line of accusation to the target, "!" on it, a magenta SP.ATK aura. ----
export const ACCUSE = {
  duration: 1000,
  still: 520,
  run(s) {
    const mag = '#e040fb';
    const lean = { x: s.ux * 10 * s.sc, r: s.dir * 5 };
    const aura = [{ x: s.ux * 4 * s.sc, r: s.dir * 2 }, { x: s.ux * 8 * s.sc, r: s.dir * 4 }];
    for (let i = 0; i < 22; i++) aura.push({ ...lean, filter: i < 7 ? '' : [rim(mag, 2), rim(mag, 3), ''][i % 3] });
    s.pose('A', 0, aura.concat(['rest']));
    const hx = s.A.x + s.dir * s.A.w * 0.45, hy = s.A.y - s.A.h * 0.12;
    const hw = 14 * s.u * 0.8, hh = 7 * s.u * 0.8;
    s.at(120, () => {
      const hand = s.el('sfx-hand', { x: hx, y: hy, w: hw, h: hh, art: ART.hand });
      s.steps(hand, 120, [{ sx: s.dir, x: -s.ux * 6 * s.sc }, { sx: s.dir, x: s.ux * 4 * s.sc }, { sx: s.dir, x: s.ux * 10 * s.sc }, { sx: s.dir, x: s.ux * 12 * s.sc }]);
      s.kill(hand, 880);
    });
    const tip = { x: hx + s.dir * (hw / 2 + 12 * s.sc), y: hy - hh * 0.3 };
    for (let i = 0; i < 6; i++) {
      const t = 280 + i * F;
      s.at(t, () => {
        const p = (i + 1) / 7;
        const d = s.el('sfx-dot', { x: tip.x + (s.T.x - tip.x) * p, y: tip.y + (s.T.top + s.T.h * 0.3 - tip.y) * p, w: 3 * s.u * 0.8, h: 3 * s.u * 0.8 });
        s.steps(d, 760, [{ o: 0.5 }, { remove: true }]);
      });
    }
    s.at(520, () => {
      const t = s.text('!', s.T.x, s.T.top - 12 * s.sc, 'sfx-text-r', 22);
      s.steps(t, 520, [{ s: 1.5 }, { s: 1 }, null, { o: 0 }, { o: 1 }, null, { o: 0 }, { o: 1 }, null, { remove: true }]);
    });
    // Magenta motes rise around the accuser.
    for (let i = 0; i < 6; i++) {
      const t = 360 + i * 80;
      s.at(t, () => {
        const m = s.el('sfx-mote', { x: s.A.left + s.A.w * ((i * 0.29 + 0.1) % 1), y: s.A.feet - s.A.h * 0.2, w: 2 * s.u, h: 2 * s.u });
        s.steps(m, t, [1, 2, 3, 4, 5].map((k) => ({ y: -k * 10 * s.sc, o: k > 3 ? 0.5 : 1 })).concat([{ remove: true }]));
      });
    }
  }
};

// ---- AFFLICT: a sickly drain. A green fog and a skull over the target, it turns sickly, drops ooze off it, bubbles rise. ----
export const AFFLICT = {
  duration: 1000,
  still: 480,
  run(s) {
    const T = s.T;
    s.pose('A', 0, [{ x: s.ux * 6 * s.sc, r: s.dir * 3 }, null, null, null, null, null, null, null, null, null, null, null, null, 'rest']);
    const fog = s.el('sfx-fog', { x: T.x, y: T.y + T.h * 0.05, w: T.w * 1.2, h: T.h, o: 0 });
    s.steps(fog, 80, [{ o: 0.3 }, { o: 0.55 }, null, { o: 0.4 }, { o: 0.6 }, null, { o: 0.4 }, { o: 0.6 }, null, null, null, null, null, null, { o: 0.4 }, { o: 0.2 }, { remove: true }]);
    const sick = 'sepia(1) hue-rotate(40deg) saturate(3) brightness(0.85)';
    const tint = [];
    for (let i = 0; i < 10; i++) tint.push({ filter: i % 2 ? '' : sick, sy: i % 2 ? 1 : 0.97 });
    s.pose('T', 80, tint.concat(['rest']), 2 * F);
    s.at(320, () => {
      const sk = s.el('sfx-skull', { x: T.x, y: T.top - 10 * s.sc, w: 7 * s.u * 0.9, h: 5 * s.u * 0.9, art: ART.skull });
      s.steps(sk, 320, [{ s: 0.6 }, { s: 1.2 }, { s: 1 }, null, null, null, { y: -3 * s.sc }, null, null, { y: 0 }, null, { o: 0.5 }, { remove: true }]);
    });
    for (let i = 0; i < 6; i++) {
      const t = 160 + i * 110;
      s.at(t, () => {
        const x = T.left + T.w * (0.15 + ((i * 0.41) % 1) * 0.7), y = T.y + (i % 2 ? 0 : T.h * 0.15);
        const d = s.el('sfx-drop', { x, y, w: 3 * s.u, h: 4 * s.u, art: ART.drop });
        const fall = (k) => (k * 6 + k * k * 2) * s.sc;
        s.steps(d, t, [{ y: 0 }, { y: fall(1) }, { y: fall(2) }, { y: fall(3) }, { y: fall(4), sx: 1.6, sy: 0.4 }, { remove: true }]);
      });
    }
    for (let i = 0; i < 4; i++) {
      const t = 240 + i * 120;
      s.at(t, () => {
        const b = s.el('sfx-bubble', { x: T.x + (i - 1.5) * T.w * 0.22, y: T.top + T.h * 0.2, w: 4 * s.u * 0.8, h: 4 * s.u * 0.8, art: ART.bubble });
        s.steps(b, t, [1, 2, 3, 4].map((k) => ({ y: -k * 8 * s.sc, s: 1 + k * 0.1, o: k > 2 ? 0.5 : 1 })).concat([{ remove: true }]));
      });
    }
  }
};
