# Switch battle: animations, effects and battle CSS

Covers what the player sees during a fight: the intro, the attack and damage animations, each strife option's own animation, the victory and strife title, the feedback effects (damage numbers, crits, misses, stat arrows, faints, the Fraymotif flourish), and the CSS that styles them. Two layers do this work. `battleAnimations.js` runs the sprite and timeline animations. `battleUIEffects.js` adds feedback effects that are pure CSS and never block the game.

## How it connects

- `BattleUI` creates `this.animations = new BattleAnimations()` and gives it the battle container (`setContainer`) and the UI (`setBattleUI`).
- `battleUIAnimations.js` is the `BattleUI` mixin that wraps those calls: `playIntroAnimation`, `playAttackAnimationWithResult`, `playDamageAnimation`, plus `showMultiHitMessages`, `waitForInput` and `startButtonCooldown` (600 ms).
- `BattleController` calls those wrappers with a callback. The callback runs when the animation ends, and that is how the turn moves on. For example, `useCombatMove` calls `playAttackAnimationWithResult(true, move, didHit, callback)`, and the callback continues the enemy turn. A strife option calls `playStrifeAnimation(action, info, callback)` instead (its own sequence, "Strife option animations" below).
- `battleUIEffects.js` is called from the same places (`noteAttackResult`, `fxOnHpChange`, `fxFaint`, `fxAfterRender`, and so on) and runs alongside them. Its effects never change combat data.

## Two rules the code follows

1. **Feedback effects do not block.** Each `battleUIEffects.js` effect is a CSS class added to an element and removed by a timer. Nothing awaits them, and input and message timers are not held for them.
2. **Reduced motion is respected.** `reducedMotion()` in `battleUIEffects.js` checks `prefers-reduced-motion`. When it is set, the shake and float effects are skipped. `css/switch-battle-fx.css` has a matching `@media (prefers-reduced-motion: reduce)` block that drops the sprite and window movement.

## Boss VS screen (`battleVsScreen.js`)

A fight against a boss (`dd`, `cd`, `hb`, `ss`) opens on a Pokemon-style VS screen before the strife intro. In a squad battle the strongest boss on the field is shown (highest level, then max HP; Jack Noir, `ss`, is the top one). `BattleUI.playIntroAnimation` (`battleUIAnimations.js`) starts it with `startBossVsScreen`; its `startIntro` callback runs the normal intro. A fight with no boss goes straight to the intro, as before. `BattleUI.hide` and a new battle cancel a VS screen that is still playing (`cancelBossVs`).

The timeline is about 2.4 s on a virtual clock (the intro is not changed):

| Virtual time | What happens |
|--------------|--------------|
| 0 to 120 ms | A hard white flash; the halves are already there (the seam is the diagonal from the lower left to the upper right). |
| 0 to 350 ms | The two halves move apart from the seam. The player's half is the character's palette colour, darkened, with a stripe pattern; the boss's is Derse purple and black with the boss's accent glow (`BOSS_ACCENT`). |
| 350 to 900 ms | The player's sprite slams in from the left and the boss's from the right (ease-out with overshoot). Each name (player, boss) fades in along the bottom or top edge of its half. |
| 0 to 2.2 s | Speed lines race across each half (player's left, boss's right), flicker in brightness, and pixel particles stream along the seam. The seam flickers white. |
| 900 to 1020 ms | "VS" slams in from 3x to 1x, then the mark pulses. At 1020 ms: a white flash, a 320 ms shake and a burst of 48 fragments. |
| 2200, 2290, 2380 ms | Three hard white flashes, then the cut (about 2440 ms). |

A fresh key press or a click (not auto-repeat, not a key already held when the screen opened) runs the rest at `VS_FAST_SPEED` (3.5x), so the whole screen takes about 1 s. At the end the screen stays black until the intro's own black is up (`#blackBackground`), so the cut has no flash of the battle. The screen is one canvas (halves, lines, particles, seam, all painted per frame) under DOM for the sprites, names, "VS" and flashes. It is `z-index` 205, above the intro's 198 to 200.

Styles: `css/switch-battle-vs.css` (`.vs-root`, `.vs-stage`, `.vs-canvas`, `.vs-sprite`, `.vs-img`, `.vs-name`, `.vs-mark`, `.vs-flash`). Positions, scale and opacity are set with CSSOM each frame, so no style attribute is written (site CSP). The names are `characterDisplayName` (the player) and `ENEMY_DISPLAY_NAMES` (the boss), e.g. "Draconian Dignitary", "Courtyard Droll", "Hegemonic Brute", "Jack Noir".

## Attack and damage (`battleAnimations.js`)

