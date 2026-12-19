// isabela.js: Isabela's five Blood Fraymotif animations (raining notes, spreading veins, plucked strings, heart bloom, droplet ring) and her auras.

import { PAL, clamp, lerp, prog, ease, rng } from './shared.js';

const R = {
  red: '#e02424', bright: '#ff5a5a', pale: '#ffc9c9', crimson: '#a10000', dark: '#4a0000', deep: '#1a0204', haze: '#3a0608', gold: '#ffd76a'
};

// Dim over the battle box: near-black red with dithered haze rising from the floor.
function backdrop(g, a) {
  g.fill('#120204', 0.82 * a);
  for (let i = 0; i < 7; i++) g.rect(0, g.h * (0.35 + i * 0.1), g.w, g.h * 0.11, R.haze, (0.06 + i * 0.05) * a);
}

// ---- Small pixel sprites ----
// Music note: kind 0 quarter, 1 eighth with a flag, 2 beamed pair. (x, y) is the head of the first note.
function note(g, x, y, kind, col, a = 1, size = 1) {
  const head = (hx, hy, c) => { g.disc(hx, hy, 2 * size, c, a, Math.max(1, 1.5 * size)); };
  const stem = (hx, hy, c) => g.rect(hx + 2 * size, hy - 8 * size, size, 8 * size, c, a);
  [[-1, 0, R.deep], [1, 0, R.deep], [0, -1, R.deep], [0, 1, R.deep], [0, 0, col]].forEach(([dx, dy, c]) => {
    const ox = x + dx, oy = y + dy;
    head(ox, oy, c); stem(ox, oy, c);
    if (kind === 1) { g.rect(ox + 2 * size, oy - 8 * size, 3 * size, size, c, a); g.rect(ox + 4 * size, oy - 7 * size, size, 2 * size, c, a); }
    if (kind === 2) {
      head(ox + 6 * size, oy - 1 * size, c); stem(ox + 6 * size, oy - size, c);
      g.line(ox + 2 * size, oy - 8 * size, ox + 8 * size, oy - 9 * size, c, a, Math.max(1, 2 * size));
    }
  });
  g.px(x - 1, y - 1, PAL.white, a * 0.8);
}

const HEART = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
// Pixel heart centred on (cx, cy), `sc` pixels per cell, with a dark outline and a white glint.
function heart(g, cx, cy, sc, col, a = 1) {
  const x0 = cx - 3.5 * sc, y0 = cy - 3 * sc;
  [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => HEART.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === 'x') g.rect(x0 + i * sc + dx, y0 + j * sc + dy, sc, sc, R.deep, a);
  })));
  HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'x') g.rect(x0 + i * sc, y0 + j * sc, sc, sc, j < 2 ? col : R.crimson, a); }));
  g.rect(x0 + sc, y0 + sc, Math.max(1, sc - 1), Math.max(1, sc - 1), PAL.white, a * 0.9);
}

// Blood droplet: a pointed teardrop, `sz` 1..3.
function drop(g, x, y, sz, a = 1, col = R.red) {
  g.disc(x, y, sz, col, a, sz);
  g.rect(x, y - sz - 1, 1, 2, col, a);
  if (sz >= 2) g.rect(x - 1, y - sz, 3, 1, col, a);
  g.px(x - 1, y - 1, R.pale, a);
}

// Padlock icon (about 9 x 11 px). `shut` 0..1 lowers the shackle.
function lock(g, x, y, shut, a = 1) {
  const sh = Math.round((1 - shut) * 3);
  g.rect(x - 3, y - 7 - sh, 1, 4, R.pale, a); g.rect(x + 3, y - 7 - sh, 1, 4, R.pale, a); g.rect(x - 3, y - 8 - sh, 7, 1, R.pale, a);
  g.rect(x - 5, y - 3, 11, 9, R.deep, a); g.rect(x - 4, y - 2, 9, 7, R.red, a); g.rect(x - 4, y - 2, 9, 2, R.bright, a);
  g.rect(x, y, 1, 3, R.deep, a); g.px(x - 4, y - 2, PAL.white, a);
}

