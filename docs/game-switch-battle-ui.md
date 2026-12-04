# Switch battle: UI, input and text

The battle screen is HTML and CSS drawn into `#combatUI` on top of the game canvas. This doc covers the `BattleUI` host and its mixins, the panels, the keyboard and click input, the battle log, the typewriter text, and the tooltips and stat badges. The animations and feedback effects are in `docs/game-switch-battle-animations.md`.

## How it connects

- `BattleUI` (`battle/battleUI.js`) is created in `game.js` as `this.battleUI = new BattleUI(gameState)`. Its constructor makes a `BattleTextRenderer` (the log and typing), a `BattleAnimations` (intro, attacks, damage, victory) and a `BattleUIInput` (keyboard focus). It finds the `#combatUI` container in `init()`.
- `BattleOrchestrator`/`BattleController` call `battleUI.show(combatData)` to open the screen, `battleUI.render()` after each change, `battleUI.updateCombatData(...)` for HP and stage updates, and `battleUI.hide()` at the end.
- `render()` picks the screen for the current phase. The phases are `intro` (set by `show`), `selecting` (the player can act), `animating` (the turn is playing, input is blocked), and `fraymotif` (the Fraymotif menu is open). The field is drawn with `renderBattleField`, or the Fraymotif background in the Fraymotif phase.
- Player choices leave through `battleUI.onMoveSelected(index)` (set by `BattleController.startAgentCombat`). Strife, items, Fraymotifs and the other menu actions use the same pattern.
- `BattleUI` is built from a host and mixins: `Object.assign(BattleUI.prototype, panelMethods, badgeMethods, fraymotifMethods, logMethods, animationMethods, handlerMethods, effectMethods)` at the bottom of `battleUI.js`.

## Screen layout

| Area | Drawn by |
|------|----------|
| Battle field: player and enemy sprites, HP bars, names, level, aspect colour | `renderBattleField`, `renderHealthVitals` (`battleUIPanels.js`) |
| Stat and status chips above each HP bar | `renderBattlerBadges` (`battleUIBadges.js`), styled by `css/switch-battle-fx.css` |
| Command prompt ("==> Alexis used ...") | `renderCommandPrompt` |
| Action menu (main menu, strife list, Fraymotif entry, items, abscond) | `renderActionPanel`, `renderMainMenu`. The strife list is built from `window.STRIFE_OPTIONS`. |
| Move list | `renderMoveSelection`, `attachMoveHandlers` |
| Items list | `renderItemsSelection` |
| Abscond message | `renderAbscondMessage` |
| Battle log | `renderBattleLog`, `refreshBattleLog`, `renderLogMessageHTML` (`battleUILog.js`) |
| Fraymotif charge meter, selection and background | `battleUIFraymotif.js` |
| Tooltips for moves, strife options, battlers and Fraymotifs | `renderTooltipElement`, `showTooltipForButton`, `hideTooltip` (`battleUIBadges.js`) |

Turn pips (up to four, then a number) show a timed effect's turns left (`renderTurnPips`).

## Input

- **Keyboard:** `battleUIInput.js` `setupKeyboardNavigation()` moves focus over the visible buttons with `ArrowUp`/`W` and `ArrowDown`/`S`. `Enter` and `Space` activate the focused button. `getNavigableButtons()` and `updateButtonFocus()` keep the focus ring on the visible menu. `cleanup()` removes the listeners when the battle ends.
- **Escape:** `battleUIHandlers.js` returns from a sub-menu to the selecting screen when the phase is `menu`.
- **Space during typing:** finishes the current line instantly (`battleUIHandlers.js` checks `isTyping()` first). The text renderer's `waitForInput` also accepts Space to continue.
- **Click:** buttons have click handlers. `handleMoveSelection` runs the chosen move and calls `onMoveSelected`.
- **Cooldown:** after an action, buttons are disabled for `cooldownDuration` (4500 ms, `battleUIAnimations.js` `startButtonCooldown`), so mashing does not skip the animations.

## Battle log and text (`battleTextRenderer.js`)

`BattleTextRenderer` (classic global) owns the message list and the typewriter:

- `addLogMessage(message, color, onRender)` appends a line. `getMessages`, `setMessages`, `clearMessages` manage the list.
- Typing: `startTyping()`, `typeTick()` reveal one character at a time, `finishTyping()` shows the whole line, `isTyping()` says whether it is running. `onTypeUpdate` (set in `BattleUI`) refreshes the log while typing.
- `wrapLogText(text, maxWidth)` and `getLogLines(msg, maxWidth)` wrap lines to the log's width, using `measureChar` for each glyph.
- `waitForInput(callback, container, timeout)` shows a prompt and waits for Space (or the timeout) before continuing. The animation code uses this to pause between messages.
- `showMultiHitMessages(...)` prints each hit of a multi-hit move, with a wait between hits.
- Text is drawn with `BitmapFontRenderer` (`bitmapFont.js`) through `createPixelatedText` and `renderPixelatedText` (`battleUILog.js`). Presets (`command`, and others) set size, colour and shadow.


## Tooltips, badges and stats

- `battleUIBadges.js` builds the battler badges from `battleUIShared.js`'s `STAT_BADGE_LABELS` (`ATK`, `DEF`, `SP.ATK`, and so on) and the current stage modifiers. Stage changes show as up or down chips, and status effects get their own chips.
- Strife option tooltips come from the `tooltip` text in `STRIFE_OPTIONS` (`battleCombatData.js`). Fraymotif tooltips come from `getFraymotifTooltip`, with the power described by `describeFraymotifPower`.
- `escapeHtml()` (`battleUIShared.js`) escapes all text that goes into `innerHTML`. Use it for any new text from data.

## Files

| File | What it does |
|------|--------------|
| `battle/battleUI.js` | `BattleUI` core: state, `init`, `show`, `hide`, `render` (phase dispatch), `updateCombatData`, `updateHealthBars`. Mixes in the other `battleUI*.js` modules and exports `BattleUI`. |
| `battle/battleUIPanels.js` | Main panels: health vitals, command prompt, battle field, action panel, main menu, abscond message, items and move selection. |
| `battle/battleUIBadges.js` | Turn pips, stat and status badges, strife and battler tooltips, Fraymotif tooltip text. |
| `battle/battleUIFraymotif.js` | Fraymotif menu, charge meter and background (see the Fraymotif doc). |
| `battle/battleUILog.js` | Battle log rendering, log queue display, pixelated text helpers. |
| `battle/battleUIHandlers.js` | Event wiring: keyboard and click listeners, move buttons, move selection. |
| `battle/battleUIInput.js` | `BattleUIInput`: keyboard navigation and focus over the visible buttons. |
| `battle/battleUIAnimations.js` | Intro, strife title, damage, victory and attack animation wrappers, multi-hit messages, input wait, button cooldown. Calls into `battleAnimations.js`. |
| `battle/battleUIEffects.js` | Visual feedback for hits, heals, crits, misses, stat arrows, faints and flourishes (see the animations doc). |
| `battle/battleUIShared.js` | `escapeHtml` and `STAT_BADGE_LABELS`. |
| `battle/battleTextRenderer.js` | Classic script. `BattleTextRenderer`: message queue, typewriter, wrapping, input wait, multi-hit text, presets. |
| `battle/battleEffects.css` | Battle CSS: damage shake, flashes, victory and metallic flashes, `#combatUI`, the stat-wave effect. |
| `css/switch-battle-fx.css` | Battle feedback styling and the stat and status chips (see the animations doc). |
| `bitmapFont.js` | The pixel font used by the log (see the map renderer doc). |
