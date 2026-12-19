// mapTargetGame.js: Nicholas's target shooting mini game (NicholasMiniGame). Classic script, loaded before mapMiniGames.js.
//
// Rules: a run has TG.SHOTS shots and TG.TARGETS targets. Targets fall from the top, at most
// TG.MAX_ON_SCREEN at a time, and sway side to side. Every click on the field spends a shot. A click
// within BULLSEYE_R of a target's centre is a bullseye (the target shatters and is removed). A click
// within HIT_R is a ring hit (the target cracks and falls twice as fast). Anything else is a miss.
// Win with TG.REQUIRED bullseyes. The run ends early when the shots run out or when every target is
// gone. The bullseye count is saved to gameState.miniGameScores.nicholas.
//
// Speed: each character's battle speed sets the fall factor, (REF_SPEED / speed)^EXPONENT clamped to
// [MIN_FACTOR, MAX_FACTOR]. Fall speed (px/s) = min(MAX_FALL, BASE_FALL * factor). Sway amplitude (px)
// = min(MAX_SWAY, SWAY_PER_FACTOR * (factor - 1)), floored at 0. Faster characters fall more slowly.
// Alexis (speed 306) is the reference with factor 1.
//
// Art: all pixel art is built from whole-pixel rects (no smoothing, no arcs). The target sprite and its
// cracked variant are built once into offscreen canvases.
//
// Files: this file (game logic and rendering); map/mapInteractions.js (routes canvas clicks to
// handleClick); gameMiniGames.js (starts the game with the character's speed from
// battle/battleCombatData.js); css/switch-base.css (hides the cursor on the aim canvas).

const TG = {
  SHOTS: 5,            // shots per run; every click on the field spends one
  REQUIRED: 5,         // bullseyes needed to win (every one of the 5 shots)
  TARGETS: 7,          // targets per run
  MAX_ON_SCREEN: 2,
  SPAWN_GAP_MS: 1100,  // at least this long between spawns
  REF_SPEED: 306,      // Alexis's speed: the fall factor is 1 for her
  EXPONENT: 4,
  MIN_FACTOR: 0.5,
  MAX_FACTOR: 10,
  BASE_FALL: 70,       // px/s at factor 1
  MAX_FALL: 600,       // px/s cap
  SWAY_PER_FACTOR: 14, // px of side-to-side sway per factor above 1
  MAX_SWAY: 40,        // px
  SWAY_HZ: 1.4,
  SCALE: 4,            // one art pixel = 4 canvas px
  GRID: 16,            // the target sprite is 16x16 art pixels (64 canvas px)
  BULLSEYE_R: 12,      // canvas px from the centre: a bullseye
  HIT_R: 32,           // canvas px: a ring hit (not a bullseye)
  INTRO_MS: 1800,      // banner + READY/GO before the first target; clicks do nothing then
  OUTRO_MS: 1400       // result banner before onComplete
};

// Fall factor for a character's battle speed: (REF_SPEED / speed)^EXPONENT, clamped to [MIN_FACTOR, MAX_FACTOR].
function targetFallFactor(speed) {
  const raw = Math.pow(TG.REF_SPEED / speed, TG.EXPONENT);
  return Math.min(TG.MAX_FACTOR, Math.max(TG.MIN_FACTOR, raw));
}

window.targetFallFactor = targetFallFactor;
window.TARGET_GAME = TG;

