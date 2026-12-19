// Time break motion (map/mapTimeBreak.js): the central character's walk (WALK) and erratic moves (SPREAD, ALONE), the echo
// trails and ghosts, each character drawn alone into its own canvas and laid over the broken floor, and the one
// whole-scene rewind per cycle. Mixed into TimeBreak.prototype, so `this` is the TimeBreak instance.

// ---- shared helpers (also used by mapTimeBreak.js and mapTimeBreakCycle.js) ----
export const OFF = -10000;                    // parks a character that is not in this cycle far off every floor
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
};
export function offscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}
// Is a pixel position's tile inside a floor rect (tile units, see game.rooms)?
export function inRect(floor, pos, t) {
    const col = (pos.x + t / 2) / t;
    const row = (pos.y + t / 2) / t;
    return col >= floor.x && col < floor.x + floor.width && row >= floor.y && row < floor.y + floor.height;
}
// The base tile plus up to `max` open FLOOR tiles along (dx, dy); stops at the first tile that is not open.
export function trackFor(tb, floor, base, dx, dy, max) {
    const track = [base];
    for (let i = 1; i <= max; i++) {
        const x = base.x + dx * i;
        const y = base.y + dy * i;
        if (!tb.walkable(floor, x, y)) break;
        track.push({ x, y });
    }
    return track;
}
// Tile coords at track position s (in tiles from the track's first tile).
export function trackPoint(track, s) {
    const L = track.length;
    const i = Math.min(L - 1, Math.floor(s));
    const f = s - i;
    const p0 = track[i];
    const p1 = track[Math.min(L - 1, i + 1)];
    return { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f };
}

// ---- timing and tuning ----
const WALK_TILES_PER_S = 4;          // normal walking speed
const WALK_TRACK = 12;               // WALK: how far ahead the walk is planned
const FAST_TRACK = 6;                // 'fast': tiles ahead
const REWIND_TRACK = 4;              // 'rewind': tiles behind
const FAST_MIN = 1.5;                // 'fast' speed multiplier range
const FAST_MAX = 3;
const STUTTER_MS = 100;              // 'rewind' alternates 2x speed and stillness every STUTTER_MS
const BEHAVIOUR_WEIGHTS = [['fast', 3], ['rewind', 2], ['skip', 2], ['stop', 1]];
const SWITCH_SLOW_MS = 800;          // a SPREAD behaviour lasts this long at intensity 0 ...
const SWITCH_FAST_MS = 250;          // ... and this long at intensity 1
const SAMPLE_MS = 80;                // echo trail sampling
const ECHO_ALPHA = [0.35, 0.25, 0.15, 0.08];   // at intensity 1 (scaled by I)
const GHOST_MS = 400;                // a 'skip' leaves a ghost this long
const GHOST_ALPHA = 0.3;
const STEP_MS = 150;                 // walk animation frame length
const SPRITE_PAD = 8;                // sprite canvases are one tile plus this many px (hats above the tile)
const RING = 12;                     // composited frames kept for the rewind (half resolution)
const REWIND_MS = 400;               // the rewind plays for this long
const REWIND_FROM = 0.55;            // the rewind starts somewhere in this part of SPREAD
const REWIND_TO = 0.85;
// ALONE: the player darts around the screen, with no stop.
const ALONE_SWITCH_MIN_MS = 150;
const ALONE_SWITCH_MAX_MS = 300;
const ALONE_FAST_MIN = 2.5;          // speed multiplier range for 'fast'
const ALONE_FAST_MAX = 4;
const ALONE_WEIGHTS = [['fast', 1], ['rewind', 1], ['skip', 1]];

const weightedPick = (list) => {
    let r = Math.random() * list.reduce((sum, [, w]) => sum + w, 0);
    for (const [name, w] of list) {
        r -= w;
        if (r < 0) return name;
    }
    return list[list.length - 1][0];
};

