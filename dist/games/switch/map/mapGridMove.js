// mapGridMove.js: the player moves on a tile grid. Mixed into MapInteractions.prototype by map/mapInteractions.js.
//   gridMoveMethods: updatePlayerMovement (one step at a time, turn-on-tap, grid snap), tryStep (start a step, or push
//     a boulder when blocked), advanceStep, tryPushBoulder (Opal and the party push rules).
//   canPushBoulders(game): may the current party push boulders (Opal is current, or lends it from the party; mapParty.js hasAbilityOf).
//   isRunning(game) / moveSpeed(game): a run key (Ctrl or Shift) with a direction held doubles the step speed.
// The player is always standing on a tile or in the middle of one step (player.step). No diagonal moves.
// Docs: docs/game-switch-map-interactions.md ("Movement" and "Boulders, holes and puzzle areas").
import { TILE } from './mapData.js';
import { hasAbilityOf } from './mapParty.js';
import { recordTrail } from './mapLine.js';
import { GAME_CONSTANTS } from '../constants.js';

const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_KEYS = {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
};
// Frames a direction must be held while standing still and facing another way before the player steps.
const TURN_HOLD_FRAMES = 6;
// Running: a run key (Ctrl or Shift) with a direction held. Ctrl is the usual key; Shift is the second one, because
// on macOS Ctrl+arrow switches desktops and on Windows Ctrl+W closes the tab.
const RUN_KEYS = ['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight'];
const RUN_MULTIPLIER = GAME_CONSTANTS.PLAYER_RUN_MULTIPLIER;

export { DIR_KEYS, RUN_KEYS };

// Opal (current, or lending her ability from the party on this floor) may push boulders.
export function canPushBoulders(game) {
    return hasAbilityOf(game, 'opal');
}

// True while a run key is held and a movement key (any direction) is held.
export function isRunning(game) {
    const { keys } = game;
    const runHeld = RUN_KEYS.some(code => keys[code]);
    const dirHeld = Object.values(DIR_KEYS).some(codes => codes.some(code => keys[code]));
    return runHeld && dirHeld;
}

// The player's speed this frame in px: walking speed, doubled while running (isRunning).
export function moveSpeed(game) {
    return game.player.speed * (isRunning(game) ? RUN_MULTIPLIER : 1);
}

// True when an NPC box (one tile, at its position) covers the tile at x,y.
function npcOnTile(game, x, y) {
    const t = game.tileSize;
    return (game.npcs || []).some(n => n.position &&
        n.position.x < x + t && n.position.x + t > x && n.position.y < y + t && n.position.y + t > y);
}