| Method | What it plays |
|--------|---------------|
| `playIntroAnimation`, `startIntroSequence` | The opening sequence, about 1.9 s on a virtual clock (`makeIntroClock`): fade to black, the STRIFE! card slides in at 0.3 s with the sprites, the buttons slide in at 0.85 s, the shine and the command prompt at 1.15 s, the callback at 1.9 s. A fresh key press or click during it runs the rest at `INTRO_FAST_SPEED` (3.5x); auto-repeat does not count. |
| `playAttackAnimationWithResult` | Picks physical or ranged, and plays the hit or miss version based on `didHit`. |
| `playPhysicalAttackAnimation` | The strife-flash melee, timed in 40 ms (25 fps) frames, each pose a stepped transform: a 3-frame wind-up (step back, squash), a 2-frame dash onto the target (`squadLungeVector`, 1 vs 1 and squad), the impact (`playHitFlash`: the whole frame washes white for a frame, then weaker, `.battle-hit-flash` in `css/switch-battle-motion.css`; the target is knocked back and tilted over 3 frames), a 4-frame hold, a 3-frame hop back, and the target recovers. A miss skips the flash and the knock. |
| `playRangedAttackAnimation` | A projectile element (`div`) travels to the defender. Used for ranged moves. |
| `playDamageAnimation` | The defender's damage flash and shake. |
| `animateHealthBar(type, oldHP, newHP, maxHP, container)` | Drains or fills the HP bar step by step. |
| `playStatWaveEffect(target, statChange, isPlayer, callback)` | The stat raise / lower effect on the side's sprite (`playStatFx`, below). An enemy's stat move (`effect.type === 'statChange'`) plays the same effect on whoever it changes. |

Each method takes a callback. The turn continues only when the callback runs, so the timing of the combat is tied to the animation.

**Stat raise / lower** (`battle/battleStatFx.js`, `css/switch-battle-statfx.css`). Drawn the strife flash's way: 24 frames of 40 ms, all stepped, flat colour. Up is blue (`#42a5f5`), down is purple (`#ab47bc`), the stat chips' colours. On the sprite element (`.player-sprite` / `.enemy-sprite`) it adds an overlay `.stat-fx` cut to the sprite's silhouette (a CSSOM `mask-image` of the sprite's own image). Inside it, `.stat-fx-tint` flashes the colour twice and `.stat-fx-chev`, a band of three chevron rows, sweeps up (raise) or down (drop): one sweep for 1 stage, 2 faster sweeps for 2, 3 for 3 or more. The sprite image gets a 2 px outline in the colour that flickers for 3 frames and a hop (raise) or squash (drop). A raise and a drop in one action play both bands; the sprite takes the larger change's direction. `done` runs after 960 ms (400 ms with reduced motion), or at once if a new effect replaces it, so a battle step waiting on it always goes on. The label that names the stat ("ATK" and 1 to 3 arrows) is the chip float of `fxAfterRender` (`battleUIEffects.js`): white with a black outline, the arrows blue or purple, it pops in over 3 stepped frames, climbs or sinks in 6 px steps and blinks out; the chip that changed pops too (`chip-pop`). On the squad stage the label is smaller (`fx-squad`).

**Intro shine.** At 1.15 s into the intro (about 2 s in all, see `startIntroSequence`), after the strife buttons have slid in, one bright band leaning 20 degrees sweeps once across the button column, left to right, in 1.2 s (`.intro-shine`, `.intro-shine-window`, `.intro-shine-band` and `@keyframes intro-shine-sweep` in `css/switch-battle-fx.css`). The positions are read from the buttons at that moment. Each button gets its own fixed clipping window, and each window holds a copy of the band, offset so the copies line up into one band over the whole column. Nothing shows between or beside the buttons, even where the focused first button sticks out. The band starts and ends a lean's width past each edge, so it never sits in view. It is removed when its animation ends, and under reduced motion it is not shown.

**Squad battles** (`docs/game-switch-battle-ui.md`, "Party and squad view"). The animations find their sprites through the 1 vs 1 selectors (`.player-sprite`, `.enemy-sprite`, `.player-sprite-container`, `.enemy-sprite-container`, `.battler-badges-player`, `.battler-badges-enemy`), and in a squad battle those classes sit on the acting pair only: the ally and enemy that `setActors` put in `combatData.player` and `.enemy`. So every position is read from the real sprite elements: lunges, projectiles, the stat raise / lower effect, floating numbers (`fxAnchor`), shake, faint, miss dodge, and the Fraymotif animations' `anchorOf`. What changes in a squad battle: `playPhysicalAttackAnimation` uses `squadLungeVector` (from the attacker's centre to just short of the target's, converted to the sprite's own pixels by the battle box's scale) instead of the fixed 150 px, and lifts the attacker's slot with `sq-acting` while it moves; the intro slides every ally and every enemy slot in; `fxAnchor` looks up stat and status chips inside the side's own slot. A 1 vs 1 dashes onto the enemy the same way (the fixed +-150 px is only a fallback when there is no target element). Fainted battlers stay on the stage, grey (`css/switch-battle-party.css`). The full-screen Fraymotif animations are unchanged and stay full screen; bystanders stay visible under them.

## Strife option animations (`battle/strifeAnims/`)

Every strife option has its own short sequence (ANTHEM excepted: it opens the Fraymotif menu, and the Fraymotifs have their own animations, below). Enemy moves keep the generic melee / projectile above.

