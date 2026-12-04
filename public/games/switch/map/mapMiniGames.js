// mapMiniGames.js: classic script with Nicholas's click game (NicholasMiniGame) and the logic puzzle (LogicPuzzleMiniGame).
class NicholasMiniGame {
  constructor(canvas, ctx, gameState, onComplete) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.gameState = gameState;
    this.onComplete = onComplete;

    this.active = false;
    this.targets = [];
    this.score = 0;
    this.baseTargetSpeed = 3;
    this.targetSpeed = 3;
    this.targetLifetime = 3000;
    this.lastSpawnTime = 0;
    this.spawnInterval = 1500;
    this.maxTargets = 3;
    this.requiredHits = 5;
    this.bullseyeHits = 0;
    this.totalTargetsSpawned = 0;
    this.maxTotalTargets = 5;
    this.closeButton = {
      x: this.canvas.width - 80,
      y: 10,
      size: 30
    };
    this.currentCharacterId = null;
    this.allowFullTargetHit = false;
  }

  start() {
    this.active = true;
    this.score = 0;
    this.bullseyeHits = 0;
    this.targets = [];
    this.totalTargetsSpawned = 0;
    this.lastSpawnTime = Date.now();

    this.currentCharacterId = this.gameState.getCurrentCharacter()?.id || 'opal';

    const speedMultipliers = {
      opal: 1.0,
      austine: 1.0,
      isabela: 1.0,
      chloe: 1.25,
      tyson: 1.25,
      alexis: 0.75,
      nicholas: 0.5
    };

    const multiplier = speedMultipliers[this.currentCharacterId] || 1.0;
    this.targetSpeed = this.baseTargetSpeed * multiplier;

    this.allowFullTargetHit = (this.currentCharacterId === 'nicholas');
  }

  stop() {
    this.active = false;
    this.targets = [];
  }

  update() {
    if (!this.active) return;

    const now = Date.now();

    if (now - this.lastSpawnTime > this.spawnInterval &&
        this.targets.length < this.maxTargets &&
        this.totalTargetsSpawned < this.maxTotalTargets) {
      this.spawnTarget();
      this.lastSpawnTime = now;
    }

    this.targets = this.targets.filter(target => {
      target.y += this.targetSpeed;
      target.age = now - target.spawnTime;

      if (target.age > this.targetLifetime || target.y > this.canvas.height) {
        return false;
      }
      return true;
    });

    if (this.totalTargetsSpawned >= this.maxTotalTargets && this.targets.length === 0) {
      this.gameState.miniGameScores.nicholas = this.bullseyeHits;
      const success = this.bullseyeHits >= this.requiredHits;
      this.stop();
      if (this.onComplete) {
        this.onComplete(success);
      }
    }
  }

  spawnTarget() {
    const target = {
      x: Math.random() * (this.canvas.width - 80) + 40,
      y: -60,
      radius: 30,
      spawnTime: Date.now(),
      age: 0,
      hit: false
    };
    this.targets.push(target);
    this.totalTargetsSpawned++;
  }

  handleClick(mouseX, mouseY) {
    if (!this.active) return false;

    if (mouseX >= this.closeButton.x && mouseX <= this.closeButton.x + this.closeButton.size &&
        mouseY >= this.closeButton.y && mouseY <= this.closeButton.y + this.closeButton.size) {
      this.stop();
      if (this.onComplete) {
        this.onComplete(false);
      }
      return true;
    }

    for (let i = this.targets.length - 1; i >= 0; i--) {
      const target = this.targets[i];
      if (target.hit) continue;

      const dx = mouseX - target.x;
      const dy = mouseY - target.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < 10) {
        target.hit = true;
        this.bullseyeHits++;
        this.score += 100;
        return true;
      } else if (distance < target.radius) {
        target.hit = true;
        this.score += 50;
        return true;
      }
    }
    return false;
  }

  render() {
    if (!this.active) return;

    this.ctx.save();

    // Dim the map (and its floor label) behind the game, then a themed score plate.
    this.ctx.fillStyle = 'rgba(11, 9, 20, 0.88)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const plateW = 280;
    const plateX = (this.canvas.width - plateW) / 2;
    this.ctx.fillStyle = 'rgba(18, 16, 28, 0.95)';
    this.ctx.fillRect(plateX, 10, plateW, 34);
    this.ctx.strokeStyle = '#e8b64c';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(plateX + 1, 11, plateW - 2, 32);
    this.ctx.fillStyle = '#f2ecff';
    this.ctx.font = '10px "Press Start 2P", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`BULLSEYES ${this.bullseyeHits}/${this.requiredHits}`, this.canvas.width / 2, 28);
    this.ctx.textBaseline = 'alphabetic';

    for (const target of this.targets) {
      if (target.hit) continue;

      this.ctx.beginPath();
      this.ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = '#ff0000';
      this.ctx.fill();
      this.ctx.strokeStyle = '#000';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.arc(target.x, target.y, target.radius * 0.6, 0, Math.PI * 2);
      this.ctx.fillStyle = '#fff';
      this.ctx.fill();
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.arc(target.x, target.y, 10, 0, Math.PI * 2);
      this.ctx.fillStyle = '#ff0000';
      this.ctx.fill();
    }

    const close = this.closeButton;
    this.ctx.fillStyle = 'rgba(18, 16, 28, 0.95)';
    this.ctx.fillRect(close.x, close.y, close.size, close.size);
    this.ctx.strokeStyle = '#e8b64c';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(close.x + 1, close.y + 1, close.size - 2, close.size - 2);

    this.ctx.strokeStyle = '#e8b64c';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(close.x + 8, close.y + 8);
    this.ctx.lineTo(close.x + close.size - 8, close.y + close.size - 8);
    this.ctx.moveTo(close.x + close.size - 8, close.y + 8);
    this.ctx.lineTo(close.x + 8, close.y + close.size - 8);
    this.ctx.stroke();

    this.ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Logic puzzles: toggle boards (Lights-Out family).
// Every cell is a "move" that flips a pattern of cells. Moves commute and undo themselves, so a
// puzzle is a linear system over GF(2). Puzzles are generated by scrambling the target pattern
// with random valid moves, so they are always solvable; a GF(2) solver finds the optimal move
// count, and the turn limit is optimal + slack.
// ---------------------------------------------------------------------------
const LOGIC_PATTERNS = {
  plus:   { glyph: '+', cells: (r, c, n) => [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] },
  cross:  { glyph: '#', cells: (r, c, n) => {
    const out = [];
    for (let i = 0; i < n; i++) { out.push([r, i]); if (i !== r) out.push([i, c]); }
    return out;
  } },
  row:    { glyph: '-', cells: (r, c, n) => Array.from({ length: n }, (_, i) => [r, i]) },
  col:    { glyph: '|', cells: (r, c, n) => Array.from({ length: n }, (_, i) => [i, c]) },
  diag:   { glyph: 'x', cells: (r, c, n) => {
    const out = [];
    for (let d = -n; d <= n; d++) { out.push([r + d, c + d]); if (d !== 0) out.push([r + d, c - d]); }
    return out;
  } },
  block:  { glyph: 'o', cells: (r, c, n) => {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) out.push([r + dr, c + dc]);
    return out;
  } },
  knight: { glyph: 'L', cells: (r, c, n) => [[r, c], [r - 2, c - 1], [r - 2, c + 1], [r + 2, c - 1], [r + 2, c + 1],
                                               [r - 1, c - 2], [r - 1, c + 2], [r + 1, c - 2], [r + 1, c + 2]] }
};

