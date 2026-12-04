// battleUIBadges.js: strife option and battler tooltips, stat and status badges, Fraymotif tooltip text.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { escapeHtml, STAT_BADGE_LABELS } from './battleUIShared.js';

// Up to four pips for the turns left (the usual timer); longer timers show the number instead.
const renderTurnPips = (turns) => {
  if (turns === null || turns === undefined) return '';
  if (turns > 4) return `<span class="chip-pips chip-pips-num">${turns}T</span>`;
  const pips = Array.from({ length: 4 }, (_, i) => `<i class="${i < turns ? 'on' : ''}"></i>`).join('');
  return `<span class="chip-pips">${pips}</span>`;
};

export const badgeMethods = {
  // The tooltip frame: its border is forced to the theme gold by css/switch-battle-fx.css.
  renderTooltipElement() {
    return '<div id="battleTooltip" class="battle-tooltip"></div>';
  },

  // Stage changes and status effects as pixel chips stacked directly above each side's HP bar.
  // The row is positioned by css/switch-battle-fx.css (.battler-badges), so it stays put when the player's bar is hidden.
  renderBattlerBadges(battler, side) {
    if (!battler) return '';

    const chips = [];
    const modifiers = battler.stageModifiers || [];

    Object.entries(battler.stages || {}).forEach(([stat, value]) => {
      if (!value) return;

      const label = STAT_BADGE_LABELS[stat] || stat.toUpperCase();
      const timed = modifiers.filter(mod => mod.stat === stat);
      const turns = timed.length ? Math.max(...timed.map(mod => mod.turnsRemaining)) : null;
      const up = value > 0;
      const count = Number.isInteger(value) ? Math.abs(value) : Math.abs(value).toFixed(1);

      chips.push(`
        <span class="battler-chip ${up ? 'chip-up' : 'chip-down'}" data-fx-stat="${escapeHtml(stat)}">
          <span class="chip-label">${escapeHtml(label)}</span>
          <span class="chip-arrow"></span>
          <span class="chip-count">${count}</span>
          ${renderTurnPips(turns)}
        </span>
      `);
    });

    Object.entries(battler.statusEffects || {}).forEach(([key, effect]) => {
      const label = key.replace(/([A-Z])/g, ' $1').toUpperCase();
      // Strife statuses count `turnsLeft`; fraymotif statuses (regeneration, residual damage, defense double) count `turnsRemaining`.
      const left = effect ? (effect.turnsLeft ?? effect.turnsRemaining) : null;
      const turns = Number.isFinite(left) ? left : null;
      chips.push(`
        <span class="battler-chip chip-status" data-fx-status="${escapeHtml(key)}">
          <span class="chip-label">${escapeHtml(label)}</span>
          ${renderTurnPips(turns)}
        </span>
      `);
    });

    if (chips.length === 0) return '';

    // Three rows of two at most: longer lists show five chips and a "+N" chip for the rest.
    const MAX_VISIBLE = 6;
    const shown = chips.length > MAX_VISIBLE ? chips.slice(0, MAX_VISIBLE - 1) : chips;
    const hidden = chips.length - shown.length;
    if (hidden > 0) shown.push(`<span class="battler-chip chip-more">+${hidden}</span>`);

    return `<div class="battler-badges battler-badges-${side}">${shown.join('')}</div>`;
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
    // The stage is scaled, so rects are in screen pixels while left/top are in the battle box's own pixels.
    const k = frame.width / (frameEl.offsetWidth || frame.width) || 1;
    const frameW = frameEl.offsetWidth || frame.width;
    const frameH = frameEl.offsetHeight || frame.height;
    let left = (anchor.right - frame.left) / k + 10;
    if (left + tipWidth > frameW - 8) {
      left = Math.max(8, (anchor.left - frame.left) / k - tipWidth - 10);
    }
    const top = Math.max(8, Math.min((rect.top - frame.top) / k + (rect.height / k - tipHeight) / 2, frameH - tipHeight - 8));

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  },

  hideTooltip() {
    const tip = this.container?.querySelector('#battleTooltip');
    if (tip) tip.style.display = 'none';
  }
};
