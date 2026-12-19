// battleController.js: BattleController: starts and ends a battle and runs the player's actions (strife, move, potion,
// Fraymotif). The turn sequencing (who acts first, the enemy's phase, end of turn) is in battleControllerTurns.js.
import { BattleAI } from './battleAI.js';
import { CHARACTER_STATS } from './battleCombatData.js';
import { SPAWNS } from '../map/mapData.js';
import { POTIONS } from '../map/mapGrist.js';
import { CHARACTERS } from '../map/mapCharacters.js';
import { fraymotifPriority } from './battleTurnOrder.js';
import { battlerName, logColor } from './battleNames.js';
import { missingPartners, partnerNames, pooledCharge } from './battleFraymotifData.js';
import { fraymotifNeedsTarget } from './battleSquad.js';
import { turnFlowMethods } from './battleControllerTurns.js';
import { partyFlowMethods } from './battleControllerParty.js';
import { bossFlowMethods } from './battleControllerBoss.js';
import { strifeAnimBefore, strifeAnimInfo } from './strifeAnims/index.js';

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

    // `squad` (optional): { allyIds, enemies } the extra allies and enemies of a party / squad battle (battleControllerParty.js).
    startAgentCombat(agent, playerData = null, enemyData = null, squad = null) {
        this.setInCombat(true);
        this.setCurrentAgent(agent);
        // A new fight never inherits a victory panel or jingle from the last one.
        this.victoryPending = false;
        this.game?.battleAudio?.stopVictory?.();
        this.battleUI.hideVictoryPanel();

        const currentChar = playerData || this.gameState.getCurrentCharacter();

        const enemy = enemyData || {
            id: 'derseAgent',
            name: 'Derse Agent',
            health: 75,
            maxHealth: 75,
            attack: 60,
            defense: 50
        };

        const combatData = this.combatSystem.startCombat(enemy, currentChar, squad);

        const pc = this.gameState.pendingCombat;
        if (pc && pc.playerStages) Object.assign(this.combatSystem.player.stages, pc.playerStages);
        if (pc && pc.enemyStages) Object.assign(this.combatSystem.enemy.stages, pc.enemyStages);
        this._restoreSquadSnapshot(pc);

        // The first turn's enemy move is planned before the intro, so Austine's preview has it from the start.
        if (this._enemyPreviewActive()) this.battleAI.planEnemyMove(this.combatSystem.enemy, this.combatSystem.player);

        this.battleUI.combatData = combatData;
        this._syncBossBanner();
        if (this.combatSystem.isSquad) this._startSquadState();
        else this.battleUI.setSquadView(null, null);
        this.battleUI.show(combatData);

        // In a squad battle an action aimed at an enemy first asks which one (the target step); 1 vs 1 never does.
        this.battleUI.onStrifeAction = (action) => {
            this._withTarget(this._strifeTargeted(action), () => this.useStrifeAction(action));
        };

        this.battleUI.onFragmotifSelected = (abilityIndex) => {
            this._withTarget(this._fraymotifTargeted(abilityIndex), () => this.useFraymotif(abilityIndex));
        };

        // Escape in the menu: the previous ally chooses again (squad battles).
        this.battleUI.onCancelCommand = () => this.combatSystem.isSquad && this.cmds && this._cancelCommand();

        this.battleUI.onPotionSelected = (potionId) => {
            this.usePotion(potionId);
        };

        this.battleUI.onAlternateSelected = (choiceId) => {
            this.useStrifeAction('alternate', choiceId);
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

    // Discordant Crescendo locks Alexis in: until it ends, every action she picks is the next (free) cast of it.
    // Returns the Fraymotif index to cast, or -1 when the player is not locked in.
    _crescendoLockIndex(player) {
        if (!player || !player.statusEffects || !player.statusEffects.crescendoLocked) return -1;
        return window.getFraymotifAbilities(player.id).findIndex(a => a.effect && a.effect.type === 'crescendo');
    }

    useCombatMove(moveIndex) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        const lockedCast = this._crescendoLockIndex(player);
        if (lockedCast >= 0) { this.useFraymotif(lockedCast); return; }

        const playerMove = player.moves[moveIndex];
        if (!playerMove) return;

        this.battleUI.currentPhase = 'animating';
        this.battleUI.clearMessages();
        this.battleUI.render();

        this._commitTurn({ type: 'move', move: playerMove }, () => setTimeout(() => {
            // The acting pair is read when the action plays: in a squad battle the turn order has swapped it by then.
            const player = this.combatSystem.player, enemy = this.combatSystem.enemy;
            const playerName = battlerName(player);
            const pc = logColor(player);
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
                        const initialMessage = `${playerName} used ${playerMove.name}${this._at(enemy)}!`;
                        this.battleUI.addLogMessage(initialMessage, pc);

                        this.battleUI.waitForInput(() => {
                            this.battleUI.showMultiHitMessages(playerName, playerMove.name, result.multiHitData, () => {
                                if (this._enemyDown(enemy)) return;

                                this._nextInTurn();
                            }, true, pc);
                        }, 5000);
                        return;
                    }

                    let message = '';
                    let color = pc;

                    if (result.hits) {
                        message = `${playerName} aggrieved with ${playerMove.name}${this._at(enemy)} and hit ${result.hits} time(s) for ${result.damage} damage`;
                    } else if (result.damage > 0) {
                        message = `${playerName} aggrieved with ${playerMove.name}${this._at(enemy)} for ${result.damage} damage`;
                    } else if (result.statChanges) {
                        const statDesc = Object.entries(result.statChanges).map(([stat, change]) => {
                            return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
                        }).join(', ');
                        message = `${playerName} used ${playerMove.name}${result.statTarget === 'self' ? '' : this._at(enemy)}! ${statDesc}`;
                        color = pc;
                    } else if (result.healAmount) {
                        message = `${playerName} used ${playerMove.name} and restored ${result.healAmount} HP`;
                        color = pc;
                    } else if (playerMove.effect && playerMove.effect.type === 'defenseBoost') {
                        message = `${playerName} used ${playerMove.name}! DEF Boost`;
                        color = pc;
                    } else if (result.messages && result.messages.some(msg => msg.includes('missed'))) {
                        message = `${playerName} aggrieved with ${playerMove.name}${this._at(enemy)} but missed!`;
                    } else {
                        message = `${playerName} used ${playerMove.name}!`;
                    }

                    this.battleUI.addLogMessage(message, color);
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                if (this._enemyDown(enemy)) return;

                this._beatThen(() => this._nextInTurn());
            });
        }, 300));
    }

    // choice: what was picked in the ALTERNATE menu (a weapon or bolt type id); unused by other options.
    useStrifeAction(action, choice = null) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        const lockedCast = this._crescendoLockIndex(player);
        if (lockedCast >= 0) { this.useFraymotif(lockedCast); return; }

        // An option that cannot be used (ALTERNATE with one weapon, ADJUDGE with the companion exhausted, ...) must not cost the turn: it is
        // checked before the turn is committed, because a faster enemy acts first and the action must not fail after that.
        const blocked = this.combatSystem.strifeBlockReason(action);
        if (blocked) {
            // Shown the way a refused option always was: the strife prompt for a moment, then the reason and the menu again.
            this.battleUI.currentPhase = 'animating';
            this.battleUI.commandPrompt = '==> Engaging in STRIFE...';
            this.battleUI.render();
            setTimeout(() => {
                this.battleUI.addLogMessage(blocked, '#f80');
                this.battleUI.currentPhase = 'selecting';
                this.battleUI.commandPrompt = `==> ${blocked}`;
                this.battleUI.render();
            }, 200);
            return;
        }

        // These two only open a menu; the turn is committed when something is picked there.
        if (action === 'anthem') { this.battleUI.showFraymotifUI(); return; }
        if (action === 'alchemize') { this.battleUI.openPotionMenu(); return; }

        this.battleUI.currentPhase = 'animating';
        this.battleUI.commandPrompt = '==> Engaging in STRIFE...';
        this.battleUI.render();

        this._commitTurn({ type: action }, () => setTimeout(() => {
            // The acting pair is read when the action plays: in a squad battle the turn order has swapped it by then.
            const player = this.combatSystem.player, enemy = this.combatSystem.enemy;
            const playerName = battlerName(player);
            const pc = logColor(player);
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

            const animBefore = strifeAnimBefore(player);
            const result = this.combatSystem.executeStrifeOption(action, { choice });
            this.battleUI.noteAttackResult(result);
            // The option's own animation (battle/strifeAnims/) plays first, then the result shows as before.
            const animInfo = strifeAnimInfo(action, player, result, animBefore);
            // A flight ends the fight when its exit animation has played (unless the battle already closed meanwhile).
            const leave = () => { if (this.battleUI.isVisible && this.getInCombat()) this.apparateOut(this._leaderId(player.id)); };

            // Opal's APPARATE takes her out of the fight at once (see apparateOut): she warps out.
            if (action === 'apparate' && player.id === 'opal' && result.success && this.game) {
                this.battleUI.addLogMessage(`${playerName} used APPARATE and vanishes!`, pc);
                this.battleUI.commandPrompt = `==> ${playerName} vanishes!`;
                this.battleUI.render();
                this.battleUI.playStrifeAnimation('apparate', animInfo, () => setTimeout(leave, 0));
                return;
            }

            // Tyson's ABSCOND resets the fight the same way (it used to say "Fled from battle!" and carry on): he dashes off.
            if (action === 'abscond' && result.abscond && result.success && this.game) {
                this.battleUI.addLogMessage(`${playerName} used ABSCOND and flees!`, pc);
                this.battleUI.commandPrompt = `==> ${playerName} uses his TIME powers to RESET!`;
                this.battleUI.render();
                this.battleUI.playStrifeAnimation('abscond', animInfo, () => setTimeout(leave, 0));
                return;
            }

            // An option that could not be used (ALTERNATE with one weapon, ADJUDGE with the companion exhausted, ...) must not
            // cost the turn: say why and give the menu back.
            if (!result.success && !result.openFraymotif) {
                const reason = (result.messages || []).filter(m => !m.includes(' used ')).pop() || 'That cannot be used right now!';
                this._playerActionFailed(reason, () => {
                    this.battleUI.addLogMessage(reason, '#f80');
                    this.battleUI.currentPhase = 'selecting';
                    this.battleUI.commandPrompt = `==> ${reason}`;
                    this.battleUI.render();
                });
                return;
            }

            // ALCHEMIZE reached through the strife path (the UI normally opens the potion menu on click itself).
            if (result.openPotions) {
                this.battleUI.showPotionUI();
                return;
            }

            if (result.openFraymotif) {
                if (result.messages) {
                    result.messages.forEach(msg => this.battleUI.addLogMessage(msg, pc));
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                this.battleUI.showFraymotifUI();
                return;
            }

            const afterStats = () => {
                if (!result.statChanges) { this.continueAfterStrifeAction(result, player, enemy, playerName, actionName); return; }
                const target = result.statTarget === 'self' ? player : enemy;
                const isPlayer = result.statTarget === 'self';
                this.battleUI.animations.playStatWaveEffect(target, result.statChanges, isPlayer, () => {
                    if (result.enemyStatChanges) {
                        this.battleUI.animations.playStatWaveEffect(enemy, result.enemyStatChanges, false, () => {
                            this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                        });
                    } else {
                        this.continueAfterStrifeAction(result, player, enemy, playerName, actionName);
                    }
                });
            };
            // Status-only or damaging, every option plays its own animation (a miss plays the dodge in it), then the stat
            // raise / lower effect, then the log and the HP change.
            this.battleUI.playStrifeAnimation(action, animInfo, afterStats);
        }, 200));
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
        this._bringAlliesAlong(home);

        this.endCombat(false, true);
    }

    continueAfterStrifeAction(result, player, enemy, playerName, actionName) {
        const pc = logColor(player);
        if (result.success) {
            if (result.multiHitData && result.multiHitData.length > 0) {
                const preHp = result.multiHitData[0].defenderHp + result.multiHitData[0].damage;
                this.battleUI.updateCombatData({ player, enemy: { ...enemy, hp: preHp } }, { silent: true });
                const initialMessage = `${playerName} used ${actionName}${this._at(enemy)}!`;
                this.battleUI.addLogMessage(initialMessage, pc);

                this.battleUI.waitForInput(() => {
                    this.battleUI.showMultiHitMessages(playerName, actionName, result.multiHitData, () => {
                        if (this._enemyDown(enemy)) return;

                        this._nextInTurn();
                    }, true, pc);
                }, 5000);
                return;
            }

            let message = result.damage > 0
                ? `${playerName} used ${actionName}${this._at(enemy)} for ${result.damage} damage`
                : `${playerName} used ${actionName}!`;

            this.battleUI.addLogMessage(message, pc);

            if (result.messages && result.messages.length > 0) {
                result.messages.forEach(msg => {
                    // The summary line above already says the damage, so the option's own "Dealt N damage!" is dropped.
                    if (result.damage > 0 && /^Dealt \d+ damage!$/.test(msg)) return;
                    if (!msg.includes('used ') && !msg.includes('Gained ') && !msg.includes('fraymotif charge')) {
                        this.battleUI.addLogMessage(msg, pc);
                    }
                });
            }
        }

        this.battleUI.updateCombatData({
            player: this.combatSystem.player,
            enemy: this.combatSystem.enemy
        });

        if (this._enemyDown(enemy)) return;

        this._beatThen(() => this._nextInTurn());
    }

    // Isabela drinks a potion from the potion menu (battleUIPotions.js). The combat side decides whether the drink
    // works (drinkPotion); only then is the potion spent, and the turn goes on to the enemy like a status move.
    usePotion(potionId) {
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        // player/enemy stay null until startCombat runs; with no fight there is nothing to act with.
        if (!player || !enemy) return;

        const lockedCast = this._crescendoLockIndex(player);
        if (lockedCast >= 0) { this.useFraymotif(lockedCast); return; }

        // Checked before the turn is committed (a faster enemy would otherwise act first and the drink could then fail).
        const blocked = this.battleUI.potionBlockReason(potionId);
        if (blocked || this.gameState.usablePotion(potionId) <= 0) {
            this.battleUI.showPotionUI(blocked || 'No potion left!');
            return;
        }

        const playerName = battlerName(player);
        const pc = logColor(player);
        this.battleUI.currentPhase = 'animating';
        this.battleUI.commandPrompt = `==> ${playerName} drinks a potion...`;
        this.battleUI.render();

        this._commitTurn({ type: 'potion' }, () => setTimeout(() => {
            // The acting pair is read when the action plays: in a squad battle the turn order has swapped it by then.
            const player = this.combatSystem.player, enemy = this.combatSystem.enemy;
            const result = this.combatSystem.drinkPotion(potionId);
            if (!result.success) {
                this._playerActionFailed(result.messages[result.messages.length - 1] || 'That cannot be drunk right now!',
                    () => this.battleUI.showPotionUI(result.messages[result.messages.length - 1] || 'That cannot be drunk right now!'));
                return;
            }

            this.gameState.usePotion(potionId);
            this.battleUI.commandPrompt = `==> ${playerName} drank a ${POTIONS[potionId].name}!`;
            result.messages.forEach(msg => this.battleUI.addLogMessage(msg, pc));

            // ALCHEMIZE's drinking animation, then the stat raise (or, for the heal, the HP filling) as before.
            this.battleUI.playStrifeAnimation('alchemize', { potion: POTIONS[potionId].accent }, () => {
                this.battleUI.animations.playStatWaveEffect(player, result.statChanges, true, () => {
                    this.battleUI.updateCombatData({
                        player: this.combatSystem.player,
                        enemy: this.combatSystem.enemy
                    });
                    this._saveCombatSnapshot();

                    this._beatThen(() => this._nextInTurn());
                });
            });
        }, 300));
    }

    // The enemy's move is planned ahead only for Austine's amulet preview. Everyone else's enemies still choose at
    // the start of their own turn, so they react to what the player just did.
    _enemyPreviewActive() {
        const player = this.combatSystem.player;
        return !!player && player.id === 'austine' && this.gameState.canUseItem('austine', 'ability_amulet');
    }

    // A new player turn: plan the enemy's next move first (so the preview matches it), then open the strife menu.
    _beginPlayerTurn() {
        if (this.combatSystem.isSquad) { this._beginSquadRound(); return; }
        const enemy = this.combatSystem.enemy;
        const player = this.combatSystem.player;
        if (enemy && player && enemy.hp > 0 && this._enemyPreviewActive()) this.battleAI.planEnemyMove(enemy, player);
        this.battleUI.currentPhase = 'selecting';
        this.battleUI.commandPrompt = '==> What will you do?';
        this.battleUI.render();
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
        // Locked into Discordant Crescendo: whatever was picked, this is the next (free) cast of it.
        const lockedCast = this._crescendoLockIndex(player);
        if (lockedCast >= 0) abilityIndex = lockedCast;
        const chosen = fraymotifAbilities[abilityIndex];
        // A joint fraymotif's partners must still be in the strife and alive (checked before the turn is committed).
        const missing = chosen ? missingPartners(chosen, this.combatSystem.allies) : [];
        if (missing.length) {
            this._returnToFraymotifMenu(`Needs ${partnerNames(missing)} in the strife!`);
            return;
        }
        // The charge: the caster's own, plus a joint fraymotif's partners'.
        if (chosen && lockedCast < 0 && pooledCharge(chosen, player.fraymotifCharge, this.combatSystem.allies) < chosen.cost) {
            this._returnToFraymotifMenu('Not enough charge for that FRAYMOTIF!');
            return;
        }

        this.battleUI.currentPhase = 'animating';
        this.battleUI.commandPrompt = '==> Unleashing FRAYMOTIF...';
        this.battleUI.render();

        // A Fraymotif carries its own priority (Tempest Tonic +2, Blinding Bolero +3).
        this._commitTurn({ type: 'fraymotif', priority: fraymotifPriority(chosen), targeted: fraymotifNeedsTarget(chosen) }, () => setTimeout(() => {
            // The acting pair is read when the action plays: in a squad battle the turn order has swapped it by then.
            const player = this.combatSystem.player, enemy = this.combatSystem.enemy;
            const ability = fraymotifAbilities[abilityIndex];

            if (!ability) {
                console.error('Fraymotif ability not found:', abilityIndex);
                this.turn = null;
                this.battleUI.currentPhase = 'selecting';
                this.battleUI.commandPrompt = '==> What will you do?';
                this.battleUI.render();
                return;
            }

            const playerName = battlerName(player);
            const pc = logColor(player);
            this.battleUI.commandPrompt = `==> ${playerName} used ${ability.name.toUpperCase()}!`;
            this.battleUI.render();

            // Snapshot for the animation: it lands each hit and stat change as its own impact, so it needs the "before".
            const before = {
                playerHp: player.hp, enemyHp: enemy.hp,
                playerStages: { ...player.stages }, enemyStages: { ...enemy.stages }
            };
            const result = this.combatSystem.executeFraymotif(abilityIndex);

            if (!result.success) {
                this._playerActionFailed(result.message || 'That FRAYMOTIF cannot be used!',
                    () => this._returnToFraymotifMenu(result.message || 'That FRAYMOTIF cannot be used!'));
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
            // The animation (battle/fraymotifAnims) plays after the name banner and lands the real numbers, MISS and
            // stat arrows itself; the turn continues here once it is done. A cancelled one means the battle was hidden.
            const resolveTurn = () => {
                if (result.success) {
                    let message = '';
                    let color = '#ffd700';

                    if (result.damage > 0) {
                        message = `${playerName} used ${ability.name}${this._at(enemy)} for ${result.damage} damage!`;
                    } else if (result.healAmount > 0) {
                        message = `${playerName} used ${ability.name} and restored ${result.healAmount} HP!`;
                    } else if (result.statChanges) {
                        const statDesc = Object.entries(result.statChanges).map(([stat, change]) => {
                            return `${this.getStatAbbreviation(stat)} ${change > 0 ? '+' : ''}${change}`;
                        }).join(', ');
                        message = `${playerName} used ${ability.name}! ${statDesc}`;
                        color = pc;
                    } else {
                        message = `${playerName} used ${ability.name}!`;
                    }

                    this.battleUI.addLogMessage(message, color);

                    // Stat stage lines from the fraymotif (e.g. "opal's attack rose by 2!").
                    (result.messages || [])
                        .filter(msg => !msg.includes('used ') && !msg.includes('Dealt '))
                        .forEach(msg => this.battleUI.addLogMessage(msg, pc));
                }

                this.battleUI.updateCombatData({
                    player: this.combatSystem.player,
                    enemy: this.combatSystem.enemy
                });

                if (this._enemyDown(enemy)) return;

                this._beatThen(() => this._nextInTurn());
            };

            this.battleUI.playFraymotifAnimation({
                characterId: player.id, fraymotifId: ability.id, name: ability.name, result, player, enemy, before
            }).then((done) => {
                if (done.cancelled || !this.battleUI.isVisible) return;
                resolveTurn();
            });
        }, 300));
    }

    _saveCombatSnapshot() {
        if (!this.gameState || !this.gameState.pendingCombat) return;
        const cs = this.combatSystem;
        // A squad battle saves the map guard (first enemy) and the character you play (first ally) in the 1 vs 1 fields.
        const player = cs && (cs.isSquad ? cs.allies[0] : cs.player);
        const enemy = cs && (cs.isSquad ? cs.enemies[0] : cs.enemy);
        if (!player || !enemy) return;
        this.gameState.pendingCombat.playerHp = player.hp;
        this.gameState.pendingCombat.playerStages = { ...player.stages };
        this.gameState.pendingCombat.enemyHp = enemy.hp;
        this.gameState.pendingCombat.enemyMaxHp = enemy.maxHp;
        this.gameState.pendingCombat.enemyStages = { ...enemy.stages };
        this.gameState.characters[player.id] = this.gameState.characters[player.id] || {};
        this.gameState.characters[player.id].currentHp = player.hp;
        this.gameState.characters[player.id].fraymotifCharge = player.fraymotifCharge || 0;
        this._saveSquadSnapshot();
        this.gameState.save();
    }

    // The victory screen. Every won fight ends here (the enemy's HP reached 0 in one of the turn paths above).
    // Waits for the last log line to finish typing and for the faint effect (the callers wait 1 s first), then a short
    // beat, then the battle music stops and the victory panel opens with the jingle. The panel stays until
    // dismissVictory() (SPACE, Enter or a click), which ends the battle.
    showVictory() {
        if (this.victoryPending) return;
        this.victoryPending = true;
        this.waitForBattleTextIdle(() => setTimeout(() => this.openVictoryPanel(), 600));
    }

    // Calls done once the battle log has no line still typing. Gives up after 10 s so a stuck typewriter cannot block the
    // victory. If the battle was closed in the meantime the victory is dropped.
    waitForBattleTextIdle(done) {
        const started = Date.now();
        const check = () => {
            if (!this.victoryPending || !this.battleUI.isVisible) {
                this.victoryPending = false;
                return;
            }
            if (this.battleUI.textRenderer.isTyping() && Date.now() - started < 10000) {
                setTimeout(check, 50);
                return;
            }
            done();
        };
        check();
    }

    openVictoryPanel() {
        if (!this.victoryPending || !this.battleUI.isVisible) return;
        const player = this.combatSystem.player;
        const enemy = this.combatSystem.enemy;
        const playerName = CHARACTERS[player.id]?.name || player.name || player.id;
        const squadFight = this.combatSystem.isSquad && this.combatSystem.enemies.length > 1;
        // A spire sentry pays no XP (map/mapSentries.js).
        const xp = this.game?.battleVsSentry ? 0 : (squadFight ? this.combatSystem.enemies : [enemy]).reduce((sum, e) => sum + (CHARACTER_STATS[e.id]?.xpDrop || 0), 0);
        const newLevel = this.previewLevelUp(player.id, xp);
        // A character at the level cap gains no XP, so the panel says so instead of a number.
        const maxed = (this.gameState?.levels?.[player.id] || 1) >= 100;

        // The fight music stops as the panel opens; the jingle takes over and plays until the panel closes.
        const music = this.game?.audioManager;
        this.game?.battleAudio?.stopMusic();
        this.game?.battleAudio?.playVictory(music?.isMuted ? 0 : music?.getVolume());

        this.battleUI.showVictoryPanel({
            enemyName: squadFight ? 'The whole squad' : battlerName(enemy),
            xp,
            maxed,
            levelLine: newLevel ? `${playerName} grew to Lv ${newLevel}!` : null
        }, () => this.dismissVictory());
    }

    // The level the character reaches with `xpGain` more XP, or null when it stays the same. Mirrors the loop in
    // GameOrchestrator.awardXP (level^3 per level, max 100). It only previews: the XP is applied after the battle ends.
    previewLevelUp(characterId, xpGain) {
        const gs = this.gameState;
        if (!characterId || !gs || !(xpGain > 0)) return null;
        const startLevel = (gs.levels && gs.levels[characterId]) || 1;
        const newXp = ((gs.xp && gs.xp[characterId]) || 0) + xpGain;
        let level = startLevel;
        while (level < 100 && newXp >= Math.floor(Math.pow(level + 1, 3))) level++;
        return level > startLevel ? level : null;
    }

    // Called when the player dismisses the victory panel: the jingle fades out, the panel closes and the battle ends
    // (endCombat(true) awards the XP through GameOrchestrator.onCombatEnded).
    dismissVictory() {
        if (!this.victoryPending) return;
        this.victoryPending = false;
        this.game?.battleAudio?.stopVictory?.();
        this.battleUI.hideVictoryPanel();
        this.endCombat(true);
    }

    endCombat(playerWon, resetOnly = false) {
        // Allies who fought go home with their HP and charge saved (a fainted one at 1 HP). A defeat ends the run anyway.
        if (playerWon || resetOnly) this._saveAlliesAtEnd();
        this.setInCombat(false);
        this.victoryPending = false;
        // Any battle end (win, defeat, reset) stops the jingle so it cannot run on into the map.
        this.game?.battleAudio?.stopVictory?.();

        this.battleUI.hide();

        const logEl = document.getElementById('combatLog');
        if (logEl) logEl.innerHTML = '';

        if (playerWon) {
            const currentAgent = this.getCurrentAgent();
            if (currentAgent) {
                currentAgent.defeated = true;
                currentAgent.encounterStarted = false;
                if (currentAgent.sentry) { this.gameState.pendingCombat = null; this.gameState.save(); } // not counted (map/mapSentries.js)
                else if (currentAgent.transient) this.gameState.defeatTransientAgent();
                else this.gameState.defeatAgent(currentAgent.spawnX, currentAgent.spawnY, currentAgent);
                this.setCurrentAgent(null);
            }
            this.updateQuestUI();
        } else if (!resetOnly) {
            // A defeat is final for this fight: a reload must not resume it with the player at 0 HP.
            this.gameState.pendingCombat = null;
            this.gameState.save();
            if (this.game) this.game.awaitingEnding = true;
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


        if (this.game?.gameOrchestrator?.battleOrchestrator) {
            this.game.gameOrchestrator.battleOrchestrator.endBattle(playerWon, resetOnly);
        } else if (this.onBattleEnd) {
            this.onBattleEnd(playerWon, resetOnly);
        } else {
            console.error('[BattleController] NO WAY TO END BATTLE!');
        }
    }
}

Object.assign(BattleController.prototype, turnFlowMethods, partyFlowMethods, bossFlowMethods);
