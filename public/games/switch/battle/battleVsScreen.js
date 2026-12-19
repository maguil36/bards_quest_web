// battleVsScreen.js: the Pokemon-style VS screen played before a boss battle, then a hard cut into the strife intro
// (battleAnimations.js). It is about 2.4 s on a virtual clock. A fresh key press or a click runs the rest at VS_FAST_SPEED.
// A canvas draws the two halves, the speed lines, the particles and the seam; the DOM holds the sprites, the names, the
// VS mark and the white flashes. Styles are in css/switch-battle-vs.css.
import { CHARACTER_STATS, ENEMY_DISPLAY_NAMES } from './battleCombatData.js';
import { getCharacterPalette } from '../constants.js';

export const BOSS_IDS = ['dd', 'cd', 'hb', 'ss'];
// The accent colour of each boss's half (the glow and the speed lines).
const BOSS_ACCENT = { dd: '#3fd8ff', cd: '#ffb020', hb: '#7dff4a', ss: '#ff3a5c' };
const VS_FAST_SPEED = 3.5;
const END_MS = 2440;
const SPLIT_MS = 350;        // the halves finish moving apart
const SLAM_START = 350;      // the sprites start to slide in
const SLAM_MS = 550;
const MARK_START = 900;      // the VS mark slams in
const MARK_MS = 120;
const BURST_AT = 1020;       // the mark lands: shake, white flash and a burst of fragments
const SHAKE_MS = 320;
// White flashes: [start, length, peak alpha, 'fade' or 'hard'].
const FLASHES = [
  [0, 120, 1, 'fade'],
  [BURST_AT, 220, 0.9, 'fade'],
  [2200, 60, 1, 'hard'],
  [2290, 60, 1, 'hard'],
  [2380, 60, 1, 'hard'],
];