export const gridMoveMethods = {
    updatePlayerMovement() {
        const { player, gameState } = this.game;
        player.running = false;
        if (this.game.inCombat || this.game.transition) return;
        if (this.game.dialogueManager.showingMenu) return;
        if (this.game.playerFrozen) return;

        // Something else (a save, a stair warp, a party switch, a teleport) moved the player: drop the step.
        const step = player.step;
        if (step && (player.x !== step.lastX || player.y !== step.lastY)) player.step = null;
        if (!player.step) this.snapToGrid();

        if (player.step) {
            // A finished step lets the next one start in the same frame while a direction is still held.
            if (this.advanceStep()) this.chooseMove(true);
        } else {
            this.chooseMove(false);
        }
        player.isMoving = !!player.step;
        // Followers run with the player (map/mapFollow.js) and the walk animation is faster, only while mid-step and running.
        player.running = player.isMoving && isRunning(this.game);

        const currentChar = gameState.getCurrentCharacter();
        if (!currentChar) return;
        gameState.characterPositions[currentChar.id] = { x: player.x, y: player.y };

        const location = this.getCurrentLocation(player.x, player.y);
        if (location) {
            gameState.visitedLocations = gameState.visitedLocations || {};
            if (!gameState.visitedLocations[location]) {
                gameState.visitedLocations[location] = true;
                this.game.questLogic?.syncAll();
                gameState.save();
            }
        }
    },

    // The most recently pressed held direction (game.dirOrder, gameInput.js). With no press order (keys set without
    // events), the last held of up, down, left, right.
    wantedDirection() {
        const { keys, dirOrder = [] } = this.game;
        const held = (dir) => DIR_KEYS[dir].some(k => keys[k]);
        for (let i = dirOrder.length - 1; i >= 0; i--) {
            if (held(dirOrder[i])) return dirOrder[i];
        }
        let found = null;
        for (const dir of ['up', 'down', 'left', 'right']) {
            if (held(dir)) found = dir;
        }
        return found;
    },

    // Decides what a player who is standing still (or has just finished a step, continuing=true) does this frame.
    chooseMove(continuing) {
        const { player } = this.game;
        const want = this.wantedDirection();
        if (!want) {
            player.turnHold = null;
            return;
        }
        if (want !== player.direction) {
            player.direction = want;
            // Tapping to turn waits TURN_HOLD_FRAMES; a walker turns and steps at once.
            player.turnHold = continuing ? null : 0;
        }
        if (player.turnHold != null) {
            player.turnHold += 1;
            if (player.turnHold < TURN_HOLD_FRAMES) return;
        }
        player.turnHold = null;
        this.tryStep(want);
    },

    // Starts a one-tile step in direction `dir` ('up', 'down', 'left', 'right') from the standing tile. When the
    // target is blocked, tries to push a boulder there and stays put.
    tryStep(dir) {
        const { player, tileSize: t } = this.game;
        const [dx, dy] = STEP[dir];
        const toX = player.x + dx * t;
        const toY = player.y + dy * t;
        player.direction = dir;
        if (this.isBlocked(toX, toY)) {
            this.tryPushBoulder(toX, toY);
            return;
        }
        // The tile being left joins the party trail (map/mapLine.js).
        recordTrail(this.game, Math.round(player.x / t), Math.round(player.y / t));
        player.step = { fromX: player.x, fromY: player.y, toX, toY, dx, dy, lastX: player.x, lastY: player.y };
        this.advanceStep();
    },

    // Moves the player one frame along the step. Returns true when the step finished this frame.
    advanceStep() {
        const { player } = this.game;
        const s = player.step;
        const axis = s.dx ? 'x' : 'y';
        const dir = s.dx || s.dy;
        const target = axis === 'x' ? s.toX : s.toY;
        let value = player[axis] + dir * moveSpeed(this.game);
        const done = (value - target) * dir >= 0;
        if (done) value = target;
        player[axis] = value;
        s.lastX = player.x;
        s.lastY = player.y;
        if (done) {
            player.step = null;
            return true;
        }
        return false;
    },

    // A player standing still but off the grid (after a save, a warp or a teleport) is moved to the nearest tile that
    // is free: the rounded tile first, then the floor/ceil combinations. If none is free, the position is left alone.
    snapToGrid() {
        const { player, tileSize: t } = this.game;
        if (player.x % t === 0 && player.y % t === 0) return;
        const rx = Math.round(player.x / t) * t;
        const ry = Math.round(player.y / t) * t;
        const fx = Math.floor(player.x / t) * t;
        const fy = Math.floor(player.y / t) * t;
        const cx = Math.ceil(player.x / t) * t;
        const cy = Math.ceil(player.y / t) * t;
        const candidates = [[rx, ry], [fx, fy], [fx, cy], [cx, fy], [cx, cy]];
        for (const [x, y] of candidates) {
            if (!this.isBlocked(x, y)) {
                player.x = x;
                player.y = y;
                return;
            }
        }
    },

    // Only Opal (or the party with Opal following on this floor) pushes boulders, one tile at a time. x,y is the
    // tile the player tried to step into; the boulder must be exactly there.
    tryPushBoulder(x, y) {
        const { player, tileSize: t, boulders, holes } = this.game;
        if (this.game.boulderPushing || !canPushBoulders(this.game)) return;

        const boulder = boulders.find(b => b.x === x && b.y === y);
        if (!boulder) return;

        const pushX = Math.sign(x - player.x) * t;
        const pushY = Math.sign(y - player.y) * t;
        const toX = boulder.x + pushX;
        const toY = boulder.y + pushY;
        const occupies = (o) => o.x === toX && o.y === toY;
        // Never into an NPC.
        if (npcOnTile(this.game, toX, toY)) return;
        // An unfilled hole on this floor swallows the boulder.
        const hole = holes.find(h => !h.filled && h.floor === boulder.floor && occupies(h));
        // Floor only: void, stairs, gaps, chests, signs, closed gates and other obstacles stop it.
        const free = hole || (
            this.game.mapTiles[toY / t]?.[toX / t] === TILE.FLOOR &&
            !boulders.some(occupies) &&
            !this.game.chests.some(c => !c.opened && occupies(c)) &&
            !this.game.signs.some(occupies) &&
            !this.game.obstacles.some(o => this.isSolidObstacle(o) && occupies(o)) &&
            !this.game.fillableChasms.some(c => !c.filled && occupies(c)) &&
            !this.game.stairs.some(occupies));
        if (!free) return;

        this.game.boulderPushing = true;
        const { x: startX, y: startY } = boulder;
        const startTime = Date.now();
        const animate = () => {
            const progress = Math.min((Date.now() - startTime) / 250, 1);
            boulder.x = startX + pushX * progress;
            boulder.y = startY + pushY * progress;
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.game.boulderPushing = false;
                if (hole) {
                    const index = boulders.indexOf(boulder);
                    if (index >= 0) boulders.splice(index, 1);
                    hole.filled = true;
                    this.game.showFloatingText(hole.x + t / 2, hole.y, 'The stone fills the hole', '#6a5a7a');
                }
                this.game.saveMapState();
            }
        };
        animate();
    },
};
