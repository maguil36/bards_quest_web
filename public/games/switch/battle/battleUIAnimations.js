// battleUIAnimations.js: intro, strife title, damage, victory and attack animations, multi-hit messages, input wait and button cooldown.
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
      this.combatData.player.name
    );
  },

  showStrifeTitle(callback) {
    this.animations.showStrifeTitle(callback);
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

  playAttackAnimation(isPlayer = false, moveData = null, callback) {
    console.log('[BATTLEUI WRAPPER] Received:', { isPlayer, moveData, callback: typeof callback });
    if (typeof moveData === 'function') {
      console.log('[BATTLEUI WRAPPER] moveData is function, swapping parameters');
      callback = moveData;
      moveData = null;
    }
    console.log('[BATTLEUI WRAPPER] Passing to animations:', { isPlayer, moveData, callback: typeof callback });
    this.animations.playAttackAnimation(isPlayer, moveData, callback);
  },

  playAttackAnimationWithResult(isPlayer = false, moveData = null, didHit = true, callback) {
    console.log('[BATTLEUI WRAPPER] playAttackAnimationWithResult:', { isPlayer, moveData, didHit, callback: typeof callback });
    if (!didHit) this.fxMiss(isPlayer);
    this.animations.playAttackAnimationWithResult(isPlayer, moveData, didHit, callback);
  },

  waitForInput(callback, timeout = 5000) {
    this.textRenderer.waitForInput(callback, this.container, timeout);
  },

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

  startButtonCooldown() {
    this.buttonCooldownActive = true;
    // render() restarts the cooldown, so drop the old timer or it ends this one early.
    clearTimeout(this.cooldownTimer);
    this.container?.classList.add('cooling-down');
    console.log('[COOLDOWN] Button cooldown started - Duration: 4.5s');
    console.log('[COOLDOWN] Cooldown active:', this.buttonCooldownActive);

    this.cooldownTimer = setTimeout(() => {
      this.buttonCooldownActive = false;
      this.container?.classList.remove('cooling-down');
      console.log('[COOLDOWN] Button cooldown ended!');
      console.log('[COOLDOWN] Cooldown active:', this.buttonCooldownActive);
    }, this.cooldownDuration);
  }
};
