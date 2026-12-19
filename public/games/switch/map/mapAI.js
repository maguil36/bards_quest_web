// Guard sight rules (map/mapObstacleRules.js) are shared with the sight of Opal's teleport line.
import { obstacleBlocksGuardSight } from './mapObstacleRules.js';

// Ticks (60 Hz) a chasing guard may go without getting closer before the encounter starts anyway.
const CHASE_STUCK_TICKS = 90;
// Ticks after which one chase ends in an encounter, so the frozen player is never left waiting.
const CHASE_MAX_TICKS = 600;
// A chase path is re-planned this often, or sooner when the player moves to another tile.
const CHASE_REPATH_TICKS = 20;

export class MapAI {
    constructor(config) {
        if (config.game) {
            this.game = config.game;
            this.player = config.game.player;
            this.agents = config.game.agents;
            this.tileSize = config.game.tileSize;
            this.getInCombat = () => config.game.inCombat;
            this.setPlayerFrozen = (value) => { config.game.playerFrozen = value; };
            this.startAgentCombat = (agent) => config.game.startAgentCombat(agent);
            this.checkCollision = (x, y, w, h, excludeAgent) => config.game.checkCollision(x, y, w, h, excludeAgent);
            this.playEncounterMusic = (enemyType) => {
                if (config.game.audioManager && typeof config.game.audioManager.playEncounterMusic === 'function') {
                    config.game.audioManager.playEncounterMusic(enemyType);
                }
            };
            this.startEncounterDialogue = (agent) => {
                if (config.game.startEncounterDialogue) {
                    config.game.startEncounterDialogue(agent);
                }
            };
        } else {
            this.player = config.player;
            this.agents = config.agents;
            this.tileSize = config.tileSize;
            this.getInCombat = config.getInCombat || (() => false);
            this.setPlayerFrozen = config.setPlayerFrozen || (() => {});
            this.startAgentCombat = config.callbacks?.startAgentCombat || (() => {});
            this.checkCollision = config.callbacks?.checkCollision || (() => false);
            this.playEncounterMusic = config.callbacks?.playEncounterMusic || (() => {});
            this.startEncounterDialogue = config.callbacks?.startEncounterDialogue || (() => {});
        }
    }

    updateAgents() {
        if (this.getInCombat()) return;

        // Only guards on the player's floor move or look for the player.
        const floorId = this.game?.currentFloor?.id;
        for (const agent of this.agents) {
            if (agent.defeated) continue;
            if (this.game && agent.floor !== floorId) continue;
            // Spire sentries only stand guard: no patrol, no spotting, no chase (map/mapSentries.js).
            if (agent.sentry) continue;
            // A guard with onlyFor spots and chases only those characters (Courtyard Droll: Tyson). Anyone else walks past it.
            if (agent.onlyFor && this.game && !agent.onlyFor.includes(this.game.gameState.currentCharacter)) {
                agent.alerted = false;
                agent.chasing = false;
                agent.encounterStarted = false;
            }

            let isMoving = false;

            if (agent.alerted && !agent.chasing) {
                const alertDuration = Date.now() - agent.alertTime;
                if (alertDuration >= 1000) {
                    agent.chasing = true;
                    agent.alerted = false;
                    this._resetChase(agent);
                    this._persistAgentState(agent);
                }
            } else if (agent.chasing) {
                isMoving = this.chaseStep(agent);
                const distance = Math.hypot(this.player.x - agent.x, this.player.y - agent.y);

                // The player is frozen while a guard chases, so the fight starts when the guard is close,
                // or when it cannot get any closer (or the chase has run too long).
                if (!agent.encounterStarted && (distance < this.tileSize * 1.5 || this._chaseGaveUp(agent, distance))) {
                    agent.encounterStarted = true;
                    this.startEncounterDialogue(agent);
                }
            } else {
                const wasMoving = this.updateAgentPatrol(agent);
                if (wasMoving) isMoving = true;
                this.checkAgentDetection(agent);
            }

            if (isMoving) {
                agent.animationTimer = (agent.animationTimer || 0) + 1;
                if (agent.animationTimer > 10) {
                    agent.animationFrame = ((agent.animationFrame || 0) + 1) % 4;
                    agent.animationTimer = 0;
                }
            } else {
                agent.animationFrame = 0;
            }
        }
    }

    _resetChase(agent) {
        agent.chasePath = null;
        agent.chasePathGoal = null;
        agent.chasePathAge = 0;
        agent.chaseBest = undefined;
        agent.chaseIdle = 0;
        agent.chaseTicks = 0;
    }

