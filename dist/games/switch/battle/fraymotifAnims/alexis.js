// alexis.js: Alexis's five Rage Fraymotif animations (claw flurry, dash and gale, flame aura, shockwave cracks, crescendo hairpin) and her auras.

import { PAL, clamp, lerp, prog, ease, rng, silhouette } from './shared.js';

// Rage purple (#6a006a) with lifted tones so it reads on the dark overlay.
const R = {
  void: '#14001c', deep: '#2a0040', dark: '#4a004a', main: '#6a006a', mid: '#a41ea4', hi: '#d44fe8',
  glow: '#f09cff', pale: '#ffe0ff', red: '#ff4070', cyan: '#46e6ff'
};

// ---- Helpers (local to this file) ----
// Purple dim over the battle box: flat dark fill plus a dithered purple vignette on the edges.
function veil(g, a, strength = 1) {
  if (a <= 0) return;
  g.fill(R.void, 0.55 * a * strength);
  for (let i = 0; i < 4; i++) {
    const th = 10, lv = (0.38 - i * 0.1) * a;
    g.dither(0, i * th, g.w, th, R.dark, lv); g.dither(0, g.h - (i + 1) * th, g.w, th, R.dark, lv);
    g.dither(i * th, 0, th, g.h, R.dark, lv); g.dither(g.w - (i + 1) * th, 0, th, g.h, R.dark, lv);
  }
}

// Moves a battler's sprite container by overlay pixels (restored by the framework's sprite cleanup).
function shove(s, side, dx, dy) {
  const el = s.ui.container?.querySelector(`.${side}-sprite-container`);
  if (!el || s.reduced) return;
  const u = (s.ui.container.offsetWidth || 640) / s.W;
  el.style.transform = dx || dy ? `translate(${Math.round(dx * u)}px, ${Math.round(dy * u)}px)` : '';
  s.ui._fray.nudged.add(el);
}

// Cached flat/washed copy of a battle sprite: sc[key] is built on first use (the image may load late).
function sil(s, side, key, color, outline, wash, scale = 0.92) {
  const sc = s.scratch;
  if (!sc[key]) {
    const b = side === 'player' ? s.player : s.enemy;
    sc[key] = silhouette(s.sprite(side), Math.max(24, Math.round(b.w * scale)), Math.max(30, Math.round(b.h * scale)), color, outline, wash);
  }
  return sc[key];
}
// Blits a copy standing on a battler's feet at overlay x offset dx.
function stand(g, img, b, dx, dy, a) {
  if (!img) { g.rect(b.x + dx - 10, b.feet + dy - 36, 20, 36, R.hi, a * 0.5); return; }
  g.blit(img, b.x + dx - img.width / 2, b.feet + dy - img.height, a);
}

// A pixel flame tongue (outer purple to a pale core), flickering and swaying.
function flame(g, x, y, h, w, t, seed, a = 1) {
  const f = 0.82 + 0.18 * Math.sin(t * 0.021 + seed * 3.1), sway = Math.sin(t * 0.013 + seed * 5) * w * 0.5, H = h * f;
  const tongue = (hh, ww) => [[x - ww, y], [x - ww * 0.95, y - hh * 0.3], [x - ww * 0.35 + sway * 0.3, y - hh * 0.62], [x + sway, y - hh], [x + ww * 0.25 + sway * 0.5, y - hh * 0.6], [x + ww * 0.95, y - hh * 0.32], [x + ww, y]];
  g.polyFill(tongue(H, w), R.main, a);
  g.polyFill(tongue(H * 0.74, w * 0.7), R.mid, a);
  g.polyFill(tongue(H * 0.48, w * 0.4), R.hi, a);
  g.polyFill(tongue(H * 0.24, w * 0.18), R.pale, a);
}

// The pixel anger mark (cross of four bars) that pops beside a furious head.
function anger(g, x, y, k, a) {
  const o = 3 + Math.round(k), h = 7 + Math.round(k);
  const bars = (dx, dy, col) => {
    g.rect(x - o + dx, y - h + dy, 2, h * 2 + 1, col, a); g.rect(x + o - 1 + dx, y - h + dy, 2, h * 2 + 1, col, a);
    g.rect(x - h + dx, y - o + dy, h * 2 + 1, 2, col, a); g.rect(x - h + dx, y + o - 1 + dy, h * 2 + 1, 2, col, a);
  };
  bars(1, 1, R.void); bars(0, 0, R.red);
  g.rect(x - o + 1, y - o + 1, o * 2 - 2, o * 2 - 2, R.void, 0);       // the centre stays open
}

// A short burst of sparks (positions are a pure function of k, so a frame can be redrawn anywhere).
function sparks(g, x, y, k, seed, n, reach, cols) {
  if (k <= 0 || k >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = ease.out(k) * (reach * (0.4 + r() * 0.6)), grav = k * k * 8;
    g.star(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + grav, k < 0.4 && i % 5 === 0 ? 1 : 0, cols[i % cols.length], 1 - k);
  }
}

