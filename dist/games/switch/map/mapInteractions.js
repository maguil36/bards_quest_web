// mapInteractions.js: player map interactions: talk, chests, boulders, holes, signals and gates.
import { getInteractionRange } from '../constants.js';
import { TILE } from './mapData.js';
import { sealLabel, useSeal, finishSealPuzzle } from './mapSeals.js';
import { centreTile } from './mapSignals.js';
import { petIsFollowing, freePet } from './mapPet.js';
import { flapPetAction, flapInFront } from './mapPetFlaps.js';
import { passesThrough } from './mapFollow.js';
import { hasAbilityOf, lentBy } from './mapParty.js';
import { clearTrail } from './mapLine.js';
import { sentryAndWalker } from './mapSentries.js';
import { playerCollisionMethods } from './mapOverlap.js';
import { gridMoveMethods } from './mapGridMove.js';
import { itemName } from './mapItems.js';
import { gristType, formatGristAmount, formatGristShort } from './mapGrist.js';
import { floorItemInteraction, floorItemPrompt } from './mapFloorItems.js';
import { pullLever } from './mapLevers.js';
import { gapCost } from './mapGaps.js';
import { obstacleIsSolid, obstacleBlocksSight } from './mapObstacleRules.js';

// Obstacles SPACE acts on when the player is near them. Targets are handled by line of sight.
const SPACE_OBSTACLES = ['rubble', 'rock', 'gate', 'lever', 'seal'];
// Seals are handled by map/mapSeals.js.
// [who may act, floating text on success, hint for anyone else]. Gates have no one: a signal opens them.
const RULES = {
    rubble: ['alexis', 'Smashed!', 'Needs raw strength (Alexis)'],
    rock: ['alexis', 'Smashed!', 'Needs raw strength (Alexis)'],
    gate: [null, '', null],
};
// Floating text for a taken chest: grist names its type ('Found 1,600 Ruby grist!', 'Found a zillion Zillium grist!').
function foundText(chest, amount = chest.amount) {
    if (chest.item !== 'grist') return `Found ${itemName(chest.item)}!`;
    const name = gristType(chest.gristType || 'build')?.name || 'Build';
    return `Found ${formatGristAmount(amount)} ${name} grist!`;
}

// Reach for talking and for the teammate prompts (same as map/mapParty.js REACH).
const TALK_REACH = 50;
// How close (centre to centre, in px) the player must be to a spire sentry to fight it with SPACE.
const SENTRY_REACH = 52;
const FACING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
// Opal's teleport works on these floors only (docs/game-switch-map-towers.md, "Map verbs").
const TELEPORT_FLOORS = new Set(['base1', 'base2']);

// What still holds a gate shut, read from the signals it waits for (targets, levers, seals or plates).
function gateHint(gate) {
    const names = gate.opens || [];
    if (names.some(n => /Target$/.test(n))) return 'Sealed. Look for a target';
    if (names.some(n => /Lever$/.test(n))) return 'Sealed. Find the lever that opens it';
    if (names.some(n => /Seal$/.test(n))) return 'Sealed. Break the seal that holds it';
    return 'Sealed. Find what presses the plate';
}

// SPACE prompt text for the obstacle SPACE would act on (party-lent abilities count, see hasAbilityOf).
function obstacleLabel(obstacle, game) {
    switch (obstacle.type) {
        case 'lever': return game.latchedSignals.has(obstacle.signal) ? (obstacle.oneWay ? 'SPACE: Inspect' : 'SPACE: Push back') : 'SPACE: Pull';
        case 'seal': return sealLabel(game, obstacle);
        case 'rubble':
        case 'rock': return hasAbilityOf(game, 'alexis') ? 'SPACE: Smash' : 'SPACE: Inspect';
        default: return 'SPACE: Inspect';
    }
}

export class MapInteractions {
    constructor(game) {
        this.game = game;
    }

    handleClickAbility(x, y) {
        const currentChar = this.game.gameState.getCurrentCharacter();
        const worldX = x + this.game.camera.x;
        const worldY = y + this.game.camera.y;

        switch (currentChar.id) {
            case 'opal':
                if (currentChar.abilities.includes('teleport')) {
                    this.handleTeleport(worldX, worldY);
                }
                break;

            case 'isabela':
                if (currentChar.abilities.includes('gristCreator')) {
                    this.handleGristCreation(worldX, worldY);
                }
                break;

            case 'austine':
                if (currentChar.abilities.includes('puzzleSolver') && this.game.gameState.canUseItem('austine', 'ability_amulet')) {
                    this.game.showFloatingText(worldX, worldY, 'Austine can auto-solve locked cases and seals', '#5db473');
                }
                break;
        }
    }

