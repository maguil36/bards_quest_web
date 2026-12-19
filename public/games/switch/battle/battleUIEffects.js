// battleUIEffects.js: combat feedback (damage/heal numbers, CRIT, MISS dodge, hit recoil and shake, stat arrows,
// status flash, faint/defeat, fraymotif flourish, charge pulse). Mixed into BattleUI.prototype by battleUI.js.
// Visual only: these read combatData and never change it. Every effect is a CSS animation removed by a timer,
// so nothing awaits them and input or message timers are never held. prefers-reduced-motion drops the movement.
// Stat arrows and status flashes fire from render(), so they land when the badge chip itself changes.

import { escapeHtml, STAT_BADGE_LABELS } from './battleUIShared.js';
import { playFraymotifAnimation, stopFraymotifFx, syncFraymotifAuras } from './fraymotifAnims/index.js';
import { stopStrifeFx } from './strifeAnims/index.js';

const FX_READY_CHARGE = 1000;

const reducedMotion = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Restart a class-driven animation and remove it after `ms` (per element and class).
function restartFx(el, cls, ms) {
  if (!el) return;
  el._fxTimers = el._fxTimers || {};
  clearTimeout(el._fxTimers[cls]);
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  el._fxTimers[cls] = setTimeout(() => el.classList.remove(cls), ms);
}

const sideState = (battler) => ({
  hp: battler.hp,
  stages: { ...(battler.stages || {}) },
  status: Object.keys(battler.statusEffects || {})
});

