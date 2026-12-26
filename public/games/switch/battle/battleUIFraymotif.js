// battleUIFraymotif.js: Fraymotif selection menu (each fraymotif with its own small charge bar) and the Fraymotif background.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { getFraymotifAbilities, getFraymotifBackground, fraymotifCast, missingPartners, pooledCharge, chargeShares, isPartyFraymotif } from './battleFraymotifData.js';
import { escapeHtml } from './battleUIShared.js';
import { paintFraymotifButton, paintChargeBar, buildPartnerHexes, chargeColor } from './fraymotifStyle.js';

// Charge is capped at 1000 (the full bar).
export const FRAYMOTIF_CHARGE_MAX = 1000;

export const fraymotifMethods = {
  // The battlers in this strife (solo: just the player; squad: every ally). A joint fraymotif's partners must be among them.
  strifeAllies() {
    return this.gameState?.combatSystem?.allies || [];
  },

  // Usable now: every partner is in the strife and alive, and the charge covers the cost (a joint fraymotif pools the
  // caster's charge with its partners').
  fraymotifReady(ability, charge) {
    const allies = this.strifeAllies();
    return missingPartners(ability, allies).length === 0 && pooledCharge(ability, charge, allies) >= ability.cost
      && !this.fraymotifBlockedReason(ability);
  },

  // The ids of the living party (a 'party' fraymotif's hexagons and charge come from them).
  livingAllyIds() {
    return this.strifeAllies().filter((b) => b && b.hp > 0).map((b) => b.id);
  },

  // Why the fraymotif cannot be cast for its usable(ctx) hook (e.g. Sombre Syncopation at Tyson's low HP), or '' when it can.
  fraymotifBlockedReason(ability) {
    const cs = this.gameState && this.gameState.combatSystem;
    if (!cs || !cs.player || !cs.fraymotifExecutor) return '';
    const verdict = cs.fraymotifExecutor.fraymotifUsableReason(ability, cs.player, cs.enemy);
    return verdict === true ? '' : verdict;
  },

  renderFragmotifSelection(player, aspectColor) {
    const fraymotifAbilities = getFraymotifAbilities(player.id);
    const charge = player.fraymotifCharge || 0;
    const notice = this.fraymotifNotice || '';

    // Names are drawn to canvas after insertion, like the other menus. Each button is painted in its caster's
    // aspect colours (a joint one with its partner's hover effect and outline); the name canvas is made by the battle's pixel-text renderer.
    const makeCanvas = (text, color) => {
      // Long names shrink to fit the button instead of overflowing it.
      const canvas = this.createPixelatedText(text, {
        color,
        bgColor: 'transparent',
        shadowColor: null,
        shadowOffset: 0,
        scale: 1.75,
        dilate: false,
        baseFontSize: 14
      });
      canvas.style.maxWidth = '100%';
      canvas.style.height = 'auto';
      return canvas;
    };
    setTimeout(() => {
      // The panel frame and the tooltip labels take the caster's colour (the same one as a solo button's outline).
      const casterColor = chargeColor(player.id);
      const panel = this.container.querySelector('.fraymotif-panel');
      if (panel) panel.style.setProperty('--fm-panel', casterColor);
      fraymotifAbilities.forEach((ability, index) => {
        const abilityButton = document.querySelector(`[data-fraymotif-index="${index}"]`);
        if (abilityButton) {
          abilityButton.dataset.fmColor = casterColor;
          paintFraymotifButton(abilityButton, fraymotifCast(ability, player.id, this.strifeAllies()), {
            ready: this.fraymotifReady(ability, charge),
            name: ability.name,
            makeCanvas,
            party: isPartyFraymotif(ability)
          });
        }
        const bar = document.querySelector(`[data-fraymotif-charge="${index}"]`);
        // Each contributor's share in their own colour (fraymotifStyle.js paintChargeBar).
        if (bar) paintChargeBar(bar, ability.cost, chargeShares(ability, player.id, charge, this.strifeAllies()));
      });

      // The partner hexagons, hidden until a joint fraymotif with that partner is hovered or focused.
      const background = this.container.querySelector('.fraymotif-background');
      if (background) background.replaceChildren(...buildPartnerHexes(player.id, '/games/switch/images/battleUI/', this.livingAllyIds()));

      const backButton = document.querySelector('.fraymotif-back-button');
      if (backButton) {
        backButton.innerHTML = '';
        const canvas = this.createPixelatedText('< BACK TO STRIFE', {
          color: '#ffffff',
          bgColor: 'transparent',
          shadowColor: null,
          shadowOffset: 0,
          scale: 1.5,
          dilate: false,
          baseFontSize: 14
        });
        backButton.appendChild(canvas);
      }

      this.inputHandler.setupKeyboardNavigation();
    }, 0);

    return `
      <div class="fraymotif-panel">
        ${fraymotifAbilities.map((ability, index) => `
            <div class="fraymotif-slot">
              <button class="fraymotif-ability-button" data-fraymotif-index="${index}" data-tooltip="${escapeHtml(this.getFraymotifTooltip(ability))}" data-tooltip-html="${escapeHtml(this.getFraymotifTooltipHtml(ability))}"></button>
              <div class="fraymotif-charge" data-fraymotif-charge="${index}" aria-hidden="true"></div>
            </div>
          `).join('')}

        <div class="fraymotif-notice">${escapeHtml(notice)}</div>

        <button class="fraymotif-back-button"></button>
      </div>
    `;
  },

  renderFragmotifBackground() {
    return '<div class="fraymotif-background"></div>';
  },

  showFraymotifUI() {
    this.focusedButtonIndex = 0;
    this.currentPhase = 'fraymotif';
    this.commandPrompt = '==> Choose a FRAYMOTIF...';
    this.fraymotifNotice = '';
    this.render();
  },

  // Back to the main strife menu (the BACK TO STRIFE button, or Esc: battleUIHandlers.js).
  closeFraymotifMenu() {
    this.currentPhase = 'selecting';
    this.commandPrompt = '==> What will you do?';
    this.fraymotifNotice = '';
    this.render();
  },

  handleFragmotifSelection(abilityIndex) {
    this.currentPhase = 'animating';
    this.commandPrompt = '==> Activating FRAYMOTIF...';
    this.render();

    if (this.onFragmotifSelected) {
      this.onFragmotifSelected(abilityIndex);
    }
  },

  // The Fraymotif background for the player (their own aspect's hexagon coloured in). Set after the background element
  // is rendered. The partner hexagons are layers inside it (buildPartnerHexes), shown on hover.
  fraymotifBackgroundUrl(playerId) {
    return `url('/games/switch/images/battleUI/${getFraymotifBackground(playerId)}')`;
  }
};
