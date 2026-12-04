import { BattleAI } from './battleAI.js';
import { STRIFE_OPTIONS } from './battleCombatData.js';
import { SPAWNS } from '../map/mapData.js';

export class BattleController {
    constructor(config) {
        if (config.game) {
            this.game = config.game;
            this.gameState = config.game.gameState;
            this.battleUI = config.game.battleUI;
            this.combatSystem = config.game.combatSystem;
            this.player = config.game.player;
            this.getInCombat = () => config.game.inCombat;
            this.setInCombat = (value) => { config.game.inCombat = value; };
            this.getCurrentAgent = () => config.game.currentAgentInCombat;
            this.setCurrentAgent = (agent) => { config.game.currentAgentInCombat = agent; };
            this.updateQuestUI = () => config.game.updateQuestUI?.();
            this.showFloatingText = (x, y, text, color) => config.game.showFloatingText?.(x, y, text, color);
        } else {
            this.gameState = config.gameState;
            this.battleUI = config.battleUI;
            this.combatSystem = config.combatSystem;
            this.player = config.player;
            this.getInCombat = config.getInCombat || (() => false);
            this.setInCombat = config.setInCombat || (() => {});
            this.getCurrentAgent = config.getCurrentAgent || (() => null);
            this.setCurrentAgent = config.setCurrentAgent || (() => {});
            this.updateQuestUI = config.callbacks?.updateQuestUI || (() => {});
            this.showFloatingText = config.callbacks?.showFloatingText || (() => {});
        }

        this.battleAI = new BattleAI();
    }

    startAgentCombat(agent, playerData = null, enemyData = null) {
        this.setInCombat(true);
        this.setCurrentAgent(agent);

        const currentChar = playerData || this.gameState.getCurrentCharacter();

        const enemy = enemyData || {
            id: 'derseAgent',
            name: 'Derse Agent',
            health: 75,
            maxHealth: 75,
            attack: 60,
            defense: 50
        };

        const combatData = this.combatSystem.startCombat(enemy, currentChar);

        const pc = this.gameState.pendingCombat;
        if (pc && pc.playerStages) Object.assign(this.combatSystem.player.stages, pc.playerStages);
        if (pc && pc.enemyStages) Object.assign(this.combatSystem.enemy.stages, pc.enemyStages);

        this.battleUI.combatData = combatData;
        this.battleUI.show(combatData);

        this.battleUI.onMoveSelected = (moveIndex) => {
            this.useCombatMove(moveIndex);
        };

        this.battleUI.onStrifeAction = (action) => {
            this.useStrifeAction(action);
        };

        this.battleUI.onAbscond = () => {
            const currentChar = this.gameState.getCurrentCharacter();

            if (currentChar.id === 'tyson') {
                this.battleUI.commandPrompt = '==> Tyson uses his TIME powers to RESET!';
                this.battleUI.render();

                setTimeout(() => this.apparateOut('tyson'), 1500);
            } else {
                this.battleUI.commandPrompt = '==> Could not escape! You take damage!';
                this.battleUI.currentPhase = 'animating';
                this.battleUI.render();

                setTimeout(() => {
                    const result = this.combatSystem.enemyAttack();
                    if (result && result.messages) {
                        result.messages.forEach(msg => this.battleUI.addLogMessage(msg));
                    }

                    this.battleUI.playDamageAnimation(true);

                    this.battleUI.updateCombatData({
                        player: this.combatSystem.player,
                        enemy: this.combatSystem.enemy
                    });

                    if (!this.combatSystem.inCombat && result && result.type === 'combatEnd') {
                        setTimeout(() => this.endCombat(result.won), 1500);
                    } else {
                        this.battleUI.currentPhase = 'selecting';
                        this.battleUI.commandPrompt = '==> What will you do?';
                        this.battleUI.render();
                    }
                }, 1500);
            }
        };

        this.battleUI.onFragmotifSelected = (abilityIndex) => {
            this.useFraymotif(abilityIndex);
        };
    }

