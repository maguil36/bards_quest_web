class DialoguePortraitManager {
    constructor(game) {
        this.game = game;
        this.playerPortraitContainer = null;
        this.npcPortraitContainer = null;
        this.playerImage = null;
        this.npcImage = null;
        this.currentPlayerCharacter = null;
        this.currentNPCCharacter = null;
        this.animationInterval = null;
        this.isPlayerVisible = false;
        this.isNPCVisible = false;
        this.isEncounterDialogue = false;
        
        this.initializePortraitContainers();
    }

    // Portraits live inside #gameStage (so they scale with the canvas) and are shown by toggling .is-shown.
    // Their size and position come from css/switch-dialogue.css. A missing image is hidden, never a broken icon.
    initializePortraitContainers() {
        const make = (id, flip) => {
            const box = document.createElement('div');
            box.id = id;
            box.className = 'sw-portrait';
            const img = document.createElement('img');
            img.alt = '';
            img.addEventListener('error', () => box.classList.add('is-hidden-img'));
            img.addEventListener('load', () => box.classList.remove('is-hidden-img'));
            box.appendChild(img);
            (document.getElementById('gameStage') || document.body).appendChild(box);
            return { box, img };
        };
        const player = make('player-portrait-container', false);
        player.box.classList.add('side-right');
        this.playerPortraitContainer = player.box;
        this.playerImage = player.img;
        const npc = make('npc-portrait-container', true);
        npc.box.classList.add('side-left');
        this.npcPortraitContainer = npc.box;
        this.npcImage = npc.img;
    }

    // Puts the portrait on its usual side unless a character sprite would be hidden behind it, then uses the other
    // side. The dialogue box padding follows the side so the text never sits under the portrait.
    placePortrait(box, preferred) {
        const g = this.game;
        const stageRect = (side) => side === 'left' ? { x: 12, w: 176 } : { x: 452, w: 176 };
        const sprites = [];
        const cam = g && g.camera;
        if (cam && g.player) sprites.push({ x: g.player.x - cam.x, y: g.player.y - cam.y });
        if (cam && g.npcs) {
            const npc = g.npcs.find(n => n.id === this.currentNPCCharacter);
            if (npc && npc.position) sprites.push({ x: npc.position.x - cam.x, y: npc.position.y - cam.y });
        }
        const covered = (side) => {
            const r = stageRect(side);
            // Portrait spans about y 262..466 of the 480px stage.
            return sprites.filter(s => s.x + 40 > r.x && s.x - 8 < r.x + r.w && s.y + 40 > 262 && s.y - 8 < 466).length;
        };
        const other = preferred === 'left' ? 'right' : 'left';
        const side = covered(preferred) > covered(other) ? other : preferred;
        box.classList.toggle('side-left', side === 'left');
        box.classList.toggle('side-right', side === 'right');
        this.syncBoxPadding();
    }

    syncBoxPadding() {
        const dlg = document.getElementById('dialogueBox');
        if (!dlg) return;
        const shown = [this.playerPortraitContainer, this.npcPortraitContainer].find(b => b && b.classList.contains('is-shown'));
        dlg.classList.toggle('portrait-left', !!shown && shown.classList.contains('side-left'));
        dlg.classList.toggle('portrait-right', !!shown && shown.classList.contains('side-right'));
    }

    setEncounterMode(isEncounter) {
        this.isEncounterDialogue = isEncounter;
        if (isEncounter) {
            this.hideAllPortraits();
        }
    }

    showPlayerPortrait(characterId, imageName, image2Name = null, duration = 250) {
        if (this.isEncounterDialogue) return;

        console.log('[PortraitManager] showPlayerPortrait:', {
            characterId,
            imageName,
            image2Name,
            duration,
            containerStyleBefore: ''
        });

        this.currentPlayerCharacter = characterId;

        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }

        const basePath = `/games/switch/images/characters/${characterId}/`;

        if (image2Name) {
            let toggle = false;
            const image1Path = basePath + imageName;
            const image2Path = basePath + image2Name;

            this.playerImage.src = image1Path;

            this.animationInterval = setInterval(() => {
                toggle = !toggle;
                this.playerImage.src = toggle ? image2Path : image1Path;
            }, duration);
        } else {
            this.playerImage.src = basePath + imageName;
        }

        this.playerPortraitContainer.classList.add('is-shown');
        this.placePortrait(this.playerPortraitContainer, 'right');
        this.isPlayerVisible = true;

        console.log('[PortraitManager] Player portrait updated:', {
            imageSrc: this.playerImage.src,
            containerStyleAfter: '',
            isVisible: this.isPlayerVisible
        });
    }

    showNPCPortrait(characterId, imageName, image2Name = null, duration = 250) {
        if (this.isEncounterDialogue) return;

        console.log('[PortraitManager] showNPCPortrait:', {
            characterId,
            imageName,
            image2Name,
            duration,
            containerStyleBefore: ''
        });

        this.currentNPCCharacter = characterId;

        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }

        const basePath = `/games/switch/images/characters/${characterId}/`;

        if (image2Name) {
            let toggle = false;
            const image1Path = basePath + imageName;
            const image2Path = basePath + image2Name;

            this.npcImage.src = image1Path;

            this.animationInterval = setInterval(() => {
                toggle = !toggle;
                this.npcImage.src = toggle ? image2Path : image1Path;
            }, duration);
        } else {
            this.npcImage.src = basePath + imageName;
        }

        this.npcPortraitContainer.classList.add('is-shown');
        this.placePortrait(this.npcPortraitContainer, 'left');
        this.isNPCVisible = true;

        console.log('[PortraitManager] NPC portrait updated:', {
            imageSrc: this.npcImage.src,
            containerStyleAfter: '',
            isVisible: this.isNPCVisible
        });
    }

    hidePlayerPortrait() {
        this.playerPortraitContainer.classList.remove('is-shown');
        this.syncBoxPadding();
        this.isPlayerVisible = false;
    }

    hideNPCPortrait() {
        this.npcPortraitContainer.classList.remove('is-shown');
        this.syncBoxPadding();
        this.isNPCVisible = false;
    }

    hideAllPortraits() {
        this.hidePlayerPortrait();
        this.hideNPCPortrait();
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }
    }

    updatePortraitsForLine(line, currentPlayerCharacterId, currentNPCCharacterId) {
        console.log('[PortraitManager] updatePortraitsForLine called:', {
            line,
            currentPlayerCharacterId,
            currentNPCCharacterId,
            isEncounterDialogue: this.isEncounterDialogue
        });

        if (this.isEncounterDialogue) {
            console.log('[PortraitManager] Encounter dialogue - hiding all portraits');
            this.hideAllPortraits();
            return;
        }

        if (!line) {
            console.log('[PortraitManager] No line provided - hiding all portraits');
            this.hideAllPortraits();
            return;
        }

        if (line.speaker === 'player') {
            const image1 = line.image1 || 'talk_1.png';
            const image2 = line.image2 || null;
            const duration = line.duration || 250;

            console.log('[PortraitManager] Showing player portrait:', {
                characterId: currentPlayerCharacterId,
                image1,
                image2,
                duration
            });

            this.showPlayerPortrait(currentPlayerCharacterId, image1, image2, duration);
            this.hideNPCPortrait();
        } else if (line.speaker === 'npc') {
            const image1 = line.image1 || 'talk_1.png';
            const image2 = line.image2 || null;
            const duration = line.duration || 250;

            console.log('[PortraitManager] Showing NPC portrait:', {
                characterId: currentNPCCharacterId,
                image1,
                image2,
                duration
            });

            this.showNPCPortrait(currentNPCCharacterId, image1, image2, duration);
            this.hidePlayerPortrait();
        }
    }

    cleanup() {
        this.hideAllPortraits();
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }
    }
}
