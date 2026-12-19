// opal.js: Opal's five Space Fraymotif animations (starfield, constellation blade, folding grid, vortex, ghosts, meteor) and her auras.

import { PAL, clamp, lerp, prog, ease, rng, makeStars, drawStars, silhouette } from './shared.js';

// Deep-space dim over the battle box: a flat dark fill with a dithered lighter haze toward the horizon.
function backdrop(g, a) {
  g.fill(PAL.void, 0.9 * a);
  for (let i = 0; i < 8; i++) g.rect(0, g.h * (0.3 + i * 0.09), g.w, g.h * 0.1, PAL.deep, (0.05 + i * 0.045) * a);
}

// ---------------------------------------------------------------------------------------------
// Celestial Cadenza: a starfield sweeps in, stars link into a constellation blade, the blade strikes.
// ---------------------------------------------------------------------------------------------
const BLADE_NODES = [[-46, 0], [-34, 0], [-26, -10], [-26, 10], [-21, -3], [-21, 3], [-2, -5], [-2, 5], [26, -3], [26, 3], [48, 0]];
const BLADE_EDGES = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 10], [2, 3], [4, 5]];
const BLADE_FILL = [4, 6, 8, 10, 9, 7, 5];

const cadenza = {
  duration: 2400, still: 1700,
  setup(s) {
    const sc = s.scratch;
    sc.stars = makeStars(110, 11, s.W, s.H);
    sc.c = { x: Math.round(s.W * 0.46), y: Math.round(s.H * 0.27) };
    const hit = s.hit(0);
    const tx = s.enemy.x, ty = s.enemy.y - 4;
    sc.ang = Math.atan2(ty - sc.c.y, tx - sc.c.x);
    const ca = Math.cos(sc.ang), sa = Math.sin(sc.ang);
    sc.world = ([lx, ly]) => [sc.c.x + ca * lx - sa * ly, sc.c.y + sa * lx + ca * ly];
    const tip = sc.world(BLADE_NODES[10]);
    sc.fly = [tx - tip[0], ty - tip[1]];
    sc.hit = hit.hit;
    s.at(1660, () => {
      s.flash(200, PAL.white, hit.hit ? 0.8 : 0);
      if (hit.hit) s.shake(7);
      s.land({ hit: 0 });
    });
    s.at(1950, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 1850, 2350);
    backdrop(g, 0.82 * ease.out(prog(t, 0, 420)) * fade);
    // The starfield sweeps in from the right with short streaks that settle into twinkling stars.
    const sweep = 1 - ease.out(prog(t, 0, 600));
    drawStars(g, sc.stars, t, ease.out(prog(t, 0, 300)) * fade, Math.round(sweep * s.W));
    if (sweep > 0.02) {
      sc.stars.forEach((st, i) => {
        if (i % 3) return;
        const x = st.x + sweep * s.W;
        g.line(x, st.y, x + 4 + sweep * 26, st.y, PAL.lav, 0.5 * sweep);
      });
    }
    // Constellation: nodes light one by one, lines grow between them.
    const nodeAt = i => 430 + i * 82;
    const flight = ease.in(prog(t, 1470, 1660));
    let off = [sc.fly[0] * flight, sc.fly[1] * flight];
    let bladeA = fade;
    if (!sc.hit && t > 1470) {                       // whiff: the blade sails past the enemy
      const past = prog(t, 1470, 1900);
      off = [sc.fly[0] * (flight + past * 0.5), sc.fly[1] * flight + past * 38];
      bladeA = fade * (1 - past);
    }
    const shatter = sc.hit ? prog(t, 1660, 2100) : 0;
    const P = BLADE_NODES.map((n, i) => {
      const [x, y] = sc.world(n);
      const spread = shatter * (14 + (i % 4) * 5);
      return [x + off[0] + Math.cos(i * 2.4) * spread, y + off[1] + Math.sin(i * 2.4) * spread];
    });
    if (shatter < 1 && t > nodeAt(0) - 40) {
      const fillK = prog(t, 1280, 1460);
      if (fillK > 0 && !shatter) {
        g.polyFill(BLADE_FILL.map(i => P[i]), PAL.lavDark, 0.55 * fillK * bladeA);
        g.polyFill(BLADE_FILL.map(i => P[i]), PAL.white, 0.35 * fillK * bladeA * (0.6 + 0.4 * Math.sin(t * 0.03)));
      }
      const lineA = (1 - prog(t, 1660, 1780)) * bladeA;
      BLADE_EDGES.forEach(([a, b]) => {
        const k = prog(t, nodeAt(a) + 20, nodeAt(b));
        const bright = fillK > 0 ? PAL.white : PAL.lav;
        g.lineGrow(P[a][0], P[a][1], P[b][0], P[b][1], k, PAL.lavDark, 0.9 * lineA, 3);
        g.lineGrow(P[a][0], P[a][1], P[b][0], P[b][1], k, bright, lineA);
      });
      // Flight trail
      if (flight > 0 && flight < 1) {
        for (let k = 1; k <= 3; k++) {
          const f2 = ease.in(prog(t - k * 22, 1470, 1660));
          const tipP = sc.world(BLADE_NODES[10]);
          g.star(tipP[0] + sc.fly[0] * f2, tipP[1] + sc.fly[1] * f2, 2, PAL.gold, 0.5 / k);
        }
      }
      P.forEach(([x, y], i) => {
        const on = prog(t, nodeAt(i) - 30, nodeAt(i));
        if (on <= 0) return;
        const pop = on < 1 ? 3 : (i === 10 || i === 2 || i === 3 ? 2 : 1);
        const col = (i === 2 || i === 3 || i === 10) ? PAL.gold : PAL.white;
        g.star(x, y, pop, col, (1 - shatter) * bladeA * (0.75 + 0.25 * Math.sin(t * 0.02 + i)));
      });
    }
    // Impact burst at the enemy.
    const ib = t - 1660;
    if (sc.hit && ib > 0 && ib < 700) {
      const k = ib / 700;
      const r = rng(5);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283 + r() * 0.3, d = 6 + ease.out(k) * (22 + r() * 26);
        g.star(s.enemy.x + Math.cos(a) * d, s.enemy.y - 4 + Math.sin(a) * d * 0.8, k < 0.5 ? 2 : 0, i % 3 ? PAL.white : PAL.gold, 1 - k);
      }
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785, d = ease.out(Math.min(1, k * 2)) * 34;
        g.line(s.enemy.x + Math.cos(a) * 6, s.enemy.y - 4 + Math.sin(a) * 6, s.enemy.x + Math.cos(a) * d, s.enemy.y - 4 + Math.sin(a) * d, PAL.white, 1 - k);
      }
      g.ring(s.enemy.x, s.enemy.y - 4, 6 + ease.out(k) * 30, PAL.lav, 1 - k, (6 + ease.out(k) * 30) * 0.8);
    }
    // Aftermath: gold motes rise around Opal while her stats climb.
    const up = prog(t, 1900, 2380);
    if (up > 0) {
      const r = rng(21);
      for (let i = 0; i < 14; i++) {
        const x = s.player.x + (r() - 0.5) * s.player.w * 0.9, y0 = s.player.feet - r() * s.player.h * 0.5;
        const y = y0 - up * (30 + r() * 30);
        g.star(x, y, i % 4 === 0 ? 1 : 0, i % 2 ? PAL.gold : PAL.white, (1 - up) * 0.9);
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Spatial Sonata: a grid of space snaps into place, folds onto Opal and locks into a cube.
// ---------------------------------------------------------------------------------------------
const isoCube = (cx, cy, r) => {
  const hx = Math.round(r * 0.87), hy = Math.round(r * 0.5);
  return {
    top: [cx, cy - r], ur: [cx + hx, cy - hy], lr: [cx + hx, cy + hy], bot: [cx, cy + r],
    ll: [cx - hx, cy + hy], ul: [cx - hx, cy - hy], mid: [cx, cy]
  };
};
const CUBE_EDGES = [['top', 'ur'], ['ur', 'lr'], ['lr', 'bot'], ['bot', 'll'], ['ll', 'ul'], ['ul', 'top'], ['mid', 'ul'], ['mid', 'ur'], ['mid', 'bot']];

const sonata = {
  duration: 2150, still: 1450,
  setup(s) {
    s.scratch.stars = makeStars(60, 7, s.W, s.H);
    s.scratch.cx = s.player.x;
    s.scratch.cy = s.player.y - 2;
    s.at(1500, () => { s.flash(200, PAL.lav, 0.3); s.land({ all: true }); });
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 1750, 2120);
    backdrop(g, 0.7 * ease.out(prog(t, 0, 380)) * fade);
    drawStars(g, sc.stars, t, 0.7 * fade);
    // Grid lines slide in and snap (overshoot) one after another; then the grid contracts onto Opal.
    const fold = ease.inOut(prog(t, 780, 1300));
    const hw = lerp(s.W, 46, fold), hh = lerp(s.H, 50, fold);
    const x0 = Math.max(0, sc.cx - hw), x1 = Math.min(s.W, sc.cx + hw), y0 = Math.max(0, sc.cy - hh), y1 = Math.min(s.H, sc.cy + hh);
    const gridA = (1 - prog(t, 1250, 1500)) * fade;
    const step = 16;
    for (let i = 0, x = 0; x <= s.W; x += step, i++) {
      const k = ease.back(prog(t, i * 16, i * 16 + 240));
      if (k <= 0 || x < x0 || x > x1 || gridA <= 0) continue;
      const yOff = (1 - k) * -s.H, hot = i % 4 === 0;
      g.line(x, Math.max(y0, yOff), x, Math.min(y1, yOff + s.H), hot ? PAL.lav : PAL.haze, (hot ? 0.85 : 0.55) * gridA);
    }
    for (let j = 0, y = 0; y <= s.H; y += step, j++) {
      const k = ease.back(prog(t, 60 + j * 22, 60 + j * 22 + 240));
      if (k <= 0 || y < y0 || y > y1 || gridA <= 0) continue;
      const xOff = (1 - k) * (j % 2 ? s.W : -s.W), hot = j % 4 === 0;
      g.line(Math.max(x0, xOff), y, Math.min(x1, xOff + s.W), y, hot ? PAL.lav : PAL.haze, (hot ? 0.85 : 0.55) * gridA);
    }
    if (fold > 0 && gridA > 0) {                                 // the folding frame, with gold corners
      g.rect(x0, y0, x1 - x0, 1, PAL.white, gridA); g.rect(x0, y1, x1 - x0, 1, PAL.white, gridA);
      g.rect(x0, y0, 1, y1 - y0, PAL.white, gridA); g.rect(x1, y0, 1, y1 - y0, PAL.white, gridA);
      [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y]) => g.star(x, y, 2, PAL.gold, gridA));
    }
    // Cube locks in around Opal: edges draw out from the vertices, faces tint, nodes flash gold.
    const draw = prog(t, 1050, 1500);
    if (draw > 0) {
      const collapse = ease.in(prog(t, 1800, 2100));
      const r = Math.round(lerp(38, 30, collapse) + Math.sin(t * 0.012) * 0.5);
      const c = isoCube(sc.cx, sc.cy, r);
      const A = fade * (1 - collapse * 0.6);
      if (draw >= 1) {
        const face = [[c.top, c.ur, c.mid, c.ul], [c.ur, c.lr, c.bot, c.mid], [c.ul, c.mid, c.bot, c.ll]];
        face.forEach((f, i) => g.polyFill(f, i === 0 ? PAL.white : i === 1 ? PAL.lav : PAL.lavDark, 0.16 * A));
      }
      CUBE_EDGES.forEach(([a, b], i) => {
        const k = prog(draw, i * 0.07, 0.5 + i * 0.06);
        g.lineGrow(c[a][0], c[a][1], c[b][0], c[b][1], k, PAL.lavDark, 0.8 * A, 3);
        g.lineGrow(c[a][0], c[a][1], c[b][0], c[b][1], k, PAL.white, A);
      });
      Object.keys(c).forEach((key, i) => {
        if (draw < 0.4 + i * 0.05) return;
        g.star(c[key][0], c[key][1], draw >= 1 && Math.floor(t / 90 + i) % 5 === 0 ? 3 : 1, PAL.gold, A);
      });
      // A bright pixel travels the cube edges.
      const run = (t * 0.0022) % 1;
      CUBE_EDGES.slice(0, 6).forEach(([a, b], i) => {
        const k = (run + i / 6) % 1;
        g.px(lerp(c[a][0], c[b][0], k), lerp(c[a][1], c[b][1], k), PAL.gold, A, 2);
      });
    }
    // Floor tiles under Opal light up as the space folds.
    const tile = prog(t, 1100, 1500);
    if (tile > 0) {
      const fx = sc.cx, fy = s.player.feet - 2;
      for (let i = -2; i <= 2; i++) {
        for (let j = -2; j <= 2; j++) {
          const on = (i + j + 4) / 8 < tile;
          if (!on) continue;
          const x = fx + (i - j) * 8, y = fy + (i + j) * 4;
          g.rect(x, y, 2, 1, (i + j) % 2 ? PAL.lav : PAL.white, 0.7 * fade * (1 - prog(t, 1800, 2100)));
        }
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Vortex Valse: a spiral galaxy opens under the enemy and pulls.
// ---------------------------------------------------------------------------------------------
function drawSwirl(g, cx, cy, R, rot, a, front = 1) {
  const sq = 0.4;
  g.disc(cx, cy, R, PAL.void, 0.55 * a, R * sq);                       // the hole in the floor
  g.disc(cx, cy, R * 0.7, PAL.deep, 0.5 * a, R * 0.7 * sq);
  g.ring(cx, cy, R, PAL.haze, 0.6 * a, R * sq);
  const arms = 4;
  for (let arm = 0; arm < arms; arm++) {
    const n = Math.max(12, Math.round(R * 3));
    for (let i = 2; i < n; i++) {
      const k = i / n, rr = k * R;
      const ang = (arm / arms) * 6.283 + k * 5.2 - rot;
      const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * sq;
      const col = k < 0.25 ? PAL.white : k < 0.5 ? PAL.lav : k < 0.78 ? PAL.haze : PAL.blue;
      const size = k < 0.7 ? 2 : 1;
      const isFront = Math.sin(ang) > 0;
      g.rect(x, y, size, size, col, a * (isFront ? front : 0.5 * front) * (1 - k * 0.3));
    }
  }
  g.disc(cx, cy, Math.max(2, R * 0.2), PAL.void, a, Math.max(1, R * 0.2 * sq));
  g.ring(cx, cy, Math.max(2, R * 0.22), PAL.white, 0.9 * a, Math.max(1, R * 0.22 * sq));
  g.star(cx, cy, 1, PAL.gold, 0.9 * a * (0.6 + 0.4 * Math.sin(rot * 3)));
}

const valse = {
  duration: 2300, still: 1450,
  setup(s) {
    const sc = s.scratch;
    sc.stars = makeStars(70, 17, s.W, s.H);
    sc.cx = Math.min(s.enemy.x, s.W - 42);
    sc.cy = s.enemy.feet - 8;
    sc.hit = s.hit(0).hit;
    s.at(1330, () => {
      s.flash(160, PAL.white, sc.hit ? 0.55 : 0);
      if (sc.hit) s.shake(9);
      s.land({ hit: 0 });
    });
    s.at(1950, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 1750, 2280);
    backdrop(g, 0.6 * ease.out(prog(t, 0, 420)) * fade);
    drawStars(g, sc.stars, t, 0.65 * fade);
    const open = ease.out(prog(t, 120, 820));
    const shrink = ease.inOut(prog(t, 1650, 2280));
    const R = lerp(lerp(8, 40, open), 22, shrink);
    const rot = t * (0.0035 + 0.004 * prog(t, 500, 1300));
    const a = open * (1 - 0.15 * shrink);
    drawSwirl(g, sc.cx, sc.cy, R, rot, a);
    // The enemy is dragged toward the centre: motes spiral in, the sprite leans and shudders.
    const pull = prog(t, 520, 1300);
    if (t >= 520 && t < 1330) {
      const r = rng(31);
      for (let i = 0; i < 26; i++) {
        const born = r() * 0.6, ph = clamp((pull - born) / 0.4);
        if (ph <= 0 || ph >= 1) continue;
        const ang0 = r() * 6.283, rad = (1 - ease.in(ph)) * (R + 24);
        const ang = ang0 + ph * 3.2;
        const x = sc.cx + Math.cos(ang) * rad, y = sc.cy - (1 - ph) * 12 + Math.sin(ang) * rad * 0.38;
        g.star(x, y, 0, i % 3 ? PAL.white : PAL.lav, 0.4 + 0.6 * ph);
        g.px(x + 1, y, PAL.lav, 0.4);
      }
      const lean = prog(t, 520, 1250);
      s.nudge('enemy', Math.sin(t * 0.05) * 2 * lean, Math.round(6 * lean * ease.in(lean)));
    } else if (t < 1900) {
      s.nudge('enemy', 0, Math.round(6 * (1 - prog(t, 1330, 1900))));
    } else s.nudge('enemy', 0, 0);
    // Gravity crush: a ring closes on the enemy, then the blast.
    const crush = prog(t, 1090, 1330);
    if (crush > 0 && crush < 1) {
      const rr = lerp(40, 4, ease.in(crush));
      g.ring(s.enemy.x, s.enemy.y, rr, PAL.white, 0.9, rr * 0.9, 2);
      g.ring(s.enemy.x, s.enemy.y, rr + 4, PAL.lav, 0.6, (rr + 4) * 0.9);
    }
    const ib = t - 1330;
    if (ib > 0 && ib < 600 && sc.hit) {
      const k = ib / 600, r = rng(9);
      for (let i = 0; i < 16; i++) {
        const a2 = r() * 6.283, d = ease.out(k) * (14 + r() * 30);
        g.star(sc.cx + Math.cos(a2) * d, sc.cy - 12 + Math.sin(a2) * d * 0.7 - k * 14, i % 4 ? 0 : 1, i % 3 ? PAL.white : PAL.gold, 1 - k);
      }
      g.ring(sc.cx, sc.cy, ease.out(k) * 48, PAL.lav, 0.8 * (1 - k), ease.out(k) * 48 * 0.4);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Quantum Quasi: Opal blinks out, three ghost copies strike the enemy from different sides.
// ---------------------------------------------------------------------------------------------
const GHOST_SLOTS = [[-84, 4], [-10, -84], [-62, 54]];
const STRIKE_AT = [900, 1210, 1520];

const quasi = {
  duration: 2350, still: 1560,
  setup(s) {
    const sc = s.scratch;
    sc.stars = makeStars(60, 3, s.W, s.H);
    sc.hit = s.hit(0).hit;
    sc.size = [Math.max(24, Math.round(s.player.w * 0.92)), Math.max(30, Math.round(s.player.h * 0.92))];
    s.at(200, () => s.hideSprite('player', true));
    s.at(STRIKE_AT[2], () => {
      s.flash(150, PAL.white, sc.hit ? 0.6 : 0);
      if (sc.hit) s.shake(8);
      s.land({ hit: 0 });
    });
    s.at(1780, () => s.hideSprite('player', false));
    s.at(2000, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    if (!sc.sil) {
      sc.sil = silhouette(s.sprite('player'), sc.size[0], sc.size[1], PAL.lav, PAL.white, 0.5);
      sc.gho = silhouette(s.sprite('player'), sc.size[0], sc.size[1], PAL.haze, PAL.lav, 0.55);
    }
    const fade = 1 - prog(t, 1850, 2330);
    backdrop(g, 0.5 * ease.out(prog(t, 0, 300)) * fade);
    drawStars(g, sc.stars, t, 0.6 * fade);
    const [w, h] = sc.size;
    const sil = sc.sil;
    const tileFx = (img, x0, y0, k, seed, scatter) => {
      // k 0..1: tiles of the silhouette appear (k rising) or dissolve (use 1-k); scatter flings them outward.
      if (!img) { g.rect(x0, y0, w, h, PAL.lav, 1 - k); return; }
      const r = rng(seed);
      for (let ty = 0; ty < img.height; ty += 4) {
        for (let tx = 0; tx < img.width; tx += 4) {
          const th = r();
          if (k >= th + 0.0001 && k < 1.0001 && !scatter) { g.ctx.globalAlpha = 1; g.ctx.drawImage(img, tx, ty, 4, 4, Math.round(x0 + tx), Math.round(y0 + ty), 4, 4); continue; }
          if (scatter) {
            const d = clamp((k - th * 0.6) / 0.5);
            if (d >= 1) continue;
            const ox = (r() - 0.5) * 26 * d + (tx - img.width / 2) * 0.6 * d, oy = -d * (16 + r() * 18);
            g.ctx.globalAlpha = 1 - d;
            g.ctx.drawImage(img, tx, ty, 4, 4, Math.round(x0 + tx + ox), Math.round(y0 + ty + oy), 4, 4);
          }
        }
      }
    };
    // Opal's own dissolve (the real sprite is hidden at 200 ms).
    const px0 = s.player.x - Math.round(sil ? sil.width / 2 : w / 2), py0 = s.player.feet - (sil ? sil.height : h);
    if (t >= 200 && t < 640) tileFx(sil, px0, py0, prog(t, 200, 640), 4, true);
    if (t >= 120 && t < 200) tileFx(sil, px0, py0, 1, 4, false);
    // Opal's return: tiles assemble where she stood, then the real sprite reappears.
    if (t >= 1500 && t < 1780) tileFx(sil, px0, py0, prog(t, 1500, 1780), 4, false);
    // Ghosts: materialise around the enemy, dash through it.
    GHOST_SLOTS.forEach(([ox, oy], i) => {
      const t0 = STRIKE_AT[i] - 320;
      if (t < t0 || t > STRIKE_AT[i] + 380) return;
      const home = [clamp(s.enemy.x + ox, w / 2 + 2, s.W - w / 2 - 2), clamp(s.enemy.y + oy, h / 2 + 2, s.H - h / 2 - 2)];
      const dash = ease.in(prog(t, STRIKE_AT[i] - 90, STRIKE_AT[i]));
      const dirx = s.enemy.x - home[0], diry = s.enemy.y - home[1];
      const len = Math.hypot(dirx, diry) || 1;
      const miss = !sc.hit;
      const aim = [s.enemy.x + (miss ? -dirx / len * 8 : 0), s.enemy.y + (miss ? -26 : 0)];
      const through = prog(t, STRIKE_AT[i], STRIKE_AT[i] + 260);
      const gx = lerp(home[0], aim[0], dash) + (dirx / len) * through * 40;
      const gy = lerp(home[1], aim[1], dash) + (diry / len) * through * 40;
      const alpha = (1 - through) * (miss ? 0.5 : 1);
      const img = sc.gho;
      const appear = prog(t, t0, t0 + 150);
      if (dash > 0 && dash < 1) {                                  // smear trail while dashing
        for (let k = 1; k <= 3; k++) {
          const d2 = ease.in(prog(t - k * 14, STRIKE_AT[i] - 90, STRIKE_AT[i]));
          const tx = lerp(home[0], aim[0], d2), ty = lerp(home[1], aim[1], d2);
          if (img) g.blit(img, tx - img.width / 2, ty - img.height / 2, 0.28 / k);
        }
      }
      if (img && appear < 1) tileFx(img, gx - img.width / 2, gy - img.height / 2, appear, 40 + i, false);
      else if (img) g.blit(img, gx - img.width / 2, gy - img.height / 2, alpha * (Math.floor(t / 60) % 4 === 0 ? 0.55 : 0.82));
      // Slash across the enemy at the moment of the strike.
      const sl = t - STRIKE_AT[i];
      if (sl > 0 && sl < 200 && !miss) {
        const k = sl / 200, ex = s.enemy.x, ey = s.enemy.y;
        const ux = dirx / len, uy = diry / len, nx = -uy, ny = ux;
        const reach = 38 * ease.out(Math.min(1, k * 3));
        g.line(ex + nx * reach - ux * 6, ey + ny * reach - uy * 6, ex - nx * reach + ux * 6, ey - ny * reach + uy * 6, PAL.gold, 1 - k, 3);
        g.line(ex + nx * reach, ey + ny * reach, ex - nx * reach, ey - ny * reach, PAL.white, 1 - k);
        g.star(ex, ey, i === 2 ? 3 : 2, PAL.white, 1 - k);
        if (i < 2) s.nudge('enemy', ux * 5 * (1 - k), uy * 3 * (1 - k));
      }
      if (sl > 0 && sl < 200 && miss) {
        g.ring(aim[0], aim[1], 4 + sl / 12, PAL.lav, 0.5 * (1 - sl / 200), 4 + sl / 12);
      }
    });
    if (t > 1250 && t < 1760) {
      const k = prog(t, 1520, 1760);
      const r = rng(77);
      for (let i = 0; i < 12 && sc.hit; i++) {
        const a = r() * 6.283, d = ease.out(k) * (12 + r() * 20);
        g.star(s.enemy.x + Math.cos(a) * d, s.enemy.y + Math.sin(a) * d, 0, i % 2 ? PAL.white : PAL.gold, 1 - k);
      }
    }
    if (t > 1900) s.nudge('enemy', 0, 0);
  }
};

// ---------------------------------------------------------------------------------------------
// Cosmic Canon: the world drops into deep space, a meteor streaks in and slams the enemy.
// ---------------------------------------------------------------------------------------------
const IMPACT = 1180;
const canon = {
  duration: 2500, still: 1250,
  setup(s) {
    const sc = s.scratch;
    sc.stars = makeStars(150, 29, s.W, s.H);
    sc.hit = s.hit(0).hit;
    sc.tx = s.enemy.x + (sc.hit ? 0 : -46);
    sc.ty = s.enemy.feet - 14;
    sc.from = [sc.tx - 210, -30];
    s.at(IMPACT, () => {
      s.flash(480, PAL.white, 1);
      s.shake(sc.hit ? 16 : 8);
      s.land({ hit: 0 });
    });
    s.at(1900, () => s.land({ stats: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const fade = 1 - prog(t, 1550, 2480);
    const dim = ease.out(prog(t, 0, 420)) * fade;
    backdrop(g, 0.96 * dim);
    // Nebula bands, dithered.
    g.rect(0, s.H * 0.14, s.W, 10, PAL.deep, 0.45 * dim);
    g.rect(0, s.H * 0.14 + 10, s.W, 4, PAL.blue, 0.3 * dim);
    g.rect(0, s.H * 0.56, s.W, 14, PAL.deep, 0.4 * dim);
    g.rect(0, s.H * 0.56 + 14, s.W, 5, PAL.blue, 0.25 * dim);
    drawStars(g, sc.stars, t, dim, Math.round(-t * 0.01));
    // Target reticle on the impact point.
    const ret = prog(t, 380, IMPACT);
    if (ret > 0 && t < IMPACT + 60) {
      const rr = lerp(34, 11, ease.out(ret));
      g.ring(sc.tx, sc.ty, rr, PAL.gold, 0.9, rr * 0.34);
      g.rect(sc.tx - rr - 4, sc.ty, 4, 1, PAL.gold, 0.9); g.rect(sc.tx + rr + 1, sc.ty, 4, 1, PAL.gold, 0.9);
    }
    // Meteor: accelerates along a diagonal, grows as it nears.
    const fall = prog(t, 480, IMPACT);
    if (fall > 0 && t < IMPACT) {
      const e = ease.in(fall);
      const pos = (k) => [lerp(sc.from[0], sc.tx, k), lerp(sc.from[1], sc.ty, k)];
      const [mx, my] = pos(e);
      const rad = lerp(3, 20, e);
      const r = rng(Math.floor(t / 40) + 3);
      for (let i = 28; i >= 1; i--) {                             // tail
        const k2 = Math.max(0, e - i * 0.016);
        const [tx, ty] = pos(k2);
        const w = Math.max(1, rad * (1 - i / 30));
        const col = i < 6 ? PAL.white : i < 12 ? PAL.gold : i < 20 ? PAL.ember : PAL.lavDark;
        g.disc(tx + (r() - 0.5) * 3, ty + (r() - 0.5) * 3, w, col, 0.85 - i / 40);
      }
      g.disc(mx, my, rad + 3, PAL.gold, 0.35);
      g.disc(mx, my, rad, '#2b2a55');
      g.disc(mx - rad * 0.25, my - rad * 0.25, rad * 0.62, '#4a4a8a');
      g.disc(mx - rad * 0.4, my - rad * 0.4, Math.max(1, rad * 0.25), PAL.lav);
      g.ring(mx, my, rad, PAL.ember, 0.9);
      for (let i = 0; i < 6; i++) g.px(mx + (r() - 0.5) * rad * 2.4, my + (r() - 0.5) * rad * 2.4, PAL.gold, 0.9);
    }
    // Slam.
    const ib = t - IMPACT;
    if (ib > 0) {
      const k = clamp(ib / 900), r = rng(13);
      // Shockwave rings along the ground.
      for (let j = 0; j < 3; j++) {
        const kk = clamp((ib - j * 120) / 650);
        if (kk <= 0 || kk >= 1) continue;
        g.ring(sc.tx, sc.ty + 6, ease.out(kk) * (70 + j * 14), j ? PAL.lav : PAL.white, 1 - kk, ease.out(kk) * (70 + j * 14) * 0.3, 2);
      }
      // Beam of light on a hit; scorched crater glow either way.
      if (ib < 260) g.rect(sc.tx - 3 + Math.round(ib / 90), 0, Math.max(1, 8 - Math.round(ib / 40)), sc.ty, PAL.white, 1 - ib / 260);
      g.disc(sc.tx, sc.ty + 8, 14 * ease.out(Math.min(1, k * 4)), PAL.void, 0.7 * (1 - prog(t, 1700, 2400)), 4);
      g.ring(sc.tx, sc.ty + 8, 14 * ease.out(Math.min(1, k * 4)), PAL.ember, 0.8 * (1 - prog(t, 1600, 2200)), 4);
      // Debris with gravity.
      for (let i = 0; i < 40; i++) {
        const ang = -Math.PI * (0.1 + r() * 0.8), sp = 40 + r() * 90, life = 0.5 + r() * 0.5;
        const kk = clamp(ib / (900 * life));
        if (kk >= 1) continue;
        const x = sc.tx + Math.cos(ang) * sp * kk * 1.2, y = sc.ty + Math.sin(ang) * sp * kk + 120 * kk * kk;
        g.rect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? PAL.white : i % 3 === 1 ? PAL.gold : PAL.lav, 1 - kk);
      }
      if (sc.hit) s.nudge('enemy', Math.round(4 * (1 - prog(t, IMPACT, IMPACT + 400))), Math.round(5 * (1 - prog(t, IMPACT, IMPACT + 500))));
    }
  }
};

export const OPAL_ANIMS = {
  celestial_cadenza: cadenza,
  spatial_sonata: sonata,
  vortex_valse: valse,
  quantum_quasi: quasi,
  cosmic_canon: canon
};

// ---- Auras ----
const hasMod = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);

export const OPAL_AURAS = [
  {   // Celestial Cadenza: faint twinkling stars drift up around Opal while her Sp. Atk / Sp. Def boost lasts.
    id: 'opal-twinkle', side: 'player', active: b => b.id === 'opal' && hasMod(b, 'specialAttack', 1),
    draw(g, t, box) {
      const r = rng(99);
      for (let i = 0; i < 9; i++) {
        const x = box.x + (r() - 0.5) * box.w * 1.1, base = box.feet - r() * box.h;
        const ph = ((t * 0.0004 + r()) % 1);
        const tw = Math.sin(ph * 6.283 * 2) * 0.5 + 0.5;
        g.star(x, base - ph * 8, i % 4 === 0 ? 1 : 0, i % 3 ? PAL.white : PAL.gold, 0.15 + 0.5 * tw);
      }
    }
  },
  {   // Spatial Sonata: a faint grid shimmer (floor tiles and a travelling highlight) while the defence doubling lasts.
    id: 'opal-grid', side: 'player', active: b => !!(b.statusEffects && b.statusEffects.defenseDouble && b.statusEffects.defenseDouble.turnsRemaining > 0),
    draw(g, t, box) {
      const cx = box.x, cy = box.feet - 6, P = (i, j) => [cx + (i - j) * 7, cy + (i + j) * 3.5];
      for (let n = -2; n <= 3; n++) {
        const wave = (Math.sin(t * 0.004 + n * 1.1) + 1) / 2, al = 0.3 + 0.5 * wave;
        const a1 = P(n, -2), a2 = P(n, 3), b1 = P(-2, n), b2 = P(3, n);
        g.line(a1[0], a1[1], a2[0], a2[1], wave > 0.85 ? PAL.white : PAL.lav, al);
        g.line(b1[0], b1[1], b2[0], b2[1], wave > 0.85 ? PAL.white : PAL.lav, al);
      }
      for (let k = 0; k < 4; k++) {
        const a = t * 0.0014 + k * 1.57;
        g.star(cx + Math.cos(a) * box.w * 0.55, box.y + Math.sin(a) * box.h * 0.45, 0, PAL.gold, 0.8);
      }
    }
  },
  {   // Vortex Valse: a small swirl under the enemy while the residual damage lasts.
    id: 'opal-swirl', side: 'enemy', active: b => !!(b.statusEffects && b.statusEffects.residualDamage && b.statusEffects.residualDamage.turnsRemaining > 0),
    draw(g, t, box, view) { drawSwirl(g, Math.min(box.x, view.W - 42), box.feet - 8, 22, t * 0.0075, 0.85); }
  }
];