    // Tracks a chase. True when the guard has made no progress for CHASE_STUCK_TICKS, or the chase is too long.
    _chaseGaveUp(agent, distance) {
        if (agent.chaseBest === undefined || distance < agent.chaseBest - 1) {
            agent.chaseBest = distance;
            agent.chaseIdle = 0;
        } else {
            agent.chaseIdle = (agent.chaseIdle || 0) + 1;
        }
        agent.chaseTicks = (agent.chaseTicks || 0) + 1;
        return agent.chaseIdle > CHASE_STUCK_TICKS || agent.chaseTicks > CHASE_MAX_TICKS;
    }

    // One tick of a chase: walk the guard along a tile path to the player (around walls and corners).
    // Falls back to walking straight at the player when no path exists. Returns true if the guard moved.
    chaseStep(agent) {
        const t = this.tileSize;
        const distance = Math.hypot(this.player.x - agent.x, this.player.y - agent.y);
        if (distance <= t * 0.8) return false;

        const start = { col: Math.floor((agent.x + t / 2) / t), row: Math.floor((agent.y + t / 2) / t) };
        const goal = {
            col: Math.floor((this.player.x + this.player.width / 2) / t),
            row: Math.floor((this.player.y + this.player.height / 2) / t),
        };

        const goalKey = `${goal.col},${goal.row}`;
        agent.chasePathAge = (agent.chasePathAge || 0) + 1;
        if (!agent.chasePath || agent.chasePathGoal !== goalKey || agent.chasePathAge > CHASE_REPATH_TICKS) {
            agent.chasePath = this._findChasePath(agent, start, goal) || [];
            agent.chasePathGoal = goalKey;
            agent.chasePathAge = 0;
        }

        // Keep the guard on the tile grid, one axis at a time: a diagonal step would clip wall corners.
        const onGrid = (v) => Math.abs(v - Math.round(v / t) * t) < 0.01;
        if (!onGrid(agent.x) && !onGrid(agent.y)) {
            const sx = Math.round(agent.x / t) * t;
            const sy = Math.round(agent.y / t) * t;
            if (!this.checkCollision(sx, sy, t, t, agent)) {
                agent.x = sx;
                agent.y = sy;
            }
        }

        // Drop waypoints the guard already stands on; each one reached counts as progress.
        const path = agent.chasePath;
        while (path.length && agent.x === path[0].col * t && agent.y === path[0].row * t) {
            path.shift();
            agent.chaseIdle = 0;
        }

        // Walk to the next waypoint: horizontally first, then vertically (the path is 4-connected).
        const next = path.length ? path[0] : null;
        const targetX = next ? next.col * t : this.player.x;
        const targetY = next ? next.row * t : this.player.y;
        const dx = targetX - agent.x;
        const dy = targetY - agent.y;
        const axis = Math.abs(dx) > 1e-6 ? 'x' : 'y';
        const delta = axis === 'x' ? dx : dy;
        if (Math.abs(delta) < 1e-6) return false;

        const speed = Math.min(agent.speed, Math.abs(delta));
        const sx = axis === 'x' ? Math.sign(dx) * speed : 0;
        const sy = axis === 'y' ? Math.sign(dy) * speed : 0;
        agent.direction = axis === 'x' ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');

        if (this.checkCollision(agent.x + sx, agent.y + sy, t, t, agent)) return false;
        agent.x = axis === 'x' && speed === Math.abs(dx) ? targetX : agent.x + sx;
        agent.y = axis === 'y' && speed === Math.abs(dy) ? targetY : agent.y + sy;
        return true;
    }

    // Breadth-first search over tiles the guard can stand on, from start to the player's tile (goal).
    // Returns the tiles to walk after start, or null when the player cannot be reached.
    _findChasePath(agent, start, goal) {
        const game = this.game;
        if (!game || !game.mapTiles) return null;
        const t = this.tileSize;
        const cols = game.mapCols;
        const rows = game.mapRows;
        const keyOf = (c, r) => r * cols + c;
        const walkable = (c, r) => {
            if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
            if (c === goal.col && r === goal.row) return true;
            return !this.checkCollision(c * t, r * t, t, t, agent);
        };

        const cameFrom = new Map([[keyOf(start.col, start.row), null]]);
        const queue = [start];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (let i = 0; i < queue.length; i++) {
            const cur = queue[i];
            if (cur.col === goal.col && cur.row === goal.row) {
                const path = [];
                for (let k = keyOf(cur.col, cur.row); cameFrom.get(k); k = keyOf(cameFrom.get(k).col, cameFrom.get(k).row)) {
                    path.unshift({ col: k % cols, row: Math.floor(k / cols) });
                }
                return path;
            }
            for (const [dc, dr] of dirs) {
                const c = cur.col + dc;
                const r = cur.row + dr;
                const k = keyOf(c, r);
                if (cameFrom.has(k) || !walkable(c, r)) continue;
                cameFrom.set(k, cur);
                queue.push({ col: c, row: r });
            }
        }
        return null;
    }

