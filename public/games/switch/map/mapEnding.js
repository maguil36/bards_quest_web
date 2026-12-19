import { TimeBreak } from './mapTimeBreak.js';

// Path of the complete-ending video, relative to public/games/switch/.
// Put the file at public/games/switch/assets/ending/ending.mp4.
export const ENDING_VIDEO_SRC = 'assets/ending/ending.mp4';
// Reaching this comic page (read/2/1) unlocks the complete ending.
export const COMPLETE_ENDING_PAGE = { chapter: 2, page: 1 };
const ENDING_FALLBACK_TEXT = 'Thanks for playing Bards Quest.';
const ENDING_VIDEO_TIMEOUT_MS = 15000;
const READER_VISITED_KEY = 'progress:visited-series-1';
const READER_PROGRESS_KEY = 'progress:series-1';

// True if the comic reader has opened chapter/page. Reads the visit log the
// reader writes (public/js/reader.js), with a fallback to the saved reader
// position for saves made before visits were logged.
function hasVisitedReaderPage(chapter, page) {
    try {
        const visited = JSON.parse(localStorage.getItem(READER_VISITED_KEY) || '[]');
        if (Array.isArray(visited) && visited.includes(`${chapter}/${page}`)) return true;
    } catch (_) {}
    try {
        const p = JSON.parse(localStorage.getItem(READER_PROGRESS_KEY) || 'null');
        if (p && (Number(p.chapter) > chapter || (Number(p.chapter) === chapter && Number(p.page) >= page))) return true;
    } catch (_) {}
    return false;
}

export class EndingManager {
    constructor(game) {
        this.game = game;
        this.timeBreak = null;
    }

    triggerGlitchEnding() {
        if (this.game.questLogic) {
            this.game.questLogic.autoCompleteHistoricalActions('victor');

            if (this.game.updateQuestUI) {
                this.game.updateQuestUI();
            }
        }

        const victorChar = CHARACTERS['victor'];
        if (victorChar && this.game.gameState.currentCharacter !== 'victor') {
            this.game.gameState.currentCharacter = 'victor';
            this.game.gameState.unlockCharacter('victor');

            const savedPos = this.game.gameState.characterPositions['victor'];
            if (savedPos) {
                this.game.player.x = savedPos.x;
                this.game.player.y = savedPos.y;
            }

            this.game.updateCharacterUI();
            this.game.applyCharacterTheme(victorChar);

            setTimeout(() => {
                this.startEndingSequence();
            }, 500);
        } else {
            this.startEndingSequence();
        }
    }

    // 'complete' if the reader has been on read/2/1, otherwise 'incomplete'.
    checkEndingType() {
        const { chapter, page } = COMPLETE_ENDING_PAGE;
        return hasVisitedReaderPage(chapter, page) ? 'complete' : 'incomplete';
    }

    startEndingSequence() {
        if (this.checkEndingType() === 'complete') {
            this.playCompleteEnding();
        } else {
            this.startGlitchSequence();
            this.showEndCard();
        }
    }

    // Called by battleController on defeat. Uses the incomplete (Victor swap) ending screen.
    triggerFailureEnding() {
        if (this.game.isGlitching) return;
        this.startGlitchSequence();
        this.showEndCard();
    }