    getStatAbbreviation(stat) {
        const abbreviations = {
            'attack': 'ATK',
            'defense': 'DEF',
            'spAttack': 'SP ATK',
            'spDefense': 'SP DEF',
            'speed': 'SPD',
            'specialAttack': 'SP ATK',
            'specialDefense': 'SP DEF',
            'accuracy': 'ACC',
            'evasion': 'EVA'
        };
        return abbreviations[stat] || stat.toUpperCase();
    }

    getMoveEffectLabel(move) {
        if (!move.effect) return null;

        if (move.effect.type === 'defenseBoost') {
            return 'DEF Boost';
        } else if (move.effect.type === 'heal') {
            return `Heal ${move.effect.percent}%`;
        } else if (move.effect.type === 'delayed') {
            return 'Delayed ATK';
        } else if (move.effect.type === 'selfKO') {
            return 'Self KO';
        } else if (move.effect.type === 'statChange' && move.effect.stats) {
            const statDesc = Object.entries(move.effect.stats).map(([stat, change]) => {
                return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
            }).join(', ');
            return statDesc;
        }

        return null;
    }

    useCombatMove(moveIndex) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        const playerMove = player.moves[moveIndex];
        if (!playerMove) return;

        this.battleUI.currentPhase = 'animating';
        this.battleUI.clearMessages();
        this.battleUI.render();

        setTimeout(() => {
            const playerName = player.name || player.id;
            this.battleUI.commandPrompt = `==> ${playerName} used ${playerMove.name}!`;
            this.battleUI.render();

            const preAttackEnemyHp = enemy.hp;
            const result = this.combatSystem.executeMove(player, enemy, moveIndex);
            this.battleUI.noteAttackResult(result);
            this._saveCombatSnapshot();
            const didHit = !(result.messages && result.messages.some(msg => msg.includes('missed')));

            this.battleUI.playAttackAnimationWithResult(true, playerMove, didHit, () => {
                if (result.success) {
                    if (result.multiHitData && result.multiHitData.length > 0) {
                        this.battleUI.updateCombatData({ player, enemy: { ...enemy, hp: preAttackEnemyHp } }, { silent: true });
                        const initialMessage = `${playerName} used ${playerMove.name}!`;
                        this.battleUI.addLogMessage(initialMessage, '#0f0');

                        this.battleUI.waitForInput(() => {
                            this.battleUI.showMultiHitMessages(playerName, playerMove.name, result.multiHitData, () => {
                                if (enemy.hp <= 0) {
                                    this.combatSystem.inCombat = false;
                                    setTimeout(() => {
                                        this.battleUI.playVictoryAnimation(() => {
                                            this.endCombat(true);
                                        });
                                    }, 1000);
                                    return;
                                }

                                this.executeEnemyTurn();
                            }, true);
                        }, 5000);
                        return;
                    }

                    let message = '';
                    let color = '#0f0';

                    if (result.hits) {
                        message = `${playerName} aggrieved with ${playerMove.name} and hit ${result.hits} time(s) for ${result.damage} damage`;
                    } else if (result.damage > 0) {
                        message = `${playerName} aggrieved with ${playerMove.name} for ${result.damage} damage`;
                    } else if (result.statChanges) {
                        const statDesc = Object.entries(result.statChanges).map(([stat, change]) => {
                            return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
                        }).join(', ');
                        message = `${playerName} used ${playerMove.name}! ${statDesc}`;
                        color = result.statTarget === 'self' ? 'rgb(0, 255, 0)' : 'rgb(255, 255, 0)';
                    } else if (result.healAmount) {
                        message = `${playerName} used ${playerMove.name} and restored ${result.healAmount} HP`;
                        color = 'rgb(0, 255, 0)';
                    } else if (playerMove.effect && playerMove.effect.type === 'defenseBoost') {
                        message = `${playerName} used ${playerMove.name}! DEF Boost`;
                        color = 'rgb(0, 255, 0)';
                    } else if (result.messages && result.messages.some(msg => msg.includes('missed'))) {
                        message = `${playerName} aggrieved with ${playerMove.name} but missed!`;
                    } else {
                        message = `${playerName} used ${playerMove.name}!`;
                    }

                    this.battleUI.addLogMessage(message, color);
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                if (enemy.hp <= 0) {
                    this.combatSystem.inCombat = false;
                    setTimeout(() => {
                        this.battleUI.playVictoryAnimation(() => {
                            this.endCombat(true);
                        });
                    }, 1000);
                    return;
                }

                this.battleUI.waitForInput(() => {
                    this.executeEnemyTurn();
                });
            });
        }, 300);
    }

