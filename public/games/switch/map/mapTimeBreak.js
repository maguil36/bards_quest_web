// The time break (map/mapEnding.js). It runs in cycles of about 9 s: CALM (the clean map), WALK (the central character
// walks forward), SPREAD (static: the floor breaks apart from under the player and the break races over the screen,
// the glitch grows with it, and the player's moves get erratic), ALONE (only the player and the scrap of floor under
// them are left, and the player darts about), FREEZE (the screen holds its last glitched frame), then SNAP (a whip
// yanks the frozen frame, and the next cycle's clean frame flies back together) and CALM again. Draws straight onto
// game.canvas. The map loop is stopped (game.isGameRunning = false), so this loop is the only thing drawing until the
// page reloads. The cycle, motion and audio code is in mapTimeBreakCycle.js and mapTimeBreakMotion.js (mixed in below).
import { TILE } from './mapData.js';
import { timeBreakMotion, rnd, clamp, offscreen } from './mapTimeBreakMotion.js';
import { timeBreakCycle } from './mapTimeBreakCycle.js';

// ---- timing (ms) ----
export const CALM_MS = 1000;         // the clean map, nobody moves
export const WALK_MS = 1200;         // the central character walks
export const SPREAD_MS = 3000;       // static; the floor breaks and the break races over the screen
export const ALONE_MS = 2500;        // only the player and the floor under them are left
export const FREEZE_MS = 1000;       // the last glitched frame holds
export const SNAP_MS = 350;          // the whip, then the next cycle's frame flies back together
export const SNAP_WHIP_MS = 120;     // the whip; the impact (next cycle set up, static stops) is at its end

// ---- glitch tuning ----
const SPREAD_POWER = 1.2;            // the break radius grows as p^1.2 (p = SPREAD progress 0..1): it races outward
const INTENSITY_POWER = 2;           // glitch intensity I grows as p^2 through SPREAD; it is 1 through ALONE
const JITTER_TILES = 1.5;            // each cell's break edge is off by up to this many tiles
const MISSING_RAMP_MS = 800;         // a broken cell reaches its full 'missing' chance after this long
const GLITCH_FREEZE_BASE = 0.01;     // chance per frame of a short freeze (80-160 ms) ...
const GLITCH_FREEZE_PER_I = 0.05;    // ... plus this much at intensity 1
const GLITCH_FREEZE_MIN_MS = 80;
const GLITCH_FREEZE_MAX_MS = 160;
const FLASH_PER_I = 0.04;            // chance per frame of a flash, at intensity 1
const SHAKE_PX = 6;                  // shake amplitude at intensity 1
const SCANLINE_ALPHA = 0.18;         // scanline strength at intensity 1
const PREV_EVERY_MS = 240;           // 'stale' cells show the frame from about this long ago
const TEAR_PER_I = 6;                // tear bands at intensity 1 (SPREAD only)
const REROLL_PER_I = 3;              // cells re-rolled each frame at intensity 1
const SNAP_SHAKE_PX = 10;            // reassembly shake, decaying to 0
const SNAP_FLY_TILES = [1, 3];       // reassembly: each cell starts this many tiles away
const SPECK_COUNT = 150;
const CELL = 32;                     // one world tile in px (GAME_CONSTANTS.TILE_SIZE)

const BASE = '#1a0006';
const CRACK = '#ff3b5c';
const TINT_RED = 'rgb(255,60,90)';
const TINT_CYAN = 'rgb(60,230,255)';
const FLASH = 'rgba(255,59,92,0.25)';
const IMPACT_FLASH = '#ffe6ea';
const SPLIT_ALPHA = 0.25;
const SPECK = '#ffd0da';
const BLOB_COLOURS = ['#8e0b23', '#c3133b', '#5c0b3e', '#2b0010', '#070003', '#8e0b23', '#c3133b'];