const TG_COLORS = {
  outline: '#1a1024',
  red: '#d8343a',
  redShade: '#9c1f2a',
  white: '#f2ecff',
  whiteShade: '#b9aecf',
  gold: '#e8b64c',
  goldShade: '#a8781f',
  highlight: '#ffffff',
  wood: '#7a4a2a',
  muted: '#8a8396',
  spent: '#3a3448',
  plate: 'rgba(18, 16, 28, 0.95)',
  dim: 'rgba(11, 9, 20, 0.88)'
};
const TG_FONT_SMALL = '10px "Press Start 2P", monospace';
const TG_FONT_BIG = '16px "Press Start 2P", monospace';
const TG_OUTLINE_OFFSETS = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]];
const TG_CRACK = [[8, 1], [8, 2], [7, 3], [7, 4], [8, 5], [9, 6], [9, 7], [8, 8], [7, 9], [7, 10], [8, 11], [9, 12], [9, 13], [8, 14]];
const TG_SHARD_COLORS = ['#e8b64c', '#f2ecff', '#d8343a', '#1a1024'];

// Offscreen sprites, built on first use: { normal, cracked }.
let TG_SPRITES = null;

function buildTargetSprites() {
  if (TG_SPRITES) return TG_SPRITES;
  const N = TG.GRID;
  const C = TG_COLORS;
  const grid = [];
  for (let j = 0; j < N; j++) {
    grid.push([]);
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(i + 0.5 - 8, j + 0.5 - 8);
      let color = null;
      let shade = null;
      if (d <= 3) { color = C.gold; shade = C.goldShade; }
      else if (d <= 5) { color = C.white; shade = C.whiteShade; }
      else if (d <= 7) { color = C.red; shade = C.redShade; }
      else if (d <= 8) { color = C.outline; }
      if (color && color !== C.outline && (i + j) >= 19) color = shade;
      grid[j].push(color);
    }
  }
  for (const [i, j] of [[5, 4], [4, 5]]) {
    if (grid[j][i] && grid[j][i] !== C.outline) grid[j][i] = C.highlight;
  }

  const normal = document.createElement('canvas');
  normal.width = N;
  normal.height = N;
  const nctx = normal.getContext('2d');
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (!grid[j][i]) continue;
      nctx.fillStyle = grid[j][i];
      nctx.fillRect(i, j, 1, 1);
    }
  }

  const cracked = document.createElement('canvas');
  cracked.width = N;
  cracked.height = N;
  const cctx = cracked.getContext('2d');
  cctx.drawImage(normal, 0, 0);
  cctx.fillStyle = C.outline;
  for (const [x, y] of TG_CRACK) cctx.fillRect(x, y, 1, 1);

  TG_SPRITES = { normal, cracked };
  return TG_SPRITES;
}

class NicholasMiniGame {
  constructor(canvas, ctx, gameState, onComplete) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.gameState = gameState;
    this.onComplete = onComplete;

    this.active = false;
    this.phase = 'idle';   // 'intro' | 'play' | 'outro'
    this.phaseStart = 0;
    this.lastTime = 0;
    this.result = null;    // 'win' | 'shots' | 'targets'

    this.characterId = null;
    this.speed = 0;
    this.factor = 1;
    this.fallSpeed = 0;
    this.sway = 0;

    this.targets = [];
    this.effects = [];
    this.pointer = null;
    this.lastSpawnTime = 0;
    this.totalTargetsSpawned = 0;
    this.shotsLeft = TG.SHOTS;
    this.bullseyeHits = 0;
    this.ringHits = 0;
    this.score = 0;