// Difficulty per puzzle type. scramble = random moves applied to the target; minOpt = reject
// puzzles whose optimal solution is shorter; slack = spare moves above the optimum.
const LOGIC_PUZZLE_TYPES = {
  neighbor: { name: 'Plus Lock',   size: 5, scramble: 10, minOpt: 7, slack: 3, pool: ['plus'],
              rule: 'Each switch flips itself and the 4 beside it.' },
  rowcol:   { name: 'Cross Lock',  size: 5, scramble: 10, minOpt: 7, slack: 3, pool: ['cross'],
              rule: 'Each switch flips its whole row and column.' },
  diag:     { name: 'Saltire Lock', size: 5, scramble: 10, minOpt: 7, slack: 3, pool: ['diag'],
              rule: 'Each switch flips both diagonals through it.' },
  block:    { name: 'Block Lock',  size: 5, scramble: 10, minOpt: 7, slack: 3, pool: ['block'],
              rule: 'Each switch flips the 3x3 square around it.' },
  mixed:    { name: 'Chaos Lock',  size: 5, scramble: 11, minOpt: 8, slack: 3,
              pool: ['plus', 'cross', 'row', 'col', 'diag', 'block', 'knight'],
              rule: 'Every switch has its own pattern (shown on it).' }
};

class LogicPuzzleEngine {
  static config(type) {
    return LOGIC_PUZZLE_TYPES[type] || LOGIC_PUZZLE_TYPES.neighbor;
  }

