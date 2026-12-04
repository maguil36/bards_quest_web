// nicholas.js: Nicholas's five Light Fraymotif animations (white-out and dizzy stars, bullseye, sun rays, rising sun and pillar, flare arrows) and his auras.

import { PAL, clamp, lerp, prog, ease, rng } from './shared.js';

const GOLD = '#f2a400', GOLD_L = '#ffd24a', GOLD_P = '#fff3b0', GOLD_D = '#a86b00', EMBER = '#ff7a1c', WARM = '#1c1000';

const TAU = Math.PI * 2;
const hand = (s) => ({ x: s.player.x + Math.round(s.player.w * 0.3), y: s.player.y - 6 });   // where light leaves Nicholas

// Warm darkening over the battle box with a dithered lift at the horizon, like Opal's backdrop but sunlit.
function warmDim(g, a) {
  g.fill(WARM, 0.62 * a);
  for (let i = 0; i < 6; i++) g.dither(0, g.h * (0.35 + i * 0.1), g.w, g.h * 0.1, GOLD_D, 0.1 + i * 0.05, 0.35 * a);
}

// Chunky wedge rays around a centre: alternate long and short, colours alternate, rotating.
function rays(g, cx, cy, n, r0, r1, rot, a, halfW = 0.07) {
  for (let i = 0; i < n; i++) {
    const ang = rot + (i / n) * TAU, len = i % 2 ? r1 * 0.68 : r1;
    const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
    const w0 = 1 + r0 * halfW * 0.4, w1 = 1 + len * halfW * 0.16;
    g.polyFill([[cx + dx * r0 + px * w0, cy + dy * r0 + py * w0], [cx + dx * len + px * w1, cy + dy * len + py * w1],
      [cx + dx * len - px * w1, cy + dy * len - py * w1], [cx + dx * r0 - px * w0, cy + dy * r0 - py * w0]], i % 2 ? GOLD_L : GOLD_P, a * (i % 2 ? 0.7 : 0.9));
  }
}

// A pixel sun: banded disc (dark rim, gold, bright, pale core) with a dithered halo.
function sun(g, cx, cy, r, a) {
  g.disc(cx, cy, r + 5, GOLD, 0.22 * a);
  g.disc(cx, cy, r + 2, GOLD, 0.45 * a);
  g.disc(cx, cy, r, GOLD_D, a);
  g.disc(cx, cy, r - 2, GOLD, a);
  g.disc(cx, cy, r * 0.74, GOLD_L, a);
  g.disc(cx, cy, r * 0.46, GOLD_P, a);
  g.disc(cx - r * 0.12, cy - r * 0.12, r * 0.2, PAL.white, a);
}

// Seeded spark burst: n sparks fly out from (x, y), k runs 0..1.
function sparks(g, x, y, k, seed, n, dist, a = 1, flat = 0.8) {
  if (k <= 0 || k >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + r() * 0.4, d = 5 + ease.out(k) * (dist * (0.5 + r() * 0.5));
    g.star(x + Math.cos(ang) * d, y + Math.sin(ang) * d * flat, k < 0.45 && i % 3 === 0 ? 2 : 0, i % 3 ? GOLD_P : GOLD_L, (1 - k) * a);
  }
}

// Gold motes rise from a battler (stat-up aftermath).
function motes(g, box, up, seed, n = 14) {
  if (up <= 0 || up >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = box.x + (r() - 0.5) * box.w * 0.9, y0 = box.feet - r() * box.h * 0.5, y = y0 - up * (28 + r() * 30);
    g.star(x, y, i % 4 === 0 ? 1 : 0, i % 2 ? GOLD_L : PAL.white, (1 - up) * 0.9);
  }
}

// Dizzy stars orbiting a point (front half drawn bigger and brighter).
function dizzy(g, cx, cy, rx, ry, t, n, a) {
  for (let i = 0; i < n; i++) {
    const ang = t * 0.006 + (i / n) * TAU, front = Math.sin(ang) > 0;
    g.star(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, front ? 2 : 1, i % 2 ? GOLD_L : PAL.white, a * (front ? 1 : 0.65));
  }
}