    useStrifeAction(action) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        this.battleUI.currentPhase = 'animating';
        this.battleUI.commandPrompt = '==> Engaging in STRIFE...';
        this.battleUI.render();

        setTimeout(() => {
            const playerName = player.name || player.id;
            const actionNames = {
                'aggrieve': 'AGGRIEVE',
                'assault': 'ASSAULT',
                'avenge': 'AVENGE',
                'assail': 'ASSAIL',
                'abjure': 'ABJURE',
                'apparate': 'APPARATE'
            };
            const actionName = actionNames[action] || action.toUpperCase();

            this.battleUI.commandPrompt = `==> ${playerName} used ${actionName}!`;
            this.battleUI.render();

            const preStrifeEnemyHp = enemy.hp;
            const result = this.combatSystem.executeStrifeOption(action);
            this.battleUI.noteAttackResult(result);

            console.log('[STRIFE] Action:', action);
            console.log('[STRIFE] Result:', result);
            console.log('[STRIFE] Player ID:', player.id);

            // Opal's APPARATE takes her out of the fight at once (see apparateOut).
            if (action === 'apparate' && player.id === 'opal' && result.success && this.game) {
                this.battleUI.addLogMessage(`${playerName} used APPARATE and vanishes!`, '#0f0');
                this.battleUI.commandPrompt = `==> ${playerName} vanishes!`;
                this.battleUI.render();
                setTimeout(() => this.apparateOut(player.id), 1500);
                return;
            }

            // Tyson's ABSCOND resets the fight the same way (it used to say "Fled from battle!" and carry on).
            if (action === 'abscond' && result.abscond && result.success && this.game) {
                this.battleUI.addLogMessage(`${playerName} used ABSCOND and flees!`, '#0f0');
                this.battleUI.commandPrompt = `==> ${playerName} uses his TIME powers to RESET!`;
                this.battleUI.render();
                setTimeout(() => this.apparateOut(player.id), 1500);
                return;
            }

            // An option that could not be used (ANTHEM without charge, ACTIVATE with no bombs, ...) must not
            // cost the turn: say why and give the menu back.
            if (!result.success && !result.openFraymotif) {
                const reason = (result.messages || []).filter(m => !m.includes(' used ')).pop() || 'That cannot be used right now!';
                this.battleUI.addLogMessage(reason, '#f80');
                this.battleUI.currentPhase = 'selecting';
                this.battleUI.commandPrompt = `==> ${reason}`;
                this.battleUI.render();
                return;
            }

            if (result.openFraymotif) {
                if (result.messages) {
                    result.messages.forEach(msg => this.battleUI.addLogMessage(msg, '#0f0'));
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                this.battleUI.showFraymotifUI();
                return;
            }

            const playerAbilities = STRIFE_OPTIONS[player.id] || [];
            const abilityData = playerAbilities.find(a => a.id === action);
            const isStatusOnly = abilityData && abilityData.category === 'status' && !result.damage;

            console.log('[STRIFE] Ability data:', abilityData);
            console.log('[STRIFE] isStatusOnly:', isStatusOnly);

            const didHit = !(result.messages && result.messages.some(msg => msg.includes('missed')));

            if (isStatusOnly) {
                console.log('[STRIFE] Taking status-only path');
                if (result.statChanges) {
                    console.log('[STRIFE] Has stat changes, playing wave effect');
                    const target = result.statTarget === 'self' ? player : enemy;
                    const isPlayer = result.statTarget === 'self';
                    this.battleUI.animations.playStatWaveEffect(target, result.statChanges, isPlayer, () => {
                        if (result.enemyStatChanges) {
                            console.log('[STRIFE] Has enemy stat changes, playing second wave effect');
                            this.battleUI.animations.playStatWaveEffect(enemy, result.enemyStatChanges, false, () => {
                                this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                            });
                        } else {
                            this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                        }
                    });
                } else {
                    console.log('[STRIFE] No stat changes, continuing directly');
                    this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                }
            } else {
                console.log('[STRIFE] Taking attack animation path');
                this.battleUI.playAttackAnimationWithResult(true, null, didHit, () => {
                    if (result.statChanges) {
                        const target = result.statTarget === 'self' ? player : enemy;
                        const isPlayer = result.statTarget === 'self';
                        this.battleUI.animations.playStatWaveEffect(target, result.statChanges, isPlayer, () => {
                            if (result.enemyStatChanges) {
                                console.log('[STRIFE] Has enemy stat changes, playing second wave effect');
                                this.battleUI.animations.playStatWaveEffect(enemy, result.enemyStatChanges, false, () => {
                                    this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                                });
                            } else {
                                this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                            }
                        });
                    } else {
                        this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                    }
                });
            }
        }, 200);
    }

