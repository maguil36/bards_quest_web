// menu.js: the Esc menu of the Black King, the state machine over the shared panels (shared/settingsPanel.js,
// shared/controlsPanel.js) and the game's own STATS window (ui/window.js) and QUESTS page (ui/questPanel.js).
// Views: null (closed), 'settings', 'confirm' (the reset question), 'controls', 'window', 'quests'. A page opened from
// SETTINGS goes back to SETTINGS (its X, Esc, or its own key again), with the focus on the button it came from; a page
// opened from the fight goes back to the fight. Another page's key goes straight there and keeps where back leads.
// Drawn at a fixed size and scaled to fit (--fit, set on the document). main.js owns the pause; this file reports a
// resume and a reset.
import { PAGES } from './pageData.js';
import { createWindow } from './window.js';
import { createQuestPanel } from './questPanel.js';
import { createSettingsPanel } from '../../shared/settingsPanel.js';
import { createControlsPanel } from '../../shared/controlsPanel.js';
import { el } from '../../shared/dom.js';
import { CONTROLS, CONTROL_GROUPS, TRICKS } from '../data/controls.js';
import B from '../input/bindings.js';
import { saveSettings } from './settings.js';

const KEYS = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
const PAGE_OF_KEY = { deck: 'window', quests: 'quests', controls: 'controls' };   // the press name -> the page it opens
const CONTROL_OF = { controls: 'controls', stats: 'deck', quests: 'quests' };     // the page -> the control whose key it shows
const RETURN_FOCUS = { controls: 'btn-controls', window: 'btn-stats', quests: 'btn-quests' };   // SETTINGS' button of a page

