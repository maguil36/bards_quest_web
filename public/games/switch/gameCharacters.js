// gameCharacters.js: characters methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { SPAWN_FACING } from './map/mapData.js';
import { CHARACTER_ASPECTS } from './constants.js';
import { CHARACTERS } from './map/mapCharacters.js';
import { separateAfterSwitch } from './map/mapOverlap.js';
import { clearTrail } from './map/mapLine.js';
import { ensureOpalReachable } from './map/mapOpalLock.js';

export const gameCharactersMethods = {

    getUnlockRequirementMessage(characterId) {
        return this.mapQuests.getUnlockRequirementMessage(characterId);
    },

    switchToCharacter(characterId) {
        if (!this.gameState.canSwitchToCharacter(characterId)) return false;
        if (!CHARACTERS[characterId]) return false;

        // Victor is the final character. For now switching to him always breaks time (startFinalEnding), even with
        // every interaction done. Mid-dialogue it waits until the dialogue has closed. (Planned: once the reader
        // has passed a set story page, Victor becomes playable for the rest of the game.)
        if (CHARACTERS[characterId].isFinalCharacter) {
            if (this.showingDialogue) this.endingPending = true;
            else this.startFinalEnding();
            return false;
        }

        const oldCharId = this.gameState.currentCharacter;

        // Save current player position before switching, and where each party member stands right now
        // (followers only persist their position about once a second).
        this.gameState.characterPositions[oldCharId] = {
            x: this.player.x,
            y: this.player.y
        };
        for (const npc of this.npcs) {
            if (npc.position && this.gameState.isInParty(npc.id)) {
                this.gameState.characterPositions[npc.id] = { x: npc.position.x, y: npc.position.y };
            }
        }

        // Switch the character in game state
        if (this.gameState.switchCharacter(characterId)) {
            const newChar = this.gameState.getCurrentCharacter();
            this.gameState.noteCharacterLeft(oldCharId);

            // The new player is never also a party member. Members who are not on a team with the new
            // player leave the party and stay where they are.
            this.gameState.leaveParty(characterId);
            const left = this.gameState.sanitizeParty();

            if (!this.gameState.characterSwitches) {
                this.gameState.characterSwitches = {};
            }
            if (!this.gameState.characterSwitches[oldCharId]) {
                this.gameState.characterSwitches[oldCharId] = 0;
            }
            this.gameState.characterSwitches[oldCharId]++;
            this.gameState.characterSwitches[characterId] = true;

            if (!this.gameState.playedCharacters) {
                this.gameState.playedCharacters = new Set();
            }
            this.gameState.playedCharacters.add(characterId);

            // Rebuild NPCs list: remove new character, add old character
            this.npcs = NPCS.filter(npc => npc.id !== characterId).map(npc => ({
                ...npc,
                animationFrame: 0,
                animationTimer: 0,
                direction: SPAWN_FACING[npc.id] || 'down'
            }));

            // Update NPC positions from saved state
            for (const npc of this.npcs) {
                const saved = this.gameState.characterPositions[npc.id];
                if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
                    npc.position = { x: saved.x, y: saved.y };
                }
            }

            // Ensure every NPC has a sprite — copy from sprites.characters if not already in sprites.npcs
            if (this.sprites) {
                if (!this.sprites.npcs) this.sprites.npcs = {};
                for (const npc of this.npcs) {
                    if (!this.sprites.npcs[npc.id] && this.sprites.characters && this.sprites.characters[npc.id]) {
                        this.sprites.npcs[npc.id] = this.sprites.characters[npc.id];
                    }
                }
            }

            // Update dialogue manager NPCs reference
            if (this.dialogueManager) this.dialogueManager.npcs = this.npcs;

            // Update player position to new character's saved position
            const savedPos = this.gameState.characterPositions[characterId] || CHARACTERS[characterId]?.position;
            if (savedPos) {
                this.player.x = savedPos.x;
                this.player.y = savedPos.y;
            }
            clearTrail(this);
            // The character you left stays where you stood; if that overlaps the new player (they were following right
            // beside you), it steps to the nearest free tile (map/mapOverlap.js).
            separateAfterSwitch(this, oldCharId);

            if (left.length) {
                const names = left.map(id => CHARACTERS[id]?.name || id).join(' and ');
                this.showFloatingText?.(this.player.x, this.player.y - 40, `${names} stay${left.length === 1 ? 's' : ''} behind`, '#c8a070');
            }

            // Opal was just locked (if she was left after her part): she must stay reachable for Alexis (map/mapOpalLock.js).
            if (ensureOpalReachable(this)) this.gameState.save();

            // Update UI and theme
            this.updateCharacterUI();
            this.applyCharacterTheme(newChar);

            // Switch music
            this.audioManager.playCharacterMusic(characterId);

            // Unlock the character for future switches
            this.gameState.unlockCharacter(characterId);

            // Check quest progress for all characters after switch completes
            if (this.questLogic) {
                this.questLogic.autoCompleteAllQuests();
            }

            this.gameState.save();

            return true;
        }

        return false;
    },

    // A switch to Victor. For now it always breaks time (startTimeBreak), whatever is done. The old ending path
    // (triggerGlitchEnding: the complete-ending video or the incomplete ending) is kept for the planned Victor
    // unlock but nothing calls it from here.
    startFinalEnding() {
        this.endingPending = false;
        this.startTimeBreak('victor');
    },

    triggerGlitchEnding() {
        this.endingManager.triggerGlitchEnding();
    },

    // Time breaks (map/mapEnding.js startTimeBreak): a switch to Victor too early, or a story item taken by
    // someone it is not meant for (map/mapFloorItems.js). Nothing is saved from here on.
    startTimeBreak(reason) {
        this.endingPending = false;
        this.endingManager.startTimeBreak(reason);
    },

    updateCharacterUI() {
        const currentChar = this.gameState.getCurrentCharacter();
        if (this.characterName) this.characterName.textContent = currentChar.name;

        // Update all UI elements to reflect new character
        this.updateInventoryUI();
        this.updateQuestUI();
        this.updateAlchemizerButton();

        // Also refresh settings panel values if open
        const settingsModal = document.getElementById('settingsModal');
        if (settingsModal && settingsModal.style.display === 'block') {
            this.updateSettingsPanel();
        }

        // And the Character Stats window, if it is open.
        const statsModal = document.getElementById('characterStatsModal');
        if (statsModal && statsModal.style.display === 'block' && this.characterStatsUI &&
            typeof this.characterStatsUI.updateStatsModal === 'function') {
            this.characterStatsUI.updateStatsModal();
        }
    },

    applyCharacterTheme(character) {
        // Check user's theme preference from localStorage
        const themeKey = 'mspa:theme';
        let userTheme = null;
        try {
            userTheme = localStorage.getItem(themeKey);
        } catch (e) {
            // localStorage not available or access denied; fall back to default behavior
        }

        // Only request a theme change from the parent if user has selected "Default" or has no preference
        // If user selected a specific theme (e.g. 'space', 'breath', etc.), respect that choice
        if (!userTheme || userTheme === 'default') {
            const theme = (character && character.id && CHARACTER_ASPECTS[character.id])
                ? CHARACTER_ASPECTS[character.id]
                : 'space';

            // Instead of changing the embed's own theme, ask the parent page to change its theme via postMessage.
            // Parent pages can listen for message.type === 'GAME_THEME_CHANGE' to apply the theme change.
            try {
                window.parent.postMessage({
                    type: 'GAME_THEME_CHANGE',
                    theme: theme
                }, '*');
            } catch (e) {
                // If we can't communicate with parent, that's okay — just fail silently.
            }
        }
        // If the user has a specific theme preference, do not override it here.

        // Always drive UI accent directly from the current character color inside the iframe/game UI
        if (character && character.color) {
            document.documentElement.style.setProperty('--accent', character.color);
        }
    },

    transitionToTheme(newTheme) {
        const overlay = document.getElementById('themeTransitionOverlay');
        if (!overlay) {
            // Fallback: just change theme instantly if overlay doesn't exist
            document.documentElement.setAttribute('data-theme', newTheme);
            return;
        }

        // Ensure overlay has necessary base styles for transition
        // (expected CSS: overlay positioned over the viewport, transitions opacity over 2s)
        overlay.setAttribute('data-overlay-theme', newTheme);

        // Kick off a crossfade:
        //  - Add 'transitioning' class to fade the overlay in (0 -> 1 opacity) over ~1s
        //  - At the halfway point (1s), swap the document theme so the new theme is revealed
        //  - Then remove 'transitioning' after the full 2s to fade the overlay out
        overlay.classList.add('transitioning');

        // After 1 second (halfway through the 2s transition), change the actual theme
        setTimeout(() => {
            document.documentElement.setAttribute('data-theme', newTheme);
        }, 1000);

        // After 2 seconds (full transition), fade out and clean up
        setTimeout(() => {
            overlay.classList.remove('transitioning');
            // Cleanup attribute to keep DOM tidy (optional)
            overlay.removeAttribute('data-overlay-theme');
        }, 2000);
    }
};