const hasMod = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);

// ---------------------------------------------------------------------------------------------
// Blinding Bolero: a white flash blinds the screen, the enemy is left dazed with spinning stars.
// ---------------------------------------------------------------------------------------------
const bolero = {
  duration: 2500, still: 1050,
  setup(s) {
    const sc = s.scratch, h = hand(s);
    sc.h = h;
    s.at(700, () => { s.shake(8); s.land({ hit: 0 }); });
    s.at(950, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, h = sc.h, e = s.enemy;
    // Build-up: light motes converge on Nicholas's hand, a ring tightens.
    const build = prog(t, 0, 380);
    if (build > 0 && build < 1) {
      const r = rng(4);
      for (let i = 0; i < 16; i++) {
        const ang = r() * TAU, d0 = 30 + r() * 40, d = d0 * (1 - ease.in(build));
        g.star(h.x + Math.cos(ang) * d, h.y + Math.sin(ang) * d * 0.8, build > 0.7 ? 1 : 0, i % 2 ? GOLD_L : PAL.white, 0.5 + build * 0.5);
      }
      g.ring(h.x, h.y, 26 * (1 - build) + 3, GOLD_L, 0.9, (26 * (1 - build) + 3) * 0.8);
      g.disc(h.x, h.y, 2 + build * 5, PAL.white, build);
    }
    // The flash: hard white, holds, then dissolves in dither steps.
    const white = t < 700 ? ease.in(prog(t, 380, 440)) : 1 - ease.inOut(prog(t, 760, 1500));
    // Rays burst from her hand and spin over the white.
    const rayA = ease.out(prog(t, 400, 520)) * (1 - prog(t, 900, 1350));
    if (rayA > 0) rays(g, h.x, h.y, 18, 4, 60 + ease.out(prog(t, 400, 900)) * 200, t * 0.0008, rayA, 0.12);
    if (white > 0) g.fill(PAL.white, Math.ceil(white * 4) / 4);       // quantised steps keep the dissolve pixel-like
    if (white > 0.5) { g.rect(0, 0, s.W, s.H, GOLD_P, (white - 0.5) * 0.25); }
    // The blind: the enemy staggers dazed; gold flare at the point of impact.
    const wob = t > 700 ? Math.round(Math.sin(t * 0.03) * 2 * (1 - prog(t, 1500, 2100))) : 0;
    s.nudge('enemy', wob, 0);
    const daze = ease.out(prog(t, 780, 1000)) * (1 - prog(t, 2150, 2450));
    if (t > 780) {
      const top = e.top + 6;
      dizzy(g, e.x, top, Math.min(18, e.w * 0.38), 5, t, 5, daze);
      dizzy(g, e.x, top - 6, Math.min(11, e.w * 0.25), 3, -t * 1.4 + 90, 3, daze * 0.7);
    }
    const ik = (t - 700) / 650;
    if (ik > 0 && ik < 1) {
      sparks(g, e.x, e.y - 4, ik, 12, 14, 36, 1);
      g.ring(e.x, e.y - 4, 4 + ease.out(ik) * 26, GOLD_L, 1 - ik, (4 + ease.out(ik) * 26) * 0.8, 2);
    }
    motes(g, s.enemy, prog(t, 1000, 1700), 41, 6);   // faint dazzle rising off the stunned enemy
  }
};

// ---------------------------------------------------------------------------------------------
// Lucid Lament: a bullseye reticle locks onto the enemy, then the critical shot lands.
// ---------------------------------------------------------------------------------------------
const RINGS = [36, 27, 18, 10, 3];

const lament = {
  duration: 2600, still: 1180,
  setup(s) {
    const sc = s.scratch, e = s.enemy, h = hand(s);
    sc.h = h; sc.cx = e.x; sc.cy = e.y - 4;
    sc.hit = s.hit(0).hit; sc.crit = s.hit(0).crit;
    s.at(1450, () => { s.land({ hit: 0 }); if (sc.hit) { s.shake(sc.crit ? 11 : 6); s.flash(160, GOLD_P, sc.crit ? 0.7 : 0.4); } });
    s.at(1750, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, cx = sc.cx, cy = sc.cy, h = sc.h;
    const fade = 1 - prog(t, 2050, 2500);
    warmDim(g, 0.7 * ease.out(prog(t, 0, 380)) * fade);
    // Reticle rings fly in one after another and lock to their radius; the collapse follows the shot.
    const collapse = ease.in(prog(t, 1520, 1750));
    const locked = prog(t, 250 + RINGS.length * 150 + 120, 1000);
    const ra = (1 - collapse) * fade;
    if (locked > 0 && ra > 0) {                               // the target's coloured bands, filled once locked
      g.disc(cx, cy, RINGS[0], GOLD, 0.16 * ra * locked, RINGS[0] * 0.82);
      g.disc(cx, cy, RINGS[1], GOLD_D, 0.2 * ra * locked, RINGS[1] * 0.82);
      g.disc(cx, cy, RINGS[2], GOLD, 0.24 * ra * locked, RINGS[2] * 0.82);
      g.disc(cx, cy, RINGS[3], GOLD_P, 0.34 * ra * locked, RINGS[3] * 0.82);
    }
    RINGS.forEach((R, i) => {
      const t0 = 250 + i * 150, k = ease.out(prog(t, t0, t0 + 230));
      if (k <= 0) return;
      const r = lerp(R * 2.4, R, k) * (1 - collapse * 0.92), flick = t > 1020 && t < 1260 && Math.floor(t / 55) % 2 ? PAL.white : (i % 2 ? PAL.white : GOLD_L);
      g.ring(cx, cy, r, GOLD_D, 0.9 * ra * k, r * 0.82, 3);
      g.ring(cx, cy, r, flick, ra * k, r * 0.82);
    });
    // Crosshair arms with tick marks slide in from the sides, corner brackets mark the lock.
    const arm = ease.out(prog(t, 650, 1000)) * (1 - collapse);
    if (arm > 0) {
      const gap = 7, reach = gap + (RINGS[0] + 14 - gap) * arm;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy], i) => {
        g.line(cx + dx * gap, cy + dy * gap * 0.82, cx + dx * reach, cy + dy * reach * 0.82, i % 2 ? PAL.white : GOLD_L, fade);
        for (let k = 1; k <= 4; k++) {
          const d = gap + k * 10;
          if (d < reach) g.rect(cx + dx * d - (dy ? 2 : 0), cy + dy * d * 0.82 - (dx ? 2 : 0), dy ? 5 : 1, dx ? 5 : 1, GOLD_P, 0.8 * fade);
        }
      });
    }
    const lock = prog(t, 1020, 1100);
    if (lock > 0 && t < 1500) {
      const b = RINGS[0] + 8, on = Math.floor(t / 70) % 2 === 0 || t > 1260;
      if (on) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        const x = cx + sx * b, y = cy + sy * b * 0.82;
        g.rect(sx < 0 ? x : x - 6, y, 7, 1, PAL.white, fade); g.rect(x, sy < 0 ? y : y - 6, 1, 7, PAL.white, fade);
      });
    }
    g.star(cx, cy, 2, PAL.white, ra * ease.out(prog(t, 800, 1000)));
    // The shot: a thin gold tracer from her hand through the bullseye (a whiff sails wide).
    const shot = prog(t, 1280, 1450);
    if (shot > 0) {
      const ex = sc.hit ? cx : cx + 30, ey = sc.hit ? cy : cy - 34, trail = 1 - prog(t, 1450, 1720);
      const k = ease.in(shot);
      g.lineGrow(h.x, h.y, ex, ey, k, GOLD, 0.9 * trail, 3);
      g.lineGrow(h.x, h.y, ex, ey, k, PAL.white, trail);
      if (shot < 1) g.star(lerp(h.x, ex, k), lerp(h.y, ey, k), 2, PAL.white, 1);
    }
    // Impact: a critical shot is a bigger burst with a flared star.
    const ik = (t - 1450) / 800;
    if (sc.hit && ik > 0 && ik < 1) {
      sparks(g, cx, cy, ik, 5, sc.crit ? 26 : 14, 46, 1);
      for (let j = 0; j < 3; j++) {
        const kk = clamp((t - 1450 - j * 90) / 520);
        if (kk > 0 && kk < 1) g.ring(cx, cy, 4 + ease.out(kk) * (24 + j * 10), j ? GOLD_L : PAL.white, 1 - kk, (4 + ease.out(kk) * (24 + j * 10)) * 0.82, 2);
      }
      g.star(cx, cy, 3, PAL.white, 1 - prog(ik, 0, 0.45));
      if (ik < 0.3) g.rect(cx - 1, cy - 40, 3, 40, PAL.white, 1 - ik / 0.3);
      s.nudge('enemy', Math.round(3 * (1 - prog(ik, 0, 0.4))), 0);
    } else if (!sc.hit && t > 1450) {
      const x = Math.round((1 - prog(t, 1450, 1800)) * 4);
      g.ring(cx, cy, RINGS[1] + prog(t, 1450, 1800) * 8, GOLD_D, (1 - prog(t, 1450, 1800)) * 0.8, 0.8 * (RINGS[1] + prog(t, 1450, 1800) * 8), 1 + x);
    }
    motes(g, s.player, prog(t, 1750, 2450), 17);
  }
};

