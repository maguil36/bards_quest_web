// debugSeen.js: SwitchDebug hooks for the seen-tile record (map/mapSeen.js). Tile coordinates are world tiles (the grid of
// game.mapTiles), not floor-local ones.
import { seenCount, isSeen, revealAll, resetSeen } from '../map/mapSeen.js';

export function createSeen(game) {
    return {
        // Seen tiles in the world, or in one floor when a floor id is given.
        seenCount: (floorId = null) => seenCount(game, floorId),
        isSeen: (col, row) => isSeen(game, col, row),
        revealAll: () => { revealAll(game); return seenCount(game); },
        resetSeen: () => { resetSeen(game); return seenCount(game); },
    };
}
