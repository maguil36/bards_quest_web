// MapOrchestrator.js: map mode: player movement, camera, NPC and guard updates, party following. Extends BaseOrchestrator.
import { BaseOrchestrator } from '../orchestration/BaseOrchestrator.js';
import { updatePet } from './mapPet.js';
import { updateParty } from './mapParty.js';
import { computeLineSlots } from './mapLine.js';
import { MapWalkers } from './mapWalkers.js';
import { trackSeen } from './mapSeen.js';

export class MapOrchestrator extends BaseOrchestrator {
    constructor(game) {
        super();
        this.game = game;
        this.mapInteractions = game.mapInteractions;
        this.mapAI = game.mapAI;
        this.mapQuests = game.mapQuests;
        this.mapWalkers = new MapWalkers(game);
        this.mapSentries = game.mapSentries;
    }

    initialize() {
        super.initialize();
    }

    update(deltaTime) {
        if (!this.isActive) return;

        // First, so a sentry beaten in the last fight is replaced (and its stair reserved) before the player can move.
        this.mapSentries.update();
        this.updatePlayerMovement();
        trackSeen(this.game);
        this.updatePetFollowing();
        this.updateCamera();
        this.updateAnimations();
        this.mapWalkers.update(deltaTime);
        this.updateAgents();
        this.checkForInteractions();
        this.showQuestNotices();
        this.updateFloatingTexts();
        this.updateUI();
        this.updateUI();
    }

    updatePlayerMovement() {
        this.mapInteractions.updatePlayerMovement();
    }

    // The line (map/mapLine.js) is worked out once, before the pet and the party walk to their places in it.
    updatePetFollowing() {
        const slots = computeLineSlots(this.game);
        updatePet(this.game, slots);
        updateParty(this.game, slots);
    }

    updateCamera() {
        this.mapInteractions.updateCamera();
    }

    updateAnimations() {
        const player = this.game.player;
        const currentChar = this.game.gameState.getCurrentCharacter();
        const isAustine = currentChar && currentChar.id === 'austine';
        // Running halves the frame delay, so the walk cycle runs twice as fast.
        const animationSpeed = (isAustine ? 12.5 : 10) / (player.running ? 2 : 1);

        if (player.isMoving) {
            player.animationTimer++;
            if (player.animationTimer > animationSpeed) {
                player.animationFrame = (player.animationFrame + 1) % 4;
                player.animationTimer = 0;
            }
        } else {
            player.animationFrame = 0;
        }

        this.updateNPCAnimations();
    }

    updateNPCAnimations() {
        for (const npc of this.game.npcs) {
            if (!npc.animationTimer) npc.animationTimer = 0;
            npc.animationTimer++;
            if (npc.animationTimer > 30) {
                npc.animationFrame = (npc.animationFrame + 1) % 2;
                npc.animationTimer = 0;
            }
        }
    }

    updateAgents() {
        this.mapAI.updateAgents();
    }

    checkForInteractions() {
        this.mapInteractions.checkForInteractions();
    }

    updateFloatingTexts() {
        if (!this.game.floatingTexts) return;

        this.game.floatingTexts = this.game.floatingTexts.filter(text => {
            text.y -= text.rise ?? 1;
            text.alpha -= text.fade ?? 0.016;
            text.lifetime--;
            return text.lifetime > 0 && text.alpha > 0;
        });
    }

    // Quest messages queued by the quest logic (e.g. Opal's completion) show once, over the player.
    // The lines read top to bottom in queue order, stacked above the player and kept inside the view.
    showQuestNotices() {
        const gs = this.game.gameState;
        if (!gs.pendingQuestNotices || gs.pendingQuestNotices.length === 0) return;
        const lines = gs.pendingQuestNotices;
        gs.pendingQuestNotices = [];
        const p = this.game.player;
        const cam = this.game.camera;
        const LINE = 20;
        const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
        // The lowest line sits above the player's head; the view's top and bottom edges bound the stack.
        const lowest = clamp(p.y - 40, cam.y + 24 + (lines.length - 1) * LINE, cam.y + cam.height - 8);
        lines.forEach((line, i) => {
            const half = Math.min(line.length * 4.5, cam.width / 2);
            const x = clamp(p.x + p.width / 2, cam.x + half, cam.x + cam.width - half);
            const y = lowest - (lines.length - 1 - i) * LINE;
            this.game.showFloatingText(x, y, line, '#FFD700', 360);
            // Long-lived texts drift upward; notices stay where they were placed so they stay in view.
            this.game.floatingTexts[this.game.floatingTexts.length - 1].rise = 0;
        });
    }

    updateUI() {
        if (this.game.updateInventoryUI) {
            this.game.updateInventoryUI();
        }
        if (this.game.updateQuestUI) {
            this.game.updateQuestUI();
        }
    }




    movePlayer(direction) {
        const player = this.game.player;
        player.direction = direction;
    }

    teleportPlayer(x, y) {
        this.game.player.x = x;
        this.game.player.y = y;
    }

    getPlayerPosition() {
        return {
            x: this.game.player.x,
            y: this.game.player.y
        };
    }

    isPlayerNearNPC(npcId) {
        return this.mapInteractions.isPlayerNearNPC(npcId);
    }

    canPlayerMove() {
        return !this.game.playerFrozen && !this.game.inCombat && !this.game.showingDialogue;
    }

    getVisibleNPCs() {
        return this.game.npcs.filter(npc => {
            const dx = npc.position.x - this.game.player.x;
            const dy = npc.position.y - this.game.player.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance < 500;
        });
    }

    onCombatTriggered(agent) {
        this.emit('combatTriggered', agent);
    }

    onQuestCompleted(questId) {
        this.emit('questCompleted', questId);
    }

    onPlayerMoved(position) {
        this.emit('playerMoved', position);
    }

    render(ctx, camera) {
    }

    pause() {
        super.pause();
    }

    resume() {
        super.resume();
    }
}