// ---------------------------------------------------------------------------------------------
// Radiant Rhapsody: sun rays burst out from Nicholas, the hit lands, a soft ray aura lingers.
// ---------------------------------------------------------------------------------------------
const rhapsody = {
  duration: 2700, still: 1250,
  setup(s) {
    const sc = s.scratch, h = hand(s);
    sc.h = h; sc.cx = s.player.x; sc.cy = s.player.y - 6; sc.hit = s.hit(0).hit;
    s.at(1250, () => { s.land({ hit: 0 }); if (sc.hit) { s.shake(7); s.flash(160, GOLD_P, 0.45); } });
    s.at(1650, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, cx = sc.cx, cy = sc.cy, e = s.enemy;
    const fade = 1 - prog(t, 2150, 2650);
    warmDim(g, 0.65 * ease.out(prog(t, 0, 420)) * fade);
    // Charge: a glow of light gathers on Nicholas (dither grows, bright core pulses).
    const gather = prog(t, 0, 520);
    if (gather > 0) {
      g.disc(cx, cy, 6 + gather * 22, GOLD, 0.2 * fade, (6 + gather * 22) * 0.9);
      g.disc(cx, cy, 4 + gather * 12, GOLD_L, 0.35 * fade);
      g.disc(cx, cy, 2 + gather * 6, GOLD_P, 0.8 * fade);
    }
    // Burst: wedge rays shoot out, then spin slowly and thin out; a halo ring spreads.
    const burst = ease.out(prog(t, 520, 1000));
    if (burst > 0) {
      const len = 26 + burst * 190, rot = t * 0.00055;
      rays(g, cx, cy, 20, 8, len, rot, fade * (0.5 + 0.5 * (1 - prog(t, 1300, 2150))), 0.14);
      g.disc(cx, cy, 10 + Math.sin(t * 0.012), GOLD_L, 0.55 * fade, 9);
      g.disc(cx, cy, 6, PAL.white, 0.9 * fade, 5);
      for (let j = 0; j < 3; j++) {
        const kk = clamp((t - 520 - j * 140) / 700);
        if (kk > 0 && kk < 1) g.ring(cx, cy, ease.out(kk) * (60 + j * 24), j ? GOLD_L : PAL.white, 1 - kk, ease.out(kk) * (60 + j * 24) * 0.8, 2);
      }
    }
    // The strike: a lance of light widens from her to the enemy.
    const lance = prog(t, 1000, 1250), lanceOut = 1 - prog(t, 1380, 1650);
    if (lance > 0 && lanceOut > 0) {
      const tx = sc.hit ? e.x : e.x + 34, ty = sc.hit ? e.y - 4 : e.y - 30;
      const k = ease.in(lance), x1 = lerp(cx, tx, k), y1 = lerp(cy, ty, k);
      const dx = tx - cx, dy = ty - cy, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L, w = 1 + k * 7;
      g.polyFill([[cx, cy], [x1 + px * w, y1 + py * w], [x1 - px * w, y1 - py * w]], GOLD, 0.85 * lanceOut);
      g.polyFill([[cx, cy], [x1 + px * w * 0.5, y1 + py * w * 0.5], [x1 - px * w * 0.5, y1 - py * w * 0.5]], PAL.white, lanceOut);
    }
    const ik = (t - 1250) / 800;
    if (sc.hit && ik > 0 && ik < 1) {
      sparks(g, e.x, e.y - 4, ik, 9, 16, 38, 1);
      g.ring(e.x, e.y - 4, 4 + ease.out(ik) * 28, GOLD_L, 1 - ik, (4 + ease.out(ik) * 28) * 0.8, 2);
      g.star(e.x, e.y - 4, 3, PAL.white, 1 - prog(ik, 0, 0.5));
      s.nudge('enemy', Math.round(3 * (1 - prog(ik, 0, 0.4))), 0);
    }
    motes(g, s.player, prog(t, 1650, 2400), 33, 16);
  }
};

// ---------------------------------------------------------------------------------------------
// Solar Sforzando: a pixel sun rises behind the field and a pillar of light slams down on the enemy.
// ---------------------------------------------------------------------------------------------
const sforzando = {
  duration: 3100, still: 1950,
  setup(s) {
    const sc = s.scratch;
    sc.bx = s.enemy.x; sc.feet = s.enemy.feet - 4; sc.mid = s.enemy.y - 4;
    s.at(1760, () => { s.land({ hit: 0 }); s.shake(14); s.flash(220, PAL.white, 0.8); });
    s.at(2150, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy;
    const fade = 1 - prog(t, 2500, 3050);
    // Sky floods gold (dither bands from the horizon up) as the sun rises behind the field.
    const sky = ease.out(prog(t, 0, 700)) * fade;
    g.fill(WARM, 0.5 * sky);
    for (let i = 0; i < 8; i++) g.dither(0, g.h * (0.05 + i * 0.1), g.w, g.h * 0.1, GOLD, 0.06 + i * 0.07, 0.55 * sky);
    const rise = ease.out(prog(t, 100, 1300));
    const sx = s.W * 0.5, sy = lerp(s.H * 0.85, s.H * 0.3, rise), sr = 44 * (1 + (prog(t, 1300, 1700) * 0.12));
    const sunA = fade * ease.out(prog(t, 100, 500));
    rays(g, sx, sy, 28, sr, sr + 70 + rise * 110, t * 0.0004, sunA * 0.65, 0.16);
    sun(g, sx, sy, sr, sunA);
    // Charge: the sun's core brightens and a thin dotted line finds the enemy.
    const aim = prog(t, 1250, 1650);
    if (aim > 0 && t < 1800) {
      for (let y = 0; y < sc.feet; y += 6) if ((y / 6 + Math.floor(t / 60)) % 2 === 0 && y > sy) g.rect(sc.bx, y, 1, 3, GOLD_P, aim);
      g.ring(sc.bx, sc.mid, 30 - aim * 16, GOLD_L, aim, (30 - aim * 16) * 0.8, 1);
      g.ring(sc.bx, sc.mid, 40 - aim * 22, PAL.white, aim * 0.6, (40 - aim * 22) * 0.8, 1);
    }
    // The pillar: a bright head falls from the top in a few frames, then the column swells and thins out.
    const fall = ease.in(prog(t, 1640, 1770));
    if (fall > 0) {
      const head = sc.feet * fall, hit = t >= 1770, w = hit ? 30 * (1 - ease.in(prog(t, 1900, 2450))) + 3 : 10 + fall * 8;
      const colA = hit ? 1 - prog(t, 2250, 2500) : 1;
      if (colA > 0) {
        g.rect(sc.bx - w / 2 - 3, 0, w + 6, head, GOLD, 0.45 * colA);
        g.rect(sc.bx - w / 2, 0, w, head, GOLD_L, 0.85 * colA);
        g.rect(sc.bx - w * 0.3, 0, w * 0.6, head, PAL.white, colA);
        if (hit) for (let i = 0; i < 14; i++) {                                  // light motes streaming down the column
          const y = ((t * 0.5 + i * 53) % sc.feet), dx = ((i * 37) % 9 - 4) * (w / 9);
          g.rect(sc.bx + dx, y, 1, 4, i % 2 ? PAL.white : GOLD_P, colA * 0.8);
        }
      }
    }
    // Impact: ground shock rings, scorched glow, flying debris, the enemy is pressed into the ground.
    const ik = t - 1770;
    if (ik > 0 && ik < 1100) {
      const k = ik / 1100, r = rng(22);
      for (let j = 0; j < 3; j++) {
        const kk = clamp((ik - j * 110) / 650);
        if (kk > 0 && kk < 1) g.ring(sc.bx, sc.feet, ease.out(kk) * (46 + j * 16), j ? GOLD_L : PAL.white, 1 - kk, ease.out(kk) * (46 + j * 16) * 0.28, 2);
      }
      g.disc(sc.bx, sc.feet, 18 * ease.out(Math.min(1, k * 4)), WARM, 0.55 * (1 - prog(t, 2200, 2800)), 5);
      g.ring(sc.bx, sc.feet, 18 * ease.out(Math.min(1, k * 4)), EMBER, 0.85 * (1 - prog(t, 2100, 2600)), 5);
      for (let i = 0; i < 36; i++) {
        const ang = -Math.PI * (0.08 + r() * 0.84), sp = 40 + r() * 90, life = 0.5 + r() * 0.5, kk = clamp(ik / (900 * life));
        if (kk >= 1) continue;
        const x = sc.bx + Math.cos(ang) * sp * kk * 1.1, y = sc.feet + Math.sin(ang) * sp * kk + 120 * kk * kk;
        g.rect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? PAL.white : i % 3 === 1 ? GOLD_L : EMBER, 1 - kk);
      }
      g.star(sc.bx, sc.mid, 3, PAL.white, 1 - prog(ik, 0, 320));
      s.nudge('enemy', Math.round(3 * (1 - prog(ik, 0, 400))), Math.round(7 * (1 - prog(ik, 0, 600))));
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Flare Fugue: ten flare arrows fly in turn; each lands as a hit or whiffs as a MISS, matching the real per-hit results.
// ---------------------------------------------------------------------------------------------
const GAP = 190, FLY = 300, START = 420;

const fugue = {
  get duration() { return this._d || 3200; },
  still: 1400,
  setup(s) {
    const sc = s.scratch, h = hand(s), e = s.enemy, n = Math.max(1, s.hits.length);
    fugue._d = START + (n - 1) * GAP + FLY + 800;
    sc.h = h; sc.n = n;
    sc.arrows = Array.from({ length: n }, (_, i) => {
      const r = rng(60 + i), hit = s.hit(i).hit;
      const tx = e.x + (r() - 0.5) * e.w * 0.5, ty = e.y - 4 + (r() - 0.5) * e.h * 0.45;
      const ox = (i % 2 ? 1 : -1) * (26 + r() * 14), oy = (r() < 0.5 ? -1 : 1) * (20 + r() * 12);
      return { launch: START + i * GAP, tx: hit ? tx : tx + ox, ty: hit ? ty : ty + oy, hit, crit: s.hit(i).crit, arc: 16 + r() * 26 };
    });
    sc.arrows.forEach((a, i) => s.at(a.launch + FLY, () => {
      s.land({ hit: i });
      if (a.hit) s.shake(i === n - 1 ? 7 : a.crit ? 6 : 3);
    }));
    s.at(START + (n - 1) * GAP + FLY + 250, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, h = sc.h, n = sc.n;
    const fade = 1 - prog(t, START + (n - 1) * GAP + FLY + 350, START + (n - 1) * GAP + FLY + 780);
    warmDim(g, 0.6 * ease.out(prog(t, 0, 320)) * fade);
    // Charge: a flare gathers in her hand.
    const gather = prog(t, 0, 380);
    g.disc(h.x, h.y, 2 + gather * 4 + Math.sin(t * 0.03), GOLD_L, 0.8 * fade, 3 + gather * 3);
    g.disc(h.x, h.y, 2 + gather * 2, PAL.white, fade);
    if (gather < 1) sparks(g, h.x, h.y, gather, 3, 8, 16, 0.8);
    // Tally pips along the top: one per arrow, gold when it lands, hollow grey for a miss.
    const x0 = s.W / 2 - (n - 1) * 5;
    sc.arrows.forEach((a, i) => {
      const x = x0 + i * 10, landed = t >= a.launch + FLY, y = 12;
      if (!landed) { g.rect(x - 1, y - 1, 3, 3, GOLD_D, 0.7 * fade); return; }
      const pop = 1 - prog(t, a.launch + FLY, a.launch + FLY + 160);
      if (a.hit) { g.disc(x, y, 2 + Math.round(pop * 2), GOLD_L, fade); g.rect(x - 1, y - 1, 2, 2, PAL.white, fade); }
      else { g.line(x - 2, y - 2, x + 2, y + 2, '#8a8a8a', fade); g.line(x - 2, y + 2, x + 2, y - 2, '#8a8a8a', fade); }
    });
    // The arrows.
    sc.arrows.forEach((a, i) => {
      const u = (t - a.launch) / FLY;
      if (u < 0) return;
      const pos = (k) => {                                                  // flight path with an arc; a whiff keeps flying past
        const kk = a.hit ? Math.min(k, 1) : k, lift = Math.sin(clamp(kk, 0, 1) * Math.PI) * a.arc;
        return [lerp(h.x, a.tx, kk) , lerp(h.y, a.ty, kk) - lift * (1 - Math.min(1, kk) * 0.3)];
      };
      if (u < 1.35) {
        const kk = a.hit ? Math.min(u, 1) : u, outA = a.hit ? (u < 1 ? 1 : 0) : 1 - prog(u, 1, 1.35);
        if (outA > 0) {
          for (let j = 16; j >= 1; j--) {                                   // flame trail: pale core, gold, ember, thinning out
            const p = pos(Math.max(0, kk - j * 0.02)), sz = j > 11 ? 1 : j > 5 ? 2 : 3;
            g.rect(p[0] - (sz > 1 ? 1 : 0), p[1] - (sz > 1 ? 1 : 0) + (j % 2), sz, sz, j > 11 ? EMBER : j > 5 ? GOLD : GOLD_L, outA * (1 - j * 0.05) * fade);
          }
          const p = pos(kk), q = pos(kk + 0.03), ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
          const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
          g.line(p[0] - dx * 12, p[1] - dy * 12, p[0] - dx * 2, p[1] - dy * 2, GOLD_D, outA, 3);       // shaft
          g.line(p[0] - dx * 12, p[1] - dy * 12, p[0] - dx * 2, p[1] - dy * 2, GOLD_P, outA, 1);
          g.polyFill([[p[0] - dx * 12 + px * 3, p[1] - dy * 12 + py * 3], [p[0] - dx * 9, p[1] - dy * 9], [p[0] - dx * 12 - px * 3, p[1] - dy * 12 - py * 3]], EMBER, outA);   // fletching
          g.polyFill([[p[0] + dx * 7, p[1] + dy * 7], [p[0] - dx * 1 + px * 4, p[1] - dy * 1 + py * 4], [p[0] - dx * 1 - px * 4, p[1] - dy * 1 - py * 4]], GOLD_D, outA);       // head
          g.polyFill([[p[0] + dx * 5, p[1] + dy * 5], [p[0] + px * 2, p[1] + py * 2], [p[0] - px * 2, p[1] - py * 2]], PAL.white, outA);
          g.star(p[0] + dx * 3, p[1] + dy * 3, 2, GOLD_L, outA * 0.9);
        }
      }
      // Landing: a flare burst on a hit (bigger on a crit), a fizzle of sparks on a whiff.
      const ik = (t - a.launch - FLY) / 380;
      if (ik > 0 && ik < 1) {
        if (a.hit) {
          sparks(g, a.tx, a.ty, ik, 70 + i, a.crit ? 14 : 10, a.crit ? 38 : 28, fade);
          g.ring(a.tx, a.ty, 3 + ease.out(ik) * (a.crit ? 22 : 16), i % 2 ? GOLD_L : PAL.white, 1 - ik, (3 + ease.out(ik) * 16) * 0.85, 2);
          g.disc(a.tx, a.ty, 5 * (1 - prog(ik, 0, 0.4)), PAL.white, 1 - ik, 4);
          g.star(a.tx, a.ty, 3, GOLD_P, 1 - prog(ik, 0, 0.6));
        } else {
          g.star(a.tx + ik * 8, a.ty - ik * 6, 0, GOLD_D, 1 - ik);
          g.star(a.tx + 4 + ik * 10, a.ty + 3, 0, GOLD_D, (1 - ik) * 0.7);
        }
      }
    });
    // The enemy flinches a little with every hit.
    const last = sc.arrows.reduce((m, a) => (a.hit && t >= a.launch + FLY && t < a.launch + FLY + 90 ? a : m), null);
    s.nudge('enemy', last ? Math.round((Math.floor(t / 30) % 2 ? 1 : -1) * 2) : 0, 0);
  }
};

export const NICHOLAS_ANIMS = {
  blinding_bolero: bolero,
  lucid_lament: lament,
  radiant_rhapsody: rhapsody,
  solar_sforzando: sforzando,
  flare_fugue: fugue
};

// ---- Auras ----
export const NICHOLAS_AURAS = [
  {   // Blinding Bolero: a few small stars spin over the enemy while the Accuracy drop lasts.
    id: 'nicholas-dazed', side: 'enemy', active: b => hasMod(b, 'accuracy', -1),
    draw(g, t, box) {
      const rx = Math.min(14, box.w * 0.3);
      for (let i = 0; i < 4; i++) {
        const ang = t * 0.0035 + (i / 4) * TAU, front = Math.sin(ang) > 0;
        g.star(box.x + Math.cos(ang) * rx, box.top + 8 + Math.sin(ang) * 3, front ? 2 : 1, i % 2 ? GOLD_L : PAL.white, front ? 0.95 : 0.55);
      }
    }
  },
  {   // Radiant Rhapsody: soft slow rays and a faint glow behind Nicholas while the Sp. Atk boost lasts.
    id: 'nicholas-rays', side: 'player', active: b => b.id === 'nicholas' && hasMod(b, 'specialAttack', 1),
    draw(g, t, box) {
      const cx = box.x, cy = box.y;
      g.disc(cx, cy, box.w * 0.34, GOLD, 0.1, box.h * 0.36);
      rays(g, cx, cy, 14, box.w * 0.38, box.w * 0.55 + Math.sin(t * 0.003) * 3, t * 0.0004, 0.22, 0.12);
      const r = rng(8);
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.0003 + r()) % 1;
        g.star(cx + (r() - 0.5) * box.w, box.feet - ph * box.h * 0.9, 0, GOLD_L, Math.sin(ph * Math.PI) * 0.7);
      }
    }
  }
];