// "x2" in pixels, `u` pixels per cell, centred on (cx, cy).
function times2(g, cx, cy, u, col, a = 1) {
  const TWO = ['xxx', '..x', 'xxx', 'x..', 'xxx'], X = ['x.x', '.x.', 'x.x'];
  const draw = (ox, oy, rows, c, d) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') g.rect(ox + i * u + d[0], oy + j * u + d[1], u, u, c, a); }));
  const x0 = cx - 4 * u, y0 = cy - 2.5 * u;
  [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(d => { draw(x0, y0 + u, X, R.deep, d); draw(x0 + 4 * u + 1, y0, TWO, R.deep, d); });
  draw(x0, y0 + u, X, PAL.white, [0, 0]); draw(x0 + 4 * u + 1, y0, TWO, col, [0, 0]);
}

// Where a side's stat chips sit, in overlay pixels (falls back to above the battler when it has none).
function chipSpot(s, side) {
  const box = s.ui.container?.getBoundingClientRect();
  const el = s.ui.container?.querySelector(`.battler-badges-${side}`);
  const b = side === 'player' ? s.player : s.enemy;
  if (box && box.width && el) {
    const r = el.getBoundingClientRect(), k = box.width / s.W;
    if (r.width) return { x: Math.round((r.left + r.width / 2 - box.left) / k), y: Math.round((r.top + r.height / 2 - box.top) / k) };
  }
  return { x: b.x, y: b.top - 10 };
}

// ---- Veins: seeded branching paths. Segment d (0..1) is how far along the growth it appears. ----
function veinPath(r, x0, y0, x1, y1, n, jit) {
  const pts = [[x0, y0]];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    pts.push([lerp(x0, x1, u) + (r() - 0.5) * jit * (i < n ? 1 : 0.2), lerp(y0, y1, u) + (r() - 0.5) * jit * (i < n ? 1 : 0.2)]);
  }
  return pts;
}
function growVeins(r, segs, pts, d0, d1, w, depth) {
  for (let i = 1; i < pts.length; i++) {
    const d = lerp(d0, d1, i / (pts.length - 1)), dp = lerp(d0, d1, (i - 1) / (pts.length - 1));
    segs.push({ x0: pts[i - 1][0], y0: pts[i - 1][1], x1: pts[i][0], y1: pts[i][1], d0: dp, d1: d, w });
    if (depth > 0 && i > 1 && r() < 0.42) {                        // a side branch off this point
      const [bx, by] = pts[i], ang = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6);
      const len = 14 + r() * 22, ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      growVeins(r, segs, veinPath(r, bx, by, ex, ey, 4, 5), d, Math.min(1, d + 0.14), Math.max(1, w - 1), depth - 1);
    }
  }
}
function drawVeins(g, segs, grow, a, pulse = -1, bright = R.bright) {
  segs.forEach((sg) => {
    const k = prog(grow, sg.d0, sg.d1);
    if (k <= 0) return;
    const x1 = lerp(sg.x0, sg.x1, k), y1 = lerp(sg.y0, sg.y1, k);
    g.line(sg.x0, sg.y0, x1, y1, R.deep, a, sg.w + 1);
    const hot = pulse >= 0 && Math.abs(sg.d1 - pulse) < 0.09;
    g.line(sg.x0, sg.y0, x1, y1, hot ? PAL.white : R.crimson, a, Math.max(1, sg.w - 1));
    if (hot || sg.w > 2) g.line(sg.x0, sg.y0, x1, y1, hot ? R.pale : bright, a * 0.85, 1);
  });
}

