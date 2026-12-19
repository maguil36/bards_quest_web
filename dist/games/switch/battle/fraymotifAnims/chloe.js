// chloe.js: Chloe's five Life Fraymotif animations (life stream, vines and leaf shield, thorn bloom, heartbeat line, spectral beast) and her auras.

import { PAL, clamp, lerp, prog, ease, rng } from './shared.js';

const L = {
  life: '#4ac925', lite: '#8dff6a', pale: '#d9ffc9', dark: '#1c6e12', mid: '#2f9e1c', deep: '#07200a', haze: '#0d3a12',
  gold: '#ffe96a', pink: '#ff9fd0', petal: '#ffe0f1', rose: '#e0559a'
};

// Dim over the battle box: a dark green fill with dithered haze rising from the floor, like a forest at dusk.
function backdrop(g, a) {
  g.fill('#020a04', 0.8 * a);
  for (let i = 0; i < 7; i++) g.rect(0, g.h * (0.35 + i * 0.1), g.w, g.h * 0.11, L.haze, (0.06 + i * 0.05) * a);
}

// A pixel leaf: a thick line with a light midrib and a bright tip. `ang` in radians, `len` in pixels.
function leaf(g, x, y, ang, len, a = 1, col = L.life, rib = L.pale) {
  const tx = x + Math.cos(ang) * len, ty = y + Math.sin(ang) * len;
  g.line(x, y, tx, ty, L.dark, a, len > 6 ? 3 : 2);
  g.line(x, y, tx, ty, col, a, len > 6 ? 2 : 1);
  g.line(x, y, tx, ty, rib, a * 0.9);
  g.px(tx, ty, PAL.white, a);
}

// Overlay-pixel snapshots for bars that move on their own (Vital Variation): same shape as the lander's, stats untouched.
function hpSnapshot(info, playerHp, enemyHp) {
  const { player, enemy, before } = info;
  return {
    player: Object.assign(Object.create(Object.getPrototypeOf(player)), player, { hp: playerHp, stages: { ...before.playerStages } }),
    enemy: Object.assign(Object.create(Object.getPrototypeOf(enemy)), enemy, { hp: enemyHp, stages: { ...before.enemyStages } })
  };
}

