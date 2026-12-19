// utility.js: the guard, escape and item strife options: AVENGE (and its counter), ABJURE, APPARATE, ABSCOND, ALTERNATE and
// ALCHEMIZE. Each is { duration, hitAt?, still?, run(s) } for runStrifeAnim (shared.js). Times are ms from the start, 40 ms frames.

import { FRAME, rim } from './shared.js';
import { ART, ringArt, potionArt } from './art.js';
import { hopBack, knockback, slash } from './attacks.js';

const F = FRAME;

// ---- AVENGE: a parry. The weapon comes up across the body, a "ting" spark flares on it and a red counter flash shoots out. ----
// s.info.failed (the 2nd or 3rd block in a row failed): the guard cracks and drops instead.
export const AVENGE = {
  duration: 920,
  still: 440,
  run(s) {
    const failed = !!s.info.failed;
    const guard = [{ x: -s.ux * 4 * s.sc, sx: 1.04, sy: 0.94 }, { x: -s.ux * 6 * s.sc, sx: 1.05, sy: 0.92 }];
    for (let i = 0; i < 8; i++) guard.push(null);
    if (failed) guard.push({ sx: 1.02, sy: 0.95, y: 2 * s.sc }, null, null, null, null, {}, 'rest');
    else guard.push({ x: s.ux * 8 * s.sc, filter: 'brightness(1.5)' }, { x: s.ux * 4 * s.sc }, null, {}, 'rest');
    s.pose('A', 0, guard);
    const G = { x: s.A.x + s.dir * s.A.w * 0.38, y: s.A.y - s.A.h * 0.05 };
    const half = s.A.h * 0.35, ang = (s.dir > 0 ? -60 : -120) * Math.PI / 180;
    const top = { x: G.x + Math.cos(ang) * half, y: G.y + Math.sin(ang) * half };
    s.at(80, () => {
      const bar = s.bar('sfx-guard', G.x - Math.cos(ang) * half, G.y - Math.sin(ang) * half, top.x, top.y, 5 * s.sc);
      s.steps(bar, 80, [{ sx: 0.4 }, { sx: 1 }]);
      if (failed) {
        s.steps(bar, 320, [{ cls: 'sfx-guard-broken' }, { y: 4 * s.sc, r: 10 }, { y: 10 * s.sc, r: 22 }, { y: 18 * s.sc, r: 34, o: 0.7 }, { y: 28 * s.sc, r: 46, o: 0.4 }, { remove: true }]);
      } else {
        s.steps(bar, 760, [{ o: 0.6 }, { o: 0.3 }, { remove: true }]);
      }
    });
    if (failed) {
      s.at(320, () => {
        const p = s.el('sfx-puff', { x: G.x, y: G.y, w: 6 * s.u, h: 4 * s.u, art: ART.puff });
        s.steps(p, 320, [{}, { y: -6 * s.sc }, { y: -10 * s.sc, o: 0.5 }, { remove: true }], 2 * F);
      });
      return;
    }
    s.at(320, () => {
      const st = s.el('sfx-star', { x: top.x, y: top.y, w: 7 * s.u, h: 7 * s.u, art: ART.star });
      s.steps(st, 320, [{ s: 0.8 }, { s: 2 }, { s: 1.4 }, { s: 1.8 }, { s: 1, o: 0.6 }, { remove: true }]);
    });
    s.flash(320, '#fff', 0.3);
    s.at(400, () => {
      const end = { x: G.x + (s.T.x - G.x) * 0.6, y: G.y + (s.T.y - G.y) * 0.6 };
      const ln = s.bar('sfx-counterline', G.x, G.y, end.x, end.y, 6 * s.sc);
      s.steps(ln, 400, [{ sx: 0.3 }, { sx: 0.7 }, { sx: 1 }, { sx: 1, sy: 0.5, o: 0.7 }, { remove: true }]);
    });
    s.flash(400, '#ff1744', 0.2);
    s.at(440, () => s.kill(s.text('COUNTER', s.A.x, s.A.top - 12 * s.sc, 'sfx-text-r sfx-blink', 8), 840));
  }
};