    // Moves a guard along its patrol. Modes: 'pingpong' (default) walks there and back; 'loop' returns
    // to the first point after the last; 'walk' (transient stair walkers) sets agent.walkDone when it
    // reaches either end, so the walker module can remove it.
    updateAgentPatrol(agent) {
        if (!agent.patrolPath || agent.patrolPath.length === 0) {
            return false;
        }

        if (agent.patrolPath.length === 1) {
            return false;
        }

        if (!agent.patrolIndex && agent.patrolIndex !== 0) agent.patrolIndex = 0;

        const target = agent.patrolPath[agent.patrolIndex];
        if (!target) {
            return false;
        }

        const targetX = target[0] * this.tileSize;
        const targetY = target[1] * this.tileSize;

        const dx = targetX - agent.x;
        const dy = targetY - agent.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < agent.speed * 2) {
            // Snap onto the target so small rounding errors don't build up along a route.
            agent.x = targetX;
            agent.y = targetY;
            this._advancePatrol(agent);
            return false;
        }

        const moveX = dx / distance * agent.speed;
        const moveY = dy / distance * agent.speed;

        if (Math.abs(dx) > Math.abs(dy)) {
            agent.direction = dx > 0 ? 'right' : 'left';
        } else {
            agent.direction = dy > 0 ? 'down' : 'up';
        }

        // Try the diagonal step, then each axis on its own.
        const steps = [[moveX, moveY], [moveX, 0], [0, moveY]].filter(([sx, sy]) => sx !== 0 || sy !== 0);
        for (const [sx, sy] of steps) {
            const nx = agent.x + sx;
            const ny = agent.y + sy;
            if (!this.checkCollision(nx, ny, this.tileSize, this.tileSize, agent)) {
                agent.x = nx;
                agent.y = ny;
                agent.stuckCounter = 0;
                return true;
            }
        }

