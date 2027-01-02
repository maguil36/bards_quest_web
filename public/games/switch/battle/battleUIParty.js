// battleUIParty.js: the party / squad view of the battle screen (up to 4 allies and 4 enemies) and the target step.
// A squad battle is the 1 vs 1 stage zoomed out: every ally stands lower left and every enemy lower right (mirrored, the map guard
// in front), each at half the 1 vs 1 sprite size, with a compact HP pill, name and stat/status chips by its feet. The ally whose
// menu is open and the enemy being targeted carry a pixel marker (a chevron in its own colour / a red reticle, a floor ring, a rim). The acting pair (combatData.player
// and combatData.enemy) also carry the 1 vs 1 classes (.player-sprite-container / .player-sprite and the enemy twins), so every
// effect, animation and Fraymotif animation finds them through the same selectors as in 1 vs 1 and plays at their real position.
// A 1 vs 1 battle has no squad view and none of this is drawn. Positions come from CSS classes (css/switch-battle-party.css);
// HP widths are set by CSSOM in refreshRoster (no style attributes, the site CSP).
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { escapeHtml } from './battleUIShared.js';
import { battlerName } from './battleNames.js';
import { vialMarkup, setVial, paintVial } from './battleVial.js';
import { chargeColor } from './fraymotifStyle.js';
import { TOUCH } from '../gameKeys.js';

// The colour of the markers (css/switch-battle-party.css, --sq-mark): an ally's own colour (its Fraymotif charge colour), red
// on an enemy (the strife effects' red).
const ENEMY_MARK = '#ff1744';
const markColor = (b, kind) => (kind === 'ally' ? chargeColor(b.id) : ENEMY_MARK);

// Sprite file of a combatant id (the archagent art has a capital A in its file name).
export const spriteUrl = (id) => `/games/switch/images/battleUI/battle_sprites/${id === 'derseArchagent' ? 'derseArchAgent' : id}_idle_0.png`;

// Card names: no "derse" prefix ('DerseGuard B' is GUARD B), so four fit in a row.
const displayName = (b) => String((b.isPlayer ? (b.name || b.id) : b.name) || b.id).replace(/^derse\s*/i, '').toUpperCase();