**Flow.** `BattleController.useStrifeAction` snapshots what the action will change (`strifeAnimBefore`: a wound-up ball and chain, the weapon), runs `executeStrifeOption`, builds the info (`strifeAnimInfo`: `didHit`, `hits`, `heavy` (a hit tripled by the wind-up), `failed`, `fromName`, `choiceName`) and calls `battleUI.playStrifeAnimation(action, info, done)`. When it is done, the stat raise / lower effect plays as before (`playStatWaveEffect`, self then enemy), then `continueAfterStrifeAction` logs the result and lands the HP (damage numbers, the HEALTH VIAL slide, ASSAIL's multi-hit lines). The flow is the same for every option, status or damage, and the same in a squad battle (each ally's action runs this code with the acting pair swapped in). Special cases:

- APPARATE (Opal) and ABSCOND (Tyson): the exit plays, then `apparateOut` ends the fight (it used to wait 1.5 s). Nothing happens if the battle already closed meanwhile.
- ALTERNATE: the picker opens with no animation; the card flip plays when a weapon or bolt is picked (`onAlternateSelected` → `useStrifeAction('alternate', choice)`).
- ALCHEMIZE: the potion menu opens with no animation; `usePotion` plays the drink (`{ potion: accent }`), then the stat raise (or, for the heal, the HP filling).
- AVENGE's counter attack (in `_enemyPhaseDone`, after the enemy's hit) plays the AVENGE counter cut (`{ counter: true }`) instead of the generic melee.
- A failed block (`result.blockFailed`, the 2nd or 3rd AVENGE / ABJURE in a row) plays the guard cracking instead of holding.
- A miss (`didHit: false`): no flash or knock; the engine calls `fxMiss` at the sequence's `hitAt`, so the dodge and MISS land with the strike.
- An option that cannot be used (ALTERNATE with one weapon, ...) is refused before anything plays.

**The sequences** (times at 25 fps, 40 ms frames; `s.sc` scales every size to the sprite, 1 in a 1 vs 1 and 0.56 on the squad stage):