    // Full-screen video with Skip. Falls back to a text card if the video
    // cannot load, errors, or does not start within the timeout.
    playCompleteEnding() {
        this.game.isGameRunning = false;
        if (this.game.audioManager && typeof this.game.audioManager.stopMusic === 'function') {
            this.game.audioManager.stopMusic();
        }

        const overlay = document.createElement('div');
        overlay.id = 'endingOverlay';
        overlay.className = 'sw-ending';

        const video = document.createElement('video');
        video.src = ENDING_VIDEO_SRC;
        video.playsInline = true;
        video.preload = 'auto';
                overlay.appendChild(video);

        const skip = document.createElement('button');
        skip.textContent = 'Skip';
        skip.className = 'sw-button sw-ending-skip';
        overlay.appendChild(skip);

        (document.getElementById('gameStage') || document.body).appendChild(overlay);

        let finished = false;
        let started = false;
        let startTimer = null;
        const finish = (fallbackText) => {
            if (finished) return;
            finished = true;
            clearTimeout(startTimer);
            video.pause();
            video.removeAttribute('src');
            video.load();
            overlay.replaceChildren();
            if (fallbackText) {
                const cardEl = document.createElement('div');
                cardEl.className = 'sw-ending-card';
                const title = document.createElement('div');
                title.className = 'sw-title';
                title.textContent = 'The End';
                const p = document.createElement('p');
                p.textContent = fallbackText;
                cardEl.append(title, p);
                overlay.appendChild(cardEl);
            }
            this.showEndCard();
        };

        skip.addEventListener('click', () => finish());
        video.addEventListener('playing', () => { started = true; });
        video.addEventListener('ended', () => finish());
        video.addEventListener('error', () => finish(ENDING_FALLBACK_TEXT));
        startTimer = setTimeout(() => {
            if (!started) finish(ENDING_FALLBACK_TEXT);
        }, ENDING_VIDEO_TIMEOUT_MS);

        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                // Autoplay with sound was blocked: retry muted.
                video.muted = true;
                video.play().catch(() => finish(ENDING_FALLBACK_TEXT));
            });
        }
    }

    // Bottom-centre "Start again" button shown on every ending screen: it wipes the switch save (restartGame).
    showEndCard() {
        if (document.getElementById('endingCard')) return;
        const card = document.createElement('div');
        card.id = 'endingCard';
        card.className = 'sw-ending-endcard';

        const btn = document.createElement('button');
        btn.className = 'sw-button';
        btn.textContent = 'Start again';
        btn.addEventListener('click', () => this.restartGame());
        card.appendChild(btn);

        (document.getElementById('gameStage') || document.body).appendChild(card);
    }

    // Clears only the switch game save. The comic reader's progress is kept.
    restartGame() {
        const gs = this.game.gameState;
        this.game.isGameRunning = false;
        gs?.reset?.();
        gs?.wipeSave?.(); // back to the spawn: nothing saves again before the reload
        window.location.reload();
    }

    startGlitchSequence() {
        this.game.isGameRunning = false;
        this.game.isGlitching = true;

        // No looped music in the break: the background track stops, and TimeBreak plays the static
        // (audio/victor.mp3) from the break's start to the snap's impact (map/mapTimeBreakCycle.js).
        if (this.game.audioManager && typeof this.game.audioManager.stopMusic === 'function') {
            this.game.audioManager.stopMusic();
        }

        // The old #glitchOverlay stays hidden; the canvas filters and animation of the old effect are cleared.
        if (this.game.glitchOverlay) this.game.glitchOverlay.style.display = 'none';
        if (this.game.canvas) {
            this.game.canvas.style.animation = '';
            this.game.canvas.style.filter = '';
        }

        this.timeBreak = new TimeBreak(this.game);
        this.timeBreak.start();
    }

    // A time break: a switch to Victor before the end, or a story item taken by someone it is not meant for
    // (map/mapFloorItems.js). Nothing is saved from here on, so the scrambled moments never reach the save.
    startTimeBreak(reason) {
        const game = this.game;
        if (game.isGlitching) return;
        this.reason = reason;
        const gs = game.gameState;
        // A time break forces a restart: the save is wiped now, so even a reload starts a new game, and nothing
        // saves again (the break scrambles positions).
        gs.wipeSave?.();
        gs.save = () => {};
        game.saveMapState = () => {};
        const menu = document.getElementById('interactionMenu');
        if (menu) menu.style.display = 'none';
        game.closeDialogue?.();
        game.showingDialogue = false;
        game.transition = null;
        game.floorBanner = null;
        this.startGlitchSequence();
        this.showEndCard();
    }
}