// root: the #menu element. fullscreen: the object of shared/fullscreen.js, or null. onResume(byClick): the fight goes
// on (byClick: a click, on RESUME, the X, the scrim or a back tab). onReset(byClick): a new fight.
export function createMenu(root, {
  getWorld, quests, input, audio, storage, fullscreen = null, onResume = () => {}, onReset = () => {},
} = {}) {
  let page = null;            // 'controls', 'window' or 'quests' while a page shows
  let fromSettings = false;   // the page came from SETTINGS (its back goes there)
  let lastPage = 'stats';     // the STATS page looked at last in this session
  let pad = false;

  const scrim = el('div', 'gs-scrim');
  root.append(scrim);

  const persist = () => saveSettings(storage, {
    music: audio ? audio.musicVolume : 1,
    sfx: audio ? audio.sfxVolume : 1,
    bindings: B.savedBindings()
  });
  B.onBindings(() => persist());

  const settings = createSettingsPanel(root, {
    keyText: (id) => B.label(CONTROL_OF[id], pad),
    fullscreen,
    music: {
      get: () => (audio ? audio.musicVolume : 1),
      set: (v) => { if (audio) audio.setMusicVolume(v); },
      preview: () => { if (audio) audio.previewMusic(); }
    },
    sfx: {
      get: () => (audio ? audio.sfxVolume : 1),
      set: (v) => { if (audio) audio.setSfxVolume(v); },
      preview: () => { if (audio) audio.previewSfx(); }
    },
    onChange: () => persist(),
    onResume: (byClick) => resume(byClick),
    onPage: (name) => (name === 'stats' ? mount('window', true, lastPage) : mount(name, true)),
    resetText: 'The fight starts over at wave 1. Your quests, controls and volume stay as they are.',
    onReset: (byClick) => reset(byClick)
  });
  const controls = createControlsPanel(root, {
    controls: CONTROLS,
    groups: CONTROL_GROUPS,
    tricks: TRICKS,
    bindings: B,
    capture: (fn, box) => input.capture(fn, box),
    pad: true,
    useKeyboard: () => input.useKeyboard(),
    onBack: () => backOut(true)
  });
  const win = createWindow(root, {
    getWorld,
    quests,
    onBack: (byClick) => backOut(byClick),
    onPage: (p) => { lastPage = p; }
  });
  const questPanel = createQuestPanel(root, { quests, onBack: () => backOut(true) });

  const isOpen = () => page !== null || settings.view !== null;
  const activeNav = () => {
    if (page === 'controls') return controls.nav;
    if (page === 'window') return win.nav;
    if (page === 'quests') return questPanel.nav;
    return settings.nav;
  };

  // The keys the menu takes itself: the arrows, Enter and Space, the page digits and the brackets. Pages' keys (C, E, Q)
  // and Esc come as names from the input layer (press).
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (controls.capturing()) return;   // a key capture waits: the input layer takes the key
    const enter = e.code === 'Space' || e.code === 'Enter';
    if (e.repeat && enter) { e.preventDefault(); return; }
    if (enter && e.defaultPrevented) return;   // a sylladex card has taken it
    if (enter && !(e.target.closest && e.target.closest('button, input'))) {
      e.preventDefault();
      activeNav().ok();
      return;
    }
    const dir = KEYS[e.code];
    if (dir) {
      // On the slider, Left and Right stay the browser's.
      if (dir.x && document.activeElement && document.activeElement.type === 'range') return;
      e.preventDefault();
      activeNav().move(dir);
      return;
    }
    if (page !== 'window') return;
    const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
    if (m) { e.preventDefault(); win.show(PAGES[Number(m[1]) - 1].id); return; }
    if (e.code === 'BracketLeft') { e.preventDefault(); win.step(-1); }
    else if (e.code === 'BracketRight') { e.preventDefault(); win.step(1); }
  };

  function show() {
    if (!root.classList.contains('is-open')) window.addEventListener('keydown', onKey);
    root.classList.add('is-open');
  }
  function hideAll() {
    settings.close();
    controls.close();
    win.close();
    questPanel.close();
    page = null;
  }

  function openSettings(focus = 'resume') {
    hideAll();
    fromSettings = false;
    settings.open(focus);
    show();
  }

  // A page, from SETTINGS (fromPanel) or from the fight. winPage: the STATS page to show.
  function mount(name, fromPanel, winPage) {
    hideAll();
    fromSettings = !!fromPanel;
    page = name;
    show();
    if (name === 'controls') controls.open(pad, fromSettings);
    else if (name === 'quests') questPanel.open(pad, fromSettings);
    else win.open(winPage || lastPage, { fromSettings, gamepad: pad });
  }

  // One step back: a page from SETTINGS goes to SETTINGS, a page from the fight resumes; the reset question goes back
  // to SETTINGS with the focus on RESET GAME; SETTINGS resumes.
  function backOut(byClick) {
    if (page) {
      if (fromSettings) { openSettings(RETURN_FOCUS[page]); return; }
      resume(byClick);
      return;
    }
    if (settings.view === 'confirm') { settings.cancelAsk(); return; }
    resume(byClick);
  }

  function close() {
    if (!isOpen()) return;
    hideAll();
    root.classList.remove('is-open');
    window.removeEventListener('keydown', onKey);
  }
  function resume(byClick) {
    close();
    onResume(byClick);
  }
  // The new fight: the menu closes, and main.js starts it (onReset).
  function reset(byClick) {
    close();
    onReset(byClick);
  }

  // One step back, but not by the click that cancels a waiting key capture.
  let capturing = false;
  scrim.addEventListener('pointerdown', () => { capturing = controls.capturing(); });
  scrim.addEventListener('click', () => { if (isOpen() && !capturing) backOut(true); });

  // The panels, the pages (640 x 480) and the gear are drawn at the Switch game's scale (shared/stageScale.js).
  function fit() {
    document.documentElement.style.setProperty('--fit', String(window.gsStageScale(innerWidth, innerHeight)));
  }
  window.addEventListener('resize', fit);
  fit();

  return {
    // The STATS window is redrawn when it is the page on the screen (after a sylladex action on the page).
    redraw() { if (page === 'window') win.redraw(); },
    openSettings,
    // A page from the fight: 'window' | 'quests' | 'controls'.
    openPage(name) { mount(name, false); },
    close,
    // A pressed name from the input layer (menu mode): pause and menuBack step back; deck, quests and controls open
    // their page (or go back from it); the menu's own moves go to the shown panel.
    press(name) {
      if (!isOpen()) return;
      if (name === 'pause' || name === 'menuBack') {
        if (page !== 'window' || !win.back()) backOut(false);
        return;
      }
      if (PAGE_OF_KEY[name]) {
        if (settings.view === 'confirm') return;   // the reset question takes no page key
        const to = PAGE_OF_KEY[name];
        if (page === to) { backOut(false); return; }
        mount(to, page ? fromSettings : true, to === 'window' ? lastPage : undefined);
        return;
      }
      if (name === 'menuUp') activeNav().move(KEYS.ArrowUp);
      else if (name === 'menuDown') activeNav().move(KEYS.ArrowDown);
      else if (name === 'menuLeft') activeNav().move(KEYS.ArrowLeft);
      else if (name === 'menuRight') activeNav().move(KEYS.ArrowRight);
      else if (name === 'menuOk') activeNav().ok();
      else if (name === 'menuPrev' && page === 'window') win.step(-1);
      else if (name === 'menuNext' && page === 'window') win.step(1);
    },
    setDevice(on) {
      if (!!on === pad) return;
      pad = !!on;
      win.setDevice(pad);
      controls.setDevice(pad);
      questPanel.setDevice(pad);
      settings.relabel();
    },
    get isOpen() { return isOpen(); },
    get view() { return page || settings.view; },
    get fromSettings() { return fromSettings; }
  };
}