  // Cells flipped by pressing (r, c), clipped to the board.
  static affected(patterns, n, r, c) {
    const seen = new Set();
    const out = [];
    for (const [rr, cc] of LOGIC_PATTERNS[patterns[r][c]].cells(r, c, n)) {
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const k = rr * n + cc;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push([rr, cc]);
    }
    return out;
  }

  static flip(grid, patterns, n, r, c) {
    for (const [rr, cc] of LogicPuzzleEngine.affected(patterns, n, r, c)) grid[rr][cc] = !grid[rr][cc];
  }

  // Minimum-move solution that turns `grid` into `target`, or null if impossible.
  // Returns an array of [r, c] (each cell at most once).
  static solve(grid, target, patterns, n) {
    const m = n * n;
    // rows[i] = bitmask of moves that flip cell i; rhs[i] = needs flipping
    const rows = new Array(m).fill(0);
    const rhs = new Array(m).fill(0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const mv = r * n + c;
      for (const [rr, cc] of LogicPuzzleEngine.affected(patterns, n, r, c)) rows[rr * n + cc] |= (1 << mv);
      rhs[r * n + c] = grid[r][c] !== target[r][c] ? 1 : 0;
    }
    const pivotOf = new Array(m).fill(-1); // column -> row index
    let rank = 0;
    for (let col = 0; col < m; col++) {
      let p = -1;
      for (let i = rank; i < m; i++) if ((rows[i] >> col) & 1) { p = i; break; }
      if (p < 0) continue;
      [rows[rank], rows[p]] = [rows[p], rows[rank]];
      [rhs[rank], rhs[p]] = [rhs[p], rhs[rank]];
      for (let i = 0; i < m; i++) {
        if (i !== rank && ((rows[i] >> col) & 1)) { rows[i] ^= rows[rank]; rhs[i] ^= rhs[rank]; }
      }
      pivotOf[col] = rank;
      rank++;
    }
    for (let i = rank; i < m; i++) if (rhs[i]) return null; // inconsistent
    // particular solution: free vars 0
    let part = 0;
    const free = [];
    for (let col = 0; col < m; col++) {
      if (pivotOf[col] >= 0) { if (rhs[pivotOf[col]]) part |= (1 << col); } else free.push(col);
    }
    // null-space basis vectors, one per free column
    const basis = free.map(f => {
      let v = 1 << f;
      for (let col = 0; col < m; col++) {
        if (pivotOf[col] >= 0 && ((rows[pivotOf[col]] >> f) & 1)) v |= (1 << col);
      }
      return v;
    });
    const pop = x => { let k = 0; while (x) { x &= x - 1; k++; } return k; };
    let best = part, bestW = pop(part);
    if (basis.length <= 18) {
      const total = 1 << basis.length;
      let cur = part;
      for (let g = 1; g < total; g++) { // gray-code walk over the null space
        const bit = 31 - Math.clz32(g & -g);
        cur ^= basis[bit];
        const w = pop(cur);
        if (w < bestW) { bestW = w; best = cur; }
      }
    }
    const moves = [];
    for (let mv = 0; mv < m; mv++) if ((best >> mv) & 1) moves.push([Math.floor(mv / n), mv % n]);
    return moves;
  }