    // Ends the fight with a reset (Opal's APPARATE, Tyson's abscond). The character goes back to
    // their own SPAWNS position (base1) and the agent goes back to its post.
    apparateOut(characterId) {
        const agent = this.getCurrentAgent();
        if (agent) {
            agent.x = agent.spawnX;
            agent.y = agent.spawnY;
            agent.chasing = false;
            agent.alerted = false;
            agent.encounterStarted = false;
        }

        // The map player isn't on this controller (it is built after it), so go through the game.
        const game = this.game;
        const home = SPAWNS[characterId];
        game.player.x = home.x;
        game.player.y = home.y;
        game.player.isMoving = false;
        this.gameState.characterPositions[characterId] = { x: home.x, y: home.y };
        game.setCurrentFloor(game.getFloorAt(home.x + game.tileSize / 2, home.y + game.tileSize / 2));

        this.endCombat(false, true);
    }

    continueAfterStrifeAction(result, player, enemy, playerName, actionName) {
        if (result.success) {
            if (result.multiHitData && result.multiHitData.length > 0) {
                const preHp = result.multiHitData[0].defenderHp + result.multiHitData[0].damage;
                this.battleUI.updateCombatData({ player, enemy: { ...enemy, hp: preHp } }, { silent: true });
                const initialMessage = `${playerName} used ${actionName}!`;
                this.battleUI.addLogMessage(initialMessage, '#0f0');

                this.battleUI.waitForInput(() => {
                    this.battleUI.showMultiHitMessages(playerName, actionName, result.multiHitData, () => {
                        if (enemy.hp <= 0) {
                            this.combatSystem.inCombat = false;
                            setTimeout(() => {
                                this.battleUI.playVictoryAnimation(() => {
                                    this.endCombat(true);
                                });
                            }, 1000);
                            return;
                        }

                        this.executeEnemyTurn();
                    }, true);
                }, 5000);
                return;
            }

            let message = result.damage > 0
                ? `${playerName} used ${actionName} for ${result.damage} damage`
                : `${playerName} used ${actionName}!`;

            this.battleUI.addLogMessage(message, '#0f0');

            if (result.messages && result.messages.length > 0) {
                result.messages.forEach(msg => {
                    if (!msg.includes('used ') && !msg.includes('Gained ') && !msg.includes('fraymotif charge')) {
                        this.battleUI.addLogMessage(msg, '#fff');
                    }
                });
            }
        }

        this.battleUI.updateCombatData({
            player: this.combatSystem.player,
            enemy: this.combatSystem.enemy
        });

        if (enemy.hp <= 0) {
            this.combatSystem.inCombat = false;
            setTimeout(() => {
                this.battleUI.playVictoryAnimation(() => {
                    this.endCombat(true);
                });
            }, 1000);
            return;
        }

        this.battleUI.waitForInput(() => {
            this.executeEnemyTurn();
        });
    }

