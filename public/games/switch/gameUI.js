// gameUI.js: uI methods of SwitchGame. Mixed into SwitchGame.prototype by game.js; `this` is the game.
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

    updateSettingsPanel() {
        if (this.characterStatsUI) {
            this.characterStatsUI.updateStatsModal();
        }

        if (this.questUI) {
            this.questUI.updateQuestDisplay();
        }
    },

    updateInventoryUI() {
        const itemsEl = document.getElementById('inventoryItems');
        if (!itemsEl) return;

        const currentChar = this.gameState.getCurrentCharacter();
        const inventory = this.gameState.inventory[currentChar.id] || [];
        const capacity = this.gameState.inventoryCapacity[currentChar.id] || 5;

        if (inventory.length === 0) {
            itemsEl.innerHTML = '<div>Empty</div>';
        } else {
            itemsEl.innerHTML = inventory.map(item => `<div>• ${itemName(item)}</div>`).join('');
        }
        itemsEl.innerHTML += `<div style="margin-top: 4px; font-size: 12px; color: var(--muted);">${inventory.length}/${capacity} slots</div>`;
    },

    updateQuestUI() {
        this.mapQuests.updateQuestUI();
    },

    updateFloatingTexts() {
        if (!this.floatingTexts) return;

        this.floatingTexts = this.floatingTexts.filter(text => {
            text.y -= 1;
            text.alpha -= 0.016;
            text.lifetime--;
            return text.lifetime > 0 && text.alpha > 0;
        });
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
            const isSelected = idx === selectedIdx;
            const isEnabled = option.enabled;
            const cursor = isSelected ? '> ' : '  ';
            const color = !isEnabled ? '#555' : (isSelected ? '#fff' : '#aaa');
            const weight = isSelected ? 'bold' : 'normal';
            const cursorStyle = isEnabled ? 'pointer' : 'default';

            menuHTML += `<div
                data-option-idx="${idx}"
                data-option-id="${option.id}"
                data-enabled="${isEnabled}"
                style="color: ${color}; font-weight: ${weight}; opacity: ${isEnabled ? 1 : 0.5}; cursor: ${cursorStyle};"
                class="menu-option">${cursor}${option.label}</div>`;
        });

        menuHTML += '<div class="menu-hint">↑↓ SPACE</div>';

        interactionMenuContent.innerHTML = menuHTML;

        const screenX = npc.position.x - this.camera.x;
        const screenY = npc.position.y - this.camera.y;

        const menuX = screenX + 16;
        const menuY = screenY + 40;

        interactionMenu.style.left = `${menuX}px`;
        interactionMenu.style.top = `${menuY}px`;
        interactionMenu.style.display = 'block';

        if (this.dialogueBox) {
            this.dialogueBox.style.display = 'none';
        }

        this.attachMenuEventListeners();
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
                    const optionId = optionElement.getAttribute('data-option-id');
                    this.dialogueManager.selectMenuOption(optionId);

                    const interactionMenu = document.getElementById('interactionMenu');
                    if (interactionMenu) {
                        interactionMenu.style.display = 'none';
                    }

                    if (!this.dialogueManager.showingMenu && !this.dialogueManager.isActive) {
                        this.closeDialogue();
                    } else if (this.dialogueManager.isActive && !this.dialogueManager.showingMenu) {
                        this.showDialogueUI();
                    }
                });
            }
        });
    }
};