// ---------------------------------------------------------------------------------------------
// Crimson Cantata: blood-red notes rain on the enemy, stat chips flash "x2", one giant note crashes down.
// ---------------------------------------------------------------------------------------------
const CRASH = 1700;
const cantata = {
  duration: 2900, still: 1250,
  setup(s) {
    const sc = s.scratch, r = rng(31);
    sc.hit = s.hit(0).hit;
    sc.notes = Array.from({ length: 30 }, (_, i) => {
      const tx = s.enemy.x + (r() - 0.5) * 120;
      return { x0: tx - 40 - r() * 30, tx, at: 300 + i * 38 + r() * 60, dur: 520 + r() * 320, kind: i % 3, sz: r() < 0.25 ? 2 : 1, ground: s.enemy.feet - r() * 18 };
    });
    sc.chips = { player: chipSpot(s, 'player'), enemy: chipSpot(s, 'enemy') };
    s.at(CRASH, () => { s.flash(220, PAL.white, sc.hit ? 0.6 : 0); if (sc.hit) s.shake(13); s.land({ hit: 0 }); });
    s.at(2050, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy;
    const fade = 1 - prog(t, 2450, 2880);
    backdrop(g, 0.9 * ease.out(prog(t, 0, 350)) * fade);
    // The staff: five crimson lines sweep in across the top.
    const staff = ease.out(prog(t, 120, 600)) * fade;
    for (let i = 0; i < 5; i++) {
      const y = 22 + i * 5;
      g.rect(0, y, s.W * staff, 1, R.crimson, 0.9); g.rect(0, y + 1, s.W * staff, 1, R.deep, 0.5);
    }
    // Notes rain down at a slant and splash on the floor in blood.
    sc.notes.forEach((n, i) => {
      const k = prog(t, n.at, n.at + n.dur);
      if (k <= 0 || k >= 1.0) { if (k >= 1 && t < n.at + n.dur + 300) splash(g, n.tx, n.ground, (t - n.at - n.dur) / 300, fade, i); return; }
      const e2 = ease.in(k), x = lerp(n.x0, n.tx, e2), y = lerp(-10, n.ground, e2);
      for (let j = 1; j <= 3; j++) g.px(lerp(n.x0, n.tx, ease.in(Math.max(0, k - j * 0.05))), lerp(-10, n.ground, ease.in(Math.max(0, k - j * 0.05))) - 4, R.red, fade * (0.45 - j * 0.1), 2);
      note(g, x, y, n.kind, i % 4 === 0 ? R.bright : R.red, fade, n.sz);
    });
    // "x2" pops up on both sides' stat chips, pulses, and leaves.
    const pop = ease.back(prog(t, 950, 1200)) * (1 - prog(t, 1560, 1760));
    if (pop > 0.02) {
      ['player', 'enemy'].forEach((side) => {
        const c = sc.chips[side], u = Math.max(1, Math.round(3 * pop));
        g.ring(c.x, c.y, 12 + (1 - pop) * 12 + (t % 300) / 30, R.bright, 0.7 * pop, (12 + (t % 300) / 30) * 0.7);
        times2(g, c.x, c.y, u, R.gold, fade);
        g.star(c.x - 12, c.y - 8, 1, PAL.white, pop * (0.5 + 0.5 * Math.sin(t * 0.03)));
        g.star(c.x + 12, c.y + 7, 1, PAL.white, pop * (0.5 + 0.5 * Math.cos(t * 0.03)));
      });
    }
    // The giant note: falls from above the enemy, a red streak behind it, then shatters.
    const fall = prog(t, 1380, CRASH);
    const cx = e.x - 6, cy = e.y - 6;
    if (fall > 0 && t < CRASH) {
      const f = ease.in(fall), y = lerp(-30, cy, f), x = lerp(cx - 28, cx, f);
      for (let j = 1; j <= 8; j++) g.rect(x + 8 - j * 2, y - 8 - j * 5, 3, 5, R.red, (1 - j / 9) * 0.6);
      note(g, x, y, 2, R.bright, 1, 3);
    }
    if (!sc.hit && t >= CRASH && t < CRASH + 500) {                 // whiff: it lands in the floor beside the enemy
      note(g, cx - 28, e.feet - 2, 2, R.bright, 1 - prog(t, CRASH, CRASH + 500), 3);
    }
    const ib = t - CRASH;
    if (ib > 0 && ib < 750) {
      const k = ib / 750, rr = rng(4);
      if (sc.hit) {
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * 6.283 + rr() * 0.3, d = ease.out(k) * (14 + rr() * 34);
          g.line(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, i % 2 ? R.bright : PAL.white, 1 - k, i % 3 ? 1 : 2);
        }
        for (let i = 0; i < 6; i++) note(g, cx + (rr() - 0.5) * 70 * ease.out(k), cy + (rr() - 0.7) * 50 * ease.out(k), i % 3, R.red, 1 - k);
        g.ring(cx, cy, 6 + ease.out(k) * 34, R.bright, 1 - k, (6 + ease.out(k) * 34) * 0.8, 2);
      }
    }
  }
};
function splash(g, x, y, k, a, seed) {                              // a few droplets flick up from where a note landed
  if (k <= 0 || k >= 1) return;
  const r = rng(seed + 100);
  for (let i = 0; i < 4; i++) {
    const dx = (r() - 0.5) * 18 * k, dy = -Math.sin(k * Math.PI) * (4 + r() * 8);
    g.px(x + dx, y + dy, i % 2 ? R.bright : R.red, a * (1 - k), 2);
  }
}

