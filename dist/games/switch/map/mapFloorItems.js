// mapFloorItems.js: floor items, the captchalogue cards lying on the map (spills, drops and the ones the floors hold).
// Data: gs.floorItems (saved, `{ id, floor, x, y, item, restrictedTo? }`, world tile coords). The floors' `items` lists
// seed it on a new game (setupFloorItems). Design: docs/game-switch-map-sylladex.md ("Floor items").
// The renderer (classic script, mapRenderer.js) calls window.MapFloorItems.draw; interactions import the functions.
import { buildMap, TILE } from './mapData.js';
import { blockedTiles, canStand } from './mapFollow.js';
import { SYLLADEX_ITEMS } from './sylladex/items.js';

// Names not in the sylladex catalogue (map/sylladex/items.js) come from here: the Isabela finds.
const FLOOR_ITEM_NAMES = {
    coldPizza: 'Cold Pizza',
    rubberDuck: 'Rubber Duck',
    glowStick: 'Glow Stick',
    zilliumSandingBlock: 'Zillium Sanding Block',
    yoyo: 'Yo-yo',
    zilliumSantaStatue: 'Zillium Santa Statue',
    bottleCap: 'Bottle Cap',
    lostMitten: 'Lost Mitten',
    aceOfZillyhoo: 'The Ace of Zillyhoo',
};

const FACING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const CARD = { w: 14, h: 18 };
const DROP_SEARCH = 6; // BFS steps from the player's tile when looking for a free tile to drop on

export const floorItemName = (id) => SYLLADEX_ITEMS[id]?.name ?? FLOOR_ITEM_NAMES[id] ?? id;

// Two letters for the card: the first letters of the first two words that aren't 'the' or 'of'.
export function floorItemInitials(name) {
    const words = name.split(/[\s-]+/).filter(w => w && !['the', 'of'].includes(w.toLowerCase()));
    const letters = words.slice(0, 2).map(w => w[0].toUpperCase()).join('');
    return letters || '?';
}

let worldItems = null;
// The world's floor items (mapData.js), built once.
function placedItems() {
    worldItems ??= buildMap().floorItems;
    return worldItems;
}

// Call once after initializeMap(). Seeds gs.floorItems when the save has none (a new game, or an old save), and
// sets gs.dropPosition for spills and drops. Taken items stay gone: a save keeps the array as it is.
export function setupFloorItems(game) {
    const gs = game.gameState;
    if (!Array.isArray(gs.floorItems)) gs.floorItems = placedItems().map(f => ({ ...f }));
    gs.dropPosition = () => dropPositionFor(game);
}

// Where the player stands, in world tile coords (the centre of the 32x32 box).
function playerTile(game) {
    const { player, tileSize: t } = game;
    return { col: Math.floor((player.x + player.width / 2) / t), row: Math.floor((player.y + player.height / 2) / t) };
}

// The floor items on the current floor.
function itemsHere(game) {
    const floor = game.currentFloor;
    if (!floor || !Array.isArray(game.gameState.floorItems)) return [];
    return game.gameState.floorItems.filter(f => f.floor === floor.id);
}

// The item SPACE acts on: the one under the player, else the one the player faces. Null when the sylladex
// (gs.captchalogue) isn't there yet, so the game never offers a pickup it can't make.
function targetItem(game) {
    if (typeof game.gameState.captchalogue !== 'function') return null;
    const here = itemsHere(game);
    if (!here.length) return null;
    const { col, row } = playerTile(game);
    const face = FACING[game.player.direction];
    const under = here.find(f => f.x === col && f.y === row);
    if (under) return under;
    if (!face) return null;
    return here.find(f => f.x === col + face[0] && f.y === row + face[1]) ?? null;
}

