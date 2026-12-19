// checkMapMechanics.mjs: unit-style checks of the map mechanics, on tiny in-memory floors (no real floor is read except
// the imports). Checks the parser (buildMap: every new marker and field), the gate and sight rules (mapObstacleRules.js),
// and the signal, lever, plate, rock, seal-free gap logic (MapSignals, pullLever, initGaps) on a stub game.
// Run from public/games/switch: node map/checkMapMechanics.mjs   (exit 1 on any failure)
// Docs: docs/game-switch-map-towers.md ("Markers and lists"), docs/game-switch-map-interactions.md.
import { buildMap, TILE } from './mapData.js';
import { gateWanted, obstacleIsSolid, obstacleBlocksSight, obstacleBlocksGuardSight } from './mapObstacleRules.js';
import { MapSignals } from './mapSignals.js';
import { pullLever } from './mapLevers.js';
import { initGaps, gapCost, gapSaveState, DEEP_GAP_COST } from './mapGaps.js';
import { signalTurnedOn } from './mapLevers.js';

let failures = 0;
let checks = 0;
const ok = (cond, message) => {
    checks++;
    if (!cond) {
        failures++;
        console.log(`FAIL: ${message}`);
    }
};
const throws = (fn, pattern, message) => {
    try {
        fn();
        ok(false, `${message} (no error thrown)`);
    } catch (e) {
        ok(pattern.test(e.message), `${message} (got: ${e.message})`);
    }
};

// Pads the rows to one width with floor tiles. Rows are strings of markers (see docs/game-switch-map-towers.md).
const grid = (lines) => {
    const width = Math.max(...lines.map(l => l.length));
    return lines.map(l => l.padEnd(width, '.'));
};

// A tiny base1 with one of each new marker, the lists they need, and the plan-only keys the parser must drop.
const ROWS = grid([
    '12345678......................',
    '.L.|.G.P.r.x.y.O.D.f.|.E.K.....',
    '...............................',
]);
const TEST_FLOOR = {
    id: 'base1',
    name: 'Test floor',
    label: 'test',
    rows: ROWS,
    spawnPoints: {},
    planLabels: ['not read by the game'],
    zones: [{ x0: 0, y0: 0 }],
    levers: [{ signal: 'tLever', oneWay: true, opensFixedBars: [0, 0, 30, 1], planLabel: 'lever A', planColor: '#fff' }],
    gates: [{ opens: ['tLever'], closes: [], alsoOpens: ['tAlso'], solid: true }],
    plates: [{ signal: 'tPlate', timed: 3, latch: 'tLever', only: 'chloe', planNote: 'x' }],
    rockPlates: [{ signal: 'tRock' }],
    fragileGaps: [{ brokenBy: 'tLever' }],
    frames: [{ raisedBy: 'tFrame' }],
    seals: [{ signal: 'tSeal', only: 'austine', byHand: 'tHand', auto: 'tAuto', puzzleType: 'rowcol' }],
    guards: [{ type: 'derseAgent', dir: 'down', range: 3, leaderHp: 0.6 }],
    puzzleAreas: [{ x0: 0, y0: 0, x1: 5, y1: 1, resets: ['rocks', 'gaps'], solvedBy: 'tLever' }, { x0: 6, y0: 0, x1: 8, y1: 1 }],
    dreamerRooms: [{ who: 'alexis', x0: 0, y0: 0, x1: 3, y1: 1 }],
};
const TEST_BASE2 = { id: 'base2', name: 'Test 2F', label: 'test', rows: grid(['p.']) };

const world = buildMap([TEST_FLOOR, TEST_BASE2]);
const floor = world.floors.find(f => f.id === 'base1');
const at = (col, row) => ({ x: floor.x + col, y: floor.y + row, floor: 'base1' });
const same = (a, b) => a.x === b.x && a.y === b.y;
const find = (list, col, row) => list.find(o => same(o, at(col, row)));
const obstacleAt = (col, row) => world.obstacles.find(o => same(o, at(col, row)));
const chasmAt = (col, row) => world.chasms.find(o => same(o, at(col, row)));