// ---------------------------------------------------------------------------------------------
// Vein Vibrato: veins spread from Isabela across the floor to the enemy (weaken), then a pulse runs back into her (empower).
// The executor applies both sides together, so both phases play whenever the stat changes are there.
// ---------------------------------------------------------------------------------------------
const stageDelta = (info, side, stats) => stats.reduce((n, k) => n + (((side === 'player' ? info.player : info.enemy).stages[k] || 0) - ((side === 'player' ? info.before.playerStages : info.before.enemyStages)[k] || 0)), 0);
const vibrato = {
  duration: 3000, still: 1500,
  setup(s) {
    const sc = s.scratch, r = rng(77), p = s.player, e = s.enemy;
    sc.weaken = stageDelta(s.info, 'enemy', ['defense', 'specialDefense']) < 0;
    sc.empower = stageDelta(s.info, 'player', ['attack', 'specialAttack', 'speed']) > 0;
    if (!sc.weaken && !sc.empower) sc.weaken = sc.empower = true;
    sc.start = [p.x + p.w * 0.2, p.feet - 6];
    sc.end = [e.x - e.w * 0.2, e.feet - 8];
    sc.segs = [];
    [-6, 6, 0].forEach((off, i) => growVeins(r, sc.segs, veinPath(r, sc.start[0], sc.start[1] + off, sc.end[0], sc.end[1] + off * 0.4, 16, 8), 0, 1, i === 2 ? 3 : 2, 2));
    sc.web = [];                                                    // webbing over the enemy itself
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + 0.3, bx = e.x + Math.cos(a) * e.w * 0.5, by = e.y + Math.sin(a) * e.h * 0.5;
      growVeins(r, sc.web, veinPath(r, bx, by, e.x + (r() - 0.5) * 12, e.y + (r() - 0.5) * 14, 6, 6), 0, 1, 2, 1);
    }
    s.at(sc.weaken ? 1500 : 1000, () => { s.flash(160, R.red, 0.25); s.shake(4); s.land({ stats: true }); });
    s.at(2500, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, p = s.player, e = s.enemy;
    const fade = 1 - prog(t, 2650, 2980);
    backdrop(g, 0.82 * ease.out(prog(t, 0, 350)) * fade);
    const spread = prog(t, 350, 1500);
    // Beat: the whole network pulses once a second, and a bright pulse travels from Isabela to the enemy.
    const beat = Math.pow(Math.max(0, Math.sin(t * 0.009)), 6);
    g.ring(p.x, p.feet - 6, 8 + ease.out(prog(t, 250, 700)) * 18, R.bright, 0.8 * (1 - prog(t, 500, 800)) * fade, 5, 2);
    if (sc.weaken) {
      drawVeins(g, sc.segs, spread, fade, t > 800 && t < 1700 ? prog(t, 800, 1700) : -1);
      const web = ease.out(prog(t, 1250, 1700));
      if (web > 0) {
        drawVeins(g, sc.web, web, fade * (1 - prog(t, 2300, 2900) * 0.6), beat > 0.5 ? 0.5 : -1);
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + t * 0.002; g.px(e.x + Math.cos(a) * e.w * 0.55, e.y + Math.sin(a) * e.h * 0.55, R.pale, web * fade * 0.8); }
      }
    }
    if (sc.empower) {
      // The pulse (and sparks) runs back into Isabela; she glows red and sparks rise off her.
      const back = prog(t, sc.weaken ? 1750 : 800, sc.weaken ? 2250 : 1500);
      if (back > 0) {
        if (back < 1) {
          drawVeins(g, sc.segs, 1, fade * (1 - back * 0.4), 1 - back, R.bright);
          const px = lerp(sc.end[0], sc.start[0], ease.in(back)), py = lerp(sc.end[1], sc.start[1], ease.in(back));
          g.star(px, py, 2, PAL.white, fade);
          for (let j = 1; j <= 4; j++) g.px(px + j * 4, py - j, R.bright, fade * (0.8 - j * 0.18), 2);
        }
        const up = prog(t, sc.weaken ? 2200 : 1300, sc.weaken ? 2900 : 2000), rr = rng(19);
        if (up > 0) {
          g.ring(p.x, p.y, 12 + ease.out(up) * 28, R.bright, (1 - up) * fade, (12 + ease.out(up) * 28) * 0.85, 2);
          g.ring(p.x, p.y, 8 + ease.out(up) * 18, PAL.white, (1 - up) * fade * 0.7, (8 + ease.out(up) * 18) * 0.85);
          for (let i = 0; i < 18; i++) {
            const x = p.x + (rr() - 0.5) * p.w * 0.9, y = p.feet - rr() * p.h * 0.5 - up * (20 + rr() * 34);
            g.star(x, y, i % 5 === 0 ? 1 : 0, i % 2 ? R.bright : PAL.white, (1 - up) * fade);
          }
        }
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Pulse Pizzicato: three strings are plucked, each snap sends a shock wave into the enemy on its own real hit;
// a padlock then clicks shut over the weapon that was disabled.
// ---------------------------------------------------------------------------------------------
const PLUCK = [800, 1280, 1760], PULL = 280, FLIGHT = 240;
const disabledSide = (info) => {
  const on = (b) => !!(b && b.statusEffects && b.statusEffects.weaponAbilitiesDisabled && b.statusEffects.weaponAbilitiesDisabled.turnsRemaining > 0);
  return on(info.enemy) ? 'enemy' : on(info.player) ? 'player' : 'enemy';
};
const weaponSpot = (b, side) => ({ x: Math.round(b.x + (side === 'player' ? 1 : -1) * b.w * 0.42), y: Math.round(b.y + b.h * 0.02) });

const pizzicato = {
  duration: 3000, still: 1900,
  setup(s) {
    const sc = s.scratch, p = s.player, e = s.enemy;
    sc.sx = p.x + p.w * 0.38; sc.ex = e.x - e.w * 0.36;
    sc.ys = [e.y - 20, e.y - 2, e.y + 16];
    sc.side = disabledSide(s.info);
    sc.spot = weaponSpot(sc.side === 'enemy' ? e : p, sc.side);
    sc.hitI = [0, 1, 2].map(i => s.hit(i).hit);
    PLUCK.forEach((tp, i) => s.at(tp + FLIGHT, () => {
      if (sc.hitI[i]) { s.shake(5 + (s.hit(i).crit ? 4 : 0)); s.flash(90, R.pale, 0.25); }
      s.land({ hit: i });
    }));
    s.at(PLUCK[2] + FLIGHT + 420, () => { s.flash(140, R.red, 0.25); s.land({ all: true }); });
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy;
    const fade = 1 - prog(t, 2650, 2980);
    backdrop(g, 0.85 * ease.out(prog(t, 0, 350)) * fade);
    const on = ease.out(prog(t, 150, 560)) * fade;
    const span = sc.ex - sc.sx;
    // The strings: pegs at both ends; a pluck pulls the middle toward Isabela, then it snaps and rings out.
    sc.ys.forEach((y, i) => {
      const tp = PLUCK[i], pull = ease.in(prog(t, tp - PULL, tp)), rel = t - tp;
      let amp = 0;
      if (rel < 0) amp = -pull * 16;
      else amp = 16 * Math.exp(-rel / 170) * Math.cos(rel * 0.06) * (rel < 700 ? 1 : 0);
      for (let x = 0; x <= span; x += 2) {
        const u = x / span, sh = Math.sin(u * Math.PI);
        const yy = y + amp * sh * (rel < 0 ? 1 : 1);
        g.rect(sc.sx + x, yy, 2, 2, R.deep, on); g.rect(sc.sx + x, yy, 2, 1, rel > 0 && rel < 120 ? PAL.white : R.bright, on);
      }
      [sc.sx, sc.ex].forEach((px) => { g.rect(px - 1, y - 4, 3, 9, R.deep, on); g.rect(px, y - 3, 1, 7, R.red, on); g.px(px, y - 3, R.pale, on); });
      // On release a crescent shock wave runs along the string line toward the enemy.
      const fk = prog(t, tp, tp + FLIGHT);
      if (fk > 0 && fk < 1) {
        const wx = lerp(sc.sx, sc.ex, ease.in(fk)), miss = !sc.hitI[i], wy = y - (miss ? ease.in(fk) * 26 : 0);
        for (let j = -7; j <= 7; j++) {
          const bend = Math.abs(j) * 0.5;
          g.rect(wx - bend, wy + j, 2, 1, R.bright, fade * (1 - Math.abs(j) / 9));
          g.rect(wx - bend - 2, wy + j, 2, 1, R.red, fade * (0.5 - Math.abs(j) / 18));
        }
        g.star(wx, wy, 1, PAL.white, fade);
      }
      // Impact (or a spent whiff) where it meets the enemy.
      const ik = prog(t, tp + FLIGHT, tp + FLIGHT + 380);
      if (ik > 0 && ik < 1 && sc.hitI[i]) {
        const rr = rng(i + 8), ex = e.x, ey = y;
        for (let j = 0; j < 9; j++) {
          const a = (j / 9) * 6.283 + rr() * 0.4, d = ease.out(ik) * (10 + rr() * 18);
          g.line(ex + Math.cos(a) * 3, ey + Math.sin(a) * 3, ex + Math.cos(a) * d, ey + Math.sin(a) * d * 0.8, j % 2 ? PAL.white : R.bright, 1 - ik);
        }
        g.ring(ex, ey, 4 + ease.out(ik) * 22, R.bright, 1 - ik, (4 + ease.out(ik) * 22) * 0.8, 2);
        g.star(ex, ey, 2, PAL.white, 1 - ik);
      }
    });
    // The padlock clicks shut over the disabled weapon, with a ring and a few sparks.
    const lt = PLUCK[2] + FLIGHT + 250;
    const lk = ease.out(prog(t, lt, lt + 220));
    if (lk > 0) {
      const sp = sc.spot, bob = Math.round(Math.sin(t * 0.006) * 1);
      const drop2 = (1 - lk) * -22;
      lock(g, sp.x, sp.y + drop2 + bob, ease.in(prog(t, lt + 160, lt + 300)), fade);
      const ck = prog(t, lt + 200, lt + 650);
      if (ck > 0 && ck < 1) {
        g.ring(sp.x, sp.y, 4 + ease.out(ck) * 20, PAL.white, 1 - ck, (4 + ease.out(ck) * 20) * 0.8, 2);
        for (let j = 0; j < 8; j++) { const a = j * 0.785; g.px(sp.x + Math.cos(a) * ease.out(ck) * 20, sp.y + Math.sin(a) * ease.out(ck) * 16, j % 2 ? R.bright : PAL.white, 1 - ck, 2); }
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Scarlet Serenade: notes and droplets rise and gather into a crimson heart that blooms over whoever was healed.
// ---------------------------------------------------------------------------------------------
const serenade = {
  duration: 2800, still: 1500,
  setup(s) {
    const sc = s.scratch, { info } = s;
    const gainP = info.player.hp - info.before.playerHp, gainE = info.enemy.hp - info.before.enemyHp;
    sc.side = gainE > gainP ? 'enemy' : 'player';
    sc.heal = Math.max(gainP, gainE);
    sc.target = sc.side === 'enemy' ? s.enemy : s.player;
    sc.src = s.player;
    const r = rng(5);
    sc.motes = Array.from({ length: 16 }, (_, i) => ({ a: r() * 6.283, d: 22 + r() * 24, at: 350 + i * 45, kind: i % 3, ph: r() * 6.28 }));
    s.at(1500, () => { s.flash(150, R.red, 0.25); s.land({ all: true }); });
  },
  draw(g, t, s) {
    const sc = s.scratch, b = sc.target, p = sc.src;
    const fade = 1 - prog(t, 2300, 2780);
    backdrop(g, 0.78 * ease.out(prog(t, 0, 350)) * fade);
    const hx = b.x, hy = Math.max(26, b.top - 14);
    // Notes and droplets spiral up and in toward the heart's place.
    sc.motes.forEach((m, i) => {
      const k = prog(t, m.at, m.at + 950);
      if (k <= 0 || k >= 1) return;
      const e2 = ease.inOut(k), ang = m.a + k * 5, rad = m.d * (1 - e2);
      const x = lerp(p.x, hx, e2) + Math.cos(ang) * rad, y = lerp(p.feet - 10, hy, e2) + Math.sin(ang) * rad * 0.6;
      const A = fade * Math.sin(k * Math.PI);
      if (m.kind === 2) drop(g, x, y, 2, A, i % 2 ? R.bright : R.red); else note(g, x, y, m.kind, i % 2 ? R.bright : R.red, A);
    });
    // The heart blooms: pops in with overshoot, beats twice, rings out.
    const bloom = ease.back(prog(t, 1000, 1450));
    if (bloom > 0.02) {
      const beat = 1 + 0.18 * Math.max(0, Math.sin((t - 1450) * 0.014)) * (t > 1450 ? 1 - prog(t, 1450, 2250) : 0);
      const sz = Math.max(1, Math.round(6 * bloom * beat));
      const A = fade;
      for (let i = 0; i < 12; i++) {                                // rays
        const a = (i / 12) * 6.283 + t * 0.001, rr = 14 * bloom + 10 + Math.sin(t * 0.01 + i) * 2;
        g.line(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 0.9, hx + Math.cos(a) * (rr + 6), hy + Math.sin(a) * (rr + 6) * 0.9, R.red, A * 0.7);
      }
      heart(g, hx, hy, sz, R.bright, A);
      g.ring(hx, hy, 8 + ease.out(prog(t, 1100, 1900)) * 36, R.bright, (1 - prog(t, 1100, 1900)) * A, (8 + ease.out(prog(t, 1100, 1900)) * 36) * 0.85, 2);
    }
    // After the heart: droplets fall softly over the healed battler and a warm glow wraps it.
    const rain = prog(t, 1500, 2350);
    if (rain > 0) {
      const r = rng(77);
      for (let i = 0; i < 20; i++) {
        const x = b.x + (r() - 0.5) * b.w * 1.1, y0 = hy + 6, y = lerp(y0, b.feet - 6, ((rain * 1.3 + i * 0.07) % 1));
        g.px(x, y, i % 2 ? R.bright : R.pale, fade * (1 - rain * 0.5), 2);
      }
      g.ring(b.x, b.y, 14 + ease.out(rain) * 22, R.bright, (1 - rain) * fade, (14 + ease.out(rain) * 22) * 0.85, 2);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Bloodborne Ballad: a ring of blood droplets spirals in around Isabela and closes into a protective orbit.
// ---------------------------------------------------------------------------------------------
const orbitDrops = (g, p, t, n, rx, ry, a, spin) => {
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 6.283 + t * spin, x = p.x + Math.cos(ang) * rx, y = p.y + Math.sin(ang) * ry;
    const front = Math.sin(ang) > 0;
    drop(g, x, y + Math.sin(t * 0.004 + i) * 1.2, front ? 3 : 2, a * (front ? 1 : 0.6), i % 3 ? R.red : R.bright);
  }
};
const ballad = {
  duration: 2800, still: 1700,
  setup(s) {
    const sc = s.scratch, r = rng(14);
    sc.drops = Array.from({ length: 12 }, (_, i) => ({ a0: (i / 12) * 6.283, far: 60 + r() * 30, at: 350 + i * 55 }));
    s.at(1550, () => { s.flash(170, R.red, 0.3); s.land({ all: true }); });
  },
  draw(g, t, s) {
    const sc = s.scratch, p = s.player;
    const fade = 1 - prog(t, 2350, 2780);
    backdrop(g, 0.8 * ease.out(prog(t, 0, 350)) * fade);
    const rx = p.w * 0.58, ry = p.h * 0.5, cx = Math.max(rx + 6, p.x);
    const close = ease.out(prog(t, 1350, 1600));
    // Droplets spiral in from far away to the orbit.
    sc.drops.forEach((d, i) => {
      const k = ease.out(prog(t, d.at, d.at + 900));
      if (k <= 0) return;
      const ang = d.a0 + t * 0.003 * (1 + (1 - k) * 2) + (1 - k) * 4, far = lerp(d.far, 0, k);
      const x = cx + Math.cos(ang) * (rx + far), y = p.y + Math.sin(ang) * (ry + far * 0.7);
      const front = Math.sin(ang) > 0;
      for (let j = 1; j <= 3; j++) g.px(cx + Math.cos(ang - j * 0.2) * (rx + far), p.y + Math.sin(ang - j * 0.2) * (ry + far * 0.7), R.red, fade * (0.5 - j * 0.12) * k, 2);
      drop(g, x, y, front ? 3 : 2, fade * k * (front ? 1 : 0.65), i % 3 ? R.red : R.bright);
    });
    if (close > 0) {
      g.ring(cx, p.y, rx, R.bright, fade * 0.45 * close, ry, 1);
      g.ring(cx, p.y, rx + 2, R.crimson, fade * 0.5 * close, ry + 2, 1);
      const f = 1 - prog(t, 1600, 2150);
      if (f > 0) { g.ring(cx, p.y, rx + (1 - f) * 28, PAL.white, f, ry + (1 - f) * 22, 2); g.ring(cx, p.y, rx + (1 - f) * 16, R.bright, f * 0.8, ry + (1 - f) * 12, 2); }
      for (let i = 0; i < 5; i++) {                                 // regeneration: small plus signs of life drift up
        const k = (t * 0.0006 + i / 5) % 1;
        g.rect(cx + (i - 2) * 9, p.feet - 10 - k * 40, 3, 1, R.pale, fade * (1 - k) * close); g.rect(cx + (i - 2) * 9 + 1, p.feet - 11 - k * 40, 1, 3, R.pale, fade * (1 - k) * close);
      }
    }
  }
};

export const ISABELA_ANIMS = {
  crimson_cantata: cantata,
  vein_vibrato: vibrato,
  pulse_pizzicato: pizzicato,
  scarlet_serenade: serenade,
  bloodborne_ballad: ballad
};

// ---- Auras ----
const hasMod = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);
const status = (b, key) => !!(b.statusEffects && b.statusEffects[key] && b.statusEffects[key].turnsRemaining > 0);

export const ISABELA_AURAS = [
  {   // Bloodborne Ballad: droplets orbit Isabela while the regeneration lasts.
    id: 'isabela-regen', side: 'player', active: b => b.id === 'isabela' && status(b, 'regeneration'),
    draw(g, t, box) { orbitDrops(g, { x: Math.max(box.w * 0.55 + 6, box.x), y: box.y }, t, 8, box.w * 0.55, box.h * 0.46, 0.95, 0.0015); }
  },
  {   // Vein Vibrato (empower): thin veins pulse up the sides of Isabela while her Atk / Sp. Atk boost lasts.
    id: 'isabela-veins-up', side: 'player', active: b => b.id === 'isabela' && hasMod(b, 'attack', 1) && hasMod(b, 'specialAttack', 1),
    draw(g, t, box) {
      const beat = Math.pow(Math.max(0, Math.sin(t * 0.006)), 4);
      [-1, 1].forEach((sd, j) => {
        let px = box.x + sd * box.w * 0.46, py = box.feet - 2;
        for (let i = 0; i < 9; i++) {
          const nx = px + Math.sin(i * 1.7 + j) * 4 * 0.8 - sd * 0.8, ny = py - box.h * 0.1;
          g.line(px, py, nx, ny, R.deep, 0.8, 3); g.line(px, py, nx, ny, beat > 0.4 ? R.bright : R.crimson, 0.9, 1);
          px = nx; py = ny;
        }
      });
      for (let i = 0; i < 4; i++) g.px(box.x + (i - 1.5) * box.w * 0.3, box.feet - ((t * 0.02 + i * 17) % box.h), R.bright, 0.7, 2);
    }
  },
  {   // Vein Vibrato (weaken): dark cracks of red veins at the enemy's feet while its Def / Sp. Def drop lasts.
    id: 'isabela-veins-down', side: 'enemy', active: b => hasMod(b, 'defense', -1) && hasMod(b, 'specialDefense', -1),
    draw(g, t, box, view) {
      const cx = Math.min(box.x, view.W - 26), beat = Math.pow(Math.max(0, Math.sin(t * 0.006)), 4);
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * (0.1 + i * 0.16), len = 12 + (i % 3) * 7;
        const x1 = cx + Math.cos(a) * len * 1.3, y1 = box.feet - 3 + Math.sin(a) * len * 0.8;
        g.line(cx, box.feet - 3, x1, y1, R.deep, 0.85, 3); g.line(cx, box.feet - 3, x1, y1, beat > 0.4 ? R.bright : R.crimson, 0.9, 1);
      }
    }
  },
  {   // Pulse Pizzicato: a small padlock floats at the weapon side of whoever has weapon abilities disabled.
    id: 'isabela-lock-player', side: 'player', active: b => b.id === 'isabela' && status(b, 'weaponAbilitiesDisabled'),
    draw(g, t, box) { const sp = weaponSpot(box, 'player'); lock(g, sp.x, sp.y - 4 + Math.round(Math.sin(t * 0.004)), 1, 0.8); }
  },
  {
    id: 'isabela-lock-enemy', side: 'enemy', active: b => status(b, 'weaponAbilitiesDisabled'),
    draw(g, t, box, view) { const sp = weaponSpot(box, 'enemy'); lock(g, Math.min(sp.x, view.W - 10), sp.y - 4 + Math.round(Math.sin(t * 0.004)), 1, 0.8); }
  }
];
