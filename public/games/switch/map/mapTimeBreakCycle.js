// Time break cycles (map/mapTimeBreak.js): which character is central, where the cycle's moment starts (floor, spot,
// facing, the trailing party and the guards), the actors for each cycle, the characters parked while the floor is
// drawn, and the static sound (audio/victor.mp3) of the break. Mixed into TimeBreak.prototype; `this` is the TimeBreak.
import { CHARACTERS, NPCS } from './mapCharacters.js';
import { SPAWN_FACING, TILE } from './mapData.js';
import { OFF, DIR_NAMES, DIRS, rnd, pick, shuffle, inRect } from './mapTimeBreakMotion.js';

const STATIC_URL = 'audio/victor.mp3';   // the static of the break (played from a random point during SPREAD, ALONE and FREEZE)
const STATIC_CLIP_S = 8;                 // a random start leaves at least this much of the file
const NO_STATIC_VOLUME = 0.5;            // used when there is no AudioManager
const ROAM_MIN = 40;                     // the ALONE stretch needs at least this many reachable tiles from the spot
const ROAM_TRIES = 60;                   // random floors and spots tried for a big enough roam area

export const timeBreakCycle = {
    cycleInit() {
        this.sfx = null;
        this.centralQueue = [];
        this.lastCharacter = null;
    },

    cycleStop() {
        this.pauseStatic();
    },

    // The first cycle starts from where the player is: current character, floor and position, no jump.
    cycleFirst(now) {
        this.lastCharacter = this.game.gameState.currentCharacter;
        this.motionCycleStart(now, this.buildActors());
    },

    // The next cycle's setup, run at the snap's impact: another character is central and a new moment is placed.
    cycleSetup(now) {
        this.cycle++;
        this.chooseCentral();
        this.placeCycle();
        this.motionCycleStart(now, this.buildActors());
    },

    // The central character never repeats twice in a row. The NPC list is rebuilt without the central character,
    // as the game does on a switch, so the central character's own NPC is not on the map.
    chooseCentral() {
        const g = this.game;
        const gs = g.gameState;
        if (!this.centralQueue.length) {
            this.centralQueue = shuffle(Object.keys(CHARACTERS).filter(id => {
                const c = CHARACTERS[id];
                return c && !c.isFinalCharacter && id !== 'pet';
            }));
        }
        let next = this.centralQueue.shift();
        if (next === this.lastCharacter && this.centralQueue.length) {
            this.centralQueue.push(next);
            next = this.centralQueue.shift();
        }
        this.lastCharacter = next;
        // Direct assignment, not switchToCharacter (which starts break logic); saving is already off in a break.
        gs.currentCharacter = next;
        g.npcs = NPCS.filter(npc => npc.id !== next).map(npc => ({
            ...npc,
            position: { ...npc.position },
            animationFrame: 0,
            animationTimer: 0,
            direction: SPAWN_FACING[npc.id] || 'down',
        }));
        if (g.dialogueManager) g.dialogueManager.npcs = g.npcs;
        if (g.sprites) {
            if (!g.sprites.npcs) g.sprites.npcs = {};
            for (const npc of g.npcs) {
                if (!g.sprites.npcs[npc.id] && g.sprites.characters && g.sprites.characters[npc.id]) {
                    g.sprites.npcs[npc.id] = g.sprites.characters[npc.id];
                }
            }
        }
    },

    // A random floor and open spot facing a random way, with the party trailing and the guards facing them. The spot
    // is one whose ALONE stretch can roam at least ROAM_MIN tiles (the best found after ROAM_TRIES).
    placeCycle() {
        const g = this.game;
        const t = g.tileSize;
        let best = null;
        for (let i = 0; i < ROAM_TRIES; i++) {
            const floor = pick(g.rooms);
            const spot = this.pickSpot(floor);
            const area = this.roamArea(floor, spot);
            if (!best || area > best.area) best = { floor, spot, area };
            if (area >= ROAM_MIN) break;
        }
        const { floor, spot } = best;
        const dir = pick(DIR_NAMES);
        g.player.x = spot.x * t;
        g.player.y = spot.y * t;
        g.player.direction = dir;
        g.player.isMoving = false;
        g.setCurrentFloor(floor);
        g.mapInteractions.snapCamera();
        const taken = new Set([`${spot.x},${spot.y}`]);
        this.placeFollowers(spot, dir, floor, taken);
        this.placeGuards(spot, dir, floor, taken);
    },

    // The actors on screen this cycle: the player first, then the NPCs and guards on the current floor.
    buildActors() {
        const g = this.game;
        const t = g.tileSize;
        const floor = g.currentFloor;
        const tileOf = (pos) => ({ x: Math.round(pos.x / t), y: Math.round(pos.y / t) });
        const onFloor = (pos) => pos.x > OFF / 2 && inRect(floor, pos, t);
        const player = {
            kind: 'player', pos: g.player, face: g.player, dir: g.player.direction || 'down',
            track: [tileOf(g.player)], s: 0, speed: 0, beh: 'stop', behEnd: 0,
            hist: [], ghosts: [], walkAcc: 0, stutterPhase: rnd(0, 100),
        };
        const actors = [player];
        for (const n of g.npcs || []) {
            if (n && n.position && onFloor(n.position)) actors.push({ kind: 'npc', pos: n.position, face: n });
        }
        for (const a of g.agents || []) {
            if (a && !a.defeated && onFloor(a)) actors.push({ kind: 'guard', pos: a, face: a });
        }
        return actors;
    },

    // Characters are parked off the map while the floor alone is drawn; restoreCharacters puts them back.
    parkCharacters() {
        const g = this.game;
        const saved = [];
        const park = (obj) => {
            saved.push([obj, obj.x, obj.y]);
            obj.x = OFF;
            obj.y = OFF;
        };
        park(g.player);
        for (const n of g.npcs || []) {
            if (n && n.position) park(n.position);
        }
        for (const a of g.agents || []) {
            if (a) park(a);
        }
        return saved;
    },

    restoreCharacters(saved) {
        for (const [obj, x, y] of saved) {
            obj.x = x;
            obj.y = y;
        }
    },

    // The static: a random start point (or 0 when the length is unknown), volume from the game's settings.
    playStatic() {
        try {
            if (!this.sfx) {
                this.sfx = new Audio(STATIC_URL);
                this.sfx.preload = 'auto';
            }
            const am = this.game.audioManager;
            this.sfx.volume = am ? (am.isMuted ? 0 : am.getSfxVolume()) : NO_STATIC_VOLUME;
            const d = this.sfx.duration;
            this.sfx.currentTime = Number.isFinite(d) && d > STATIC_CLIP_S ? rnd(0, d - STATIC_CLIP_S) : 0;
            const p = this.sfx.play();
            if (p && p.catch) p.catch(() => {});
        } catch (_) {
            // No audio: the break stays silent.
        }
    },

    pauseStatic() {
        try {
            if (this.sfx) this.sfx.pause();
        } catch (_) {
            // Nothing to pause.
        }
    },

    // The camera target the fixed cycle camera would take for a spot on a floor (the same rule as snapCamera), without
    // moving the player or the camera.
    cameraFor(floor, spot) {
        const g = this.game;
        const saved = { x: g.player.x, y: g.player.y, floor: g.currentFloor };
        g.player.x = spot.x * g.tileSize;
        g.player.y = spot.y * g.tileSize;
        g.currentFloor = floor;
        const target = g.mapInteractions.cameraTarget();
        g.player.x = saved.x;
        g.player.y = saved.y;
        g.currentFloor = saved.floor;
        return target;
    },

    // How many tiles (up to ROAM_MIN) the player can reach from a spot by walking on open floor in view.
    roamArea(floor, spot) {
        const origin = this.cameraFor(floor, spot);
        if (!this.walkable(floor, spot.x, spot.y, origin)) return 0;
        const seen = new Set([`${spot.x},${spot.y}`]);
        const queue = [spot];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        while (queue.length && seen.size < ROAM_MIN) {
            const p = queue.shift();
            for (const [dx, dy] of dirs) {
                const x = p.x + dx;
                const y = p.y + dy;
                const k = `${x},${y}`;
                if (!seen.has(k) && this.walkable(floor, x, y, origin)) {
                    seen.add(k);
                    queue.push({ x, y });
                }
            }
        }
        return seen.size;
    },

    pickSpot(floor) {
        const cross = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let i = 0; i < 200; i++) {
            const x = floor.x + Math.floor(Math.random() * floor.width);
            const y = floor.y + Math.floor(Math.random() * floor.height);
            if (this.isOpen(floor, x, y) && cross.every(([dx, dy]) => this.isOpen(floor, x + dx, y + dy))) return { x, y };
        }
        return { x: Math.floor(floor.x + floor.width / 2), y: Math.floor(floor.y + floor.height / 2) };
    },

    isOpen(floor, x, y) {
        const inside = x >= floor.x && x < floor.x + floor.width && y >= floor.y && y < floor.y + floor.height;
        return inside && this.game.mapTiles[y]?.[x] === TILE.FLOOR;
    },

    placeFollowers(spot, dir, floor, taken) {
        const g = this.game;
        const t = g.tileSize;
        const current = g.gameState.currentCharacter;
        const npcs = (g.npcs || []).filter(n => n && n.position);
        const pool = shuffle(npcs.filter(n => n.id !== current));
        const chosen = pool.slice(0, 1 + Math.floor(Math.random() * 4));
        for (const npc of npcs) {
            if (chosen.includes(npc)) continue;
            npc.position.x = OFF;
            npc.position.y = OFF;
        }
        const [dx, dy] = DIRS[dir];
        chosen.forEach((npc, i) => {
            const k = i + 1;
            const back = { x: spot.x - dx * k, y: spot.y - dy * k };
            const sides = [{ x: back.x + dy, y: back.y + dx }, { x: back.x - dy, y: back.y - dx }];
            const tile = [back, ...sides].find(p => this.isOpen(floor, p.x, p.y)) || spot;
            npc.position.x = tile.x * t;
            npc.position.y = tile.y * t;
            npc.direction = dir;
            taken.add(`${tile.x},${tile.y}`);
        });
    },

    placeGuards(spot, dir, floor, taken) {
        const g = this.game;
        const t = g.tileSize;
        const agents = g.agents || [];
        const chosen = shuffle(agents).slice(0, 1 + Math.floor(Math.random() * 3));
        for (const agent of agents) {
            if (!chosen.includes(agent)) {
                agent.x = OFF;
                agent.y = OFF;
            }
        }
        const alertTime = Date.now();
        for (const agent of chosen) {
            const tile = this.guardSpot(spot, dir, floor, taken);
            if (!tile) {
                agent.x = OFF;
                agent.y = OFF;
                continue;
            }
            taken.add(`${tile.x},${tile.y}`);
            agent.defeated = false;
            agent.chasing = false;
            agent.floor = floor.id;
            agent.x = tile.x * t;
            agent.y = tile.y * t;
            const fx = spot.x - tile.x;
            const fy = spot.y - tile.y;
            agent.direction = Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? 'right' : 'left') : (fy > 0 ? 'down' : 'up');
            agent.alerted = Math.random() < 0.5;
            agent.alertTime = agent.alerted ? alertTime : undefined;
        }
    },

    // A tile 2 to 4 tiles in front of the player or diagonally around them.
    guardSpot(spot, dir, floor, taken) {
        const [dx, dy] = DIRS[dir];
        for (let i = 0; i < 40; i++) {
            let x;
            let y;
            if (Math.random() < 0.5) {
                const d = 2 + Math.floor(Math.random() * 3);
                const side = Math.floor(Math.random() * 3) - 1;
                x = spot.x + dx * d + dy * side;
                y = spot.y + dy * d + dx * side;
            } else {
                x = spot.x + pick([-1, 1]) * (2 + Math.floor(Math.random() * 3));
                y = spot.y + pick([-1, 1]) * (2 + Math.floor(Math.random() * 3));
            }
            if (this.isOpen(floor, x, y) && !taken.has(`${x},${y}`)) return { x, y };
        }
        return null;
    },
};
