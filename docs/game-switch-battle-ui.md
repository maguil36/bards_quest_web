# Switch battle: UI, input and text

The battle screen is HTML and CSS drawn into `#combatUI` on top of the game canvas. This doc covers the `BattleUI` host and its mixins, the panels, the keyboard and click input, the battle log, the typewriter text, and the tooltips and stat badges. The animations and feedback effects are in `docs/game-switch-battle-animations.md`.

## How it connects

- `BattleUI` (`battle/battleUI.js`) is created in `game.js` as `this.battleUI = new BattleUI(gameState)`. Its constructor makes a `BattleTextRenderer` (the log and typing), a `BattleAnimations` (intro, attacks, damage) and a `BattleUIInput` (keyboard focus). It finds the `#combatUI` container in `init()`.
- `BattleOrchestrator`/`BattleController` call `battleUI.show(combatData)` to open the screen, `battleUI.render()` after each change, `battleUI.updateCombatData(...)` for HP and stage updates, and `battleUI.hide()` at the end.
- `render()` rebuilds the screen with `innerHTML`, then calls `applyDynamicStyles()` straight away. The phases are `intro` (set by `show`), `selecting` (the player can act), `animating` (the turn is playing, input is blocked), `fraymotif` (the Fraymotif menu is open), `potion` (the ALCHEMIZE potion menu is open) and `alternate` (the ALTERNATE picker is open). The field is drawn with `renderBattleField`, or the Fraymotif background in the fraymotif phase. The potion phase keeps the field.
- Strife choices leave through `battleUI.onStrifeAction(action)` (set by `BattleController.startAgentCombat`). The Fraymotif menu leaves through `onFragmotifSelected(index)`.
- `BattleUI` is built from a host and mixins: `Object.assign(BattleUI.prototype, panelMethods, badgeMethods, fraymotifMethods, logMethods, animationMethods, handlerMethods, effectMethods, victoryMethods, intelMethods, potionMethods, alternateMethods)` at the bottom of `battleUI.js`.

## Styling and CSP

The site CSP is `style-src 'self'`, which blocks `style="..."` attributes written from HTML strings. So:

