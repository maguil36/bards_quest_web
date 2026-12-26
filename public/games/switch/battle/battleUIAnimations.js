// battleUIAnimations.js: thin BattleUI wrappers over BattleAnimations (intro, damage, attack with result),
// the multi-hit message sequence, the input wait and the button cooldown.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { playStrifeAnimation } from './strifeAnims/index.js';
import { startBossVsScreen, strongestBoss } from './battleVsScreen.js';
import { characterDisplayName } from './battleNames.js';
import { playSpriteAnim, preloadAnims, isSpriteAnimReady } from './battleSpriteAnim.js';
import { playItemFx } from './battleEnemyFx.js';

// Damaging strife options that strike with the weapon: its frame animation plays alongside the option's own sequence.
const WEAPON_STRIFE = new Set(['aggrieve', 'assault', 'assail', 'annihilate']);
// Start of an attack to its impact when no frame animation plays (the 5 frames of battleAnimations.js).
const IMPACT_MS = 200;

export const animationMethods = {
  // A strife option's own animation (battle/strifeAnims/), played before its result shows. `done({ cancelled })` runs once:
  // at the end, or at once when another one replaces it or fxClear cuts it off. Only when it was cut off because its battle
  // closed (hidden, or a new battle opened) is `done` not passed on: that turn is over, it must not carry on into the next.
  playStrifeAnimation(id, info, done) {
    const serial = this.battleSerial;
    this.playWeaponStrifeAnim(id);
    return playStrifeAnimation(this, id, info, (r) => {
      if (r && r.cancelled && (!this.isVisible || serial !== this.battleSerial)) return;
      if (done) done(r);
    });
  },

  // A fight with a boss opens on the VS screen (battleVsScreen.js); the strife intro starts when it ends. Other fights
  // go straight to the intro.
  playIntroAnimation(callback) {
    this.animations.setBattleUI(this);
    // The frame animations of everyone in the fight load now, so the first attack can play them (battleSpriteAnim.js).
    const squad = this.squadView ? [...this.squadView.allies, ...this.squadView.enemies] : [];
    preloadAnims([...squad, this.combatData.player, this.combatData.enemy].filter(Boolean).map((b) => b.id));
    const playerName = this.combatData.player.name || this.combatData.player.id;
    const startIntro = () => this.animations.playIntroAnimation(
      callback,
      (prompt) => {
        this.commandPrompt = prompt;
        this.render();
      },
      playerName
    );
    const boss = strongestBoss(this.squadView ? this.squadView.enemies : [this.combatData.enemy]);
    if (!boss) {
      startIntro();
      return;
    }
    this.cancelBossVs();
    const serial = this.battleSerial;
    const vs = startBossVsScreen({
      playerId: this.combatData.player.id,
      playerName: characterDisplayName(this.combatData.player.id),
      boss,
      startIntro: () => {
        if (this.bossVs === vs) this.bossVs = null;
        if (serial === this.battleSerial && this.isVisible) startIntro();
      },
    });
    this.bossVs = vs;
  },

  // Ends a VS screen that is still playing (the battle closed or a new one opened).
  cancelBossVs() {
    if (this.bossVs) {
      this.bossVs.cancel();
      this.bossVs = null;
    }
  },

  playDamageAnimation(isPlayer = false) {
    this.animations.playDamageAnimation(isPlayer);
  },

  // The acting sprite of a side: the 1 vs 1 sprite, or the acting pair's sprite in a squad battle (battleUIParty.js).
  actingSpriteImg(isPlayer) {
    return this.container ? this.container.querySelector(isPlayer ? '.player-sprite img' : '.enemy-sprite img') : null;
  },

  // The frame animation key of an attack: an enemy item's id, the player's 'rpg' (Alexis's RPG weapon equipped) or 'attack'.
  // A plain enemy move has none.
  attackAnimKey(battler, moveData, isPlayer) {
    if (!battler) return null;
    if (moveData && moveData.itemId !== undefined) return moveData.itemId;
    if (isPlayer) return battler.weapon === 'rpg' ? 'rpg' : 'attack';
    return null;
  },

  // { img, id, key, battler } when this attack has a frame animation ready to play now, else null. Damaging moves and items only.
  attackSpritePlan(isPlayer, moveData) {
    const isItem = !isPlayer && !!moveData && moveData.itemId !== undefined;
    if (!isItem && !(moveData && moveData.power > 0)) return null;
    const battler = this.combatData && this.combatData[isPlayer ? 'player' : 'enemy'];
    const key = this.attackAnimKey(battler, moveData, isPlayer);
    if (!key) return null;
    const img = this.actingSpriteImg(isPlayer);
    return img && isSpriteAnimReady(battler.id, key) ? { img, id: battler.id, key, battler } : null;
  },

  // An enemy item's effect (battleEnemyFx.js) at its strike. A failure only skips the picture; it never reaches the battle.
  fireItemFx(moveData, isPlayer, extra = {}) {
    const battler = this.combatData && this.combatData[isPlayer ? 'player' : 'enemy'];
    if (isPlayer || !battler || typeof playItemFx !== 'function') return;
    const target = this.container ? this.container.querySelector('.player-sprite img') : null;
    try {
      const p = playItemFx({
        itemId: moveData.itemId,
        enemyId: battler.id,
        userEl: this.actingSpriteImg(false),
        targetEls: target ? [target] : [],
        crit: !!extra.crit,
        hits: extra.hits || 1,
        phase: extra.charging ? 'charge' : 'strike',
      });
      if (p && typeof p.catch === 'function') p.catch((err) => console.error('[ENEMY FX]', err));
    } catch (err) {
      console.error('[ENEMY FX]', err);
    }
  },

  // A move's attack animation; a miss also plays the dodge (fxMiss). The callback runs when the animation ends.
  // extra (optional): { crit, hits, charging, land }. land() runs at the impact when a frame animation plays (the HP change then
  // lands with the hit); it is not called without one, so the battle keeps its old timing. A charging item (a sniper's windup) only
  // plays its pose.
  playAttackAnimationWithResult(isPlayer = false, moveData = null, didHit = true, callback, extra = {}) {
    if (!didHit) this.fxMiss(isPlayer);
    const done = callback || (() => {});
    const isItem = !isPlayer && !!moveData && moveData.itemId !== undefined;
    const plan = this.attackSpritePlan(isPlayer, moveData);

    if (isItem && extra.charging) {
      if (plan) playSpriteAnim(plan.img, plan.id, plan.key, { onStrike: () => this.fireItemFx(moveData, isPlayer, extra) }).then(done);
      else { this.fireItemFx(moveData, isPlayer, extra); done(); }
      return;
    }

    // An item that does no damage: its pose is the animation. A stat change it makes follows as before.
    if (isItem && plan && !(moveData.power > 0)) {
      playSpriteAnim(plan.img, plan.id, plan.key, { onStrike: () => this.fireItemFx(moveData, isPlayer, extra) }).then(() => {
        if (moveData.effect && moveData.effect.type === 'statChange') this.animations.playAttackAnimationWithResult(isPlayer, moveData, didHit, done);
        else done();
      });
      return;
    }

    let strike = null;
    if (plan) {
      // The impact (flash, knock, damage shake) and the HP change land on the strike frame.
      strike = (hit) => playSpriteAnim(plan.img, plan.id, plan.key, {
        onStrike: () => {
          hit();
          if (isItem) this.fireItemFx(moveData, isPlayer, extra);
          if (extra.land) extra.land();
        },
      });
    } else if (isItem) {
      strike = (hit) => setTimeout(() => { hit(); this.fireItemFx(moveData, isPlayer, extra); }, IMPACT_MS);
    }
    this.animations.playAttackAnimationWithResult(isPlayer, moveData, didHit, done, strike);
  },

  // A damaging strife option with the weapon: its weapon frame animation plays alongside the option's own sequence
  // (battle/strifeAnims/), which keeps its own timing.
  playWeaponStrifeAnim(id) {
    if (!WEAPON_STRIFE.has(id)) return;
    const battler = this.combatData && this.combatData.player;
    const key = this.attackAnimKey(battler, null, true);
    const img = this.actingSpriteImg(true);
    if (battler && key && img && isSpriteAnimReady(battler.id, key)) playSpriteAnim(img, battler.id, key);
  },

  waitForInput(callback, timeout = 5000) {
    this.textRenderer.waitForInput(callback, this.container, timeout);
  },

  // Prints a multi-hit move's hits one by one. Each hit moves the HP snapshot so the bars match the text.
  showMultiHitMessages(attackerName, moveName, hitData, finalCallback, isPlayerAttacking = true, color = '#0f0') {
    const combat = this.gameState.combatSystem;
    const context = {
      onRender: () => this.render(),
      container: this.container,
      onUpdateHpSnapshot: (snapshotHp) => {
        const player = combat.player;
        const enemy = combat.enemy;
        const snapshotPlayer = isPlayerAttacking
          ? { ...player }
          : { ...player, hp: snapshotHp };
        const snapshotEnemy = isPlayerAttacking
          ? { ...enemy, hp: snapshotHp }
          : { ...enemy };
        this.updateCombatData({ player: snapshotPlayer, enemy: snapshotEnemy });
      }
    };

    this.textRenderer.showMultiHitMessages(attackerName, moveName, hitData, finalCallback, { ...context, color });
  },

  // The strife buttons are disabled for 600 ms after each render (a mash guard); the class dims them (battle/battleEffects.css).
  // Buttons only exist in the 'intro' and 'selecting' phases (renderActionPanel), so a turn in progress has no menu to click.
  startButtonCooldown() {
    this.buttonCooldownActive = true;
    // render() restarts the cooldown, so drop the old timer or it ends this one early.
    clearTimeout(this.cooldownTimer);
    this.container?.classList.add('cooling-down');

    this.cooldownTimer = setTimeout(() => {
      this.buttonCooldownActive = false;
      this.container?.classList.remove('cooling-down');
    }, this.cooldownDuration);
  }
};
