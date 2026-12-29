// switchPages.js: the Switch game's own pages (the sylladex, the grist, the fraymotif look) inside our window. Their modules
// load once, on demand; until they are in, a page shows an empty box and asks for a redraw when they are.
//
// The Switch game's state (GameState) is made here as a stand-in that can never touch the player's save: its save, load,
// reset and wipe methods do nothing, and it posts nothing to the comic page. Nothing can be done with it: every action
// answers "Not in this fight". Its only effects are what the pages show when clicked (a card's text, a modus guide).
import { el } from './strifeCard.js';

const SW = (path) => new URL(`../../switch/${path}`, import.meta.url).href;
const MODULES = [
  'battle/fraymotifStyle.js', 'battle/battleFraymotifData.js', 'map/mapCharacters.js', 'map/sylladex/ui/index.js', 'map/mapGristTorrent.js'
];

let loading = null;
let lib = null;
let failed = false;

// Loads the Switch modules once. Resolves to { style, data, chars, sylladexPage, gristEl, gs }, or rejects.
export function loadSwitch() {
  if (!loading) {
    loading = Promise.all(MODULES.map((m) => import(SW(m))))
      .then(([style, data, chars, sylladex, grist]) => {
        lib = {
          style, data, chars, sylladexPage: sylladex.sylladexPageFor, gristEl: grist.gristTorrentEl,
          gs: stillGameState(chars.GameState)
        };
        return lib;
      })
      .catch((e) => { failed = true; console.error('Switch pages did not load', e); throw e; });
  }
  return loading;
}

// The loaded modules, or null while they load (or when they failed).
export function switchReady() {
  return lib;
}

// draw(lib) when the modules are in. Otherwise an empty 597 x 357 box, and ctx.redraw() once they have loaded or failed.
export function withSwitch(ctx, draw) {
  if (lib) return draw(lib);
  const box = el('div', 'bk-switch-wait');
  if (failed) { box.textContent = 'Could not load this page.'; return box; }
  loadSwitch().then(() => ctx.redraw(), () => ctx.redraw());
  return box;
}

// A fraymotif button's name as pixel text, drawn with the Switch game's font (BitmapFontRenderer is a classic script global,
// loaded with the page). Null without it: the button then shows the plain name.
let nameFont = null;
export function nameCanvas(text, color) {
  if (typeof BitmapFontRenderer === 'undefined') return null;
  if (!nameFont) {
    nameFont = new BitmapFontRenderer({
      fontFamily: '"Courier New", monospace',
      fontWeight: '900',
      baseFontSize: 14,
      scale: 8,
      opacityThreshold: 200
    });
  }
  const canvas = nameFont.renderText(text, color, 'transparent', null, 0, 1.75, false, 14);
  canvas.style.maxWidth = '100%';
  canvas.style.height = 'auto';
  return canvas;
}

const noSave = () => {};
const notHere = () => ({ ok: false, reason: 'Not in this fight' });

// A GameState for Alexis alone, with the starting grist on her. It writes and reads nothing and posts nothing.
function stillGameState(GameState) {
  const gs = new GameState();
  Object.assign(gs, {
    save: noSave,
    load: noSave,
    reset: noSave,
    wipeSave: noSave,
    broadcastGrist: noSave,
    currentCharacter: 'alexis',
    unlockedCharacters: new Set(['alexis']),
    sylladexAction: () => ({ ok: false, message: 'Not in this fight.', spilled: [], log: '' }),
    sylladexPreview: () => ({ ok: false }),
    startGristTransfer: notHere,
    pauseGristTransfer: notHere,
    resumeGristTransfer: notHere,
    cancelGristTransfer: notHere
  });
  // The starting grist is Opal's in the Switch game: it is Alexis's here.
  const opal = gs.grist.opal;
  gs.grist.alexis = { ...opal };
  gs.grist.opal = Object.fromEntries(Object.keys(opal).map((id) => [id, 0]));
  return gs;
}

// The page's root: the Switch game's stats window (#characterStatsModal, its CSS is scoped to that id), sized to the page.
export function hostEl(child) {
  const host = el('div');
  host.id = 'characterStatsModal';
  host.className = 'bk-host';
  host.append(child);
  return host;
}
