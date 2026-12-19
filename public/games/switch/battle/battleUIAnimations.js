// battleUIAnimations.js: thin BattleUI wrappers over BattleAnimations (intro, damage, attack with result),
// the multi-hit message sequence, the input wait and the button cooldown.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

import { playStrifeAnimation } from './strifeAnims/index.js';
import { startBossVsScreen, strongestBoss } from './battleVsScreen.js';
import { characterDisplayName } from './battleNames.js';

export const animationMethods = {
  // A strife option's own animation (battle/strifeAnims/), played before its result shows. `done({ cancelled })` runs once:
  // at the end, or at once when another one replaces it or fxClear cuts it off. Only when it was cut off because its battle
  // closed (hidden, or a new battle opened) is `done` not passed on: that turn is over, it must not carry on into the next.
  playStrifeAnimation(id, info, done) {
    const serial = this.battleSerial;
    return playStrifeAnimation(this, id, info, (r) => {
      if (r && r.cancelled && (!this.isVisible || serial !== this.battleSerial)) return;
      if (done) done(r);
    });
  },

  // A fight with a boss opens on the VS screen (battleVsScreen.js); the strife intro starts when it ends. Other fights
  // go straight to the intro.
  playIntroAnimation(callback) {
    this.animations.setBattleUI(this);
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

  // A move's attack animation; a miss also plays the dodge (fxMiss). The callback runs when the animation ends.
  playAttackAnimationWithResult(isPlayer = false, moveData = null, didHit = true, callback) {
    if (!didHit) this.fxMiss(isPlayer);
    this.animations.playAttackAnimationWithResult(isPlayer, moveData, didHit, callback);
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
