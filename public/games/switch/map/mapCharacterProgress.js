// mapCharacterProgress.js: dialogue and switch progress, the quest checks on GameState, the counts toward Victor, and the
// party and Opal rules. A method object (characterProgressMethods) that mapCharacters.js mixes into GameState, so `this` is the GameState.

import { CHARACTERS, NPCS } from './mapCharacterDefs.js';
import { CHARACTER_QUESTS } from './mapQuestData.js';

export const characterProgressMethods = {
  // Check if a dialogue has been completed
  hasCompletedDialogue(characterId, npcId) {
    return this.completedDialogues.has(`${characterId}:${npcId}`);
  },

  // Mark a dialogue as completed
  completeDialogue(characterId, npcId) {
    this.completedDialogues.add(`${characterId}:${npcId}`);
  },

  // Check if all required NPCs have been talked to as a specific character
  hasCompletedAllDialogues(characterId) {
    // Must talk to every NPC except yourself and your former swap partner (Victor included)
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    return NPCS
      .filter((npc) => npc.id !== characterId && npc.id !== former)
      .every((npc) => this.hasCompletedDialogue(characterId, npc.id));
  },

  // Check if a character can be switched to
  canSwitchToCharacter(characterId) {
    if (characterId === this.currentCharacter) return false;

    const character = CHARACTERS[characterId];
    if (!character) return false;

    if (characterId === 'opal') return !this.opalWaitsForAlexis();

    const questData = CHARACTER_QUESTS[characterId];
    if (!questData) return this.unlockedCharacters.has(characterId);

    const unlockStep = questData.steps.find(step => step.unlockPlayable === characterId);
    if (!unlockStep) return this.unlockedCharacters.has(characterId);

    const progress = this.questProgress[characterId];
    if (!progress) return false;

    const unlockStepIndex = questData.steps.indexOf(unlockStep);
    const hasCompletedUnlockStep = progress.currentStep > unlockStepIndex;

    return hasCompletedUnlockStep;
  },

  completeQuest(characterId) {
    if (!this.questProgress[characterId]) return false;
    this.questProgress[characterId].completed = true;
    this.completedQuests.add(characterId);
    return true;
  },

  checkQuestCompletion(characterId) {
    const character = CHARACTERS[characterId];
    if (!character || !character.quest) return false;

    switch (character.quest.completionCriteria) {
      case 'reachFinalLevel':
        return this.combatStats.level >= 10;

      case 'upgradeWeapon':
        return this.weaponUpgrades?.[characterId] === true;

      case 'collect10Weapons':
        return this.combatStats.weaponsCollected.length >= 10;

      case 'triggerEnding':
        return true;

      default:
        return false;
    }
  },

  // Count total completed interactions across all non-final characters (toward Victor)
  getCompletedInteractionsTowardVictor() {
    // Count only non-final -> non-final (exclude self and exclude Victor in either role)
    const nonFinal = Object.keys(CHARACTERS).filter((id) => !(CHARACTERS[id] && CHARACTERS[id].isFinalCharacter));
    let count = 0;
    for (const charId of nonFinal) {
      for (const npcId of nonFinal) {
        if (npcId === charId) continue; // exclude self
        if (this.hasCompletedDialogue(charId, npcId)) count++;
      }
    }
    return count;
  },

  // Total required to unlock Victor (exclude any interactions involving Victor): 7 speakers * 6 targets = 42
  getTotalInteractionsTowardVictor() {
    return 42;
  },
  // Progress helpers for UI
  // Count how many NPCs this character has already talked to (excluding self, and excluding the former swap partner)
  getCompletedCountForCharacter(characterId) {
    // Include Victor, exclude self, and exclude the former swap partner for this character
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    return NPCS
      .filter((npc) => npc.id !== characterId)
      .filter((npc) => npc.id !== former)
      .reduce((acc, npc) => acc + (this.hasCompletedDialogue(characterId, npc.id) ? 1 : 0), 0);
  },

  // Total targets this character needs to talk to (include Victor, exclude self and former partner)
  getTotalTargetsPerCharacter(forCharacterId) {
    const characterId = forCharacterId || this.currentCharacter;
    const former = this.formerSwapPartnerByCharacter && this.formerSwapPartnerByCharacter[characterId];
    // All NPCs except self and former partner
    const eligible = NPCS.filter((npc) => npc.id !== characterId && npc.id !== former);
    return Math.max(0, eligible.length);
  },

  // Remaining interactions for this character to be considered "ready to switch"
  getRemainingForCharacterProgress(characterId) {
    const total = this.getTotalTargetsPerCharacter(characterId);
    const done = this.getCompletedCountForCharacter(characterId);
    return Math.max(0, total - done);
  },

  // Remaining interactions across all characters to reach the game's completion condition (Victor unlock)
  getRemainingInteractionsToFinishGame() {
    const total = this.getTotalInteractionsTowardVictor();
    const done = this.getCompletedInteractionsTowardVictor();
    return Math.max(0, total - done);
  },

  // Get current character data
  getCurrentCharacter() {
    return CHARACTERS[this.currentCharacter];
  },

  // Check if ready to switch (completed all dialogues as current character)
  isReadyToSwitch() {
    return this.hasCompletedAllDialogues(this.currentCharacter);
  },

  // Unlock a character for switching
  unlockCharacter(characterId) {
    if (!CHARACTERS[characterId]) return;
    if (CHARACTERS[characterId].isFinalCharacter) return; // never pre-unlock Victor
    this.unlockedCharacters.add(characterId);
  },

  // Switch current playable character
  switchCharacter(characterId) {
    if (!this.canSwitchToCharacter(characterId)) return false;
    if (!CHARACTERS[characterId]) return false;
    this.currentCharacter = characterId;
    return true;
  },

  // ---- Party (map/mapParty.js). Victor and the current character are never in it. ----

  partyMode(characterId) {
    return this.party?.[characterId] || null;
  },

  isInParty(characterId) {
    return !!this.partyMode(characterId);
  },

  // Party members in join order (TAB order).
  partyIds() {
    return Object.keys(this.party || {});
  },

  // Joins at the back of the TAB order (re-joining moves a member to the back).
  joinParty(characterId, mode = 'follow') {
    if (!this.party) this.party = {};
    delete this.party[characterId];
    this.party[characterId] = mode;
  },

  leaveParty(characterId) {
    if (this.party) delete this.party[characterId];
  },

  // Flips follow <-> wait and returns the new mode.
  togglePartyMode(characterId) {
    const mode = this.partyMode(characterId) === 'follow' ? 'wait' : 'follow';
    this.party[characterId] = mode;
    return mode;
  },

  // canJoinParty, partyJoinStatus and sanitizeParty live in map/mapTeams.js (the team rule).

  // Has this character finished every quest step? (questProgress is kept per character.)
  hasFinishedQuest(characterId) {
    return this.questProgress?.[characterId]?.completed === true;
  },

  // Is this quest step done? A step is done once the quest has moved past it (or the quest is complete).
  stepDone(characterId, stepId) {
    const steps = CHARACTER_QUESTS[characterId]?.steps || [];
    const index = steps.findIndex(step => step.id === stepId);
    const progress = this.questProgress?.[characterId];
    if (index < 0 || !progress) return false;
    return progress.completed === true || progress.currentStep > index;
  },

  // "Opal's part" is done: her first three steps (opal_3, the fraymotifs). Her quest goes on to opal_4 and opal_5.
  // Spires, walkers, guards and Tyson's unlock all mean this, not hasFinishedQuest('opal').
  opalPartDone() {
    return this.stepDone('opal', 'opal_3');
  },

  // Called when `characterId` stops being the player (story switch or TAB). Opal leaving after her part sets the flag.
  noteCharacterLeft(characterId) {
    if (characterId === 'opal' && this.opalPartDone()) this.lockOpal();
  },

  // Opal is left after her part: the flag is set and, if she was a party member, she drops out of the party (she stays where she is).
  lockOpal() {
    this.opalLeftAfterPart = true;
    this.leaveParty('opal');
  },

  // The step check for opal_4 (switched_away). Also settles old saves: after her part, Opal counts as left once someone
  // else is playing or Alexis has talked to her.
  settleOpalLeft() {
    if (!this.opalLeftAfterPart && this.opalPartDone() && (this.currentCharacter !== 'opal' || this.alexisMetOpalAfterQuest)) {
      this.lockOpal();
    }
    return this.opalLeftAfterPart === true;
  },

  // Opal cannot be played from the time she is left after her part until Alexis has talked to her (opal_5).
  opalWaitsForAlexis() {
    return this.opalLeftAfterPart === true && !this.alexisMetOpalAfterQuest;
  }
};
