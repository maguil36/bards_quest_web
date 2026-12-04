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

            let isMoving = false;

            if (agent.alerted && !agent.chasing) {
                const alertDuration = Date.now() - agent.alertTime;
                if (alertDuration >= 1000) {
                    agent.chasing = true;
                    agent.alerted = false;
                    this._persistAgentState(agent);
                }
            } else if (agent.chasing) {
                const dx = this.player.x - agent.x;
                const dy = this.player.y - agent.y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                const minStoppingDistance = this.tileSize * 0.8;

                if (distance > minStoppingDistance) {
                    const chaseSpeed = agent.speed;
                    const moveX = dx / distance * chaseSpeed;
                    const moveY = dy / distance * chaseSpeed;

                    if (Math.abs(dx) > Math.abs(dy)) {
                        agent.direction = dx > 0 ? 'right' : 'left';
                    } else {
                        agent.direction = dy > 0 ? 'down' : 'up';
                    }

                    const newX = agent.x + moveX;
                    const newY = agent.y + moveY;

                    if (!this.checkCollision(newX, newY, this.tileSize, this.tileSize, agent)) {
                        agent.x = newX;
                        agent.y = newY;
                        isMoving = true;
                    } else {
                        const tryX = agent.x + moveX;
                        const tryY = agent.y;
                        if (!this.checkCollision(tryX, tryY, this.tileSize, this.tileSize, agent)) {
                            agent.x = tryX;
                            agent.y = tryY;
                            isMoving = true;
                        } else {
                            const tryX2 = agent.x;
                            const tryY2 = agent.y + moveY;
                            if (!this.checkCollision(tryX2, tryY2, this.tileSize, this.tileSize, agent)) {
                                agent.x = tryX2;
                                agent.y = tryY2;
                                isMoving = true;
                            }
                        }
                    }
                }

                if (distance < this.tileSize * 1.5 && !agent.encounterStarted) {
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
            if (this.game.obstacles.some(o => !o.broken && inside(o)) || this.game.boulders.some(inside)) return false;
            // Pits and miasma block sight too, so a guard can't spot the player across a gap it can't cross.
            if (this.game.fillableChasms.some(c => !c.filled && inside(c))) return false;
            if ((this.game.holes || []).some(h => !h.filled && inside(h))) return false;
            if (this.game.miasma.some(inside)) return false;
        }
        return true;
    }

    checkAgentDetection(agent) {
        if (this.game && !this.canSee(agent)) return;
        // Once Opal's quests are done she can't start fights: guards don't spot her.
        if (this.game && this.game.gameState.currentCharacter === 'opal' && this.game.gameState.hasFinishedQuest('opal')) return;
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