// SPACE: take the floor item the player stands on or faces. Returns true when SPACE was used.
export function floorItemInteraction(game) {
    const hit = targetItem(game);
    if (!hit) return false;
    const { gameState: gs, tileSize: t } = game;
    const who = gs.getCurrentCharacter();
    const at = { x: hit.x * t, y: hit.y * t };
    const name = floorItemName(hit.item);
    if (hit.restrictedTo && !hit.restrictedTo.includes(who.id)) {
        const names = hit.restrictedTo.map(id => id[0].toUpperCase() + id.slice(1)).join(' or ');
        game.showFloatingText(at.x + t / 2, at.y, `Only ${names} can take that`, '#ff6666');
        return true;
    }
    // A pickup is refused when the deck and hands are full (a chest or a reward would spill instead).
    const res = gs.captchalogue(who.id, hit.item, { restrictedTo: hit.restrictedTo, refuse: true });
    if (res.ok) {
        gs.removeFloorItem(hit.id);
        game.showFloatingText(at.x + t / 2, at.y, `Captchalogued ${name}!`, '#5db473');
    } else {
        game.showFloatingText(at.x + t / 2, at.y, res.message || `${name} won't fit`, '#ff6666');
    }
    if (res.spilled?.length) {
        game.showFloatingText(at.x + t / 2, at.y - 20, `Spilled: ${res.spilled.join(', ')}`, '#e0b060');
    }
    return true;
}

// The prompt for the floor item SPACE would take, or null (same shape as the chest prompt in mapInteractions.js).
export function floorItemPrompt(game) {
    const hit = targetItem(game);
    if (!hit) return null;
    const t = game.tileSize;
    return { x: hit.x * t + t / 2, y: hit.y * t + t + 4, label: `SPACE: Captchalogue ${floorItemName(hit.item)}` };
}

// gs.dropPosition: the player's tile when no floor item is on it, else the nearest tile a follower could stand on
// that holds no floor item (BFS up to DROP_SEARCH steps). Null when there is none.
export function dropPositionFor(game) {
    const floor = game.currentFloor;
    if (!floor) return null;
    const taken = new Set(game.gameState.floorItems.filter(f => f.floor === floor.id).map(f => `${f.x},${f.y}`));
    const blocked = blockedTiles(game);
    const start = playerTile(game);
    const seen = new Set([`${start.col},${start.row}`]);
    let frontier = [start];
    for (let step = 0; step <= DROP_SEARCH && frontier.length; step++) {
        const next = [];
        for (const c of frontier) {
            if (canStand(game, floor, blocked, c.col, c.row) && !taken.has(`${c.col},${c.row}`)) {
                return { floor: floor.id, x: c.col, y: c.row };
            }
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const n = { col: c.col + dc, row: c.row + dr };
                const k = `${n.col},${n.row}`;
                if (seen.has(k)) continue;
                seen.add(k);
                if (n.col < floor.x || n.row < floor.y || n.col >= floor.x + floor.width || n.row >= floor.y + floor.height) continue;
                if (game.mapTiles[n.row]?.[n.col] !== TILE.FLOOR) continue;
                next.push(n);
            }
        }
        frontier = next;
    }
    return null;
}

// Renderer: a small white captchalogue card on each floor item of this floor (under characters, over the floor).
// Coordinates: world tile coords, drawn at tile size `t` minus the camera.
function drawFloorItems(ctx, canvas, camera, floor, items, t) {
    if (!floor || !Array.isArray(items)) return;
    const prevSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const it of items) {
        if (it.floor !== floor.id) continue;
        const sx = Math.round(it.x * t - camera.x + (t - CARD.w) / 2);
        const sy = Math.round(it.y * t - camera.y + (t - CARD.h) / 2);
        if (sx + CARD.w < 0 || sy + CARD.h < 0 || sx > canvas.width || sy > canvas.height) continue;
        const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(sx + dx, sy + dy, w, h); };
        rect('rgba(0,0,0,0.3)', 1, CARD.h, CARD.w - 2, 2);  // shadow on the floor
        rect('#2a1448', 0, 0, CARD.w, CARD.h);              // outline
        rect('#ffffff', 1, 1, CARD.w - 2, CARD.h - 2);      // card
        rect('#3f9e4a', 1, 1, CARD.w - 2, 4);               // green top band
        const initials = floorItemInitials(floorItemName(it.item));
        ctx.fillStyle = '#2a1448';
        ctx.font = 'bold 7px monospace';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(initials, sx + Math.round((CARD.w - ctx.measureText(initials).width) / 2), sy + CARD.h - 4);
    }
    ctx.imageSmoothingEnabled = prevSmoothing;
}

window.MapFloorItems = { draw: drawFloorItems };