        // Blocked. Give up on this target after about a second, except walkers, which just wait.
        agent.stuckCounter = (agent.stuckCounter || 0) + 1;
        if (agent.stuckCounter > 60) {
            if (agent.patrolMode !== 'walk') this._advancePatrol(agent);
            agent.stuckCounter = 0;
        }
        return false;
    }

    // Moves patrolIndex to the next target. Called when a guard reaches one.
    _advancePatrol(agent) {
        const len = agent.patrolPath.length;
        if (agent.patrolMode === 'loop') {
            agent.patrolIndex = (agent.patrolIndex + 1) % len;
            return;
        }
        if (agent.patrolReverse) {
            agent.patrolIndex--;
            if (agent.patrolIndex < 0) {
                if (agent.patrolMode === 'walk') {
                    agent.walkDone = true;
                    agent.patrolIndex = 0;
                    return;
                }
                agent.patrolIndex = 1;
                agent.patrolReverse = false;
            }
        } else {
            agent.patrolIndex++;
            if (agent.patrolIndex >= len) {
                if (agent.patrolMode === 'walk') {
                    agent.walkDone = true;
                    agent.patrolIndex = len - 1;
                    return;
                }
                agent.patrolIndex = len - 2;
                agent.patrolReverse = true;
            }
        }
    }

    // Walls and solid objects block a guard's view.
    canSee(agent) {
        const t = this.tileSize;
        const distance = Math.hypot(this.player.x - agent.x, this.player.y - agent.y);
        for (let d = t / 2; d < distance; d += t / 2) {
            const x = agent.x + t / 2 + (this.player.x - agent.x) * d / distance;
            const y = agent.y + t / 2 + (this.player.y - agent.y) * d / distance;
            if (this.game.mapTiles[Math.floor(y / t)]?.[Math.floor(x / t)] === 1) return false;
            const inside = (o) => x >= o.x && x < o.x + t && y >= o.y && y < o.y + t;
            if (this.game.obstacles.some(o => obstacleBlocksGuardSight(o) && inside(o)) || this.game.boulders.some(inside)) return false;
            // Pits block sight too, so a guard can't spot the player across a gap it can't cross.
            if (this.game.fillableChasms.some(c => !c.filled && inside(c))) return false;
            if ((this.game.holes || []).some(h => !h.filled && inside(h))) return false;
        }
        return true;
    }

    checkAgentDetection(agent) {
        if (this.game && !this.canSee(agent)) return;
        // Once Opal's part is done she can't start fights: guards don't spot her.
        if (this.game && this.game.gameState.currentCharacter === 'opal' && this.game.gameState.opalPartDone()) return;
        const detectionDistance = agent.detectionRange * this.tileSize;
        let checkX = agent.x;
        let checkY = agent.y;

        switch (agent.direction) {
            case 'up':
                for (let i = 1; i <= agent.detectionRange; i++) {
                    checkY = agent.y - i * this.tileSize;
                    if (Math.abs(this.player.x - agent.x) < this.tileSize / 2 &&
                        Math.abs(this.player.y - checkY) < this.tileSize / 2) {
                        if (!agent.alerted && !agent.chasing) {
                            agent.alerted = true;
                            agent.alertTime = Date.now();
                            this.setPlayerFrozen(true);
                            this.playEncounterMusic(agent.type || 'derseAgent');
                            this._persistAgentState(agent);
                        }
                        return;
                    }
                }
                break;
            case 'down':
                for (let i = 1; i <= agent.detectionRange; i++) {
                    checkY = agent.y + i * this.tileSize;
                    if (Math.abs(this.player.x - agent.x) < this.tileSize / 2 &&
                        Math.abs(this.player.y - checkY) < this.tileSize / 2) {
                        if (!agent.alerted && !agent.chasing) {
                            agent.alerted = true;
                            agent.alertTime = Date.now();
                            this.setPlayerFrozen(true);
                            this.playEncounterMusic(agent.type || 'derseAgent');
                            this._persistAgentState(agent);
                        }
                        return;
                    }
                }
                break;
            case 'left':
                for (let i = 1; i <= agent.detectionRange; i++) {
                    checkX = agent.x - i * this.tileSize;
                    if (Math.abs(this.player.x - checkX) < this.tileSize / 2 &&
                        Math.abs(this.player.y - agent.y) < this.tileSize / 2) {
                        if (!agent.alerted && !agent.chasing) {
                            agent.alerted = true;
                            agent.alertTime = Date.now();
                            this.setPlayerFrozen(true);
                            this.playEncounterMusic(agent.type || 'derseAgent');
                            this._persistAgentState(agent);
                        }
                        return;
                    }
                }
                break;
            case 'right':
                for (let i = 1; i <= agent.detectionRange; i++) {
                    checkX = agent.x + i * this.tileSize;
                    if (Math.abs(this.player.x - checkX) < this.tileSize / 2 &&
                        Math.abs(this.player.y - agent.y) < this.tileSize / 2) {
                        if (!agent.alerted && !agent.chasing) {
                            agent.alerted = true;
                            agent.alertTime = Date.now();
                            this.setPlayerFrozen(true);
                            this.playEncounterMusic(agent.type || 'derseAgent');
                            this._persistAgentState(agent);
                        }
                        return;
                    }
                }
                break;
        }
    }

    // Guards that were chasing or alerted when the player left their floor go back to their post.
    resetAgentsOn(floorId) {
        if (!this.game) return;
        const gs = this.game.gameState;
        let changed = false;
        for (const agent of this.agents) {
            // Transient walkers are removed when the player leaves their floor, and never saved.
            if (agent.transient || agent.floor !== floorId || (!agent.alerted && !agent.chasing)) continue;
            const key = this._agentKey(agent);
            agent.alerted = false;
            agent.chasing = false;
            agent.alertTime = undefined;
            agent.encounterStarted = false;
            agent.stuckCounter = 0;
            agent.x = agent.spawnX;
            agent.y = agent.spawnY;
            agent.patrolIndex = 0;
            agent.patrolReverse = false;
            gs.alertedAgents = (gs.alertedAgents || []).filter(k => k !== key);
            gs.chasingAgents = (gs.chasingAgents || []).filter(k => k !== key);
            changed = true;
        }
        if (changed) gs.save();
        // The freeze comes from a guard spotting the player; with none left alerted or chasing, release it.
        if (changed && !this.agents.some(a => !a.defeated && (a.alerted || a.chasing))) {
            this.setPlayerFrozen(false);
        }
    }

    _agentKey(agent) {
        return `${agent.spawnX}_${agent.spawnY}`;
    }

    _persistAgentState(agent) {
        if (agent.transient) return;
        if (!this.game || !this.game.gameState) return;
        const gs = this.game.gameState;
        const key = this._agentKey(agent);

        gs.alertedAgents = gs.alertedAgents || [];
        gs.chasingAgents = gs.chasingAgents || [];

        if (agent.alerted) {
            if (!gs.alertedAgents.includes(key)) gs.alertedAgents.push(key);
            gs.chasingAgents = gs.chasingAgents.filter(k => k !== key);
        } else if (agent.chasing) {
            if (!gs.chasingAgents.includes(key)) gs.chasingAgents.push(key);
            gs.alertedAgents = gs.alertedAgents.filter(k => k !== key);
        } else {
            gs.alertedAgents = gs.alertedAgents.filter(k => k !== key);
            gs.chasingAgents = gs.chasingAgents.filter(k => k !== key);
        }

        gs.save();
    }
}