    executeEnemyTurn() {
        this.battleUI.clearMessages();
        const enemy = this.combatSystem.enemy;
        const player = this.combatSystem.player;

        const endOfTurnMessages = this.combatSystem.handleEndOfTurn();
        endOfTurnMessages.forEach(msg => this.battleUI.addLogMessage(msg, '#fff'));
        // Residual damage and regen show as their own ticks, at the moment their log lines appear.
        this.battleUI.updateCombatData({ player, enemy }, { tick: true });
        if (enemy.hp <= 0) {
            this.combatSystem.inCombat = false;
            this.battleUI.updateCombatData({ player, enemy });
            setTimeout(() => this.battleUI.playVictoryAnimation(() => this.endCombat(true)), 1000);
            return;
        }
        const enemyMoveIndex = this.battleAI.selectEnemyMove(enemy, player);
        const enemyMove = enemy.moves[enemyMoveIndex];
        const enemyName = enemy.name;

        this.battleUI.commandPrompt = `==> ${enemyName} used ${enemyMove.name}!`;
        this.battleUI.render();

        const preAttackPlayerHp = player.hp;
        const enemyResult = this.combatSystem.executeMove(enemy, player, enemyMoveIndex);
        this.battleUI.noteAttackResult(enemyResult);
        this._saveCombatSnapshot();
        const didHit = !(enemyResult.messages && enemyResult.messages.some(msg => msg.includes('missed')));

        this.battleUI.playAttackAnimationWithResult(false, enemyMove, didHit, () => {
            if (enemyResult.success) {
                if (enemyResult.multiHitData && enemyResult.multiHitData.length > 0) {
                    this.battleUI.updateCombatData({ player: { ...player, hp: preAttackPlayerHp }, enemy }, { silent: true });
                    const initialMessage = `${enemyName} used ${enemyMove.name}!`;
                    this.battleUI.addLogMessage(initialMessage, '#0f0');

                    this.battleUI.waitForInput(() => {
                        this.battleUI.showMultiHitMessages(enemyName, enemyMove.name, enemyResult.multiHitData, () => {
                            this.battleUI.updateCombatData({
                                player: this.combatSystem.player,
                                enemy: this.combatSystem.enemy
                            });

                            if (player.hp <= 0) {
                                this.combatSystem.inCombat = false;
                                setTimeout(() => this.endCombat(false), 1500);
                                return;
                            }

                            this.battleUI.currentPhase = 'selecting';
                            this.battleUI.commandPrompt = '==> What will you do?';
                            this.battleUI.render();
                        }, false);
                    }, 5000);
                    return;
                }

                let message = '';
                let color = '#0f0';

                if (enemyResult.hits) {
                    message = `${enemyName} aggrieved with ${enemyMove.name} and hit ${enemyResult.hits} time(s) for ${enemyResult.damage} damage`;
                } else if (enemyResult.damage > 0) {
                    message = `${enemyName} aggrieved with ${enemyMove.name} for ${enemyResult.damage} damage`;
                } else if (enemyResult.statChanges) {
                    const statDesc = Object.entries(enemyResult.statChanges).map(([stat, change]) => {
                        return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
                    }).join(', ');
                    message = `${enemyName} used ${enemyMove.name}! ${statDesc}`;
                    color = enemyResult.statTarget === 'self' ? 'rgb(255, 255, 0)' : 'rgb(0, 255, 0)';
                } else if (enemyResult.healAmount) {
                    message = `${enemyName} used ${enemyMove.name} and restored ${enemyResult.healAmount} HP`;
                    color = 'rgb(255, 255, 0)';
                } else if (enemyMove.effect && enemyMove.effect.type === 'defenseBoost') {
                    message = `${enemyName} used ${enemyMove.name}! DEF Boost`;
                    color = 'rgb(255, 255, 0)';
                } else if (enemyResult.messages && enemyResult.messages.some(msg => msg.includes('missed'))) {
                    message = `${enemyName} aggrieved with ${enemyMove.name} but missed!`;
                } else {
                    message = `${enemyName} used ${enemyMove.name}!`;
                }

                this.battleUI.addLogMessage(message, color);
            }

            this.battleUI.updateCombatData({
                player: this.combatSystem.player,
                enemy: this.combatSystem.enemy
            });

            if (player.hp <= 0) {
                this.combatSystem.inCombat = false;
                setTimeout(() => this.endCombat(false), 1500);
                return;
            }

            this.battleUI.waitForInput(() => {
                this.battleUI.currentPhase = 'selecting';
                this.battleUI.commandPrompt = '==> What will you do?';
                this.battleUI.render();
            });
        });
    }