const whenStat = (b, stat, sign) => (b.stageModifiers || []).some(m => m.stat === stat && m.turnsRemaining > 0 && Math.sign(m.stages) === sign);

// ---------------------------------------------------------------------------------------------
// Fury Fugue: the screen goes purple and a flurry of claw slashes rakes the enemy, one per real hit.
// ---------------------------------------------------------------------------------------------
const FF_T0 = 900, FF_GAP = 190;
const FF_ANG = [0.95, -0.7, 0.55, -1.05, 0.15];

const furyFugue = {
  get duration() { return FF_T0 + this._n * FF_GAP + 700; },
  get still() { return FF_T0 + Math.min(this._n, 3) * FF_GAP - 80; },
  _n: 3,
  setup(s) {
    const n = Math.max(1, s.hits.length);
    furyFugue._n = n;
    s.scratch.n = n;
    s.at(60, () => s.flash(220, R.main, 0.4));
    s.hits.forEach((h, i) => {
      const at = FF_T0 + i * FF_GAP;
      s.at(at, () => {
        s.flash(90, R.hi, h.hit ? 0.25 : 0);
        if (h.hit) s.shake(h.crit ? 10 : 6);
        s.land({ hit: i });
      });
    });
    s.at(FF_T0 + n * FF_GAP + 150, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const n = s.scratch.n, end = FF_T0 + n * FF_GAP + 700;
    const fade = 1 - prog(t, end - 420, end);
    veil(g, ease.out(prog(t, 0, 320)) * fade);
    // Alexis: heat flickers at her feet, an anger mark pops at her head, she hops toward the enemy on every strike.
    const rage = ease.out(prog(t, 80, 420)) * fade;
    for (let i = 0; i < 5; i++) flame(g, s.player.x - s.player.w * 0.42 + i * s.player.w * 0.21, s.player.feet - 1, 12 + rage * 18, 6, t, i + 1, rage * 0.92);
    const pop = prog(t, 200, 420);
    if (pop > 0) anger(g, s.player.x + s.player.w * 0.38, s.player.top + 6 - Math.round(Math.sin(t * 0.03) * 1), pop < 1 ? 2 : 0 + (Math.floor(t / 110) % 2), fade);
    let lunge = 0, recoil = 0;
    for (let i = 0; i < n; i++) {
      const k = (t - (FF_T0 + i * FF_GAP)) / 260;
      if (k > 0 && k < 1) { lunge = Math.max(lunge, 1 - k); if (s.hit(i).hit) recoil = Math.max(recoil, (1 - k) * (i % 2 ? -1 : 1)); }
    }
    shove(s, 'player', 9 * ease.out(lunge) * fade, 0);
    shove(s, 'enemy', recoil * 4, 0);
    // The claws: three tapered rakes per strike, the head runs ahead of a trimming tail.
    const ex = s.enemy.x, ey = s.enemy.y - 4;
    for (let i = 0; i < n; i++) {
      const at = FF_T0 + i * FF_GAP, k = prog(t, at, at + 270);
      if (k <= 0 || k >= 1) continue;
      const hit = s.hit(i).hit, a = FF_ANG[i % FF_ANG.length], ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const cx = ex + (hit ? (i % 3 - 1) * 4 : (i % 2 ? 26 : -26)), cy = ey + (hit ? (i % 2 ? 4 : -4) : -20), L = 60;
      const head = ease.out(prog(k, 0, 0.36)), tail = ease.in(prog(k, 0.22, 0.95));
      const al = (hit ? 1 : 0.45) * (1 - tail * 0.4);
      [-8, 0, 8].forEach((o, j) => {
        const ln = L * (j === 1 ? 1.12 : 0.92), bx = cx + nx * o, by = cy + ny * o;
        const x0 = bx - ux * ln / 2 + ux * ln * tail, y0 = by - uy * ln / 2 + uy * ln * tail;
        const x1 = bx - ux * ln / 2 + ux * ln * head, y1 = by - uy * ln / 2 + uy * ln * head;
        g.line(x0, y0, x1, y1, R.mid, al, 4);
        g.line(x0, y0, x1, y1, R.glow, al, 2);
        g.line(x0 + ux, y0 + uy, x1, y1, PAL.white, al);
      });
      if (hit && k < 0.5) g.star(cx, cy, 3, PAL.white, 1 - k * 2);
      if (hit) { const rr = 6 + ease.out(prog(k, 0.1, 0.8)) * 30; g.ring(cx, cy, rr, R.hi, 1 - prog(k, 0.1, 0.8), rr * 0.8, 2); }
      if (hit) sparks(g, cx, cy, prog(k, 0.1, 1), 30 + i, 14, 30, [R.glow, PAL.white, R.hi, R.red]);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Tempest Tonic: Alexis dashes across the field leaving afterimage streaks; a gale knocks the enemy back.
// ---------------------------------------------------------------------------------------------
const TT_GO = 800, TT_HIT = 1060, TT_BACK = 1340, TT_END = 2100;

const tempest = {
  duration: TT_END, still: 1250,
  setup(s) {
    const sc = s.scratch;
    sc.hit = s.hit(0).hit;
    sc.x0 = 0;
    sc.x1 = s.enemy.x - s.enemy.w * 0.5 - 16 - s.player.x;
    s.at(TT_GO, () => s.hideSprite('player', true));
    s.at(TT_HIT, () => { s.flash(140, PAL.white, sc.hit ? 0.6 : 0.15); if (sc.hit) s.shake(11); s.land({ hit: 0 }); });
    s.at(TT_BACK + 150, () => s.hideSprite('player', false));
    s.at(TT_HIT + 200, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, fade = 1 - prog(t, TT_END - 360, TT_END);
    veil(g, ease.out(prog(t, 0, 260)) * fade, 0.8);
    const img = sil(s, 'player', 'sil', R.hi, PAL.white, 0.42), ghost = sil(s, 'player', 'gho', R.main, R.hi, 0.6);
    const px = s.player.x, feet = s.player.feet;
    // Offset of her body along the path at time tt (crouch, dash, hold, snap back).
    const offAt = (tt) => {
      const go = ease.in(prog(tt, TT_GO, TT_HIT)), back = ease.out(prog(tt, TT_BACK, TT_BACK + 170));
      return sc.x1 * go * (1 - back);
    };
    const crouch = prog(t, 0, TT_GO) * (t < TT_GO ? 1 : 0);
    if (t < TT_GO) {                                              // wind-up: she coils and the air draws in
      shove(s, 'player', -4 * ease.out(crouch), 0);
      g.ring(px, feet - 3, 26 - 14 * crouch, R.hi, 0.7 * crouch, (26 - 14 * crouch) * 0.3);
      for (let i = 0; i < 8; i++) {
        const y = feet - 6 - i * 7, len = 10 + crouch * 16;
        g.line(px + 30 - crouch * 12, y, px + 30 - crouch * 12 + len, y, i % 2 ? R.pale : R.glow, 0.7 * crouch);
      }
    }
    // Afterimage streaks hang on the ground behind her path and fade.
    const streakA = prog(t, TT_GO + 60, TT_HIT) * (1 - prog(t, TT_BACK + 40, TT_BACK + 360));
    if (streakA > 0) {
      const head = px + Math.max(0, offAt(t));
      for (let i = 0; i < 9; i++) {
        const y = feet - 8 - i * 6 + (i % 2) * 2, len = 30 + (i * 37) % 70;
        const x1 = Math.min(head, px + sc.x1) - 6, x0 = Math.max(px - 6, x1 - len);
        g.line(x0, y, x1, y, i % 3 === 0 ? PAL.white : i % 2 ? R.hi : R.mid, 0.85 * streakA, i % 3 === 0 ? 1 : 2);
      }
    }
    // The dashing silhouette with trailing copies; on the way back she is a faint streak.
    const dashing = t >= TT_GO && t < TT_BACK + 170;
    if (dashing) {
      for (let j = 5; j >= 1; j--) {
        const o = offAt(t - j * 16);
        stand(g, j % 2 ? ghost : img, s.player, o, 0, 0.5 / (j * 0.8));
      }
      const back = t > TT_BACK;
      stand(g, img, s.player, offAt(t), 0, back ? 0.55 : 1);
      if (t > TT_HIT - 40 && t < TT_BACK && sc.hit) g.star(px + offAt(t) + 14, feet - 24, 2, PAL.white, 0.9);
    }
    // Impact: a big X slash, shockwave and sparks; then a gust of wind lines blows through and knocks the enemy back.
    const ex = s.enemy.x, ey = s.enemy.y - 4, ik = prog(t, TT_HIT, TT_HIT + 300);
    if (ik > 0 && ik < 1 && sc.hit) {
      const r = 8 + ease.out(ik) * 38;
      g.ring(ex, ey, r, R.hi, 1 - ik, r * 0.8, 2); g.ring(ex, ey, r * 0.6, PAL.white, 1 - ik, r * 0.5);
      [[-1, -1], [-1, 1]].forEach(([sx, sy], i) => {
        const L = 34 * ease.out(Math.min(1, ik * 3));
        g.line(ex - sx * L, ey - sy * L * 0.8, ex + sx * L, ey + sy * L * 0.8, R.mid, 1 - ik, 4);
        g.line(ex - sx * L, ey - sy * L * 0.8, ex + sx * L, ey + sy * L * 0.8, PAL.white, 1 - ik);
      });
      g.star(ex, ey, 3, PAL.white, 1 - ik);
      sparks(g, ex, ey, ik, 71, 16, 34, [PAL.white, R.glow, R.hi]);
    }
    if (ik > 0 && ik < 1 && !sc.hit) g.ring(ex - 10, ey - 16, 4 + ik * 14, R.glow, 0.5 * (1 - ik), 4 + ik * 14);
    const gk = prog(t, TT_HIT + 20, TT_HIT + 700);
    if (gk > 0 && gk < 1) {
      const r = rng(5), force = sc.hit ? 1 : 0.4;
      for (let i = 0; i < 18; i++) {
        const y = ey - 36 + r() * 76, len = 18 + r() * 28, sp = 0.35 + r() * 0.5;
        const x = ex - 30 + (gk * 700 * sp + r() * 40) , wob = Math.sin(gk * 9 + i) * 2;
        g.line(x - len, y + wob, x, y + wob, i % 3 ? R.pale : R.glow, (1 - gk) * force, i % 4 === 0 ? 2 : 1);
      }
      for (let i = 0; i < 3; i++) {                                // curls in the gust
        const cy = ey - 20 + i * 22, cx = ex + 6 + gk * 60 + i * 8;
        g.ring(cx, cy, 5 + i, R.hi, (1 - gk) * 0.7 * force, 3 + i * 0.6);
      }
    }
    const kb = sc.hit ? ease.out(prog(t, TT_HIT, TT_HIT + 150)) * (1 - ease.inOut(prog(t, TT_HIT + 350, TT_HIT + 900))) : 0;
    shove(s, 'enemy', 13 * kb, -2 * kb);
  }
};

// ---------------------------------------------------------------------------------------------
// Vengeful Vibrato: she trembles with rage while purple flames rise around her; the flames settle into an aura.
// ---------------------------------------------------------------------------------------------
const VV_END = 2500;
const wobblyRing = (g, cx, cy, r, ry, t, col, a, wob) => {
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * 6.283, w = 1 + Math.sin(ang * 7 + t * 0.03) * wob;
    g.px(cx + Math.cos(ang) * r * w, cy + Math.sin(ang) * ry * w, col, a, 2);
  }
};

const vibrato = {
  duration: VV_END, still: 1500,
  setup(s) {
    s.at(120, () => s.flash(200, R.main, 0.35));
    s.at(1480, () => { s.flash(220, R.hi, 0.4); s.shake(5); s.land({ stats: true }); });
    s.at(1800, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const fade = 1 - prog(t, VV_END - 450, VV_END);
    veil(g, ease.out(prog(t, 0, 360)) * fade, 0.85);
    const p = s.player, cx = p.x, cy = p.y;
    // Trembling: a fast alternating shake that builds, then dies down.
    const amp = ease.in(prog(t, 120, 1400)) * 2.2 * (1 - prog(t, 1800, 2150));
    shove(s, 'player', (Math.floor(t / 38) % 2 ? 1 : -1) * amp, (Math.floor(t / 57) % 2 ? 0.5 : -0.5) * amp);
    // Vibrato: wavering rings spread from her at an uneven pulse.
    [620, 960, 1280, 1600].forEach((at, i) => {
      const k = prog(t, at, at + 640);
      if (k <= 0 || k >= 1) return;
      const r = 8 + ease.out(k) * 56;
      wobblyRing(g, cx, cy, r, r * 0.8, t, R.hi, 0.9 * (1 - k), 0.07 + k * 0.1);
      wobblyRing(g, cx, cy, r * 0.82, r * 0.66, t + 90, R.glow, 0.6 * (1 - k), 0.05);
    });
    // Flames rise from her feet, tallest at her sides, and the rage meter (anger mark) throbs above.
    const rise = ease.out(prog(t, 300, 1500)) * fade;
    for (let i = 0; i < 4; i++) {                                  // light pillars climbing behind the flames
      const x = cx + (i - 1.5) * p.w * 0.42, ph = (t * 0.0007 + i * 0.27) % 1, hh = rise * (p.h * 1.5 + 30);
      g.dither(x - 3, p.feet - hh, 7, hh, R.hi, 0.18 + 0.12 * Math.sin(t * 0.01 + i), rise * 0.9);
      g.rect(x, p.feet - hh * (0.3 + ph * 0.7), 1, 8, PAL.white, rise * (1 - ph));
    }
    const slots = 13;
    for (let i = 0; i < slots; i++) {
      const u = i / (slots - 1), side = Math.abs(u - 0.5) * 2;
      const x = cx + (u - 0.5) * p.w * 1.25, hgt = (8 + (0.12 + side * side * 0.95) * p.h * 0.7) * rise;
      flame(g, x, p.feet - 2 - (i % 2) * 2, hgt, 5 + (i % 3), t, i * 1.7, 0.92);
    }
    const r = rng(9);
    for (let i = 0; i < 18; i++) {                                 // embers
      const ph = (t * 0.0006 * (0.7 + r()) + r()) % 1, x = cx + (r() - 0.5) * p.w * 1.3 + Math.sin(ph * 9 + i) * 3;
      g.star(x, p.feet - ph * (p.h + 26), i % 5 === 0 ? 1 : 0, i % 3 ? R.glow : PAL.white, rise * (1 - ph));
    }
    anger(g, cx + p.w * 0.36, p.top + 2 + Math.round(Math.sin(t * 0.04)), Math.floor(t / 90) % 2, ease.out(prog(t, 200, 400)) * fade);
    // Stat arrows: ATK and SP.ATK chevrons climb off her as the boost lands.
    const up = prog(t, 1480, 2150);
    if (up > 0) {
      for (let i = 0; i < 6; i++) {
        const x = cx + (i - 2.5) * 9, y = p.feet - 10 - ease.out(up) * (30 + (i % 3) * 14) - i * 2, a = (1 - up) * (i % 2 ? 0.8 : 1);
        for (let j = 0; j < 5; j++) { g.rect(x - j * 2, y + j * 2, j * 4 + 2, 2, R.void, a); g.rect(x - j * 2 + 1, y + j * 2, j * 4, 2, i % 2 ? R.glow : PAL.white, a); }
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Raucous Ritardando: jagged soundwaves crack the enemy's armour, then it falls into slow motion with ghost trails.
// ---------------------------------------------------------------------------------------------
const RR_LAUNCH = [640, 850, 1060], RR_FLY = 340, RR_END = 3000, RR_SLOW = 1600;
const CRACKS = [
  [[0, -6], [-6, -14], [-3, -22], [-10, -30]], [[0, -6], [7, -12], [6, -21], [13, -27]], [[0, -4], [-8, 2], [-9, 11], [-16, 17]],
  [[0, -4], [9, 4], [12, 12], [8, 21]], [[-6, -14], [-14, -13], [-19, -19]], [[7, -12], [15, -14], [20, -9]]
];
const CRACK_STAGE = [[0, 1], [2, 3], [4, 5]];                      // cracks that open with each shockwave

function ritardando_wave(g, x, y, span, amp, t, a, col) {
  const pts = [];
  for (let yy = -span; yy <= span; yy += 7) pts.push([x + ((Math.round((yy + span) / 7) % 2) ? amp : -amp) + Math.sin(yy * 0.4 + t * 0.05), y + yy]);
  for (let i = 1; i < pts.length; i++) {
    g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], R.mid, a, 4);
    g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], col, a, 2);
    g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], PAL.white, a * 0.9);
  }
}

const ritardando = {
  duration: RR_END, still: 1900,
  setup(s) {
    const sc = s.scratch;
    sc.hit = true;
    RR_LAUNCH.forEach((at, i) => s.at(at + RR_FLY, () => { s.flash(110, R.hi, 0.25); s.shake(4 + i * 2); }));
    s.at(RR_SLOW, () => { s.flash(200, R.main, 0.35); s.land({ stats: true }); });
    s.at(RR_SLOW + 300, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, fade = 1 - prog(t, RR_END - 420, RR_END);
    veil(g, ease.out(prog(t, 0, 300)) * fade, 0.9);
    const p = s.player, e = s.enemy, ex = e.x, ey = e.y;
    // Alexis screams: her mouth throws out three jagged fronts that travel to the enemy.
    shove(s, 'player', t > 500 && t < 1500 ? (Math.floor(t / 45) % 2 ? 1 : -1) : 0, 0);
    RR_LAUNCH.forEach((at, i) => {
      const k = prog(t, at, at + RR_FLY);
      if (k <= 0) return;
      const x0 = p.x + p.w * 0.45, x1 = ex - e.w * 0.38, y = lerp(p.y - 8, ey, 0.4);
      const amp = 4 + i * 2.5, span = 18 + i * 9;
      if (k < 1) {
        for (let tr = 3; tr >= 1; tr--) ritardando_wave(g, lerp(x0, x1, Math.max(0, k - tr * 0.07)), y, span, amp, t - tr * 20, 0.28 / tr, R.glow);
        ritardando_wave(g, lerp(x0, x1, k), y, span, amp, t, 1, R.hi);
      }
      if (k < 1 && k > 0.02) g.ring(x0, y, 4 + k * 10, R.glow, 0.7 * (1 - k), 4 + k * 12);
      // Reaching the armour: a flash ring and shards burst out.
      const ik = prog(t, at + RR_FLY, at + RR_FLY + 330);
      if (ik > 0 && ik < 1) {
        const r = 6 + ease.out(ik) * (22 + i * 6);
        g.ring(x1 + 6, ey - 8, r, R.hi, 1 - ik, r * 1.3, 2); g.ring(x1 + 6, ey - 8, r * 0.6, PAL.white, 1 - ik, r * 0.78);
        const rr = rng(40 + i);
        for (let j = 0; j < 9; j++) {                              // armour shards: little polygons tumbling away
          const a = (rr() - 0.5) * 3.4, d = ease.out(ik) * (14 + rr() * 24), sx = x1 + 6 + Math.cos(a) * d, sy = ey - 8 + Math.sin(a) * d - ik * 4 + ik * ik * 22;
          g.polyFill([[sx, sy], [sx + 4, sy + 1], [sx + 2, sy + 4]], j % 2 ? R.pale : R.mid, 1 - ik);
        }
      }
    });
    // Cracks open across the enemy with each shockwave and stay while the effect plays.
    CRACK_STAGE.forEach((ids, st) => {
      const k = prog(t, RR_LAUNCH[st] + RR_FLY, RR_LAUNCH[st] + RR_FLY + 220);
      ids.forEach((id) => {
        const pts = CRACKS[id].map(([x, y]) => [ex + x * (e.w / 56) * 0.9, ey + y * (e.h / 70) * 0.9 + 4]);
        const total = pts.length - 1;
        for (let i = 0; i < total; i++) {
          const kk = clamp(k * total - i);
          if (kk <= 0) continue;
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
          g.lineGrow(ax + 1, ay + 1, bx + 1, by + 1, kk, R.void, 0.9 * fade, 2);
          g.lineGrow(ax, ay, bx, by, kk, i % 2 ? R.pale : PAL.white, fade);
        }
      });
    });
    // Slow motion: the enemy's drift is smeared into ghost trails, and the world's colours bleed to violet.
    const sk = ease.out(prog(t, RR_SLOW, RR_SLOW + 360)) * (1 - prog(t, RR_END - 500, RR_END - 100));
    if (sk > 0) {
      const ghost = sil(s, 'enemy', 'eg', R.hi, R.main, 0.55, 1);
      const drift = (tt) => Math.sin((tt - RR_SLOW) * 0.0048) * 9 * sk;
      shove(s, 'enemy', drift(t), 0);
      for (let j = 5; j >= 1; j--) {
        const dx = drift(t - j * 95) - drift(t);
        if (ghost) g.blit(ghost, ex + dx - ghost.width / 2, e.feet - ghost.height, 0.3 * sk / (j * 0.7));
        else g.rect(ex + dx - 14, e.feet - 36, 28, 36, R.hi, 0.2 * sk);
      }
      for (let i = 0; i < 3; i++) {                                // a reversed "play" chevron trail above it: tempo falling
        const x = ex + 18 - i * 12 - ((t * 0.01) % 12), y = e.top - 8;
        g.rect(x, y, 2, 6, R.glow, sk * (0.9 - i * 0.25)); g.rect(x - 2, y + 1, 2, 4, R.glow, sk * (0.9 - i * 0.25)); g.rect(x - 4, y + 2, 2, 2, R.glow, sk * (0.9 - i * 0.25));
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Discordant Crescendo: a hairpin widens across the field and a 3-pip meter tracks the lock-in; each turn plays its stage.
// ---------------------------------------------------------------------------------------------
const DC_HIT = [1300, 1580, 2020], DC_END = [2070, 2420, 2970];
const DC_HALF = [8, 22, 80], DC_BUILD = [280, 280, 360];

function pip(g, x, y, on, flare, a) {
  g.rect(x - 1, y - 1, 11, 11, R.void, 0.9 * a);
  g.rect(x, y, 9, 9, on ? R.mid : R.dark, a);
  if (on) { g.rect(x + 1, y + 1, 7, 7, R.hi, a); g.rect(x + 2, y + 2, 3, 3, PAL.white, a); }
  if (flare > 0) { g.rect(x - 2, y - 2, 13, 13, PAL.white, 0.9 * flare * a); g.star(x + 4, y + 4, 3, PAL.white, flare * a); }
}
function lockIcon(g, x, y, a) {
  g.rect(x + 1, y, 5, 1, R.pale, a); g.rect(x + 1, y + 1, 1, 3, R.pale, a); g.rect(x + 5, y + 1, 1, 3, R.pale, a);
  g.rect(x - 1, y + 4, 9, 6, R.hi, a); g.rect(x - 1, y + 4, 9, 1, PAL.white, a); g.px(x + 3, y + 6, R.void, a, 2);
}

const crescendo = {
  get duration() { return DC_END[this._st]; },
  get still() { return DC_HIT[this._st] + 60; },
  _st: 0,
  setup(s) {
    const st = clamp(Math.round(s.info.result.crescendoStage || 0), 0, 2);
    crescendo._st = st;
    const sc = s.scratch;
    sc.st = st; sc.hit = s.hit(0).hit;
    s.at(60, () => s.flash(220, R.main, 0.3 + st * 0.1));
    s.at(DC_HIT[st], () => {
      s.flash(st === 2 ? 320 : 160, st === 2 ? PAL.white : R.pale, sc.hit ? [0.5, 0.6, 0.95][st] : 0.1);
      if (sc.hit) s.shake([6, 10, 16][st]);
      s.land({ hit: 0 });
    });
    if (st === 2) [2150, 2280, 2410].forEach(at => s.at(at, () => { if (sc.hit) s.shake(10); }));
    s.at(DC_HIT[st] + 220, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, st = sc.st, end = DC_END[st], fade = 1 - prog(t, end - 420, end);
    veil(g, ease.out(prog(t, 0, 300)) * fade, 0.8 + st * 0.12);
    const p = s.player, e = s.enemy;
    const A = [p.x + p.w * 0.4, p.y - 6], B = [e.x - e.w * 0.3, e.y - 6];
    const build = ease.out(prog(t, 500, 500 + DC_BUILD[st] + 520));
    const glitch = Math.floor(t / (st === 1 ? 70 : 45));
    const jr = rng(glitch * 7 + 1);
    // The 3-pip meter above her head, with the lock; this turn's pip flares as it fills.
    const mx = p.x - 17, my = p.top - 14;
    lockIcon(g, mx - 14, my + 1, fade);
    for (let i = 0; i < 3; i++) {
      const on = i < st || (i === st && t > 600);
      const flare = i === st ? clamp(1 - Math.abs(t - 680) / 160) : 0;
      pip(g, mx + i * 13, my, on, flare, fade);
    }
    // The hairpin: two lines opening from her to the enemy, widest where it meets the target. Stage 1 jitters and splits colour; stage 2 grows past the screen.
    const half = lerp(1.5, DC_HALF[st], build);
    const jag = st === 0 ? 0 : st === 1 ? 2.2 : 4.5;
    const steps = 14;
    const edge = (sign, off, col, th, a) => {
      let px = A[0], py = A[1];
      for (let i = 1; i <= steps; i++) {
        const u = i / steps, bx = lerp(A[0], B[0], u * build), by = lerp(A[1], B[1], u * build) + sign * half * u * u * (0.5 + u * 0.5);
        const jx = jag ? (jr() - 0.5) * jag * 2 * u : 0, jy = jag ? (jr() - 0.5) * jag * 2 * u : 0;
        g.line(px, py + off, bx + jx, by + jy + off, col, a, th); px = bx + jx; py = by + jy;
      }
    };
    const wedgeA = (1 - prog(t, DC_HIT[st] + 80, DC_HIT[st] + 360)) * fade;
    if (wedgeA > 0) {
      g.dither(A[0], A[1] - half * 0.55, (B[0] - A[0]) * build, half * 1.1, R.main, 0.35 * wedgeA);
      if (st === 1) { edge(1, 2, R.red, 2, 0.6 * wedgeA); edge(-1, -2, R.red, 2, 0.6 * wedgeA); edge(1, -2, R.cyan, 2, 0.5 * wedgeA); edge(-1, 2, R.cyan, 2, 0.5 * wedgeA); }
      edge(1, 0, R.mid, 4, wedgeA); edge(-1, 0, R.mid, 4, wedgeA);
      edge(1, 0, R.glow, 2, wedgeA); edge(-1, 0, R.glow, 2, wedgeA);
      edge(1, 0, PAL.white, 1, wedgeA); edge(-1, 0, PAL.white, 1, wedgeA);
      for (let i = 0; i < 4 + st * 3; i++) g.star(lerp(A[0], B[0], (i + 1) / (6 + st * 3) * build), lerp(A[1], B[1], (i + 1) / (6 + st * 3) * build) + Math.sin(t * 0.03 + i) * half * 0.3, 1, i % 2 ? R.pale : R.glow, 0.8 * wedgeA);
    }
    // Impact at the enemy, scaled by the stage.
    const hk = prog(t, DC_HIT[st], DC_HIT[st] + 480);
    if (hk > 0 && hk < 1 && sc.hit) {
      const R0 = [20, 34, 70][st], r = 6 + ease.out(hk) * R0;
      g.ring(e.x, e.y, r, R.hi, 1 - hk, r * 0.85, 2 + st); g.ring(e.x, e.y, r * 0.65, PAL.white, 1 - hk, r * 0.55);
      g.star(e.x, e.y, 3, PAL.white, 1 - hk);
      sparks(g, e.x, e.y, hk, 90 + st, 14 + st * 10, R0 + 14, [PAL.white, R.glow, R.hi, st > 0 ? R.red : R.pale]);
      shove(s, 'enemy', (st + 1) * 3 * (1 - hk) * ((Math.floor(t / 40) % 2) ? 1 : -1), 0);
    } else if (hk > 0 && hk < 1) g.ring(B[0] + hk * 40, B[1] - 20 * hk, 4 + hk * 12, R.glow, 0.5 * (1 - hk), 4 + hk * 12);
    // Stage 2: the full-screen discordant blast, with the picture tearing in bands.
    if (st === 2) {
      const bk = prog(t, DC_HIT[2] - 160, DC_HIT[2]), after = prog(t, DC_HIT[2], DC_END[2] - 500);
      if (bk > 0 && after < 1) {
        const tr = rng(Math.floor(t / 50) * 13 + 5), A2 = (1 - after) * (sc.hit ? 1 : 0.35);
        g.dither(0, 0, g.w, g.h, R.main, 0.5 * bk * A2);
        for (let i = 0; i < 9; i++) {                              // screen tear: displaced bright bands and black gaps
          const y = Math.floor(tr() * g.h), h = 2 + Math.floor(tr() * 9), off = Math.floor((tr() - 0.5) * 70);
          g.rect(off > 0 ? off : 0, y, g.w - Math.abs(off), h, i % 3 === 0 ? PAL.white : i % 3 === 1 ? R.hi : R.red, 0.55 * A2);
          g.rect(0, y + h, g.w, 1 + (i % 2), R.void, 0.95 * A2);
          g.rect(off < 0 ? g.w + off : 0, y, Math.abs(off), h, R.cyan, 0.45 * A2);
        }
        for (let i = 0; i < 6; i++) {                              // jagged bolts out of the impact
          const a = tr() * 6.283, L = 60 + tr() * 140;
          let x = e.x, y = e.y;
          for (let j = 0; j < 7; j++) {
            const nx = x + Math.cos(a + (tr() - 0.5) * 0.9) * L / 7, ny = y + Math.sin(a + (tr() - 0.5) * 0.9) * L / 7;
            g.line(x, y, nx, ny, j % 2 ? PAL.white : R.glow, A2, 2); x = nx; y = ny;
          }
        }
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
export const ALEXIS_ANIMS = {
  fury_fugue: furyFugue,
  tempest_tonic: tempest,
  vengeful_vibrato: vibrato,
  raucous_ritardando: ritardando,
  discordant_crescendo: crescendo
};

// ---- Auras ----
const hasDown = (b, stat) => whenStat(b, stat, -1);

export const ALEXIS_AURAS = [
  {   // Vengeful Vibrato: purple flames flicker at her sides and embers drift up while the Atk / Sp.Atk boost lasts.
    id: 'alexis-rage', side: 'player', active: b => b.id === 'alexis' && whenStat(b, 'attack', 1) && whenStat(b, 'specialAttack', 1),
    draw(g, t, box) {
      for (let i = 0; i < 6; i++) {
        const u = i / 5, x = box.x + (u - 0.5) * box.w * 1.15;
        flame(g, x, box.feet - 2 - (i % 2) * 2, 6 + Math.pow(Math.abs(u - 0.5) * 2, 2) * 20, 3 + (i % 2), t, i * 2.3, 0.75);
      }
      const r = rng(31);
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.0005 + r()) % 1;
        g.star(box.x + (r() - 0.5) * box.w, box.feet - ph * box.h * 0.9, 0, i % 2 ? R.glow : PAL.white, (1 - ph) * 0.7);
      }
    }
  },
  {   // Raucous Ritardando: cracks across the enemy's armour and a slow purple smear trailing off it.
    id: 'alexis-slow', side: 'enemy', active: b => hasDown(b, 'defense') && hasDown(b, 'specialDefense') && hasDown(b, 'speed'),
    draw(g, t, box) {
      CRACKS.slice(0, 4).forEach((c) => {
        const pts = c.map(([x, y]) => [box.x + x * (box.w / 56) * 0.9, box.y + y * (box.h / 70) * 0.9 + 4]);
        for (let i = 0; i < pts.length - 1; i++) {
          g.line(pts[i][0] + 1, pts[i][1] + 1, pts[i + 1][0] + 1, pts[i + 1][1] + 1, R.void, 0.7);
          g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], R.pale, 0.55 + 0.25 * Math.sin(t * 0.004 + i));
        }
      });
      for (let i = 0; i < 5; i++) {                                // slow trailing dashes
        const ph = (t * 0.00035 + i * 0.21) % 1, y = box.top + box.h * (0.2 + i * 0.15);
        g.line(box.x + box.w * 0.45 + ph * 14, y, box.x + box.w * 0.45 + ph * 14 + 12, y, R.hi, (1 - ph) * 0.55);
      }
      const glint = Math.floor(t / 420) % 6;
      if (glint < CRACKS.length) g.star(box.x + CRACKS[glint][1][0] * (box.w / 56) * 0.9, box.y + CRACKS[glint][1][1] * (box.h / 70) * 0.9 + 4, 1, PAL.white, 0.8);
    }
  }
];