// ---- parser ----
const bars = obstacleAt(3, 1);
ok(bars?.type === 'bars', "'|' makes a fixed-bars obstacle");
ok(world.tiles[bars.y][bars.x] === TILE.FLOOR, "'|' is floor (the bars are an obstacle, not a wall)");
const rock = obstacleAt(9, 1);
ok(rock?.type === 'rock' && rock.signal === 'tRock', "'r' makes a rock with the rockPlates signal");
const fragile = chasmAt(11, 1);
ok(fragile?.kind === 'fragile' && fragile.brokenBy === 'tLever' && fragile.filled === false, "'x' makes a fragile gap with brokenBy");
ok(world.tiles[fragile.y][fragile.x] === TILE.FLOOR, "'x' tile is floor until it breaks");
const frame = chasmAt(13, 1);
ok(frame?.kind === 'frame' && frame.raisedBy === 'tFrame', "'y' makes a frame with raisedBy");
ok(world.tiles[frame.y][frame.x] === TILE.VOID, "'y' tile is open sky (void) until raised");
ok(chasmAt(15, 1)?.kind === 'deep', "'O' makes a deep gap");
ok(chasmAt(15, 1)?.kind !== 'gap', "'O' is not the plain gap");
const deep = chasmAt(15, 1);
ok(deep.filled === false, "deep gap starts unfilled");
ok(world.tiles[at(17, 1).y][at(17, 1).x] === TILE.WALL, "'D' is a solid wall");
ok(!obstacleAt(17, 1) && !chasmAt(17, 1), "'D' makes no object (the doors list is not used)");
ok(world.tiles[at(19, 1).y][at(19, 1).x] === TILE.WALL, "'f' (pet flap) is a wall for everyone");
ok(world.flaps.length === 1 && same(world.flaps[0], at(19, 1)), "'f' is recorded in world.flaps for the pet");
const bars2 = obstacleAt(21, 1);
ok(bars2?.type === 'bars', "a second '|' is also fixed bars");
const lever = obstacleAt(1, 1);
ok(lever?.type === 'lever' && lever.signal === 'tLever' && lever.oneWay === true, 'lever: signal and oneWay are kept');
ok(lever.opensFixedBars && lever.opensFixedBars.join() === [floor.x + 0, floor.y + 0, floor.x + 30, floor.y + 1].join(), 'lever: opensFixedBars is a world rectangle');
ok(!('planLabel' in lever) && !('planColor' in lever), 'lever: plan-only keys are dropped');
const gate = obstacleAt(5, 1);
ok(gate?.type === 'gate' && gate.solid === true && gate.shutter === false, 'gate: solid is kept');
ok(gate.closes.length === 0 && gate.alsoOpens.join() === 'tAlso' && gate.opens.join() === 'tLever', 'gate: opens, closes, alsoOpens');
const plate = world.plates.find(p => same(p, at(7, 1)));
ok(plate && plate.timed === 3 && plate.latch === 'tLever' && plate.only === 'chloe', 'plate: timed, latch and only');
ok(!('planNote' in plate), 'plate: plan-only keys are dropped');
ok(plate.petOnly === false && plate.boulder === false, 'plate: petOnly and boulder default off');
const seal = world.obstacles.find(o => o.type === 'seal');
ok(seal && seal.only === 'austine' && seal.byHand === 'tHand' && seal.auto === 'tAuto', 'seal: only, byHand and auto');
const guard = world.agents[0];
ok(guard && guard.leaderHp === 0.6, 'guard: leaderHp is kept');
ok(world.puzzleAreas[0].resets.join() === 'rocks,gaps' && world.puzzleAreas[0].solvedBy === 'tLever', 'puzzleAreas: resets and solvedBy');
ok(world.puzzleAreas[1].resets.join() === 'boulders' && world.puzzleAreas[1].solvedBy === undefined, 'puzzleAreas: resets defaults to boulders');
const room = world.dreamerRooms[0];
ok(room && room.who === 'alexis' && room.x0 === floor.x && room.y1 === floor.y + 1, 'dreamerRooms: world rectangle with who');

