// battleTextRenderer.js: classic script. BattleTextRenderer: the battle log message list, the typewriter, log line
// wrapping, the "Press SPACE" input wait and the multi-hit text. Text is drawn with BitmapFontRenderer.
class BattleTextRenderer {
  constructor() {
    this.config = {
      fontFamily: '"Courier New", monospace',
      fontWeight: '900',
      baseFontSize: 14,
      scale: 8,
      opacityThreshold: 200,
      removeIsolatedPixels: true,
      minNeighbors: 8,

      presets: {
        strife: {
          color: '#ffcd00',
          shadowColor: '#FF3601',
          shadowOffset: 1,
          bgColor: null,
          scale: 10,
          dilate: false
        },
        command: {
          color: '#fff',
          bgColor: '#000',
          shadowColor: null,
          shadowOffset: 0,
          scale: 4
        },
        button: {
          color: '#fff',
          bgColor: '#000',
          shadowColor: null,
          shadowOffset: 0,
          scale: 5
        }
      }
    };

    this.bitmapFont = new BitmapFontRenderer({
      fontFamily: this.config.fontFamily,
      fontWeight: this.config.fontWeight,
      baseFontSize: this.config.baseFontSize,
      scale: this.config.scale,
      opacityThreshold: this.config.opacityThreshold
    });

    this.battleMessages = [];

    this.waitTimeout = 5000;

    // Typewriter state (see addLogMessage / typeTick)
    this.charactersPerSecond = 40;
    this.logFontSize = 14;
    this.typeTimer = null;
    this.typeAccum = 0;
    this.lastTypeTime = 0;
    this.onTypeUpdate = null; // (index | null) => void, set by BattleUI to redraw the log
  }

  createPixelatedText(text, presetOrConfig = 'command') {
    let config;

    if (typeof presetOrConfig === 'string') {
      config = this.config.presets[presetOrConfig];
      if (!config) {
        console.warn(`Preset "${presetOrConfig}" not found, using default`);
        config = this.config.presets.command;
      }
    } else {
      config = presetOrConfig;
    }

    return this.renderPixelatedText(
      text,
      config.color,
      config.bgColor,
      config.shadowColor,
      config.shadowOffset || 0,
      config.scale || this.config.scale,
      config.dilate || false,
      config.baseFontSize || this.config.baseFontSize
    );
  }

  renderPixelatedText(text, color = '#fff', bgColor = '#000', shadowColor = null, shadowOffset = 1, scale = 8, dilate = false, customFontSize = null) {
    return this.bitmapFont.renderText(text, color, bgColor, shadowColor, shadowOffset, scale, dilate, customFontSize);
  }

  addLogMessage(message, color = '#0f0', onRender = null) {
    // typed = how many characters of text are on screen so far (see typeTick)
    this.battleMessages.push({ text: `> ${message}`, color: color, typed: 0 });
    this.startTyping();

    if (onRender) {
      onRender();
    }

    setTimeout(() => {
      const logContent = document.getElementById('combatLogContent');
      if (logContent) {
        logContent.scrollTop = logContent.scrollHeight;
      }
    }, 10);
  }

  // ---- Typewriter ----
  // Same pace as the map dialogue crawl (dialogueLogic.js charactersPerSecond = 40).
  // Messages type one after another; SPACE or a click finishes the line instantly.

  getTypingMessageIndex() {
    return this.battleMessages.findIndex(msg => typeof msg !== 'string' && msg.typed < msg.text.length);
  }

  isTyping() {
    return this.getTypingMessageIndex() !== -1;
  }

  startTyping() {
    if (this.typeTimer) return;
    this.typeAccum = 0;
    this.lastTypeTime = performance.now();
    this.typeTimer = setInterval(() => this.typeTick(), 30);
  }

  stopTyping() {
    clearInterval(this.typeTimer);
    this.typeTimer = null;
  }

  typeTick() {
    const now = performance.now();
    const dt = Math.min(now - this.lastTypeTime, 100);
    this.lastTypeTime = now;

    const index = this.getTypingMessageIndex();
    if (index === -1) {
      this.stopTyping();
      return;
    }

    const msg = this.battleMessages[index];
    this.typeAccum += this.charactersPerSecond * (dt / 1000);
    const step = Math.floor(this.typeAccum);
    if (step > 0) {
      this.typeAccum -= step;
      msg.typed = Math.min(msg.text.length, msg.typed + step);
    }

    if (this.onTypeUpdate) this.onTypeUpdate(index);
  }

