// Verifies the map is completable. Run from public/games/switch: node map/checkMap.mjs
import { buildMap, SPAWNS, TILE } from './mapData.js';

const world = buildMap(160, 160);
const key = (x, y) => `${x},${y}`;
let failures = 0;
const check = (ok, message) => { if (!ok) { failures++; console.log('FAIL:', message); } };

// Flood fill from the hall. `passes` names the obstacle kinds that no longer block.
function reach(passes) {
    const blocked = new Set([
        ...world.obstacles.filter(o => o.type === 'target' || !passes.includes(o.type)).map(o => key(o.x, o.y)),
        ...(passes.includes('chasm') ? [] : world.chasms.map(c => key(c.x, c.y))),
        ...(passes.includes('boulder') ? [] : world.boulders.map(b => key(b.x, b.y))),
    ]);
    const start = [SPAWNS.opal.x / 32, SPAWNS.opal.y / 32];
    const seen = new Set([key(...start)]);
    const queue = [start];
    while (queue.length) {
        const [x, y] = queue.pop();
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            if (world.tiles[ny]?.[nx] === TILE.FLOOR && !blocked.has(key(nx, ny)) && !seen.has(key(nx, ny))) {
                seen.add(key(nx, ny));
                queue.push([nx, ny]);
            }
        }
    }
    return seen;
}

const all = reach(['rubble', 'growth', 'gate', 'chasm', 'boulder']);
world.chests.forEach(c => check(all.has(key(c.x, c.y)), `chest ${c.item} unreachable`));
world.agents.forEach(a => check(all.has(key(a.x, a.y)), `guard ${a.type} at ${a.x},${a.y} unreachable`));
world.rooms.forEach(r => check([...all].some(k => {
    const [x, y] = k.split(',').map(Number);
    return x > r.x && x < r.x + r.width - 1 && y > r.y && y < r.y + r.height - 1;
}), `room ${r.id} unreachable`));

// What the starting character can get without any other ability (boulders count as passable).
const opalOnly = reach(['boulder']);
const found = item => { const c = world.chests.find(c => c.item === item); return opalOnly.has(key(c.x, c.y)); };
check(found('lost_pet'), 'lost_pet must be reachable at the start');
check(world.agents.some(a => ['dd', 'ss', 'hb', 'cd'].includes(a.type) && opalOnly.has(key(a.x, a.y))), 'a boss must be reachable at the start');
check(found('necessary_item') === false, 'vault should need another character');
for (const item of ['zillian_zillium', 'finalWeapon', 'guidebook', 'queen_map']) check(!found(item), `${item} should need an ability`);

// Every open floor tile, sign and guard patrol must make sense.
world.tiles.forEach((row, y) => row.forEach((t, x) => {
    if (t === TILE.FLOOR && !all.has(key(x, y)) && !world.obstacles.some(o => o.type === 'target' && o.x === x && o.y === y)) {
        check(false, `floor ${x},${y} is cut off`);
    }
}));
world.agents.forEach(a => {
    const [from, to] = [a.patrolPath[0], a.patrolPath.at(-1)];
    for (let x = Math.min(from[0], to[0]); x <= Math.max(from[0], to[0]); x++) {
        check(world.tiles[a.y][x] === TILE.FLOOR, `patrol of ${a.type} leaves the floor at ${x},${a.y}`);
    }
});

// Boulder pockets must be solvable by pushing alone (no teleport), the way the game moves boulders.
function solvable(roomId, item) {
    const room = world.rooms.find(r => r.id === roomId);
    const goal = world.chests.find(c => c.item === item && c.x > room.x && c.x < room.x + room.width && c.y > room.y && c.y < room.y + room.height);
    const solid = new Set([...world.chests, ...world.signs, ...world.obstacles, ...world.chasms].map(o => key(o.x, o.y)));
    const floor = (x, y) => x > room.x && x < room.x + room.width - 1 && y > room.y && y < room.y + room.height - 1 && world.tiles[y][x] === TILE.FLOOR;
    const inRoom = world.boulders.filter(b => floor(b.x, b.y)).map(b => key(b.x, b.y));
    const queue = [[room.x + 8, room.y + 6, inRoom]];
    const seen = new Set();
    while (queue.length && seen.size < 400000) {
        const [x, y, boulders] = queue.shift();
        if (Math.abs(x - goal.x) + Math.abs(y - goal.y) === 1) return true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (!floor(nx, ny) || solid.has(key(nx, ny))) continue;
            let next = boulders;
            const hit = boulders.indexOf(key(nx, ny));
            let px = nx, py = ny;
            if (hit >= 0) {
                const bx = nx + dx, by = ny + dy;
                if (!floor(bx, by) || solid.has(key(bx, by)) || boulders.includes(key(bx, by))) continue;
                next = boulders.map((b, i) => (i === hit ? key(bx, by) : b));
                [px, py] = [x, y];
            }
            const state = `${px},${py}|${[...next].sort()}`;
            if (!seen.has(state)) { seen.add(state); queue.push([px, py, next]); }
        }
    }
    return false;
}
check(solvable('tutorial', 'puzzlePiece'), 'tutorial boulder pocket cannot be solved');
check(solvable('gallery', 'shieldOfValor'), 'gallery shield pocket cannot be solved');
check(solvable('gallery', 'lost_pet'), 'gallery lost_pet pocket cannot be solved');

const spawnsOk = Object.values(SPAWNS).every(p => world.tiles[p.y / 32][p.x / 32] === TILE.FLOOR);
check(spawnsOk, 'a spawn is not on floor');

console.log(failures ? `${failures} problem(s)` : `OK: ${world.rooms.length} rooms, ${world.chests.length} chests, ${world.agents.length} guards`);
process.exit(failures ? 1 : 0);
