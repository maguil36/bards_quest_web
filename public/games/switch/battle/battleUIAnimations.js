// battleUIAnimations.js: thin BattleUI wrappers over BattleAnimations (intro, damage, victory, attack with result),
// the multi-hit message sequence, the input wait and the button cooldown.
// Methods are mixed into BattleUI.prototype by battleUI.js; `this` is the BattleUI instance.

export const animationMethods = {
  playIntroAnimation(callback) {
    this.animations.setBattleUI(this);
    this.animations.playIntroAnimation(
      callback,
      (prompt) => {
        this.commandPrompt = prompt;
        this.render();
      },
      this.combatData.player.name || this.combatData.player.id
    );
  },

  playDamageAnimation(isPlayer = false) {
    this.animations.playDamageAnimation(isPlayer);
  },

  playVictoryAnimation(callback) {
    this.animations.playVictoryAnimation(
      callback,
      (prompt) => {
        this.commandPrompt = prompt;
      }
    );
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
  showMultiHitMessages(attackerName, moveName, hitData, finalCallback, isPlayerAttacking = true) {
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

    this.textRenderer.showMultiHitMessages(attackerName, moveName, hitData, finalCallback, context);
  },

  // The strife buttons are disabled for 4.5 s after each render; the class dims them (battleEffects.css).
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