| Option | Sequence | ms |
|--------|----------|----|
| AGGRIEVE | Weapon strike: a 3-frame wind-up, a 2-frame dash onto the target with white speed lines behind, a white slash streak (yellow edge) grown across the target, the impact flash and knock, a hop back. | 720 |
| AGGRIEVE (wound up) | Chain smash (`CHAIN_SMASH`, when the ball and chain's wind-up tripled the hit, `heavy`): the AGGRIEVE strike plus an orange flash, a heavy screen shake and an orange "x3" over the target. | 720 |
| ASSAULT | Heavy charge: a 7-frame crouch with a flickering red rim and dust behind, a 3-frame charge trailing a long red bar, a big flash, a white and a red shockwave ring, a screen shake and a long knock. | 1120 |
| ASSAIL | Flurry: a crouch, a white blink onto the target (an afterimage where it stood), then one strike per hit (`hits`, 2 to 5): a slash at a new angle, white or yellow, a star spark and a target jolt, alternating poses; a flash on the last, a hop back. | 200 + 160 per hit + 280 |
| ANNIHILATE | Big wind-up beam: a yellow rim flickers while an orb grows at the weapon in 12 steps and two waves of sparks are drawn into it, then an orange beam with a white core crosses to the target (its thickness pulses), the attacker recoils, an explosion burst, flash and shake. A miss passes over the head. | 1180 |
| AMBUSH (the companion pounce art) | The companion attacks: a pixel beast (two running poses) bounds in from behind the user, pounces onto the target and rakes three red claw marks (flash, knock), then leaps back out past the user. | 1120 |
| AGGRESS | Power-up flex: squash, stretch up, a flexing jitter with a flickering orange-red rim, eight rays burst out, two waves of flame tongues rise from the feet, "POWER UP". | 920 |
| ACCOST | Menace: a lean-in toward the target (closer, bigger, tilted), two waves of three jagged yellow shout lines fly at it, a shaking red "!!" overhead, the target flinches back and shrinks. | 920 |
| ABUSE | Armour shatter: a short jab, six steel plates lock round the target two by two, flash white, crack, then fly off spinning and falling with shards (DEF drop). | 1000 |
| AVOID | Afterimages: six quick back-and-forth dodges, 2 frames each, each leaving a flat cyan silhouette that fades in 4 steps, with cyan whoosh ticks. | 840 |
| ALIGN | Lock-on: a green reticle spins down onto the target in 6 steps, turns red and locks, blinks, "LOCK"; a red laser sight from the user's eye blinks on it. | 900 |
| ANALYZE | Scan: a green grid cut to the target's silhouette, a green scan bar sweeps down and back up in 8 steps each way, three lines of read-out (">SCAN", ">DEF ??", ">WEAK PT"), then a blinking diamond on the weak point and "CRIT+". | 1000 |
| AMELIORATE | Heal: a banded green column of light rises from the feet in 6 steps, plus signs float up, the user's green rim flickers; in a squad battle every other living ally gets a smaller column and pluses (their lowered stats are restored too). | 1000 |
| ANTAGONIZE | Taunt: a side-to-side wiggle and a wobbling "NYAH!"; two stars and a swirl orbit the target's head in 45 degree steps, two red anger veins pop on it, it sways. | 1000 |
| APOLOGIZE | A deep bow (forward tilt in 3 steps, held) with a sweat drop sliding down and a grey "sorry...", then both sides deflate (squashed flat for a few frames) while grey puffs leave their heads. | 1040 |
| ABSTAIN | Wind-up: Tyson braces with a flickering orange rim while the iron ball circles a flat ellipse over his head (two laps, stepped), three orange rings pull in, a blinking "WIND UP". | 920 |
| ACCUSE | Accusation: a lean, a white pointing hand thrusts out, a dotted magenta line runs from it to the target, a red "!" pops on the target, the user's magenta (SP.ATK) aura flickers and magenta motes rise. | 1000 |
| AFFLICT | Sickly drain: a dithered green and purple fog over the target, its colours turn sickly in pulses and it sags, a skull pops over it, drops ooze and splash below it, bubbles rise. | 1000 |
| AVENGE | Parry: a guard crouch, the weapon comes up across the body, a "ting" star flares on its tip with a small flash, then a red counter flash shoots forward and "COUNTER" blinks. Failed: the guard turns grey, tips over and drops, a puff. Counter attack: a white blink onto the target, a red X cut, flash, knock, hop back (600 ms). | 920 |
| ABJURE | Barrier: four blue blocks stack up bottom first into a wall in front of the user, flash white, a shine runs up it, it holds, then fades. Failed: the wall cracks and the blocks tumble down. | 920 |
| APPARATE | Warp-out: the user flashes brighter and brighter, is squeezed into a thin line inside a white column of light, vanishes, two rings burst out and twinkles blink. | 900 |
| ABSCOND | Dash off-screen: the user turns away, crouches ("!!"), then sprints out of the battle box in 7 accelerating frames with a bob, dust puffs at each step and speed lines. | 760 |
| ALTERNATE | Card flip: a captchalogue card pops up over the head showing the old weapon (striped back), flips edge-on and shows the new weapon or bolt (`choiceName`), a glint crosses it, it drops into the user, who flashes, a star. | 1000 |
| ALCHEMIZE | Drink: the potion bottle (in the potion's colour) comes up to the mouth and tips back in 3 steps while the head tilts, three bubbles glug up ("GLUG"), the bottle vanishes, the user's rim flashes in the colour and motes burst out. | 1040 |

**Engine** (`strifeAnims/shared.js`). `runStrifeAnim(ui, id, anim, info, done)` lays a stage (`.sfx-stage`, `data-anim` = id) over the battle box in `#battleFxLayer`, at the box's own 700x500 size and `scale(k)` like it, so all positions are battle box pixels (read from the sprites' rectangles divided by the box's scale, as `squadLungeVector` does). The actor is `.player-sprite`, the target `.enemy-sprite` (the acting pair on the squad stage). A sequence is `{ duration, hitAt?, still?, run(s) }`; `run` builds pieces and schedules them, all at absolute times from the start:

- `s.el(cls, {x, y, w, h, at, art, origin})`, `s.bar(cls, x1, y1, x2, y2, th)` (a rotated line), `s.text(str, x, y, cls, size)`, `s.ghost(box, tint)` (a flat silhouette, the sprite's picture as a mask);
- `s.steps(el, t0, frames)`: one frame per 40 ms, each `{x, y, r, s | sx, sy, o, filter, vis, art, cls, remove}`, a stepped transform, no easing; `s.pose('A' | 'T' | element, t0, frames)` does the same to a sprite (its idle stops while posed, `'rest'` gives it back); `s.lunge(p)` is the pose at fraction p of the dash onto the target;
- `s.flash(t, color, peak)` (the whole box, 2 blinks), `s.shake(t, px)` (`fxShake` plus the stage), `s.at(t, fn)`;
- `s.A`, `s.T` (boxes: x, y centre, w, h, top, feet), `s.dir`, `s.ux / s.uy` (unit vector to the target), `s.sc`, `s.u` (a pixel-art pixel), `s.rand` (seeded: `Math.random` is never drawn, so seeded battles stay reproducible), `s.otherAllies()`.

Pictures (`strifeAnims/art.js`) are drawn from text grids into crisp SVG data URIs (`pixelArt`, `ringArt`, `reticleArt`, `potionArt`): iron ball, beast, burst, smoke, star, vein, sweat drop, flame, shout zigzag, pointing hand, plus, crack, drop, skull, diamond, bubble, swirl. Every value is set with CSSOM (no `style` attribute in markup, the CSP); pieces override the site's 2 s colour transition.

**Rules.** `done({ cancelled })` runs exactly once: at the end of the sequence, or at once (`cancelled: true`) when another sequence replaces it or `fxClear` cuts it off (`stopStrifeFx`), so a turn waiting on it never stalls. The `BattleUI` wrapper (`playStrifeAnimation` in `battleUIAnimations.js`) does not pass a cut-off on when its battle has closed (hidden, or a new battle opened: `battleSerial`), so a finished fight's turn never carries on into the next one. Ending removes the stage, gives every posed sprite its own inline styles back and removes `sq-acting` (the actor's squad slot is lifted while it plays). prefers-reduced-motion: the events up to `still` (or `hitAt`, or half way) run at once with no sprite movement, flash or shake, the CSS loops stop (`@media` in the CSS), and it ends after 350 ms. `info.seekMs` does the same at any time and holds the frame until stopped (contact sheets).

**Tests** (`npm run test:switch -- polish`, `tools/switch-test/lib/suitesStrifeFx.mjs`): every option id has its own animation and no two draw the same set of pieces; each of them (and the variants) in a 1 vs 1 and a squad battle shows visible pieces, calls `done` once at about its duration, leaves nothing and no moved sprite, raises no page error or CSP violation; replaced or cut off by `fxClear` it still calls `done` once; reduced motion; and the real buttons on the squad stage play each option's own animation. The `strife` suite checks that every real 1 vs 1 button plays its option's animation (`rec.strifeAnims`).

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
- `.damage-shake`, and the `float`, `bounce` and `pulse` keyframes.
- The idle (`css/switch-battle-motion.css`) is stepped like the strife flash, not a sine bob: enemies loop the imp's twitch (`strife-twitch`, 14 poses of 48 ms: small sideways shifts and a squash), the kids hold nearly still (`strife-hold`, 16 steps of 96 ms). `--k` scales the shifts on the squad stage. prefers-reduced-motion stops the idle and softens the hit flash.
- Strife button cooldown styling (the greyed-out state while buttons are on cooldown, 600 ms after each render).

## Victory screen

The win sequence no longer flashes the screen. The enemy's faint effect (`fxFaint`, 900 ms) and the HP bar run first, then the log text finishes, then the Victory panel opens over the battle screen with a short fade and slide-in (`battle-victory-in`, 0.3 s), and the "SPACE to continue" prompt blinks (`battle-victory-blink`). Both animations are off under `prefers-reduced-motion`. Styles are in `css/switch-battle.css`. The sequence and the jingle are in `game-switch-battle-core.md` ("Victory").

`css/switch-battle.css` holds the static layout of the battle markup (field, HP bars, action menu, log, Fraymotif menu, tooltip, the "Press SPACE" prompt). Values that change are set with CSSOM, so no `style=` attribute is written from HTML strings.

`css/switch-battle-fx.css` (loaded after `switch-battle.css`) holds the feedback styling:

- Stat and status chips: `.battler-badges`, `.battler-badges-player`, `.battler-badges-enemy`, `.battler-chip`, `.chip-up`, `.chip-down`, `.chip-status`, `.chip-more`, `.chip-label`, `.chip-count`. Pixel triangles are drawn in CSS (no font glyphs).
- Floating numbers and stat arrows.
- Sprite and window motion, and the faint and defeat states.
- A `@media (prefers-reduced-motion: reduce)` block that removes the movement effects.

## Fraymotif animations (`battle/fraymotifAnims/`)

Every Fraymotif plays its own finisher after the name banner. Visual only: the result is already computed when it starts.

**Flow** (`BattleController.useFraymotif`): snapshot `before` (HP and stages of both sides), run `executeFraymotif`, show the banner (`playFraymotifFlourish`), then `battleUI.playFraymotifAnimation({characterId, fraymotifId, name, result, player, enemy, before})`. It waits `NAME_LEAD_MS` (650 ms), plays the animation, and resolves `{cancelled}`. When it resolves the controller logs the result and continues (wait for input, enemy turn, menu). If `cancelled` or the UI is hidden, nothing continues.

**Landing the real result.** The animation calls `s.land(...)` at its impact moments. `land` feeds `updateCombatData` a snapshot that shows only what has landed, so the HP bar, floating numbers, CRIT, stat arrows and chips all come from the normal UI, once. `s.land({hit: i})` is strike `i` (its own damage; MISS plus a dodge if it missed), `{stats: true}` the stage changes of both sides, `{self: true}` the player's own HP (heals), `{all: true}` everything. Anything not landed lands when the animation ends.

**Result data.** `result.hitResults` is `[{hit, damage, crit}]`, one per strike (from `executeDamageMove`). `s.hits` is the same array (a single entry for any damaging result without it), `s.hit(i)` is safe for any index. For heals, stat moves and choices read `s.info.result`, `s.info.before`, `s.info.player`, `s.info.enemy`.

**Files.**

| File | Role |
|------|------|
| `fraymotifAnims/index.js` | Registry `FRAYMOTIF_ANIMATIONS` (id to animation), `FRAYMOTIF_AURAS`, the generic fallback (aspect-coloured rings and rays, one strike per hit), and the entry points `playFraymotifAnimation`, `syncFraymotifAuras`, `stopFraymotifFx`. |
| `fraymotifAnims/shared.js` | `Pen` pixel drawing, `PAL`, easing (`ease`, `prog`, `lerp`), `rng`, `makeStars`, `silhouette`, the overlay stage and timeline runner, `makeLander`, aura management. |
| `fraymotifAnims/opal.js` | Opal's five animations and three auras. |
| `css/switch-battle-party.css` | Squad stage: slot positions, half-size HP pills and chips, markers, fainted look, banner (see the UI doc). |
| `css/switch-fraymotif-fx.css` | `.fray-canvas` overlay and the `fray-hide-player`/`fray-hide-enemy` sprite states. |

**Stage.** A canvas 320 px wide (height from the battle box) sits in `#battleFxLayer` at the box's screen rectangle, scaled up with `image-rendering: pixelated`. Positions are in overlay pixels; `s.player` / `s.enemy` give `{x, y, w, h, top, feet}` of each battler in those units, so the stageFit scaling is already accounted for. `s.W`, `s.H`, `s.color` (aspect colour) are available.

**Animation object.** `{ duration, still, setup(s), draw(g, t, s) }`. `draw` is a pure function of `t` (ms since start) and `s.scratch` (build data in `setup`). `setup` registers events with `s.at(ms, fn)`: `s.land`, `s.shake(px)`, `s.flash(ms, color, peak)`, `s.hideSprite('player'|'enemy', bool)`, `s.nudge(side, dx, dy)` (screen px, cleaned up automatically). `still` is the time drawn in the reduced-motion version.

**Auras.** `{ id, side, active(battler), draw(g, t, box, view) }` in `FRAYMOTIF_AURAS`. `active` reads the live battler (`stageModifiers`, `statusEffects`); the aura is re-evaluated on every render (`fxAfterRender`), is skipped while an animation runs, and disappears when `active` turns false, the battler is at 0 HP, the fraymotif menu is open (it covers the field; the render that closes it brings them back), or the battle hides.

**Cleanup.** `fxClear` (called by `show` and `hide`) calls `stopFraymotifFx`: cancels the running animation (its promise resolves `{cancelled: true}`), removes the canvases, restores hidden or nudged sprites. Reduced motion draws one still frame, lands the results together and ends after about 300 ms (no shake, flash or movement).

### How to add a character's animations

1. Create `fraymotifAnims/<character>.js` exporting `<CHAR>_ANIMS = { fraymotif_id: animation, ... }` (ids from `battleFraymotifData.js`) and, for multi-turn effects, `<CHAR>_AURAS`. Copy the shape of `opal.js`.
2. In `setup`, build positions and register `s.at(ms, ...)` events; call `s.land({hit: i})` on the strike (strike `i` must match the visual `i`), `s.land({stats: true})` after it, `s.land({self: true})` for heals. Read `s.hit(i).hit` to draw a whiff on a miss.
3. In `draw`, use only `g` (`rect, px, line, lineGrow, disc, ring, star, polyFill, dither, fill, blit`) and `PAL`, with the aspect colour (`s.color`) as the accent. No images, no DOM, no inline styles.
4. Import and spread them in `index.js` (`FRAYMOTIF_ANIMATIONS`, `FRAYMOTIF_AURAS`). Keep each file under about 1000 lines.
5. Test with the harness idea used for Opal: give the player full charge, open the menu, pick the move, screenshot across the run; also check a miss (`enemy.stages.evasion = 6`, `Math.random` high), `prefers-reduced-motion`, and a kill.

## Enemy item effects (`battleEnemyFx.js`)

Every enemy and boss item (`ENEMY_ITEMS` in `battleEnemyItems.js`, `BOSS_ITEMS` in `battleBossData.js`) has a picture when it strikes. One table, `ENEMY_ITEM_FX`, maps each item id to an effect kind:

| Kind | Items | Effect |
|---|---|---|
| melee | baton, clubs, axes, maces, hammer, crook, cuestick, antenna, sword, knife, and the other weapons | Impact star and slash arc on the target, hit flash. Heavy weapons (`HEAVY`) shake the screen; a crit gets a bigger star and more speed lines. |
| shot | pistol | Tracer from user to target, then a spark. |
| sniper | sniper | On the charge turn (`phase` 'charge' or 'windup'): a thin red aim laser and a dot on the target. On the strike: a thick tracer, a star, a shake. |
| burst | tommyGun, assault, dualWield, machineGun | One tracer per hit (`hits`, capped at 15), staggered. The machine gun picks a random target per hit. |
| throw | c4, timeBomb, tnt, smokeGrenade, poisonGas | An arc to the target. C-4 and Time Bomb stick with a blinking light. TNT bursts on every target and a small blast on the user. Smoke leaves grey clouds; gas leaves green clouds and a green tint on the targets. |
| buff | shield, scope, razor, hat, spareHat, spareSuit, ladies, radio, redCheeks, waxLips, gummy, fish, scotty | A gold aura and sparkles or up arrows on the user. Gray Ladies: magazine pages flutter down. Radio: static rings. |
| debuff | flashlight, umbrella, bpc | A beam from user to target (the Umbrella's dance bounces the user instead), then down arrows on the target. |

`playItemFx({ itemId, enemyId, userEl, targetEls, crit, hits, phase, speed })` is the entry point. It returns a Promise that resolves when the effect is over (300 to 700 ms), never throws, and reads an optional `speed` (default 1, or the value set by `setEnemyFxSpeed`). The effect is a group in `#efxLayer` (a fixed overlay on the body, so the scaled game stage does not move it), removed when it ends. Styles and keyframes: `css/switch-battle-enemyfx.css`.

Boss specials, called from the combat code at the event (each hook is a guarded `try` one-liner):

| Special | Shown for | Hook |
|---|---|---|
| `playDetonation(targetEls)` | C-4 or Time Bomb goes off | `battleCombatEndTurn.js` (the delayed bomb) |
| `playBossAura(bossEl, 'amulet' \| 'supercharge' \| 'windup')` | Amulet glow; the amulet firing; the HB charge windup | `battleCombatBoss.js` (the amulet block and the windup) |
| `playStrikeCount(bossEl, n)` | Hegemonic Brute's escalating strikes; Jack's n strikes | `battleCombatBoss.js` |
| `playExecutionKO(targetEl)` | Executioner's Axe KO | `battleCombatMoves.js` |
| `playTripod(bossEl)` | Mounted Machine Gun set-up (the spray windup) | `battleCombatBoss.js` (the windup) |
| `playArrival(enemyEl)` | A reinforcement arrives | `battleBossDD.js` `reinforce` |
| `playMarked(targetEl)` | The Dignitary marks a member | `battleBossDD.js` `setFocus` |
| `playFlinch(targetEl)` | A flinch rider lands | `battleCombatEnemyItems.js` `applyItemRiders` |

`fxElsOf(combat, battler)` finds the battler's element: the squad slot (`.sq-slot[data-side][data-slot]`, the index in `combat.allies` / `combat.enemies`) or the 1 vs 1 sprite. The effects never change combat data, and a missing element just skips the picture.

Rule for CSS: an animation's `transform` replaces an inline rotation on the same element. Angles go on a wrapper, and the keyframes go on the child.

## Sprite attack animations (`battle/battleSpriteAnim.js`)

Frame-by-frame weapon motion on the battle sprite: a player's weapon swing (their main weapon, or Alexis's RPG when it is the equipped weapon), a damaging strife option's swing, and an enemy item's pose (its raise, stance or strike). Drawn art only: the animation swaps the sprite's `src` frame by frame; it never moves the sprite by code.

**Format.** Frames are `battle_sprites/anim/<id>/<animKey>_<n>.png`, `n` from 0, one PNG per frame. `battle_sprites/anim/manifest.json` lists them:

```json
{ "alexis": { "attack": { "frames": 3, "ms": [110, 170, 110], "strike": 1 } },
  "derseGuard": { "baton": { "frames": 3, "ms": [150, 150, 150], "strike": 1 } } }
```

- `frames`: the frame count. `ms`: how long each frame shows (40 ms when missing). `strike`: the frame index of the impact.
- Player ids use `attack` (the main weapon) or `rpg`. Enemy ids use the item id of the move (`itemId`, e.g. `baton`, `tommyGun`).
- A missing manifest is `{}`. A missing entry, or a frame that fails to load (2 s timeout), means no animation: the battle runs as if there were none.

**API** (`battleSpriteAnim.js`, an ES module):

| Export | What it does |
|--------|--------------|
| `loadAnimManifest()` | Fetches the manifest once and caches it. Resolves `{}` when missing. |
| `preloadAnims(ids)` | Loads every frame of those battler ids. Called when the intro starts (`BattleUI.playIntroAnimation`). |
| `isSpriteAnimReady(id, key)` | True when the entry exists and all its frames are loaded. The attack code asks this so it never waits on a load. |
| `playSpriteAnim(img, id, key, { onStrike, speed })` | Plays the frames on an `<img>`: calls `onStrike` when the strike frame shows, restores the idle `src` at the end, resolves. No entry (or a failed load): `onStrike` runs at once and it resolves. A key press or click during it runs the rest at `FAST_SPEED` (3.5x, as the intro does). Starting a new one on the same sprite cuts the old one off (its strike still fires). |

**Wiring.**

- `BattleUI` (`battle/battleUIAnimations.js`: `attackSpritePlan`, `playAttackAnimationWithResult`, `playWeaponStrifeAnim`) is the only caller. The acting sprite is `.player-sprite img` / `.enemy-sprite img`, which in a squad battle is the acting pair (`battleUIParty.js`), so an ally's attack animates the same way as the 1 vs 1 player.
- **Player attacks** (`useCombatMove` in `battleController.js`, which a squad ally's move also uses): a damaging move plays `attack` (or `rpg`) on the player's sprite. The impact (hit flash, defender knock, damage shake) lands on `onStrike`, and so does the HP change (`extra.land`; not for a multi-hit move, which keeps its own steps). The attack's callback waits for both the timeline and the animation.
- **Strife options** (`aggrieve`, `assault`, `assail`, `annihilate`): the weapon swing plays alongside the option's own sequence (`battle/strifeAnims/`), which keeps its timing. The HP change still lands when that sequence ends. Known gap: that sequence's hit is not on `onStrike`.
- **Enemy items** (`_enemyPhase` in `battleControllerTurns.js`): the item's id plays on the enemy's sprite. A damaging item lands its impact and HP change on `onStrike`. A status item (a shield, a raise) plays its pose alone, then its stat change if it has one. A boss's charge turn plays the pose only. Every enemy item calls `playItemFx` (`battle/battleEnemyFx.js`) at its strike with `{ itemId, enemyId, userEl, targetEls, crit, hits, phase }`, `phase` being `'charge'` or `'strike'`. Plain enemy moves have no frame animation.
- **Fraymotifs** keep their own animations (`fraymotifAnims/`); nothing here plays for them.
- **No frames:** the attack keeps its old timing (impact 200 ms in, HP change after the animation). Only `playItemFx` is added, at an item's strike.

`strikeGate(strike, hit, defaultMs)` in `battleAnimations.js` is the shared piece: `playPhysicalAttackAnimation` and `playRangedAttackAnimation` take an optional `strike(hit)` that schedules the impact, and everything after the impact is timed from it.

**Testing.** Stub the manifest and the PNGs in a page with Playwright's `route`, then watch `src` changes on `.player-sprite img` and `.enemy-sprite img` with a `MutationObserver`: frames 0, 1 and 2 swap at the manifest's `ms`, the flash and the HP float come at frame 1 (the strike), and the idle `src` returns after the last frame.

## Files

| File | What it does |
|------|--------------|
| `battle/battleSpriteAnim.js` | The frame-by-frame sprite attack animation: manifest, preload, `playSpriteAnim` (see "Sprite attack animations"). |
| `battle/battleAnimations.js` | Classic script. `BattleAnimations`: intro, attack (physical, ranged, hit or miss; enemy moves), damage, health bar, the stat effect hook (`statFx`, set to `playStatFx` by `battleUI.js`, since this file is a classic script). |
| `battle/battleUIAnimations.js` | `BattleUI` mixin: wrappers over `BattleAnimations`, the boss VS screen before the intro (`playIntroAnimation`, `cancelBossVs`), `playStrifeAnimation` (the strife option animations), multi-hit messages, input wait, button cooldown. |
| `battle/battleVsScreen.js` | The boss VS screen: `startBossVsScreen` (canvas plus DOM, own clock, cancel), `strongestBoss`. About 400 lines, classes in `css/switch-battle-vs.css`. |
| `battle/battleUIVictory.js` | `BattleUI` mixin: the victory panel (DOM built in JS, its CSS is in `css/switch-battle.css`). |
| `battle/battleUIEffects.js` | `BattleUI` mixin: visual-only feedback (numbers, shake, crit and miss flashes, stat arrows, faints, Fraymotif flourish, charge pulse). Never changes combat data. |
| `battle/battleEffects.css` | Battle motion CSS: `#combatUI`, shake, sprite keyframes, cooldown look. |
| `battle/battleStatFx.js` | `playStatFx(sprite, changes, done)`, `clearStatFx`: the stat raise / lower effect. |
| `battle/strifeAnims/index.js` | Registry `STRIFE_ANIMATIONS` (option id to sequence), `resolveStrifeAnimation` (the wound-up chain smash, AVENGE's counter), `playStrifeAnimation`, `stopStrifeFx`, `strifeAnimBefore` / `strifeAnimInfo` (the info from the result). |
| `battle/strifeAnims/shared.js` | The engine: stage, geometry, stepped frames and poses, flash, shake, seeded rng, cleanup and the once-only `done`, reduced motion. |
| `battle/strifeAnims/art.js` | Pixel pictures as SVG data URIs. |
| `battle/strifeAnims/attacks.js` | AGGRIEVE, the wound-up chain smash (`CHAIN_SMASH`), ASSAULT, ASSAIL, ANNIHILATE, the companion pounce (AMBUSH's follow-up) (and the `knockback`, `hopBack`, `slash` helpers). |
| `battle/strifeAnims/status.js` | AGGRESS, ACCOST, ABUSE, AVOID, ALIGN, ANALYZE, AMELIORATE, ANTAGONIZE, APOLOGIZE, ABSTAIN, ACCUSE, AFFLICT. |
| `battle/strifeAnims/utility.js` | AVENGE (and its counter), ABJURE, APPARATE, ABSCOND, ALTERNATE, ALCHEMIZE. |
| `css/switch-battle-vs.css` | The boss VS screen: halves, sprites, names, the VS mark, flashes. |
| `css/switch-battle-strife-fx.css` | The strife stage and its pieces (colours, plates, beam, wall, card, ghosts), the blink and spark loops, reduced motion. |
| `css/switch-battle-statfx.css` | Its overlay, chevron band, flash, outline, hop and squash keyframes. |
| `css/switch-battle.css` | Static battle layout: field, HP bars, action menu, log, Fraymotif menu, tooltip, the continue prompt. |
| `css/switch-battle-fx.css` | Feedback CSS: stat and status chips, floating numbers, sprite motion, faint state, reduced-motion rules. |
| `battle/fraymotifAnims/` | Fraymotif finisher animations and auras (see above). |
| `css/switch-fraymotif-fx.css` | Overlay canvas and sprite-hide states for the Fraymotif animations. |
| `battle/battleEnemyFx.js` | Enemy and boss item effects, boss specials, `fxElsOf` (see "Enemy item effects"). |
| `css/switch-battle-enemyfx.css` | Styles and keyframes for those effects. |
| `battle/battleTextRenderer.js` | Typewriter and input wait used by the animation wrappers (see the UI doc). |
