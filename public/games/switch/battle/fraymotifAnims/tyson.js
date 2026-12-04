// tyson.js: Tyson's five Doom Fraymotif animations (doom sigil, cracked chains, doom clock, colour drain, debuff spikes) and his auras.

import { PAL, clamp, lerp, prog, ease, rng } from './shared.js';

// Doom green (#497e15) with lifted tones so it reads on the dark overlay.
const D = {
  void: '#050a05', deep: '#0c1a0a', dark: '#1d3a0c', main: '#497e15', mid: '#6fb02a', hi: '#9be04a', pale: '#e0ffb0',
  grey: '#5d6a58', gdark: '#2a3326', glow: '#c8ff7a'
};

// ---- Helpers (local to this file) ----
function veil(g, a, strength = 1) {
  if (a <= 0) return;
  g.fill(D.void, 0.6 * a * strength);
  for (let i = 0; i < 4; i++) {
    const th = 10, lv = (0.4 - i * 0.1) * a;
    g.dither(0, i * th, g.w, th, D.dark, lv); g.dither(0, g.h - (i + 1) * th, g.w, th, D.dark, lv);
    g.dither(i * th, 0, th, g.h, D.dark, lv); g.dither(g.w - (i + 1) * th, 0, th, g.h, D.dark, lv);
  }
}
function shove(s, side, dx, dy) {
  const el = s.ui.container?.querySelector(`.${side}-sprite-container`);
  if (!el || s.reduced) return;
  const u = (s.ui.container.offsetWidth || 640) / s.W;
  el.style.transform = dx || dy ? `translate(${Math.round(dx * u)}px, ${Math.round(dy * u)}px)` : '';
  s.ui._fray.nudged.add(el);
}
function sparks(g, x, y, k, seed, n, reach, cols) {
  if (k <= 0 || k >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = ease.out(k) * (reach * (0.4 + r() * 0.6));
    g.star(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + k * k * 8, k < 0.4 && i % 5 === 0 ? 1 : 0, cols[i % cols.length], 1 - k);
  }
}
const modVal = (b, stat) => (b.stageModifiers || []).filter(m => m.stat === stat && m.turnsRemaining > 0).reduce((n, m) => n + m.stages, 0);
const spriteImg = (side) => document.querySelector(`#combatUI .${side}-sprite img`);

// ---------------------------------------------------------------------------------------------
// Oblivion Oratorio: the screen darkens, a doom sigil swells with Tyson's missing HP, then collapses onto the enemy.
// ---------------------------------------------------------------------------------------------
const OO_GROW = 650, OO_FLY = 1650, OO_HIT = 2050, OO_END = 2750;

function sigil(g, cx, cy, R, rot, a, t, pips) {
  if (R < 2) return;
  const ring = (r, col, th = 1, al = a) => g.ring(cx, cy, r, col, al, r, th);
  ring(R, D.dark, 3); ring(R, D.mid, 1); ring(R * 0.88, D.hi, 1, a * 0.8); ring(R * 0.5, D.mid, 1, a * 0.8);
  for (let i = 0; i < 24; i++) {                                   // rim ticks, every third one long
    const an = rot + i * 0.2618, r0 = R * (i % 3 ? 0.9 : 0.8), r1 = R * 0.99;
    g.line(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * r1, cy + Math.sin(an) * r1, i % 3 ? D.main : D.glow, a);
  }
  for (let k = 0; k < 2; k++) {                                    // hexagram: two counter-rotating triangles
    const base = rot * (k ? -1.4 : 1.4) + k * 0.5236, pts = [0, 1, 2].map(i => [cx + Math.cos(base + i * 2.0944) * R * 0.78, cy + Math.sin(base + i * 2.0944) * R * 0.78]);
    for (let i = 0; i < 3; i++) { const q = pts[(i + 1) % 3]; g.line(pts[i][0], pts[i][1], q[0], q[1], D.dark, a, 3); g.line(pts[i][0], pts[i][1], q[0], q[1], k ? D.hi : D.glow, a); }
  }
  g.disc(cx, cy, R * 0.16, D.void, a); g.disc(cx, cy, R * 0.09, D.glow, a * (0.7 + 0.3 * Math.sin(t * 0.02)));
  for (let i = 0; i < pips; i++) g.rect(cx - (pips - 1) * 4 + i * 8 - 1, cy + R * 0.3, 3, 3, D.pale, a);   // one pip per 25% of HP missing
}