    this.closeButton = {
      x: this.canvas.width - 80,
      y: 10,
      size: 30
    };

    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.pointer = {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };
    this.onMouseLeave = () => {
      this.pointer = null;
    };
  }

  start(characterId, speed) {
    this.characterId = characterId || 'opal';
    this.speed = speed;
    this.factor = targetFallFactor(speed);
    this.fallSpeed = Math.min(TG.MAX_FALL, TG.BASE_FALL * this.factor);
    this.sway = Math.min(TG.MAX_SWAY, Math.max(0, TG.SWAY_PER_FACTOR * (this.factor - 1)));

    const now = performance.now();
    this.active = true;
    this.phase = 'intro';
    this.phaseStart = now;
    this.lastTime = now;
    this.result = null;
    this.shotsLeft = TG.SHOTS;
    this.bullseyeHits = 0;
    this.ringHits = 0;
    this.score = 0;
    this.targets = [];
    this.effects = [];
    this.totalTargetsSpawned = 0;
    this.lastSpawnTime = 0;
    this.pointer = null;

    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mouseleave', this.onMouseLeave);
    this.canvas.classList.add('tg-aim');
  }

  stop() {
    this.active = false;
    this.targets = [];
    this.effects = [];
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.classList.remove('tg-aim');
  }

  update() {
    if (!this.active) return;

    const now = performance.now();
    const dt = Math.min(50, now - this.lastTime) / 1000;
    this.lastTime = now;

    this.effects = this.effects.filter(e => now - e.start < e.life);

    if (this.phase === 'intro' && now - this.phaseStart >= TG.INTRO_MS) {
      this.phase = 'play';
      this.lastSpawnTime = now - TG.SPAWN_GAP_MS; // one spawns at once
    }

    if (this.phase === 'play') {
      const live = this.targets.filter(t => t.hit === null).length;
      if (now - this.lastSpawnTime >= TG.SPAWN_GAP_MS &&
          live < TG.MAX_ON_SCREEN &&
          this.totalTargetsSpawned < TG.TARGETS) {
        this.spawnTarget(now);
        this.lastSpawnTime = now;
      }
    }

    // Targets keep falling in every phase.
    for (const t of this.targets) {
      t.y += this.fallSpeed * (t.hit === 'ring' ? 2 : 1) * dt;
      t.x = t.baseX + this.sway * Math.sin(2 * Math.PI * TG.SWAY_HZ * (now - t.born) / 1000 + t.phase0);
    }
    const half = TG.GRID * TG.SCALE / 2;
    this.targets = this.targets.filter(t => t.y - half <= this.canvas.height);

    if (this.phase === 'play') {
      let result = null;
      if (this.bullseyeHits >= TG.REQUIRED) result = 'win';
      else if (this.shotsLeft === 0) result = 'shots';
      else if (this.totalTargetsSpawned === TG.TARGETS && this.targets.length === 0) result = 'targets';
      if (result) {
        this.result = result;
        this.phase = 'outro';
        this.phaseStart = now;
      }
    } else if (this.phase === 'outro' && now - this.phaseStart >= TG.OUTRO_MS) {
      if (!this.gameState.miniGameScores) {
        this.gameState.miniGameScores = {};
      }
      this.gameState.miniGameScores.nicholas = this.bullseyeHits;
      const success = this.result === 'win';
      this.stop();
      if (this.onComplete) {
        this.onComplete(success);
      }
    }
  }

  spawnTarget(now) {
    this.targets.push({
      baseX: 80 + Math.random() * 480,
      x: 0,
      y: -40,
      phase0: Math.random() * Math.PI * 2,
      born: now,
      hit: null
    });
    this.totalTargetsSpawned++;
  }

  addEffect(effect) {
    this.effects.push(effect);
  }

  handleClick(x, y) {
    if (!this.active) return false;

    const close = this.closeButton;
    if (x >= close.x && x <= close.x + close.size && y >= close.y && y <= close.y + close.size) {
      this.stop();
      if (this.onComplete) {
        this.onComplete(false);
      }
      return true;
    }

    if (this.phase !== 'play' || this.shotsLeft === 0) return true;

    const now = performance.now();
    this.shotsLeft -= 1;

    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.hit !== null) continue;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }

    if (best && bestDist <= TG.BULLSEYE_R) {
      this.bullseyeHits++;
      this.score += 100;
      this.targets = this.targets.filter(t => t !== best);
      this.addEffect({ type: 'shards', x: best.x, y: best.y, start: now, life: 600, parts: this.makeShards() });
      this.addEffect({ type: 'text', x: best.x, y: best.y, start: now, life: 700, text: 'BULLSEYE!', color: TG_COLORS.gold });
    } else if (best && bestDist <= TG.HIT_R) {
      this.ringHits++;
      this.score += 50;
      best.hit = 'ring';
      this.addEffect({ type: 'text', x: best.x, y: best.y, start: now, life: 700, text: 'HIT', color: TG_COLORS.white });
    } else {
      this.addEffect({ type: 'puff', x, y, start: now, life: 300 });
      this.addEffect({ type: 'text', x, y, start: now, life: 700, text: 'MISS', color: TG_COLORS.muted });
    }

    this.addEffect({ type: 'shot', x, y, start: now, life: 120 });
    return true;
  }

  makeShards() {
    const parts = [];
    for (let k = 0; k < 8; k++) {
      parts.push({
        vx: -160 + Math.random() * 320,
        vy: -220 + Math.random() * 160,
        color: TG_SHARD_COLORS[k % TG_SHARD_COLORS.length]
      });
    }
    return parts;
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  render() {
    if (!this.active) return;

    const ctx = this.ctx;
    const now = performance.now();
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = TG_COLORS.dim;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawSpeedLines(now);
    this.drawTargets();
    for (const e of this.effects) this.drawEffect(e, now);
    this.drawHud();
    this.drawBanners(now);

    if (this.pointer && this.phase !== 'outro') {
      this.drawCross(Math.round(this.pointer.x), Math.round(this.pointer.y), TG_COLORS.gold, 12);
    }

    ctx.restore();
  }

  fillPx(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  // Pixel crosshair: arms 4 px thick, `arm` px long, 6 px gap at the centre, 4x4 centre dot, 1 px outline.
  drawCross(cx, cy, color, arm) {
    const g = 3;
    const parts = [
      [cx - g - arm, cy - 2, arm, 4],
      [cx + g, cy - 2, arm, 4],
      [cx - 2, cy - g - arm, 4, arm],
      [cx - 2, cy + g, 4, arm],
      [cx - 2, cy - 2, 4, 4]
    ];
    for (const [x, y, w, h] of parts) this.fillPx(x - 1, y - 1, w + 2, h + 2, TG_COLORS.outline);
    for (const [x, y, w, h] of parts) this.fillPx(x, y, w, h, color);
  }

  drawOutlinedText(text, x, y, color, font) {
    const ctx = this.ctx;
    const cx = Math.round(x);
    const cy = Math.round(y);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TG_COLORS.outline;
    for (const [dx, dy] of TG_OUTLINE_OFFSETS) ctx.fillText(text, cx + dx, cy + dy);
    ctx.fillStyle = color;
    ctx.fillText(text, cx, cy);
  }

  drawSpeedLines(now) {
    if (this.factor < 2) return;
    const ctx = this.ctx;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    for (const t of this.targets) {
      const cx = Math.round(t.x);
      const cy = Math.round(t.y);
      const offsets = [-16, 0, 16];
      for (let k = 0; k < 3; k++) {
        const len = 4 + Math.floor((now / 90 + k * 3) % 5);            // 4 to 8 px
        const top = cy - 56 + Math.floor((now / 40 + k * 5) % 17);     // 40 to 56 px above the centre
        ctx.fillRect(cx + offsets[k] - 2, top, 4, len);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawTargets() {
    const sprites = buildTargetSprites();
    const size = TG.GRID * TG.SCALE;
    const half = size / 2;
    for (const t of this.targets) {
      const sprite = t.hit === 'ring' ? sprites.cracked : sprites.normal;
      this.ctx.drawImage(sprite, Math.round(t.x - half), Math.round(t.y - half), size, size);
    }
  }

  drawEffect(e, now) {
    const age = now - e.start;
    const ctx = this.ctx;
    if (e.type === 'shards') {
      const t = age / 1000;
      for (const p of e.parts) {
        const x = Math.round(e.x + p.vx * t) - 2;
        const y = Math.round(e.y + p.vy * t + 0.5 * 600 * t * t) - 2;
        this.fillPx(x, y, 4, 4, p.color);
      }
    } else if (e.type === 'puff') {
      const ox = Math.round(e.x);
      const oy = Math.round(e.y);
      let cells;
      if (age < 100) cells = [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]];
      else if (age < 200) cells = [[-4, -4], [4, -4], [-4, 4], [4, 4]];
      else cells = [[-8, -8], [8, -8], [-8, 8], [8, 8]];
      for (const [dx, dy] of cells) this.fillPx(ox + dx - 2, oy + dy - 2, 4, 4, TG_COLORS.muted);
    } else if (e.type === 'shot') {
      this.drawCross(Math.round(e.x), Math.round(e.y), TG_COLORS.white, 16);
    } else if (e.type === 'text') {
      if (age >= e.life - 200 && Math.floor(age / 80) % 2 === 1) return; // blink out
      const y = e.y - 40 - Math.floor(age / 40);                         // stepped rise
      this.drawOutlinedText(e.text, e.x, y, e.color, TG_FONT_SMALL);
    }
    ctx.globalAlpha = 1;
  }

  drawBullet(x, y, spent) {
    this.fillPx(x - 1, y - 1, 8, 14, TG_COLORS.outline);
    this.fillPx(x, y, 6, 4, spent ? TG_COLORS.spent : TG_COLORS.gold);
    this.fillPx(x, y + 4, 6, 8, spent ? TG_COLORS.spent : TG_COLORS.goldShade);
  }

  drawHud() {
    const ctx = this.ctx;
    const C = TG_COLORS;
    const W = this.canvas.width;
    const plateX = (W - 300) / 2;

    this.fillPx(plateX, 8, 300, 44, C.plate);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(plateX + 1, 9, 298, 42);

    ctx.fillStyle = C.white;
    ctx.font = TG_FONT_SMALL;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BULLSEYES ${this.bullseyeHits}/${TG.REQUIRED}`, W / 2, 22);

    const groupLeft = W / 2 - (40 + 6) / 2;
    for (let k = 0; k < TG.SHOTS; k++) {
      this.drawBullet(groupLeft + k * 10, 35, k >= this.shotsLeft);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.muted;
    const name = (this.characterId || '').toUpperCase();
    ctx.fillText(`${name} SPD ${this.speed}  FALL x${this.factor.toFixed(1)}`, 12, 468);

    const close = this.closeButton;
    this.fillPx(close.x, close.y, close.size, close.size, C.plate);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(close.x + 1, close.y + 1, close.size - 2, close.size - 2);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(close.x + 8, close.y + 8);
    ctx.lineTo(close.x + close.size - 8, close.y + close.size - 8);
    ctx.moveTo(close.x + close.size - 8, close.y + 8);
    ctx.lineTo(close.x + 8, close.y + close.size - 8);
    ctx.stroke();
  }

  drawBanners(now) {
    const W = this.canvas.width / 2;
    if (this.phase === 'intro') {
      this.drawOutlinedText(`${TG.SHOTS} SHOTS - HIT ${TG.REQUIRED} BULLSEYES`, W, 220, TG_COLORS.white, TG_FONT_SMALL);
      if (now - this.phaseStart < 1000) {
        this.drawOutlinedText('READY', W, 250, TG_COLORS.white, TG_FONT_BIG);
      } else {
        this.drawOutlinedText('GO!', W, 250, TG_COLORS.gold, TG_FONT_BIG);
      }
    } else if (this.phase === 'outro') {
      if (this.result === 'win') {
        this.drawOutlinedText('CLEAR!', W, 230, TG_COLORS.gold, TG_FONT_BIG);
      } else if (this.result === 'shots') {
        this.drawOutlinedText('OUT OF SHOTS', W, 230, TG_COLORS.red, TG_FONT_BIG);
      } else if (this.result === 'targets') {
        this.drawOutlinedText('NO TARGETS LEFT', W, 230, TG_COLORS.red, TG_FONT_BIG);
      }
    }
  }
}