  // Build a fresh, guaranteed-solvable puzzle.
  static generate(type, rand = Math.random) {
    const cfg = LogicPuzzleEngine.config(type);
    const n = cfg.size;
    let last = null;
    for (let attempt = 0; attempt < 300; attempt++) {
      const patterns = [];
      for (let r = 0; r < n; r++) {
        patterns[r] = [];
        for (let c = 0; c < n; c++) patterns[r][c] = cfg.pool[Math.floor(rand() * cfg.pool.length)];
      }
      const target = [];
      for (let r = 0; r < n; r++) {
        target[r] = [];
        for (let c = 0; c < n; c++) target[r][c] = rand() < 0.5;
      }
      const grid = target.map(row => row.slice());
      const cells = [];
      for (let i = 0; i < n * n; i++) cells.push(i);
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      for (const mv of cells.slice(0, cfg.scramble)) {
        LogicPuzzleEngine.flip(grid, patterns, n, Math.floor(mv / n), mv % n);
      }
      const sol = LogicPuzzleEngine.solve(grid, target, patterns, n);
      const puzzle = { size: n, grid, target, patterns, optimal: sol.length, maxMoves: sol.length + cfg.slack };
      last = puzzle;
      if (sol.length >= cfg.minOpt) return puzzle;
    }
    return last;
  }
}