    // A fraymotif that cannot be used (not enough charge) does not end the turn: the menu reopens.
    _returnToFraymotifMenu(message) {
        this.battleUI.showFraymotifUI();
        this.battleUI.commandPrompt = `==> ${message}`;
        this.battleUI.render();
    }

    useFraymotif(abilityIndex) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        const fraymotifAbilities = window.getFraymotifAbilities(player.id);
        const chosen = fraymotifAbilities[abilityIndex];
        if (chosen && player.fraymotifCharge < chosen.cost) {
            this._returnToFraymotifMenu('Not enough charge for that FRAYMOTIF!');
            return;
        }

        this.battleUI.currentPhase = 'animating';
        this.battleUI.commandPrompt = '==> Unleashing FRAYMOTIF...';
        this.battleUI.render();

        setTimeout(() => {
            const ability = fraymotifAbilities[abilityIndex];

            if (!ability) {
                console.error('Fraymotif ability not found:', abilityIndex);
                this.battleUI.currentPhase = 'selecting';
                this.battleUI.commandPrompt = '==> What will you do?';
                this.battleUI.render();
                return;
            }

            const playerName = player.name || player.id;
            this.battleUI.commandPrompt = `==> ${playerName} used ${ability.name.toUpperCase()}!`;
            this.battleUI.render();

            const result = this.combatSystem.executeFraymotif(abilityIndex);

            if (!result.success) {
                this._returnToFraymotifMenu(result.message || 'That FRAYMOTIF cannot be used!');
                return;
            }

            // Only a fraymotif that actually went off counts toward Opal's quest.
            if (result.success && this.game && this.game.gameState && player.id === 'opal') {
                if (!this.game.gameState.fraymotifsUsed) {
                    this.game.gameState.fraymotifsUsed = {};
                }
                if (!this.game.gameState.fraymotifsUsed.opal) {
                    this.game.gameState.fraymotifsUsed.opal = new Set();
                }
                this.game.gameState.fraymotifsUsed.opal.add(abilityIndex);

                if (this.updateQuestUI) {
                    this.updateQuestUI();
                }

                if (this.game.gameState.fraymotifsUsed.opal.size >= 5 && this.game.questLogic) {
                    this.game.questLogic.autoCompleteHistoricalActions('opal');
                }
            }

            this.battleUI.playFraymotifFlourish(ability.name, this.battleUI.getAspectColor(player.id));
            this.battleUI.playAttackAnimationWithResult(true, null, true, () => {
                if (result.success) {
                    let message = '';
                    let color = '#ffd700';

                    if (result.damage > 0) {
                        message = `${playerName} used ${ability.name} for ${result.damage} damage!`;
                    } else if (result.healAmount > 0) {
                        message = `${playerName} used ${ability.name} and restored ${result.healAmount} HP!`;
                    } else if (result.statChanges) {
                        const statDesc = Object.entries(result.statChanges).map(([stat, change]) => {
                            return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
                        }).join(', ');
                        message = `${playerName} used ${ability.name}! ${statDesc}`;
                        color = result.statTarget === 'enemy' ? 'rgb(255, 255, 0)' : 'rgb(0, 255, 0)';
                    } else {
                        message = `${playerName} used ${ability.name}!`;
                    }

                    this.battleUI.addLogMessage(message, color);

                    // Stat stage lines from the fraymotif (e.g. "opal's attack rose by 2!").
                    (result.messages || [])
                        .filter(msg => !msg.includes('used ') && !msg.includes('Dealt '))
                        .forEach(msg => this.battleUI.addLogMessage(msg, '#fff'));
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                if (enemy.hp <= 0) {
                    this.combatSystem.inCombat = false;
                    setTimeout(() => {
                        this.battleUI.playVictoryAnimation(() => {
                            this.endCombat(true);
                        });
                    }, 1000);
                    return;
                }

                this.battleUI.waitForInput(() => {
                    this.executeEnemyTurn();
                });
            });
        }, 300);
    }

