// gameMenus.js: the menus of SwitchGame: SETTINGS (the gear, Esc on play), CONTROLS, STATS and QUESTS. Mixed into
// SwitchGame.prototype by game.js; `this` is the game. The panels are shared (public/games/shared/); the stats and quest
// windows are the Switch game's own (index.html).
// State: this.menuView is null (play), 'settings', 'controls', 'stats' or 'quests'. this.menuFrom is where Back leads:
// 'play' or 'settings'. While the RESET question is open (settingsPanel.view 'confirm') the keys C, E and Q do nothing.
import { createSettingsPanel } from '../shared/settingsPanel.js';
import { createControlsPanel } from '../shared/controlsPanel.js';
import { fullscreen } from '../shared/fullscreen.js';
import { keys, CONTROLS, CONTROL_GROUPS, TRICKS, TOUCH, TOUCH_CONTROLS, TOUCH_TRICKS, capture, fill } from './gameKeys.js';

const PAGE_KEYS = { KeyC: 'controls', KeyE: 'stats', KeyQ: 'quests' };
const PAGE_BUTTON = { controls: 'btn-controls', stats: 'btn-stats', quests: 'btn-quests' };
const MOVE_KEYS = {
    ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 }
};
const OK_KEYS = ['Space', 'Enter', 'NumpadEnter'];

// Keeps a key from the game under the menu.
function keep(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
}