export const effectMethods = {
  // Baseline for diffs: called from show() before the first render, so the opening state makes no effects.
  fxBaseline(combatData) {
    this._fx = {
      player: sideState(combatData.player),
      enemy: sideState(combatData.enemy),
      charge: combatData.player.fraymotifCharge || 0,
    };
    this._fxCrit = false;
  },

  fxLayer() {
    let layer = document.getElementById('battleFxLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'battleFxLayer';
      document.body.appendChild(layer);
    }
    return layer;
  },

  // Removes every running effect (called from show() and hide()).
  fxClear() {
    stopFraymotifFx(this);
    stopStrifeFx(this);
    document.getElementById('battleFxLayer')?.replaceChildren();
    this.container?.classList.remove('fx-shake');
    this._fxCrit = false;
  },

  // Anchor for floats: a stat chip for stat arrows, else the side's sprite (top, middle or chip row).
  fxAnchor(side, selector) {
    // In a squad battle the chips of every battler are on the stage, so a chip is looked up in this side's own slot.
    const sprite = this.container?.querySelector(`.${side}-sprite-container`);
    const root = (this.squadView && sprite?.closest('.sq-slot')) || this.container;
    const el = (selector && root?.querySelector(selector)) || sprite;
    const rect = el?.getBoundingClientRect();
    if (rect && rect.width) {
      return { x: rect.left + rect.width / 2, top: rect.top + 6, mid: rect.top + rect.height / 2 };
    }
    const box = this.container?.getBoundingClientRect();
    if (!box) return { x: window.innerWidth / 2, top: window.innerHeight / 2, mid: window.innerHeight / 2 };
    return { x: box.left + box.width / 2, top: box.top + box.height / 3, mid: box.top + box.height / 2 };
  },

  fxFloat(side, text, cls, opts = {}) {
    const anchor = this.fxAnchor(side, opts.anchorSelector);
    const div = document.createElement('div');
    div.className = `fx-float ${cls}${this.squadView ? ' fx-squad' : ''}`;
    if (opts.color) div.style.color = opts.color;
    for (let i = 0; i < (opts.arrows || 0); i++) {
      const arrow = document.createElement('span');
      arrow.className = 'fx-arrow';
      div.appendChild(arrow);
    }
    div.appendChild(document.createTextNode(text));
    div.style.left = `${anchor.x + (opts.dx || 0)}px`;
    div.style.top = `${(opts.at === 'mid' ? anchor.mid : anchor.top) + (opts.dy || 0)}px`;
    if (opts.delay) div.style.animationDelay = `${opts.delay}ms`;
    this.fxLayer().appendChild(div);
    setTimeout(() => div.remove(), 1500 + (opts.delay || 0));
  },

  fxShake(px) {
    if (!this.container || reducedMotion()) return;
    this.container.style.setProperty('--fx-shake', `${px}px`);
    restartFx(this.container, 'fx-shake', 440);
  },

  fxCritFlash() {
    if (reducedMotion()) return;
    const flash = document.createElement('div');
    flash.className = 'fx-crit-flash';
    this.fxLayer().appendChild(flash);
    setTimeout(() => flash.remove(), 480);
  },

  // Called by the controller right after a move/strife/fraymotif resolves; consumed by the next damage change.
  noteAttackResult(result) {
    this._fxCrit = !!(result && result.critical);
  },

  // HP changes (from updateCombatData). opts.silent: a pre-attack snapshot, which resets the baseline only.
  // opts.tick: end-of-turn residual damage or heal, shown smaller and without shake.
  fxOnHpChange(combatData, opts = {}) {
    if (!this._fx) {
      this.fxBaseline(combatData);
      return;
    }

    ['player', 'enemy'].forEach((side) => {
      const battler = combatData[side];
      if (!battler) return;

      const before = this._fx[side].hp;
      this._fx[side].hp = battler.hp;
      if (opts.silent || before === undefined || battler.hp === before) return;

      const tick = opts.tick ? ' fx-tick' : '';
      if (battler.hp < before) {
        const amount = before - battler.hp;
        const crit = this._fxCrit;
        if (!opts.tick) this._fxCrit = false;

        this.fxFloat(side, `-${amount}`, `${crit ? 'fx-crit' : ''}${tick}`);
        if (crit && !opts.tick) {
          this.fxFloat(side, 'CRIT!', 'fx-crit-label', { delay: 120, dy: 26 });
          this.fxCritFlash();
        }
        if (!opts.tick) {
          const maxHp = battler.maxHp || before || 1;
          const frac = amount / maxHp;
          restartFx(this.container?.querySelector(`.${side}-sprite-container`),
            side === 'enemy' ? 'fx-push-right' : 'fx-push-left', 320);
          this.fxShake(Math.round(Math.min(12, 3 + frac * 30) + (crit ? 3 : 0)));
        }
      } else {
        this.fxFloat(side, `+${battler.hp - before}`, `fx-heal${tick}`);
      }

      if (before > 0 && battler.hp <= 0) this.fxFaint(side);
    });

    this.fxApplyPersistent(combatData, false);
  },

  fxFaint(side) {
    const container = this.container?.querySelector(`.${side}-sprite-container`);
    if (!container) return;
    if (side === 'enemy') {
      container.classList.add('fx-fainted');
      restartFx(container, 'fx-faint', 900);
    } else {
      container.classList.add('fx-defeated');
      restartFx(container, 'fx-defeat', 1000);
    }
  },

  // Holds the end states (fainted, defeated, ANTHEM ready) across re-renders.
  fxApplyPersistent(combatData, justReady) {
    if (!this.container) return;
    const enemyC = this.container.querySelector('.enemy-sprite-container');
    const playerC = this.container.querySelector('.player-sprite-container');
    enemyC?.classList.toggle('fx-fainted', combatData.enemy.hp <= 0);
    playerC?.classList.toggle('fx-defeated', combatData.player.hp <= 0);

    if (justReady) {
      const anthem = this.container.querySelector('[data-action="anthem"]');
      restartFx(anthem, 'fx-charge-pulse', 1900);
    }
  },

  // Redraws only the stat/status chips (no full render, so the button cooldown and attack timers are untouched).
  // Called from updateCombatData, so a stat change shows on its chip when the change lands, not at the next render.
  fxRefreshBadges() {
    const cd = this.combatData;
    if (!cd || !this.container) return;
    ['player', 'enemy'].forEach((side) => {
      const html = this.renderBattlerBadges(cd[side], side);
      const current = this.container.querySelector(`.battler-badges-${side}`);
      if (current) {
        if (html) current.outerHTML = html;
        else current.remove();
      } else if (html) {
        // Chips live inside their HP panel, above the bar (see renderBattleField).
        this.container.querySelector(`.${side}-panel`)?.insertAdjacentHTML('afterbegin', html);
      }
    });
    this.fxAfterRender();
  },

  // Runs after every render: stage changes (arrows), new status effects (flash), and charge becoming ready.
  fxAfterRender() {
    const cd = this.combatData;
    if (!cd || !this._fx) return;

    ['player', 'enemy'].forEach((side) => {
      const battler = cd[side];
      const prev = this._fx[side];
      const prevStages = prev.stages || {};
      const nowStages = battler.stages || {};
      const changes = [];

      new Set([...Object.keys(prevStages), ...Object.keys(nowStages)]).forEach((stat) => {
        const delta = (nowStages[stat] || 0) - (prevStages[stat] || 0);
        if (Math.abs(delta) > 1e-9) changes.push({ stat, delta });
      });

      changes.forEach((change, i) => {
        const label = STAT_BADGE_LABELS[change.stat] || change.stat.toUpperCase();
        const up = change.delta > 0;
        this.fxFloat(side, label, `fx-stat ${up ? 'fx-stat-up' : 'fx-stat-down'}`, {
          arrows: Math.min(3, Math.max(1, Math.ceil(Math.abs(change.delta)))),
          anchorSelector: `[data-fx-stat="${change.stat}"]`,
          at: 'mid',
          delay: i * 140
        });
        // The chip that changed pops too (3 stepped frames).
        const sprite = this.container?.querySelector(`.${side}-sprite-container`);
        const root = (this.squadView && sprite?.closest('.sq-slot')) || this.container;
        restartFx(root?.querySelector(`[data-fx-stat="${change.stat}"]`), 'chip-pop', 360);
      });
      prev.stages = { ...nowStages };

      const statusNow = Object.keys(battler.statusEffects || {});
      const newStatus = statusNow.filter(key => !(prev.status || []).includes(key));
      newStatus.forEach((key) => {
        const label = key.replace(/([A-Z])/g, ' $1').toUpperCase();
        restartFx(this.container?.querySelector(`.${side}-sprite-container`), 'fx-status-flash', 600);
        this.fxFloat(side, `${label}!`, 'fx-status', {
          anchorSelector: `[data-fx-status="${key}"]`,
          at: 'mid',
          delay: 150
        });
      });
      prev.status = statusNow;
    });

    const charge = cd.player.fraymotifCharge || 0;
    const justReady = charge >= FX_READY_CHARGE && this._fx.charge < FX_READY_CHARGE;
    this._fx.charge = charge;
    this.fxApplyPersistent(cd, justReady);
    syncFraymotifAuras(this);
  },

  fxMiss(attackerIsPlayer) {
    const side = attackerIsPlayer ? 'enemy' : 'player';
    // Same moment the physical impact lands (250ms into the lunge), so the sidestep reads as the dodge.
    setTimeout(() => {
      restartFx(this.container?.querySelector(`.${side}-sprite-container`),
        side === 'enemy' ? 'fx-dodge-right' : 'fx-dodge-left', 380);
      this.fxFloat(side, 'MISS', 'fx-miss');
    }, 250);
  },

  // The Fraymotif's own animation (battle/fraymotifAnims). Resolves { cancelled } when it ends or the battle hides.
  playFraymotifAnimation(args) {
    return playFraymotifAnimation(this, args);
  },

  // Full-screen fraymotif flourish with the move name, in the character's aspect colour. Never blocks.
  playFraymotifFlourish(name, color = '#ffd700') {
    if (!this.container || this.container.style.display === 'none') return;
    const el = document.createElement('div');
    el.className = 'fx-flourish';
    el.style.setProperty('--fx-color', color);
    el.innerHTML = `
      <div class="fx-flourish-bar fx-flourish-top"></div>
      <div class="fx-flourish-bar fx-flourish-bottom"></div>
      <div class="fx-flourish-sweep"></div>
      <div class="fx-flourish-name">${escapeHtml(String(name).toUpperCase())}</div>
    `;
    this.fxLayer().appendChild(el);
    setTimeout(() => el.remove(), reducedMotion() ? 600 : 1700);
  }
};