  finishTyping() {
    let changed = false;
    this.battleMessages.forEach(msg => {
      if (typeof msg !== 'string' && msg.typed < msg.text.length) {
        msg.typed = msg.text.length;
        changed = true;
      }
    });
    this.typeAccum = 0;
    this.stopTyping();
    if (changed && this.onTypeUpdate) this.onTypeUpdate(null);
  }

  // Splits text into lines no wider than maxWidth (pixels at the log font size).
  // Lines are slices of text, so joining them gives back the original string and
  // typed counts map straight onto lines.
  wrapLogText(text, maxWidth) {
    const lines = [];
    let start = 0;

    while (start < text.length) {
      let end = start;
      let width = 0;
      let lastBreak = -1;

      while (end < text.length) {
        const charWidth = this.measureChar(text[end]);
        if (width + charWidth > maxWidth && end > start) break;
        width += charWidth;
        if (text[end] === ' ') lastBreak = end + 1;
        end++;
      }

      if (end < text.length && lastBreak > start) end = lastBreak;
      lines.push(text.slice(start, end));
      start = end;
    }

    return lines.length ? lines : [''];
  }

  measureChar(char) {
    const font = this.bitmapFont.generateBitmapFont(false, this.logFontSize);
    const glyph = font[char.toUpperCase()] || font[' '];
    return glyph ? glyph.width : 0;
  }

  // Wrapped lines for a message, cached per width.
  getLogLines(msg, maxWidth) {
    if (!msg._wrap || msg._wrap.maxWidth !== maxWidth) {
      msg._wrap = { maxWidth, lines: this.wrapLogText(msg.text, maxWidth) };
    }
    return msg._wrap.lines;
  }

  // Shows the "Press SPACE" prompt in `container` and calls `callback` on Space (once the line has finished
  // typing) or after `timeout` ms, which also finishes the typing.
  waitForInput(callback, container, timeout = null) {
    const waitTime = timeout || this.waitTimeout;
    let resolved = false;

    const continuePrompt = document.createElement('div');
    continuePrompt.id = 'continuePrompt';
    continuePrompt.className = 'continue-prompt';
    continuePrompt.textContent = window.swKeys.fill('Press {interact} to continue...');

    if (container) {
      container.appendChild(continuePrompt);
    }

    const handleInput = (e) => {
      if (e.key === ' ' || e.key === 'Spacebar') {
        // A line still typing is finished by the skip handler (BattleUI), not by this press.
        if (this.isTyping()) return;
        if (!resolved) {
          resolved = true;
          cleanup();
          if (callback) callback();
        }
      }
    };

    const cleanup = () => {
      document.removeEventListener('keydown', handleInput);
      if (continuePrompt && continuePrompt.parentNode) {
        continuePrompt.parentNode.removeChild(continuePrompt);
      }
      if (timeoutId) clearTimeout(timeoutId);
    };

    document.addEventListener('keydown', handleInput);

    const timeoutId = setTimeout(() => {
      if (!resolved) {
        // Auto-advance only after the line is fully on screen.
        this.finishTyping();
        resolved = true;
        cleanup();
        if (callback) callback();
      }
    }, waitTime);
  }

  // Prints each hit of a multi-hit move with a wait between hits, then a summary line, then calls finalCallback.
  // context: { onRender, container, onUpdateHpSnapshot(hp) }.
  showMultiHitMessages(attackerName, moveName, hitData, finalCallback, context) {
    if (!hitData || hitData.length === 0) {
      if (finalCallback) finalCallback();
      return;
    }

    let currentHitIndex = 0;
    let totalDamage = 0;

    const showNextHit = () => {
      if (currentHitIndex >= hitData.length) {
        const times = hitData.length;
        const summaryMessage = `${moveName} hit ${times} time${times > 1 ? 's' : ''} for ${totalDamage} damage!`;
        this.addLogMessage(summaryMessage, context.color || '#0f0', context.onRender);

        this.waitForInput(() => {
          if (finalCallback) finalCallback();
        }, context.container, this.waitTimeout);
        return;
      }

      const hit = hitData[currentHitIndex];
      totalDamage += hit.damage;

      const hitMessage = `Hit for ${hit.damage} damage!`;
      this.addLogMessage(hitMessage, context.color || '#0f0', context.onRender);

      if (context.onUpdateHpSnapshot) {
        context.onUpdateHpSnapshot(hit.defenderHp);
      }

      currentHitIndex++;

      this.waitForInput(() => {
        showNextHit();
      }, context.container, this.waitTimeout);
    };

    showNextHit();
  }

  getMessages() {
    return this.battleMessages;
  }

  clearMessages() {
    this.battleMessages = [];
  }

  setMessages(messages) {
    this.battleMessages = messages;
  }
}