export const gameMenuMethods = {
    // Called from setupEventListeners (game init): builds the panels in #settingsModal and wires the menu keys.
    setupMenus() {
        this.menuView = null;
        this.menuFrom = 'play';
        const center = document.getElementById('settingsCenter');
        const am = () => this.audioManager;

        this.settingsPanel = createSettingsPanel(center, {
            keyText: (id) => (!TOUCH && keys.keysOf(id)[0] ? keys.codeLabel(keys.keysOf(id)[0]) : ''),
            fullscreen,
            music: { get: () => am().getVolume(), set: (v) => am().setVolume(v), preview() {} },
            sfx: { get: () => am().getSfxVolume(), set: (v) => am().setSfxVolume(v), preview: () => am().previewSfx() },
            onResume: () => this.closeMenu(),
            onPage: (name) => this.showMenuPage(name, 'settings'),
            resetText: 'This erases your progress and starts the game over. Your controls and volume stay as they are.',
            onReset: () => this.resetGame()
        });
        this.controlsPanel = createControlsPanel(center, {
            controls: TOUCH ? TOUCH_CONTROLS : CONTROLS,
            groups: CONTROL_GROUPS,
            tricks: TOUCH ? TOUCH_TRICKS : TRICKS,
            bindings: keys,
            capture,
            pad: false,
            onBack: () => this.menuBack()
        });

        // A rebinding: held keys are forgotten (their keyups may map to other keys now) and the prompts are redrawn.
        keys.onBindings(() => {
            this.clearHeldKeys();
            this.refreshKeyPrompts();
        });
        this.refreshKeyPrompts();

        // The first key or click anywhere starts the music. Capture phase: buttons and open lists keep theirs to themselves.
        for (const type of ['keydown', 'click']) window.addEventListener(type, () => this.unlockAudio(), true);

        // Capture phase on window: this runs after the key translation (gameKeys.js) and before the game's own listeners.
        window.addEventListener('keydown', (e) => this.onMenuKey(e), true);
        // On play the page keys are heard last, so what is open over the map (the axe list, the Alchemizer) takes them first.
        document.addEventListener('keydown', (e) => { if (!this.menuView) this.onPlayPageKey(e); });

        const gear = document.getElementById('settingsButton');
        if (gear) gear.addEventListener('click', () => this.openSettings());
        // A click on the scrim (outside the panels) is one step back, but not the click that cancels a waiting key capture.
        let capturing = false;
        center.addEventListener('pointerdown', () => { capturing = this.controlsPanel.capturing(); }, true);
        center.addEventListener('click', (e) => {
            if (!capturing && !e.target.closest('.gs-panel')) this.menuBack();
        });

        const statsClose = document.getElementById('statsModalClose');
        if (statsClose) statsClose.addEventListener('click', () => this.menuBack());
        const questClose = document.getElementById('questLogModalClose');
        if (questClose) questClose.addEventListener('click', () => this.menuBack());
    },

    // The one key listener of the open menu.
    onMenuKey(e) {
        const view = this.menuView;
        if (!view || this.controlsPanel.capturing()) return;
        // Meta, Alt and Ctrl chords, and the debug toggle, are not the menus'. Ctrl may still be held from running, so the
        // page keys and Esc work with it.
        if (e.metaKey || e.altKey || e.code === 'Backquote') return;
        if (e.ctrlKey && e.code !== 'Escape' && !PAGE_KEYS[e.code]) return;
        if (view === 'stats') this.onStatsKey(e);
        else if (view === 'quests') this.onQuestsKey(e);
        else this.onPanelKey(e);
        // A strife under Stats or Quests gets no keys. (A focused sylladex slot listens for Space and Enter itself.)
        if (this.inCombat && !e.target.closest?.('[tabindex="0"]')) e.stopImmediatePropagation();
    },

    // Settings and the Controls page (and the reset question): arrows move, Space and Enter press, Esc goes back. Every key
    // is kept from the game under the menu.
    onPanelKey(e) {
        const code = e.code;
        const asking = this.settingsPanel.view === 'confirm';
        if (e.key === 'Escape') {
            keep(e);
            if (!e.repeat) this.menuBack();
            return;
        }
        if (PAGE_KEYS[code] && !asking) {
            keep(e);
            if (!e.repeat) {
                // Its own key again goes back; another page's key goes straight to that page (menuBack keeps where Back leads).
                if (PAGE_KEYS[code] === this.menuView) this.menuBack();
                else this.showMenuPage(PAGE_KEYS[code], 'settings');
            }
            return;
        }
        const nav = this.menuView === 'controls' ? this.controlsPanel.nav : this.settingsPanel.nav;
        const dir = MOVE_KEYS[code];
        if (dir) {
            // A trusted Left or Right on a focused slider is the browser's (the slider moves itself).
            const onSlider = document.activeElement?.type === 'range';
            if (e.isTrusted && onSlider && dir.y === 0) {
                e.stopImmediatePropagation();
                return;
            }
            keep(e);
            nav.move(dir);
            return;
        }
        if (OK_KEYS.includes(code)) {
            // A trusted Space or Enter on a button is the browser's click; any other press is OK on the focused target.
            const onButton = ['BUTTON', 'INPUT'].includes(document.activeElement?.tagName);
            if (e.isTrusted && onButton) {
                e.stopImmediatePropagation();
                return;
            }
            keep(e);
            if (!e.repeat) nav.ok();
            return;
        }
        keep(e);
    },

    // The Stats window: Esc or E goes back, Q and C go to those pages, the rest is the window's own (handleStatsKey).
    onStatsKey(e) {
        if (e.key === 'Escape' && window.SylladexGuide?.escape?.()) {
            keep(e);
            return;
        }
        if (e.code === 'Escape' || e.code === 'KeyE') {
            keep(e);
            if (!e.repeat) this.menuBack();
            return;
        }
        if (PAGE_KEYS[e.code]) {
            keep(e);
            if (!e.repeat) this.showMenuPage(PAGE_KEYS[e.code], 'play');
            return;
        }
        this.characterStatsUI?.handleStatsKey?.(e);
    },

    // The Quest Log: Esc or Q goes back, E and C go to those pages.
    onQuestsKey(e) {
        if (e.code === 'Escape' || e.code === 'KeyQ') {
            keep(e);
            if (!e.repeat) this.menuBack();
            return;
        }
        if (e.code === 'KeyE' || e.code === 'KeyC') {
            keep(e);
            if (!e.repeat) this.showMenuPage(PAGE_KEYS[e.code], 'play');
        }
    },

    // C, E or Q on play (a strife too), but not in a dialogue or over the Alchemizer. Ctrl may be held: it is a run key.
    onPlayPageKey(e) {
        const page = PAGE_KEYS[e.code];
        if (!page || e.repeat || e.metaKey || e.altKey) return;
        if (this.showingDialogue || this.alchemizerUI?.isOpen()) return;
        e.preventDefault();
        this.showMenuPage(page, 'play');
    },

    // Shows one page. `from` is where its Back leads ('play' or 'settings'); a page opened over another page keeps the
    // Back it had, so C, E and Q go straight from page to page.
    showMenuPage(name, from) {
        const onPage = this.menuView === 'controls' || this.menuView === 'stats' || this.menuView === 'quests';
        if (!onPage) this.menuFrom = from;
        this.menuView = name;
        this.hideMenuWindows();
        if (name === 'stats') this.showStatsWindow();
        else if (name === 'quests') this.showQuestsWindow();
        else {
            this.showMenuHost();
            this.controlsPanel.open(false, this.menuFrom === 'settings');
        }
    },

    // Opens SETTINGS from play (the gear, Esc). Also used by Back from a page opened from SETTINGS, with the focus on its button.
    openSettings(focus = 'resume') {
        if (!this.menuView) this.menuFrom = 'play';
        this.menuView = 'settings';
        this.hideMenuWindows();
        this.showMenuHost();
        this.updateSettingsPanel();
        this.settingsPanel.open(focus);
    },

    // Back: the reset question goes back to SETTINGS; SETTINGS resumes play; a page goes back to where it was opened from.
    menuBack() {
        if (this.settingsPanel.view === 'confirm') {
            this.settingsPanel.cancelAsk();
            this.menuView = 'settings';
            return;
        }
        const view = this.menuView;
        if (!view || view === 'settings') {
            this.closeMenu();
            return;
        }
        if (this.menuFrom === 'settings') this.openSettings(PAGE_BUTTON[view]);
        else this.closeMenu();
    },

    // Play goes on.
    closeMenu() {
        this.menuView = null;
        this.hideMenuWindows();
    },

    hideMenuWindows() {
        this.settingsPanel?.close();
        this.controlsPanel?.close();
        const host = document.getElementById('settingsModal');
        if (host) host.style.display = 'none';
        for (const id of ['characterStatsModal', 'questLogModal']) {
            const win = document.getElementById(id);
            if (win) {
                win.style.display = 'none';
                win.classList.remove('show');
            }
        }
    },

    showMenuHost() {
        const host = document.getElementById('settingsModal');
        if (host) host.style.display = 'block';
    },

    showStatsWindow() {
        // Each open starts on the character you play now (party browsing resets) and on the area last used.
        this.characterStatsUI?.resetStatsView?.();
        this.characterStatsUI?.updateStatsModal?.();
        const win = document.getElementById('characterStatsModal');
        if (win) {
            win.style.display = 'block';
            win.classList.add('show');
        }
        // After the window is shown, so the right panel starts at the top.
        const info = document.getElementById('statsInfoSection');
        if (info) info.scrollTop = 0;
    },

    showQuestsWindow() {
        if (this.questLogUI && typeof this.questLogUI.updateQuestLog === 'function') {
            this.questLogUI.updateQuestLog();
        }
        const win = document.getElementById('questLogModal');
        if (win) {
            win.style.display = 'block';
            win.classList.add('show');
        }
    },

    // The reset question's Reset: erases the save and reloads. The volume and the controls stay (switchAudioSettings and
    // switchControls are not removed).
    resetGame() {
        this.isGameRunning = false;
        this.gameState?.reset?.();
        this.gameState?.wipeSave?.(); // back to the spawn: nothing saves again before the reload
        window.location.reload();
    },

    // The key names that the prompts and buttons show: the dialogue prompt, the Alchemizer button and the settings buttons.
    refreshKeyPrompts() {
        const prompt = document.getElementById('dialoguePrompt');
        if (prompt) prompt.textContent = fill('{interact}');
        const alch = document.getElementById('alchemizerButton');
        if (alch) alch.textContent = fill('Alchemizer ({alchemy})');
        this.settingsPanel?.relabel();
    }
};
