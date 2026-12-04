# Switch battle: UI, input and text

The battle screen is HTML and CSS drawn into `#combatUI` on top of the game canvas. This doc covers the `BattleUI` host and its mixins, the panels, the keyboard and click input, the battle log, the typewriter text, and the tooltips and stat badges. The animations and feedback effects are in `docs/game-switch-battle-animations.md`.

## How it connects

- `BattleUI` (`battle/battleUI.js`) is created in `game.js` as `this.battleUI = new BattleUI(gameState)`. Its constructor makes a `BattleTextRenderer` (the log and typing), a `BattleAnimations` (intro, attacks, damage, victory) and a `BattleUIInput` (keyboard focus). It finds the `#combatUI` container in `init()`.
- `BattleOrchestrator`/`BattleController` call `battleUI.show(combatData)` to open the screen, `battleUI.render()` after each change, `battleUI.updateCombatData(...)` for HP and stage updates, and `battleUI.hide()` at the end.
- `render()` rebuilds the screen with `innerHTML`, then calls `applyDynamicStyles()` straight away. The phases are `intro` (set by `show`), `selecting` (the player can act), `animating` (the turn is playing, input is blocked) and `fraymotif` (the Fraymotif menu is open). The field is drawn with `renderBattleField`, or the Fraymotif background in the fraymotif phase.
- Strife choices leave through `battleUI.onStrifeAction(action)` (set by `BattleController.startAgentCombat`). The Fraymotif menu leaves through `onFragmotifSelected(index)`.
- `BattleUI` is built from a host and mixins: `Object.assign(BattleUI.prototype, panelMethods, badgeMethods, fraymotifMethods, logMethods, animationMethods, handlerMethods, effectMethods)` at the bottom of `battleUI.js`.

## Styling and CSP

The site CSP is `style-src 'self'`, which blocks `style="..."` attributes written from HTML strings. So:

- Static styling lives in CSS classes: `css/switch-battle.css` (layout, HP bars, action menu, log, Fraymotif menu, tooltip, prompt) and the feedback classes in `css/switch-battle-fx.css`.
- Values that change are set with CSSOM after the markup is in place. `applyDynamicStyles()` (`battleUI.js`) sets the HP bar widths (`updateHealthBars`), the Fraymotif meter fill and the Fraymotif background image. Button art sets the ANTHEM clip-path and the aspect-colour border of the text fallback the same way.
- Never write a `style=` attribute into a template string. Use a class, or set the property through `el.style` after insertion.

## Screen layout

| Area | Drawn by |
|------|----------|
| Battle field: sprites, HP bars and vitals | `renderBattleField` (`battleUIPanels.js`). The bar widths are set by `updateHealthBars` (`battleUI.js`). |
| Stat and status chips above each HP bar | `renderBattlerBadges` (`battleUIBadges.js`), styled by `css/switch-battle-fx.css` |
| Action menu (strife options as art buttons) | `renderActionPanel` and `renderMainMenu` (`battleUIPanels.js`). The option list is `window.STRIFE_OPTIONS`. |
| Fraymotif menu (charge meter, ability buttons, back button) | `renderFragmotifSelection`, `renderFragmotifMeter` (`battleUIFraymotif.js`) |
| Fraymotif background (fraymotif phase, in place of the field) | `renderFragmotifBackground`, then `applyDynamicStyles` |
| Battle log | `renderBattleLog`, `refreshBattleLog`, `renderLogMessageHTML` (`battleUILog.js`) |
| Tooltip | `renderTooltipElement` (`battleUIBadges.js`), positioned by `showTooltipForButton` and hidden by `hideTooltip` |

Turn pips (up to four, then a number) show a timed effect's turns left (`renderTurnPips`).

The `moves`, `items` and abscond screens were removed. No code set their phases, so they could not be reached.

## Input

- **Keyboard:** `battleUIInput.js` `setupKeyboardNavigation()` moves focus over the visible buttons (`getNavigableButtons()`: strife options, Fraymotif abilities, the Fraymotif back button) with `ArrowUp`/`W` and `ArrowDown`/`S`. `Enter` and `Space` click the focused button. `updateButtonFocus()` keeps the focus ring and tooltip on it. `cleanup()` removes the listeners when the battle ends.
- **Space during typing:** finishes the current line instantly. A capture-phase listener in `battleUIHandlers.js` (`setupEventListeners`) checks `isTyping()` first. The text renderer's `waitForInput` also accepts Space to continue.
- **Click:** `attachButtonHandlers()` (`battleUIHandlers.js`) wires the strife, Fraymotif and back buttons. Clicking the battle log finishes the line that is typing.
- **Hover:** `bindHover` moves the focus to the hovered button, so the focus and tooltip follow the mouse.
- **Cooldown:** after an action, buttons are disabled for `cooldownDuration` (4500 ms, `battleUIAnimations.js` `startButtonCooldown`). The `cooling-down` class dims them (`battle/battleEffects.css`), so mashing does not skip the animations.

