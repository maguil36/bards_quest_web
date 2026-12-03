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
            if (agent.patrolReverse) {
                agent.patrolIndex--;
                if (agent.patrolIndex < 0) {
                    agent.patrolIndex = 1;
                    agent.patrolReverse = false;
                }
            } else {
                agent.patrolIndex++;
                if (agent.patrolIndex >= agent.patrolPath.length) {
                    agent.patrolIndex = agent.patrolPath.length - 2;
                    agent.patrolReverse = true;
                }
            }
            return false;
        } else {
            const moveX = dx / distance * agent.speed;
            const moveY = dy / distance * agent.speed;

            if (Math.abs(dx) > Math.abs(dy)) {
                agent.direction = dx > 0 ? 'right' : 'left';
            } else {
                agent.direction = dy > 0 ? 'down' : 'up';
            }

            const newX = agent.x + moveX;
            const newY = agent.y + moveY;

            const collisionResult = this.checkCollision(newX, newY, this.tileSize, this.tileSize, agent);

            if (!collisionResult) {
                agent.x = newX;
                agent.y = newY;
                agent.stuckCounter = 0;
                return true;
            } else {
                const tryX = agent.x + moveX;
                const tryY = agent.y;
                const tryXCollision = this.checkCollision(tryX, tryY, this.tileSize, this.tileSize, agent);

                if (!tryXCollision) {
                    agent.x = tryX;
                    agent.y = tryY;
                    agent.stuckCounter = 0;
                    return true;
                } else {
                    const tryX2 = agent.x;
                    const tryY2 = agent.y + moveY;
                    const tryY2Collision = this.checkCollision(tryX2, tryY2, this.tileSize, this.tileSize, agent);

                    if (!tryY2Collision) {
                        agent.x = tryX2;
                        agent.y = tryY2;
                        agent.stuckCounter = 0;
                        return true;
                    } else {
                        agent.stuckCounter = (agent.stuckCounter || 0) + 1;
                        if (agent.stuckCounter > 60) {
                            if (agent.patrolReverse) {
                                agent.patrolIndex--;
                                if (agent.patrolIndex < 0) {
                                    agent.patrolIndex = 1;
                                    agent.patrolReverse = false;
                                }
                            } else {
                                agent.patrolIndex++;
                                if (agent.patrolIndex >= agent.patrolPath.length) {
                                    agent.patrolIndex = agent.patrolPath.length - 2;
                                    agent.patrolReverse = true;
                                }
                            }
                            agent.stuckCounter = 0;
                        }
                        return false;
                    }
                }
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
            if (agent.floor !== floorId || (!agent.alerted && !agent.chasing)) continue;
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