function rgbaOf(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// Blobs are in fractions of the canvas, so they need no rebuild on resize.
function makeBlobs() {
    const count = 5 + Math.floor(Math.random() * 3);
    return Array.from({ length: count }, (_, i) => {
        const hex = BLOB_COLOURS[i % BLOB_COLOURS.length];
        return {
            inner: rgbaOf(hex, 1),
            outer: rgbaOf(hex, 0),
            ox: rnd(0.15, 0.85),
            oy: rnd(0.15, 0.85),
            radius: rnd(0.25, 0.6),
            ax: rnd(18, 40),
            ay: rnd(18, 40),
            wx: rnd(0.06, 0.16),
            wy: rnd(0.06, 0.16),
            phase: rnd(0, Math.PI * 2),
            pulse: rnd(0.3, 0.8),
        };
    });
}

function newCrack(W, H, now) {
    let x = rnd(0, W);
    let y = rnd(0, H);
    let a = rnd(0, Math.PI * 2);
    const pts = [[x, y]];
    const segments = 4 + Math.floor(rnd(0, 5));
    for (let i = 0; i < segments; i++) {
        a += rnd(-0.9, 0.9);
        const len = rnd(18, 50);
        x += Math.cos(a) * len;
        y += Math.sin(a) * len;
        pts.push([x, y]);
    }
    return { pts, width: Math.random() < 0.5 ? 1 : 2, born: now, life: rnd(150, 400) };
}

function newShard(W, H) {
    return {
        x: rnd(0, W),
        y: rnd(0, H),
        vx: rnd(-14, 14),
        vy: rnd(-42, -12),
        size: [2, 3, 4, 5][Math.floor(Math.random() * 4)],
        colour: Math.random() < 0.6 ? '#ff5a78' : '#ffffff',
        alpha: rnd(0.15, 0.4),
    };
}

function makeSpecks() {
    return Array.from({ length: SPECK_COUNT }, () => ({
        fx: Math.random(),
        fy: Math.random(),
        phase: rnd(0, Math.PI * 2),
        rate: rnd(0.004, 0.014),
    }));
}

// The random rolls of one screen cell (world tile). A cell's chances are worked out from these every frame.
function newRoll() {
    return {
        a: Math.random(),                          // 'missing' when below the missing chance
        b: Math.random(),                          // which altered state
        axisX: Math.random() < 0.5,
        off: (Math.random() < 0.5 ? -1 : 1) * rnd(2, 8),
        jit: rnd(-JITTER_TILES, JITTER_TILES),     // this cell's edge of the break
    };
}

// Eases out past the target and settles back (about 10% overshoot).
function easeOutBack(u) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

export class TimeBreak {
    constructor(game) {
        this.game = game;
        this.running = false;
        this.raf = 0;
        this.W = 0;
        this.H = 0;
        this.bg = null;          // the crimson void backdrop, repainted every frame it is shown
        this.mapFrame = null;    // the floor as the renderer drew it (characters left out)
        this.prevFrame = null;   // an older composited frame, for 'stale' cells
        this.snapFrame = null;   // the frozen frame, for the whip
        this.target = null;      // the next cycle's clean frame, for the reassembly
        this.scratch = offscreen(CELL, CELL);
        this.blobs = [];
        this.cracks = [];
        this.nextCrackAt = 0;
        this.shards = [];
        this.specks = makeSpecks();
        this.startedAt = 0;
        this.lastBgAt = 0;
        this.phase = 'CALM';
        this.phaseAt = 0;
        this.cycle = 0;
        this.cells = new Map();  // 'c,r' -> { breakAt, roll }, reset each SPREAD
        this.frozenUntil = 0;
        this.prevAt = 0;
        this.snapOffsets = new Map();   // reassembly: 'c,r' -> the cell's start offset, px
        this.snapImpacted = false;
        this.flashNext = false;
        this.motionInit();       // mapTimeBreakMotion.js
        this.cycleInit();        // mapTimeBreakCycle.js
    }

    start() {
        if (this.running) return;
        const now = performance.now();
        this.running = true;
        this.startedAt = now;
        this.lastBgAt = now;
        this.ensureSize();
        this.blobs = makeBlobs();
        this.cracks = [];
        this.nextCrackAt = now;
        this.cycle = 0;
        this.cycleFirst(now);    // the first cycle starts from where the player is, with no snap before it
        this.enter('CALM', now);
        this.raf = requestAnimationFrame((t) => this.frame(t));
    }

    stop() {
        this.running = false;
        cancelAnimationFrame(this.raf);
        this.cycleStop();
        this.motionStop();
    }

    frame(now) {
        if (!this.running) return;
        this.raf = requestAnimationFrame((t) => this.frame(t));
        this.ensureSize();
        const e = now - this.phaseAt;
        if (this.phase === 'CALM' && e >= CALM_MS) this.enter('WALK', now);
        else if (this.phase === 'WALK' && e >= WALK_MS) this.enter('SPREAD', now);
        else if (this.phase === 'SPREAD' && e >= SPREAD_MS) this.enter('ALONE', now);
        else if (this.phase === 'ALONE' && e >= ALONE_MS) this.enter('FREEZE', now);
        else if (this.phase === 'FREEZE' && e >= FREEZE_MS) this.enter('SNAP', now);

        if (this.phase === 'CALM' || this.phase === 'WALK') {
            this.motionStep(now);
            this.renderClean();
            return;
        }
        if (this.phase === 'SNAP') {
            this.frameSnap(now);
            return;
        }
        if (this.phase === 'FREEZE') return;     // the canvas keeps the last glitched frame

        // SPREAD or ALONE
        if (this.rewindTick(now)) return;        // the whole-scene rewind replaces the frame (SPREAD only)
        if (now < this.frozenUntil) return;      // a short glitch freeze keeps the last frame
        const I = this.intensity(now);
        if (Math.random() < GLITCH_FREEZE_BASE + GLITCH_FREEZE_PER_I * I) {
            this.frozenUntil = now + rnd(GLITCH_FREEZE_MIN_MS, GLITCH_FREEZE_MAX_MS);
            return;
        }
        this.motionStep(now);
        if (this.phase === 'ALONE') this.composeAlone(now);
        else this.composeSpread(now, I);
    }

    enter(phase, now) {
        this.phase = phase;
        this.phaseAt = now;
        if (phase === 'WALK') this.motionWalkStart(now);
        else if (phase === 'SPREAD') this.beginSpread(now);
        else if (phase === 'SNAP') {
            this.copyTo(this.snapFrame);
            this.snapImpacted = false;
        }
    }

    beginSpread(now) {
        this.cells = new Map();
        this.frozenUntil = 0;
        this.prevAt = now;
        this.copyTo(this.prevFrame);
        this.motionSpreadStart(now, SPREAD_MS);
        this.playStatic();
    }

    // Glitch intensity: 0 outside the break, p^2 through SPREAD, and 1 through ALONE.
    intensity(now) {
        if (this.phase === 'ALONE') return 1;
        if (this.phase !== 'SPREAD') return 0;
        return Math.pow(clamp((now - this.phaseAt) / SPREAD_MS, 0, 1), INTENSITY_POWER);
    }

    // Canvas size changes rebuild the offscreen canvases.
    ensureSize() {
        const { canvas } = this.game;
        if (canvas.width === this.W && canvas.height === this.H) return;
        this.W = canvas.width;
        this.H = canvas.height;
        this.bg = offscreen(this.W, this.H);
        this.mapFrame = offscreen(this.W, this.H);
        this.prevFrame = offscreen(this.W, this.H);
        this.snapFrame = offscreen(this.W, this.H);
        this.target = offscreen(this.W, this.H);
        this.shards = Array.from({ length: 60 }, () => newShard(this.W, this.H));
        this.motionResize();
    }

    copyTo(canvas) {
        canvas.getContext('2d').drawImage(this.game.canvas, 0, 0);
    }

    // CALM and WALK: the map exactly as the game draws it (labels and all, HUD and prompts hidden).
    renderClean() {
        const g = this.game;
        g.interactionTarget = null;
        g.floatingTexts = [];
        g.floorBanner = null;
        g.transition = null;
        const hidden = g.showingDialogue;
        g.showingDialogue = true; // the renderer hides the room sign and the prompt while the player is busy
        try {
            g.render();
        } finally {
            g.showingDialogue = hidden;
        }
    }

    // The floor alone (no characters, no name labels) into mapFrame. The characters are drawn again per frame.
    renderFloor() {
        const g = this.game;
        const r = g.renderer;
        const saved = this.parkCharacters();     // mapTimeBreakCycle.js
        const drawLabels = r.drawLabels;
        r.drawLabels = () => {
            r.labels = [];
        };
        try {
            this.renderClean();
        } finally {
            r.drawLabels = drawLabels;
            this.restoreCharacters(saved);
        }
        this.mapFrame.getContext('2d').drawImage(g.canvas, 0, 0);
    }

    // ---- SPREAD ----

    // The break radius (in tiles, from the player) grows from 0 to beyond the farthest screen corner.
    spreadRadius(p) {
        const g = this.game;
        const t = g.tileSize;
        const pc = this.playerCentre();
        const x0 = g.camera.x / t;
        const y0 = g.camera.y / t;
        const x1 = (g.camera.x + this.W) / t;
        const y1 = (g.camera.y + this.H) / t;
        let far = 0;
        for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) far = Math.max(far, Math.hypot(x - pc.x, y - pc.y));
        return (far + 2) * Math.pow(clamp(p, 0, 1), SPREAD_POWER);
    }

    // The player's centre in tile units.
    playerCentre() {
        const g = this.game;
        return { x: g.player.x / g.tileSize + 0.5, y: g.player.y / g.tileSize + 0.5 };
    }

    cellAt(c, r) {
        const k = `${c},${r}`;
        let cell = this.cells.get(k);
        if (!cell) {
            cell = { breakAt: null, roll: newRoll() };
            this.cells.set(k, cell);
        }
        return cell;
    }

    // Re-rolls a few random cells on screen (their kinds change), more as the glitch grows.
    rerollSome(I) {
        const g = this.game;
        const t = g.tileSize;
        const count = Math.round(REROLL_PER_I * I);
        const c0 = Math.floor(g.camera.x / t);
        const r0 = Math.floor(g.camera.y / t);
        const cols = Math.ceil(this.W / t) + 1;
        const rows = Math.ceil(this.H / t) + 1;
        for (let i = 0; i < count; i++) {
            const cell = this.cells.get(`${c0 + Math.floor(Math.random() * cols)},${r0 + Math.floor(Math.random() * rows)}`);
            if (cell) cell.roll = { ...newRoll(), jit: cell.roll.jit };
        }
    }

    composeSpread(now, I) {
        const g = this.game;
        const ctx = g.ctx;
        const { W, H } = this;
        const dt = clamp((now - this.lastBgAt) / 1000, 0, 0.1);
        this.lastBgAt = now;
        if (now - this.prevAt >= PREV_EVERY_MS) {
            this.prevAt = now;
            this.copyTo(this.prevFrame);
        }
        this.renderFloor();
        this.motionSprites();
        this.rerollSome(I);
        const p = clamp((now - this.phaseAt) / SPREAD_MS, 0, 1);
        const R = this.spreadRadius(p);
        const pc = this.playerCentre();

        // The void fades in with the spread.
        ctx.globalAlpha = 1;
        ctx.fillStyle = BASE;
        ctx.fillRect(0, 0, W, H);
        this.paintBackdrop(now, dt);
        ctx.globalAlpha = I;
        ctx.drawImage(this.bg, 0, 0);
        ctx.globalAlpha = 1;

        const amp = SHAKE_PX * I;
        ctx.save();
        ctx.translate(rnd(-amp, amp), rnd(-amp, amp));
        this.drawCells(ctx, now, I, R, pc);
        this.drawCharacters(ctx, now, I);        // mapTimeBreakMotion.js
        this.drawTears(ctx, I);
        ctx.restore();
        this.drawOverlays(ctx, I);
        this.ringCapture();                      // mapTimeBreakMotion.js
    }

    // Every screen cell: unbroken cells show the clean floor; a cell breaks once the spread reaches it.
    drawCells(ctx, now, I, R, pc) {
        const g = this.game;
        const t = g.tileSize;
        const cam = g.camera;
        const c0 = Math.floor(cam.x / t);
        const c1 = Math.ceil((cam.x + this.W) / t);
        const r0 = Math.floor(cam.y / t);
        const r1 = Math.ceil((cam.y + this.H) / t);
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const sx = c * t - cam.x;
                const sy = r * t - cam.y;
                const cell = this.cellAt(c, r);
                if (cell.breakAt == null && Math.hypot(c + 0.5 - pc.x, r + 0.5 - pc.y) < R + cell.roll.jit) {
                    cell.breakAt = now;
                }
                if (cell.breakAt == null) {
                    ctx.drawImage(this.mapFrame, sx, sy, t, t, sx, sy, t, t);
                } else {
                    this.drawBrokenCell(ctx, c, r, sx, sy, cell, now, I);
                }
            }
        }
    }

    // A broken cell: nothing (the void shows through) when 'missing', else stale, split or displaced. Cells off the
    // floor show only the void.
    drawBrokenCell(ctx, c, r, sx, sy, cell, now, I) {
        const g = this.game;
        const t = g.tileSize;
        const f = g.currentFloor;
        const inside = c >= f.x && c < f.x + f.width && r >= f.y && r < f.y + f.height;
        if (!inside) return;
        const tile = g.mapTiles[r]?.[c];
        if (tile === undefined || tile === TILE.VOID) return;
        const since = clamp((now - cell.breakAt) / MISSING_RAMP_MS, 0, 1);
        const pMissing = Math.min(1, 0.2 + 0.6 * I + 0.6 * since);
        const roll = cell.roll;
        if (roll.a < pMissing) return;
        if (roll.b < 0.35) {
            ctx.drawImage(this.prevFrame, sx, sy, t, t, sx, sy, t, t);
            return;
        }
        if (roll.b < 0.55) {
            this.drawSplit(ctx, sx, sy, t, t);
            return;
        }
        const off = roll.off * (0.5 + I);
        const ox = roll.axisX ? off : 0;
        const oy = roll.axisX ? 0 : off;
        ctx.drawImage(this.mapFrame, sx, sy, t, t, sx + ox, sy + oy, t, t);
        ctx.save();
        ctx.globalAlpha = 0.18 * I;             // afterimage
        ctx.drawImage(this.prevFrame, sx, sy, t, t, sx - 6, sy, t, t);
        ctx.restore();
    }

    // The tile, plus red and cyan copies 3 px either side at low alpha, added on top.
    drawSplit(ctx, x, y, w, h) {
        ctx.drawImage(this.mapFrame, x, y, w, h, x, y, w, h);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = SPLIT_ALPHA;
        ctx.drawImage(this.tinted(x, y, w, h, TINT_RED), 0, 0, w, h, x - 3, y, w, h);
        ctx.drawImage(this.tinted(x, y, w, h, TINT_CYAN), 0, 0, w, h, x + 3, y, w, h);
        ctx.restore();
    }

    tinted(x, y, w, h, colour) {
        const s = this.scratch.getContext('2d');
        s.globalCompositeOperation = 'source-over';
        s.clearRect(0, 0, CELL, CELL);
        s.drawImage(this.mapFrame, x, y, w, h, 0, 0, w, h);
        s.globalCompositeOperation = 'multiply';
        s.fillStyle = colour;
        s.fillRect(0, 0, w, h);
        s.globalCompositeOperation = 'source-over';
        return this.scratch;
    }

    // Horizontal tear bands across the screen, shifted sideways; more as the glitch grows.
    drawTears(ctx, I) {
        const count = Math.round(TEAR_PER_I * I);
        for (let i = 0; i < count; i++) {
            const h = Math.floor(rnd(2, 15));
            const y = Math.floor(Math.random() * (this.H - h));
            const dx = (Math.random() < 0.5 ? -1 : 1) * rnd(10, 40);
            ctx.drawImage(this.mapFrame, 0, y, this.W, h, dx, y, this.W, h);
        }
    }

    // Labels, scanlines and the flash, drawn on top of the glitch layer.
    drawOverlays(ctx, I) {
        const g = this.game;
        g.renderer.drawLabels(ctx, g.canvas);
        if (I > 0) {
            ctx.fillStyle = `rgba(0,0,0,${(SCANLINE_ALPHA * I).toFixed(3)})`;
            for (let y = 0; y < this.H; y += 3) ctx.fillRect(0, y, this.W, 1);
        }
        if (Math.random() < FLASH_PER_I * I) {
            ctx.fillStyle = FLASH;
            ctx.fillRect(0, 0, this.W, this.H);
        }
    }

    // ---- ALONE ----

    // Only the void, the player and the one floor tile under them (its clean art, moving with them, with a faint
    // crimson edge). Nothing is left to fray, so the glitch layer runs at full strength on what is left.
    composeAlone(now) {
        const g = this.game;
        const ctx = g.ctx;
        const { W, H } = this;
        const t = g.tileSize;
        const cam = g.camera;
        const dt = clamp((now - this.lastBgAt) / 1000, 0, 0.1);
        this.lastBgAt = now;
        this.motionSprites();

        ctx.globalAlpha = 1;
        ctx.fillStyle = BASE;
        ctx.fillRect(0, 0, W, H);
        this.paintBackdrop(now, dt);
        ctx.drawImage(this.bg, 0, 0);

        const pc = this.playerCentre();
        const sx = Math.floor(pc.x) * t - cam.x;
        const sy = Math.floor(pc.y) * t - cam.y;
        const amp = SHAKE_PX;
        ctx.save();
        ctx.translate(rnd(-amp, amp), rnd(-amp, amp));
        ctx.drawImage(this.mapFrame, sx, sy, t, t, sx, sy, t, t);
        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = CRACK;
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, sy + 0.5, t - 1, t - 1);
        ctx.restore();
        this.drawCharacters(ctx, now, 1);        // only the player is left (mapTimeBreakMotion.js)
        ctx.restore();
        this.drawOverlays(ctx, 1);
    }

    // ---- SNAP ----

    // The snap: 0-120 ms the frozen frame is yanked (zoom and sideways jerk, with smear copies); at the end of the whip
    // the impact sets up the next cycle; then the next cycle's clean frame flies back cell by cell over the fading void.
    frameSnap(now) {
        const e = now - this.phaseAt;
        if (!this.snapImpacted && e >= SNAP_WHIP_MS) this.impact(now);
        if (now - this.phaseAt >= SNAP_MS) {
            this.enter('CALM', now);
            this.renderClean();
            return;
        }
        this.composeSnap(now, now - this.phaseAt);
    }

    impact(now) {
        this.snapImpacted = true;
        this.pauseStatic();              // the static stops hard at the impact
        this.cycleSetup(now);            // mapTimeBreakCycle.js: the new central character, moment and actors
        this.renderClean();
        this.copyTo(this.target);        // the reassembly flies this clean frame back together
        this.snapOffsets = new Map();
        this.flashNext = true;
    }

    composeSnap(now, e) {
        const g = this.game;
        const ctx = g.ctx;
        const { W, H } = this;
        const t = g.tileSize;
        ctx.globalAlpha = 1;
        if (e < SNAP_WHIP_MS) {
            const u = e / SNAP_WHIP_MS;
            const scale = 1 + 0.3 * u;
            const jerk = u < 0.5 ? 24 * (u / 0.5) : 24 - 36 * ((u - 0.5) / 0.5);
            const p = this.motion?.player;
            const cx = p ? p.pos.x - g.camera.x + t / 2 : W / 2;
            const cy = p ? p.pos.y - g.camera.y + t / 2 : H / 2;
            ctx.fillStyle = BASE;
            ctx.fillRect(0, 0, W, H);
            // Smear copies at earlier scales, lagging behind the jerk.
            [[3, 0.15], [2, 0.3], [1, 0.5]].forEach(([k, alpha]) => {
                this.drawZoomed(ctx, cx, cy, scale - 0.06 * k, jerk * (1 - 0.25 * k), alpha);
            });
            this.drawZoomed(ctx, cx, cy, scale, jerk, 1);
        } else {
            const u = clamp((e - SNAP_WHIP_MS) / (SNAP_MS - SNAP_WHIP_MS), 0, 1);
            ctx.fillStyle = BASE;
            ctx.fillRect(0, 0, W, H);
            this.paintBackdrop(now, 0);
            ctx.globalAlpha = 1 - u;
            ctx.drawImage(this.bg, 0, 0);
            ctx.globalAlpha = 1;
            const ease = easeOutBack(u);
            const amp = SNAP_SHAKE_PX * (1 - u);
            ctx.save();
            ctx.translate(rnd(-amp, amp), rnd(-amp, amp));
            this.drawSnapCells(ctx, ease);
            ctx.restore();
        }
        if (this.flashNext) {
            this.flashNext = false;
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = IMPACT_FLASH;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
        }
    }

    // The frozen frame drawn zoomed about (cx, cy), shifted by dx, at alpha.
    drawZoomed(ctx, cx, cy, scale, dx, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx + dx, cy);
        ctx.scale(scale, scale);
        ctx.drawImage(this.snapFrame, -cx, -cy);
        ctx.restore();
    }

    // Each cell of the next cycle's frame starts 1-3 tiles away in a random direction and eases into place.
    drawSnapCells(ctx, ease) {
        const g = this.game;
        const t = g.tileSize;
        const cam = g.camera;
        const c0 = Math.floor(cam.x / t);
        const c1 = Math.ceil((cam.x + this.W) / t);
        const r0 = Math.floor(cam.y / t);
        const r1 = Math.ceil((cam.y + this.H) / t);
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const k = `${c},${r}`;
                let d = this.snapOffsets.get(k);
                if (!d) {
                    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
                    const n = rnd(SNAP_FLY_TILES[0], SNAP_FLY_TILES[1]);
                    d = { x: dx * n * t, y: dy * n * t };
                    this.snapOffsets.set(k, d);
                }
                const sx = c * t - cam.x;
                const sy = r * t - cam.y;
                ctx.drawImage(this.target, sx, sy, t, t, sx + d.x * (1 - ease), sy + d.y * (1 - ease), t, t);
            }
        }
    }

    // ---- backdrop: the void (blobs, cracks, shards, specks) ----

    paintBackdrop(now, dt) {
        const bg = this.bg.getContext('2d');
        const { W, H } = this;
        const t = (now - this.startedAt) / 1000;
        bg.globalAlpha = 1;
        bg.fillStyle = BASE;
        bg.fillRect(0, 0, W, H);

        const span = (W + H) / 2;
        for (const b of this.blobs) {
            const cx = b.ox * W + Math.sin(t * b.wx + b.phase) * b.ax;
            const cy = b.oy * H + Math.cos(t * b.wy + b.phase) * b.ay;
            const r = b.radius * span;
            const grad = bg.createRadialGradient(cx, cy, 0, cx, cy, r);
            grad.addColorStop(0, b.inner);
            grad.addColorStop(1, b.outer);
            bg.globalAlpha = 0.55 + 0.4 * Math.sin(t * b.pulse + b.phase);
            bg.fillStyle = grad;
            bg.fillRect(cx - r, cy - r, r * 2, r * 2);
        }

        this.paintSpecks(bg, now);
        this.updateCracks(now);
        bg.globalAlpha = 1;
        bg.strokeStyle = CRACK;
        for (const c of this.cracks) {
            if (Math.floor((now - c.born) / 50) % 4 === 3) continue;   // flicker
            bg.lineWidth = c.width;
            bg.beginPath();
            c.pts.forEach(([x, y], i) => (i ? bg.lineTo(x, y) : bg.moveTo(x, y)));
            bg.stroke();
        }

        for (const s of this.shards) {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            if (s.y < -6) { s.y = H + 4; s.x = rnd(0, W); }
            if (s.x < -6) s.x = W + 4;
            else if (s.x > W + 6) s.x = -4;
            bg.globalAlpha = s.alpha;
            bg.fillStyle = s.colour;
            bg.fillRect(s.x, s.y, s.size, s.size);
        }
        bg.globalAlpha = 1;
    }

    paintSpecks(bg, now) {
        const { W, H } = this;
        bg.fillStyle = SPECK;
        for (const s of this.specks) {
            bg.globalAlpha = 0.3 + 0.25 * (1 + Math.sin(now * s.rate + s.phase));
            bg.fillRect(Math.floor(s.fx * W), Math.floor(s.fy * H), 1, 1);
        }
        bg.globalAlpha = 1;
    }

    updateCracks(now) {
        this.cracks = this.cracks.filter(c => now - c.born < c.life);
        if (now >= this.nextCrackAt && this.cracks.length < 4) {
            if (this.cracks.length < 2 || Math.random() < 0.5) this.cracks.push(newCrack(this.W, this.H, now));
            this.nextCrackAt = now + rnd(250, 900);
        }
    }
}

// The break's pieces: cycles (CALM/WALK/SPREAD/ALONE/FREEZE/SNAP), the motion and the rewind, and the static.
Object.assign(TimeBreak.prototype, timeBreakMotion, timeBreakCycle);