const oratorio = {
  duration: OO_END, still: 1750,
  setup(s) {
    const p = s.info.player, b = s.info.before;
    const f = clamp(1 - b.playerHp / Math.max(1, p.maxHp || b.playerHp));
    const sc = s.scratch;
    sc.f = f; sc.R = lerp(20, 62, f); sc.pips = 1 + Math.floor(f * 3.999);
    sc.cx = clamp(s.player.x + 44, sc.R + 6, s.W - sc.R - 6); sc.cy = clamp(s.player.top - sc.R * 0.35, sc.R + 6, s.H * 0.5);
    sc.hit = s.hit(0).hit;
    s.at(OO_HIT, () => { s.flash(220, D.glow, sc.hit ? 0.8 : 0.15); if (sc.hit) s.shake(8 + Math.round(f * 8)); s.land({ hit: 0 }); });
    s.at(OO_HIT + 250, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, fade = 1 - prog(t, OO_END - 450, OO_END), e = s.enemy;
    veil(g, ease.out(prog(t, 0, 520)) * fade, 1.15);
    const grow = ease.back(prog(t, OO_GROW, OO_GROW + 650)), fly = ease.in(prog(t, OO_FLY, OO_HIT - 140));
    const collapse = ease.in(prog(t, OO_HIT - 140, OO_HIT));
    const x = lerp(sc.cx, e.x, fly), y = lerp(sc.cy, e.y - 4, fly);
    const R = sc.R * grow * lerp(1, 0.45, fly) * (1 - collapse);
    const rot = t * 0.0024 * (1 + fly * 6);
    if (t > OO_GROW - 100 && t < OO_HIT) {
      const pull = prog(t, 250, OO_GROW + 400);                    // motes are drawn in from the edges to the sigil
      const r = rng(8);
      for (let i = 0; i < 26; i++) {
        const a = r() * 6.283, d0 = 90 + r() * 90, ph = (pull * 1.3 + r()) % 1;
        g.px(x + Math.cos(a) * d0 * (1 - ph), y + Math.sin(a) * d0 * (1 - ph) * 0.7, i % 3 ? D.mid : D.glow, pull * (1 - collapse), i % 4 ? 1 : 2);
      }
      sigil(g, x, y, R, rot, 1 - collapse * 0.3, t, sc.pips);
      if (fly > 0 && fly < 1) for (let j = 1; j <= 3; j++) {
        const f2 = ease.in(prog(t - j * 30, OO_FLY, OO_HIT - 140));
        g.ring(lerp(sc.cx, e.x, f2), lerp(sc.cy, e.y - 4, f2), R * (1 - j * 0.12), D.main, 0.4 / j, R * (1 - j * 0.12));
      }
    }
    const ik = prog(t, OO_HIT, OO_HIT + 650);
    if (ik > 0 && ik < 1) {                                        // the sigil's imprint on the enemy: rings, beams, pale burst
      const rr = 6 + ease.out(ik) * (30 + sc.f * 40);
      g.ring(e.x, e.y, rr, D.glow, 1 - ik, rr * 0.85, 2); g.ring(e.x, e.y, rr * 0.6, PAL.white, 1 - ik, rr * 0.5);
      g.rect(e.x - 1, 0, 3, g.h, D.glow, (1 - ik) * 0.8 * (sc.hit ? 1 : 0));
      sparks(g, e.x, e.y, ik, 61, 22, 40 + sc.f * 30, [D.pale, D.hi, D.mid]);
      if (sc.hit) shove(s, 'enemy', (Math.floor(t / 40) % 2 ? 1 : -1) * 3 * (1 - ik), 0);
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Dire Dissonance: cracked chains wrap the enemy, tighten and shatter its armour.
// ---------------------------------------------------------------------------------------------
const DD_WRAP = 780, DD_SNAP = 1650, DD_END = 2600;
const CHAINS = [{ sx: -20, sy: 20, th: -2.6 }, { sx: 340, sy: 30, th: 0.5 }, { sx: 120, sy: 270, th: 2.1 }];

// Point along chain c at u in 0..1: straight run to the enemy, then a wrap around it.
function chainPt(c, u, e, tight) {
  const rx = (e.w * 0.55 + 6) * (1 - tight * 0.12), ry = (e.h * 0.5 + 4) * (1 - tight * 0.12), cx = e.x, cy = e.y;
  const a0 = c.th, u0 = 0.55;
  if (u < u0) {
    const k = u / u0, tx = cx + Math.cos(a0) * rx, ty = cy + Math.sin(a0) * ry;
    return [lerp(c.sx, tx, k), lerp(c.sy, ty, k)];
  }
  const an = a0 + ((u - u0) / (1 - u0)) * 6.283 * 0.95, sp = 1 - ((u - u0) / (1 - u0)) * 0.18;
  return [cx + Math.cos(an) * rx * sp, cy + Math.sin(an) * ry * sp];
}
function drawChain(g, pts, a, crack, fx = 0) {
  pts.forEach(([x, y], i) => {
    if (crack && i % 7 === 3) {                                    // cracked link: split in two with a white crack
      g.px(x - 2, y - 1, D.gdark, a, 2); g.px(x + 1, y + 1, D.gdark, a, 2); g.line(x - 1, y - 2, x + 2, y + 2, PAL.white, a * 0.9);
      return;
    }
    const o = (i + fx) % 2;
    if (o) { g.rect(x - 3, y - 2, 7, 5, D.void, a); g.rect(x - 2, y - 1, 5, 3, D.mid, a); g.rect(x - 1, y, 3, 1, D.void, a); g.rect(x - 3, y - 2, 7, 1, D.glow, a * 0.9); }
    else { g.ring(x, y, 3, D.void, a, 3, 3); g.ring(x, y, 3, D.hi, a, 3, 1); g.px(x, y - 3, PAL.white, a * 0.8); }
  });
}

const dissonance = {
  duration: DD_END, still: 1500,
  setup(s) {
    s.at(DD_SNAP, () => { s.flash(200, D.glow, 0.5); s.shake(10); });
    s.at(DD_SNAP + 120, () => s.land({ stats: true }));
    s.at(DD_SNAP + 500, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const fade = 1 - prog(t, DD_END - 400, DD_END), e = s.enemy, N = 64;
    veil(g, ease.out(prog(t, 0, 420)) * fade);
    const tight = ease.in(prog(t, DD_WRAP + 500, DD_SNAP));
    const snap = prog(t, DD_SNAP, DD_SNAP + 520);
    // The armour: a hex shell around the enemy that cracks under the chains, then bursts.
    const shell = ease.out(prog(t, DD_WRAP + 200, DD_WRAP + 600)) * (1 - snap);
    if (shell > 0) {
      const rx = e.w * 0.6, ry = e.h * 0.55;
      for (let i = 0; i < 6; i++) {
        const a0 = i * 1.0472 + 0.5236, a1 = a0 + 1.0472, shake = tight * 1.2 * (i % 2 ? 1 : -1);
        g.line(e.x + Math.cos(a0) * rx + shake, e.y + Math.sin(a0) * ry, e.x + Math.cos(a1) * rx + shake, e.y + Math.sin(a1) * ry, D.hi, shell * 0.9, 2);
        if (tight > 0.4 && i % 2) g.line(e.x + Math.cos(a0 + 0.5) * rx * 0.9, e.y + Math.sin(a0 + 0.5) * ry * 0.9, e.x + Math.cos(a0 + 0.9) * rx * 1.05, e.y + Math.sin(a0 + 0.9) * ry * 1.05, PAL.white, shell);
      }
    }
    CHAINS.forEach((c, ci) => {
      const k = ease.out(prog(t, 160 + ci * 160, DD_WRAP + ci * 130));
      if (k <= 0) return;
      const pts = [];
      for (let i = 0; i < N * k; i++) pts.push(chainPt(c, i / (N - 1), e, tight));
      if (snap <= 0) { drawChain(g, pts, fade, true, Math.floor(t / 90)); return; }
      pts.forEach(([x, y], i) => {                                 // the snap: links tumble outward
        const an = Math.atan2(y - e.y, x - e.x), d = ease.out(snap) * (16 + (i % 5) * 7), gy = snap * snap * 18;
        drawChain(g, [[x + Math.cos(an) * d, y + Math.sin(an) * d + gy]], (1 - snap) * fade, false, i);
      });
    });
    if (snap > 0 && snap < 1) {
      const r = rng(17);
      for (let i = 0; i < 16; i++) {                               // armour shards
        const an = r() * 6.283, d = ease.out(snap) * (18 + r() * 40), sx = e.x + Math.cos(an) * d, sy = e.y + Math.sin(an) * d * 0.8 + snap * snap * 20;
        g.polyFill([[sx, sy], [sx + 5, sy + 1], [sx + 2, sy + 5]], i % 3 ? D.mid : D.pale, 1 - snap);
      }
      const rr = 8 + ease.out(snap) * 40; g.ring(e.x, e.y, rr, D.glow, 1 - snap, rr * 0.8, 2);
    }
    if (snap > 0) shove(s, 'enemy', (Math.floor(t / 45) % 2 ? 1 : -1) * 3 * (1 - snap), 0);
  }
};

// ---------------------------------------------------------------------------------------------
// Final Fugato: a doom clock spins its hands to midnight, then a green bolt strikes for the fixed damage.
// ---------------------------------------------------------------------------------------------
const FG_MID = 1750, FG_BOLT = 1900, FG_END = 2900;

const fugato = {
  duration: FG_END, still: 1600,
  setup(s) {
    const sc = s.scratch;
    sc.hit = s.hit(0).hit;
    sc.c = [clamp(s.enemy.x - 70, 60, s.W - 60), 66];
    s.at(FG_BOLT, () => { s.flash(240, D.glow, sc.hit ? 0.85 : 0.2); if (sc.hit) s.shake(14); s.land({ hit: 0 }); });
    s.at(FG_BOLT + 300, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, fade = 1 - prog(t, FG_END - 500, FG_END), e = s.enemy;
    veil(g, ease.out(prog(t, 0, 500)) * fade, 1.1);
    const [cx, cy] = sc.c, pop = ease.back(prog(t, 380, 900)), R = 40 * pop;
    if (R > 3) {
      const spin = ease.out(prog(t, 700, FG_MID)), a = fade;
      g.disc(cx, cy, R + 4, D.void, a); g.ring(cx, cy, R + 3, D.main, a, R + 3, 2); g.ring(cx, cy, R, D.hi, a, R);
      g.disc(cx, cy, R - 2, D.deep, a);
      for (let i = 0; i < 12; i++) {                               // hour marks; the one just passed by the hand lights up
        const an = -1.5708 + i * 0.5236, big = i % 3 === 0, r0 = R * (big ? 0.72 : 0.84);
        g.line(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * R * 0.94, cy + Math.sin(an) * R * 0.94, big ? D.glow : D.mid, a, big ? 2 : 1);
      }
      const minA = -1.5708 + (1 - spin) * 6.283 * 4.6, hrA = -1.5708 - (1 - spin) * 6.283 * 0.4;
      const lit = spin >= 1 ? 1 : 0, ring = prog(t, FG_MID, FG_MID + 420);
      const hand = (an, len, col, th) => {
        g.line(cx, cy, cx + Math.cos(an) * R * len, cy + Math.sin(an) * R * len, D.void, a, th + 2);
        g.line(cx, cy, cx + Math.cos(an) * R * len, cy + Math.sin(an) * R * len, col, a, th);
      };
      for (let j = 1; j <= 3 && spin < 1; j++) g.line(cx, cy, cx + Math.cos(minA - j * 0.12) * R * 0.85, cy + Math.sin(minA - j * 0.12) * R * 0.85, D.mid, a * 0.3 / j);
      hand(hrA, 0.5, D.hi, 2); hand(minA, 0.85, lit ? PAL.white : D.glow, 1);
      g.disc(cx, cy, 3, lit ? PAL.white : D.glow, a);
      if (ring > 0 && ring < 1) { g.ring(cx, cy, R + 4 + ease.out(ring) * 26, D.glow, 1 - ring, R + 4 + ease.out(ring) * 26, 2); }
      if (lit) for (let i = 0; i < 12; i++) g.px(cx + Math.cos(i * 0.5236) * (R + 8), cy + Math.sin(i * 0.5236) * (R + 8), D.pale, a * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.02 + i))));
    }
    // The bolt: green lightning from the clock to the enemy (or past it on a miss).
    const bk = prog(t, FG_BOLT - 130, FG_BOLT), after = prog(t, FG_BOLT, FG_BOLT + 520);
    if (bk > 0 && after < 1) {
      const tx = sc.hit ? e.x : e.x - 40, ty = sc.hit ? e.y - 4 : e.feet, r = rng(Math.floor(t / 40) * 5 + 3);
      const pts = [[cx + 20, cy + 10]];
      for (let i = 1; i <= 9; i++) { const u = i / 9; pts.push([lerp(cx + 20, tx, u) + (i < 9 ? (r() - 0.5) * 26 : 0), lerp(cy + 10, ty, u) + (i < 9 ? (r() - 0.5) * 20 : 0)]); }
      for (let i = 1; i < pts.length; i++) {
        const A = (1 - after);
        g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], D.main, A, 7 - Math.round(after * 3));
        g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], D.glow, A, 3);
        g.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], PAL.white, A);
      }
      if (sc.hit) {
        const rr = 6 + ease.out(after) * 44; g.ring(tx, ty, rr, D.glow, 1 - after, rr * 0.8, 3); g.ring(tx, ty, rr * 0.6, PAL.white, 1 - after, rr * 0.5);
        sparks(g, tx, ty, after, 77, 22, 44, [D.pale, D.hi, PAL.white]);
        shove(s, 'enemy', (Math.floor(t / 40) % 2 ? 1 : -1) * 4 * (1 - after), 0);
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Sombre Syncopation: off-beat grey-green pulses drain the colour out of the enemy (sprite filter) and its attack.
// ---------------------------------------------------------------------------------------------
const SS_BEATS = [820, 1220, 1420, 1900], SS_END = 3000;

function setGray(s, amount) {
  if (s.reduced) return;
  const img = s.sprite('enemy');
  if (img) img.style.filter = amount > 0.01 ? `grayscale(${amount.toFixed(2)}) brightness(${(1 - amount * 0.25).toFixed(2)})` : '';
}

const syncopation = {
  duration: SS_END, still: 1500,
  setup(s) {
    const run = s.ui._fray.run, img = s.sprite('enemy');          // if the run is cancelled, no draw happens: a watcher restores the sprite
    const watch = () => { if (s.ui._fray.run === run) requestAnimationFrame(watch); else if (img) img.style.filter = ''; };
    if (!s.reduced) requestAnimationFrame(watch);
    SS_BEATS.forEach((at, i) => s.at(at, () => s.flash(110, D.grey, 0.2 + i * 0.04)));
    s.at(SS_BEATS[3] + 150, () => { s.land({ stats: true }); });
    s.at(SS_END - 250, () => { setGray(s, 0); s.land({ all: true }); });
  },
  draw(g, t, s) {
    const fade = 1 - prog(t, SS_END - 500, SS_END), e = s.enemy;
    veil(g, ease.out(prog(t, 0, 420)) * fade, 0.95);
    // Each beat steps the colour down; the desaturation holds, then eases back as the animation ends.
    let step = 0;
    SS_BEATS.forEach(at => { step += ease.out(prog(t, at, at + 180)) * 0.25; });
    setGray(s, step * (1 - prog(t, SS_END - 500, SS_END - 150)));
    SS_BEATS.forEach((at, i) => {
      const k = prog(t, at - 280, at + 380);
      if (k <= 0 || k >= 1) return;
      const pre = prog(t, at - 280, at);
      const r = lerp(70 + i * 8, 10, ease.in(pre));                // the pulse closes in on the enemy
      g.ring(e.x, e.y, r, i % 2 ? D.grey : D.mid, (1 - prog(t, at, at + 380)) * 0.9, r * 0.8, 2);
      g.ring(e.x, e.y, r * 0.8, D.pale, (1 - prog(t, at, at + 300)) * 0.5, r * 0.64);
      const post = prog(t, at, at + 380);
      if (post > 0) {                                              // the accent mark on the beat, and drained colour flying off
        const ay = e.top - 12 - post * 6, al = 1 - post;
        for (let j = 0; j < 4; j++) { g.rect(e.x - 4 + j, ay + j, 2, 2, D.void, al); g.rect(e.x - 4 + j, ay + 6 - j, 2, 2, D.void, al); }
        for (let j = 0; j < 3; j++) { g.rect(e.x - 3 + j, ay + j, 1, 1, D.pale, al); g.rect(e.x - 3 + j, ay + 6 - j, 1, 1, D.pale, al); }
        const rr = rng(20 + i), cols = ['#ff6a3c', '#e0509c', '#46b6ff', '#ffd23c'];
        for (let j = 0; j < 9; j++) {
          const an = rr() * 6.283, d = ease.out(post) * (14 + rr() * 30);
          const grey = post > 0.45;
          g.px(e.x + Math.cos(an) * d, e.y + Math.sin(an) * d * 0.8 - post * 10, grey ? D.grey : cols[j % 4], 1 - post, 2);
        }
      }
    });
    // Everything near the enemy dims: a dark dithered halo that grows with each beat.
    const halo = step / 1.0;
    g.dither(e.x - e.w, e.y - e.h * 0.7, e.w * 2, e.h * 1.4, D.void, 0.18 * halo, fade);
    if (step > 0.2) {                                              // grey-green motes sink off it
      const rr = rng(4);
      for (let i = 0; i < 10; i++) { const ph = (t * 0.0005 + rr()) % 1; g.px(e.x + (rr() - 0.5) * e.w, e.y - e.h * 0.2 + ph * e.h * 0.8, i % 2 ? D.grey : D.gdark, (1 - ph) * 0.8 * fade); }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Crisis Chaconne: every debuff chip on the enemy flares and becomes a green spike that strikes, one per real hit.
// ---------------------------------------------------------------------------------------------
const CC_T0 = 950, CC_GAP = 280, CC_FLY = 170;

function chipSources(s) {
  const rect = s.ui.container?.getBoundingClientRect();
  const out = [];
  if (!rect || !rect.width) return out;
  const k = rect.width / s.W, st = s.info.before.enemyStages || {};
  s.ui.container.querySelectorAll('.battler-badges-enemy .battler-chip.chip-down').forEach((el) => {
    const r = el.getBoundingClientRect(), n = Math.max(1, Math.abs(st[el.dataset.fxStat] || 1));
    for (let i = 0; i < n; i++) out.push({ x: (r.left - rect.left) / k, y: (r.top - rect.top) / k, w: r.width / k, h: r.height / k });
  });
  return out;
}

const chaconne = {
  get duration() { return CC_T0 + this._n * CC_GAP + CC_FLY + 800; },
  still: 1500, _n: 3,
  setup(s) {
    const n = Math.max(1, s.hits.length), sc = s.scratch, e = s.enemy, src = chipSources(s);
    chaconne._n = n; sc.n = n; sc.src = src;
    sc.spikes = s.hits.map((h, i) => {
      const at = CC_T0 + i * CC_GAP;
      const chip = i >= 2 ? src[i - 2] : null;
      const from = chip ? [chip.x + chip.w / 2, chip.y + chip.h / 2] : (i === 0 ? [e.x - 30, e.feet + 18] : [e.x + 24, e.feet + 18]);
      const to = h.hit ? [e.x + ((i % 3) - 1) * 9, e.y - 6 + ((i % 2) * 2 - 1) * 8] : [e.x + (i % 2 ? 44 : -44), e.y - 12];
      return { at, from, to, chip, hit: h.hit };
    });
    sc.spikes.forEach((sp, i) => s.at(sp.at + CC_FLY, () => { if (sp.hit) { s.shake(s.hit(i).crit ? 10 : 6); s.flash(80, D.glow, 0.25); } s.land({ hit: i }); }));
    s.at(CC_T0 + n * CC_GAP + CC_FLY + 150, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch, e = s.enemy, n = sc.n, end = CC_T0 + n * CC_GAP + CC_FLY + 800, fade = 1 - prog(t, end - 450, end);
    veil(g, ease.out(prog(t, 0, 420)) * fade);
    const spike = (x, y, ang, len, a, glow) => {
      const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, w = 5;
      const P = [[x, y], [x - ux * len * 0.6 + nx * w, y - uy * len * 0.6 + ny * w], [x - ux * len, y - uy * len], [x - ux * len * 0.6 - nx * w, y - uy * len * 0.6 - ny * w]];
      g.polyFill(P.map(([px, py]) => [px + (px - x) * 0.3, py + (py - y) * 0.3]), D.void, a);
      g.polyFill(P, D.main, a); g.polyFill([P[0], [lerp(P[1][0], P[0][0], 0.2), lerp(P[1][1], P[0][1], 0.2)], [P[2][0] + ux * 3, P[2][1] + uy * 3]], D.hi, a);
      g.line(x, y, x - ux * len * 0.9, y - uy * len * 0.9, glow ? PAL.white : D.pale, a);
    };
    sc.spikes.forEach((sp, i) => {
      const k0 = t - sp.at;
      if (k0 < -CC_GAP + 40) return;
      const dx = sp.to[0] - sp.from[0], dy = sp.to[1] - sp.from[1], ang = Math.atan2(dy, dx);
      // Flare: the chip (or the floor) lights up and the spike forms in place.
      const form = prog(t, sp.at - 300, sp.at);
      if (form > 0 && k0 < 0) {
        if (sp.chip) { const c = sp.chip, pulse = 0.5 + 0.5 * Math.sin(t * 0.05); g.rect(c.x - 2, c.y - 2, c.w + 4, c.h + 4, D.glow, 0.5 * form * (0.6 + 0.4 * pulse)); g.rect(c.x, c.y, c.w, c.h, PAL.white, 0.4 * form); g.star(c.x + c.w / 2, c.y + c.h / 2, 2, PAL.white, form); }
        else g.ring(sp.from[0], sp.from[1], 12 * (1 - form) + 2, D.glow, form, 3);
        spike(sp.from[0], sp.from[1], ang, 38 * ease.out(form), form, false);
      }
      if (k0 >= 0) {
        const fk = ease.in(prog(t, sp.at, sp.at + CC_FLY)), X = lerp(sp.from[0], sp.to[0], fk), Y = lerp(sp.from[1], sp.to[1], fk);
        if (fk < 1) {
          for (let j = 3; j >= 1; j--) { const f2 = ease.in(prog(t - j * 18, sp.at, sp.at + CC_FLY)); spike(lerp(sp.from[0], sp.to[0], f2), lerp(sp.from[1], sp.to[1], f2), ang, 38, 0.25 / j, false); }
          spike(X, Y, ang, 38, 1, true);
        } else if (sp.hit) {                                       // embedded in the enemy until the end, then it shards away
          const out = prog(t, end - 520, end - 150);
          spike(sp.to[0] + Math.cos(ang) * 2, sp.to[1] + Math.sin(ang) * 2, ang, 38 * (1 - out * 0.4), (1 - out) * fade, false);
          const ik = prog(t, sp.at + CC_FLY, sp.at + CC_FLY + 380);
          const rr = 5 + ease.out(ik) * 26; g.ring(sp.to[0], sp.to[1], rr, D.glow, 1 - ik, rr * 0.8, 2); g.star(sp.to[0], sp.to[1], 3, PAL.white, 1 - ik);
          sparks(g, sp.to[0], sp.to[1], ik, 50 + i, 14, 30, [D.pale, D.hi, PAL.white]);
        } else {                                                   // whiff: it flies on and breaks on the ground
          const ik = prog(t, sp.at + CC_FLY, sp.at + CC_FLY + 400);
          if (ik < 1) { spike(sp.to[0] + dx * 0.4 * ik, Math.min(e.feet + 6, sp.to[1] + dy * 0.4 * ik + ik * 20), ang, 38, 1 - ik, false); sparks(g, sp.to[0], e.feet, ik, 90 + i, 8, 20, [D.mid, D.pale]); }
        }
      }
    });
  }
};

// ---------------------------------------------------------------------------------------------
export const TYSON_ANIMS = {
  oblivion_oratorio: oratorio,
  dire_dissonance: dissonance,
  final_fugato: fugato,
  sombre_syncopation: syncopation,
  crisis_chaconne: chaconne
};

// ---- Auras ----
export const TYSON_AURAS = [
  {   // Dire Dissonance: a loop of cracked chains hangs around the enemy while its Def and Sp.Def are down by two.
    id: 'tyson-chains', side: 'enemy', active: b => modVal(b, 'defense') <= -2 && modVal(b, 'specialDefense') <= -2,
    draw(g, t, box) {
      const c = { sx: 0, sy: 0, th: t * 0.0004 };
      const pts = [];
      for (let i = 0; i < 30; i++) {
        const an = c.th + (i / 30) * 6.283, rx = box.w * 0.55 + 5, ry = box.h * 0.5 + 3;
        pts.push([box.x + Math.cos(an) * rx, box.y + Math.sin(an) * ry]);
      }
      drawChain(g, pts, 0.8, true, 0);
      g.star(box.x + Math.cos(c.th * 3) * (box.w * 0.55 + 5), box.y + Math.sin(c.th * 3) * (box.h * 0.5 + 3), 1, D.glow, 0.8);
    }
  },
  {   // Sombre Syncopation: a dim shadow pools at its feet and grey-green motes sink off it while its attack stats are down.
    id: 'tyson-dim', side: 'enemy', active: b => modVal(b, 'attack') <= -2 && modVal(b, 'specialAttack') <= -2,
    draw(g, t, box) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.003);
      g.disc(box.x, box.feet, box.w * 0.55, D.void, 0.35 + 0.2 * pulse, 5);
      g.ring(box.x, box.feet, box.w * 0.6 + pulse * 3, D.grey, 0.5, 6);
      const r = rng(12);
      for (let i = 0; i < 9; i++) {
        const ph = (t * 0.0004 + r()) % 1, x = box.x + (r() - 0.5) * box.w;
        g.px(x, box.top + 6 + ph * box.h * 0.9, i % 2 ? D.grey : D.mid, (1 - ph) * 0.8, 2);
        if (i % 3 === 0) { g.rect(x - 2, box.top + ph * box.h * 0.9 - 4, 5, 1, D.grey, (1 - ph) * 0.7); g.rect(x - 1, box.top + ph * box.h * 0.9 - 3, 3, 1, D.grey, (1 - ph) * 0.7); g.px(x, box.top + ph * box.h * 0.9 - 2, D.grey, (1 - ph) * 0.7); }
      }
    }
  }
];
