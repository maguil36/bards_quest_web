// austine.js: Austine's five Mind Fraymotif animations (circuit beam, weak-point brackets, chessboard stat icons, shield and sword swaps) and her circuit aura.

import { PAL, clamp, lerp, prog, ease, rng } from './shared.js';

const MIND = '#008141', MIND_L = '#2fd37a', MIND_P = '#9dffc6', MIND_D = '#003d1f', FOE = '#ff8a8a';
const TAU = Math.PI * 2;
const hub = (s) => ({ x: s.player.x + Math.round(s.player.w * 0.3), y: s.player.y - 6 });   // where thought leaves Austine

const hasMod = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);

// Dark green tint over the battle box with a dithered lift at the horizon.
function mindDim(g, a) {
  g.fill('#00140a', 0.6 * a);
  for (let i = 0; i < 6; i++) g.dither(0, g.h * (0.35 + i * 0.1), g.w, g.h * 0.1, MIND_D, 0.1 + i * 0.05, 0.4 * a);
}

// ---- Circuit traces: polylines with right-angle and 45-degree bends ----
function polyAt(pts, k) {                              // the part of a polyline up to fraction k
  const lens = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
  let want = clamp(k) * total;
  const out = [pts[0]];
  for (let i = 1; i < pts.length && want > 0; i++) {
    const l = lens[i - 1];
    if (want >= l) { out.push(pts[i]); want -= l; } else { out.push([lerp(pts[i - 1][0], pts[i][0], want / l), lerp(pts[i - 1][1], pts[i][1], want / l)]); want = 0; }
  }
  return out;
}
function drawPoly(g, pts, color, a, th = 1) { for (let i = 1; i < pts.length; i++) g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], color, a, th); }

// Builds a circuit board bus: traces leave the hub on a 45-degree run, settle into horizontal lanes spread over the whole
// screen, jog to a neighbouring lane and end in a pad; short vertical links tie the lanes together.
function makeCircuit(seed, sx, sy, n, w, h) {
  const r = rng(seed), traces = [], lanes = [];
  for (let i = 0; i < n; i++) {
    const lane = Math.round(h * 0.07 + (i / (n - 1)) * h * 0.86 + (r() - 0.5) * 6);
    lanes.push(lane);
    const dy = lane - sy, a = [sx + Math.abs(dy) * (0.7 + r() * 0.5) + 5, lane];
    const xm = Math.min(w - 40, a[0] + 16 + r() * 90), jog = (r() < 0.5 ? -1 : 1) * (7 + Math.round(r() * 9));
    const b = [xm + Math.abs(jog), lane + jog], xe = Math.min(w - 8, b[0] + 24 + r() * (w - b[0] - 30));
    traces.push({ pts: [[sx, sy], a, [xm, lane], b, [xe, lane + jog]], start: Math.round(Math.abs(dy) * 1.6 + i * 12), bright: r() < 0.35 });
  }
  for (let i = 0; i < 9; i++) {                                           // vias: vertical links between neighbouring lanes
    const t = traces[Math.floor(r() * (n - 1))], t2 = traces[traces.indexOf(t) + 1], k = 0.55 + r() * 0.4;
    const x = lerp(t.pts[3][0], t.pts[4][0], k);
    traces.push({ pts: [[x, t.pts[4][1]], [x, t2.pts[4][1]]], start: 260 + i * 40, bright: r() < 0.5 });
  }
  return traces;
}