const base = (rows, extra = {}) => buildMap([{ id: 'base1', name: 't', label: 't', rows: grid(rows), ...extra }, { id: 'base2', name: 't', label: 't', rows: grid(['p.']) }]);
const SPAWN_ROW = '12345678';
throws(() => base([SPAWN_ROW, 'r']), /rockPlates/, "'r' with no rockPlates entry is an error");
throws(() => base([SPAWN_ROW, 'x'], { fragileGaps: [{}] }), /brokenBy/, "'x' without brokenBy is an error");
throws(() => base([SPAWN_ROW, 'G'], { gates: [{ opens: ['a'], solid: true, shutter: true }] }), /solid or a shutter/, 'a gate cannot be solid and a shutter');
throws(() => base([SPAWN_ROW, 'G'], { gates: [{ opens: [] }] }), /nothing to wait for/, 'a gate with nothing to wait for is an error');
throws(() => base([SPAWN_ROW, 'P'], { plates: [{ signal: 's', timed: 0 }] }), /timed/, 'timed must be above 0');
throws(() => base([SPAWN_ROW], { puzzleAreas: [{ x0: 0, y0: 0, x1: 1, y1: 0, resets: ['lamps'] }] }), /resets must be/, 'an unknown reset kind is an error');
throws(() => base([SPAWN_ROW, 'L'], { levers: [{ signal: 'a', opensFixedBars: [0, 0, 99, 0] }] }), /not inside the floor/, 'opensFixedBars must be inside the floor');
throws(() => base([SPAWN_ROW, 'y'], { frames: [{}] }), /raisedBy/, "'y' without raisedBy is an error");

// ---- gate rule (mapObstacleRules.gateWanted) ----
const on = (...names) => (n) => names.includes(n);
ok(gateWanted({ opens: ['a'], closes: [], alsoOpens: [] }, on('a')) === true, 'gate: opens on -> open');
ok(gateWanted({ opens: ['a'], closes: [], alsoOpens: [] }, on()) === false, 'gate: opens off -> shut');
ok(gateWanted({ opens: ['a', 'b'], closes: [], alsoOpens: [] }, on('a')) === false, 'gate: every opens signal must be on');
ok(gateWanted({ opens: ['a'], closes: ['b'], alsoOpens: [] }, on('a')) === true, 'gate: closes off -> open');
ok(gateWanted({ opens: ['a'], closes: ['b'], alsoOpens: [] }, on('a', 'b')) === false, 'gate: a closes signal on -> shut');
ok(gateWanted({ opens: [], closes: ['b'], alsoOpens: [] }, on()) === true, 'gate: opens [] closes [b] is open until b is on');
ok(gateWanted({ opens: [], closes: ['b'], alsoOpens: [] }, on('b')) === false, 'gate: opens [] closes [b] shuts when b is on');
ok(gateWanted({ opens: ['a'], closes: [], alsoOpens: ['c'] }, on('c')) === true, 'gate: any alsoOpens on -> open');
ok(gateWanted({ opens: ['a'], closes: ['b'], alsoOpens: ['c'] }, on('c', 'b')) === true, 'gate: alsoOpens wins over closes');
ok(gateWanted({ opens: ['a'] }, on('a')) === true, 'gate: missing closes/alsoOpens count as empty (old floors)');

// ---- solid, sight and guard sight (mapObstacleRules.js) ----
const B = { type: 'bars' };
ok(obstacleIsSolid(B) === true && obstacleIsSolid({ ...B, broken: true }) === false, 'bars: solid until broken');
ok(obstacleBlocksSight(B) === false && obstacleBlocksSight(B, true) === false, 'bars: see-through for shots and teleports');
ok(obstacleBlocksGuardSight(B) === false, 'bars: see-through for guards');
const dgate = { type: 'gate', open: false };
ok(obstacleBlocksSight(dgate, false) === true, 'default gate shut: a shot is stopped');
ok(obstacleBlocksSight(dgate, true) === false, 'default gate shut: a teleport passes');
ok(obstacleIsSolid(dgate) === true && obstacleIsSolid({ ...dgate, open: true }) === false, 'default gate: solid until open');
const sgate = { type: 'gate', solid: true, open: false };
ok(obstacleBlocksSight(sgate, true) === true && obstacleBlocksGuardSight(sgate) === true, 'solid gate shut: blocks teleports and guard sight');
ok(obstacleBlocksSight({ ...sgate, open: true }, true) === false, 'solid gate open: sight passes');
const shutter = { type: 'gate', shutter: true, open: false };
ok(obstacleIsSolid({ ...shutter, open: true }) === true, 'shutter open: still not walkable');
ok(obstacleBlocksSight({ ...shutter, open: true }) === false, 'shutter open: see-through');
ok(obstacleBlocksSight({ ...shutter, open: false }, true) === true, 'shutter shut: a wall for teleports too');
ok(obstacleBlocksGuardSight({ ...shutter, open: true }) === false, 'shutter open: guards see through');
ok(obstacleBlocksSight({ type: 'rock' }) === true && obstacleIsSolid({ type: 'rock' }) === true, 'rock: solid and blocks sight while whole');
ok(obstacleBlocksSight({ type: 'rock', broken: true }) === false, 'rock: broken lets sight and walks through');