// AVENGE's counter attack (after the enemy's hit): a white blink onto the target and a red X cut.
export const AVENGE_COUNTER = {
  duration: 600,
  hitAt: 80,
  run(s) {
    s.pose('A', 0, [s.lunge(0.5, { filter: 'brightness(2)' }), s.lunge(1, { s: 1.08 }), null, null, null, null]);
    s.at(0, () => {
      const g = s.ghost(s.A, '#ffffff');
      s.steps(g, 0, [{ o: 0.7 }, { o: 0.4 }, { o: 0.15 }, { remove: true }]);
    });
    slash(s, 80, s.T, 45, { cls: 'sfx-slash sfx-slash-r', len: 0.7 });
    slash(s, 120, s.T, 135, { cls: 'sfx-slash sfx-slash-r', len: 0.7 });
    s.flash(80, '#fff', 0.45);
    knockback(s, 80, 20, 7);
    hopBack(s, 240);
  }
};

// ---- ABJURE: a solid barrier. Four blue blocks stack up into a wall in front of the user, it flashes and a shine runs up it. ----
// s.info.failed: the wall cracks and falls apart.
export const ABJURE = {
  duration: 920,
  still: 360,
  run(s) {
    const failed = !!s.info.failed;
    const brace = [];
    for (let i = 0; i < 20; i++) brace.push(i < 9 || !failed ? { x: -s.ux * 2 * s.sc, sx: 1.03, sy: 0.97 } : { sy: 0.96, y: 2 * s.sc });
    s.pose('A', 0, brace.concat(['rest']));
    const w = 12 * s.u, h = s.A.h * 1.1, x = s.A.x + s.dir * s.A.w * 0.62, bottom = s.A.feet;
    const bh = h / 4;
    const blocks = [];
    for (let i = 0; i < 4; i++) {
      const t = 80 + i * F;
      s.at(t, () => {
        const b = s.el('sfx-wall', { x, y: bottom - bh * (i + 0.5), w, h: bh - 2 * s.sc, o: 0 });
        blocks[i] = b;
        s.steps(b, t, [{ o: 1, sy: 0.3 }, { sy: 1 }]);
      });
    }
    s.at(240, () => blocks.forEach((b) => b && b.classList.add('sfx-wall-hit')));
    s.at(280, () => blocks.forEach((b) => b && b.classList.remove('sfx-wall-hit')));
    if (failed) {
      s.at(360, () => blocks.forEach((b) => {
        if (!b) return;
        const cr = document.createElement('div');
        cr.className = 'sfx-crack';
        cr.style.backgroundImage = ART.crack.url;
        b.appendChild(cr);
      }));
      s.at(440, () => blocks.forEach((b, i) => {
        if (!b) return;
        const spin = (i % 2 ? 1 : -1) * 12;
        s.steps(b, 440, [1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: (i % 2 ? 1 : -1) * k * 3 * s.sc, y: k * k * 2.5 * s.sc, r: spin * k, o: k > 4 ? 1 - (k - 4) * 0.3 : 1 })).concat([{ remove: true }]));
      }));
      return;
    }
    s.at(320, () => {
      const sh = s.el('sfx-shimmer', { x, y: bottom - 2 * s.sc, w, h: 3 * s.sc + 1 });
      s.steps(sh, 320, [0, 1, 2, 3, 4, 5, 6].map((k) => ({ y: -h * k / 6 }))
        .concat([{ remove: true }]));
    });
    s.at(800, () => blocks.forEach((b) => b && s.steps(b, 800, [{ o: 0.6 }, { o: 0.3 }, { remove: true }])));
  }
};

// ---- APPARATE: a warp-out. The user glows white, is squeezed into a line of light and vanishes in a burst of rings. ----
export const APPARATE = {
  duration: 900,
  still: 280,
  run(s) {
    s.pose('A', 0, [{ filter: 'brightness(1.6)' }, { filter: 'brightness(2.2)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(2.6)' },
      { sx: 0.8, sy: 1.1, filter: 'brightness(3)' }, { sx: 0.55, sy: 1.25, filter: 'brightness(4)' }, { sx: 0.3, sy: 1.4, filter: 'brightness(5)' },
      { sx: 0.1, sy: 1.6, filter: 'brightness(6)' }, { vis: false }]);
    s.at(160, () => {
      const col = s.el('sfx-column', { x: s.A.x, y: s.A.feet, w: s.A.w * 0.6, h: s.A.h * 1.6, at: 'bc', origin: '50% 100%' });
      s.steps(col, 160, [{ sx: 0.4, o: 0.6 }, { sx: 0.8 }, { sx: 1 }, { sx: 0.6 }, { sx: 0.3 }, { sx: 0.1 }, { remove: true }]);
    });
    [[320, '#ffffff'], [400, '#c9c1ff']].forEach(([t, col]) => {
      s.at(t, () => {
        const r = s.el('sfx-ring', { x: s.A.x, y: s.A.y, w: s.A.h * 0.5, h: s.A.h * 0.5, art: ringArt(15, col, { thick: 1 }) });
        s.steps(r, t, [{ s: 0.4 }, { s: 0.9 }, { s: 1.4 }, { s: 1.9, o: 0.7 }, { s: 2.3, o: 0.4 }, { remove: true }]);
      });
    });
    for (let i = 0; i < 6; i++) {
      const t = 320 + i * 70 - (i * 70) % F;
      s.at(t, () => {
        const a = s.rand() * Math.PI * 2, R = s.A.h * (0.3 + s.rand() * 0.4);
        const tw = s.el('sfx-twinkle', { x: s.A.x + Math.cos(a) * R, y: s.A.y + Math.sin(a) * R, w: 5 * s.u * 0.8, h: 5 * s.u * 0.8, art: ART.twinkle });
        s.steps(tw, t, [{ s: 0.6 }, { s: 1.2 }, { s: 0.6 }, { remove: true }]);
      });
    }
  }
};