- Static styling lives in CSS classes: `css/switch-battle.css` (layout, HP bars, action menu, log, Fraymotif menu, tooltip, prompt) and the feedback classes in `css/switch-battle-fx.css`.
- Values that change are set with CSSOM after the markup is in place. `applyDynamicStyles()` (`battleUI.js`) sets the HP bar widths (`updateHealthBars`), and the Fraymotif background image (the caster's own; the joint partners' hexagons are hidden `.fm-hex` layers inside it, shown on hover, and each fraymotif's charge bar is set by `paintChargeBar` when the menu is painted). Button art sets the ANTHEM clip-path and the aspect-colour border of the text fallback the same way.
- Never write a `style=` attribute into a template string. Use a class, or set the property through `el.style` after insertion.

## Screen layout

| Area | Drawn by |
|------|----------|
| Battle field: sprites and HEALTH VIALs | `renderBattleField` (`battleUIPanels.js`) with `vialMarkup` (`battleVial.js`). The vials are set by `updateHealthBars` / `setSideVial` (`battleUI.js`). |
| Stat and status chips above each HP bar | `renderBattlerBadges` (`battleUIBadges.js`), styled by `css/switch-battle-fx.css` |
| Action menu (strife options as art buttons) | `renderActionPanel` and `renderMainMenu` (`battleUIPanels.js`). The option list is `window.STRIFE_OPTIONS`. |
| Fraymotif menu (ability buttons, each with its own small charge bar, back button) | `renderFragmotifSelection` (`battleUIFraymotif.js`), `paintChargeBar` (`battle/fraymotifStyle.js`); the buttons are painted by `paintFraymotifButton` (`battle/fraymotifStyle.js`) |
| Potion menu (ALCHEMIZE: six potion rows, BACK) | `renderPotionSelection` (`battleUIPotions.js`) |
| ALTERNATE picker (weapon or bolt rows, BACK) | `renderAlternateSelection` (`battleUIAlternate.js`) |
| Strife-menu notice (e.g. no potions held) | `renderStrifeNotice` (`battleUIPotions.js`), `.strife-notice` in `css/switch-battle.css` |
| Fraymotif background (fraymotif phase, in place of the field) | `renderFragmotifBackground`, then `applyDynamicStyles` |
| Battle log | `renderBattleLog`, `refreshBattleLog`, `renderLogMessageHTML` (`battleUILog.js`) |
| Tooltip | `renderTooltipElement` (`battleUIBadges.js`), positioned by `showTooltipForButton` and hidden by `hideTooltip` |

Turn pips (up to four, then a number) show a timed effect's turns left (`renderTurnPips`).

The `moves`, `items` and abscond screens were removed. No code set their phases, so they could not be reached.

## HEALTH VIAL (`battleVial.js`, `css/switch-battle-vial.css`)

Every HP gauge is the Homestuck HEALTH VIAL, measured from the strife flash on page 2300 (650x450, 25 fps):
- **Pieces.** A grey glass capsule (`images/battleUI/vial/capsule.png`, cut from the flash) is the whole vial. A white rod with a 3 px black outline fills the capsule at full HP, and its right end marks the HP. The rod is always 156 px long: losing HP slides the whole rod left (`translateX`) out through the capsule's left wall, and the part that has slid off sticks out left of the capsule in grey. The rod is drawn twice with the same offset: white, clipped to the capsule's inside (x 2 to 158, `.vial-rodclip`), and grey (`.vial-rod-out`), clipped to the left of the wall (x -158 to 2, `.vial-rodclip-out`). At full HP no grey shows; at 0 HP the whole rod is out and grey, then the capsule breaks. The rod's inside is the gel (`.vial-gel`, its own strip from x 5, 148 px at full HP, to two white pixels before the rod's end, shrinking from the right in step with the slide; it keeps the `.hp-current` class for the tests; `.vial-track` is the invisible full-HP strip, `.hp-track`). The caption is `images/battleUI/vial/label.png`.
- **Size.** The box is 160x44 (the capsule's width) at 0.8x in a 1 vs 1 (128 px, centred over the sprite) and 0.34x (54 px) on the squad stage.
- **Flicker.** The gel pulses toward white and back, 10 steps of one 25 fps frame (`vial-gel`, colour from `--vial-gel`).
- **Colour.** `paintVial(vial, battler, side)` (`battleVial.js`) sets the gel: a hero's gel is the hero's colour (`CHARACTERS[id].color`, the same as the stats window) and the glass capsule is tinted with it (`.vial-hero`); an enemy's gel is plain black with no pulse (`.vial-enemy`) and its capsule stays plain grey.
- **Damage and heals.** The rod slides to the new HP in 3 stepped frames (120 ms). There is no trailing "lost" segment.
- **Placement.** Every vial floats over its battler's head. In a 1 vs 1 it is drawn at 0.8x, the capsule centred on the sprite; `placeSoloPanels` (`battleUIPanels.js`) sets the panel's `bottom` from the sprite's height (again when the image loads). The strife menu sits 16 px higher (`bottom: 236px`) to clear the player's vial; the player's chips sit to the right of its vial, the enemy's stack above its vial, and the player's vial slides in with the player in the intro. On the squad stage `.sq-hp` is the first thing in the slot, over the head (`--sq-vial`).
- **Faint.** At 0 HP the rod slides out, then the capsule pops (`vial-pop`: 8 steps of 48 ms, squashing and stretching) and the vial is hidden (`vial-gone`). A heal brings it back.
- **Setting it.** `setVial(el, frac, prev)` sets it by CSSOM. `prev` (kept in `BattleUI.vialPrev`, per side in a 1 vs 1 and per slot key such as `ally1` in a squad) lets a slide or pop that began before a re-render carry on.
- **Squad stage.** Only `refreshRoster` sets the vials there. `updateHealthBars` returns after it, because the acting pair also carries the 1 vs 1 panel classes, and setting them twice made the slide restart on every update.
- **Reduced motion.** prefers-reduced-motion turns off the flicker and the slide, and fades the vial instead of popping it.
- **Stats window.** The map's character stats window (E) uses the same vial for HP, at 0.5x with no caption, over the portrait's bottom-right corner (`#statsVial`, set by `MapCharacterStatsUI.updateVial`, styled in `css/switch-stats.css`). It snaps on open and slides when re-rendered while open; at 0 HP it stays as an empty capsule (no pop). See "Character stats modal" in `game-switch-map-characters.md`.

## Party and squad view (`battleUIParty.js`, `css/switch-battle-party.css`)

A squad battle (`BattleUI.squadView`, set by `setSquadView`) is the 1 vs 1 stage zoomed out, with everyone on it at once. `renderBattleField` hands over to `renderSquadField` and the battle screen gets the class `squad`. The 1 vs 1 markup and CSS are not touched: a 1 vs 1 draws no `.sq-*` element.

**Layout** (the 700x500 battle box). Every sprite is 72 px wide (9/16 of the 128 px of a 1 vs 1 sprite; allies 72x98, enemies 72x79; the sprite art is the same `images/battleUI/battle_sprites` file, `spriteUrl`). Allies stand lower left, enemies lower right (mirrored), each in a 78 px column, staggered over two rows: even slots on the front row (feet line y 482), odd slots on the back row (y 420), so every battler stands on the checker floor of `derse.webp` (y 405 to 496 in the box, below the railing; `stage:` test). Slot 0 is nearest the other side: the allies' columns run `sq-a3` (slot 0) to `sq-a0`, the enemies' `sq-e0` (slot 0, the map guard) to `sq-e3`. Positions are CSS classes only (`sq-a0..a3`, `sq-e0..e3`, `sq-r0` front, `sq-r1` back; the feet lines are the `--sq-front` and `--sq-back` variables), so the markup has no `style` attribute. The sprites bob gently (`sq-bob`, offset per column), with a soft floor shadow under each. No two sprite boxes or slots overlap and all sit inside the stage (`stage:` tests).

**Per battler** (`.sq-slot`, `data-side` `ally` or `enemy`, `data-slot` index into `squadView.allies` or `.enemies`): the marker pieces `.sq-arrow` (chevron) and `.sq-reticle` (inside `.sq-unit`), the HEALTH VIAL over the head (`.sq-hp`: the 1 vs 1 vial scaled to 0.34x, no caption; see "HEALTH VIAL" below), the sprite box `.sq-unit`, and `.sq-panel` under the feet with the name in the 1 vs 1 outlined pixel font (no `derse` prefix) and the stat and status chips (the 1 vs 1 `.battler-chip` style, smaller, stacked upward over the feet). Widths, the fainted class and the chips are set in `refreshRoster` (called from `updateHealthBars` and `updateCombatData`), by CSSOM. The acting pair reads `combatData`, which can be a snapshot that shows only the hits landed so far, so the pills follow the animation; everyone else reads the live battler.

**The acting pair.** `setActors(cs)` swaps `combatData.player` / `.enemy` and redraws. The ally and the enemy that are `combatData.player` and `.enemy` also get the 1 vs 1 classes (`player-sprite-container` / `player-sprite`, `enemy-sprite-container` / `enemy-sprite`, and the `battler-badges-player` / `-enemy` chips); nobody else does. So every effect, animation and Fraymotif animation that looks the actor up with those selectors finds the real battler at its real place on the stage (see the animations doc). `sameBattler` matches a snapshot copy to the live battler by id and name.

**Markers** (`css/switch-battle-party.css`), drawn like the strife and Fraymotif effects: pixel art (SVG masks with crisp cells), stepped frames (`steps(1, end)`), and the strife pixel rim on the sprite. `--sq-mark` is each slot's colour, set by CSSOM in `refreshRoster`: an ally's own colour (`chargeColor`, the colour of its Fraymotif charge), `#ff1744` on an enemy. The commanded ally (`combatData.player`) gets a bobbing pixel chevron over its vial, a pixel floor ring and a rim in its colour (1 px, a 2 px flash), shown while a menu is open (`selecting`, potion, ALTERNATE) and in the target step. The targeted enemy gets an ALIGN-style reticle that snaps in from wide, locks and blinks over its body, a red floor ring and a blinking red rim, in the target step only. Both are the class `sq-mark` on the slot; reduced motion keeps them still (a steady 1 px rim). The banner (`.sq-banner`) is a black box with a 2 px border in the same colour, the name (or PICK A TARGET) in that colour and the rest white.

**The fraymotif menu covers the battlefield**, so nothing from the field shows over it: the Fraymotif auras (`syncAuras` in `fraymotifAnims/shared.js` stops them while the phase is `fraymotif`), Austine's counter preview (`mountIntelPanel`), the squad banner and the field itself. Closing the menu re-renders and brings them back. The old 2 s colour transition is turned off for the whole squad stage in the CSS.

**Fainted battlers** stay on the stage: class `sq-down`, grey, sunk, slightly tilted, still, with an empty pill (the 1 vs 1 enemy fade-out is replaced by the same grey look in squad battles).

The one-line banner `.sq-banner` (right, over the enemies) says `<NAME>'S TURN   ESC: BACK` while a menu is open with more than one ally up, and `PICK A TARGET   ARROWS   ENTER   ESC` in the target step.

The target step (`beginTargetSelect`, phase `target`) hides the strife menu and shows the banner: arrows or WASD move the red reticle over the enemies (the enemies run left to right, slot 0 first, so Right / Down / D / S go to the next enemy and Left / Up / A / W to the previous one, wrapping), ENTER or SPACE confirm, a click on a living enemy's sprite or slot confirms (`attachSquadHandlers`; only living enemy slots take the pointer in the target step), Escape goes back to the menu. In the menu Escape goes back to the previous ally's choice (`canCancelCommand`, `onCancelCommand`). Both keys are taken in the capture phase (`setupPartyKeys`). The menu, the Fraymotif menu, the potion list and the ALTERNATE picker all read the commanded ally from `combatData.player`. While the Fraymotif menu is open the stage is replaced by its own background, as in 1 vs 1.

## Input

- **Keyboard:** `battleUIInput.js` `setupKeyboardNavigation()` moves focus over the visible buttons (`getNavigableButtons()`: strife options, Fraymotif abilities and back, potion rows and back, ALTERNATE rows and back) with `ArrowUp`/`W` and `ArrowDown`/`S`. `Enter` and `Space` click the focused button. `updateButtonFocus()` keeps the focus ring and tooltip on it. The focused button also gets the `is-focused` class; the ring itself is the inline `transform` and `box-shadow`, and `.fraymotif-ability-button.fm-aspect.is-focused` in `css/switch-battle.css` overrides the shadow so it shows on every palette. `cleanup()` removes the listeners when the battle ends.
- **Space during typing:** finishes the current line instantly. A capture-phase listener in `battleUIHandlers.js` (`setupEventListeners`) checks `isTyping()` first. The text renderer's `waitForInput` also accepts Space to continue.
- **Click:** `attachButtonHandlers()` (`battleUIHandlers.js`) wires the strife, Fraymotif and back buttons. Clicking the battle log finishes the line that is typing.
- **Escape** steps back one level.
  - In a sub-menu (the Fraymotif menu, the potion list or the ALTERNATE picker) it goes back to the main strife menu without using the turn, as the menu's BACK TO STRIFE button does (`closeFraymotifMenu`, `closePotionMenu`, `closeAlternateMenu`). This is a capture-phase listener in `battleUIHandlers.js` `setupEventListeners` that stops the key, so the same press does not also open the settings window.
  - On the main strife menu Esc is not taken here, so the global listener (`gameInput.js`) opens the settings window over the battle. Esc there closes it again.
  - In a squad the menu's Esc first undoes the previous ally's choice while there is one (below), and the target step has its own Esc.
  - The `battle-ui` suite checks the whole chain.
- **Hover:** `bindHover` moves the focus to the hovered button, so the focus and tooltip follow the mouse. Entering a button hides the tooltip and starts its wait again.
- **Touch:** a finger cannot hover, so on a touch screen (`TOUCH` from `touchText.js`) the first tap on a strife option or a Fraymotif ability is a first tap (`firstTap` in `battleUIHandlers.js`): it moves the focus there and shows the tooltip at once, with no 2 s wait, ending in "Tap again to use it". The next tap on that button uses it. Only real taps count (`e.isTrusted`), so the A button's `click()` uses the focused option at once. `BattleUI.tapArmed` holds the armed button; it is cleared when a tap lands outside the options, when the phase changes (a new menu or turn), and when the option is used. A tap on a strife option that cannot be used now (the 600 ms cooldown) only shows its tooltip.
- **Cooldown:** after each render, the strife buttons are disabled for `cooldownDuration` (600 ms, `battleUIAnimations.js` `startButtonCooldown`). The `cooling-down` class dims them (`battle/battleEffects.css`). The click handler also ignores a click unless `currentPhase === 'selecting'`. The menu is replaced by the battle log in the `animating` phase (`renderActionPanel`), so no button exists while a turn resolves, and the intro (which the 600 ms cooldown can end before) takes no choice either. A fast double click cannot queue two actions.

## Battle log and text (`battleTextRenderer.js`)

`BattleTextRenderer` (classic global) owns the message list and the typewriter:

- `addLogMessage(message, color, onRender)` appends a line. `getMessages`, `setMessages`, `clearMessages` manage the list.
- Typing: `startTyping()`, `typeTick()` reveal one character at a time, `finishTyping()` shows the whole line, `isTyping()` says whether it is running. `onTypeUpdate` (set in `BattleUI`) refreshes the log while typing.
- `wrapLogText(text, maxWidth)` and `getLogLines(msg, maxWidth)` wrap lines to the log's width, using `measureChar` for each glyph.
- `waitForInput(callback, container, timeout)` shows the `#continuePrompt` element (class `continue-prompt`) and waits for Space or the timeout before continuing. The animation code uses this to pause between messages. A round asks for one press (after the enemy's action); a player's action goes on by itself after its line has typed (`_beatThen`, battleControllerTurns.js).
- Log colours (`battleNames.js`): each line takes the colour of whoever acts (`logColor`): a hero's name-tag colour (lifted until it reads on the log), or Derse red for enemies. Names come from `battlerName()` ("Derse Agent", "Opal"), never a raw id.
- `showMultiHitMessages(...)` prints each hit of a multi-hit move, with a wait between hits.
- Text is drawn with `BitmapFontRenderer` (`bitmapFont.js`) through `createPixelatedText` and `renderPixelatedText`. Presets (`command`, `button`, `strife`) set size, colour and shadow.

## Potion menu (ALCHEMIZE)

In a squad with two or more living allies, picking a potion opens a target step first: one button per living ally (`potionTarget` phase, `renderPotionTargets`, `attachPotionTargetHandlers`), then BACK to the potions. The potion goes to the ally picked (`drinkPotion(id, target)`). In a 1 vs 1 fight it goes to Isabela.

Six rows, one per potion in `POTION_IDS` (`map/mapGrist.js`), then BACK. The rows are 30px high so the menu fits the 640x480 stage under the strife notice line. Each row shows the name, the effect (`HEAL 25% HP`, `+1 ATK`, ...) and the count held (`x2`). The row's border colour comes from the potion's `accent` (`potion-garnet`, `potion-ruby`, and so on).

A row is dimmed (`is-empty` with no potion held, `is-capped` when the drink would do nothing) by colour and saturation, not opacity, so its text stays readable, and its tooltip gives the reason. Names and effects stay on one line; the count is plain `xN`, and the tooltip says how many can be drunk now when some need a partner. `potionBlockReason(id)` gives that reason: no potion held, the stage at +6, or HP already full for the heal. A dimmed row still takes the click, shows the reason in the menu notice and does not use the turn.

## ALTERNATE picker (`battleUIAlternate.js`)

ALTERNATE (Alexis, Austine) opens a list instead of cycling. The ALTERNATE click calls `openAlternateMenu()`, which asks the combat system `strifeBlockReason('alternate')` (nothing else in the deck: the strife notice `No other weapons in deck!`, no phase change) and otherwise `showAlternateUI()` (phase `alternate`). `renderAlternateSelection()` draws one row per choice from `combatSystem.getAlternateChoices()` (name, `PHYSICAL`/`SPECIAL` and power, and an `IN USE` mark on the current one; `.alt-panel`, `.alt-button`, `.is-current`, `.alt-back-button`, styled with the potion menu's rules in `css/switch-battle.css`) and BACK. Keyboard focus starts on the first choice that is not in use. Arrow keys move, Enter or Space picks, Escape or BACK closes the picker with nothing used.

Picking the weapon already in use only shows `... is already in use!` in the picker. Picking another one sets phase `animating` and calls `onAlternateSelected(id)`, which is `BattleController.useStrifeAction('alternate', id)`: the switch uses the turn like any strife action (it goes through the normal turn order, priority 0, and plays as a status action: no attack animation). Nothing changes until a pick, so BACK is free.

## Strife tooltip delay

A strife option's tooltip (`.action-button`) does not show at once. `showTooltipForButton` (`battleUIBadges.js`) routes strife buttons to `scheduleStrifeTooltip`: the tooltip appears after `TOOLTIP_DELAY_MS` (2000 ms) of continuous hover or keyboard focus on the same button. Meanwhile the button has the `tip-charging` class: a bright band (`.action-button.tip-charging::after`, `css/switch-battle-fx.css`) sweeps across it from the left edge to the right edge in a 2 s linear CSS animation (`tip-shine`), so the wait reads as loading. When the tooltip shows, the class switches to `tip-shown`. Moving the pointer away (`hideTooltip`), or moving focus to another button, cancels both the timer and the class; a repeat call for the same button (a re-render, or focus landing again) does not restart the wait. Under `prefers-reduced-motion: reduce` there is no sweep: the overlay is a still, semi-transparent fill over the whole button for the same 2 s. The Fraymotif, potion and ALTERNATE menus keep their instant tooltips. The state is `BattleUI.tooltipTimer` and `tooltipButton`. The strife tooltip only works while `currentPhase` is `selecting`: `currentPhase` is an accessor in `battleUI.js`, so entering any other phase (`animating` while a turn resolves, `intro`, the `target` step, a sub-menu) hides a visible tooltip and cancels the 2 s timer and shine at once, and `showTooltipForButton` (and the timer callback, which also checks the button is still in the page) refuse to start one in any other phase. This matters because a click on an option re-renders the screen: a player who clicks before the 2 s are up used to see the tooltip pop up over the attack animation when the old timer fired. No `title` attributes are used in the battle UI, so there is no native browser tooltip. The tooltip returns when the menu is idle again. The `polish` suite drives the real mouse and keyboard through whole turns (1 vs 1, party, ASSAIL, ANTHEM) and fails if the tooltip, its wait or its shine is seen outside the idle menu.

## Tooltips, badges and stats

- `battleUIBadges.js` builds the battler badges from `battleUIShared.js`'s `STAT_BADGE_LABELS` (`ATK`, `DEF`, `SP.ATK`, and so on) and the current stage modifiers. Stage changes show as up or down chips, and status effects get their own chips. Confusion (`statusEffects.confusion`) shows as a `CONFUSION` chip with its turns left; AVENGE and ABJURE show as their own chips for the turn they are up.
- Weapon names are not shown in the battle UI. The map's character stats window (`map/mapCharacterStatsUI.js`) shows them, so that is where a weapon's JUJU tag (`juju: true`) applies.
- Strife option tooltips come from the `tooltip` text in `STRIFE_OPTIONS` (`battleCombatData.js`). Fraymotif tooltips come from `getFraymotifTooltip`, with the power described by `describeFraymotifPower`.
- `escapeHtml()` (`battleUIShared.js`) escapes all text that goes into `innerHTML`. Use it for any new text from data.

## Counter preview (`battleUIIntel.js`)

Only while Austine is the fighter and holds the Ability Amulet (`ability_amulet`). The intel box (`.battle-intel`, right side, 150 px from the top, clear of the enemy's vial and sprite) reads:

- `NEXT: <enemy move>`: the move planned for this turn (`enemy.plannedMoveIndex`, see the battle core doc). Shows `...` while the enemy is acting, when no plan is set.
- `BEST: <strife option>`: `bestCounterOption` for that move (`--` when none fits).

The BEST button gets the `strife-best` class (a gold pulse, off under reduced motion). The class is only set while the phase is `selecting`. `mountIntelPanel()` runs at the end of every `render()`, so the box survives re-renders the same way the victory panel does. It is built with DOM calls, and its styles are in `css/switch-battle-fx.css`.

## Files

| File | What it does |
|------|--------------|
| `battle/battleUI.js` | `BattleUI` core: state, `init`, `show`, `hide`, `render` (phase dispatch), `applyDynamicStyles`, `updateCombatData`, `updateHealthBars`. Mixes in the other `battleUI*.js` modules and exports `BattleUI`. |
| `battle/battleUIParty.js` | `BattleUI` mixin: the squad view (cards, `setSquadView`, `setActors`, `refreshRoster`), the target step and its keys, `spriteUrl`. |
| `css/switch-battle-party.css` | Cards, highlights and banner of the squad view. |
| `battle/battleVial.js` | The HEALTH VIAL: `vialMarkup`, `setVial` (rod slide, faint pop), `paintVial` (gel and capsule colour). |
| `battle/battleUIPanels.js` | Battle field (sprites, HP bars, vitals) and the action panel (main strife menu with its option art). |
| `battle/battleUIBadges.js` | Turn pips, stat and status badges, the tooltip element and its 2 s delay for strife options (`showTooltipForButton`, `scheduleStrifeTooltip`, `cancelTooltipDelay`, `hideTooltip`), Fraymotif tooltip text. |
| `battle/battleUIFraymotif.js` | Fraymotif menu, the per-fraymotif charge bars and the background. See the Fraymotif doc. |
| `battle/fraymotifStyle.js` | `paintFraymotifButton`: the Fraymotif button in its caster's aspect colours (`ASPECT_PALETTES`); a joint fraymotif keeps those colours and takes its partner's hover effect and outline, in the partner's colour (`--fm-fx`). `buildAspectFx(aspect)` adds the hover effect (an empty `.fm-fx` span, or an SVG for mind, life and rage). Styles: `.fm-*` in `css/switch-battle.css`, the hover effects in `css/switch-fraymotif-hover.css`. |
| `battle/battleUIPotions.js` | `BattleUI` mixin: the ALCHEMIZE potion menu. Opens on the ALCHEMIZE click (`openPotionMenu`; no potions gives the `strife-notice` and keeps the turn), lists the six potions with effect and count (empty rows, stage-capped rows and the heal at full HP are dimmed and show a reason when pressed), BACK returns to the strife menu (`closePotionMenu`). A press calls `onPotionSelected`, which is `BattleController.usePotion`. |
| `battle/battleUIAlternate.js` | `BattleUI` mixin: the ALTERNATE picker (`openAlternateMenu`, `showAlternateUI`, `closeAlternateMenu`, `handleAlternateSelection`, `renderAlternateSelection`, `attachAlternateHandlers`). |
| `battle/battleUILog.js` | Battle log rendering and redraw, pixelated text helpers. |
| `battle/battleUIHandlers.js` | Event wiring: document keyboard listener, log click, button click and hover handlers. |
| `battle/battleUIInput.js` | `BattleUIInput`: keyboard navigation and focus over the visible buttons. |
| `battle/battleUIAnimations.js` | Wrappers over `battleAnimations.js` (intro, damage, attack with result), multi-hit messages, input wait, button cooldown. |
| `battle/battleUIVictory.js` | The victory panel: builds the DOM (no innerHTML), keyboard and click dismissal, remounts after each render. See `game-switch-battle-core.md` ("Victory"). |
| `battle/battleUIIntel.js` | `BattleUI` mixin: Austine's counter preview (NEXT and BEST box, `strife-best` highlight). Remounted after each render. See "Counter preview" above. |
| `battle/battleUIEffects.js` | Visual feedback for hits, heals, crits, misses, stat arrows, faints and flourishes (see the animations doc). |
| `battle/battleUIShared.js` | `escapeHtml` and `STAT_BADGE_LABELS`. |
| `battle/battleTextRenderer.js` | Classic script. `BattleTextRenderer`: message queue, typewriter, wrapping, input wait, multi-hit text, presets. |
| `battle/battleEffects.css` | Battle CSS: sprite motion keyframes, damage shake, `#combatUI`, the cooldown look. |
| `css/switch-battle-vial.css` | The HEALTH VIAL: capsule, sliding rod and its clip, gel, gel flicker, pop, squad scale. |
| `css/switch-battle-motion.css` | The stepped strife idle and the impact flash. |
| `css/switch-battle.css` | Static layout of the battle markup: field, HP bars, action menu, log, Fraymotif menu, tooltip, prompt and the victory panel (gold border, Press Start 2P, blinking SPACE prompt, reduced-motion aware). |
| `css/switch-battle-fx.css` | Battle feedback styling and the stat and status chips (see the animations doc). |
| `css/switch-fraymotif-hover.css` | Per-aspect hover and focus effect of the Fraymotif buttons (battle menu and character window), driven by `buildAspectFx` in `battle/fraymotifStyle.js`. |
| `bitmapFont.js` | The pixel font (strife option lettering) used by the log and the fraymotif menu (see the map renderer doc). |