// ---- signals, plates, rocks and levers on a stub game ----
const T = 32;
// Builds a stub game with the same fields the real one has (gameWorld.js), from a built world.
function stubGame(w, { character = 'chloe' } = {}) {
    const game = {
        tileSize: T,
        obstacles: w.obstacles.map(o => ({ ...o, x: o.x * T, y: o.y * T })),
        plates: w.plates.map(p => ({ ...p, x: p.x * T, y: p.y * T })),
        chasmObjects: w.chasms.map(c => ({ ...c, x: c.x * T, y: c.y * T })),
        mapTiles: w.tiles.map(r => [...r]),
        latchedSignals: new Set(),
        player: { x: -1000, y: -1000, width: 24, height: 24, direction: 'down' },
        npcs: [], boulders: [],
        gameState: { currentCharacter: character },
        currentFloor: { id: 'base1' },
        showFloatingText() {},
        saveMapState() {},
        latchSignal(name) {
            if (!name || this.latchedSignals.has(name)) return;
            this.latchedSignals.add(name);
            signalTurnedOn(this, name);
            this.refreshGates();
        },
        refreshGates() { this.signals.refreshGates(); },
    };
    game.signals = new MapSignals(game);
    initGaps(game, {});
    game.signals.sync({ announce: false });
    return game;
}

const tileIs = (game, col, row) => game.mapTiles[floor.y + row][floor.x + col];

{
    const g = stubGame(world);
    const leverObj = g.obstacles.find(o => o.type === 'lever');
    ok(g.latchedSignals.size === 0 && !g.obstacles.find(o => o.type === 'gate').open, 'start: lever off and its gate shut');
    ok(g.obstacles.find(o => o.type === 'rock') && g.signals.isOn('tRock') === true, 'rock: its signal is on while whole');
    const fr = g.chasmObjects.find(c => c.kind === 'frame');
    ok(fr.raised === false && !g.fillableChasms.includes(fr) && tileIs(g, 13, 1) === TILE.VOID, 'frame: sky and not fillable until raised');
    const fx = g.chasmObjects.find(c => c.kind === 'fragile');
    ok(g.fillableChasms.includes(fx) && fx.broken === false, 'fragile gap: a gap before its lever');
    g.signals.sync({ announce: false });
    pullLever(g, leverObj);
    ok(g.latchedSignals.has('tLever') && leverObj.pulled === true, 'lever: SPACE turns it on and saves it');
    ok(g.obstacles.find(o => o.type === 'gate').open === true, 'gate: its opens signal is on, so it opens');
    ok(g.obstacles.filter(o => o.type === 'bars').every(b => b.broken), 'opensFixedBars: every bars in the rectangle is gone for good');
    ok(fx.broken === true && !g.fillableChasms.includes(fx) && tileIs(g, 11, 1) === TILE.VOID, 'fragile gap: falls when its lever turns on');
    pullLever(g, leverObj);
    ok(leverObj.oneWay && g.latchedSignals.has('tLever'), 'oneWay lever: a second SPACE does nothing');
    ok(g.obstacles.filter(o => o.type === 'bars').every(b => b.broken), 'bars stay removed');
    const fa = g.chasmObjects.find(c => c.kind === 'frame');
    g.latchSignal('tFrame');
    ok(fa.raised === true && g.fillableChasms.includes(fa) && tileIs(g, 13, 1) === TILE.FLOOR, 'frame: raised by its lever, a gap you can fill');
    const rockObj = g.obstacles.find(o => o.type === 'rock');
    rockObj.broken = true;
    g.refreshGates();
    ok(g.signals.isOn('tRock') === false, 'rock: smashing it turns its signal off');
}

{
    // Two-way lever: pulled on, then pushed back off (not oneWay), and a toggle that is saved.
    const twoWay = buildMap([{ id: 'base1', name: 't', label: 't', rows: grid([SPAWN_ROW, 'L']), levers: [{ signal: 'sw' }] }, TEST_BASE2]);
    const g = stubGame(twoWay);
    const lv = g.obstacles.find(o => o.type === 'lever');
    pullLever(g, lv);
    ok(g.latchedSignals.has('sw') && lv.pulled, 'two-way lever: pulled on');
    pullLever(g, lv);
    ok(!g.latchedSignals.has('sw') && !lv.pulled, 'two-way lever: pushed back off');
}

