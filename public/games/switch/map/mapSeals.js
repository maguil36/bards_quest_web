// mapSeals.js: mind seals (obstacle type 'seal'). Anyone can break one by winning a logic puzzle
// (`seal.puzzleType`, default 'mixed'). Austine holding the Ability Amulet reads a seal at once, unless the seal has
// `byHand` or `auto` (then every seal of that kind is solved as a puzzle: the amulet's auto-solve button is how it is used
// there). `only` names the one character who may open it. Called from map/mapInteractions.js.
// Docs: docs/game-switch-map-interactions.md ("Mind seals").
import { fill } from '../gameKeys.js';
import { hasAbilityOf, lentBy } from './mapParty.js';

const AMULET_HINT = 'Chloe has the Ability Amulet. Ask for it back and keep it in your hand to read seals instantly.';

// The amulet reads a seal when Austine (current, or lent from the party) has it, and the seal is a plain one.
export function readsSeals(game, seal) {
    if (seal?.byHand || seal?.auto) return false;
    return hasAbilityOf(game, 'austine') && game.gameState.canUseItem('austine', 'ability_amulet');
}

export function sealLabel(game, seal) {
    return readsSeals(game, seal) ? fill('{interact}: Read seal') : fill('{interact}: Solve seal');
}

// Latches the seal's signal, and the named one for the way it was opened (by hand or auto-solved).
function breakSeal(game, seal, { text = 'The seal unravels', how = 'hand' } = {}) {
    seal.broken = true;
    game.latchSignal(seal.signal);
    const named = how === 'auto' ? seal.auto : seal.byHand;
    if (named) game.latchSignal(named);
    game.showFloatingText(seal.x + game.tileSize / 2, seal.y, text, '#a0e080');
    game.saveMapState();
}

// SPACE at a seal. Always handles the key (returns true).
export function useSeal(game, seal, currentChar) {
    if (seal.only && currentChar.id !== seal.only) {
        game.showFloatingText(seal.x + game.tileSize / 2, seal.y, `Only ${seal.only[0].toUpperCase()}${seal.only.slice(1)} can open this seal.`, '#ff6666');
        return true;
    }
    if (readsSeals(game, seal)) {
        breakSeal(game, seal, { text: lentBy(game, 'austine') ? 'Austine reads the seal' : 'The seal unravels', how: 'auto' });
        return true;
    }
    // Austine without the amulet solves by hand. If Chloe holds it, say so once.
    if (currentChar.id === 'austine' && !game.sealAmuletHintShown && game.gameState.hasInInventory('chloe', 'ability_amulet')) {
        game.sealAmuletHintShown = true;
        game.showFloatingText(seal.x + game.tileSize / 2, seal.y, AMULET_HINT, '#5db473');
    }
    game.logicPuzzle.puzzleType = seal.puzzleType || 'mixed';
    game.currentPuzzleSeal = seal;
    game.logicPuzzle.start(currentChar.id);
    return true;
}

// Called by onLogicPuzzleComplete. Returns true when the puzzle was a seal's (the seal is then cleared).
export function finishSealPuzzle(game, success) {
    const seal = game.currentPuzzleSeal;
    if (!seal) return false;
    game.currentPuzzleSeal = null;
    if (success) breakSeal(game, seal, { how: game.logicPuzzle.autoUsed ? 'auto' : 'hand' });
    else game.showFloatingText(game.player.x, game.player.y - 40, 'Puzzle failed! Try again', '#ff6666');
    return true;
}
