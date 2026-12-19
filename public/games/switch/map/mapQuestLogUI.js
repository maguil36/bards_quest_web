// mapQuestLogUI.js: the quest log screen (Q): chains, progress dots and history.
import { CHARACTER_QUESTS } from './mapQuestData.js';
import { CHARACTERS } from './mapCharacters.js';

// The current step line of a character's quest, e.g. "Step 3: Opal must use each of her 5 fraymotifs ... (0/5)".
// Returns null when the quest has no such step (finished). Shared by the quest log and the stats window.
export function questStepText(gameState, characterId) {
  const questData = CHARACTER_QUESTS[characterId];
  if (!questData) return null;
  const progress = gameState.questProgress?.[characterId] || { currentStep: 0, completed: false };
  if (progress.completed) return null;
  const currentStep = questData.steps[progress.currentStep];
  if (!currentStep) return null;
  let text = `Step ${progress.currentStep + 1}: ${currentStep.description}`;

  if (currentStep.checkType === 'fraymotifs' && characterId === 'opal') {
    const used = gameState.fraymotifsUsed?.opal?.size || 0;
    text += ` (${used}/${currentStep.checkData?.count || 5})`;
  }

  if (currentStep.checkType === 'talk_to_all' && characterId === 'isabela') {
    const talked = gameState.interactions ?
      Object.keys(gameState.interactions).filter(id => gameState.interactions[id] > 0 && id !== characterId).length : 0;
    text += ` (${talked}/${currentStep.checkData?.count || 6})`;
  }

  if (currentStep.checkType === 'collect_weapons' && characterId === 'alexis') {
    const collected = gameState.weaponsCollected?.alexis?.length || 0;
    text += ` (${collected}/${currentStep.checkData?.count || 6})`;
  }

  if (currentStep.checkType === 'all_quests_complete' && characterId === 'victor') {
    const done = Object.keys(CHARACTER_QUESTS).filter(charId => {
      if (charId === 'victor') return false;
      return gameState.questProgress?.[charId]?.completed === true;
    }).length;
    text += ` (${done}/${currentStep.checkData?.count || 7})`;
  }
  return text;
}

export class MapQuestLogUI {
  constructor(gameState) {
    this.gameState = gameState;
    this.expandedQuestChains = new Set();
  }

  updateQuestLog() {
    const questModalBody = document.getElementById('questLogModalBody');
    if (!questModalBody) return;

    const currentCharacter = this.gameState.getCurrentCharacter();

    let html = '<div class="quest-chains-container">';

    Object.entries(CHARACTER_QUESTS).forEach(([characterId, questData]) => {
      html += this.renderCharacterQuest(characterId, questData, currentCharacter);
    });

    html += '</div>';

    questModalBody.innerHTML = html;
    this.attachEventListeners();
  }

  renderCharacterQuest(characterId, questData, currentCharacter) {
    const progress = this.getQuestProgress(characterId);
    const isExpanded = this.expandedQuestChains.has(characterId);

    const completedSteps = progress.currentStep || 0;
    const totalSteps = questData.steps.length;
    const isCompleted = progress.completed;

    let html = '<div class="quest-chain" data-chain-id="' + characterId + '">';
    html += `<div class="quest-item ${isCompleted ? 'completed-chain' : 'active'}${characterId === currentCharacter?.id ? ' quest-mine' : ''}">`;

    html += '<div class="quest-progress">';
    html += `<div class="quest-progress-count">${completedSteps}/${totalSteps}</div>`;
    html += '<div class="quest-progress-dots">';
    for (let i = 0; i < Math.min(totalSteps, 5); i++) {
      let dotClass = 'quest-progress-dot';
      if (i < completedSteps) {
        dotClass += ' completed';
      } else if (i === completedSteps) {
        dotClass += ' active';
      }
      html += `<div class="${dotClass}"></div>`;
    }
    html += '</div>';
    html += '</div>';

    html += '<div class="quest-content">';
    html += '<div class="quest-title-row">';
    html += `<div class="quest-title">${questData.name}</div>`;

    if (isCompleted) {
      html += '<div class="quest-badge completed">✓ Done</div>';
    } else {
      const currentStep = questData.steps[progress.currentStep];
      if (currentStep && currentStep.characterRequired && currentStep.characterRequired !== currentCharacter.id) {
        const requiredCharacter = CHARACTERS[currentStep.characterRequired];
        const characterName = requiredCharacter ? requiredCharacter.name : currentStep.characterRequired;
        html += `<div class="quest-badge locked">${characterName} only</div>`;
      } else {
        html += '<div class="quest-badge active">Active</div>';
      }
    }

    html += '</div>';

    if (!isCompleted) {
      const currentStep = questData.steps[progress.currentStep];
      if (currentStep) {
        const stepDescription = questStepText(this.gameState, characterId);

        html += `<div class="quest-desc">${stepDescription}</div>`;

        if (currentStep.unlockPlayable) {
          const character = CHARACTERS[currentStep.unlockPlayable];
          const characterName = character ? character.name : currentStep.unlockPlayable;
          html += `<div class="quest-reward-compact">Unlocks ${characterName}</div>`;
        }
      }
    } else {
      html += `<div class="quest-desc">All steps completed!</div>`;
    }

    html += '</div>';

    if (completedSteps > 0 || isCompleted) {
      html += '<div class="quest-actions">';
      const stepCount = isCompleted ? totalSteps : completedSteps;
      html += `<button class="quest-history-btn ${isExpanded ? 'expanded' : ''}">${isExpanded ? '▲' : '▼'} ${stepCount} step${stepCount !== 1 ? 's' : ''}</button>`;
      html += '</div>';
    }

    html += '</div>';

    if (completedSteps > 0 || isCompleted) {
      html += `<div class="quest-history ${isExpanded ? 'show' : ''}">`;
      const stepsToShow = isCompleted ? totalSteps : completedSteps;
      for (let i = 0; i < stepsToShow; i++) {
        const step = questData.steps[i];
        html += '<div class="quest-history-item">';
        html += `<span class="quest-history-title">Step ${i + 1}: ${step.name}</span>`;
        html += '<span class="quest-history-status">✓ Completed</span>';
        html += '</div>';
      }
      html += '</div>';
    }

    html += '</div>';

    return html;
  }

  getQuestProgress(characterId) {
    if (!this.gameState.questProgress) {
      this.gameState.questProgress = {};
    }

    if (!this.gameState.questProgress[characterId]) {
      this.gameState.questProgress[characterId] = {
        currentStep: 0,
        completed: false
      };
    }

    return this.gameState.questProgress[characterId];
  }

  attachEventListeners() {
    const historyButtons = document.querySelectorAll('.quest-history-btn');

    historyButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chainElement = btn.closest('.quest-chain');
        if (!chainElement) return;

        const chainId = chainElement.dataset.chainId;

        if (this.expandedQuestChains.has(chainId)) {
          this.expandedQuestChains.delete(chainId);
        } else {
          this.expandedQuestChains.add(chainId);
        }

        this.updateQuestLog();
      });
    });
  }
}
