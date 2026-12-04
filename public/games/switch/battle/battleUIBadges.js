// battleUIBadges.js: strife option and battler tooltips, stat and status badges, Fraymotif tooltip text.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { escapeHtml, STAT_BADGE_LABELS } from './battleUIShared.js';

export const badgeMethods = {
  renderTooltipElement(aspectColor) {
    return `
      <div id="battleTooltip" style="
        position: absolute;
        display: none;
        z-index: 40;
        pointer-events: none;
        width: 260px;
        box-sizing: border-box;
        padding: 8px 10px;
        background: #000;
        border: 2px solid ${aspectColor};
        color: #fff;
        font: 9px/15px 'Press Start 2P', monospace;
        white-space: pre-line;
      "></div>
    `;
  },

  // Stage changes (with turns left) and status effects, shown beside each HP panel.
  // Lives outside the HP panel so it stays visible when the panel is hidden at full HP.
  renderBattlerBadges(battler, side) {
    if (!battler) return '';

    const badges = [];
    const modifiers = battler.stageModifiers || [];

    Object.entries(battler.stages || {}).forEach(([stat, value]) => {
      if (!value) return;

      const label = STAT_BADGE_LABELS[stat] || stat.toUpperCase();
      const timed = modifiers.filter(mod => mod.stat === stat);
      const turns = timed.length ? Math.max(...timed.map(mod => mod.turnsRemaining)) : null;
      const shown = Number.isInteger(value) ? value : value.toFixed(1);
      const sign = value > 0 ? '+' : '';
      const suffix = turns !== null ? ` ${turns}T` : '';

      badges.push({
        text: `${label} ${sign}${shown}${suffix}`,
        color: value > 0 ? '#2e7dd7' : '#9c27b0'
      });
    });

    Object.entries(battler.statusEffects || {}).forEach(([key, effect]) => {
      const turns = effect && Number.isFinite(effect.turnsLeft) ? ` ${effect.turnsLeft}T` : '';
      badges.push({
        text: `${key.replace(/([A-Z])/g, ' $1').toUpperCase()}${turns}`,
        color: '#c2185b'
      });
    });

    if (badges.length === 0) return '';

    const anchor = side === 'enemy'
      ? 'right: 156px; align-items: flex-end;'
      : 'left: 156px; align-items: flex-start;';

    return `
      <div class="battler-badges battler-badges-${side}" style="
        position: absolute;
        bottom: 20px;
        ${anchor}
        z-index: 9;
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-width: 200px;
      ">
        ${badges.map(badge => `
          <span style="
            background: ${badge.color};
            color: #fff;
            padding: 3px 6px;
            font: 8px/12px 'Press Start 2P', monospace;
            white-space: nowrap;
            border: 1px solid #000;
          ">${escapeHtml(badge.text)}</span>
        `).join('')}
      </div>
    `;
  },

  getFraymotifTooltip(ability, charge) {
    const categoryLabels = { physical: 'Physical', special: 'Special', status: 'Status' };
    const category = categoryLabels[ability.category] || ability.category || 'Move';
    const lines = [
      ability.name.toUpperCase(),
      `Cost: ${ability.cost} charge`,
      `Type: ${category}`,
      `Power: ${this.describeFraymotifPower(ability)}`,
      ability.description
    ];
    if (charge !== undefined) {
      lines.push(charge >= ability.cost ? 'Ready to use' : `Need ${ability.cost - charge} more charge`);
    }
    return lines.join('\n');
  },

  describeFraymotifPower(ability) {
    const power = ability.power;
    if (!power) return 'none';

    switch (power.type) {
      case 'weapon':
        return `${power.multiplier}x weapon power`;
      case 'fixed':
        return `${power.amount} flat damage`;
      case 'damageScaling':
        return `${power.multiplier}x scaled damage`;
      case 'animalCompanion':
        return `${power.multiplier}x companion damage`;
      default:
        return power.multiplier ? `${power.type} ${power.multiplier}x` : power.type;
    }
  },

  showTooltipForButton(button) {
    const tip = this.container?.querySelector('#battleTooltip');
    const frameEl = this.container?.querySelector('.battle-screen');
    const text = button?.dataset?.tooltip;
    if (!tip || !frameEl || !text) {
      this.hideTooltip();
      return;
    }

    tip.textContent = text;
    tip.style.display = 'block';

    const frame = frameEl.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;

    // Prefer the right of the button; flip to the left when there is no room.
    // In the fraymotif menu the tip sits beside the whole panel so it never covers the other names.
    const anchor = button.closest('.fraymotif-panel')?.getBoundingClientRect() || rect;
    let left = anchor.right - frame.left + 10;
    if (left + tipWidth > frame.width - 8) {
      left = Math.max(8, anchor.left - frame.left - tipWidth - 10);
    }
    const top = Math.max(8, Math.min(rect.top - frame.top + (rect.height - tipHeight) / 2, frame.height - tipHeight - 8));

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  },

  hideTooltip() {
    const tip = this.container?.querySelector('#battleTooltip');
    if (tip) tip.style.display = 'none';
  }
};
