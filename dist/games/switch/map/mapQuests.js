// mapQuests.js: quest progress and the current-quest HUD (#questUI). Quest data and step checks live in mapQuestData.js and mapQuestLogic.js.
import { CHARACTER_QUESTS } from './mapQuestData.js';
import { repairQuestProgress } from './mapQuestLogic.js';
import { itemName } from './mapItems.js';
import { gristType, formatGristAmount } from './mapGrist.js';

export class MapQuests {
    constructor(config) {
        if (config.game) {
            this.gameState = config.game.gameState;
        } else {
            this.gameState = config.gameState;
        }
    }

    getCurrentQuestStep(characterId) {
        if (!this.gameState.questProgress) {
            this.gameState.questProgress = {};
        }

        if (!this.gameState.questProgress[characterId]) {
            this.gameState.questProgress[characterId] = {
                currentStep: 0,
                completed: false
            };
        }

        const progress = this.gameState.questProgress[characterId];

        if (typeof progress.currentStep !== 'number') {
            progress.currentStep = 0;
        }

        if (typeof progress.completed !== 'boolean') {
            progress.completed = false;
        }

        repairQuestProgress(this.gameState, characterId);

        return progress;
    }

    checkQuestStepCondition(step, characterId = null) {
        const currentChar = characterId || this.gameState.currentCharacter;

        if (step.characterRequired && step.characterRequired !== currentChar) {
            return { met: false, reason: `Must be playing as ${step.characterRequired}` };
        }

        switch (step.checkType) {
            case 'interaction':
                return this.checkInteraction(step.checkData, currentChar);

            case 'dialogue':
                return this.checkDialogue(step.checkData, currentChar);

            case 'item':
                return this.checkItem(step.checkData, currentChar);

            case 'give_item':
                return this.checkGiveItem(step.checkData, currentChar);

            case 'talk_to_all':
                return this.checkTalkToAll(step.checkData, currentChar);

            case 'defeat_boss':
                return this.checkDefeatBoss(step.checkData, currentChar);

            case 'collect_weapons':
                return this.checkCollectWeapons(step.checkData, currentChar);

            case 'minigame':
                return this.checkMinigame(step.checkData, currentChar);

            case 'quest_complete':
                return this.checkQuestComplete(step.checkData, currentChar);

            case 'step_done':
                return this.checkStepDone(step.checkData);

            case 'switched_away':
                return this.checkSwitchedAway();

            case 'alexis_met_opal':
                return this.checkAlexisMetOpal();

            case 'enter_boss_combat':
                return this.checkEnterBossCombat(step.checkData, currentChar);

            case 'level':
                return this.checkLevel(step.checkData, currentChar);

            case 'defeat_enemy':
                return this.checkDefeatEnemy(step.checkData, currentChar);

            case 'fraymotifs':
                return this.checkFragmotifs(step.checkData, currentChar);

            case 'interaction_count':
                return this.checkInteractionCount(step.checkData, currentChar);

            case 'character_switch':
                return this.checkCharacterSwitch(step.checkData, currentChar);

            case 'all_quests_complete':
                return this.checkAllQuestsComplete(step.checkData);

            case 'location':
                return this.checkLocation(step.checkData, currentChar);

            case 'weapon_upgrade':
                return this.checkWeaponUpgrade(step.checkData, currentChar);

            case 'grist':
                return this.checkGrist(step.checkData);

            case 'pet_delivered':
                return { met: !!this.gameState.petGivenToChloe, reason: this.gameState.petGivenToChloe ? '' : 'Bring the lost pet to Chloe' };

            default:
                return { met: false, reason: 'Unknown check type' };
        }
    }

    checkInteraction(data, character) {
        if (!this.gameState.interactions) this.gameState.interactions = {};
        const talked = this.gameState.interactions[data.character] > 0;
        return { met: talked, reason: talked ? '' : `Talk to ${data.character}` };
    }

    checkDialogue(data, character) {
        if (!this.gameState.dialogues) this.gameState.dialogues = {};
        const dialogueKey = `${data.character}_${data.dialogueKey}`;
        const completed = this.gameState.dialogues[dialogueKey] === true;
        return { met: completed, reason: completed ? '' : `Complete dialogue with ${data.character}` };
    }

    checkItem(data, character) {
        if (!this.gameState.inventory) this.gameState.inventory = {};
        if (!this.gameState.inventory[character]) this.gameState.inventory[character] = [];
        const hasItem = Object.values(this.gameState.inventory).some(items => items.includes(data.item));
        return { met: hasItem, reason: hasItem ? '' : `Collect ${itemName(data.item)}` };
    }