// ---- Stat icons (pixel shapes drawn with polygons and lines, c = centre) ----
function shieldPoly(cx, cy, k) { return [[-6, -6], [6, -6], [6, 1], [0, 8], [-6, 1]].map(([x, y]) => [cx + x * k, cy + y * k]); }
function drawIcon(g, kind, cx, cy, col, a = 1, k = 1) {
  const dark = MIND_D;
  const cut = (pts) => { g.polyFill(shieldPoly(cx, cy, k * 1.28), dark, a); g.polyFill(pts, col, a); };
  if (kind === 'shield' || kind === 'gemshield') {
    cut(shieldPoly(cx, cy, k));
    g.polyFill(shieldPoly(cx, cy, k * 0.62), PAL.white, a * 0.35);
    g.rect(cx - 4 * k, cy - 4 * k, 2, 6 * k, PAL.white, a * 0.8);
    if (kind === 'gemshield') g.polyFill([[cx, cy - 4 * k], [cx + 3 * k, cy], [cx, cy + 4 * k], [cx - 3 * k, cy]], dark, a * 0.85);
  } else if (kind === 'sword') {
    g.line(cx - 5 * k, cy + 5 * k, cx + 5 * k, cy - 5 * k, dark, a, Math.max(3, Math.round(4 * k)));
    g.line(cx - 4 * k, cy + 4 * k, cx + 5 * k, cy - 5 * k, col, a, Math.max(2, Math.round(2 * k)));
    g.line(cx - 4 * k, cy - 1 * k, cx + 1 * k, cy + 4 * k, dark, a, 3);       // crossguard
    g.line(cx - 3 * k, cy, cx + 1 * k, cy + 3 * k, PAL.white, a);
    g.px(cx - 6 * k, cy + 6 * k, col, a, 2);
  } else if (kind === 'wand') {
    g.line(cx - 5 * k, cy + 6 * k, cx + 1 * k, cy - 2 * k, dark, a, 3);
    g.line(cx - 5 * k, cy + 6 * k, cx + 1 * k, cy - 2 * k, col, a, 1);
    g.star(cx + 3 * k, cy - 4 * k, 2, col, a);
    g.star(cx + 3 * k, cy - 4 * k, 1, PAL.white, a);
  } else if (kind === 'bolt') {
    const P = [[2, -8], [-5, 1], [-1, 1], [-3, 8], [5, -2], [1, -2]].map(([x, y]) => [cx + x * k, cy + y * k]);
    g.polyFill(P.map(([x, y]) => [cx + (x - cx) * 1.3, cy + (y - cy) * 1.3]), dark, a);
    g.polyFill(P, col, a);
  }
}

// ---- Tiny 5x5 glyphs for equations ----
const GLYPHS = [
  ['..#..', '..#..', '#####', '..#..', '..#..'],     // +
  ['.....', '#####', '.....', '#####', '.....'],     // =
  ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],     // x
  ['#####', '#....', '.#...', '#....', '#####'],     // sigma
  ['#####', '.#.#.', '.#.#.', '.#.#.', '.#..#'],     // pi
  ['..###', '..#..', '#.#..', '.##..', '..#..'],     // root
  ['..#..', '.#.#.', '.#.#.', '#####', '#...#']      // delta
];
function glyph(g, x, y, idx, color, a) {
  GLYPHS[idx % GLYPHS.length].forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') g.rect(x - 4 + i * 2, y - 4 + j * 2, 2, 2, color, a); });
}

// Pixel squares scatter (digital impact).
function bits(g, x, y, k, seed, n, dist, a = 1) {
  if (k <= 0 || k >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + r() * 0.5, d = 4 + ease.out(k) * dist * (0.5 + r() * 0.5);
    g.rect(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.8, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 3 ? MIND_P : PAL.white, (1 - k) * a);
  }
}