// ---------------------------------------------------------------------------------------------
// Vital Variation: a stream of life flows between Chloe and the enemy while the two HP bars meet in the middle.
// ---------------------------------------------------------------------------------------------
const STREAM_FROM = 520, STREAM_TO = 2250;
const variation = {
  duration: 3000, still: 1500,
  setup(s) {
    const sc = s.scratch, { before, player, enemy } = s.info;
    sc.p0 = before.playerHp; sc.e0 = before.enemyHp; sc.p1 = player.hp; sc.e1 = enemy.hp;
    sc.dir = sc.e1 > sc.e0 ? 1 : sc.e1 < sc.e0 ? -1 : 0;           // 1: Chloe gives to the enemy, -1: the enemy gives to Chloe (read off the enemy, Chloe's HP may be capped)
    const STEPS = 18;
    for (let i = 1; i <= STEPS; i++) {                             // the bars move a little at a time, silently, while the stream flows
      s.at(STREAM_FROM + 200 + ((STREAM_TO - STREAM_FROM - 400) * i) / STEPS, () => {
        const k = ease.inOut(i / STEPS);
        s.ui.updateCombatData(hpSnapshot(s.info, Math.round(lerp(sc.p0, sc.p1, k)), Math.round(lerp(sc.e0, sc.e1, k))), { silent: true });
      });
    }
    s.at(STREAM_TO - 150, () => {
      [['player', sc.p1 - sc.p0], ['enemy', sc.e1 - sc.e0]].forEach(([side, d]) => {
        if (d > 0) s.ui.fxFloat(side, `+${d}`, 'fx-heal');
        else if (d < 0) s.ui.fxFloat(side, `${d}`, '');
      });
      s.land({ all: true });
    });
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 2600, 2980);
    backdrop(g, 0.7 * ease.out(prog(t, 0, 350)) * fade);
    const A = { x: s.player.x + s.player.w * 0.1, y: s.player.y - 8 }, B = { x: s.enemy.x - s.enemy.w * 0.1, y: s.enemy.y - 4 };
    const env = ease.out(prog(t, STREAM_FROM, STREAM_FROM + 350)) * (1 - prog(t, STREAM_TO - 100, STREAM_TO + 250));
    const bulge = Math.min(46, (B.x - A.x) * 0.22);
    const at = (u, off) => {                                       // a point along the curved path, with a sideways offset
      const x = lerp(A.x, B.x, u), y = lerp(A.y, B.y, u) - Math.sin(u * Math.PI) * bulge;
      const nx = B.y - A.y, ny = -(B.x - A.x), n = Math.hypot(nx, ny) || 1;
      return [x + (nx / n) * off, y + (ny / n) * off];
    };
    // Source drains, target fills: rings that pulse inward on the giver and outward on the taker.
    const rings = (side, give, col) => {
      const k = ((t * 0.0011) % 1);
      const r = give ? lerp(26, 6, k) : lerp(6, 26, k);
      g.ring(side.x, side.y - 4, r, col, env * 0.8 * (give ? k : 1 - k), r * 0.8);
    };
    if (env > 0) {
      const giveP = sc.dir >= 0, giveE = sc.dir <= 0;
      rings(s.player, giveP, L.lite); rings(s.enemy, giveE, L.lite);
      // Two intertwined strands of dashes (a helix) with glowing orbs riding the flow, and leaves tumbling along.
      for (let strand = 0; strand < 2; strand++) {
        for (let i = 0; i < 130; i++) {
          const u = i / 130, ph = (u * 6 - t * 0.0016 * (sc.dir || 1)) % 1;
          if (((ph + 1) % 1) > 0.72) continue;                     // dashes: the pattern slides toward the receiver
          const edge = Math.sin(u * Math.PI);
          const wob = Math.sin(u * 11 - t * 0.005 * (sc.dir || 1) + strand * Math.PI) * (2 + 4 * edge);
          const [x, y] = at(u, wob);
          const front = Math.cos(u * 11 - t * 0.005 * (sc.dir || 1) + strand * Math.PI) > 0;     // strand passes in front or behind
          g.rect(x - 1, y - 1, 3, 3, L.dark, env * (0.5 + 0.5 * edge));
          g.rect(x, y, 2, 2, front ? L.lite : L.life, env * (0.5 + 0.5 * edge));
          if (front && i % 3 === 0) g.px(x, y, PAL.white, env * edge);
        }
      }
      for (let i = 0; i < 12; i++) {
        const u = (t * 0.0009 + i / 12) % 1, uu = sc.dir < 0 ? 1 - u : u, [x, y] = at(uu, Math.sin(uu * 11 + i) * 4), edge = Math.sin(u * Math.PI);
        g.disc(x, y, 3, L.life, env * edge * 0.5); g.disc(x, y, 2, L.lite, env * edge); g.px(x - 1, y - 1, PAL.white, env * edge);
        if (i % 3 === 0) leaf(g, x + 5, y - 5 + Math.sin(t * 0.01 + i) * 2, u * 12 + i, 4, env * edge);
      }
      // An equals sign pops open at the middle when the bars meet.
      const eq = ease.back(prog(t, STREAM_TO - 350, STREAM_TO - 100)) * (1 - prog(t, 2550, 2800));
      if (eq > 0) {
        const [mx, my] = at(0.5, 0);
        g.rect(mx - 8 * eq, my - 5, 16 * eq, 3, PAL.white, 1); g.rect(mx - 8 * eq, my + 2, 16 * eq, 3, PAL.white, 1);
        g.rect(mx - 8 * eq, my - 6, 16 * eq, 1, L.gold, 1); g.rect(mx - 8 * eq, my + 5, 16 * eq, 1, L.gold, 1);
      }
    }
    // Burst of life on whoever gained HP at the end.
    const burst = prog(t, STREAM_TO - 150, STREAM_TO + 450);
    if (burst > 0 && burst < 1) {
      const r = rng(33);
      [[s.player, sc.p1 > sc.p0], [s.enemy, sc.e1 > sc.e0]].forEach(([b, gain]) => {
        if (!gain) return;
        for (let i = 0; i < 14; i++) {
          const x = b.x + (r() - 0.5) * b.w * 0.9, y = b.feet - r() * b.h * 0.6 - ease.out(burst) * (20 + r() * 26);
          g.star(x, y, i % 4 === 0 ? 1 : 0, i % 2 ? L.lite : PAL.white, 1 - burst);
        }
        g.ring(b.x, b.y, 10 + ease.out(burst) * 24, L.lite, 1 - burst, (10 + ease.out(burst) * 24) * 0.8, 2);
      });
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Lush Legato: vines climb out of the floor and bind the enemy while a ring of leaves seals around Chloe.
// ---------------------------------------------------------------------------------------------
const VINES = 6;
function vinePoint(v, u, bind) {
  const amp = v.amp * (1 - 0.35 * bind);
  return [v.x + Math.sin(u * 6.2 + v.ph) * amp * (0.3 + u * 0.7), v.feet - u * v.h];
}
function drawVine(g, v, grow, bind, a, t) {
  if (grow <= 0) return;
  const steps = 26;
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * grow;
    const [x, y] = vinePoint(v, u, bind);
    const sway = Math.round(Math.sin(t * 0.004 + v.ph + u * 3) * 1.2 * u);
    if (prev) {
      g.line(prev[0], prev[1], x + sway, y, L.dark, a, 3);
      g.line(prev[0], prev[1], x + sway, y, L.mid, a, 2);
      g.line(prev[0], prev[1], x + sway, y, L.lite, a * 0.7);
    }
    prev = [x + sway, y];
    if (i % 4 === 2 && i > 2) {                                  // leaves alternate left and right, a thorn between them
      const side = (i / 4) % 2 < 1 ? -1 : 1;
      leaf(g, x + sway, y, side < 0 ? Math.PI * 1.15 : -0.15, 6 + (v.k % 3), a);
    }
    if (i % 4 === 0 && i > 0) g.px(x + sway + 2, y - 1, L.pale, a);
  }
  if (grow < 1 && prev) g.star(prev[0], prev[1], 1, PAL.white, a);   // growing tip
}

const legato = {
  duration: 2800, still: 1650,
  setup(s) {
    const sc = s.scratch, r = rng(4);
    const e = s.enemy;
    sc.vines = Array.from({ length: VINES }, (_, i) => ({
      x: e.x + (i - (VINES - 1) / 2) * (e.w * 0.2), feet: e.feet - 2 + (i % 2) * 3, h: e.h * (0.75 + r() * 0.35),
      amp: 10 + r() * 7, ph: i * 1.7, k: i, at: 380 + i * 90
    }));
    sc.leaves = Array.from({ length: 10 }, (_, i) => ({ a0: (i / 10) * 6.283, far: 46 + r() * 20, at: 700 + i * 55 }));
    s.at(1100, () => s.nudge('enemy', 1, 0));
    s.at(1180, () => s.nudge('enemy', -1, 0));
    s.at(1260, () => s.nudge('enemy', 1, 0));
    s.at(1340, () => s.nudge('enemy', 0, 0));
    s.at(1600, () => { s.flash(180, L.lite, 0.3); s.shake(3); s.land({ stats: true }); });
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy, p = s.player;
    const fade = 1 - prog(t, 2250, 2780);
    backdrop(g, 0.7 * ease.out(prog(t, 0, 350)) * fade);
    // Floor cracks glow where the vines break through.
    sc.vines.forEach((v) => {
      const k = ease.out(prog(t, v.at - 80, v.at + 160));
      g.rect(v.x - 6 * k, v.feet, 12 * k, 1, L.lite, fade * 0.9);
      g.rect(v.x - 3 * k, v.feet + 1, 6 * k, 1, L.dark, fade * 0.8);
    });
    const bind = ease.inOut(prog(t, 1050, 1450));
    sc.vines.forEach(v => drawVine(g, v, ease.out(prog(t, v.at, v.at + 900)), bind, fade, t));
    // Cross-binding vines: horizontal wraps appear as the others tighten.
    for (let i = 0; i < 3; i++) {
      const k = ease.out(prog(t, 950 + i * 110, 1300 + i * 110));
      if (k <= 0) continue;
      const y = e.feet - e.h * (0.28 + i * 0.27), half = e.w * 0.36;
      for (let x = -half; x <= half * (k * 2 - 1); x += 2) {
        const yy = y + Math.round(Math.sin((x / half) * 3 + i) * 2);
        g.rect(e.x + x, yy, 2, 3, L.dark, fade); g.rect(e.x + x, yy, 2, 2, L.mid, fade); g.px(e.x + x, yy, L.lite, fade);
      }
    }
    // Leaves fly in and settle into a shield ring around Chloe; the ring locks and flashes at 1500.
    const rx = p.w * 0.52, ry = p.h * 0.5, pcx = Math.max(rx + 6, p.x);
    const lock = ease.out(prog(t, 1380, 1560));
    sc.leaves.forEach((lf, i) => {
      const k = ease.out(prog(t, lf.at, lf.at + 520));
      if (k <= 0) return;
      const ang = lf.a0 + t * 0.0016 * (1 - lock * 0.7);
      const far = lerp(lf.far, 0, k);
      const x = pcx + Math.cos(ang) * (rx + far), y = p.y + Math.sin(ang) * (ry + far * 0.8);
      leaf(g, x, y, ang + Math.PI / 2 + 0.6, 7, fade * k, i % 2 ? L.life : L.mid);
    });
    if (lock > 0) {
      g.ring(pcx, p.y, rx, L.lite, fade * 0.8 * lock, ry, 1);
      g.ring(pcx, p.y, rx - 3, L.life, fade * 0.45 * lock, ry - 3, 1);
      for (let i = 0; i < 6; i++) { const a2 = i * 1.047 + 0.5; g.star(pcx + Math.cos(a2) * rx, p.y + Math.sin(a2) * ry, 1, PAL.white, fade * lock * 0.9); }
      const f = 1 - prog(t, 1560, 1950);
      if (f > 0) g.ring(pcx, p.y, rx + ease.out(1 - f) * 18, PAL.white, f, ry + ease.out(1 - f) * 14, 2);
    }
    // Pollen drifting between the two sides.
    const r = rng(9);
    for (let i = 0; i < 16; i++) {
      const u = (t * 0.0003 + r()) % 1, x = lerp(p.x, e.x, u), y = lerp(p.y, e.y, u) - Math.sin(u * Math.PI) * 30 + Math.sin(t * 0.005 + i) * 4;
      g.px(x, y, i % 2 ? L.gold : L.lite, fade * 0.6 * Math.sin(u * Math.PI));
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Rejuvenating Recitative: a thorny bloom strikes the enemy; its petals drift back to Chloe and heal her.
// ---------------------------------------------------------------------------------------------
const BLOOM_AT = 1000, STRIKE_AT = 1250, PETAL_N = 14;
const recitative = {
  duration: 3000, still: 1500,
  setup(s) {
    const sc = s.scratch, r = rng(12);
    sc.hit = s.hit(0).hit;
    sc.bx = s.enemy.x; sc.by = s.enemy.y - 6;
    sc.petals = Array.from({ length: PETAL_N }, (_, i) => ({
      a: (i / PETAL_N) * 6.283, d: 14 + r() * 10, at: 1650 + i * 45, dur: 620 + r() * 220, lift: 20 + r() * 30, ph: r() * 6.28
    }));
    s.at(STRIKE_AT, () => { s.flash(140, L.pale, sc.hit ? 0.5 : 0); if (sc.hit) s.shake(8); s.land({ hit: 0 }); });
    s.at(2300, () => s.land({ self: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy, p = s.player;
    const fade = 1 - prog(t, 2650, 2980);
    backdrop(g, 0.72 * ease.out(prog(t, 0, 350)) * fade);
    // A thorny stem shoots up from the floor under the enemy.
    const grow = ease.out(prog(t, 380, BLOOM_AT));
    const wither = prog(t, STRIKE_AT + 350, STRIKE_AT + 700);
    const top = sc.by, base = e.feet;
    if (grow > 0 && wither < 1) {
      const A = fade * (1 - wither);
      for (let i = 0; i <= 24; i++) {
        const u = (i / 24) * grow, y = lerp(base, top, u), x = sc.bx + Math.sin(u * 7) * 4 * (1 - u * 0.4);
        g.rect(x - 1, y, 3, 2, L.dark, A); g.rect(x, y, 1, 2, L.lite, A);
        if (i % 3 === 1) {                                         // thorns
          const sd = i % 2 ? -1 : 1;
          g.line(x, y, x + sd * 5, y - 3, L.pale, A); g.px(x + sd * 5, y - 3, PAL.white, A);
        }
        if (i % 6 === 4) leaf(g, x, y, i % 2 ? Math.PI * 1.2 : -0.2, 6, A);
      }
    }
    // The bloom opens (overshoots a little), the petals snap forward on the strike, then scatter and fly home.
    const open = ease.back(prog(t, BLOOM_AT - 150, STRIKE_AT - 40));
    const bloomA = fade * (1 - prog(t, STRIKE_AT + 140, STRIKE_AT + 340));
    if (open > 0 && bloomA > 0) {
      const R = 13 * Math.max(0, open);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + t * 0.002;
        const x = sc.bx + Math.cos(a) * R * 0.7, y = sc.by + Math.sin(a) * R * 0.55;
        g.disc(x, y, 5 * Math.max(0.3, open), i % 2 ? L.petal : L.pink, bloomA, 4 * Math.max(0.3, open));
        g.px(x, y, L.rose, bloomA);
      }
      g.disc(sc.bx, sc.by, 4, L.gold, bloomA); g.px(sc.bx - 1, sc.by - 1, PAL.white, bloomA);
    }
    // The strike: long thorns burst outward (hit) or whiff past (miss).
    const st = t - STRIKE_AT;
    if (st > 0 && st < 650) {
      const k = st / 650, r = rng(5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283 + (i % 2) * 0.12;
        const len = (sc.hit ? 12 + ease.out(Math.min(1, k * 2.4)) * (22 + (i % 3) * 8) : 8 + ease.out(k) * 14) * (1 - k * 0.2);
        const x0 = sc.bx + Math.cos(a) * 5, y0 = sc.by + Math.sin(a) * 4;
        const x1 = sc.bx + Math.cos(a) * len, y1 = sc.by + Math.sin(a) * len * 0.85;
        g.line(x0, y0, x1, y1, L.dark, (1 - k) * (sc.hit ? 1 : 0.5), 3);
        g.line(x0, y0, x1, y1, L.lite, (1 - k) * (sc.hit ? 1 : 0.5), 1);
        g.star(x1, y1, 0, PAL.white, 1 - k);
      }
      if (sc.hit) {
        g.ring(sc.bx, sc.by, 6 + ease.out(k) * 26, PAL.white, 1 - k, (6 + ease.out(k) * 26) * 0.8, 2);
        for (let i = 0; i < 12; i++) g.px(sc.bx + (r() - 0.5) * 50 * ease.out(k), sc.by + (r() - 0.5) * 40 * ease.out(k), i % 2 ? L.lite : L.pale, 1 - k);
      }
    }
    // Petals: scatter from the bloom, then (on a hit) curve across to Chloe; on a miss they blow away and fade.
    const home = [p.x, p.y - 4];
    sc.petals.forEach((pt, i) => {
      const sc1 = ease.out(prog(t, STRIKE_AT + 80, STRIKE_AT + 420));
      if (sc1 <= 0) return;
      const sx = sc.bx + Math.cos(pt.a) * pt.d * 2.2 * sc1, sy = sc.by + Math.sin(pt.a) * pt.d * 1.6 * sc1;
      const k = prog(t, pt.at, pt.at + pt.dur);
      let x = sx, y = sy, A = fade;
      if (sc.hit) {
        if (k >= 1) { x = home[0]; y = home[1]; A = 0; }
        else {
          const e2 = ease.inOut(k);
          const cx = (sx + home[0]) / 2, cy = Math.min(sy, home[1]) - pt.lift;
          x = (1 - e2) * (1 - e2) * sx + 2 * (1 - e2) * e2 * cx + e2 * e2 * home[0];
          y = (1 - e2) * (1 - e2) * sy + 2 * (1 - e2) * e2 * cy + e2 * e2 * home[1];
          x += Math.sin(t * 0.012 + pt.ph) * 3 * (1 - k); y += Math.cos(t * 0.01 + pt.ph) * 2 * (1 - k);
        }
      } else {
        const d = prog(t, pt.at, pt.at + 700);
        x = sx + d * 40; y = sy + d * 18 + Math.sin(t * 0.01 + pt.ph) * 3; A = fade * (1 - d);
      }
      if (A <= 0) return;
      const flip = Math.floor(t / 110 + i) % 2, col = i % 2 ? L.petal : L.pink;
      if (k > 0 && k < 1) for (let j = 1; j <= 3; j++) g.px(x - j * 3, y + j, col, A * (0.5 - j * 0.12), 2);   // trail
      g.disc(x, y, flip ? 3 : 2, L.rose, A, flip ? 2 : 3);
      g.disc(x, y, flip ? 2 : 1, col, A, flip ? 1 : 2);
      g.px(x - 1, y - 1, PAL.white, A);
    });
    // Healing glow on Chloe as the petals arrive.
    const heal = prog(t, 2050, 2700);
    if (sc.hit && heal > 0) {
      const r = rng(61);
      for (let i = 0; i < 14; i++) {
        const x = p.x + (r() - 0.5) * p.w * 0.9, y = p.feet - r() * p.h * 0.7 - heal * (14 + r() * 24);
        g.star(x, y, i % 4 === 0 ? 1 : 0, i % 2 ? L.lite : PAL.white, (1 - heal) * 0.9);
      }
      g.ring(p.x, p.y, 12 + ease.out(heal) * 22, L.lite, 1 - heal, (12 + ease.out(heal) * 22) * 0.85, 2);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Breathless Beat: a heartbeat line races across the screen (more beats the lower Chloe's HP) and flatlines into the hit.
// ---------------------------------------------------------------------------------------------
const BEAT_SHAPE = [[0, 0], [0.1, 0], [0.16, 3], [0.22, 0], [0.3, 0], [0.34, -3], [0.4, 18], [0.46, -7], [0.52, 0], [0.62, 0], [0.7, 5], [0.78, 0], [1, 0]];   // [x fraction, height up]
const SWEEP_FROM = 450, SWEEP_LEN = 1650;
const beat = {
  duration: 3000, still: 1500,
  setup(s) {
    const sc = s.scratch, p = s.player, e = s.enemy;
    const frac = clamp(s.info.before.playerHp / Math.max(1, s.info.player.maxHp));
    sc.frac = frac;
    sc.base = clamp(Math.round(lerp(p.y, e.y, 0.5)), 60, s.H - 50);
    const x0 = Math.max(10, p.x - 18), x1 = e.x;
    const nb = 3 + Math.round((1 - frac) * 5);                     // 3 beats when healthy, 8 when nearly out
    const sp = (x1 - x0) / nb, bw = Math.min(sp * 0.95, 56);
    sc.beats = Array.from({ length: nb }, (_, i) => {
      const peak = x0 + (i + 1) * sp, final = i === nb - 1;
      return { x: peak - bw * 0.46, w: bw, amp: final ? 3.2 : 1 + (1 - frac) * 0.5, final, peak };
    });
    sc.x0 = x0; sc.x1 = x1;
    const xAt = (x) => SWEEP_FROM + SWEEP_LEN * ((x - (x0 - 24)) / (s.W + 10 - (x0 - 24)));
    sc.tOf = xAt;
    sc.hit = s.hit(0).hit;
    sc.tHit = xAt(x1);
    sc.pts = [];                                                   // the whole trace as one polyline, left to right
    sc.pts.push([0, sc.base]);
    sc.beats.forEach((b) => {
      if (!b.final) {
        BEAT_SHAPE.forEach(([u, v]) => sc.pts.push([b.x + u * b.w, sc.base - v * b.amp]));
        return;
      }
      // Final beat: a small P wave, a dip, a towering R spike into the enemy, then straight down to a flatline.
      sc.pts.push([b.x, sc.base], [b.x + 0.18 * b.w, sc.base], [b.x + 0.26 * b.w, sc.base - 5], [b.x + 0.34 * b.w, sc.base],
        [b.peak - 4, sc.base + 5], [b.peak, sc.base - s.H * 0.3], [b.peak + 3, sc.base + 16], [b.peak + 8, sc.base]);
    });
    sc.pts.push([s.W + 6, sc.base]);
    // The heart pulses once per beat as the line passes each R peak.
    sc.pulses = sc.beats.map(b => xAt(b.peak));
    s.at(sc.tHit, () => {
      s.flash(220, PAL.white, sc.hit ? 0.7 : 0);
      if (sc.hit) s.shake(10 + Math.round((1 - frac) * 4));
      s.land({ hit: 0 });
    });
    s.at(sc.tHit + 400, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, p = s.player, e = s.enemy;
    const fade = 1 - prog(t, 2600, 2980);
    backdrop(g, 0.85 * ease.out(prog(t, 0, 350)) * fade);
    // Monitor grid.
    const gridA = ease.out(prog(t, 100, 500)) * fade;
    for (let x = 0; x < s.W; x += 16) g.rect(x, 0, 1, s.H, L.dark, 0.22 * gridA);
    for (let y = sc.base % 16; y < s.H; y += 16) g.rect(0, y, s.W, 1, L.dark, 0.22 * gridA);
    g.rect(0, sc.base, s.W, 1, L.dark, 0.6 * gridA);
    // The heart over Chloe: it thumps on each beat of the line and gets bigger and redder as her HP drops.
    let thump = 0;
    sc.pulses.forEach((tp) => { const d = t - tp; if (d > 0 && d < 220) thump = Math.max(thump, 1 - d / 220); });
    const hx = p.x, hy = Math.max(10, p.top - 10), sz = 2 + Math.round(thump);
    const heartCol = sc.frac < 0.4 ? '#ff5a5a' : L.lite;
    if (t > 250) {
      const hA = ease.out(prog(t, 250, 500)) * fade;
      [[-2, -2], [-1, -3], [1, -3], [2, -2], [3, -1], [-3, -1], [-3, 0], [3, 0], [-2, 1], [2, 1], [-1, 2], [1, 2], [0, 3], [0, 0]].forEach(([dx, dy]) => g.rect(hx + dx * sz - (sz - 1), hy + dy * sz, sz, sz, dy < 0 || dx === 0 ? heartCol : L.life, hA));
      g.rect(hx - 1, hy - 1, 2, 2, PAL.white, hA * (0.6 + thump * 0.4));
      if (thump > 0.3) g.ring(hx, hy, 8 + (1 - thump) * 12, heartCol, thump * hA, (8 + (1 - thump) * 12) * 0.8);
    }
    // The trace: a bright head with a fading tail. Everything behind the head stays drawn, dimmer with distance.
    const headX = lerp(sc.x0 - 24, s.W + 10, prog(t, SWEEP_FROM, SWEEP_FROM + SWEEP_LEN));
    const flat = t > sc.tHit;
    let headY = sc.base;
    for (let i = 1; i < sc.pts.length; i++) {
      const [ax, ay] = sc.pts[i - 1], [bx, by] = sc.pts[i];
      if (ax > headX) break;
      let x1 = bx, y1 = by;
      if (bx > headX) { const k = (headX - ax) / (bx - ax || 1); x1 = headX; y1 = lerp(ay, by, k); }
      const dist = headX - x1;
      const a = fade * clamp(1 - dist / 260, 0.35, 1);
      const post = ax >= sc.x1 + 4;                                // flatline after the hit
      g.line(ax, ay, x1, y1, L.dark, a, 3);
      g.line(ax, ay, x1, y1, post && flat ? '#ff7a7a' : L.life, a, 1);
      if (dist < 70) g.line(ax, ay, x1, y1, PAL.white, a * (1 - dist / 70), 1);
      headY = y1;
    }
    if (t > SWEEP_FROM && headX < s.W) {
      g.star(headX, headY, 2, PAL.white, fade);
      g.ring(headX, headY, 3, L.lite, fade * 0.8);
    }
    // Impact where the last spike meets the enemy.
    const ib = t - sc.tHit;
    if (ib > 0 && ib < 700) {
      const k = ib / 700, r = rng(8), cx = e.x, cy = e.y - 4;
      if (sc.hit) {
        g.rect(cx - 2, 0, 4, s.H, PAL.white, (1 - prog(ib, 0, 200)));
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * 6.283 + r() * 0.2, d = ease.out(k) * (14 + r() * 28);
          g.line(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, i % 2 ? PAL.white : L.lite, 1 - k);
        }
        g.ring(cx, cy, 6 + ease.out(k) * 32, L.lite, 1 - k, (6 + ease.out(k) * 32) * 0.8, 2);
      } else g.ring(cx - 20 * k, cy, 10 + ease.out(k) * 14, L.pale, (1 - k) * 0.6, 8);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Resonant Rise: a giant spectral beast (no companion art, so it is pixel-built here) leaps in and strikes.
// ---------------------------------------------------------------------------------------------
// The beast is a leaping wolf drawn into a 48x28 grid from polygons, facing right, then outlined and scanlined.
const BW = 48, BH = 28;
const BEAST_POLYS = [
  [[10, 10], [16, 6], [24, 5], [31, 6], [35, 9], [36, 15], [31, 19], [22, 18], [14, 18], [9, 16]],                 // torso
  [[35, 6], [36, 0], [39, 5]], [[39, 5], [42, 0], [44, 6]],                                                      // ears
  [[34, 6], [38, 5], [44, 6], [47, 9], [40, 10], [34, 11]],                                                      // head and upper jaw
  [[36, 12], [44, 12], [41, 14], [35, 15]],                                                                      // lower jaw
  [[31, 15], [36, 15], [44, 20], [47, 22], [43, 23], [38, 20], [31, 20]],                                        // near foreleg, reaching
  [[27, 16], [31, 16], [37, 23], [40, 26], [36, 26], [31, 22]],                                                  // far foreleg
  [[8, 12], [15, 13], [8, 21], [4, 25], [0, 25], [2, 20]],                                                       // near hind leg, trailing
  [[14, 16], [19, 16], [13, 23], [9, 27], [5, 27], [8, 22]],                                                     // far hind leg
  [[11, 10], [7, 7], [3, 3], [0, 0], [1, 6], [4, 10], [9, 14]]                                                   // bushy tail
];
const BEAST_CUT = [[[41, 10.2], [48, 9.4], [48, 12], [41, 12]]];                                                // the open mouth
const inPoly = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
function beastGrid() {
  const cell = Array.from({ length: BH }, () => new Array(BW).fill(0));
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const px = x + 0.5, py = y + 0.5;
    if (BEAST_POLYS.some(pl => inPoly(px, py, pl)) && !BEAST_CUT.some(pl => inPoly(px, py, pl))) cell[y][x] = 1;
  }
  return cell;
}
let BEAST = null;
function beastSprites() {
  if (BEAST) return BEAST;
  const cell = beastGrid();
  const solid = (x, y) => y >= 0 && y < BH && x >= 0 && x < BW && cell[y][x];
  const mk = (sc, pad) => { const c = document.createElement('canvas'); c.width = (BW + pad * 2) * sc; c.height = (BH + pad * 2) * sc; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const [big, bx] = mk(2, 1), [halo, hx] = mk(2, 3), [mini, mx] = mk(1, 0);
  for (let y = -3; y < BH + 3; y++) for (let x = -3; x < BW + 3; x++) {
    let near = 99;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (solid(x + dx, y + dy)) near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dy)));
    if (near <= 3 && !solid(x, y)) { hx.fillStyle = L.lite; hx.fillRect((x + 3) * 2, (y + 3) * 2, 2, 2); }
    if (near === 1 && !solid(x, y)) { bx.fillStyle = L.pale; bx.fillRect((x + 1) * 2, (y + 1) * 2, 2, 2); }
  }
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    if (!solid(x, y)) continue;
    const rim = !solid(x, y - 1) || !solid(x + 1, y) || !solid(x - 1, y) || !solid(x, y + 1);
    const col = rim ? L.lite : (y % 2 ? L.mid : L.life);
    bx.fillStyle = col; bx.fillRect((x + 1) * 2, (y + 1) * 2, 2, 2);
    mx.fillStyle = rim ? L.lite : L.life; mx.fillRect(x, y, 1, 1);
  }
  bx.fillStyle = PAL.white; bx.fillRect((40 + 1) * 2, (7 + 1) * 2, 2, 2); bx.fillRect((41 + 1) * 2, (7 + 1) * 2, 2, 2);   // eye
  bx.fillRect((43 + 1) * 2, (12 + 1) * 2, 2, 2); bx.fillRect((45 + 1) * 2, (9 + 1) * 2, 2, 2);   // fangs
  BEAST = { big, halo, mini };
  return BEAST;
}

const RISE_AT = 1350;
const rise = {
  duration: 2700, still: 1450,
  setup(s) {
    const sc = s.scratch;
    sc.sp = beastSprites();
    sc.sw = sc.sp.big.width; sc.sh = sc.sp.big.height;
    sc.from = [-sc.sw, s.player.y - 4];
    sc.to = [s.enemy.x - sc.sw * 0.66, s.enemy.y - sc.sh * 0.5 + 6];
    sc.arc = 34;
    s.at(RISE_AT, () => { s.flash(240, L.pale, 0.55); s.shake(14); s.land({ hit: 0 }); });
    s.at(1900, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, p = s.player, e = s.enemy, sp = sc.sp;
    const fade = 1 - prog(t, 2250, 2680);
    backdrop(g, 0.8 * ease.out(prog(t, 0, 350)) * fade);
    // Summoning circle under Chloe, runes ticking round the rim.
    const circ = ease.out(prog(t, 250, 700)) * (1 - prog(t, 1250, 1650));
    if (circ > 0) {
      const rx = 34 * circ, ry = 10 * circ, cy = p.feet - 4;
      g.ring(p.x, cy, rx, L.lite, 0.9, ry); g.ring(p.x, cy, rx * 0.72, L.life, 0.7, ry * 0.72);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283 + t * 0.003;
        g.px(p.x + Math.cos(a) * rx, cy + Math.sin(a) * ry, i % 3 ? L.pale : PAL.white, 0.9, 2);
      }
    }
    // The beast: forms out of motes beside Chloe (0.55 to 1.0s), crouches, leaps along an arc.
    const form = ease.out(prog(t, 600, 1000)), leap = prog(t, 1000, RISE_AT);
    const e2 = ease.in(leap);
    let bx = lerp(sc.from[0] + sc.sw * 0.35, sc.to[0], e2), by = lerp(sc.from[1] - sc.sh * 0.5, sc.to[1], e2) - Math.sin(leap * Math.PI) * sc.arc;
    if (t < 1000) { bx = p.x - sc.sw * 0.95; by = p.feet - sc.sh * 0.95; }
    const after = prog(t, RISE_AT, 2150);
    const beastA = form * fade * (1 - ease.in(prog(t, RISE_AT + 180, 2150)));
    if (t < 1000 && form > 0) {                                    // motes gathering into the shape
      const r = rng(17);
      for (let i = 0; i < 26; i++) {
        const k = (1 - form), x = bx + r() * sc.sw + (r() - 0.5) * 60 * k, y = by + r() * sc.sh + (r() - 0.5) * 40 * k;
        g.px(x, y, i % 2 ? L.lite : PAL.white, 0.8 * (1 - k), 2);
      }
    }
    if (beastA > 0.02) {
      if (leap > 0 && leap < 1) {                                  // afterimages behind the leap
        for (let k = 4; k >= 1; k--) {
          const l2 = ease.in(clamp(leap - k * 0.06));
          g.blit(sp.big, lerp(sc.from[0] + sc.sw * 0.35, sc.to[0], l2), lerp(sc.from[1] - sc.sh * 0.5, sc.to[1], l2) - Math.sin(clamp(leap - k * 0.06) * Math.PI) * sc.arc, beastA * 0.14 * (5 - k));
        }
      }
      const pulse = 0.35 + 0.15 * Math.sin(t * 0.02);
      g.blit(sp.halo, bx - 4, by - 4, beastA * pulse);
      g.blit(sp.big, bx, by, beastA * 0.9);
      // Drifting wisps off its back.
      const r = rng(Math.floor(t / 70));
      for (let i = 0; i < 7; i++) g.px(bx + 10 + r() * (sc.sw - 20), by + r() * 10 - 4 - after * 8, i % 2 ? L.lite : L.pale, beastA * 0.7);
    }
    // Strike: three parallel claw slashes tear across the enemy, then a green burst.
    const st = t - RISE_AT;
    if (st > 0 && st < 750) {
      const k = st / 750;
      for (let i = 0; i < 3; i++) {
        const kk = prog(st, i * 50, i * 50 + 150), ox = (i - 1) * 9;
        g.lineGrow(e.x + ox - 18, e.y - 28, e.x + ox + 12, e.y + 24, kk, L.dark, 1 - k, 4);
        g.lineGrow(e.x + ox - 18, e.y - 28, e.x + ox + 12, e.y + 24, kk, PAL.white, 1 - k, 2);
      }
      const r = rng(23);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.283, d = ease.out(k) * (12 + r() * 34);
        g.star(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.8, k < 0.4 && i % 3 === 0 ? 2 : 0, i % 2 ? L.lite : PAL.white, 1 - k);
      }
      g.ring(e.x, e.y, 8 + ease.out(k) * 36, L.lite, 1 - k, (8 + ease.out(k) * 36) * 0.8, 2);
      s.nudge('enemy', Math.round(5 * (1 - prog(st, 0, 350))), 0);
    }
    if (t > 1900) s.nudge('enemy', 0, 0);
    // The beast breaks into rising leaves.
    if (t > RISE_AT + 300 && t < 2250) {
      const k = prog(t, RISE_AT + 300, 2250), r = rng(41);
      for (let i = 0; i < 14; i++) {
        const x = bx + r() * sc.sw, y = by + r() * sc.sh - ease.out(k) * (16 + r() * 28);
        leaf(g, x, y, -1.2 + r() * 0.8 + k * 2, 4, 1 - k);
      }
    }
  }
};

export const CHLOE_ANIMS = {
  vital_variation: variation,
  lush_legato: legato,
  rejuvenating_recitative: recitative,
  breathless_beat: beat,
  resonant_rise: rise
};

// ---- Auras ----
const hasMod = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);

export const CHLOE_AURAS = [
  {   // Lush Legato: a ring of leaves slowly circles Chloe while her Def / Sp. Def boost lasts.
    id: 'chloe-leaves', side: 'player', active: b => b.id === 'chloe' && hasMod(b, 'defense', 1) && hasMod(b, 'specialDefense', 1),
    draw(g, t, box) {
      const rx = box.w * 0.55, ry = box.h * 0.46;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283 + t * 0.0012;
        const x = box.x + Math.cos(a) * rx, y = box.y + Math.sin(a) * ry + Math.sin(t * 0.004 + i) * 1.5;
        leaf(g, x, y, a + Math.PI / 2 + 0.6, 5, 0.8, i % 2 ? L.life : L.mid);
      }
      g.ring(box.x, box.y, rx, L.lite, 0.18, ry);
    }
  },
  {   // Lush Legato: small vines tangle at the enemy's feet while its Atk / Sp. Atk drop lasts.
    id: 'chloe-vines', side: 'enemy', active: b => hasMod(b, 'attack', -1) && hasMod(b, 'specialAttack', -1),
    draw(g, t, box, view) {
      const cx = Math.min(box.x, view.W - 30);
      for (let i = 0; i < 5; i++) {
        const x0 = cx + (i - 2) * 8, h = 10 + (i % 3) * 5;
        for (let j = 0; j <= 8; j++) {
          const u = j / 8, x = x0 + Math.sin(u * 5 + i + t * 0.002) * 3, y = box.feet - 2 - u * h;
          g.rect(x - 1, y, 3, 2, L.dark, 0.85); g.px(x, y, L.mid, 0.95);
          if (j === 4) leaf(g, x, y, i % 2 ? Math.PI * 1.2 : -0.2, 4, 0.9);
        }
      }
    }
  },
  {   // Resonant Rise: a small faded companion icon with drifting "z"s while the companion is disabled.
    id: 'chloe-companion', side: 'player', active: b => b.id === 'chloe' && !!(b.statusEffects && b.statusEffects.animalCompanionDisabled && b.statusEffects.animalCompanionDisabled.turnsRemaining > 0),
    draw(g, t, box) {
      const sp = beastSprites(), x = clamp(box.x - sp.mini.width / 2 - 4, 2, 9999), y = Math.max(4, box.top - 8 - sp.mini.height * 0.4);
      g.blit(sp.mini, x, y + Math.round(Math.sin(t * 0.003) * 1.5), 0.3);
      for (let i = 0; i < 3; i++) {
        const k = ((t * 0.0005 + i / 3) % 1), zx = x + sp.mini.width + 1 + k * 6, zy = y - k * 12;
        const zc = L.pale, a = (1 - k) * 0.7;
        g.rect(zx, zy, 3, 1, zc, a); g.px(zx + 2, zy + 1, zc, a); g.px(zx + 1, zy + 2, zc, a); g.rect(zx, zy + 3, 3, 1, zc, a);
      }
    }
  }
];