{
    // A plate that latches a lever, timed, only Chloe.
    const g = stubGame(world, { character: 'opal' });
    const pl = g.plates[0];
    g.player.x = pl.x; g.player.y = pl.y;
    g.signals.sync({ announce: false });
    ok(pl.pressed === false && !g.latchedSignals.has('tLever'), "only: Chloe's plate ignores Opal standing on it");
    g.gameState.currentCharacter = 'chloe';
    g.signals.sync({ announce: false });
    ok(pl.pressed === true && g.latchedSignals.has('tLever'), 'latch: held by Chloe, it turns its lever on');
    ok(g.signals.isOn('tPlate') === true, 'plate signal is on while held');
    g.player.x = -1000; g.player.y = -1000;
    g.signals.sync({ announce: false });
    ok(pl.pressed === false && Math.abs(pl.holdLeft - 3) < 0.05 && g.signals.isOn('tPlate') === true, 'timed: still on for 3 seconds after release');
    ok(g.latchedSignals.has('tLever'), 'latch: the lever stays on when the plate is let go');
    for (let i = 0; i < 40; i++) { g.signals.lastAt -= 100; g.signals.sync({ announce: false }); }
    ok(g.signals.isOn('tPlate') === false, 'timed: off after 3 seconds (Chloe, real time)');
    // Victor is played: the timer runs at a quarter speed.
    g.gameState.currentCharacter = 'victor';
    pl.only = undefined; // Victor presses it here (the plate is for Chloe in the rest of this block)
    g.player.x = pl.x; g.player.y = pl.y; g.signals.sync({ announce: false });
    g.player.x = -1000; g.player.y = -1000; g.signals.sync({ announce: false });
    for (let i = 0; i < 40; i++) { g.signals.lastAt -= 100; g.signals.sync({ announce: false }); }
    ok(g.signals.isOn('tPlate') === true, 'timed: 4 seconds of real time while Victor is played is still on (quarter speed)');
}

{
    // A fragile gap that is filled: it falls only once nobody stands on it.
    const g = stubGame(world);
    const fx = g.chasmObjects.find(c => c.kind === 'fragile');
    fx.filled = true;
    g.fillableChasms.push(fx);
    g.player.x = fx.x; g.player.y = fx.y;
    g.latchSignal('tLever');
    ok(fx.broken === false && fx.breakPending === true, 'filled fragile gap: waits while someone stands on it');
    g.player.x = -1000; g.player.y = -1000;
    g.refreshGates();
    ok(fx.broken === true && tileIs(g, 11, 1) === TILE.VOID, 'filled fragile gap: falls once the tile is clear');
}

{
    // Save and load: broken bridges and raised frames come back.
    const g = stubGame(world);
    g.latchSignal('tLever');
    g.latchSignal('tFrame');
    const saved = { signals: [...g.latchedSignals], filled: [], gaps: gapSaveState(g), cleared: [] };
    const g2 = { ...stubGame(world), latchedSignals: new Set(saved.signals) };
    g2.chasmObjects = world.chasms.map(c => ({ ...c, x: c.x * T, y: c.y * T }));
    g2.mapTiles = world.tiles.map(r => [...r]);
    initGaps(g2, saved);
    const fx = g2.chasmObjects.find(c => c.kind === 'fragile');
    const fa = g2.chasmObjects.find(c => c.kind === 'frame');
    ok(fx.broken === true && fa.raised === true, 'save and load: a broken bridge and a raised frame come back');
    ok(tileIs(g2, 11, 1) === TILE.VOID && tileIs(g2, 13, 1) === TILE.FLOOR, 'save and load: their tiles match');
    ok(!g2.fillableChasms.includes(fx) && g2.fillableChasms.includes(fa), 'save and load: only existing gaps are fillable');
}

ok(gapCost({ kind: 'gap' }) === 10 && gapCost({ kind: 'deep' }) === DEEP_GAP_COST && DEEP_GAP_COST === 100, 'gaps: 10 Build grist, deep gaps 100');

console.log(failures ? `FAILED: ${failures} of ${checks} checks` : `OK: ${checks} mechanics checks (parser, gates, sight, signals, levers, plates, rocks, gaps)`);
process.exit(failures ? 1 : 0);
