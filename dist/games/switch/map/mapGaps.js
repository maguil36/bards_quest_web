// mapGaps.js: the gaps on the floors, as world.chasms objects with a `kind`:
//   'gap'     o  a gap Isabela fills for 10 Build grist (GRIST_COST_FILL_CHASM)
//   'deep'    O  a deep gap: the same, for 100 Build grist
//   'fragile' x  a bridge: a gap until it is filled, and when the lever `brokenBy` turns on it falls away for good
//                (filled or not). Nobody stands on it when it breaks: a break waits until the tile is clear.
//   'frame'   y  open sky until the lever `raisedBy` turns on, then an unfilled gap (it stays raised).
// game.chasmObjects holds every gap object; game.fillableChasms holds the ones that exist now (filled or not). A
// broken fragile gap and an unraised frame are void tiles (sky), a raised frame is floor. The state is saved in
// mapState.gaps (broken and raised keys) and the filled keys; initGaps rebuilds it on load.
// Docs: docs/game-switch-map-interactions.md ("Gaps").
import { TILE } from './mapData.js';
import { GAME_CONSTANTS } from '../constants.js';

export const DEEP_GAP_COST = 100;

export const gapCost = (gap) => (gap.kind === 'deep' ? DEEP_GAP_COST : GAME_CONSTANTS.GRIST_COST_FILL_CHASM);

const keyOf = (o) => `${o.x}_${o.y}`;
const tileOf = (game, o) => ({ col: Math.round(o.x / game.tileSize), row: Math.round(o.y / game.tileSize) });

function setTile(game, o, tile) {
    const { col, row } = tileOf(game, o);
    if (game.mapTiles[row]) game.mapTiles[row][col] = tile;
}

function setActive(game, gap, active) {
    const at = game.fillableChasms.indexOf(gap);
    if (active && at < 0) game.fillableChasms.push(gap);
    if (!active && at >= 0) game.fillableChasms.splice(at, 1);
}

// Is anyone standing on this gap's tile? The player, an NPC (party members too) or a boulder.
function standingOn(game, gap) {
    const t = game.tileSize;
    const over = (x, y, w, h) => x < gap.x + t && x + w > gap.x && y < gap.y + t && y + h > gap.y;
    const { player, npcs = [], boulders = [] } = game;
    if (over(player.x, player.y, player.width, player.height)) return true;
    if (npcs.some(n => n.position && over(n.position.x, n.position.y, t, t))) return true;
    return boulders.some(b => over(b.x, b.y, t, t));
}

// Puts every gap in the state the saved data and the latched signals say. Call once, after the map is built.
export function initGaps(game, saved) {
    const filled = new Set(saved.filled || []);
    const broken = new Set(saved.gaps?.broken || []);
    const raised = new Set(saved.gaps?.raised || []);
    const latched = game.latchedSignals;
    game.fillableChasms = [];
    for (const gap of game.chasmObjects) {
        gap.breakPending = false;
        gap.broken = false;
        gap.raised = false;
        gap.filled = filled.has(keyOf(gap));
        if (gap.kind === 'frame') {
            gap.raised = raised.has(keyOf(gap)) || latched.has(gap.raisedBy);
            setTile(game, gap, gap.raised ? TILE.FLOOR : TILE.VOID);
            setActive(game, gap, gap.raised);
        } else if (gap.kind === 'fragile') {
            gap.broken = broken.has(keyOf(gap));
            // The lever is on but the bridge has not fallen yet (it was not clear when the lever turned on).
            gap.breakPending = !gap.broken && latched.has(gap.brokenBy);
            setTile(game, gap, gap.broken ? TILE.VOID : TILE.FLOOR);
            setActive(game, gap, !gap.broken);
        } else {
            setActive(game, gap, true);
        }
    }
}

// A fragile gap's lever turned on. Unfilled: it falls now (nobody can stand on it). Filled: it falls when clear.
export function breakGap(game, gap) {
    if (gap.kind !== 'fragile' || gap.broken) return;
    gap.breakPending = true;
    if (!gap.filled || !standingOn(game, gap)) fall(game, gap);
}

function fall(game, gap) {
    gap.broken = true;
    gap.breakPending = false;
    gap.filled = false;
    setTile(game, gap, TILE.VOID);
    setActive(game, gap, false);
}

// A frame's lever turned on: it is a gap now (floor under it, and it can be filled).
export function raiseFrame(game, gap) {
    if (gap.kind !== 'frame' || gap.raised) return;
    gap.raised = true;
    setTile(game, gap, TILE.FLOOR);
    setActive(game, gap, true);
}

// Called from the signal sync every tick: a pending fall happens as soon as the tile is clear.
export function updatePendingGaps(game) {
    for (const gap of game.chasmObjects) {
        if (gap.breakPending && !gap.broken && !standingOn(game, gap)) fall(game, gap);
    }
}

// Puts the gaps inside a puzzle area back the way they were: filled gaps empty, broken bridges back as unfilled gaps,
// raised frames back to sky. `inside(gap)` says whether a gap is in the area. Returns true when one changed.
export function resetGapsIn(game, inside) {
    let changed = false;
    for (const gap of game.chasmObjects) {
        if (!inside(gap)) continue;
        if (gap.filled) {
            gap.filled = false;
            changed = true;
        }
        if (gap.kind === 'fragile' && gap.broken) {
            gap.broken = false;
            gap.breakPending = false;
            setTile(game, gap, TILE.FLOOR);
            setActive(game, gap, true);
            changed = true;
        } else if (gap.kind === 'frame' && gap.raised) {
            gap.raised = false;
            setTile(game, gap, TILE.VOID);
            setActive(game, gap, false);
            changed = true;
        }
    }
    return changed;
}

// The gap state for mapState.
export function gapSaveState(game) {
    return {
        broken: game.chasmObjects.filter(g => g.kind === 'fragile' && g.broken).map(keyOf),
        raised: game.chasmObjects.filter(g => g.kind === 'frame' && g.raised).map(keyOf),
    };
}