    checkGiveItem(data, character) {
        if (!this.gameState.itemsGiven) this.gameState.itemsGiven = {};
        const key = `${character}_${data.item}_${data.recipient}`;
        const given = this.gameState.itemsGiven[key] === true;
        return { met: given, reason: given ? '' : `Give ${data.item} to ${data.recipient}` };
    }

    checkTalkToAll(data, character) {
        if (!this.gameState.interactions) this.gameState.interactions = {};
        const talked = Object.keys(this.gameState.interactions).filter(id =>
            this.gameState.interactions[id] > 0 && id !== character
        ).length;
        const met = talked >= data.count;
        return { met, reason: met ? '' : `Talk to ${talked}/${data.count} characters` };
    }

    checkDefeatBoss(data, character) {
        if (!this.gameState.bossesDefeated) this.gameState.bossesDefeated = {};
        const defeated = data.bosses.filter(boss =>
            this.gameState.bossesDefeated[boss] === true
        ).length;
        const met = defeated >= data.count;
        return { met, reason: met ? '' : `Defeat ${defeated}/${data.count} bosses` };
    }

    checkCollectWeapons(data, character) {
        if (!this.gameState.weaponsCollected) this.gameState.weaponsCollected = {};
        if (!this.gameState.weaponsCollected[character]) this.gameState.weaponsCollected[character] = [];
        const collected = this.gameState.weaponsCollected[character].length;
        const met = collected >= data.count;
        return { met, reason: met ? '' : `Collect ${collected}/${data.count} weapons` };
    }

    checkMinigame(data, character) {
        if (!this.gameState.miniGameScores) this.gameState.miniGameScores = {};
        const score = this.gameState.miniGameScores.nicholas || 0;
        const met = score >= data.score;
        return { met, reason: met ? '' : `Win minigame (score ${score}/${data.score})` };
    }

    checkQuestComplete(data, character) {
        const progress = this.getCurrentQuestStep(data.quest);
        const met = progress.completed === true;
        return { met, reason: met ? '' : `Complete ${data.quest}'s quest` };
    }

    // Another quest's step is done: the reason names that step.
    checkStepDone(data) {
        const met = this.gameState.stepDone(data.quest, data.step);
        const questData = CHARACTER_QUESTS[data.quest];
        const stepName = questData?.steps.find(s => s.id === data.step)?.name || data.step;
        return { met, reason: met ? '' : `Finish ${data.quest}'s step: ${stepName}` };
    }

    checkSwitchedAway() {
        const met = this.gameState.settleOpalLeft();
        return { met, reason: met ? '' : 'Switch to another dreamer' };
    }

    checkAlexisMetOpal() {
        const met = this.gameState.alexisMetOpalAfterQuest === true;
        return { met, reason: met ? '' : 'Play as Alexis and talk to Opal' };
    }

    checkEnterBossCombat(data, character) {
        if (!this.gameState.bossesEntered) this.gameState.bossesEntered = {};
        const entered = data.bosses.some(boss =>
            this.gameState.bossesEntered[boss] === true
        );
        return { met: entered, reason: entered ? '' : `Enter combat with a boss` };
    }

    checkLevel(data, character) {
        if (!this.gameState.characterLevels) this.gameState.characterLevels = {};
        const level = this.gameState.characterLevels[character] || 1;
        const met = level >= data.level;
        return { met, reason: met ? '' : `Reach level ${data.level} (current: ${level})` };
    }

    checkDefeatEnemy(data, character) {
        if (!this.gameState.enemiesDefeatedBy) this.gameState.enemiesDefeatedBy = {};
        const defeated = this.gameState.enemiesDefeatedBy[character] || 0;
        const met = defeated >= data.count;
        return { met, reason: met ? '' : `Defeat ${defeated}/${data.count} enemies` };
    }

    checkFragmotifs(data, character) {
        if (!this.gameState.fraymotifsUsed) this.gameState.fraymotifsUsed = {};
        if (!this.gameState.fraymotifsUsed[character]) this.gameState.fraymotifsUsed[character] = new Set();
        const used = this.gameState.fraymotifsUsed[character].size;
        const met = used >= data.count;
        return { met, reason: met ? '' : `Use ${used}/${data.count} fraymotifs` };
    }

    checkInteractionCount(data, character) {
        if (!this.gameState.interactions) this.gameState.interactions = {};
        const count = this.gameState.interactions[data.character] || 0;
        const met = count >= data.count;
        return { met, reason: met ? '' : `Talk to ${data.character} ${count}/${data.count} times` };
    }

