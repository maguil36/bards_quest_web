// mapLevers.js: levers, and what a signal does when it turns on. A lever toggles with SPACE: it is on while its signal
// is latched (game.latchedSignals), and saved. A `oneWay` lever only turns on. A lever with `opensFixedBars` removes the
// fixed bars in its rectangle for good when it turns on (for a plate's latch too). Turning a signal on also breaks the
// fragile gaps it names (`brokenBy`) and raises the frames it names (`raisedBy`), see map/mapGaps.js.
// Docs: docs/game-switch-map-interactions.md ("Levers and signals").
import { breakGap, raiseFrame } from './mapGaps.js';

// What a signal that just turned on does to the bars, gaps and frames. The caller latches the signal and saves.
export function signalTurnedOn(game, name) {
    for (const lever of game.obstacles) {
        if (lever.type !== 'lever' || lever.signal !== name || !lever.opensFixedBars) continue;
        const [x0, y0, x1, y1] = lever.opensFixedBars;
        for (const o of game.obstacles) {
            if (o.type !== 'bars' || o.broken) continue;
            const col = Math.round(o.x / game.tileSize);
            const row = Math.round(o.y / game.tileSize);
            if (col >= x0 && col <= x1 && row >= y0 && row <= y1) o.broken = true;
        }
    }
    for (const gap of game.chasmObjects) {
        if (gap.kind === 'fragile' && gap.brokenBy === name) breakGap(game, gap);
        if (gap.kind === 'frame' && gap.raisedBy === name) raiseFrame(game, gap);
    }
}

// SPACE at a lever. A one-way lever that is on does nothing. Returns true (the key is handled).
export function pullLever(game, lever) {
    const say = (text, color) => game.showFloatingText(lever.x + game.tileSize / 2, lever.y, text, color);
    const on = game.latchedSignals.has(lever.signal);
    if (on && lever.oneWay) {
        say('It only goes one way', '#ff6666');
        return true;
    }
    if (on) {
        game.latchedSignals.delete(lever.signal);
        say('Lever pushed back', '#f4c85a');
    } else {
        game.latchSignal(lever.signal);
        say('Lever pulled', '#f4c85a');
    }
    game.refreshGates();
    game.saveMapState();
    return true;
}
