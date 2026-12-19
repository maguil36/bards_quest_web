// Signals, plates, rocks and gates. A signal is a name. It is on when it is latched (levers, targets and seals latch;
// a lever's latch is cleared again when it is pushed back), when a plate that emits it is held (or still timing out),
// or when a rock on a plate is unbroken. A gate is open by the rule in map/mapObstacleRules.js (gateWanted).
// Signal names are global, so a gate on one floor can be opened from another.
// Docs: docs/game-switch-map-interactions.md ("Signals, plates and gates").
import { gateWanted } from './mapObstacleRules.js';
import { updatePendingGaps } from './mapGaps.js';

// A plate's signal is on while it is held, and for `timed` seconds after (a quarter of that while Victor is played).
const plateOn = (p) => !!p.pressed || (p.holdLeft ?? 0) > 0;

export class MapSignals {
    constructor(game) {
        this.game = game;
        this.lastAt = null;
    }

    // Is the named signal on right now?
    isOn(name) {
        const { game } = this;
        return game.latchedSignals.has(name) ||
            game.plates.some(p => p.signal === name && plateOn(p)) ||
            game.obstacles.some(o => o.type === 'rock' && o.signal === name && !o.broken);
    }

    // Recomputes plates, levers, pending gap falls and gates. Called every tick, and when a signal latches
    // (announce: true), and once on load (announce: false, so reloading does not replay gate sounds or messages).
    sync({ announce }) {
        const { game } = this;
        const t = game.tileSize;
        const now = performance.now();
        const dt = this.lastAt === null ? 0 : Math.min(0.1, Math.max(0, (now - this.lastAt) / 1000));
        this.lastAt = now;
        const speed = game.gameState?.currentCharacter === 'victor' ? 0.25 : 1;
        const boxes = this.occupants();

        for (const plate of game.plates) {
            const here = `${plate.x / t},${plate.y / t}`;
            const pressedNow = boxes.some(b => {
                const c = centreTile(b, t);
                return this.countsFor(plate, b) && `${c.col},${c.row}` === here;
            });
            const wasPressed = !!plate.pressed;
            plate.pressed = pressedNow;
            if (pressedNow) plate.holdLeft = plate.timed ?? 0;
            else if ((plate.holdLeft ?? 0) > 0) plate.holdLeft = Math.max(0, plate.holdLeft - dt * speed);
            // A latch plate turns its lever on while it is held (the lever stays on when the plate is let go).
            if (pressedNow && !wasPressed && plate.latch && !game.latchedSignals.has(plate.latch)) {
                game.latchSignal(plate.latch);
            }
        }

        for (const o of game.obstacles) if (o.type === 'lever') o.pulled = game.latchedSignals.has(o.signal);
        updatePendingGaps(game);

        const shown = new Set();
        for (const gate of game.obstacles) {
            if (gate.type !== 'gate') continue;
            const standing = boxes.some(b => overlaps(b, gate, t));
            const wanted = gateWanted(gate, (name) => this.isOn(name)) || (!!gate.open && standing);
            if (wanted === !!gate.open) continue;
            gate.open = wanted;
            if (announce) {
                const message = this.gateMessage(gate, wanted);
                if (message && !shown.has(message.text)) {
                    shown.add(message.text);
                    game.showFloatingText(game.player.x + game.player.width / 2, game.player.y - 40, message.text, message.color);
                }
            }
        }
    }

    // Used by latchSignal() in gameWorld.js: a lever, target or seal just turned something on or off.
    refreshGates() {
        this.sync({ announce: true });
    }

    // Which boxes a plate counts: a boulder plate only a boulder, an `only` plate only that character, a pet plate only
    // the pet (boxes are built by occupants()). Other plates take anyone on them.
    countsFor(plate, box) {
        if (box.kind === 'pet') return !!plate.petOnly;
        if (plate.petOnly) return false;
        if (plate.boulder) return box.kind === 'boulder';
        if (plate.only) return box.who === plate.only;
        return true;
    }

    // Everything that can hold a plate or a gate open, as pixel boxes: the player, every boulder and every
    // character standing still (a waiting party member, or anyone who left the team or was left behind). A follower is no
    // weight: it walks off the plate after you, and the gate would shut you in. The lost pet is no weight either.
    // A follower caught in a gate as it shuts can still walk out (mapFollow.js starts its path from its own tile).
    occupants() {
        const { player, npcs = [], boulders = [], tileSize: t, gameState } = this.game;
        const boxes = [{ x: player.x, y: player.y, w: player.width, h: player.height, who: gameState?.currentCharacter, kind: 'player' }];
        for (const npc of npcs) {
            if (!npc.position || npc.id === 'pet' || gameState?.partyMode?.(npc.id) === 'follow') continue;
            boxes.push({ x: npc.position.x, y: npc.position.y, w: t, h: t, who: npc.id, kind: 'npc' });
        }
        for (const boulder of boulders) boxes.push({ x: boulder.x, y: boulder.y, w: t, h: t, who: 'boulder', kind: 'boulder' });
        // A pet in its pocket is a weight on the pocket's petOnly plate only (map/mapPetFlaps.js).
        const pet = npcs.find(n => n.id === 'pet');
        if (gameState?.petPocket && pet?.position) boxes.push({ x: pet.position.x, y: pet.position.y, w: t, h: t, who: 'pet', kind: 'pet' });
        return boxes;
    }

    // Text for a gate change. Gates on the current floor are described; others only ever report
    // that something opened somewhere else.
    gateMessage(gate, open) {
        if (gate.floor === this.game.currentFloor?.id) {
            return open
                ? { text: 'A gate grinds open.', color: '#a0e080' }
                : { text: 'A gate slams shut.', color: '#ff6666' };
        }
        return open ? { text: 'Somewhere far off, a gate grinds open.', color: '#d9a441' } : null;
    }
}

// Tile (in tile units) under the middle of a pixel box.
export function centreTile(box, t) {
    return {
        col: Math.floor((box.x + box.w / 2) / t),
        row: Math.floor((box.y + box.h / 2) / t),
    };
}

// Does a pixel box overlap a tile-sized object?
function overlaps(box, obj, t) {
    return box.x < obj.x + t && box.x + box.w > obj.x &&
        box.y < obj.y + t && box.y + box.h > obj.y;
}
