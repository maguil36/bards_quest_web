// Signals, plates and gates. A signal is a name; it is on when it is latched (levers, targets and
// seals latch for good) or when a plate that emits it is held down. A gate is open while every
// signal in its `opens` list is on, and never closes on something standing in it.
// Signal names are global, so a gate on one floor can be opened from another.
// Docs: docs/game-switch-map-towers.md ("Signals and gates").

export class MapSignals {
    constructor(game) {
        this.game = game;
    }

    // Is the named signal on right now?
    isOn(name) {
        return this.game.latchedSignals.has(name) ||
            this.game.plates.some(p => p.signal === name && p.pressed);
    }

    // Recomputes plates and gates. Called every tick, and when a signal latches (announce: true),
    // and once on load (announce: false, so reloading does not replay gate sounds or messages).
    sync({ announce }) {
        const { game } = this;
        const t = game.tileSize;
        const boxes = this.occupants();
        const held = new Set(boxes.map(b => {
            const c = centreTile(b, t);
            return `${c.col},${c.row}`;
        }));

        for (const plate of game.plates) {
            plate.pressed = held.has(`${plate.x / t},${plate.y / t}`);
        }

        const shown = new Set();
        for (const gate of game.obstacles) {
            if (gate.type !== 'gate') continue;
            const standing = boxes.some(b => overlaps(b, gate, t));
            const wanted = (gate.opens || []).every(name => this.isOn(name)) || (!!gate.open && standing);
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

    // Used by latchSignal() in game.js: a lever, target or seal just turned something on or off.
    refreshGates() {
        this.sync({ announce: true });
    }

    // Everything that can hold a plate or a gate open, as pixel boxes: the player, the other party
    // members (the lost pet does not count) and every boulder.
    occupants() {
        const { player, npcs = [], boulders = [], tileSize: t } = this.game;
        const boxes = [{ x: player.x, y: player.y, w: player.width, h: player.height }];
        for (const npc of npcs) {
            if (npc.position && npc.id !== 'pet') boxes.push({ x: npc.position.x, y: npc.position.y, w: t, h: t });
        }
        for (const boulder of boulders) boxes.push({ x: boulder.x, y: boulder.y, w: t, h: t });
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
