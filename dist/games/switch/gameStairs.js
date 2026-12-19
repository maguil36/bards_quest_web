// gameStairs.js: stairs methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { carryPetThroughStair } from './map/mapPet.js';
import { carryPartyThroughStair, swapControlTo } from './map/mapParty.js';
import { GAME_CONSTANTS } from './constants.js';
import { spireStairRefused } from './map/mapSentries.js';
import { clearTrail } from './map/mapLine.js';

export const gameStairsMethods = {
    // ---- Stairs ----

    // Steps onto a stair start a fade. The warp happens at the black point of the fade.
    checkStairs() {
        if (this.transition || this.gameOrchestrator.currentMode !== 'map') return;
        if (this.inCombat || this.showingDialogue || this.inMiniGame || this.playerFrozen) return;
        if (this.logicPuzzle?.active) return;

        const { player, tileSize: t } = this;
        const cx = player.x + player.width / 2;
        const cy = player.y + player.height / 2;
        const stair = this.stairs.find(s => cx >= s.x && cx < s.x + t && cy >= s.y && cy < s.y + t);
        if (!stair) {
            this.refusedStair = null;
            return;
        }
        if (stair === this.refusedStair) return; // still standing on the stair she was refused
        if (this.stairRefusedFor(stair)) {
            this.refusedStair = stair; // backstop: a sentry (map/mapSentries.js) normally keeps the player off the stair
            return;
        }
        this.startFloorTransition(stair);
    },

    // The spire stairs refuse, silently, whoever is barred from the spires (a sentry guards the 2F ones): everyone going up
    // until Opal's quest is complete, then Opal alone until Alexis has talked to her (spireStairRefused in
    // map/mapSentries.js). `characterId` defaults to the player; party followers are checked with their own id
    // (see carryPartyThroughStair).
    stairRefusedFor(stair, characterId = this.gameState.currentCharacter) {
        return spireStairRefused(this.gameState, stair, characterId);
    },

    startFloorTransition(stair) {
        this.transition = { phase: 'out', t: 0, duration: GAME_CONSTANTS.FLOOR_FADE_MS, from: stair, to: this.stairs[stair.link] };
    },

    updateFloorTransition(deltaTime) {
        const tr = this.transition;
        tr.t += deltaTime;
        if (tr.phase === 'out' && tr.t >= GAME_CONSTANTS.FLOOR_FADE_MS) {
            // A TAB to a party member on another floor fades the same way (map/mapParty.js).
            if (tr.party) swapControlTo(this, tr.party);
            else this.warpToStair(tr.to, tr.from);
            tr.phase = 'in';
            tr.t = 0;
        } else if (tr.phase === 'in' && tr.t >= GAME_CONSTANTS.FLOOR_FADE_MS) {
            this.transition = null;
        }
    },

    // Puts the player on the landing beside `partner` (the stair they came in through). `from` is the
    // stair they took, which a following pet uses to decide whether it comes along.
    warpToStair(partner, from) {
        const { player, gameState, tileSize: t } = this;
        const arrive = partner.arrive;
        const dx = arrive.x - partner.x;
        const dy = arrive.y - partner.y;
        const oldPlayer = { x: player.x, y: player.y };
        clearTrail(this);

        player.x = arrive.x;
        player.y = arrive.y;
        player.isMoving = false;
        player.animationFrame = 0;
        // Face away from the stair.
        player.direction = dy > 0 ? 'down' : dy < 0 ? 'up' : dx > 0 ? 'right' : 'left';

        if (from) {
            // Followers placed by this warp (and the player's landing) share one set: no two on one tile.
            const placed = new Set([`${Math.round(arrive.x / t)},${Math.round(arrive.y / t)}`]);
            carryPetThroughStair(this, from, oldPlayer, arrive, placed);
            carryPartyThroughStair(this, from, oldPlayer, arrive, placed);
        }

        const currentChar = gameState.getCurrentCharacter();
        if (currentChar) gameState.characterPositions[currentChar.id] = { x: player.x, y: player.y };
        gameState.save();

        const floor = this.getFloorAt(arrive.x + t / 2, arrive.y + t / 2);
        this.setCurrentFloor(floor);
        this.floorBanner = { label: floor.label, name: floor.name, t: 0, duration: GAME_CONSTANTS.FLOOR_BANNER_MS };
    },

    updateFloorBanner(deltaTime) {
        if (!this.floorBanner) return;
        this.floorBanner.t += deltaTime;
        if (this.floorBanner.t >= this.floorBanner.duration) this.floorBanner = null;
    }
};
