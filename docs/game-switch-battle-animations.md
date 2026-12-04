# Switch battle: animations, effects and battle CSS

Covers what the player sees during a fight: the intro, the attack and damage animations, the victory and strife title, the feedback effects (damage numbers, crits, misses, stat arrows, faints, the Fraymotif flourish), and the CSS that styles them. Two layers do this work. `battleAnimations.js` runs the sprite and timeline animations. `battleUIEffects.js` adds feedback effects that are pure CSS and never block the game.

## How it connects

- `BattleUI` creates `this.animations = new BattleAnimations()` and gives it the battle container (`setContainer`) and the UI (`setBattleUI`).
- `battleUIAnimations.js` is the `BattleUI` mixin that wraps those calls: `playIntroAnimation`, `playAttackAnimationWithResult`, `playDamageAnimation`, `playVictoryAnimation`, plus `showMultiHitMessages`, `waitForInput` and `startButtonCooldown`.
- `BattleController` calls those wrappers with a callback. The callback runs when the animation ends, and that is how the turn moves on. For example, `useCombatMove` calls `playAttackAnimationWithResult(true, move, didHit, callback)`, and the callback continues the enemy turn.
- `battleUIEffects.js` is called from the same places (`noteAttackResult`, `fxOnHpChange`, `fxFaint`, `fxAfterRender`, and so on) and runs alongside them. Its effects never change combat data.

## Two rules the code follows

1. **Feedback effects do not block.** Each `battleUIEffects.js` effect is a CSS class added to an element and removed by a timer. Nothing awaits them, and input and message timers are not held for them.
2. **Reduced motion is respected.** `reducedMotion()` in `battleUIEffects.js` checks `prefers-reduced-motion`. When it is set, the shake and float effects are skipped. `css/switch-battle-fx.css` has a matching `@media (prefers-reduced-motion: reduce)` block that drops the sprite and window movement.

## Attack and damage (`battleAnimations.js`)

| Method | What it plays |
|--------|---------------|
| `playIntroAnimation`, `startIntroSequence` | The opening sequence: sprites in, the command prompt appears when done. |
| `playAttackAnimationWithResult` | Picks physical or ranged, and plays the hit or miss version based on `didHit`. |
| `playPhysicalAttackAnimation` | The attacker lunges and the defender recoils. |
| `playRangedAttackAnimation` | A projectile element (`div`) travels to the defender. Used for ranged moves. |
| `playBuffAnimation`, `playDebuffAnimation` | Stat-up and stat-down visuals on the user or the target. |
| `playDamageAnimation` | The defender's damage flash and shake. |
| `animateHealthBar(type, oldHP, newHP, maxHP, container)` | Drains or fills the HP bar step by step. |
| `playStatWaveEffect(target, statChange, isPlayer, callback)` | Rising or falling stat waves on the battler. |
| `playVictoryAnimation` | The enemy's defeat and the victory flash. |

Each method takes a callback. The turn continues only when the callback runs, so the timing of the combat is tied to the animation.

## Feedback effects (`battleUIEffects.js`)

Mixed into `BattleUI.prototype` by `battleUI.js`. The main pieces:

- **Numbers:** `fxFloat` shows damage, heal and stat numbers that rise and fade.
- **Hits:** `fxShake` shakes the hit battler; `noteAttackResult` records whether the attack hit, so `fxMiss` can show MISS for a dodge.
- **Crits:** `fxCritFlash` flashes the battler and shows CRIT.
- **HP changes:** `fxOnHpChange` decides what to show from the HP change (damage, heal, or none).
- **Faints:** `fxFaint` sinks and fades an enemy. The player's defeat greys out and sinks less, since the fight is over for them.
- **Stat arrows:** `fxApplyPersistent` and `fxRefreshBadges` keep stat chips in sync after stage changes.
- **Charge:** the charge pulse on the Fraymotif meter, and `playFraymotifFlourish` for a Fraymotif's entrance.
- **Layer control:** `fxBaseline(combatData)` sets the starting state when the battle is shown, `fxClear()` removes effects when it hides, `restartFx` restarts an effect that is already playing, and `fxAfterRender` re-attaches effects after `render()` rebuilds the DOM.

## Battle CSS

Two stylesheets.

`battle/battleEffects.css` (loaded first among the battle sheets) holds the battle motion styling:

- `#combatUI`, the battle container.
- `.damage-shake`, `.victory-flash`, and the `float`, `bounce` and `pulse` keyframes.
- `.stat-wave`, `.stat-wave-up`, `.stat-wave-down`, `.stat-wave-1` to `-3`, the stat wave effect (classes built in `battleAnimations.js`).
- Strife button cooldown styling (the greyed-out state while buttons are on cooldown).

`css/switch-battle.css` holds the static layout of the battle markup (field, HP bars, action menu, log, Fraymotif menu, tooltip, the "Press SPACE" prompt). Values that change are set with CSSOM, so no `style=` attribute is written from HTML strings.

`css/switch-battle-fx.css` (loaded after `switch-battle.css`) holds the feedback styling:

- Stat and status chips: `.battler-badges`, `.battler-badges-player`, `.battler-badges-enemy`, `.battler-chip`, `.chip-up`, `.chip-down`, `.chip-status`, `.chip-more`, `.chip-label`, `.chip-count`. Pixel triangles are drawn in CSS (no font glyphs).
- Floating numbers and stat arrows.
- Sprite and window motion, and the faint and defeat states.
- A `@media (prefers-reduced-motion: reduce)` block that removes the movement effects.

## Files

| File | What it does |
|------|--------------|
| `battle/battleAnimations.js` | Classic script. `BattleAnimations`: intro, attack (physical, ranged, hit or miss), buff and debuff, damage, victory, health bar, stat waves. |
| `battle/battleUIAnimations.js` | `BattleUI` mixin: wrappers over `BattleAnimations`, multi-hit messages, input wait, button cooldown. |
| `battle/battleUIEffects.js` | `BattleUI` mixin: visual-only feedback (numbers, shake, crit and miss flashes, stat arrows, faints, Fraymotif flourish, charge pulse). Never changes combat data. |
| `battle/battleEffects.css` | Battle motion CSS: `#combatUI`, shake, victory flash, sprite keyframes, stat waves, cooldown look. |
| `css/switch-battle.css` | Static battle layout: field, HP bars, action menu, log, Fraymotif menu, tooltip, the continue prompt. |
| `css/switch-battle-fx.css` | Feedback CSS: stat and status chips, floating numbers, sprite motion, faint state, reduced-motion rules. |
| `battle/battleTextRenderer.js` | Typewriter and input wait used by the animation wrappers (see the UI doc). |