export const partyMethods = {
  // allies / enemies: the live battler lists, or null for a 1 vs 1 battle.
  setSquadView(allies, enemies) {
    this.squadView = allies ? { allies, enemies } : null;
    this.targetMode = null;
  },

  // Lights the enemies in a blast's radius around `centre` (an enemy battler, or null to clear): 1 slot away is .sq-blast-1,
  // 2 slots away is .sq-blast-2, the centre is .sq-blast-0 (Cosmic Canon). Cleared on every call first.
  setBlastPreview(centre) {
    if (!this.container) return;
    const slots = this.container.querySelectorAll('.sq-slot[data-side="enemy"]');
    const centreSlot = centre && this.squadView ? this.squadView.enemies.indexOf(centre) : -1;
    slots.forEach((el) => {
      el.classList.remove('sq-blast-0', 'sq-blast-1', 'sq-blast-2');
      const d = centreSlot < 0 ? -1 : Math.abs(Number(el.dataset.slot) - centreSlot);
      if (d >= 0 && d <= 2) el.classList.add(`sq-blast-${d}`);
    });
  },

  // The acting pair changed (the next ally is commanded, an action of another combatant starts): the big stage and the
  // HP baselines move to the new pair and the screen is redrawn.
  setActors(cs) {
    this.combatData = { ...(this.combatData || {}), player: cs.player, enemy: cs.enemy };
    this.lastPlayerHP = cs.player.hp;
    this.lastEnemyHP = cs.enemy.hp;
    this.fxBaseline(this.combatData);
    this.render();
  },

  // ---- The stage ----

  // Do two battler objects stand for the same combatant? (combatData can hold a snapshot copy of the live battler.)
  sameBattler(a, b) {
    return !!a && !!b && (a === b || (a.id === b.id && a.name === b.name));
  },

  // The marker is shown while a menu or the target step is open, not while a turn plays out.
  squadMarks() {
    const phase = this.currentPhase;
    return { ally: ['selecting', 'target', 'potion', 'potionTarget', 'alternate'].includes(phase), enemy: phase === 'target' };
  },

  // The battlefield of a squad battle: everyone on the stage. Replaces renderBattleField's two-sprite field.
  renderSquadField() {
    const { allies, enemies } = this.squadView;
    const cd = this.combatData;
    const marks = this.squadMarks();
    const unit = (b, kind, i) => {
      const side = kind === 'ally' ? 'player' : 'enemy';
      const actor = this.sameBattler(b, cd[side]);
      const src = actor ? cd[side] : b;
      // Both sides fill their columns from the inside out: slot 0 is the one nearest the other side (columns a0..a3 run
      // left to right, so the allies' slot 0 is a3).
      const col = kind === 'ally' ? 3 - i : i;
      const classes = ['sq-slot', `sq-${kind}`, `sq-${kind === 'ally' ? 'a' : 'e'}${col}`, `sq-r${i % 2}`];
      if (marks[kind] && actor) classes.push('sq-mark');
      if (src.hp <= 0) classes.push('sq-down');
      return `
        <div class="${classes.join(' ')}" data-side="${kind}" data-slot="${i}">
          <div class="sq-arrow"></div>
          <div class="sq-hp">${vialMarkup('sq-vial', false)}</div>
          <div class="sq-unit${actor ? ` ${side}-sprite-container` : ''}">
            <div class="${actor ? `${side}-sprite` : 'sq-sprite'}"><img src="${spriteUrl(b.id)}" alt="" class="battle-sprite-img"></div>
            <div class="sq-reticle"></div>
          </div>
          <div class="sq-panel">
            <div class="sq-name">${escapeHtml(displayName(b))}</div>
            ${this.renderBattlerBadges(src, actor ? side : 'mini')}
          </div>
        </div>`;
    };
    return `<div class="battlefield">${enemies.map((e, i) => unit(e, 'enemy', i)).join('')}${allies.map((a, i) => unit(a, 'ally', i)).join('')}</div>`;
  },

  // The one-line banner over the enemies.
  renderSquadBanner() {
    if (!this.squadView || this.currentPhase === 'fraymotif') return '';
    const text = this.squadBannerText();
    if (!text) return '';
    // The name in the marker colour (the commanded ally's, or red while picking a target), the rest white.
    const name = text.name ? `<span class="sq-banner-name">${escapeHtml(text.name)}</span>` : '';
    return `<div class="sq-banner">${name}${escapeHtml(text.rest)}</div>`;
  },

  // { name, rest }: the coloured lead word(s) and the rest of the banner line, or null.
  squadBannerText() {
    if (this.targetMode) return { name: 'PICK A TARGET', rest: TOUCH ? '   TAP ONE   B: BACK' : '   ARROWS   ENTER   ESC' };
    if (this.currentPhase === 'selecting' && this.squadView && this.squadView.allies.filter(a => a.hp > 0).length > 1) {
      return { name: displayName(this.combatData.player), rest: `'S TURN${this.canCancelCommand ? (TOUCH ? '   B: BACK' : '   ESC: BACK') : ''}` };
    }
    return null;
  },

  // HP pill widths, fainted look and chips of every battler (CSSOM, so the markup carries no style attribute). The acting pair
  // reads combatData (which can be a snapshot that shows only the hits landed so far), the rest the live battlers.
  // Also called from updateHealthBars and updateCombatData.
  refreshRoster() {
    if (!this.squadView || !this.container) return;
    const cd = this.combatData;
    const banner = this.container.querySelector('.sq-banner');
    if (banner && cd) banner.style.setProperty('--sq-mark', this.targetMode ? ENEMY_MARK : markColor(cd.player, 'ally'));
    const lists = { ally: this.squadView.allies, enemy: this.squadView.enemies };
    this.container.querySelectorAll('.sq-slot').forEach((el) => {
      const kind = el.dataset.side;
      const side = kind === 'ally' ? 'player' : 'enemy';
      const live = lists[kind][Number(el.dataset.slot)];
      if (!live) return;
      const actor = cd && this.sameBattler(live, cd[side]);
      const b = actor ? cd[side] : live;
      const pct = Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100));
      const vial = el.querySelector('.hp-vial');
      if (vial) {
        paintVial(vial, b, side);
        const key = `${kind}${el.dataset.slot}`;
        setVial(vial, pct / 100, this.vialPrev[key]);
        this.vialPrev[key] = pct / 100;
      }
      el.classList.toggle('sq-down', b.hp <= 0);
      el.style.setProperty('--sq-mark', markColor(b, kind));
      if (kind === 'enemy') this.syncTargetLabel(el, live);
      const panel = el.querySelector('.sq-panel');
      const badges = panel.querySelector('.battler-badges');
      const html = this.renderBattlerBadges(b, actor ? side : 'mini');
      if (badges && html) badges.outerHTML = html;
      else if (badges) badges.remove();
      else if (html) panel.insertAdjacentHTML('beforeend', html);
    });
  },

  // Austine's amulet: the ally an enemy has locked on for this round, shown as "→ Name" under the enemy (CSS .sq-target-label).
  syncTargetLabel(el, enemy) {
    const unit = el.querySelector('.sq-unit');
    if (!unit) return;
    const target = enemy.lockedTarget && enemy.lockedTarget.hp > 0 && enemy.hp > 0 ? enemy.lockedTarget : null;
    let label = unit.querySelector('.sq-target-label');
    if (!target) { if (label) label.remove(); return; }
    if (!label) {
      label = document.createElement('div');
      label.className = 'sq-target-label';
      unit.appendChild(label);
    }
    const text = `\u2192 ${battlerName(target)}`;
    if (label.textContent !== text) label.textContent = text;
  },

  // ---- The target step ----

  // Lets the player pick one of `candidates` (living enemies) with the arrows or a click. `current` starts highlighted.
  // handlers: onMove(enemy) as the highlight moves, onPick(enemy) on ENTER / SPACE / click, onCancel() on Escape.
  beginTargetSelect(candidates, current, handlers) {
    this.targetMode = { candidates, index: Math.max(0, candidates.indexOf(current)), ...handlers };
    this.currentPhase = 'target';
    this.render();
    this.targetMode.onMove(candidates[this.targetMode.index]);
  },

  // Moves the highlight by `step` (wraps) and tells the controller.
  moveTarget(step) {
    const tm = this.targetMode;
    if (!tm) return;
    tm.index = (tm.index + step + tm.candidates.length) % tm.candidates.length;
    tm.onMove(tm.candidates[tm.index]);
  },

  pickTarget(enemy = null) {
    const tm = this.targetMode;
    if (!tm) return;
    const pick = enemy || tm.candidates[tm.index];
    this.targetMode = null;
    tm.onPick(pick);
  },

  cancelTarget() {
    const tm = this.targetMode;
    if (!tm) return;
    this.targetMode = null;
    tm.onCancel();
  },

  // Living enemies on the stage take a click in the target step.
  attachSquadHandlers() {
    if (!this.squadView) return;
    this.container.querySelectorAll('.sq-slot[data-side="enemy"]').forEach((el) => {
      el.addEventListener('click', () => {
        const tm = this.targetMode;
        const enemy = this.squadView.enemies[Number(el.dataset.slot)];
        if (tm && enemy && tm.candidates.includes(enemy)) this.pickTarget(enemy);
      });
    });
  },

  // Keys of the target step and of "back to the previous ally" (capture phase, so the menu and the settings window never
  // see them).
  setupPartyKeys() {
    document.addEventListener('keydown', (e) => {
      if (!this.isVisible || !this.squadView) return;
      if (this.targetMode) {
        // The enemies run left to right (the map guard, slot 0, is nearest the allies), so right is the next one in the list.
        const keys = { ArrowRight: 1, d: 1, D: 1, ArrowDown: 1, s: 1, S: 1, ArrowLeft: -1, a: -1, A: -1, ArrowUp: -1, w: -1, W: -1 };
        if (keys[e.key] !== undefined) {
          e.preventDefault(); e.stopImmediatePropagation();
          if (!e.repeat) this.moveTarget(keys[e.key]);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault(); e.stopImmediatePropagation();
          if (!e.repeat) this.pickTarget();
        } else if (e.key === 'Escape') {
          e.preventDefault(); e.stopImmediatePropagation();
          this.cancelTarget();
        }
        return;
      }
      if (e.key === 'Escape' && !e.repeat && this.currentPhase === 'selecting' && this.canCancelCommand && this.onCancelCommand) {
        if (this.onCancelCommand()) { e.preventDefault(); e.stopImmediatePropagation(); }
      }
    }, true);
  }
};
