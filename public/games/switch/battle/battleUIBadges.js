// battleUIBadges.js: strife option and battler tooltips, stat and status badges, Fraymotif tooltip text.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { escapeHtml, STAT_BADGE_LABELS } from './battleUIShared.js';
import { partnerNames } from './battleFraymotifData.js';
import { TOUCH } from '../gameKeys.js';
import { fraymotifPlainText, fraymotifTextTokens } from './fraymotifs/registry.js';

// A strife option's tooltip appears after this long on the button (the CSS shine in css/switch-battle-fx.css runs for the same 2 s).
export const TOOLTIP_DELAY_MS = 2000;

// Up to four pips for the turns left (the usual timer); longer timers show the number instead.
const renderTurnPips = (turns) => {
  if (turns === null || turns === undefined) return '';
  if (turns > 4) return `<span class="chip-pips chip-pips-num">${turns}T</span>`;
  const pips = Array.from({ length: 4 }, (_, i) => `<i class="${i < turns ? 'on' : ''}"></i>`).join('');
  return `<span class="chip-pips">${pips}</span>`;
};

export const badgeMethods = {
  // The boss phase banner: top centre, large, for the whole boss fight ("PHASE 1 · PLAYING AROUND"). this.bossBanner is set by
  // battleControllerBoss.js _syncBossBanner (null when no boss is fighting).
  renderBossPhaseBanner() {
    const b = this.bossBanner;
    if (!b || this.currentPhase === 'fraymotif') return '';
    return `<div class="boss-phase-banner">PHASE ${b.phase} <span class="boss-phase-name">· ${escapeHtml(b.phaseName.toUpperCase())}</span></div>`;
  },

  // The tooltip frame: its border is forced to the theme gold by css/switch-battle-fx.css.
  renderTooltipElement() {
    if (TOUCH) { this.hideTouchTip(); return ''; }
    return '<div id="battleTooltip" class="battle-tooltip"></div>';
  },

  // Stage changes and status effects as pixel chips stacked directly above each side's HP bar.
  // The row is positioned by css/switch-battle-fx.css (.battler-badges), so it stays put when the player's bar is hidden.
  renderBattlerBadges(battler, side) {
    if (!battler) return '';

    const chips = [];
    // A boss: its phase, the amulet while it glows (CD) and the charge of a windup (HB) (battleCombatBoss.js).
    if (battler.amulet && battler.amulet.glow) chips.push('<span class="battler-chip chip-boss chip-amulet">AMULET</span>');
    if (battler.charging) chips.push('<span class="battler-chip chip-boss chip-charging">CHARGING</span>');
    // Courtyard Droll's Time Bomb on this battler: the count it is at (3, then 2, 1; then it goes off).
    if (battler.bombTurns) chips.push(`<span class="battler-chip chip-boss chip-bomb">BOMB ${battler.bombTurns}</span>`);
    // Stage 3: the Dignitary's mark on a party member, Jack's stance while it is up (battleBossDD.js, battleBossJack.js).
    if (battler.marked) chips.push('<span class="battler-chip chip-boss chip-marked">MARKED</span>');
    if (battler.stance) chips.push(`<span class="battler-chip chip-boss chip-stance">${battler.stance === 'razor' ? 'RAZOR' : 'SWORD'}</span>`);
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

  // The fraymotif tooltip rows: Who, Does, If, Reward. If and Reward are left out when there is no condition. The text keeps its
  // {kind:text} highlight tokens here; the callers strip or colour them.
  fraymotifTooltipRows(ability) {
    const partners = ability.partners;
    let who = 'Solo';
    if (partners === 'party') who = 'Whole party';
    else if (Array.isArray(partners) && partners.length) who = `With ${partnerNames(partners)}`;
    const rows = [
      { key: 'who', label: 'Who', text: who, plain: true },
      { key: 'does', label: 'Does', text: ability.base || '' }
    ];
    const hasCondition = !!ability.condition && ability.condition !== 'none';
    if (hasCondition) {
      rows.push({ key: 'if', label: 'If', text: ability.condition });
      if (ability.bonus && ability.bonus !== 'none') rows.push({ key: 'reward', label: 'Reward', text: ability.bonus });
    }
    const blocked = this.fraymotifBlockedReason ? this.fraymotifBlockedReason(ability) : '';
    if (blocked) rows.push({ key: 'blocked', label: 'Unavailable', text: blocked, plain: true });
    return rows;
  },

  // The plain-text tooltip (no highlights): one "Label: text" line per row. Kept on data-tooltip for the tests and any plain reader.
  getFraymotifTooltip(ability) {
    return this.fraymotifTooltipRows(ability)
      .map((row) => `${row.label}: ${row.plain ? row.text : fraymotifPlainText(row.text)}`)
      .join('\n');
  },

  // The same rows as HTML for the tooltip box: each label in its own colour (.fm-label-<key>), and each {kind:text} token as a
  // highlighted span (.fm-tok-<kind>). Stored on the button as data-tooltip-html and shown by displayTooltip.
  getFraymotifTooltipHtml(ability) {
    const renderText = (text) => fraymotifTextTokens(text)
      .map((part) => (part.kind === 'plain' ? escapeHtml(part.text) : `<span class="fm-tok fm-tok-${part.kind}">${escapeHtml(part.text)}</span>`))
      .join('');
    // No whitespace between the rows: the tooltip is pre-line, so stray newlines would show as blank lines.
    return this.fraymotifTooltipRows(ability).map((row) => `<div class="fm-row fm-row-${row.key}"><span class="fm-label fm-label-${row.key}">${row.label}:</span> <span class="fm-value">${row.plain ? escapeHtml(row.text) : renderText(row.text)}</span></div>`).join('');
  },

  // Shows the tooltip of the focused or hovered button. A strife option's tooltip waits TOOLTIP_DELAY_MS of continuous hover or
  // focus first, and the button shows a shine sweeping left to right meanwhile (.tip-charging, css/switch-battle-fx.css).
  // The other menus (Fraymotif, potion, ALTERNATE) show their tooltips at once.
  showTooltipForButton(button) {
    if (button && button.classList && button.classList.contains('action-button')) {
      // No strife tooltip while the turn resolves (or the intro plays): only the idle menu shows one.
      if (this.currentPhase !== 'selecting') { this.hideTooltip(); return; }
      this.scheduleStrifeTooltip(button);
      return;
    }
    this.cancelTooltipDelay();
    this.displayTooltip(button);
  },

  // Called every time focus lands on a strife button (including re-renders and repeat calls for the same button).
  scheduleStrifeTooltip(button) {
    // Already waiting on, or showing, this very button: keep going rather than restarting the 2 seconds.
    if (this.tooltipButton === button) return;
    this.cancelTooltipDelay();
    this.displayTooltip(null);
    if (!button.dataset.tooltip) return;

    this.tooltipButton = button;
    button.classList.add('tip-charging');
    this.tooltipTimer = setTimeout(() => {
      this.tooltipTimer = null;
      // The click that picked an option re-renders the screen: the button this timer was started for may be gone by now.
      if (this.currentPhase !== 'selecting' || !button.isConnected) { this.cancelTooltipDelay(); return; }
      button.classList.remove('tip-charging');
      button.classList.add('tip-shown');
      this.displayTooltip(button);
    }, TOOLTIP_DELAY_MS);
  },

  cancelTooltipDelay() {
    clearTimeout(this.tooltipTimer);
    this.tooltipTimer = null;
    if (this.tooltipButton) this.tooltipButton.classList.remove('tip-charging', 'tip-shown');
    this.tooltipButton = null;
  },

  displayTooltip(button) {
    const tip = this.tooltipElement();
    const frameEl = this.container?.querySelector('.battle-screen');
    const text = button?.dataset?.tooltip;
    if (!tip || !frameEl || !text) {
      if (tip) tip.style.display = 'none';
      return;
    }

    // A fraymotif carries its coloured rows as HTML (data-tooltip-html); every other tooltip is plain text.
    if (button.dataset.tooltipHtml) tip.innerHTML = button.dataset.tooltipHtml;
    else tip.textContent = text;
    // On a touch screen the first tap of an option says that the next tap uses it (see firstTap in battleUIHandlers.js).
    if (TOUCH && this.tapArmed === button) {
      tip.insertAdjacentHTML('beforeend', '<div class="tip-tap-again">Tap again to use it</div>');
    }
    // A fraymotif's row labels (Who / Does / If / Reward) are in the caster's colour.
    if (button.dataset.fmColor) tip.style.setProperty('--fm-label', button.dataset.fmColor);
    else tip.style.removeProperty('--fm-label');
    tip.style.display = 'block';
    if (TOUCH) {
      // css/switch-touch.css gives it its place; held sideways it starts where the options end.
      const options = button.closest('.fraymotif-panel') || button;
      tip.style.setProperty('--tip-left', `${options.getBoundingClientRect().right + 6}px`);
      return;
    }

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
    this.cancelTooltipDelay();
    const tip = this.tooltipElement();
    if (tip) tip.style.display = 'none';
  },

  // On a touch screen the picture is small, so the tooltip is a child of <body> at a size that can be read
  // (css/switch-touch.css). It is made once; a new battle screen starts with it hidden.
  tooltipElement() {
    if (!TOUCH) return this.container?.querySelector('#battleTooltip');
    if (!this.touchTip) {
      this.touchTip = document.createElement('div');
      this.touchTip.id = 'battleTooltip';
      this.touchTip.className = 'battle-tooltip';
      document.body.appendChild(this.touchTip);
    }
    return this.touchTip;
  },

  hideTouchTip() {
    if (this.touchTip) this.touchTip.style.display = 'none';
  }
};
