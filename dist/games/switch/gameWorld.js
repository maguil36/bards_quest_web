// gameWorld.js: world methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { buildMap } from './map/mapData.js';
import { CHARACTERS } from './map/mapCharacters.js';
import { initGaps, gapSaveState } from './map/mapGaps.js';
import { signalTurnedOn } from './map/mapLevers.js';
import { petPockets } from './map/mapPetPockets.js';

export const gameWorldMethods = {
    saveChestStates() {
        this.mapInteractions.saveChestStates();
    },

    restoreChestStates() {
        this.mapInteractions.restoreChestStates();
    },

    async loadCharacterSprites(characterId) {
        const sprites = {
            forward_still: new Image(),
            forward_left: new Image(),
            forward_right: new Image(),
            back_left: new Image(),
            back_right: new Image(),
            side_still: new Image(),
            side_walk: new Image()
        };

        sprites.forward_still.src = `images/map/characters/${characterId}/${characterId}_foward_still.png`;
        sprites.forward_left.src = `images/map/characters/${characterId}/${characterId}_foward_left.png`;
        sprites.forward_right.src = `images/map/characters/${characterId}/${characterId}_foward_right.png`;
        sprites.back_left.src = `images/map/characters/${characterId}/${characterId}_back_left.png`;
        sprites.back_right.src = `images/map/characters/${characterId}/${characterId}_back_right.png`;
        sprites.side_still.src = `images/map/characters/${characterId}/${characterId}_side_still.png`;
        sprites.side_walk.src = `images/map/characters/${characterId}/${characterId}_side_walk.png`;

        await Promise.all(
            Object.values(sprites).map(img => new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = () => {
                    console.warn(`Failed to load ${characterId} sprite:`, img.src);
                    resolve();
                };
            }))
        );

        return sprites;
    },

    async loadSprites() {
        this.sprites = {
            characters: {},
            npcs: {},
            backgrounds: {}
        };

        for (const charId of Object.keys(CHARACTERS)) {
            this.sprites.characters[charId] = await this.loadCharacterSprites(charId);
        }

        for (const npc of this.npcs) {
            if (Object.keys(CHARACTERS).includes(npc.id)) {
                this.sprites.npcs[npc.id] = await this.loadCharacterSprites(npc.id);
            } else {
                this.sprites.npcs[npc.id] = this.createHumanSpriteSheet(npc.color || '#888');
            }
        }

        this.spritesLoaded = true;
    },

    // Human sprite sheet generator: 4 directions x 4 frames = 16 tiles
    // Each frame is 32x32, sheet is 128x128
    createHumanSpriteSheet(color) {
        const tile = 32;
        const cols = 4; // frames per direction
        const rows = 4; // directions: 0=down,1=left,2=right,3=up
        const canvas = document.createElement('canvas');
        canvas.width = tile * cols;
        canvas.height = tile * rows;
        const ctx = canvas.getContext('2d');

        // Draw a simple human made of shapes: head, body, limbs
        // Vary limb positions by frame to simulate a walk cycle
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = col * tile;
                const y = row * tile;
                this.renderer.drawHumanFrame(ctx, x, y, tile, color, row, col);
            }
        }
        return canvas;
    },

    initializeMap() {
        const world = buildMap();
        const t = this.tileSize;
        const scale = (item) => ({ ...item, x: item.x * t, y: item.y * t });

        // The world is every floor side by side; sizes come from it, not from the constants.
        this.mapCols = world.cols;
        this.mapRows = world.rows;
        this.mapWidth = world.cols * t;
        this.mapHeight = world.rows * t;

        this.mapTiles = world.tiles;
        this.rooms = world.rooms;   // floors, in tile units
        this.stairs = world.stairs.map(s => ({
            ...scale(s), arrive: { x: s.arrive.x * t, y: s.arrive.y * t }
        }));
        this.signs = world.signs.map(scale);
        this.chests = world.chests.map(scale);
        this.obstacles = world.obstacles.map(scale);
        // Every gap object; initGaps (map/mapGaps.js) makes fillableChasms from the ones that exist now.
        this.chasmObjects = world.chasms.map(scale);
        this.holes = (world.holes || []).map(h => ({ ...scale(h), filled: false }));
        // Boulder puzzle rooms; map/mapPuzzleReset.js rolls their boulders back when they are out of view.
        this.puzzleAreas = (world.puzzleAreas || []).map(a => ({ ...a }));
        // Dreamer rooms (world tile rects): inside one, borrowed verbs do nothing (map/mapParty.js inDreamerRoom).
        this.dreamerRooms = (world.dreamerRooms || []).map(r => ({ ...r }));
        // Pet pockets and flaps (map/mapPetPockets.js, map/mapPetFlaps.js). Tile coords, like the checker reads them.
        this.petPockets = petPockets(world);
        this.flapKeys = new Set(world.flaps.map(f => `${f.x},${f.y}`));
        this.plates = world.plates.map(scale);
        this.decor = world.decor.map(scale);
        this.pads = world.pads.map(scale);

        // Cleared obstacles, filled gaps, pushed boulders and latched signals stay that way. A lever is on while its
        // signal is latched (it toggles, so it is not in `cleared`).
        const saved = this.gameState.mapState || {};
        this.latchedSignals = new Set(saved.signals || []);
        const cleared = new Set(saved.cleared || []);
        this.obstacles.forEach(o => {
            if (o.type === 'lever') {
                o.pulled = this.latchedSignals.has(o.signal);
                return;
            }
            if (!cleared.has(`${o.x}_${o.y}`)) return;
            if (o.type === 'target') o.hit = true;
            else o.broken = true;
        });
        initGaps(this, saved);
        const holesFilled = new Set(saved.holesFilled || []);
        this.holes.forEach(h => { h.filled = holesFilled.has(`${h.x}_${h.y}`); });
        // Where each boulder starts (a puzzle area puts it back when out of view). Boulders that fell into a hole
        // are not in this.boulders any more, so a saved list is the only record of them.
        this.boulderStarts = world.boulders.map(b => {
            const home = b.home || b;
            return { x: b.x * t, y: b.y * t, floor: b.floor, home: { x: home.x * t, y: home.y * t } };
        });
        this.boulders = saved.boulders
            ? saved.boulders.map(b => ({ ...b, home: b.home ? { ...b.home } : undefined }))
            : this.boulderStarts.map(b => ({ ...b, home: { ...b.home } }));

        this.agents = world.agents.map(agent => {
            const agentX = agent.x * t;
            const agentY = agent.y * t;
            const agentKey = `${agentX}_${agentY}`;
            const isAlerted = this.gameState.alertedAgents?.includes(agentKey);
            return {
                ...agent,
                x: agentX,
                y: agentY,
                spawnX: agentX,
                spawnY: agentY,
                alerted: isAlerted,
                alertTime: isAlerted ? Date.now() : undefined,
                chasing: this.gameState.chasingAgents?.includes(agentKey),
                defeated: this.gameState.defeatedAgents?.includes(agentKey)
            };
        });
    },

    saveMapState() {
        const id = (o) => `${o.x}_${o.y}`;
        this.gameState.mapState = {
            cleared: this.obstacles.filter(o => o.type !== 'lever' && (o.broken || o.hit)).map(id),
            filled: this.fillableChasms.filter(c => c.filled).map(id),
            gaps: gapSaveState(this),
            holesFilled: this.holes.filter(h => h.filled).map(id),
            boulders: this.boulders.map(({ x, y, floor, home }) => ({ x, y, floor, home })),
            signals: [...this.latchedSignals]
        };
        this.gameState.save();
    },

    // ---- Floors ----

    // The floor (tile-unit rect, see this.rooms) that contains a pixel point, or null in the void.
    getFloorAt(px, py) {
        const col = px / this.tileSize;
        const row = py / this.tileSize;
        return this.rooms.find(f => col >= f.x && col < f.x + f.width && row >= f.y && row < f.y + f.height) || null;
    },

    // Makes `floor` the current floor. Snaps the camera and resets guards left behind on the old floor.
    setCurrentFloor(floor) {
        const from = this.currentFloor;
        if (!floor || floor === from) return;
        this.currentFloor = floor;
        this.mapInteractions.snapCamera();
        if (from) {
            this.mapAI.resetAgentsOn(from.id);
            this.onFloorChanged?.(from, floor);
        }
    },

    trackCurrentFloor() {
        const { player } = this;
        this.setCurrentFloor(this.getFloorAt(player.x + player.width / 2, player.y + player.height / 2));
    },

    // ---- Signals (named switches shared by every floor) ----

    // Includes plates that are held down right now (see map/mapSignals.js).
    isSignalOn(name) {
        return this.signals.isOn(name);
    },

    // Latches a signal on: a lever, target or seal turned it on. The signal's effects (bars, gaps) happen here.
    // Saving is up to the caller (saveMapState). A lever is pushed back by pullLever (map/mapLevers.js).
    latchSignal(name) {
        if (!name || this.latchedSignals.has(name)) return;
        this.latchedSignals.add(name);
        signalTurnedOn(this, name);
        this.refreshGates();
    },

    // Recomputes plates and gates, announcing any gate that changed.
    refreshGates() {
        this.signals.refreshGates();
    }
};
