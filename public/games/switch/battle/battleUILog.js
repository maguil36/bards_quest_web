// battleUILog.js: battle log rendering (wrapped pixel lines, typed characters only) and the log redraw.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

export const logMethods = {
  renderBattleLog() {
    const messagesHTML = this.battleMessages
      .map((msg, index) => this.renderLogMessageHTML(msg, index))
      .join('');

    return `
      <div class="battle-log">
        <div id="combatLogContent">${messagesHTML}</div>
      </div>
    `;
  },

  // One log message as wrapped pixel lines. Only the first `typed` characters are drawn.
  renderLogMessageHTML(msg, index) {
    const entry = typeof msg === 'string' ? { text: msg, color: '#0f0', typed: msg.length } : msg;
    const color = entry.color || '#0f0';
    const maxWidth = Math.max(100, (this.container?.clientWidth || 700) - 40);
    const lines = this.textRenderer.getLogLines(entry, maxWidth);

    let offset = 0;
    const linesHTML = lines.map(line => {
      const shown = Math.max(0, Math.min(line.length, entry.typed - offset));
      offset += line.length;
      if (shown === 0) return '';

      const canvas = this.textRenderer.bitmapFont.renderText(
        line.slice(0, shown),
        color,
        null,
        null,
        1,
        2,
        false,
        14
      );
      return `<img src="${canvas.toDataURL()}" class="battle-log-line" />`;
    }).join('');

    return `<div class="battle-log-msg" data-log-index="${index}">${linesHTML}</div>`;
  },

  // Redraws the typing message (index) or, with null, the whole log. Does not re-render the
  // battle UI, so the button cooldown is not restarted on every typed character.
  refreshBattleLog(index = null) {
    const logContent = document.getElementById('combatLogContent');
    if (!logContent) return;

    if (index === null) {
      logContent.innerHTML = this.battleMessages
        .map((msg, i) => this.renderLogMessageHTML(msg, i))
        .join('');
    } else {
      const existing = logContent.querySelector(`[data-log-index="${index}"]`);
      const msg = this.battleMessages[index];
      if (!existing || !msg) return;
      existing.outerHTML = this.renderLogMessageHTML(msg, index);
    }

    const scroller = logContent.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  },

  createPixelatedText(text, presetOrConfig = 'command') {
    return this.textRenderer.createPixelatedText(text, presetOrConfig);
  },

  addLogMessage(message, color = '#0f0') {
    this.textRenderer.addLogMessage(message, color, () => this.render());
  }
};