    // No range limit: the click has to be on screen, and the line of sight and landing checks decide the rest.
    handleTeleport(targetX, targetY) {
        if (this.game.playerFrozen) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Cannot teleport while being watched!', '#ff6666');
            return;
        }
        // 1F and 2F only (the map checker models it so): once the spires open to her, she climbs them on foot.
        if (!TELEPORT_FLOORS.has(this.game.currentFloor?.id)) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, "Can't teleport up here", '#ff6666');
            return;
        }
        if (this.game.getFloorAt(targetX, targetY) !== this.game.currentFloor) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Too far', '#ff6666');
            return;
        }

        const { player, tileSize: t } = this.game;
        const from = centreTile({ x: player.x, y: player.y, w: player.width, h: player.height }, t);
        const to = { col: Math.floor(targetX / t), row: Math.floor(targetY / t) };
        // She sees through a closed gate's bars, so she can teleport past one (and out of a gated room).
        if (!this.clearLine(from, to, { throughBars: true })) {
            this.game.showFloatingText(player.x, player.y - 40, "Can't see there", '#ff6666');
            return;
        }

        // Land on the tile under the click (the player stands on the grid).
        const targetPlayerX = Math.floor(targetX / t) * t;
        const targetPlayerY = Math.floor(targetY / t) * t;

        const clampedX = Math.max(0, Math.min(this.game.mapWidth - this.game.player.width, targetPlayerX));
        const clampedY = Math.max(0, Math.min(this.game.mapHeight - this.game.player.height, targetPlayerY));

        if (this.isValidTeleportLocation(clampedX, clampedY)) {
            this.game.player.x = clampedX;
            this.game.player.y = clampedY;
            clearTrail(this.game);
            this.game.gameState.save();
        } else {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Cannot teleport there!', '#ff6666');
        }
    }

    isValidTeleportLocation(newX, newY) {
        const safetyMargin = 1;
        const playerRight = newX + this.game.player.width;
        const playerBottom = newY + this.game.player.height;

        const tileLeft = Math.floor((newX - safetyMargin) / this.game.tileSize);
        const tileRight = Math.floor((playerRight + safetyMargin - 1) / this.game.tileSize);
        const tileTop = Math.floor((newY - safetyMargin) / this.game.tileSize);
        const tileBottom = Math.floor((playerBottom + safetyMargin - 1) / this.game.tileSize);

        for (let ty = tileTop; ty <= tileBottom; ty++) {
            for (let tx = tileLeft; tx <= tileRight; tx++) {
                if (ty < 0 || ty >= this.game.mapRows || tx < 0 || tx >= this.game.mapCols) {
                    return false;
                }

                const tileType = this.game.mapTiles[ty][tx];
                if (tileType !== 0) {
                    return false;
                }
            }
        }

        if (this.solidAt(newX, newY, this.game.player.width, this.game.player.height, safetyMargin)) return false;

        for (const npc of this.game.npcs) {
            if (npc && npc.position && !passesThrough(this.game.gameState, npc)) {
                if (newX < npc.position.x + this.game.tileSize + safetyMargin &&
                    newX + this.game.player.width > npc.position.x - safetyMargin &&
                    newY < npc.position.y + this.game.tileSize + safetyMargin &&
                    newY + this.game.player.height > npc.position.y - safetyMargin) {
                    return false;
                }
            }
        }

        for (const agent of this.game.agents) {
            if (!agent.defeated) {
                if (newX < agent.x + this.game.tileSize + safetyMargin &&
                    newX + this.game.player.width > agent.x - safetyMargin &&
                    newY < agent.y + this.game.tileSize + safetyMargin &&
                    newY + this.game.player.height > agent.y - safetyMargin) {
                    return false;
                }
            }
        }

        return true;
    }

    // A gate is solid until it opens (a shutter never opens for walking). Rubble, rocks, bars, levers, targets and
    // seals are solid until broken or hit. The rules are in map/mapObstacleRules.js.
    isSolidObstacle(o) {
        return obstacleIsSolid(o);
    }

    // Isabela's ability: her Build cache gets 100 (the cache may be full).
    handleGristCreation(worldX, worldY) {
        const gs = this.game.gameState;
        if (gs.gristRoom('isabela', 'build') <= 0) {
            this.game.showFloatingText(worldX, worldY, "Isabela's Build cache is full", '#ff6666');
            return;
        }
        const total = gs.addGrist('build', 100, 'isabela');
        this.game.showFloatingText(worldX, worldY, `Build grist: ${formatGristShort(total)}`, '#d85221');
        gs.save();
    }

    // SPACE acts on objects first (chest, pet, shot, obstacle, gap). Talking only happens when none of them is in
    // reach (gameInput.js). Returns true when an object was acted on. checkForInteractions() uses the same order.
    handleSpaceKeyInteractions() {
        const currentChar = this.game.gameState.getCurrentCharacter();
        const interactionRange = getInteractionRange();

        return floorItemInteraction(this.game) ||
            this.handleSentryInteraction() ||
            this.handleChestInteraction(currentChar, interactionRange) ||
            this.handlePetInteraction() ||
            this.handleFlapInteraction() ||
            this.handleObstacleInteraction(currentChar, interactionRange) ||
            this.handleChasmInteraction(currentChar, interactionRange);
    }

    // The spire sentry SPACE would fight: close, in front of the player (a diagonal one counts when the player
    // faces toward it) and standing on its stair (not still walking in). See map/mapSentries.js.
    sentryInReach() {
        const { player, agents, currentFloor, tileSize: t } = this.game;
        const face = FACING[player.direction];
        if (!face || !currentFloor) return null;
        const cx = player.x + player.width / 2;
        const cy = player.y + player.height / 2;
        return agents.find(a => {
            if (!a.sentry || a.defeated || a.arriving || a.floor !== currentFloor.id) return false;
            const dx = a.x + t / 2 - cx;
            const dy = a.y + t / 2 - cy;
            return Math.hypot(dx, dy) < SENTRY_REACH && dx * face[0] + dy * face[1] > 0;
        }) || null;
    }

    // SPACE on a sentry starts the same encounter a spotting guard does: the encounter lines, then the fight
    // (party followers join as usual). Nothing else ever starts it.
    handleSentryInteraction() {
        const { game } = this;
        if (game.inCombat || game.showingDialogue || game.playerFrozen || game.transition) return false;
        const sentry = this.sentryInReach();
        if (!sentry) return false;
        sentry.encounterStarted = true;
        game.audioManager?.playEncounterMusic?.(sentry.type);
        game.startEncounterDialogue(sentry);
        return true;
    }

    // A pet flap in front of the player: send the pet through, or call it back (map/mapPetFlaps.js).
    handleFlapInteraction() {
        const action = flapPetAction(this.game);
        if (!action) return false;
        action.run();
        return true;
    }

    // Freeing the lost pet is an object action (it is also an NPC, so it would otherwise open Talk).
    handlePetInteraction() {
        const { game } = this;
        const pet = game.npcs.find(n => n.id === 'pet');
        if (!pet || !pet.position || petIsFollowing(game.gameState)) return false;
        const cx = game.player.x + game.player.width / 2;
        const cy = game.player.y + game.player.height / 2;
        if (Math.hypot(cx - (pet.position.x + 16), cy - (pet.position.y + 16)) >= TALK_REACH) return false;
        freePet(game);
        return true;
    }

    handleChestInteraction(currentChar, interactionRange) {
        for (const chest of this.game.chests) {
            if (!chest.opened) {
                const dx = this.game.player.x - chest.x;
                const dy = this.game.player.y - chest.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < interactionRange) {
                    if (chest.requiresPuzzle) {
                        return this.handlePuzzleChest(chest, currentChar);
                    }
                    return this.openChest(chest, currentChar);
                }
            }
        }
        return false;
    }

    handlePuzzleChest(chest, currentChar) {
        if (chest.restrictedTo && !chest.restrictedTo.includes(currentChar.id)) {
            const names = chest.restrictedTo.map(id => id[0].toUpperCase() + id.slice(1)).join(' or ');
            this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, `Only ${names} can take this`, '#ff6666');
            return true;
        }

        if (chest.puzzleSolved) {
            if (chest.item === 'grist') {
                this.takeGristChest(chest, currentChar);
                return true;
            }
            if (!this.takeChestItem(chest, currentChar)) {
                this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, 'Inventory full', '#ff6666');
                return true;
            }
            chest.opened = true;
            this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, foundText(chest), '#FFD700');

            if (this.game.questLogic) {
                this.game.questLogic.autoCompleteAllQuests();

                if (this.game.updateQuestUI) {
                    this.game.updateQuestUI();
                }
            }

            this.saveChestStates();
            this.game.gameState.save();
            return true;
        }

        this.game.logicPuzzle.puzzleType = chest.puzzleType || 'neighbor';
        this.game.currentPuzzleChest = chest;
        this.game.logicPuzzle.start(currentChar.id);
        return true;
    }

    // Items only (grist goes through takeGristChest). Returns false when the inventory is full.
    takeChestItem(chest, currentChar) {
        return this.game.gameState.addToInventory(currentChar.id, chest.item);
    }

    // Grist fills the current character's cache. What does not fit stays in the chest: the chest keeps the rest, stays
    // unopened and its amount is saved (saveChestStates), so the rest cannot be taken in full after a reload. When the
    // cache has no room the chest is left alone. Quest checks run either way.
    takeGristChest(chest, currentChar) {
        const gs = this.game.gameState;
        const x = chest.x + this.game.tileSize/2;
        const type = chest.gristType || 'build';
        const name = gristType(type)?.name || 'Build';
        const room = gs.gristRoom(currentChar.id, type);
        if (room <= 0) {
            const owner = currentChar.id[0].toUpperCase() + currentChar.id.slice(1);
            this.game.showFloatingText(x, chest.y, `${owner}'s ${name} cache is full`, '#ff6666');
            return;
        }
        const found = chest.amount;
        const take = Math.min(room, found);
        gs.addGrist(type, take, currentChar.id);
        chest.amount = found - take;
        if (chest.amount > 0) {
            this.game.showFloatingText(x, chest.y, `+${formatGristAmount(take)} ${name} (cache full, ${formatGristAmount(chest.amount)} left)`, '#FFD700');
        } else {
            chest.opened = true;
            this.game.showFloatingText(x, chest.y, foundText(chest, found), '#FFD700');
        }

        if (this.game.questLogic) {
            this.game.questLogic.autoCompleteAllQuests();

            if (this.game.updateQuestUI) {
                this.game.updateQuestUI();
            }
        }

        this.saveChestStates();
        gs.save();
    }

    openChest(chest, currentChar) {
        const above = (text) => this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, text, '#ff6666');
        if (chest.restrictedTo && !chest.restrictedTo.includes(currentChar.id)) {
            const names = chest.restrictedTo.map(id => id[0].toUpperCase() + id.slice(1)).join(' or ');
            above(`Only ${names} can take this`);
            return true;
        }
        if (chest.item === 'grist') {
            this.takeGristChest(chest, currentChar);
            return true;
        }
        if (!this.takeChestItem(chest, currentChar)) {
            above('Inventory full');
            return true;
        }
        chest.opened = true;
        this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, foundText(chest), '#FFD700');

        if (this.game.questLogic) {
            this.game.questLogic.autoCompleteAllQuests();

            if (this.game.updateQuestUI) {
                this.game.updateQuestUI();
            }
        }

        this.saveChestStates();
        this.game.gameState.save();
        return true;
    }

    // Alexis smashes rubble, anyone solves a mind seal (Austine with the amulet reads it at once), anyone pulls levers,
    // Nicholas shoots targets in line with him. Alexis, Nicholas and Austine's abilities can be lent by a party
    // member on this floor (hasAbilityOf, map/mapParty.js).
    handleObstacleInteraction(currentChar, interactionRange) {
        const { player, obstacles, tileSize } = this.game;
        const say = (o, text, color) => this.game.showFloatingText(o.x + tileSize / 2, o.y, text, color);
        const near = (o) => Math.hypot(player.x - o.x, player.y - o.y) < interactionRange;

        const target = this.targetInLine();
        if (target && hasAbilityOf(this.game, 'nicholas')) {
            target.hit = true;
            this.game.latchSignal(target.signal);
            say(target, lentBy(this.game, 'nicholas') ? 'Nicholas: Bullseye!' : 'Bullseye!', '#f2a400');
            this.game.saveMapState();
            return true;
        }

        // The nearest one wins, so a lever next to a gate is pulled instead of the gate's hint showing.
        const obstacle = obstacles
            .filter(o => SPACE_OBSTACLES.includes(o.type) && this.isSolidObstacle(o) && near(o))
            .sort((a, b) => Math.hypot(player.x - a.x, player.y - a.y) - Math.hypot(player.x - b.x, player.y - b.y))[0];
        if (obstacle) {
            if (obstacle.type === 'lever') return pullLever(this.game, obstacle);

            if (obstacle.type === 'seal') return useSeal(this.game, obstacle, currentChar);

            const [who, done, ruleHint] = RULES[obstacle.type];
            const hint = obstacle.type === 'gate' ? gateHint(obstacle) : ruleHint;
            if (who === null || !hasAbilityOf(this.game, who)) {
                say(obstacle, hint, '#ff6666');
                return true;
            }
            obstacle.broken = true;
            // A rock's signal is on while it is whole (isOn), so smashing it only needs the gates looked at again.
            if (obstacle.type === 'rock') this.game.refreshGates();
            else this.game.latchSignal(obstacle.signal);
            say(obstacle, lentBy(this.game, who) ? 'Alexis smashes it!' : done, '#a0e080');
            this.game.saveMapState();
            return true;
        }

        if (target) {
            say(target, 'A target. Nicholas could hit that.', '#ff6666');
            return true;
        }
        return false;
    }

    // Is a tile a wall, a blocking obstacle, boulder, unopened chest or sign? Those stop a shot or a teleport line.
    // Void, gaps, plates and bars do not. With throughBars (Opal's teleport) a default gate does not either
    // (map/mapObstacleRules.js obstacleBlocksSight).
    blocksSight(col, row, { throughBars = false } = {}) {
        const { mapTiles, mapRows, mapCols, tileSize: t, boulders, chests, signs, obstacles } = this.game;
        if (row < 0 || row >= mapRows || col < 0 || col >= mapCols) return true;
        if (mapTiles[row][col] === TILE.WALL) return true;
        const at = (o) => Math.round(o.x / t) === col && Math.round(o.y / t) === row;
        return boulders.some(at) ||
            obstacles.some(o => obstacleBlocksSight(o, throughBars) && at(o)) ||
            chests.some(c => !c.opened && at(c)) ||
            signs.some(at);
    }

    // Bresenham line between two tiles: true when no tile strictly between them blocks sight.
    clearLine(from, to, opts = {}) {
        let x = from.col;
        let y = from.row;
        const dx = Math.abs(to.col - x);
        const dy = -Math.abs(to.row - y);
        const sx = x < to.col ? 1 : -1;
        const sy = y < to.row ? 1 : -1;
        let err = dx + dy;
        for (;;) {
            if (x === to.col && y === to.row) return true;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x += sx; }
            if (e2 <= dx) { err += dx; y += sy; }
            if (x === to.col && y === to.row) return true;
            if (this.blocksSight(x, y, opts)) return false;
        }
    }

    // The nearest unhit target on this floor in the player's row or column with a clear line, or null.
    targetInLine() {
        const { player, obstacles, tileSize: t, currentFloor } = this.game;
        const me = centreTile({ x: player.x, y: player.y, w: player.width, h: player.height }, t);
        let best = null;
        let bestDistance = Infinity;
        for (const o of obstacles) {
            if (o.type !== 'target' || o.hit || o.floor !== currentFloor?.id) continue;
            const to = { col: Math.round(o.x / t), row: Math.round(o.y / t) };
            if (to.col !== me.col && to.row !== me.row) continue;
            const distance = Math.abs(to.col - me.col) + Math.abs(to.row - me.row);
            if (distance < bestDistance && this.clearLine(me, to)) {
                best = o;
                bestDistance = distance;
            }
        }
        return best;
    }

    // The SPACE prompt for a lever, seal or target the current character can act on, or null.
    // The prompt for the obstacle or shot SPACE would act on (same rules as handleObstacleInteraction).
    obstaclePrompt() {
        const { player, obstacles, tileSize: t } = this.game;
        const range = getInteractionRange();
        const near = (o) => Math.hypot(player.x - o.x, player.y - o.y) < range;
        const at = (o, label) => ({ x: o.x + t / 2, y: o.y + t + 4, label });

        const target = hasAbilityOf(this.game, 'nicholas') ? this.targetInLine() : null;
        if (target) return at(target, 'SPACE: Shoot');
        // The nearest one wins, so a lever next to a gate is pulled instead of the gate's hint showing.
        const obstacle = obstacles
            .filter(o => SPACE_OBSTACLES.includes(o.type) && this.isSolidObstacle(o) && near(o))
            .sort((a, b) => Math.hypot(player.x - a.x, player.y - a.y) - Math.hypot(player.x - b.x, player.y - b.y))[0];
        if (obstacle) return at(obstacle, obstacleLabel(obstacle, this.game));
        return null;
    }

    // The prompt for the object SPACE would act on, or null. Same order as handleSpaceKeyInteractions.
    objectPrompt() {
        const { player, chests, fillableChasms, npcs, gameState, tileSize: t } = this.game;
        const range = getInteractionRange();
        const at = (o, label) => ({ x: o.x + t / 2, y: o.y + t + 4, label });

        const item = floorItemPrompt(this.game);
        if (item) return item;

        const sentry = this.sentryInReach();
        if (sentry) return at(sentry, 'SPACE: Fight');

        const chest = chests.find(c => !c.opened && Math.hypot(player.x - c.x, player.y - c.y) < range);
        if (chest) return at(chest, 'SPACE: Open');

        const pet = npcs.find(n => n.id === 'pet');
        if (pet && pet.position && !petIsFollowing(gameState)) {
            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            if (Math.hypot(cx - (pet.position.x + 16), cy - (pet.position.y + 16)) < TALK_REACH) {
                return { x: pet.position.x + t / 2, y: pet.position.y + t + 4, label: 'SPACE: Free the pet' };
            }
        }

        const flap = flapPetAction(this.game);
        if (flap) {
            const front = flapInFront(this.game);
            return { x: front.flap.col * t + t / 2, y: front.flap.row * t + t + 4, label: flap.label };
        }

        const obstacle = this.obstaclePrompt();
        if (obstacle) return obstacle;

        const gap = fillableChasms.find(c => !c.filled && Math.hypot(player.x - c.x, player.y - c.y) < range);
        if (gap) return at(gap, hasAbilityOf(this.game, 'isabela') ? 'SPACE: Fill gap' : 'SPACE: Inspect gap');
        return null;
    }

    // The prompt for the NPC SPACE would talk to (party members too: the menu is how you manage them).
    npcPrompt(cx, cy) {
        const { tileSize: t, gameState } = this.game;
        const talk = this.nearestTalkable(cx, cy);
        if (!talk) return null;
        // A following teammate is at your side, so no icon is drawn for them, unless they are the one you face.
        if (gameState.partyMode(talk.id) === 'follow' && talk !== this.npcInFront()) return null;
        return { x: talk.position.x + t / 2, y: talk.position.y + t + 4, label: 'SPACE: Talk' };
    }

    // Can SPACE talk to this NPC at all? Not the player's character, not a pet that already follows.
    isTalkable(npc) {
        const { gameState } = this.game;
        if (!npc.position || npc.id === gameState.currentCharacter) return false;
        return !(npc.id === 'pet' && petIsFollowing(gameState));
    }

    // The talkable NPC on the tile right in front of the player (party members included), or null.
    npcInFront() {
        const { player, tileSize: t } = this.game;
        const [dx, dy] = FACING[player.direction] || [0, 0];
        const frontX = player.x + dx * t;
        const frontY = player.y + dy * t;
        return (this.game.npcs || []).find(n => this.isTalkable(n) &&
            Math.abs(n.position.x - frontX) < t / 2 && Math.abs(n.position.y - frontY) < t / 2) || null;
    }

    // The NPC SPACE talks to. First the one in front of the player (so you can pick a party member in the line,
    // map/mapLine.js). Otherwise the closest in reach: skips the player's character and a following pet. Party members
    // can be talked to (that is where Wait here / Follow me / Leave the team live), but anyone else in reach wins.
    nearestTalkable(cx, cy) {
        const front = this.npcInFront();
        if (front) return front;
        const { npcs, gameState } = this.game;
        let closest = null;
        let closestDistance = TALK_REACH;
        let member = null;
        let memberDistance = TALK_REACH;
        for (const npc of npcs) {
            if (!this.isTalkable(npc)) continue;
            const d = Math.hypot(cx - (npc.position.x + 16), cy - (npc.position.y + 16));
            if (gameState.partyMode(npc.id)) {
                if (d < memberDistance) { member = npc; memberDistance = d; }
            } else if (d < closestDistance) {
                closest = npc;
                closestDistance = d;
            }
        }
        return closest || member;
    }

    handleChasmInteraction(currentChar, interactionRange) {

        for (const chasm of this.game.fillableChasms) {
            if (!chasm.filled) {
                const dx = this.game.player.x - chasm.x;
                const dy = this.game.player.y - chasm.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < interactionRange) {
                    if (!hasAbilityOf(this.game, 'isabela')) {
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, 'Needs a builder (Isabela)', '#ff6666');
                    } else if (this.game.gameState.spendGrist({ build: gapCost(chasm) }, 'isabela')) {
                        chasm.filled = true;
                        const text = lentBy(this.game, 'isabela') ? 'Isabela fills the gap!' : 'Gap filled!';
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, text, '#4a3a5a');
                        this.game.saveMapState();
                    } else {
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, `Isabela needs ${gapCost(chasm)} Build grist`, '#ff6666');
                    }
                    return true;
                }
            }
        }
        return false;
    }

    // A grist chest's amount is saved too: a partly taken chest keeps what is left.
    saveChestStates() {
        this.game.gameState.chestStates = this.game.chests.map(chest => ({
            opened: chest.opened || false,
            puzzleSolved: chest.puzzleSolved || false,
            amount: chest.item === 'grist' ? chest.amount : undefined
        }));
    }

    restoreChestStates() {
        if (this.game.gameState.chestStates && this.game.gameState.chestStates.length > 0) {
            this.game.gameState.chestStates.forEach((savedState, index) => {
                if (this.game.chests[index]) {
                    this.game.chests[index].opened = savedState.opened || false;
                    this.game.chests[index].puzzleSolved = savedState.puzzleSolved || false;
                    if (this.game.chests[index].item === 'grist' && typeof savedState.amount === 'number') {
                        this.game.chests[index].amount = savedState.amount;
                    }
                }
            });
        }
    }

    onLogicPuzzleComplete(success) {
        if (finishSealPuzzle(this.game, success)) return;
        if (success && this.game.currentPuzzleChest) {
            const chest = this.game.currentPuzzleChest;

            chest.puzzleSolved = true;
            this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, 'Puzzle solved!', '#00ff00');
            this.saveChestStates();
            this.game.gameState.save();
        } else if (!success) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Puzzle failed! Try again', '#ff6666');
        }

        this.game.currentPuzzleChest = null;
    }

    handleCanvasClick(e) {
        const rect = this.game.canvas.getBoundingClientRect();
        const scaleX = this.game.canvas.width / rect.width;
        const scaleY = this.game.canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        if (this.game.logicPuzzle && this.game.logicPuzzle.active) {
            this.game.logicPuzzle.handleClick(x, y);
            return;
        }

        if (this.game.inMiniGame && this.game.miniGame) {
            this.game.miniGame.handleClick(x, y);
            return;
        }

        if (this.game.inCombat || this.game.transition) {
            return;
        }

        this.handleClickAbility(x, y);
    }

    checkCollision(x, y, width, height, excludeAgent = null) {
        const tileLeft = Math.floor(x / this.game.tileSize);
        const tileRight = Math.floor((x + width - 1) / this.game.tileSize);
        const tileTop = Math.floor(y / this.game.tileSize);
        const tileBottom = Math.floor((y + height - 1) / this.game.tileSize);

        for (let ty = tileTop; ty <= tileBottom; ty++) {
            for (let tx = tileLeft; tx <= tileRight; tx++) {
                if (ty >= 0 && ty < this.game.mapRows && tx >= 0 && tx < this.game.mapCols) {
                    const tileType = this.game.mapTiles[ty][tx];
                    if (tileType === 1 || tileType === 2) {
                        return true;
                    }
                }
            }
        }

        if (this.solidAt(x, y, width, height)) return true;

        for (const npc of this.game.npcs) {
            if (npc && npc.position && !passesThrough(this.game.gameState, npc)) {
                if (x < npc.position.x + this.game.tileSize &&
                    x + width > npc.position.x &&
                    y < npc.position.y + this.game.tileSize &&
                    y + height > npc.position.y) {
                    return true;
                }
            }
        }

        for (const agent of this.game.agents) {
            if (agent && !agent.defeated && agent !== excludeAgent && !sentryAndWalker(agent, excludeAgent)) {
                if (x < agent.x + this.game.tileSize &&
                    x + width > agent.x &&
                    y < agent.y + this.game.tileSize &&
                    y + height > agent.y) {
                    return true;
                }
            }
        }

        if (this.game.player) {
            if (x < this.game.player.x + this.game.player.width &&
                x + width > this.game.player.x &&
                y < this.game.player.y + this.game.player.height &&
                y + height > this.game.player.y) {
                const isPlayerMoving = (x === this.game.player.x && y === this.game.player.y);
                if (!isPlayerMoving) {
                    return true;
                }
            }
        }

        return false;
    }

    getCurrentLocation(x, y) {
        const col = x / this.game.tileSize;
        const row = y / this.game.tileSize;
        const room = this.game.rooms.find(r =>
            col >= r.x && col < r.x + r.width && row >= r.y && row < r.y + r.height);
        return room ? room.id : null;
    }

    // Where the camera wants to be: centred on the player, kept inside the current floor.
    // A floor smaller than the view is centred on that axis.
    cameraTarget() {
        const { player, camera, currentFloor: floor, tileSize: t } = this.game;
        const centerX = player.x + player.width / 2;
        const centerY = player.y + player.height / 2;
        const box = floor
            ? { x: floor.x * t, y: floor.y * t, w: floor.width * t, h: floor.height * t }
            : { x: 0, y: 0, w: this.game.mapWidth, h: this.game.mapHeight };
        const fit = (value, start, size, view) => (size <= view
            ? start + size / 2 - view / 2
            : Math.max(start, Math.min(start + size - view, value)));
        return {
            x: fit(centerX - camera.width / 2, box.x, box.w, camera.width),
            y: fit(centerY - camera.height / 2, box.y, box.h, camera.height),
        };
    }

    // Jumps the camera to its target (used when the floor changes, so there is no slide across).
    snapCamera() {
        const target = this.cameraTarget();
        this.game.camera.x = target.x;
        this.game.camera.y = target.y;
    }

    updateCamera() {
        const target = this.cameraTarget();
        this.game.camera.x += (target.x - this.game.camera.x) * 0.1;
        this.game.camera.y += (target.y - this.game.camera.y) * 0.1;
    }

    // Records what SPACE would act on, so the renderer can show a prompt.
    checkForInteractions() {
        const { player, gameState } = this.game;
        const centerX = player.x + player.width / 2;
        const centerY = player.y + player.height / 2;
        // Same order as SPACE: objects first, then the NPC it would talk to.
        this.game.interactionTarget = this.objectPrompt() ||
            this.npcPrompt(centerX, centerY);
    }

    tryInteract() {
        const playerCenterX = this.game.player.x + this.game.player.width / 2;
        const playerCenterY = this.game.player.y + this.game.player.height / 2;

        const closestNPC = this.nearestTalkable(playerCenterX, playerCenterY);

        if (closestNPC?.id === 'pet') {
            freePet(this.game);
            return true;
        }

        if (closestNPC) {
            const npcCenterX = closestNPC.position.x + 16;
            const npcCenterY = closestNPC.position.y + 16;
            const dx = playerCenterX - npcCenterX;
            const dy = playerCenterY - npcCenterY;

            if (Math.abs(dx) > Math.abs(dy)) {
                closestNPC.direction = dx > 0 ? 'right' : 'left';
            } else {
                closestNPC.direction = dy > 0 ? 'down' : 'up';
            }

            this.game.gameOrchestrator.showInteractionMenu(closestNPC.id);
            return true;
        }

        return false;
    }
}

// isBlocked, solidAt and someSolid (the player's collision, with the walk-out rule): map/mapOverlap.js.
Object.assign(MapInteractions.prototype, playerCollisionMethods);
// updatePlayerMovement, tryStep, tryPushBoulder (grid movement): map/mapGridMove.js.
Object.assign(MapInteractions.prototype, gridMoveMethods);
