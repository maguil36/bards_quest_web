// dialogueLines.js: the text crawl and line progress of a conversation: getCurrentLine, startTextCrawl, updateTextCrawl,
// getVisibleText, completeTextInstantly, nextLine. A classic script loaded after dialogueLogic.js; it adds its methods to
// DialogueManager.prototype.
'use strict';

const dialogueLinesMethods = {
    // Get the current dialogue line
    getCurrentLine() {
        if (!this.isActive || !this.currentDialogue) return null;
        const line = this.currentDialogue[this.currentLineIndex];
        if (typeof line === 'string') {
            return { speaker: 'npc', text: line };
        }
        return line;
    },

    // Start text crawl for current dialogue line
    startTextCrawl() {
        this.currentTextProgress = 0;
        this.isTextComplete = false;
        const currentLine = this.getCurrentLine();
        const text = currentLine ? currentLine.text : '';
        // Options > Remove foul language (public/js/cleanLanguage.js); masking keeps the length, so the crawl is unchanged.
        this.fullText = window.BQClean ? window.BQClean.clean(text) : text;
    },

    // Update text crawl progress based on delta time
    updateTextCrawl(deltaTime) {
        if (this.isTextComplete || !this.textCrawlEnabled) {
            return;
        }

        const cappedDeltaTime = Math.min(deltaTime, 100);

        this.currentTextProgress += this.charactersPerSecond * (cappedDeltaTime / 1000);

        if (this.currentTextProgress >= this.fullText.length) {
            this.currentTextProgress = this.fullText.length;
            this.isTextComplete = true;
        }
    },

    // Get the currently visible text for text crawl
    getVisibleText() {
        if (!this.textCrawlEnabled || this.isTextComplete) {
            return this.fullText;
        }
        const visibleLength = Math.floor(this.currentTextProgress);
        return this.fullText.substring(0, visibleLength);
    },

    // Complete text crawl instantly
    completeTextInstantly() {
        this.currentTextProgress = this.fullText.length;
        this.isTextComplete = true;
    },

    // Advance to the next line
    nextLine() {
        if (!this.isActive || !this.currentDialogue) return false;

        if (!this.isTextComplete && this.textCrawlEnabled) {
            this.completeTextInstantly();
            return true;
        }

        this.currentLineIndex++;
        if (this.currentLineIndex >= this.currentDialogue.length) {
            return this.completeDialogue();
        }
        this.startTextCrawl();
        return true;
    },
};

Object.assign(DialogueManager.prototype, dialogueLinesMethods);