// ---- ABSCOND: a dash off-screen. The user turns tail, crouches and sprints out of the frame in a trail of dust. ----
export const ABSCOND = {
  duration: 760,
  still: 280,
  run(s) {
    // Distance to clear the battle box on the side away from the target.
    const off = (s.dir > 0 ? s.A.right : s.W - s.A.left) + 30;
    const steps = [0.05, 0.12, 0.22, 0.36, 0.54, 0.76, 1];
    const run = steps.map((p, i) => ({ x: -s.dir * off * p, y: i % 2 ? -4 * s.sc : 0, sx: -1, r: -s.dir * 6 }));
    s.pose('A', 0, [{ sx: -1 }, { sx: -1.05, sy: 0.92 }, { sx: -1.06, sy: 0.9 }, { sx: -1.05, sy: 0.92, x: s.dir * 4 * s.sc }].concat(run, [{ vis: false }]));
    s.at(120, () => {
      const p = s.el('sfx-smoke', { x: s.A.x + s.dir * s.A.w * 0.2, y: s.A.feet - 6 * s.sc, w: 8 * s.u, h: 7 * s.u, art: ART.smoke });
      s.steps(p, 120, [{ s: 0.7 }, { s: 1, x: s.dir * 6 * s.sc }, { s: 1.1, x: s.dir * 10 * s.sc, o: 0.6 }, { s: 1.2, x: s.dir * 14 * s.sc, o: 0.3 }, { remove: true }], 2 * F);
    });
    steps.forEach((p, i) => {
      const t = 160 + i * F;
      s.at(t, () => {
        const d = s.el('sfx-puff', { x: s.A.x - s.dir * off * p + s.dir * s.A.w * 0.2, y: s.A.feet - 3 * s.sc, w: 6 * s.u * 0.8, h: 4 * s.u * 0.8, art: ART.puff });
        s.steps(d, t, [{ s: 0.8 }, { s: 1.1, o: 0.6 }, { s: 1.3, o: 0.3 }, { remove: true }]);
      });
    });
    s.at(240, () => {
      for (let i = 0; i < 3; i++) {
        const y = s.A.y + (i - 1) * s.A.h * 0.25;
        const x0 = s.A.x - s.dir * off * 0.22 + s.dir * s.A.w * 0.5;
        const ln = s.bar('sfx-speedline', x0, y, x0 + s.dir * 40 * s.sc, y, 2 * s.sc + 1);
        s.steps(ln, 240, [0.22, 0.36, 0.54, 0.76, 1].map((p) => ({ x: -s.dir * off * (p - 0.22) }))
          .concat([{ remove: true }]));
      }
    });
    s.at(80, () => s.kill(s.text('!!', s.A.x - s.dir * s.A.w * 0.1, s.A.top - 10 * s.sc, 'sfx-text-w', 12), 200));
  }
};