class LogicPuzzleMiniGame {
  constructor(canvas, ctx, gameState, onComplete, puzzleType = 'neighbor') {
    this.canvas = canvas;
    this.ctx = ctx;
    this.gameState = gameState;
    this.onComplete = onComplete;
    this.puzzleType = puzzleType;

    this.active = false;
    this.gridSize = 5;
    this.grid = [];
    this.targetGrid = [];
    this.patterns = [];
    this.moves = 0;
    this.maxMoves = 0;
    this.optimal = 0;
    this.currentCharacterId = null;
    this.autoSolveButton = null;
    this.autoQueue = null;   // remaining auto-solve moves while animating
    this.autoNextAt = 0;
    this.result = null;      // { success, message, until } while the outcome banner shows
    this.hover = null;

    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      this.hover = this.cellAt(x, y);
    });
  }

  start(characterId = null) {
    this.active = true;
    this.moves = 0;
    this.result = null;
    this.autoQueue = null;
    this.hover = null;
    this.currentCharacterId = characterId;
    this.initializePuzzle();
    this.setupAutoSolveButton();
  }

  stop() {
    this.active = false;
    this.autoQueue = null;
    this.result = null;
  }

  setupAutoSolveButton() {
    // Austine can only auto-solve once he has the Ability Amulet; before that he solves by hand.
    if (this.currentCharacterId === 'austine' && this.gameState?.hasInInventory?.('austine', 'ability_amulet')) {
      const buttonWidth = 180;
      const buttonHeight = 50;
      this.autoSolveButton = {
        x: this.canvas.width - buttonWidth - 30,
        y: this.canvas.height - buttonHeight - 30,
        width: buttonWidth,
        height: buttonHeight
      };
    } else {
      this.autoSolveButton = null;
    }
  }

  // Start the animated solve: the optimal moves from the current board, one every ~150ms.
  autoSolve() {
    if (this.autoQueue || this.result) return;
    const sol = LogicPuzzleEngine.solve(this.grid, this.targetGrid, this.patterns, this.gridSize) || [];
    this.autoQueue = sol;
    this.autoNextAt = 0;
    if (sol.length === 0) this.finish(true, 'Unlocked!');
  }

  initializePuzzle() {
    const p = LogicPuzzleEngine.generate(this.puzzleType);
    this.gridSize = p.size;
    this.grid = p.grid;
    this.targetGrid = p.target;
    this.patterns = p.patterns;
    this.optimal = p.optimal;
    this.maxMoves = p.maxMoves;
  }

  toggleCell(row, col) {
    if (row < 0 || row >= this.gridSize || col < 0 || col >= this.gridSize) return;
    LogicPuzzleEngine.flip(this.grid, this.patterns, this.gridSize, row, col);
  }

  // Layout of the main board, in canvas pixels.
  layout() {
    const W = this.canvas.width, H = this.canvas.height;
    // Header (title, moves, instructions) takes the top 112px and a hint line the bottom 28px. The board and the
    // target preview sit side by side, centred as a group in the space between.
    const n = this.gridSize || 5;
    const top = 112, bottom = H - 28;
    const cell = Math.min(W * 0.085, (bottom - top - 24) / (n * 1.18 + 0.18));
    const pad = cell * 0.18;
    const boardSize = n * (cell + pad) + pad;
    const tc = Math.min(W * 0.045, cell * 0.55);
    const targetSize = n * tc;
    const gap = 56;
    const startX = Math.round((W - (boardSize + gap + targetSize)) / 2);
    const midY = (top + bottom) / 2;
    return {
      W, H, cell, pad, offsetX: startX, offsetY: Math.round(midY - boardSize / 2),
      tc, targetX: startX + boardSize + gap, targetY: Math.round(midY - targetSize / 2 - 6)
    };
  }

  cellRect(i, j) {
    const L = this.layout();
    return {
      x: L.offsetX + j * (L.cell + L.pad) + L.pad,
      y: L.offsetY + i * (L.cell + L.pad) + L.pad,
      size: L.cell
    };
  }

  cellAt(mx, my) {
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        const r = this.cellRect(i, j);
        if (mx >= r.x && mx <= r.x + r.size && my >= r.y && my <= r.y + r.size) return { i, j };
      }
    }
    return null;
  }

  finish(success, message) {
    this.result = { success, message, until: performance.now() + (success ? 900 : 1800) };
    this.autoQueue = null;
  }

  closeRect() {
    const s = this.canvas.width * 0.04;
    return { x: this.canvas.width * 0.86, y: this.canvas.height * 0.03, size: s };
  }

  handleClick(mouseX, mouseY) {
    if (!this.active) return false;

    const cb = this.closeRect();
    if (mouseX >= cb.x && mouseX <= cb.x + cb.size && mouseY >= cb.y && mouseY <= cb.y + cb.size) {
      this.stop();
      if (this.onComplete) this.onComplete(false);
      return true;
    }

    // Outcome banner showing: a click skips the wait.
    if (this.result) {
      this.result.until = 0;
      this.update();
      return true;
    }
    if (this.autoQueue) return true;

    if (this.autoSolveButton) {
      const btn = this.autoSolveButton;
      if (mouseX >= btn.x && mouseX <= btn.x + btn.width &&
          mouseY >= btn.y && mouseY <= btn.y + btn.height) {
        this.autoSolve();
        return true;
      }
    }

    const hit = this.cellAt(mouseX, mouseY);
    if (!hit) return false;
    this.toggleCell(hit.i, hit.j);
    this.moves++;
    if (this.checkWin()) {
      this.finish(true, 'Unlocked!');
    } else if (this.moves >= this.maxMoves) {
      this.finish(false, 'Out of moves! The lock resets.');
    }
    return true;
  }

  checkWin() {
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        if (this.grid[i][j] !== this.targetGrid[i][j]) return false;
      }
    }
    return true;
  }

  mismatchCount() {
    let k = 0;
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) if (this.grid[i][j] !== this.targetGrid[i][j]) k++;
    }
    return k;
  }

  update() {
    if (!this.active) return;
    const now = performance.now();
    if (this.autoQueue && !this.result && now >= this.autoNextAt) {
      const mv = this.autoQueue.shift();
      if (mv) {
        this.toggleCell(mv[0], mv[1]);
        this.hover = { i: mv[0], j: mv[1] };
        this.autoNextAt = now + 150;
      }
      if (this.autoQueue && this.autoQueue.length === 0) {
        this.finish(this.checkWin(), this.checkWin() ? 'Unlocked!' : 'The lock would not yield.');
        this.result.until = now + 700;
      }
    }
    if (this.result && now >= this.result.until) {
      const success = this.result.success;
      this.stop();
      if (this.onComplete) this.onComplete(success);
    }
  }

  render() {
    if (!this.active) return;
    const ctx = this.ctx;
    const L = this.layout();
    const W = L.W, H = L.H;
    const cfg = LogicPuzzleEngine.config(this.puzzleType);
    const n = this.gridSize;
    const movesLeft = Math.max(0, this.maxMoves - this.moves);

    ctx.save();
    ctx.fillStyle = '#2a0845';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(cfg.name.toUpperCase(), W / 2, 34);

    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = movesLeft <= 2 ? '#e0556b' : '#e8b64c';
    ctx.fillText(`MOVES LEFT: ${movesLeft}`, W / 2, 56);

    ctx.fillStyle = '#e8d8ff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillText('Make the board match the target.', W / 2, 78);
    ctx.fillText(cfg.rule, W / 2, 96);
    ctx.fillStyle = '#b8a9d6';
    ctx.fillText('Pressing twice undoes it (2 moves). Esc or X to quit.', W / 2, H - 14);

    // hover preview
    const affected = new Set();
    if (this.hover && !this.result) {
      for (const [r, c] of LogicPuzzleEngine.affected(this.patterns, n, this.hover.i, this.hover.j)) affected.add(r * n + c);
    }
    const showGlyphs = this.puzzleType === 'mixed';

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const r = this.cellRect(i, j);
        ctx.fillStyle = this.grid[i][j] ? '#9b4dca' : '#1a0530';
        ctx.fillRect(r.x, r.y, r.size, r.size);
        const aff = affected.has(i * n + j);
        ctx.strokeStyle = aff ? '#ffd86b' : '#6a2ba8';
        ctx.lineWidth = aff ? 4 : 3;
        ctx.strokeRect(r.x, r.y, r.size, r.size);
        if (aff) {
          ctx.fillStyle = 'rgba(255, 216, 107, 0.22)';
          ctx.fillRect(r.x, r.y, r.size, r.size);
        }
        if (showGlyphs) {
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.font = `bold ${r.size * 0.5}px monospace`;
          ctx.textBaseline = 'middle';
          ctx.fillText(LOGIC_PATTERNS[this.patterns[i][j]].glyph, r.x + r.size / 2, r.y + r.size / 2);
          ctx.textBaseline = 'alphabetic';
        }
      }
    }

    // target preview
    const tc = L.tc;
    const tw = n * tc;
    const tx = L.targetX;
    const ty = L.targetY;
    ctx.fillStyle = '#fff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET', tx + tw / 2, ty - 12);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = tx + j * tc, y = ty + i * tc;
        const match = this.grid[i][j] === this.targetGrid[i][j];
        ctx.fillStyle = this.targetGrid[i][j] ? '#9b4dca' : '#1a0530';
        ctx.fillRect(x, y, tc * 0.88, tc * 0.88);
        ctx.strokeStyle = match ? '#3fae5f' : '#c0392b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, tc * 0.88, tc * 0.88);
      }
    }
    ctx.fillStyle = '#e8d8ff';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillText(`Cells off: ${this.mismatchCount()}`, tx + tw / 2, ty + tw + 22);
    ctx.fillStyle = '#b8a9d6';
    ctx.fillText('green = match', tx + tw / 2, ty + tw + 40);

    if (this.autoSolveButton) {
      const btn = this.autoSolveButton;
      ctx.fillStyle = '#12101c';
      ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
      ctx.strokeStyle = '#e8b64c';
      ctx.lineWidth = 2;
      ctx.strokeRect(btn.x + 1, btn.y + 1, btn.width - 2, btn.height - 2);
      ctx.fillStyle = '#e8b64c';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AUTO-SOLVE', btn.x + btn.width / 2, btn.y + btn.height / 2);
      ctx.textBaseline = 'alphabetic';
    }

    const cb = this.closeRect();
    ctx.fillStyle = '#12101c';
    ctx.fillRect(cb.x, cb.y, cb.size, cb.size);
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 2;
    ctx.strokeRect(cb.x + 1, cb.y + 1, cb.size - 2, cb.size - 2);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cb.x + cb.size * 0.25, cb.y + cb.size * 0.25);
    ctx.lineTo(cb.x + cb.size * 0.75, cb.y + cb.size * 0.75);
    ctx.moveTo(cb.x + cb.size * 0.75, cb.y + cb.size * 0.25);
    ctx.lineTo(cb.x + cb.size * 0.25, cb.y + cb.size * 0.75);
    ctx.stroke();

    if (this.result) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(0, H * 0.38, W, H * 0.2);
      ctx.fillStyle = this.result.success ? '#6bff8e' : '#ff6b6b';
      ctx.font = '12px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.result.message, W / 2, H * 0.50);
    }

    ctx.restore();
  }
}
