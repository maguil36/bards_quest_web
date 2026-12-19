// dialoguePortraitLogic.js: DialoguePortraitManager, shows and hides the player and NPC portraits for each line (classic script).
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

    // Portraits cover the whole window (children of <body>, outside the scaled stage) and are shown by toggling .is-shown.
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
            document.body.appendChild(box);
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

    // The player's portrait always slides in on the right and the NPC's on the left (the original layout).
    placePortrait(box, preferred) {
        box.classList.toggle('side-left', preferred === 'left');
        box.classList.toggle('side-right', preferred === 'right');
    }

    setEncounterMode(isEncounter) {
        this.isEncounterDialogue = isEncounter;
        if (isEncounter) {
            this.hideAllPortraits();
        }
    }

    showPlayerPortrait(characterId, imageName, image2Name = null, duration = 250) {
        if (this.isEncounterDialogue) return;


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

    }

    showNPCPortrait(characterId, imageName, image2Name = null, duration = 250) {
        if (this.isEncounterDialogue) return;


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

    }

    hidePlayerPortrait() {
        this.playerPortraitContainer.classList.remove('is-shown');
        this.isPlayerVisible = false;
    }

    hideNPCPortrait() {
        this.npcPortraitContainer.classList.remove('is-shown');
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

        if (this.isEncounterDialogue) {
            this.hideAllPortraits();
            return;
        }

        if (!line) {
            this.hideAllPortraits();
            return;
        }

        if (line.speaker === 'player') {
            const image1 = line.image1 || 'talk_1.png';
            const image2 = line.image2 || null;
            const duration = line.duration || 250;


            this.showPlayerPortrait(currentPlayerCharacterId, image1, image2, duration);
            this.hideNPCPortrait();
        } else if (line.speaker === 'npc') {
            const image1 = line.image1 || 'talk_1.png';
            const image2 = line.image2 || null;
            const duration = line.duration || 250;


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
