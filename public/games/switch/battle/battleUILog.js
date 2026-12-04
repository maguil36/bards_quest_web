// battleUILog.js: battle log rendering, log message queue and pixelated text helpers.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

export const logMethods = {
  renderBattleLog() {
    const messagesHTML = this.battleMessages
      .map((msg, index) => this.renderLogMessageHTML(msg, index))
      .join('');

    return `
      <div class="battle-log" style="
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        background: transparent;
        border-bottom: 3px solid #0f0;
        padding: 20px;
        max-height: 150px;
        overflow-y: auto;
      ">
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
      return `<img src="${canvas.toDataURL()}" style="image-rendering: pixelated; display: block;" />`;
    }).join('');

    return `<div class="battle-log-msg" data-log-index="${index}" style="margin-bottom: 8px; line-height: 0;">${linesHTML}</div>`;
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

  renderPixelatedText(text, color = '#fff', bgColor = '#000', shadowColor = null, shadowOffset = 1, scale = 8, dilate = false, customFontSize = null) {
    return this.textRenderer.renderPixelatedText(text, color, bgColor, shadowColor, shadowOffset, scale, dilate, customFontSize);
  },

  addLogMessage(message, color = '#0f0') {
    this.textRenderer.addLogMessage(message, color, () => this.render(), this.container);
  }
};