    checkCharacterSwitch(data, character) {
        if (!this.gameState.characterSwitches) this.gameState.characterSwitches = {};
        if (data.character) {
            const switched = this.gameState.characterSwitches[data.character] === true;
            return { met: switched, reason: switched ? '' : `Switch to ${data.character}` };
        } else {
            if (!this.gameState.characterSwitches[character]) this.gameState.characterSwitches[character] = 0;
            const switched = this.gameState.characterSwitches[character] > 0;
            return { met: switched, reason: switched ? '' : `Switch to another character` };
        }
    }

    checkAllQuestsComplete(data) {
        const characters = ['austine', 'isabela', 'alexis', 'nicholas', 'tyson', 'chloe', 'opal'];
        const completed = characters.filter(char => {
            const progress = this.getCurrentQuestStep(char);
            return progress.completed === true;
        }).length;
        const met = completed >= data.count;
        return { met, reason: met ? '' : `Complete ${completed}/${data.count} quests` };
    }

    checkLocation(data, character) {
        if (!this.gameState.visitedLocations) this.gameState.visitedLocations = {};
        const visited = this.gameState.visitedLocations[data.location] === true;
        return { met: visited, reason: visited ? '' : `Visit ${data.location}` };
    }

    checkWeaponUpgrade(data, character) {
        if (!this.gameState.weaponUpgrades) this.gameState.weaponUpgrades = {};
        const upgraded = this.gameState.weaponUpgrades[character] === true;
        return { met: upgraded, reason: upgraded ? '' : `Upgrade weapon` };
    }

    // Holding at least the amount of one grist type across the party (the zillion Zillium for the Axe of Zillyhoo).
    checkGrist(data) {
        const met = this.gameState.totalGrist(data.type) >= data.amount;
        const name = gristType(data.type)?.name || data.type;
        return { met, reason: met ? '' : `Collect ${formatGristAmount(data.amount)} ${name} grist` };
    }

    getQuestProgressText(characterId) {
        const questData = CHARACTER_QUESTS[characterId];

        if (!questData) {
            console.warn('[MapQuests] No quest data found for character:', characterId);
            return { description: 'No active quest', progress: 'Progress: -' };
        }

        const progress = this.getCurrentQuestStep(characterId);

        if (progress.completed) {
            return {
                description: questData.name,
                progress: '<div class="hud-quest-complete">✓ Quest Complete!</div>'
            };
        }

        const currentStep = questData.steps[progress.currentStep];

        if (!currentStep) {
            console.error('[MapQuests] No current step found at index:', progress.currentStep);
            return { description: 'Quest error', progress: 'No current step' };
        }

        const check = this.checkQuestStepCondition(currentStep, characterId);
        const statusIcon = check.met ? '✓' : '✗';

        const characterTag = currentStep.characterRequired ? ` [${currentStep.characterRequired}]` : ' [any]';
        const unlockTag = currentStep.unlockPlayable ? ' (unlocks)' : '';

        const statusClass = check.met ? 'hud-quest-met' : 'hud-quest-unmet';
        const progressHTML = `<div class="hud-quest-step"><strong>Step ${progress.currentStep + 1}/${questData.steps.length}:</strong> ${currentStep.name}${characterTag}${unlockTag} <span class="${statusClass}">${statusIcon}</span></div>
                              <div class="hud-quest-desc">${currentStep.description}</div>
                              ${!check.met && check.reason ? `<div class="hud-quest-reason">${check.reason}</div>` : ''}`;

        return { description: questData.name, progress: progressHTML };
    }

    // Why a character can't be switched to yet, as the line shown in the dialogue box.
    // Null when the character is already switchable (or has no unlock step).
    getUnlockRequirementMessage(characterId) {
        const questData = CHARACTER_QUESTS[characterId];
        const unlockIndex = questData ? questData.steps.findIndex(step => step.unlockPlayable === characterId) : -1;
        if (unlockIndex === -1) return null;

        const progress = this.getCurrentQuestStep(characterId);
        if (progress.currentStep > unlockIndex) return null;

        const blocking = questData.steps[progress.currentStep];
        if (!blocking) return null;

        const name = characterId.charAt(0).toUpperCase() + characterId.slice(1);
        return `Finish ${name}'s quest step: ${blocking.name}.`;
    }

    updateQuestUI() {
        const questDesc = document.getElementById('questDescription');
        const questProg = document.getElementById('questProgress');

        if (!questDesc || !questProg) return;

        const questInfo = this.getQuestProgressText(this.gameState.currentCharacter);
        const descHTML = `<div>${questInfo.description}</div>`;
        const progHTML = questInfo.progress;

        // This runs every frame; only touch the DOM when the quest text actually changed.
        const last = this.lastQuestHudHTML;
        if (last && last.desc === descHTML && last.prog === progHTML) return;
        this.lastQuestHudHTML = { desc: descHTML, prog: progHTML };

        questDesc.innerHTML = descHTML;
        questProg.innerHTML = progHTML;
    }
}