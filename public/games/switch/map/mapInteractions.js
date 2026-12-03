import { getInteractionRange } from '../constants.js';
import { TILE } from './mapData.js';
import { centreTile } from './mapSignals.js';
import { petIsFollowing, freePet } from './mapPet.js';

const TELEPORT_RANGE = 5; // tiles, between tile centres

// Obstacles SPACE acts on when the player is near them. Targets are handled by line of sight.
// Reset stones are handled by resetStones(), not by RULES.
const SPACE_OBSTACLES = ['rubble', 'growth', 'gate', 'lever', 'seal', 'reset'];
// [who may act, floating text on success, hint for anyone else]. Gates have no one: a signal opens them.
const RULES = {
    rubble: ['alexis', 'Smashed!', 'Needs raw strength (Alexis)'],
    growth: ['chloe', 'It blooms and parts', 'Needs a Life player (Chloe)'],
    gate: [null, '', 'Sealed. Look for a target'],
    seal: ['austine', 'The seal unravels', 'A mind-lock. Austine could read it.'],
};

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
                if (currentChar.abilities.includes('puzzleSolver')) {
                    this.game.showFloatingText(worldX, worldY, 'Austine can auto-solve locked cases', '#5db473');
                }
                break;
        }
    }

    isWarded(x, y) {
        const col = x / this.game.tileSize;
        const row = y / this.game.tileSize;
        return this.game.rooms.some(r => r.warded &&
            col >= r.x && col < r.x + r.width && row >= r.y && row < r.y + r.height);
    }

    handleTeleport(targetX, targetY) {
        if (this.isWarded(targetX, targetY) || this.isWarded(this.game.player.x, this.game.player.y)) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'A ward blocks teleporting', '#ff6666');
            return;
        }
        if (this.game.playerFrozen) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Cannot teleport while being watched!', '#ff6666');
            return;
        }
        if (this.game.getFloorAt(targetX, targetY) !== this.game.currentFloor) {
            this.game.showFloatingText(this.game.player.x, this.game.player.y - 40, 'Too far', '#ff6666');
            return;
        }

        const { player, tileSize: t } = this.game;
        const from = centreTile({ x: player.x, y: player.y, w: player.width, h: player.height }, t);
        const to = { col: Math.floor(targetX / t), row: Math.floor(targetY / t) };
        if (Math.hypot(to.col - from.col, to.row - from.row) > TELEPORT_RANGE) {
            this.game.showFloatingText(player.x, player.y - 40, 'Too far to teleport', '#ff6666');
            return;
        }
        if (!this.clearLine(from, to)) {
            this.game.showFloatingText(player.x, player.y - 40, "Can't see there", '#ff6666');
            return;
        }

        const centerOffsetX = this.game.player.width / 2;
        const centerOffsetY = this.game.player.height / 2;
        const targetPlayerX = targetX - centerOffsetX;
        const targetPlayerY = targetY - centerOffsetY;

        const clampedX = Math.max(0, Math.min(this.game.mapWidth - this.game.player.width, targetPlayerX));
        const clampedY = Math.max(0, Math.min(this.game.mapHeight - this.game.player.height, targetPlayerY));

        if (this.isValidTeleportLocation(clampedX, clampedY)) {
            this.game.player.x = clampedX;
            this.game.player.y = clampedY;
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
            if (npc && npc.position && npc.id !== 'pet') {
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

    // A gate is solid until it opens. Rubble, growth, levers, targets and seals are solid until broken or hit.
    isSolidObstacle(o) {
        if (o.broken) return false;
        if (o.type === 'gate') return o.open !== true;
        return true;
    }

    // Anything on the current floor that stops the player (or a guard) in the box x,y,w,h.
    // Walkable on purpose: stairs and plates. Miasma stops everyone except Tyson.
    solidAt(x, y, w, h, margin = 0) {
        const { tileSize: t, boulders, obstacles, fillableChasms, holes, chests, signs, miasma } = this.game;
        const hit = (o) => x < o.x + t + margin && x + w > o.x - margin &&
            y < o.y + t + margin && y + h > o.y - margin;

        if (boulders.some(hit)) return true;
        if (obstacles.some(o => this.isSolidObstacle(o) && hit(o))) return true;
        if (fillableChasms.some(c => !c.filled && hit(c))) return true;
        if (holes.some(h => !h.filled && hit(h))) return true;
        if (chests.some(c => !c.opened && hit(c))) return true;
        if (signs.some(hit)) return true;
        if (this.game.gameState.getCurrentCharacter()?.id !== 'tyson' && miasma.some(hit)) return true;
        return false;
    }

    handleGristCreation(worldX, worldY) {
        this.game.gameState.grist = Math.min(this.game.gameState.grist + 10, 100);
        this.game.showFloatingText(worldX, worldY, `Grist: ${this.game.gameState.grist}`, '#d85221');
        this.game.gameState.save();
    }

    handleSpaceKeyInteractions() {
        const currentChar = this.game.gameState.getCurrentCharacter();
        const interactionRange = getInteractionRange();

        if (this.handleChestInteraction(currentChar, interactionRange)) return;
        if (this.handleObstacleInteraction(currentChar, interactionRange)) return;
        if (this.handleChasmInteraction(currentChar, interactionRange)) return;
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
            this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, 'Only Opal or Austine can open this', '#ff6666');
            return true;
        }

        if (chest.puzzleSolved) {
            if (chest.item === 'opalMap' && currentChar.id !== 'opal') {
                this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, 'Only Opal can pick up this map!', '#ff6666');
                return true;
            }
            if (chest.item === 'austineMap' && currentChar.id !== 'austine') {
                this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, 'Only Austine can pick up this map!', '#ff6666');
                return true;
            }

            chest.opened = true;
            this.game.gameState.addToInventory(currentChar.id, chest.item);
            this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, `Found ${chest.item}!`, '#FFD700');

            if (chest.item === 'opalMap' && this.game.gameState.gameItems?.opalMap) {
                this.game.gameState.gameItems.opalMap.found = true;
            } else if (chest.item === 'austineMap' && this.game.gameState.gameItems?.austineMap) {
                this.game.gameState.gameItems.austineMap.found = true;
            }

            if (this.game.questLogic) {
                this.game.questLogic.autoCompleteHistoricalActions('austine');
                this.game.questLogic.autoCompleteHistoricalActions('isabela');
                this.game.questLogic.autoCompleteHistoricalActions('alexis');
                this.game.questLogic.autoCompleteHistoricalActions('nicholas');
                this.game.questLogic.autoCompleteHistoricalActions('tyson');
                this.game.questLogic.autoCompleteHistoricalActions('chloe');
                this.game.questLogic.autoCompleteHistoricalActions('opal');
                this.game.questLogic.autoCompleteHistoricalActions('victor');

                if (this.game.updateQuestUI) {
                    this.game.updateQuestUI();
                }
            }

            this.saveChestStates();
            this.game.gameState.save();
            return true;
        }

        this.game.logicPuzzle.puzzleType = chest.item === 'opalMap' ? 'rowcol' : 'neighbor';
        this.game.currentPuzzleChest = chest;
        this.game.logicPuzzle.start(currentChar.id);
        return true;
    }

    openChest(chest, currentChar) {
        const above = (text) => this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, text, '#ff6666');
        if (chest.restrictedTo && !chest.restrictedTo.includes(currentChar.id)) {
            const names = chest.restrictedTo.map(id => id[0].toUpperCase() + id.slice(1)).join(' or ');
            above(`Only ${names} can take this`);
            return true;
        }
        if (chest.item === 'grist') {
            // Grist is a currency, so it never takes an inventory slot.
            this.game.gameState.grist = Math.min(this.game.gameState.grist + chest.amount, 100);
        } else if (!this.game.gameState.addToInventory(currentChar.id, chest.item)) {
            above('Inventory full');
            return true;
        }
        chest.opened = true;
        this.game.showFloatingText(chest.x + this.game.tileSize/2, chest.y, `Found ${chest.item}!`, '#FFD700');

        if (chest.item === 'puzzlePiece' && this.game.gameState.gameItems?.puzzlePiece) {
            this.game.gameState.gameItems.puzzlePiece.found = true;
        }

        if (this.game.questLogic) {
            this.game.questLogic.autoCompleteHistoricalActions('austine');
            this.game.questLogic.autoCompleteHistoricalActions('isabela');
            this.game.questLogic.autoCompleteHistoricalActions('alexis');
            this.game.questLogic.autoCompleteHistoricalActions('nicholas');
            this.game.questLogic.autoCompleteHistoricalActions('tyson');
            this.game.questLogic.autoCompleteHistoricalActions('chloe');
            this.game.questLogic.autoCompleteHistoricalActions('opal');
            this.game.questLogic.autoCompleteHistoricalActions('victor');

            if (this.game.updateQuestUI) {
                this.game.updateQuestUI();
            }
        }

        this.saveChestStates();
        this.game.gameState.save();
        return true;
    }

    handleBoulderInteraction(currentChar, interactionRange) {
        if (currentChar.id !== 'opal') return false;

        for (const boulder of this.game.boulders) {
            const dx = this.game.player.x - boulder.x;
            const dy = this.game.player.y - boulder.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < interactionRange) {
                let pushX = 0;
                let pushY = 0;

                if (this.game.player.direction === 'up') pushY = -this.game.tileSize;
                else if (this.game.player.direction === 'down') pushY = this.game.tileSize;
                else if (this.game.player.direction === 'left') pushX = -this.game.tileSize;
                else if (this.game.player.direction === 'right') pushX = this.game.tileSize;

                const newBoulderX = boulder.x + pushX;
                const newBoulderY = boulder.y + pushY;

                const boulderTileX = Math.floor(newBoulderX / this.game.tileSize);
                const boulderTileY = Math.floor(newBoulderY / this.game.tileSize);

                if (boulderTileY >= 0 && boulderTileY < this.game.mapRows &&
                    boulderTileX >= 0 && boulderTileX < this.game.mapCols) {
                    const tileType = this.game.mapTiles[boulderTileY][boulderTileX];

                    let boulderBlocked = false;
                    for (const otherBoulder of this.game.boulders) {
                        if (otherBoulder !== boulder) {
                            if (otherBoulder.x === newBoulderX && otherBoulder.y === newBoulderY) {
                                boulderBlocked = true;
                                break;
                            }
                        }
                    }

                    if (tileType === 0 && !boulderBlocked) {
                        boulder.x = newBoulderX;
                        boulder.y = newBoulderY;
                        this.game.showFloatingText(boulder.x + this.game.tileSize/2, boulder.y, 'Pushed!', '#6a5a7a');
                    } else {
                        this.game.showFloatingText(boulder.x + this.game.tileSize/2, boulder.y, 'Cannot push here', '#ff6666');
                    }
                }
                return true;
            }
        }
        return false;
    }

    // Alexis smashes rubble, Chloe revives growth, Austine opens seals, anyone pulls levers,
    // Nicholas shoots targets in line with him.
    handleObstacleInteraction(currentChar, interactionRange) {
        const { player, obstacles, tileSize } = this.game;
        const say = (o, text, color) => this.game.showFloatingText(o.x + tileSize / 2, o.y, text, color);
        const near = (o) => Math.hypot(player.x - o.x, player.y - o.y) < interactionRange;

        const target = this.targetInLine();
        if (target && currentChar.id === 'nicholas') {
            target.hit = true;
            this.game.latchSignal(target.signal);
            say(target, 'Bullseye!', '#f2a400');
            this.game.saveMapState();
            return true;
        }

        const obstacle = obstacles.find(o => SPACE_OBSTACLES.includes(o.type) && this.isSolidObstacle(o) &&
            !(o.type === 'lever' && o.pulled) && near(o));
        if (obstacle) {
            if (obstacle.type === 'lever') {
                obstacle.pulled = true;
                this.game.latchSignal(obstacle.signal);
                say(obstacle, 'Lever pulled', '#f4c85a');
                this.game.saveMapState();
                return true;
            }

            if (obstacle.type === 'reset') {
                this.resetStones(obstacle);
                return true;
            }

            const [who, done, hint] = RULES[obstacle.type];
            if (currentChar.id !== who) {
                say(obstacle, hint, '#ff6666');
                return true;
            }
            obstacle.broken = true;
            this.game.latchSignal(obstacle.signal);
            say(obstacle, done, '#a0e080');
            this.game.saveMapState();
            return true;
        }

        if (target) {
            say(target, 'A target. Nicholas could hit that.', '#ff6666');
            return true;
        }
        return false;
    }

    // SPACE at the reset stone: every boulder on its floor goes back to its start and every hole there
    // opens again. Refused while anyone (player or NPC, the pet included) stands on a start or a hole.
    resetStones(stone) {
        const { player, npcs, boulders, holes, boulderStarts, tileSize: t } = this.game;
        const floor = stone.floor;
        const say = (text, color) => this.game.showFloatingText(stone.x + t / 2, stone.y, text, color);

        const starts = boulderStarts.filter(b => b.floor === floor);
        const floorHoles = holes.filter(h => h.floor === floor);
        const spots = [...starts.map(b => b.home), ...floorHoles];
        const bodies = [
            { x: player.x, y: player.y, w: player.width, h: player.height },
            ...npcs.filter(n => n.position).map(n => ({ x: n.position.x, y: n.position.y, w: t, h: t })),
        ];
        const occupied = spots.some(s => bodies.some(b =>
            b.x < s.x + t && b.x + b.w > s.x && b.y < s.y + t && b.y + b.h > s.y));
        if (occupied) {
            say('Something is standing in the way', '#ff6666');
            return;
        }

        for (let i = boulders.length - 1; i >= 0; i--) {
            if (boulders[i].floor === floor) boulders.splice(i, 1);
        }
        for (const start of starts) {
            boulders.push({ ...start, home: { ...start.home } });
        }
        floorHoles.forEach(h => { h.filled = false; });

        this.game.refreshGates();
        say('The stones roll back', '#a0e080');
        this.game.saveMapState();
    }

    // Is a tile a wall, closed gate, unbroken obstacle, boulder, unopened chest or sign? Those stop
    // a shot or a teleport line. Void, gaps, miasma and plates do not.
    blocksSight(col, row) {
        const { mapTiles, mapRows, mapCols, tileSize: t, boulders, chests, signs, obstacles } = this.game;
        if (row < 0 || row >= mapRows || col < 0 || col >= mapCols) return true;
        if (mapTiles[row][col] === TILE.WALL) return true;
        const at = (o) => Math.round(o.x / t) === col && Math.round(o.y / t) === row;
        return boulders.some(at) ||
            obstacles.some(o => this.isSolidObstacle(o) && at(o)) ||
            chests.some(c => !c.opened && at(c)) ||
            signs.some(at);
    }

    // Bresenham line between two tiles: true when no tile strictly between them blocks sight.
    clearLine(from, to) {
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
            if (this.blocksSight(x, y)) return false;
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
    signalPrompt(charId) {
        const { player, obstacles, tileSize: t } = this.game;
        const range = getInteractionRange();
        const near = (o) => Math.hypot(player.x - o.x, player.y - o.y) < range;
        const at = (o, label) => ({ x: o.x + t / 2, y: o.y + t + 4, label });

        const stone = obstacles.find(o => o.type === 'reset' && near(o));
        if (stone) return at(stone, 'SPACE: Reset the stones');
        const lever = obstacles.find(o => o.type === 'lever' && !o.pulled && near(o));
        if (lever) return at(lever, 'SPACE: Pull');
        const seal = obstacles.find(o => o.type === 'seal' && !o.broken && near(o));
        if (seal && charId === 'austine') return at(seal, 'SPACE: Read seal');
        const target = charId === 'nicholas' ? this.targetInLine() : null;
        if (target) return at(target, 'SPACE: Shoot');
        return null;
    }

    handleChasmInteraction(currentChar, interactionRange) {

        for (const chasm of this.game.fillableChasms) {
            if (!chasm.filled) {
                const dx = this.game.player.x - chasm.x;
                const dy = this.game.player.y - chasm.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < interactionRange) {
                    if (currentChar.id !== 'isabela') {
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, 'Needs a builder (Isabela)', '#ff6666');
                    } else if (this.game.gameState.grist >= 10) {
                        chasm.filled = true;
                        this.game.gameState.grist -= 10;
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, 'Chasm Filled!', '#4a3a5a');
                        this.game.saveMapState();
                    } else {
                        this.game.showFloatingText(chasm.x + this.game.tileSize/2, chasm.y, 'Need 10 grist', '#ff6666');
                    }
                    return true;
                }
            }
        }
        return false;
    }

    saveChestStates() {
        this.game.gameState.chestStates = this.game.chests.map(chest => ({
            opened: chest.opened || false,
            puzzleSolved: chest.puzzleSolved || false
        }));
    }

    restoreChestStates() {
        if (this.game.gameState.chestStates && this.game.gameState.chestStates.length > 0) {
            this.game.gameState.chestStates.forEach((savedState, index) => {
                if (this.game.chests[index]) {
                    this.game.chests[index].opened = savedState.opened || false;
                    this.game.chests[index].puzzleSolved = savedState.puzzleSolved || false;
                }
            });
        }
    }

    onLogicPuzzleComplete(success) {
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

        this.checkItemPickup(x, y);
        this.handleClickAbility(x, y);
    }

    checkItemPickup(x, y) {
        const worldX = x + this.game.camera.x;
        const worldY = y + this.game.camera.y;

        for (const itemId in this.game.gameState.gameItems) {
            const item = this.game.gameState.gameItems[itemId];
            if (item.found || !item.position) continue;

            const dx = worldX - item.position.x;
            const dy = worldY - item.position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < 40) {
                this.game.gameState.gameItems[itemId].found = true;
                this.game.gameState.addToInventory(this.game.gameState.currentCharacter, itemId);
                this.game.showFloatingText(item.position.x - this.game.camera.x, item.position.y - this.game.camera.y, `Found ${itemId}!`, '#FFD700');
                this.game.updateInventoryUI();
                this.game.updateQuestUI();
                this.game.gameState.save();
                return;
            }
        }
    }

    checkForItemPickups() {
        if (!this.game.gameState || !this.game.gameState.gameItems) return;

        const playerCenterX = this.game.player.x + this.game.player.width / 2;
        const playerCenterY = this.game.player.y + this.game.player.height / 2;
        const pickupDistance = 40;

        for (const [itemId, itemData] of Object.entries(this.game.gameState.gameItems)) {
            if (!itemData.collected) {
                const dx = playerCenterX - (itemData.x + 16);
                const dy = playerCenterY - (itemData.y + 16);
                const distance = Math.hypot(dx, dy);

                if (distance < pickupDistance) {
                    this.game.gameState.pickupItem(itemId);
                    this.game.updateInventoryUI();

                    if (this.game.questLogic) {
                        this.game.questLogic.autoCompleteHistoricalActions('austine');
                        this.game.questLogic.autoCompleteHistoricalActions('isabela');
                        this.game.questLogic.autoCompleteHistoricalActions('alexis');
                        this.game.questLogic.autoCompleteHistoricalActions('nicholas');
                        this.game.questLogic.autoCompleteHistoricalActions('tyson');
                        this.game.questLogic.autoCompleteHistoricalActions('chloe');
                        this.game.questLogic.autoCompleteHistoricalActions('opal');
                        this.game.questLogic.autoCompleteHistoricalActions('victor');
                    }

                    this.game.updateQuestUI();
                }
            }
        }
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
            if (npc && npc.position && npc.id !== 'pet') {
                if (x < npc.position.x + this.game.tileSize &&
                    x + width > npc.position.x &&
                    y < npc.position.y + this.game.tileSize &&
                    y + height > npc.position.y) {
                    return true;
                }
            }
        }

        for (const agent of this.game.agents) {
            if (agent && !agent.defeated && agent !== excludeAgent) {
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

    updatePlayerMovement() {
        if (this.game.inCombat || this.game.transition) return;
        if (this.game.dialogueManager.showingMenu) return;
        if (this.game.playerFrozen) return;

        let dx = 0;
        let dy = 0;

        const base = this.game.player.speed;
        const vertical = (this.game.keys['KeyW'] || this.game.keys['ArrowUp']) || (this.game.keys['KeyS'] || this.game.keys['ArrowDown']);
        const horizontal = (this.game.keys['KeyA'] || this.game.keys['ArrowLeft']) || (this.game.keys['KeyD'] || this.game.keys['ArrowRight']);
        const step = (vertical && horizontal) ? base * 0.82 : base;

        if (this.game.keys['KeyW'] || this.game.keys['ArrowUp']) {
            dy = -step;
            this.game.player.direction = 'up';
        }
        if (this.game.keys['KeyS'] || this.game.keys['ArrowDown']) {
            dy = step;
            this.game.player.direction = 'down';
        }
        if (this.game.keys['KeyA'] || this.game.keys['ArrowLeft']) {
            dx = -step;
            this.game.player.direction = 'left';
        }
        if (this.game.keys['KeyD'] || this.game.keys['ArrowRight']) {
            dx = step;
            this.game.player.direction = 'right';
        }

        this.game.player.isMoving = dx !== 0 || dy !== 0;

        const { player, gameState } = this.game;
        const moved = (dx !== 0 && this.tryStep(dx, 0)) | (dy !== 0 && this.tryStep(0, dy));

        // Walking into a gap just off-centre eases the player into line with it.
        if (!moved && (dx === 0) !== (dy === 0)) {
            const axis = dx === 0 ? 'x' : 'y';
            const t = this.game.tileSize;
            const offset = Math.round(player[axis] / t) * t - player[axis];
            const aligned = { x: player.x, y: player.y, [axis]: player[axis] + offset };
            if (offset !== 0 && Math.abs(offset) <= 12 && !this.isBlocked(aligned.x + dx, aligned.y + dy)) {
                const nudge = Math.sign(offset) * Math.min(Math.abs(offset), player.speed);
                this.tryStep(axis === 'x' ? nudge : 0, axis === 'y' ? nudge : 0);
            }
        }

        const currentChar = gameState.getCurrentCharacter();
        if (!currentChar) return;
        gameState.characterPositions[currentChar.id] = { x: player.x, y: player.y };

        const location = this.getCurrentLocation(player.x, player.y);
        if (location) {
            gameState.visitedLocations = gameState.visitedLocations || {};
            if (!gameState.visitedLocations[location]) {
                gameState.visitedLocations[location] = true;
                this.game.questLogic?.syncAll();
                gameState.save();
            }
        }
    }

    isBlocked(x, y) {
        const { player, tileSize, mapTiles, mapRows, mapCols } = this.game;
        if (x < 0 || y < 0 || x + player.width > this.game.mapWidth || y + player.height > this.game.mapHeight) return true;

        for (let ty = Math.floor(y / tileSize); ty <= Math.floor((y + player.height - 1) / tileSize); ty++) {
            for (let tx = Math.floor(x / tileSize); tx <= Math.floor((x + player.width - 1) / tileSize); tx++) {
                if (ty < mapRows && tx < mapCols && mapTiles[ty][tx] !== 0) return true;
            }
        }

        if (this.solidAt(x, y, player.width, player.height)) return true;

        const hits = (ox, oy) => x < ox + tileSize && x + player.width > ox && y < oy + tileSize && y + player.height > oy;
        return this.game.npcs.some(n => n.position && n.id !== 'pet' && hits(n.position.x, n.position.y)) ||
            this.game.agents.some(a => !a.defeated && hits(a.x, a.y));
    }

    tryStep(dx, dy) {
        const { player } = this.game;
        const x = player.x + dx;
        const y = player.y + dy;
        if (!this.isBlocked(x, y)) {
            player.x = x;
            player.y = y;
            return true;
        }
        this.tryPushBoulder(x, y);
        return false;
    }

    // Only Opal can shift boulders, one tile at a time.
    tryPushBoulder(x, y) {
        const { player, tileSize: t, boulders, holes } = this.game;
        if (this.game.boulderPushing || this.game.gameState.getCurrentCharacter().id !== 'opal') return;

        const boulder = boulders.find(b =>
            x < b.x + t && x + player.width > b.x && y < b.y + t && y + player.height > b.y);
        if (!boulder) return;

        const [pushX, pushY] = { up: [0, -t], down: [0, t], left: [-t, 0], right: [t, 0] }[player.direction];
        const toX = boulder.x + pushX;
        const toY = boulder.y + pushY;
        const occupies = (o) => o.x === toX && o.y === toY;
        // An unfilled hole on this floor swallows the boulder.
        const hole = holes.find(h => !h.filled && h.floor === boulder.floor && occupies(h));
        // Floor only: void, stairs, miasma, gaps, chests, signs, closed gates and other obstacles stop it.
        const free = hole || (
            this.game.mapTiles[toY / t]?.[toX / t] === TILE.FLOOR &&
            !boulders.some(occupies) &&
            !this.game.chests.some(c => !c.opened && occupies(c)) &&
            !this.game.signs.some(occupies) &&
            !this.game.obstacles.some(o => this.isSolidObstacle(o) && occupies(o)) &&
            !this.game.fillableChasms.some(c => !c.filled && occupies(c)) &&
            !this.game.stairs.some(occupies) &&
            !this.game.miasma.some(occupies));
        if (!free) return;

        this.game.boulderPushing = true;
        const { x: startX, y: startY } = boulder;
        const startTime = Date.now();
        const animate = () => {
            const progress = Math.min((Date.now() - startTime) / 250, 1);
            boulder.x = startX + pushX * progress;
            boulder.y = startY + pushY * progress;
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.game.boulderPushing = false;
                if (hole) {
                    const index = boulders.indexOf(boulder);
                    if (index >= 0) boulders.splice(index, 1);
                    hole.filled = true;
                    this.game.showFloatingText(hole.x + t / 2, hole.y, 'The stone fills the hole', '#6a5a7a');
                }
                this.game.saveMapState();
            }
        };
        animate();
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
        const { player, npcs, chests, gameState, tileSize } = this.game;
        const centerX = player.x + player.width / 2;
        const centerY = player.y + player.height / 2;
        let target = null;
        let closest = 50; // same reach as tryInteract()

        for (const npc of npcs) {
            if (npc.id === gameState.currentCharacter) continue;
            if (npc.id === 'pet' && petIsFollowing(gameState)) continue;
            const distance = Math.hypot(centerX - (npc.position.x + 16), centerY - (npc.position.y + 16));
            if (distance < closest) {
                closest = distance;
                const label = npc.id === 'pet' ? 'SPACE: Free the pet' : 'SPACE: Talk';
                target = { x: npc.position.x + tileSize / 2, y: npc.position.y + tileSize + 4, label };
            }
        }

        if (!target) {
            const chest = chests.find(c => !c.opened && Math.hypot(player.x - c.x, player.y - c.y) < getInteractionRange());
            if (chest) {
                target = { x: chest.x + tileSize / 2, y: chest.y + tileSize + 4, label: 'SPACE: Open' };
            }
        }

        if (!target) {
            target = this.signalPrompt(gameState.currentCharacter);
        }

        this.game.interactionTarget = target;
    }

    tryInteract() {
        const playerCenterX = this.game.player.x + this.game.player.width / 2;
        const playerCenterY = this.game.player.y + this.game.player.height / 2;
        const interactionDistance = 50;

        let closestNPC = null;
        let closestDistance = interactionDistance;

        for (const npc of this.game.npcs) {
            if (npc.id === this.game.gameState.currentCharacter) continue;
            if (npc.id === 'pet' && petIsFollowing(this.game.gameState)) continue;

            const dx = playerCenterX - (npc.position.x + 16);
            const dy = playerCenterY - (npc.position.y + 16);
            const distance = Math.hypot(dx, dy);

            if (distance < closestDistance) {
                closestNPC = npc;
                closestDistance = distance;
            }
        }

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