## Battle log and text (`battleTextRenderer.js`)

`BattleTextRenderer` (classic global) owns the message list and the typewriter:

- `addLogMessage(message, color, onRender)` appends a line. `getMessages`, `setMessages`, `clearMessages` manage the list.
- Typing: `startTyping()`, `typeTick()` reveal one character at a time, `finishTyping()` shows the whole line, `isTyping()` says whether it is running. `onTypeUpdate` (set in `BattleUI`) refreshes the log while typing.
- `wrapLogText(text, maxWidth)` and `getLogLines(msg, maxWidth)` wrap lines to the log's width, using `measureChar` for each glyph.
- `waitForInput(callback, container, timeout)` shows the `#continuePrompt` element (class `continue-prompt`) and waits for Space or the timeout before continuing. The animation code uses this to pause between messages.
- `showMultiHitMessages(...)` prints each hit of a multi-hit move, with a wait between hits.
- Text is drawn with `BitmapFontRenderer` (`bitmapFont.js`) through `createPixelatedText` and `renderPixelatedText`. Presets (`command`, `button`, `strife`) set size, colour and shadow.

## Tooltips, badges and stats

- `battleUIBadges.js` builds the battler badges from `battleUIShared.js`'s `STAT_BADGE_LABELS` (`ATK`, `DEF`, `SP.ATK`, and so on) and the current stage modifiers. Stage changes show as up or down chips, and status effects get their own chips.
- Strife option tooltips come from the `tooltip` text in `STRIFE_OPTIONS` (`battleCombatData.js`). Fraymotif tooltips come from `getFraymotifTooltip`, with the power described by `describeFraymotifPower`.
- `escapeHtml()` (`battleUIShared.js`) escapes all text that goes into `innerHTML`. Use it for any new text from data.

## Files

| File | What it does |
|------|--------------|
| `battle/battleUI.js` | `BattleUI` core: state, `init`, `show`, `hide`, `render` (phase dispatch), `applyDynamicStyles`, `updateCombatData`, `updateHealthBars`. Mixes in the other `battleUI*.js` modules and exports `BattleUI`. |
| `battle/battleUIPanels.js` | Battle field (sprites, HP bars, vitals) and the action panel (main strife menu with its option art). |
| `battle/battleUIBadges.js` | Turn pips, stat and status badges, the tooltip element, strife and battler tooltips, Fraymotif tooltip text. |
| `battle/battleUIFraymotif.js` | Fraymotif menu, its charge meter and background. See the Fraymotif doc. |
| `battle/battleUILog.js` | Battle log rendering and redraw, pixelated text helpers. |
| `battle/battleUIHandlers.js` | Event wiring: document keyboard listener, log click, button click and hover handlers. |
| `battle/battleUIInput.js` | `BattleUIInput`: keyboard navigation and focus over the visible buttons. |
| `battle/battleUIAnimations.js` | Wrappers over `battleAnimations.js` (intro, damage, victory, attack with result), multi-hit messages, input wait, button cooldown. |
| `battle/battleUIEffects.js` | Visual feedback for hits, heals, crits, misses, stat arrows, faints and flourishes (see the animations doc). |
| `battle/battleUIShared.js` | `escapeHtml` and `STAT_BADGE_LABELS`. |
| `battle/battleTextRenderer.js` | Classic script. `BattleTextRenderer`: message queue, typewriter, wrapping, input wait, multi-hit text, presets. |
| `battle/battleEffects.css` | Battle CSS: sprite motion keyframes, damage shake, victory flash, `#combatUI`, the stat-wave effect, the cooldown look. |
| `css/switch-battle.css` | Static layout of the battle markup: field, HP bars, action menu, log, Fraymotif menu, tooltip and prompt. |
| `css/switch-battle-fx.css` | Battle feedback styling and the stat and status chips (see the animations doc). |
| `bitmapFont.js` | The pixel font used by the log (see the map renderer doc). |