// ---- ALTERNATE: a captchalogue card pops up over the head showing the old weapon, flips to the new one and drops into hand. ----
export const ALTERNATE = {
  duration: 1000,
  still: 400,
  run(s) {
    const w = 66 * s.sc, h = 86 * s.sc;
    const cx = s.A.x, cy = s.A.top - h / 2 - 8 * s.sc;
    const card = s.el('sfx-card', { x: cx, y: cy, w, h });
    const label = document.createElement('div');
    label.className = 'sfx-card-label';
    label.textContent = s.info.fromName || '?';
    label.style.fontSize = `${Math.round(8 * Math.max(s.sc, 0.75))}px`;
    card.appendChild(label);
    s.steps(card, 0, [{ s: 0.3, y: 16 * s.sc }, { s: 0.7, y: 8 * s.sc }, { s: 1 }, null, { sx: 0.5 }, { sx: 0.08 }, { sx: 0.08, cls: 'sfx-card-new' }, { sx: 0.5 }, { sx: 1 }, { s: 1.1 }, { s: 1 }]);
    s.at(240, () => { label.textContent = s.info.choiceName || 'NEW'; });
    s.at(440, () => {
      const g = document.createElement('div');
      g.className = 'sfx-card-glint';
      card.appendChild(g);
      s.steps(g, 440, [{ x: 0 }, { x: w * 0.5 }, { x: w }, { remove: true }]);
    });
    const dy = s.A.y - cy;
    s.steps(card, 600, [{ s: 0.8, y: dy * 0.3 }, { s: 0.5, y: dy * 0.7 }, { s: 0.25, y: dy }, { remove: true }]);
    s.pose('A', 720, [{ filter: 'brightness(2)' }, { filter: 'brightness(1.4)' }, {}, 'rest']);
    s.at(720, () => {
      const st = s.el('sfx-star', { x: s.A.x, y: s.A.y, w: 7 * s.u, h: 7 * s.u, art: ART.star });
      s.steps(st, 720, [{ s: 1 }, { s: 1.8 }, { s: 1.2, o: 0.6 }, { remove: true }]);
    });
  }
};

// ---- ALCHEMIZE: drinking a potion. The bottle comes up to the mouth, tips back, bubbles glug up, then a burst of its colour. ----
const POTION_COLOURS = { garnet: '#9b1b30', ruby: '#e0245e', shale: '#9e9e9e', amber: '#ffb300', cobalt: '#2979ff', quartz: '#7fdbff' };
export const ALCHEMIZE = {
  duration: 1040,
  still: 400,
  run(s) {
    const colour = POTION_COLOURS[s.info.potion] || '#e0245e';
    const bw = 9 * s.u * 1.2, bh = 12 * s.u * 1.2;
    const bx = s.A.x + s.dir * s.A.w * 0.32, by = s.A.y + s.A.h * 0.1;
    const mouth = -s.A.h * 0.35;
    const bottle = s.el('sfx-potion', { x: bx, y: by, w: bw, h: bh, art: potionArt(colour), o: 0 });
    const tip = (r) => ({ x: -s.dir * s.A.w * 0.1, y: mouth, r: -s.dir * r });
    s.steps(bottle, 0, [{ y: 10 * s.sc, o: 1 }, { y: 0 }, { y: mouth * 0.6 }, { y: mouth }, tip(30), tip(60), tip(100), null, null, null, null, null, null, null, null, null, null,
      { ...tip(100), s: 1.2, o: 0.6 }, { remove: true }]);
    const head = [{}, {}, {}, {}, { r: -s.dir * 4 }, { r: -s.dir * 6 }, null, null];
    [0, 1, 2].forEach(() => head.push({ r: -s.dir * 6, sy: 1.03 }, null, { r: -s.dir * 6 }));
    s.pose('A', 0, head.concat([{ r: -s.dir * 3 }, {}]));
    [320, 440, 560].forEach((t) => {
      s.at(t, () => {
        const b = s.el('sfx-bubble', { x: s.A.x + s.dir * s.A.w * 0.12, y: s.A.y + mouth, w: 5 * s.u * 0.8, h: 5 * s.u * 0.8, art: ringArt(6, '#ffffff', { fill: colour }) });
        s.steps(b, t, [{}, { y: -8 * s.sc }, { y: -16 * s.sc, o: 0.7 }, { y: -24 * s.sc, o: 0.4 }, { remove: true }]);
      });
    });
    s.at(360, () => s.kill(s.text('GLUG', s.A.x - s.dir * s.A.w * 0.2, s.A.top - 10 * s.sc, 'sfx-text-w sfx-blink', 8), 680));
    const glow = rim(colour, 3);
    s.pose('A', 720, [{ filter: glow }, {}, { filter: glow }, {}, 'rest']);
    s.at(720, () => {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const m = s.el('sfx-mote', { x: s.A.x, y: s.A.y, w: 2 * s.u, h: 2 * s.u });
        m.style.background = colour;
        s.steps(m, 720, [1, 2, 3, 4].map((k) => ({ x: Math.cos(a) * k * 12 * s.sc, y: Math.sin(a) * k * 12 * s.sc, o: k > 2 ? 0.5 : 1 })).concat([{ remove: true }]));
      }
    });
  }
};
