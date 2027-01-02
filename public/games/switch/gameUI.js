// gameUI.js: uI methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
import { fill, TOUCH } from './gameKeys.js';
import { itemName } from './map/mapItems.js';

export const gameUIMethods = {
    // Longer lifetimes (messages that must be read) fade slower and drift less.
    showFloatingText(x, y, text, color, lifetime = 60) {
        const long = lifetime > 60;
        const floatingText = {
            x: x,
            y: y,
            text: text,
            color: color,
            alpha: 1.0,
            lifetime: lifetime,
            fade: long ? 0.5 / lifetime : 0.016,
            rise: long ? 0.2 : 1
        };

        if (!this.floatingTexts) this.floatingTexts = [];
        this.floatingTexts.push(floatingText);
    },

    // True while something else owns the screen (dialogue, battle, puzzle, minigame, modal, prompt, ending). The
    // settings gear and the floor label / grist HUD are hidden then, and shown again afterwards.
    chromeHidden() {
        const open = (id) => { const e = document.getElementById(id); return !!e && e.style.display === 'block'; };
        return !!(this.showingDialogue || this.inCombat || this.inMiniGame || this.logicPuzzle?.active ||
            this.miniGame?.active || this.isGlitching || this.isGameRunning === false ||
            document.getElementById('endingOverlay') || document.getElementById('endingCard') ||
            ['settingsModal', 'characterStatsModal', 'questLogModal', 'alchemizerModal', 'combatUI'].some(open));
    },

    syncChrome() {
        const hidden = this.chromeHidden();
        if (hidden !== this._chromeHidden) {
            this._chromeHidden = hidden;
            document.body.classList.toggle('sw-chrome-hidden', hidden);
        }
        this.syncTouchWindow();
        return hidden;
    },

    // On a touch screen the pages with small text get a bigger stage (stageFit.js) and the buttons under them make room.
    syncTouchWindow() {
        if (!TOUCH) return;
        const open = (id) => { const e = document.getElementById(id); return !!e && e.style.display === 'block'; };
        const page = ['characterStatsModal', 'questLogModal', 'alchemizerModal'].find(open) ||
            (this.menuView === 'controls' || this.menuView === 'settings' ? this.menuView : '');
        if (page === (this._touchWindow || '')) return;
        this._touchWindow = page;
        const root = document.documentElement;
        root.classList.toggle('sw-window', !!page);
        root.classList.toggle('sw-settings', page === 'settings');
        // Every window starts at its top left corner.
        document.getElementById('gameContainer').scrollTo(0, 0);
        window.swFitStage();
    },

    updateSettingsPanel() {
        if (this.characterStatsUI) {
            this.characterStatsUI.updateStatsModal();
        }
    },

    // The HUD button is only offered while Isabela plays (G does the same thing).
    updateAlchemizerButton() {
        const btn = document.getElementById('alchemizerButton');
        if (btn) btn.hidden = this.gameState.getCurrentCharacter().id !== 'isabela';
    },

    updateInventoryUI() {
        const itemsEl = document.getElementById('inventoryItems');
        if (!itemsEl) return;

        const currentChar = this.gameState.getCurrentCharacter();
        const inventory = this.gameState.inventory[currentChar.id] || [];
        const capacity = this.gameState.inventoryCapacity[currentChar.id] || 5;

        const rows = inventory.length === 0
            ? '<div>Empty</div>'
            : inventory.map(item => `<div>• ${itemName(item)}</div>`).join('');
        const html = `${rows}<div class="hud-slots">${inventory.length}/${capacity} slots</div>`;

        // This runs every frame, so the DOM is only rewritten when the list changed.
        if (html === this._inventoryHtml && itemsEl === this._inventoryEl) return;
        this._inventoryHtml = html;
        this._inventoryEl = itemsEl;
        itemsEl.innerHTML = html;
    },

    updateQuestUI() {
        this.mapQuests.updateQuestUI();
    },

    renderMenu() {
        const npc = this.dialogueManager.getCurrentNPC();
        const options = this.dialogueManager.menuOptions;
        const selectedIdx = this.dialogueManager.selectedMenuOption;

        const interactionMenu = document.getElementById('interactionMenu');
        const interactionMenuContent = document.getElementById('interactionMenuContent');

        if (!npc || !options || !interactionMenu || !interactionMenuContent) {
            return;
        }

        let menuHTML = '';

        options.forEach((option, idx) => {
            const cls = ['menu-option'];
            if (idx === selectedIdx) cls.push('is-selected');
            if (!option.enabled) cls.push('is-disabled');
            menuHTML += `<div data-option-idx="${idx}" data-option-id="${option.id}" data-enabled="${option.enabled}" class="${cls.join(' ')}">${option.label}</div>`;
        });

        menuHTML += `<div class="menu-hint">${fill('{up}')}/${fill('{down}')} MOVE &middot; ${fill('{interact}')} PICK</div>`;

        // Rebuild only when something changed. The loop calls this every frame, and replacing the nodes under the
        // pointer would swallow real mouse clicks (mousedown and mouseup would land on different elements).
        const changed = interactionMenuContent.dataset.html !== menuHTML;
        if (changed) {
            interactionMenuContent.innerHTML = menuHTML;
            interactionMenuContent.dataset.html = menuHTML;
        }

        // Beside the NPC, but always inside the stage.
        const screenX = npc.position.x - this.camera.x;
        const screenY = npc.position.y - this.camera.y;
        interactionMenu.style.display = 'block';
        const mw = interactionMenu.offsetWidth || 180;
        const mh = interactionMenu.offsetHeight || 120;
        let menuX = screenX + 40;
        if (menuX + mw > this.canvas.width - 8) menuX = screenX - mw - 8;
        const menuY = Math.max(8, Math.min(screenY - 8, this.canvas.height - mh - 8));
        interactionMenu.style.left = `${Math.max(8, menuX)}px`;
        interactionMenu.style.top = `${menuY}px`;
        interactionMenu.style.display = 'block';

        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'none';
        }

        if (changed) this.attachMenuEventListeners();
    },

    attachMenuEventListeners() {
        const interactionMenuContent = document.getElementById('interactionMenuContent');
        if (!interactionMenuContent) return;

        const menuOptions = interactionMenuContent.querySelectorAll('.menu-option');

        menuOptions.forEach((optionElement, idx) => {
            const isEnabled = optionElement.getAttribute('data-enabled') === 'true';

            if (isEnabled) {
                optionElement.addEventListener('mouseenter', () => {
                    this.dialogueManager.selectedMenuOption = idx;
                    this.renderMenu();
                });

                optionElement.addEventListener('click', () => {
                    this.dialogueManager.selectedMenuOption = idx;
                    this.confirmInteractionMenu();
                });
            }
        });
    },

    // Runs the selected interaction-menu option. SPACE and a mouse click both come here, so a click that ends the
    // conversation (Stop talking to them, a refused switch...) also ends it in the dialogue orchestrator, which puts
    // the game back in map mode. Closing only the UI left the game in dialogue mode: no movement, no menu.
    confirmInteractionMenu() {
        const dialogue = this.gameOrchestrator.dialogueOrchestrator;
        dialogue.confirmMenuSelection();
        if (!this.dialogueManager.showingMenu && !this.dialogueManager.isActive) {
            dialogue.endDialogue();
        } else if (this.dialogueManager.isActive && !this.dialogueManager.showingMenu) {
            this.showDialogueUI();
        }
    }
};
