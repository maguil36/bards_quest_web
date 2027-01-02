# Shared menus (both games)

`public/games/shared/` holds the menu pieces that the Black King and the Switch game use, so the two menus stay the same
and a fix lands in both. Each game keeps its own pages, its own input layer and its own state machine.

## What is in the folder

| File | What it is |
|---|---|
| `dom.js` | `el(tag, cls, text)`: the one element maker. Text goes in as text, never as HTML. |
| `nav.js` | `createNav(getRoot)`: moving with the arrows and the controller through a menu's targets (buttons, inputs, `[tabindex="0"]`, scroll lists). `data-nav` names a target so the focus survives a redraw. |
| `fullscreen.js` | `fullscreen = { on(), can(), toggle() }`: the browser's fullscreen for the FULLSCREEN button. |
| `bindings.js` | `createBindings(table, { allow, deny, mouse })`: which key or pad button each control has now (see below). |
| `controlsPanel.js` | `createControlsPanel(parent, {...})`: the CONTROLS page (every key rebindable). |
| `settingsPanel.js` | `createSettingsPanel(parent, {...})`: the SETTINGS panel and the reset question. |
| `stageScale.js` | `gsStageScale(w, h)`: how big the 640 x 480 stage is drawn in a window. Classic script. The Switch game's stage and the Black King's menu and gear (`--fit`) both use it, so they have the same size. |
| `menu.css` | The panels' look, every rule prefixed `gs-`. Each game loads its own `@font-face`. |

## The two contracts

**Bindings.** `createBindings(table)` takes controls in the shape of `black-king/data/controls.js`: `{ id, row, group, keys,
pad, move, press, fixed }`. It returns the lookups and the changes (`keysOf`, `padOf`, `rebind`, `rebindPad`,
`resetBindings`, `savedBindings`, `loadBindings`, `onBindings`, `label`, `fill`, `codeLabel`, ...). Three lookups are for an
input layer that reads fixed keys: `slotOf(code)` (the control that has the key now), `tableKey(id, slot)` (the key the
table gives that slot) and `inTable(code)`. Ctrl's name is `Ctrl`; ShiftRight and ControlRight count as their left key.
`allow` puts codes on the usual set, `deny` takes them off (it wins), `mouse: false` takes the mouse buttons out.
Loading a save: when the table has moved a key since the save, a control the save does not name takes a key the saved
controls gave up, else the first free letter, and never a mouse button. The set is dropped whole only when two saved controls
share a key.

**Panels.** `createSettingsPanel(parent, { keyText, fullscreen, music, sfx, onChange, onResume, onPage, resetText, onReset })`
returns `{ open(focus), ask(), cancelAsk(), close(), relabel(), nav, view }`. `keyText(id)` gives the key's name for
`'controls' | 'stats' | 'quests'` ('' when there is none, then no brackets). `music` and `sfx` are `{ get(), set(v),
preview() }`. The buttons' names are `close`, `resume`, `fullscreen`, `btn-controls`, `btn-stats`, `btn-quests`,
`vol-music`, `vol-sfx`, `btn-reset`, `ask-cancel`, `ask-reset`.
`createControlsPanel(parent, { controls, groups, tricks, bindings, capture, pad, useKeyboard, onBack })` returns
`{ open(padNow, fromSettings), close(), setDevice(pad), capturing(), nav, isOn }`. `capture(fn, box)` is the game's input
layer's capture; with `pad: false` there is no Keyboard/Controller switch and the bar holds RESET CONTROLS only.
A control may have `label`: a fixed text shown as its one cap (no capture, no keys). It is always visible. When every control has a `label`, the panel has no bar (no Reset) and no foot line, and the focus starts on the X. The Switch game's touch screen uses this for its on-screen buttons.

## The way back

A page opened from SETTINGS goes back to SETTINGS (its X or back button, Esc, or its own key again), with the focus on the
button it came from. A page opened from play goes back to play. A page's key on another page goes straight there and keeps
where "back" leads. While the reset question is open, the page keys do nothing and Esc is Cancel. While a key capture waits,
the key goes to the capture only. Each game's menu state machine (`black-king/ui/menu.js`) does this; the shared panels only
report what was pressed.

## A third game

1. Write the table of controls (same shape as `data/controls.js`) and the pages the game has.
2. `const B = createBindings(TABLE, { deny: [...] })`, and wire its input layer to `B.slotOf`, `B.tableKey` and
   `B.inTable` if its game keys are read by fixed codes (see the Switch game's `gameKeys.js`).
3. Build the panels with `createSettingsPanel` and `createControlsPanel`, and write a menu state machine like
   `black-king/ui/menu.js`: the views, the way back, and the game's own pages.
4. Link `shared/menu.css` before the game's window styles, and give the gear the class `gs-gear`.