// ---------------------------------------------------------------------------------------------
// Cerebral Coda: circuit-like thought lines spread across the screen, then a beam fires at the enemy.
// ---------------------------------------------------------------------------------------------
const coda = {
  duration: 2600, still: 1500,
  setup(s) {
    const sc = s.scratch, h = hub(s);
    sc.h = h; sc.hit = s.hit(0).hit; sc.crit = s.hit(0).crit;
    sc.circuit = makeCircuit(17, h.x, h.y, 13, s.W, s.H);
    sc.tx = s.enemy.x; sc.ty = s.enemy.y - 4;
    s.at(1400, () => { s.land({ hit: 0 }); if (sc.hit) { s.shake(sc.crit ? 10 : 6); s.flash(150, MIND_P, 0.4); } });
    s.at(1750, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, h = sc.h;
    const fade = 1 - prog(t, 2050, 2550);
    mindDim(g, ease.out(prog(t, 0, 400)) * fade);
    // The circuit grows trace by trace; bright pulses run along the finished ones.
    sc.circuit.forEach((tr, i) => {
      const k = prog(t, 80 + tr.start, 80 + tr.start + 520);
      if (k <= 0) return;
      const pts = polyAt(tr.pts, ease.out(k));
      drawPoly(g, pts, MIND_D, 0.9 * fade, 3);
      drawPoly(g, pts, tr.bright ? MIND_L : MIND, fade);
      if (k >= 1) {
        const p = tr.pts[tr.pts.length - 1];
        g.rect(p[0] - 2, p[1] - 2, 5, 5, MIND_D, fade); g.rect(p[0] - 1, p[1] - 1, 3, 3, MIND_P, fade * (0.6 + 0.4 * Math.sin(t * 0.02 + i)));
        const pu = polyAt(tr.pts, ((t * 0.0016 + i * 0.37) % 1)), q = pu[pu.length - 1];
        g.rect(q[0], q[1], 2, 2, PAL.white, 0.9 * fade);
      }
    });
    g.rect(h.x - 3, h.y - 3, 7, 7, MIND_D, fade); g.rect(h.x - 2, h.y - 2, 5, 5, MIND_L, fade); g.rect(h.x - 1, h.y - 1, 3, 3, PAL.white, fade);
    // Charge ring at Austine, then the beam fires in a few frames.
    const charge = prog(t, 950, 1250);
    if (charge > 0 && t < 1400) g.ring(h.x, h.y, 22 * (1 - charge) + 4, MIND_P, charge, (22 * (1 - charge) + 4) * 0.8, 2);
    const fire = ease.in(prog(t, 1250, 1370)), beamA = 1 - prog(t, 1520, 1800);
    if (fire > 0 && beamA > 0) {
      const ex = sc.hit ? sc.tx : sc.tx + 40, ey = sc.hit ? sc.ty : sc.ty - 36;
      const x1 = lerp(h.x, ex, fire), y1 = lerp(h.y, ey, fire), th = Math.max(1, Math.round(8 * (1 - prog(t, 1420, 1800))));
      g.line(h.x, h.y, x1, y1, MIND_D, beamA, th + 4);
      g.line(h.x, h.y, x1, y1, MIND, beamA, th + 2);
      g.line(h.x, h.y, x1, y1, MIND_P, beamA, Math.max(1, th - 2));
      g.line(h.x, h.y, x1, y1, PAL.white, beamA);
      if (fire < 1) g.star(x1, y1, 2, PAL.white);
    }
    const ik = (t - 1400) / 800;
    if (sc.hit && ik > 0 && ik < 1) {
      bits(g, sc.tx, sc.ty, ik, 8, sc.crit ? 26 : 16, 44);
      for (let j = 0; j < 3; j++) {
        const kk = clamp((t - 1400 - j * 90) / 550);
        if (kk > 0 && kk < 1) {
          const r = 4 + ease.out(kk) * (22 + j * 10);
          g.rect(sc.tx - r, sc.ty - r * 0.8, r * 2, 1, j ? MIND_L : PAL.white, 1 - kk);        // square shock rings: it is a circuit
          g.rect(sc.tx - r, sc.ty + r * 0.8, r * 2, 1, j ? MIND_L : PAL.white, 1 - kk);
          g.rect(sc.tx - r, sc.ty - r * 0.8, 1, r * 1.6, j ? MIND_L : PAL.white, 1 - kk);
          g.rect(sc.tx + r, sc.ty - r * 0.8, 1, r * 1.6, j ? MIND_L : PAL.white, 1 - kk);
        }
      }
      for (let i = 0; i < 8; i++) { const a = i * 0.785, d = ease.out(Math.min(1, ik * 2)) * 30; g.line(sc.tx + Math.cos(a) * 5, sc.ty + Math.sin(a) * 5, sc.tx + Math.cos(a) * d, sc.ty + Math.sin(a) * d, MIND_P, 1 - ik); }
      s.nudge('enemy', Math.round(3 * (1 - prog(ik, 0, 0.4))), 0);
    }
    const up = prog(t, 1750, 2400);
    if (up > 0 && up < 1) {                                                          // a few thought bits rise off Austine
      const r = rng(31);
      for (let i = 0; i < 10; i++) g.rect(s.player.x + (r() - 0.5) * s.player.w * 0.8, s.player.feet - r() * s.player.h * 0.5 - up * 30, 2, 2, i % 2 ? MIND_P : MIND_L, (1 - up) * 0.9);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Perceptive Pizzicato: three analysis brackets lock onto weak points, then each strikes in turn.
// ---------------------------------------------------------------------------------------------
const PLUCK = 270;
const pizzicato = {
  get duration() { return this._d || 2500; },
  still: 1250,
  setup(s) {
    const sc = s.scratch, e = s.enemy, n = Math.max(1, s.hits.length);
    const spots = [[-0.2, -0.28], [0.2, 0.0], [-0.12, 0.3], [0.1, -0.1], [0, 0.18]];
    sc.n = n; sc.h = hub(s);
    sc.pts = Array.from({ length: n }, (_, i) => ({ x: e.x + spots[i % spots.length][0] * e.w * 1.5, y: e.y + spots[i % spots.length][1] * e.h * 1.3, lock: 620 + i * 200, strike: 1300 + i * PLUCK, hit: s.hit(i).hit, crit: s.hit(i).crit }));
    pizzicato._d = 1300 + n * PLUCK + 800;
    sc.pts.forEach((p, i) => s.at(p.strike + 70, () => { s.land({ hit: i }); if (p.hit) s.shake(p.crit ? 8 : 4); }));
    s.at(1300 + n * PLUCK + 150, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy, n = sc.n;
    const end = 1300 + n * PLUCK;
    const fade = 1 - prog(t, end + 250, end + 700);
    mindDim(g, 0.8 * ease.out(prog(t, 0, 350)) * fade);
    // Scan: a bright line sweeps down the enemy with a dithered trail; faint grid ticks on its body.
    const sweep = prog(t, 220, 760), top = e.top - 4, bot = e.feet + 2;
    if (sweep > 0 && sweep < 1) {
      const y = lerp(top, bot, sweep);
      g.dither(e.x - e.w * 0.6, top, e.w * 1.2, y - top, MIND_L, 0.18, 0.5 * fade);
      g.rect(e.x - e.w * 0.6, y, e.w * 1.2, 1, MIND_P, fade);
      g.rect(e.x - e.w * 0.6, y - 1, e.w * 1.2, 1, MIND_L, 0.6 * fade);
    }
    const scanned = prog(t, 400, 800) * fade;
    if (scanned > 0) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {                       // frame around the enemy
        const x = e.x + sx * e.w * 0.58, y = (sy < 0 ? top : bot);
        g.rect(sx < 0 ? x : x - 9, y, 10, 1, MIND_L, scanned); g.rect(x, sy < 0 ? y : y - 9, 1, 10, MIND_L, scanned);
      });
    }
    // Links between the weak points (dashed).
    if (n > 1) for (let i = 1; i < n; i++) {
      const a = sc.pts[i - 1], b = sc.pts[i], k = prog(t, b.lock, b.lock + 200) * fade;
      if (k <= 0) continue;
      for (let j = 0; j < 8; j += 2) g.line(lerp(a.x, b.x, j / 8), lerp(a.y, b.y, j / 8), lerp(a.x, b.x, (j + 1) / 8), lerp(a.y, b.y, (j + 1) / 8), MIND_P, k * 0.8);
    }
    // Brackets close in on each weak point and lock, then break on the strike.
    sc.pts.forEach((p, i) => {
      const k = ease.out(prog(t, p.lock - 280, p.lock)), struck = t >= p.strike;
      if (k <= 0) return;
      const sk = prog(t, p.strike, p.strike + 220);
      const half = lerp(36, 12, k) + (struck ? ease.out(sk) * 8 : 0), a = (struck ? 1 - sk : 1) * fade;
      const locked = t >= p.lock && !struck, blink = locked && Math.floor((t - p.lock) / 60) % 2 === 0;
      const col = blink ? PAL.white : (p.hit || !struck ? MIND_P : '#7a8a80');
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        const x = p.x + sx * half, y = p.y + sy * half * 0.85;
        g.rect(sx < 0 ? x : x - 5, y, 6, 2, MIND_D, a); g.rect(x - (sx < 0 ? 0 : 1), sy < 0 ? y : y - 5, 2, 6, MIND_D, a);
        g.rect(sx < 0 ? x : x - 4, y, 5, 1, col, a); g.rect(x, sy < 0 ? y : y - 4, 1, 5, col, a);
      });
      if (k > 0.4) {                                                                       // centre dot and crosshair ticks
        g.rect(p.x - 1, p.y - 1, 3, 3, PAL.white, a);
        g.rect(p.x - half - 4, p.y, 3, 1, MIND_L, a * 0.8); g.rect(p.x + half + 2, p.y, 3, 1, MIND_L, a * 0.8);
        g.rect(p.x, p.y - half * 0.85 - 4, 1, 3, MIND_L, a * 0.8); g.rect(p.x, p.y + half * 0.85 + 2, 1, 3, MIND_L, a * 0.8);
      }
      // Pluck: a bright slash across the bracket and a burst of bits (a whiff only grazes past).
      const sl = prog(t, p.strike, p.strike + 90);
      if (sl > 0 && sk < 1) {
        const off = p.hit ? 0 : 9;
        g.lineGrow(p.x - 16 + off, p.y - 13, p.x + 16 + off, p.y + 13, sl, MIND_D, (1 - sk) * fade, 4);
        g.lineGrow(p.x - 16 + off, p.y - 13, p.x + 16 + off, p.y + 13, sl, p.hit ? MIND_P : '#9ab0a4', (1 - sk) * fade, 2);
        g.lineGrow(p.x - 16 + off, p.y - 13, p.x + 16 + off, p.y + 13, PAL.white, sl, 1);
        if (p.hit) bits(g, p.x, p.y, sk, 40 + i, p.crit ? 14 : 9, 24, fade);
      }
      if (p.hit && sk > 0 && sk < 1) g.ring(p.x, p.y, 3 + ease.out(sk) * 14, MIND_L, 1 - sk, (3 + ease.out(sk) * 14) * 0.85);
    });
    const recent = sc.pts.some(p => t >= p.strike + 70 && t < p.strike + 220 && p.hit);
    s.nudge('enemy', recent ? (Math.floor(t / 30) % 2 ? 2 : -2) : 0, 0);
    const up = prog(t, end + 150, end + 750);
    if (up > 0 && up < 1) {
      const r = rng(44);
      for (let i = 0; i < 8; i++) g.rect(s.player.x + (r() - 0.5) * s.player.w * 0.8, s.player.feet - r() * s.player.h * 0.5 - up * 26, 2, 2, i % 2 ? MIND_P : MIND_L, (1 - up) * 0.9);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Intellectual Interval: a chessboard flashes across the screen, then five stat icons light up in turn.
// ---------------------------------------------------------------------------------------------
const ICONS = [['sword', 'ATK'], ['shield', 'DEF'], ['wand', 'SPA'], ['gemshield', 'SPD'], ['bolt', 'SPE']];
const interval = {
  duration: 3100, still: 2300,
  setup(s) {
    const sc = s.scratch;
    sc.ix = Math.max(52, s.player.x + 14); sc.iy = Math.max(16, s.player.top - 16);
    s.at(2250, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 2650, 3050);
    mindDim(g, 0.7 * ease.out(prog(t, 0, 300)) * fade);
    // Chessboard: squares ripple out from the centre in alternating light and dark, then dissolve.
    const SQ = 16, cols = Math.ceil(s.W / SQ), rows = Math.ceil(s.H / SQ);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const d = Math.hypot(i - cols / 2, (j - rows / 2) * 1.3), on = prog(t, 60 + d * 28, 60 + d * 28 + 140), off = prog(t, 700 + d * 22, 700 + d * 22 + 260);
      const a = on * (1 - off);
      if (a <= 0) continue;
      const light = (i + j) % 2 === 0;
      g.rect(i * SQ, j * SQ, SQ, SQ, light ? MIND_P : MIND, (light ? 0.5 : 0.7) * a * fade);
      if (light && on < 1) g.rect(i * SQ, j * SQ, SQ, 1, PAL.white, a);
    }
    // Five stat icons rise above Austine's head in a row; each lights up in turn with a ring and an up-arrow.
    const gapX = 19, x0 = sc.ix - gapX * 2, base = 1000;
    ICONS.forEach(([kind], i) => {
      const x = x0 + i * gapX, y = sc.iy, appear = ease.back(prog(t, base - 160 + i * 40, base + i * 40)), litAt = base + 150 + i * 230;
      const lit = prog(t, litAt, litAt + 140);
      if (appear <= 0) return;
      const out = prog(t, 2450, 3000), rise = ease.in(out) * 16;
      g.rect(x - 9, y - 9 - rise, 18, 18, MIND_D, 0.8 * appear * (1 - out) * fade);
      g.rect(x - 8, y - 8 - rise, 16, 16, '#0b2a1a', 0.9 * appear * (1 - out) * fade);
      drawIcon(g, kind, x, y - rise, lit > 0 ? (i % 2 ? MIND_L : MIND_P) : '#2c4a3a', (0.5 + 0.5 * lit) * appear * (1 - out) * fade, 1 + 0.2 * appear + (lit > 0 && lit < 1 ? 0.3 : 0));
      if (lit > 0 && t < litAt + 520) {
        const k = (t - litAt) / 520;
        g.ring(x, y, 6 + ease.out(k) * 12, MIND_P, 1 - k, (6 + ease.out(k) * 12) * 0.85);
        const ay = y - 11 - k * 8;                                                          // little up-arrow
        g.polyFill([[x, ay - 4], [x + 3, ay], [x - 3, ay]], PAL.white, 1 - k);
        g.rect(x - 1, ay, 2, 4, PAL.white, 1 - k);
      }
      if (lit >= 1) g.star(x, y - 12 - rise, 0, PAL.white, 0.5 + 0.5 * Math.sin(t * 0.02 + i));
    });
    // All lit: a pulse of mind-light at Austine.
    const done = (t - 2250) / 600;
    if (done > 0 && done < 1) {
      g.ring(s.player.x, s.player.y, 8 + ease.out(done) * 34, MIND_P, 1 - done, (8 + ease.out(done) * 34) * 0.9, 2);
      const r = rng(71);
      for (let i = 0; i < 14; i++) g.rect(s.player.x + (r() - 0.5) * s.player.w * 0.9, s.player.feet - r() * s.player.h * 0.5 - done * 30, 2, 2, i % 2 ? MIND_P : MIND_L, (1 - done) * 0.9);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Cognitive Cadence / Harmonic Hypothesis: the two fighters' stat icons trade places on curved paths.
// ---------------------------------------------------------------------------------------------
function swapAnim(kindA, kindB, equations) {
  return {
    duration: 2700, still: 1250,
    setup(s) {
      const sc = s.scratch;
      const slot = (b) => { const cx = clamp(b.x, 30, s.W - 30), y = Math.max(16, b.top - 44); return [{ x: cx - 12, y }, { x: cx + 12, y }]; };
      sc.p = slot(s.player), sc.e = slot(s.enemy);
      sc.swaps = [{ from: sc.p[0], to: sc.e[0], kind: kindA, t0: 800, dir: -1 }, { from: sc.e[0], to: sc.p[0], kind: kindA, t0: 800, dir: 1, foe: true },
        { from: sc.p[1], to: sc.e[1], kind: kindB, t0: 1100, dir: 1 }, { from: sc.e[1], to: sc.p[1], kind: kindB, t0: 1100, dir: -1, foe: true }];
      s.at(1950, () => s.land({ all: true }));
    },
    draw(g, t, s) {
      const sc = s.scratch, FLYMS = 800;
      const fade = 1 - prog(t, 2300, 2650);
      mindDim(g, 0.7 * ease.out(prog(t, 0, 350)) * fade);
      // A dotted link arcs between the two fighters while the swap runs.
      const link = ease.out(prog(t, 500, 900)) * (1 - prog(t, 1900, 2300)) * fade;
      const ax = sc.p[1].x, ay = sc.p[1].y, bx = sc.e[0].x, by = sc.e[0].y, mx = (ax + bx) / 2, my = Math.min(ay, by) - 26;
      if (link > 0) for (let i = 0; i < 24; i++) {
        const k = i / 24, x = (1 - k) * (1 - k) * ax + 2 * (1 - k) * k * mx + k * k * bx, y = (1 - k) * (1 - k) * ay + 2 * (1 - k) * k * my + k * k * by;
        if (i % 2 === 0) g.rect(x, y, 2, 2, MIND_L, link * 0.8);
      }
      // Resting icons at both fighters; the ones in flight are drawn on their curves.
      const settle = (pos, kind, foe) => {
        const sw = sc.swaps.find(w => w.from === pos), arrived = sc.swaps.find(w => w.to === pos);
        const a = ease.back(prog(t, 100, 420)), start = sw.t0, end = sw.t0 + FLYMS;
        const col = foe ? FOE : MIND_P;
        if (t < start) { if (a > 0) drawIcon(g, kind, pos.x, pos.y, col, a * fade, 1.25 + 0.25 * a); return; }
        if (t >= end) {
          const k = prog(t, end, end + 380);
          drawIcon(g, kind, arrived.to.x, arrived.to.y, foe ? MIND_P : FOE, fade, 1.5 + (1 - k) * 0.4);
          if (k < 1) g.ring(arrived.to.x, arrived.to.y, 4 + ease.out(k) * 12, PAL.white, 1 - k, (4 + ease.out(k) * 12) * 0.85);
        }
      };
      sc.swaps.forEach((w) => settle(w.from, w.kind, !!w.foe));
      sc.swaps.forEach((w, i) => {
        const u = prog(t, w.t0, w.t0 + FLYMS);
        if (u <= 0 || u >= 1) return;
        const k = ease.inOut(u), ctrlX = (w.from.x + w.to.x) / 2, ctrlY = (w.from.y + w.to.y) / 2 + w.dir * 38;
        const at = (kk) => [(1 - kk) * (1 - kk) * w.from.x + 2 * (1 - kk) * kk * ctrlX + kk * kk * w.to.x, (1 - kk) * (1 - kk) * w.from.y + 2 * (1 - kk) * kk * ctrlY + kk * kk * w.to.y];
        for (let j = 9; j >= 1; j--) {                                                       // trail of pixels, fading
          const p = at(Math.max(0, ease.inOut(Math.max(0, u - j * 0.028))));
          g.rect(p[0], p[1], 2, 2, j % 2 ? MIND_L : MIND_P, (1 - j / 10) * 0.9 * fade);
        }
        if (equations) {                                                                      // equation symbols shed along the path, drifting up
          for (let j = 0; j < 7; j++) {
            const born = j / 7, age = u - born;
            if (age < 0 || age > 0.45) continue;
            const p = at(ease.inOut(born));
            glyph(g, p[0] + Math.round(Math.sin(j * 2.1 + i) * 3), p[1] - age * 26, (j * 3 + i), j % 2 ? PAL.white : MIND_P, (1 - age / 0.45) * fade);
          }
        }
        const p = at(k), crossing = Math.abs(u - 0.5) < 0.06;
        drawIcon(g, w.kind, p[0], p[1], u > 0.5 ? (w.foe ? MIND_P : FOE) : (w.foe ? FOE : MIND_P), fade, 1.5 + Math.sin(u * Math.PI) * 0.5);
        if (crossing) g.star(p[0], p[1] - 9, 2, PAL.white, 1);
      });
      const done = (t - 1950) / 500;
      if (done > 0 && done < 1) {
        [s.player, s.enemy].forEach((b, i) => g.ring(b.x, b.y - 4, 6 + ease.out(done) * 26, i ? FOE : MIND_P, 1 - done, (6 + ease.out(done) * 26) * 0.85, 2));
      }
    }
  };
}

export const AUSTINE_ANIMS = {
  cerebral_coda: coda,
  perceptive_pizzicato: pizzicato,
  intellectual_interval: interval,
  cognitive_cadence: swapAnim('shield', 'gemshield', false),
  harmonic_hypothesis: swapAnim('sword', 'wand', true)
};

// ---- Auras ----
const BUFFS = ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed'];
export const AUSTINE_AURAS = [
  {   // Intellectual Interval: a faint circuit runs round Austine, with pulses travelling along it, while the boosts last.
    id: 'austine-circuit', side: 'player', active: b => b.id === 'austine' && BUFFS.every(st => hasMod(b, st, 1)),
    draw(g, t, box) {
      const x0 = box.x - box.w * 0.56, x1 = box.x + box.w * 0.56, y0 = box.top + 2, y1 = box.feet + 2, c = 7;
      const loop = [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c], [x0 + c, y0]];
      drawPoly(g, loop, MIND_L, 0.22);
      [[x0, y0 + c], [x1, y0 + c], [x1, y1 - c], [x0, y1 - c]].forEach(([x, y], i) => g.rect(x - 1, y - 1, 3, 3, MIND_P, 0.35 + 0.3 * Math.sin(t * 0.004 + i)));
      for (let i = 0; i < 3; i++) {
        const pu = polyAt(loop, ((t * 0.0003 + i / 3) % 1)), q = pu[pu.length - 1];
        g.rect(q[0], q[1], 2, 2, PAL.white, 0.8);
      }
    }
  }
];