export const timeBreakMotion = {
    motionInit() {
        this.motion = null;        // { actors, player } for the current cycle
        this.motionAt = 0;
        this.echoAt = 0;
        this.rewind = null;        // { start, band, count } while the rewind plays
        this.rewindDone = false;
        this.rewindAt = 0;         // ms into SPREAD when the rewind starts
        this.ring = [];            // half-res composited frames, reused
        this.ringHead = 0;
        this.ringCount = 0;
        this.ringTick = 0;
        this.spritePool = [];      // one canvas per actor (SPRITE_PAD px taller than a tile)
    },

    motionStop() {
        this.motion = null;
        this.rewind = null;
        this.spritePool = [];
        this.ring = [];
        this.ringHead = 0;
        this.ringCount = 0;
    },

    // The ring of half-res frames follows the canvas size.
    motionResize() {
        const rw = Math.ceil(this.W / 2);
        const rh = Math.ceil(this.H / 2);
        if (this.ring.length === RING && this.ring[0].width === rw && this.ring[0].height === rh) return;
        this.ring = Array.from({ length: RING }, () => offscreen(rw, rh));
        this.ringHead = 0;
        this.ringCount = 0;
    },

    // A new cycle's actors (the first one is the player). Their positions are already set.
    motionCycleStart(now, actors) {
        this.motion = { actors, player: actors[0] };
        this.motionAt = now;
        this.echoAt = now;
        this.rewind = null;
        this.rewindDone = false;
        this.motionResize();
        this.ringHead = 0;
        this.ringCount = 0;
        this.ringTick = 0;
    },

    // WALK: the player walks forward on open floor (turns to an open direction when blocked).
    motionWalkStart() {
        const p = this.motion?.player;
        if (!p) return;
        p.beh = 'walk';
        p.speed = WALK_TILES_PER_S;
        const others = shuffle(DIR_NAMES.filter(n => n !== p.dir));
        this.aimPlayer(p, [p.dir, ...others], WALK_TRACK);
    },

    // SPREAD: sets the rewind moment and makes the first move choice on the next step.
    motionSpreadStart(now, spreadMs) {
        this.rewind = null;
        this.rewindDone = false;
        this.rewindAt = rnd(REWIND_FROM, REWIND_TO) * spreadMs;
        this.ringHead = 0;
        this.ringCount = 0;
        this.ringTick = 0;
        const p = this.motion?.player;
        if (p) {
            p.beh = 'stop';
            p.behEnd = now;
        }
    },

    // Points the player along the first direction in `names` that has open floor ahead.
    aimPlayer(p, names, max) {
        const g = this.game;
        const t = g.tileSize;
        const base = { x: Math.round(p.pos.x / t), y: Math.round(p.pos.y / t) };
        for (const name of names) {
            const [dx, dy] = DIRS[name];
            const track = trackFor(this, g.currentFloor, base, dx, dy, max);
            if (track.length > 1) {
                p.dir = name;
                p.track = track;
                p.s = 0;
                return true;
            }
        }
        p.track = [base];
        p.s = 0;
        return false;
    },

    motionStep(now) {
        const dt = clamp((now - this.motionAt) / 1000, 0, 0.1);
        this.motionAt = now;
        const m = this.motion;
        if (!m) return;
        if (this.phase === 'SPREAD' || this.phase === 'ALONE') {
            if (now >= m.player.behEnd) this.startBehaviour(m.player, now, this.intensity(now));
        }
        if (this.phase === 'WALK' || this.phase === 'SPREAD' || this.phase === 'ALONE') this.stepPlayer(m.player, now, dt);
        this.sampleEchoes(now);
    },

    // One move for the player. SPREAD: the erratic moves, lasting less as the glitch grows. ALONE: no stop, quick
    // darts in new directions, always on open floor inside the screen.
    startBehaviour(p, now, I) {
        const g = this.game;
        const t = g.tileSize;
        const alone = this.phase === 'ALONE';
        p.behEnd = now + (alone ? rnd(ALONE_SWITCH_MIN_MS, ALONE_SWITCH_MAX_MS) : lerp(SWITCH_SLOW_MS, SWITCH_FAST_MS, I));
        const old = { x: p.pos.x, y: p.pos.y };
        let base = { x: Math.round(p.pos.x / t), y: Math.round(p.pos.y / t) };
        p.pos.x = base.x * t;
        p.pos.y = base.y * t;
        if (alone) p.dir = pick(DIR_NAMES);
        if (alone && this.openNeighbours(base) < 2 && this.aloneRescue(p, base, old, now)) return;
        let beh = weightedPick(alone ? ALONE_WEIGHTS : BEHAVIOUR_WEIGHTS);

        if (beh === 'fast') {
            p.speed = WALK_TILES_PER_S * (alone ? rnd(ALONE_FAST_MIN, ALONE_FAST_MAX) : rnd(FAST_MIN, FAST_MAX));
            if (!this.aimPlayer(p, shuffle(DIR_NAMES), FAST_TRACK)) beh = 'stop';
        } else if (beh === 'rewind') {
            // Walks backwards on open floor, still facing forward.
            const [dx, dy] = DIRS[p.dir];
            p.track = trackFor(this, g.currentFloor, base, -dx, -dy, REWIND_TRACK);
            p.s = 0;
            p.speed = WALK_TILES_PER_S;
            if (p.track.length < 2) beh = 'stop';
        } else if (beh === 'skip') {
            // A jump of 2 tiles (3 sometimes in ALONE) onto open floor inside the screen.
            const reach = alone && Math.random() < 0.5 ? [3, 2] : [2];
            let jump = null;
            for (const k of reach) {
                const open = DIR_NAMES.filter(n => {
                    const [dx, dy] = DIRS[n];
                    return this.walkable(g.currentFloor, base.x + k * dx, base.y + k * dy);
                });
                if (open.length) {
                    jump = { name: pick(open), k };
                    break;
                }
            }
            if (jump) {
                const [dx, dy] = DIRS[jump.name];
                p.ghosts.push({ x: old.x, y: old.y, until: now + GHOST_MS });
                p.dir = jump.name;
                base = { x: base.x + jump.k * dx, y: base.y + jump.k * dy };
                p.pos.x = base.x * t;
                p.pos.y = base.y * t;
            } else {
                beh = 'stop';
            }
        }
        if (alone && beh === 'stop' && this.aloneRescue(p, base, old, now)) return;
        if (beh === 'stop') p.speed = 0;
        if (beh !== 'fast' && beh !== 'rewind') {
            p.track = [base];
            p.s = 0;
        }
        p.beh = beh;
    },

    openNeighbours(base) {
        return DIR_NAMES.filter(n => {
            const [dx, dy] = DIRS[n];
            return this.walkable(this.game.currentFloor, base.x + dx, base.y + dy);
        }).length;
    },

    // ALONE safety net: a jump to a random open tile 2-5 tiles away (walls in between are ignored, it is all void).
    // Returns false when there is no such tile.
    aloneRescue(p, base, old, now) {
        const g = this.game;
        const t = g.tileSize;
        const spots = [];
        for (let dx = -5; dx <= 5; dx++) {
            for (let dy = -5; dy <= 5; dy++) {
                const d = Math.abs(dx) + Math.abs(dy);
                if (d >= 2 && d <= 5 && this.walkable(g.currentFloor, base.x + dx, base.y + dy)) {
                    spots.push({ x: base.x + dx, y: base.y + dy });
                }
            }
        }
        if (!spots.length) return false;
        const to = pick(spots);
        p.ghosts.push({ x: old.x, y: old.y, until: now + GHOST_MS });
        p.pos.x = to.x * t;
        p.pos.y = to.y * t;
        p.track = [to];
        p.s = 0;
        p.speed = 0;
        p.beh = 'skip';
        return true;
    },

    // A tile the player may stand on: open floor, inside the screen (as seen from origin, the camera) with a one-tile margin.
    walkable(floor, x, y, origin = this.game.camera) {
        if (!this.isOpen(floor, x, y)) return false;
        const t = this.game.tileSize;
        const sx = x * t - origin.x;
        const sy = y * t - origin.y;
        return sx >= t && sy >= t && sx <= this.W - 2 * t && sy <= this.H - 2 * t;
    },

    // Moves the player along its track and stops at its end, so the next move starts from there.
    stepPlayer(p, now, dt) {
        const t = this.game.tileSize;
        const L = p.track.length;
        let moving = false;
        if (L > 1 && p.speed > 0 && p.s < L - 1) {
            let v = p.speed;
            if (p.beh === 'rewind') v = Math.floor((now + p.stutterPhase) / STUTTER_MS) % 2 === 0 ? WALK_TILES_PER_S * 2 : 0;
            if (v > 0) {
                p.s = Math.min(L - 1, p.s + v * dt);
                moving = p.s < L - 1;
            }
        }
        const q = trackPoint(p.track, p.s);
        p.pos.x = q.x * t;
        p.pos.y = q.y * t;
        p.face.direction = p.dir;      // a rewind still faces forward
        p.face.isMoving = moving;
        this.animate(p, moving, dt);
    },

    // Walk animation: frame flips every STEP_MS while moving, 0 when still.
    animate(a, moving, dt) {
        if (!moving) {
            a.walkAcc = 0;
            a.face.animationFrame = 0;
            return;
        }
        a.walkAcc += dt * 1000;
        while (a.walkAcc >= STEP_MS) {
            a.walkAcc -= STEP_MS;
            a.face.animationFrame = ((a.face.animationFrame || 0) + 1) % 2;
        }
    },

    sampleEchoes(now) {
        const m = this.motion;
        if (!m || now < this.echoAt) return;
        this.echoAt = now + SAMPLE_MS;
        const p = m.player;
        p.hist.unshift({ x: p.pos.x, y: p.pos.y });
        if (p.hist.length > ECHO_ALPHA.length) p.hist.length = ECHO_ALPHA.length;
    },

    // Draws each actor alone into its pooled canvas, with the renderer's own sprite code and a camera that puts the
    // actor at (0, SPRITE_PAD). Name labels go to a scratch list, which is then put back as it was.
    motionSprites() {
        const m = this.motion;
        if (!m) return;
        const g = this.game;
        const t = g.tileSize;
        const r = g.renderer;
        const size = { width: t, height: t + SPRITE_PAD };
        const savedLabels = r.labels;
        r.labels = [];
        m.actors.forEach((a, i) => {
            if (!this.spritePool[i]) this.spritePool[i] = offscreen(size.width, size.height);
            a.sprite = this.spritePool[i];
            const c = a.sprite.getContext('2d');
            c.clearRect(0, 0, size.width, size.height);
            const cam = { x: a.pos.x, y: a.pos.y - SPRITE_PAD };
            if (a.kind === 'player') {
                r.drawPlayer(c, size, cam, g.player, g.sprites, g.gameState);
            } else if (a.kind === 'guard') {
                r.drawGuard(c, 0, SPRITE_PAD, a.face);
            } else {
                r.drawNPCs(c, size, cam, [a.face], g.sprites, g.gameState);
            }
        });
        r.labels = savedLabels;
    },

    // True when the tile at (c, r) has broken this cycle.
    cellBroken(c, r) {
        const cell = this.cells.get(`${c},${r}`);
        return !!cell && cell.breakAt != null;
    },

    // The characters for the break, drawn once each: the player always (his echoes and ghosts too); followers and
    // guards only while their tile has not broken (they fray with the world), and not at all in ALONE.
    // Drawn inside the glitch translate.
    drawCharacters(ctx, now, I) {
        const m = this.motion;
        if (!m) return;
        const g = this.game;
        const t = g.tileSize;
        const cam = g.camera;
        const r = g.renderer;
        const cur = g.gameState.getCurrentCharacter();
        for (const a of m.actors) {
            const sprite = a.sprite;
            if (!sprite) continue;
            const tc = Math.floor((a.pos.x + t / 2) / t);
            const tr = Math.floor((a.pos.y + t / 2) / t);
            if (a.kind !== 'player' && (this.phase === 'ALONE' || this.cellBroken(tc, tr))) continue;
            if (a.kind === 'player') {
                a.hist.forEach((h, k) => {
                    if (Math.abs(h.x - a.pos.x) < 0.5 && Math.abs(h.y - a.pos.y) < 0.5) return;
                    this.drawGhost(ctx, sprite, h.x - cam.x, h.y - cam.y, ECHO_ALPHA[k] * I);
                });
                a.ghosts = a.ghosts.filter(gh => now < gh.until);
                for (const gh of a.ghosts) this.drawGhost(ctx, sprite, gh.x - cam.x, gh.y - cam.y, GHOST_ALPHA);
            }
            const sx = a.pos.x - cam.x;
            const sy = a.pos.y - cam.y;
            ctx.globalAlpha = 1;
            ctx.drawImage(sprite, sx, sy - SPRITE_PAD);
            // A label is only queued for a sprite on screen (drawLabels clamps labels to the canvas edge).
            if (sx < -t || sy < -t || sx > this.W || sy > this.H) continue;
            if (a.kind === 'player') r.queueLabel(cur.name, cur.color, sx + t / 2, sy - 4, true);
            else r.queueLabel(a.face.name || a.face.id, a.face.color, sx + t / 2, sy - 4);
        }
        ctx.globalAlpha = 1;
    },

    // A sprite canvas drawn with its top SPRITE_PAD px above the actor's tile position (screen px in x, y).
    drawGhost(ctx, img, x, y, alpha) {
        const top = y - SPRITE_PAD;
        if (x > this.W || top > this.H || x < -img.width || top < -img.height) return;
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.drawImage(img, x, top);
    },

    // ---- whole-scene rewind ----

    // The composited SPREAD frame goes into the ring every 2nd composed frame.
    ringCapture() {
        if (!this.ring.length) return;
        this.ringTick++;
        if (this.ringTick % 2) return;
        const f = this.ring[this.ringHead];
        f.getContext('2d').drawImage(this.game.canvas, 0, 0, f.width, f.height);
        this.ringHead = (this.ringHead + 1) % RING;
        this.ringCount = Math.min(RING, this.ringCount + 1);
    },

    // Returns true while the rewind is drawn (the caller then skips the normal frame).
    rewindTick(now) {
        const { W, H } = this;
        const ctx = this.game.ctx;
        if (!this.rewind) {
            if (this.phase !== 'SPREAD' || this.rewindDone || !this.ring.length || this.ringCount < 4) return false;
            if (now - this.phaseAt < this.rewindAt) return false;
            this.rewind = { start: now, band: rnd(12, 20), count: this.ringCount };
            this.rewindDone = true;
        }
        const r = this.rewind;
        const e = now - r.start;
        this.motionAt = now;           // the motion clock does not catch up after the rewind
        if (e >= REWIND_MS) {
            this.rewind = null;
            return false;
        }
        // Newest frame first: the frames play backwards.
        const i = Math.min(r.count - 1, Math.floor(e / (REWIND_MS / r.count)));
        const frame = this.ring[((this.ringHead - 1 - i) % RING + RING) % RING];
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(frame, 0, 0, W, H);

        // Tracking band: a slice moving down the scene, shifted 10 px and brightened.
        const y = (e / REWIND_MS) * (H + r.band) - r.band;
        const yc = Math.max(0, y);
        const hc = Math.min(H, y + r.band) - yc;
        if (hc > 0) {
            const sy = yc * (frame.height / H);
            const sh = hc * (frame.height / H);
            ctx.fillStyle = 'rgba(255,208,218,0.14)';
            ctx.fillRect(0, yc, W, hc);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.5;
            ctx.drawImage(frame, 0, sy, frame.width, sh, 10, yc, W, hc);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
        }
        return true;
    },
};