    _saveCombatSnapshot() {
        if (!this.gameState || !this.gameState.pendingCombat) return;
        const player = this.combatSystem && this.combatSystem.player;
        const enemy = this.combatSystem && this.combatSystem.enemy;
        if (!player || !enemy) return;
        this.gameState.pendingCombat.playerHp = player.hp;
        this.gameState.pendingCombat.playerStages = { ...player.stages };
        this.gameState.pendingCombat.enemyHp = enemy.hp;
        this.gameState.pendingCombat.enemyMaxHp = enemy.maxHp;
        this.gameState.pendingCombat.enemyStages = { ...enemy.stages };
        this.gameState.characters[player.id] = this.gameState.characters[player.id] || {};
        this.gameState.characters[player.id].currentHp = player.hp;
        this.gameState.characters[player.id].fraymotifCharge = player.fraymotifCharge || 0;
        this.gameState.save();
    }

    endCombat(playerWon, resetOnly = false) {
        console.log('[BattleController] endCombat called:', { playerWon, resetOnly });
        this.setInCombat(false);

        this.battleUI.hide();

        const logEl = document.getElementById('combatLog');
        if (logEl) logEl.innerHTML = '';

        if (playerWon) {
            const music = this.game.audioManager;
            this.game.battleAudio?.playVictory(music?.isMuted ? 0 : music?.getVolume());
            const currentAgent = this.getCurrentAgent();
            if (currentAgent) {
                currentAgent.defeated = true;
                currentAgent.encounterStarted = false;
                if (currentAgent.transient) this.gameState.defeatTransientAgent();
                else this.gameState.defeatAgent(currentAgent.spawnX, currentAgent.spawnY);
                this.setCurrentAgent(null);
            }
            this.updateQuestUI();
        } else if (!resetOnly) {
            // A defeat is final for this fight: a reload must not resume it with the player at 0 HP.
            this.gameState.pendingCombat = null;
            this.gameState.save();
            // this.player can be undefined (the controller is built before game.player exists), which threw here and skipped the ending.
            const mapPlayer = this.game?.player || this.player;
            if (mapPlayer) this.showFloatingText(mapPlayer.x, mapPlayer.y - 40, 'You have been defeated!', '#ff0000');
            setTimeout(() => {
                // Failure ending: same screen as the incomplete Victor ending (map/mapEnding.js)
                if (this.game?.endingManager?.triggerFailureEnding) {
                    this.game.endingManager.triggerFailureEnding();
                    return;
                }
                if (this.gameState && typeof this.gameState.reset === 'function') {
                    this.gameState.reset();
                }
                localStorage.removeItem('switchAudioSettings');
                localStorage.removeItem('switchGameState');
                window.location.reload();
            }, 2000);
        }

        console.log('[BattleController] Checking for orchestrator:', {
            hasGame: !!this.game,
            hasGameOrchestrator: !!this.game?.gameOrchestrator,
            hasBattleOrchestrator: !!this.game?.gameOrchestrator?.battleOrchestrator
        });

        if (this.game?.gameOrchestrator?.battleOrchestrator) {
            console.log('[BattleController] Calling battleOrchestrator.endBattle');
            this.game.gameOrchestrator.battleOrchestrator.endBattle(playerWon, resetOnly);
        } else if (this.onBattleEnd) {
            console.log('[BattleController] Calling onBattleEnd callback');
            this.onBattleEnd(playerWon, resetOnly);
        } else {
            console.error('[BattleController] NO WAY TO END BATTLE!');
        }
    }
}