// The boss to show when a fight has several enemies: the highest level, then the most max HP.
export function strongestBoss(enemies) {
  const bosses = (enemies || []).filter(e => e && BOSS_IDS.includes(e.id));
  if (!bosses.length) return null;
  const rank = e => [CHARACTER_STATS[e.id]?.level || 0, e.maxHp ?? e.maxHP ?? 0];
  return bosses.reduce((best, e) => {
    const a = rank(e);
    const b = rank(best);
    return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]) ? e : best;
  });
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);
// Overshoots past 1 and settles: the slam.
const easeOutBack = (p) => {
  const c = 1.45;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const rnd = (a, b) => a + Math.random() * (b - a);

// A hex colour times k (0 to 1).
function shade(hex, k) {
  const v = parseInt(hex.slice(1), 16);
  const ch = (s) => Math.round(((v >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// The player's half: the palette colour, or its bright colour when the background is black (Opal).
function playerBase(playerId) {
  const pal = getCharacterPalette(playerId);
  const dark = (hex) => parseInt(hex.slice(1), 16) < 0x202020;
  return dark(pal.bg) ? pal.fg : pal.bg;
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function makeSprite(side, id) {
  const wrap = makeEl('div', `vs-sprite vs-sprite-${side}`);
  const img = makeEl('img', 'vs-img');
  img.src = `/games/switch/images/battleUI/battle_sprites/${id}_idle_0.png`;
  img.alt = '';
  wrap.appendChild(img);
  return wrap;
}

// Starts the VS screen. playerId / playerName: the player's character. boss: the enemy battler (id, maxHp).
// startIntro() runs once the screen ends (the caller starts the strife intro then). Returns { cancel() }.
export function startBossVsScreen({ playerId, playerName, boss, enemyName, startIntro }) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const accent = BOSS_ACCENT[boss.id] || '#ff3a5c';
  const base = playerBase(playerId);
  const bossName = enemyName || ENEMY_DISPLAY_NAMES[boss.id] || boss.id;

  const root = makeEl('div', 'vs-root');
  const stage = makeEl('div', 'vs-stage');
  const canvas = makeEl('canvas', 'vs-canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const playerSprite = makeSprite('player', playerId);
  const bossSprite = makeSprite('boss', boss.id);
  const playerLabel = makeEl('div', 'vs-name vs-name-player', playerName || playerId);
  const bossLabel = makeEl('div', 'vs-name vs-name-boss', bossName);
  const mark = makeEl('div', 'vs-mark', 'VS');
  const flash = makeEl('div', 'vs-flash');
  stage.append(canvas, playerSprite, bossSprite, playerLabel, bossLabel, mark);
  root.append(stage, flash);
  document.body.appendChild(root);

  // The seam runs from A (left) to B (right), rising to the right: the player is below it, the boss above it.
  const A = { x: 0, y: H * 0.62 };
  const B = { x: W, y: H * 0.38 };
  const sx = B.x - A.x;
  const sy = B.y - A.y;
  const sLen = Math.hypot(sx, sy);
  const seamDir = { x: sx / sLen, y: sy / sLen };
  const up = { x: sy / sLen, y: -sx / sLen };   // unit normal, pointing at the boss side

  // Speed lines: each half has its own band; the player's race left, the boss's race right.
  const lines = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 'boss' : 'player';
    lines.push({
      side,
      y: side === 'player' ? rnd(H * 0.45, H) : rnd(0, H * 0.6),
      x0: rnd(-200, W),
      len: rnd(90, 280),
      speed: rnd(500, 1000) * (side === 'player' ? -1 : 1),
      phase: Math.floor(rnd(0, 2)),
      thick: rnd(0, 1) < 0.3 ? 3 : 2,
    });
  }
  const particles = [];
  let spawnAcc = 0;
  let burst = false;

  const spawnSeam = () => {
    const s = Math.random();
    const off = rnd(-30, 30);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const v = rnd(300, 700) * dir;
    particles.push({
      x: A.x + sx * s + up.x * off, y: A.y + sy * s + up.y * off,
      vx: seamDir.x * v + up.x * rnd(-80, 80), vy: seamDir.y * v + up.y * rnd(-80, 80),
      life: rnd(300, 700), max: 700, size: Math.random() < 0.5 ? 3 : 4,
      col: Math.random() < 0.6 ? '#ffffff' : accent,
    });
  };
  const spawnBurst = () => {
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rnd(250, 900);
      particles.push({
        x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: rnd(400, 700), max: 700, size: Math.random() < 0.5 ? 5 : 7,
        col: Math.random() < 0.6 ? '#ffffff' : accent,
      });
    }
  };

  const halfPaths = (d) => {
    const pAp = new Path2D();
    pAp.moveTo(A.x - up.x * d, A.y - up.y * d);
    pAp.lineTo(B.x - up.x * d, B.y - up.y * d);
    pAp.lineTo(W, H);
    pAp.lineTo(0, H);
    pAp.closePath();
    const bP = new Path2D();
    bP.moveTo(0, 0);
    bP.lineTo(W, 0);
    bP.lineTo(B.x + up.x * d, B.y + up.y * d);
    bP.lineTo(A.x + up.x * d, A.y + up.y * d);
    bP.closePath();
    return { player: pAp, boss: bP };
  };

  const drawHalves = (paths) => {
    // Player: the character's colour, darkened, with a subtle stripe pattern.
    ctx.save();
    ctx.clip(paths.player);
    const pg = ctx.createLinearGradient(0, 0, 0, H);
    pg.addColorStop(0, shade(base, 0.55));
    pg.addColorStop(1, shade(base, 0.2));
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // Boss: Derse purple and black, with the boss's accent glow in the upper right.
    ctx.save();
    ctx.clip(paths.boss);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2b0d40');
    bg.addColorStop(1, '#070009');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.8, H * 0.2, 0, W * 0.8, H * 0.2, W * 0.55);
    glow.addColorStop(0, accent + '55');
    glow.addColorStop(1, accent + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  const drawStripes = (path, color) => {
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let x = -H; x < W + H; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + H * 0.4, H);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawLines = (t, paths) => {
    const loop = W + 400;
    for (const ln of lines) {
      ctx.save();
      ctx.clip(paths[ln.side]);
      const x = (((ln.x0 + ln.speed * (t / 1000)) % loop) + loop) % loop - 200;
      const on = (Math.floor(t / 90) + ln.phase) % 2 === 0;
      ctx.globalAlpha = on ? 0.95 : 0.25;
      ctx.fillStyle = ln.side === 'player' ? '#ffffff' : accent;
      ctx.fillRect(x, ln.y, ln.len, ln.thick);
      ctx.restore();
    }
  };

  const drawSeam = (t) => {
    if (t < SLAM_START) return;
    const a = Math.random() > 0.5 ? 1 : 0.35;
    ctx.save();
    ctx.globalAlpha = 0.3 * a;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  };

  const drawParticles = () => {
    for (const p of particles) {
      ctx.globalAlpha = clamp01(p.life / p.max) * 0.95;
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  };

  const updateParticles = (dt) => {
    for (const p of particles) {
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.life -= dt;
    }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
  };

  const flashAlpha = (t) => {
    let a = 0;
    for (const [s, len, peak, kind] of FLASHES) {
      if (t < s || t >= s + len) continue;
      a = Math.max(a, kind === 'hard' ? peak : peak * (1 - (t - s) / len));
    }
    return a;
  };

  const drawSprites = (t) => {
    const slam = easeOutBack(clamp01((t - SLAM_START) / SLAM_MS));
    const shown = t >= SLAM_START ? 1 : 0;
    playerSprite.style.opacity = shown;
    bossSprite.style.opacity = shown;
    playerSprite.style.transform = `translateX(${((1 - slam) * -W * 0.55).toFixed(1)}px)`;
    bossSprite.style.transform = `translateX(${((1 - slam) * W * 0.55).toFixed(1)}px)`;
    const nameIn = clamp01((t - 520) / 200);
    playerLabel.style.opacity = nameIn;
    bossLabel.style.opacity = nameIn;
    playerLabel.style.transform = `translateX(${((1 - nameIn) * -30).toFixed(1)}px)`;
    bossLabel.style.transform = `translateX(${((1 - nameIn) * 30).toFixed(1)}px)`;
  };

  const drawMark = (t) => {
    let s = 1;
    if (t >= MARK_START) {
      const p = clamp01((t - MARK_START) / MARK_MS);
      s = 3 - 2 * easeOutCubic(p);
      mark.style.opacity = clamp01(p * 4);
      if (t >= BURST_AT) s = 1 + 0.035 * Math.sin((t - BURST_AT) / 70);
    } else {
      mark.style.opacity = 0;
    }
    mark.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
  };

  const drawShake = (t) => {
    if (t < BURST_AT || t >= BURST_AT + SHAKE_MS) {
      stage.style.transform = '';
      return;
    }
    const amp = 12 * (1 - (t - BURST_AT) / SHAKE_MS);
    stage.style.transform = `translate(${rnd(-amp, amp).toFixed(1)}px, ${rnd(-amp, amp).toFixed(1)}px)`;
  };

  // One frame at virtual time t (ms); dt is the virtual step since the last frame.
  const draw = (t, dt) => {
    if (!burst && t >= BURST_AT) {
      burst = true;
      spawnBurst();
    }
    const split = easeOutCubic(clamp01(t / SPLIT_MS));
    const d = (1 - split) * 48;
    const paths = halfPaths(d);

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    drawHalves(paths);
    drawStripes(paths.player, 'rgba(0,0,0,0.14)');
    drawStripes(paths.boss, 'rgba(150,70,210,0.10)');
    drawLines(t, paths);
    drawSeam(t);

    if (t >= 150) {
      spawnAcc += dt * 0.08;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        spawnSeam();
      }
    }
    updateParticles(dt);
    drawParticles();

    drawSprites(t);
    drawMark(t);
    drawShake(t);
    const f = flashAlpha(t);
    flash.style.opacity = f.toFixed(3);
  };

  let speed = 1;
  let vt = 0;
  let last = performance.now();
  const startedAt = last;
  let raf = 0;
  let stopped = false;

  // A fresh key press or a click speeds the rest up. Auto-repeat and events from before the screen opened don't count.
  const onKey = (e) => {
    if (e.repeat) return;
    if (e.timeStamp && e.timeStamp < startedAt) return;
    speed = VS_FAST_SPEED;
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onKey);

  const removeListeners = () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onKey);
  };

  // The VS screen ends on black, and the black stays until the strife intro's own black is up (battleAnimations.js).
  const finish = () => {
    stopped = true;
    removeListeners();
    root.classList.add('vs-cover');
    startIntro();
    const waitForIntro = (guard) => {
      if (document.getElementById('blackBackground') || guard <= 0) {
        root.remove();
        return;
      }
      requestAnimationFrame(() => waitForIntro(guard - 1));
    };
    waitForIntro(90);
  };

  const frame = (now) => {
    if (stopped) return;
    const real = Math.min(64, now - last);
    last = now;
    const dt = real * speed;
    vt += dt;
    draw(Math.min(vt, END_MS), dt);
    if (vt >= END_MS) {
      finish();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  draw(0, 0);
  raf = requestAnimationFrame(frame);

  return {
    cancel() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      removeListeners();
      root.remove();
    },
  };
}
