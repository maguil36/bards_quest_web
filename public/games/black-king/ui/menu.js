// menu.js: the Esc menu, the Switch game's settings panel: RESUME, CONTROLS and STATS, the music and sound
// effects volumes, the screen, and RESET GAME. CONTROLS opens the controls panel (ui/controlsPanel.js), STATS the
// window (ui/window.js). RESET GAME asks first (the 'confirm' view). Each way back returns to the panel it came from.
// Drawn at a fixed size and scaled to fit (--fit, set by fit()). main.js owns the pause; this file reports a resume
// and a reset.
import { PAGES } from './pageData.js';
import { createWindow } from './window.js';
import { createControlsPanel } from './controlsPanel.js';
import { createNav } from './nav.js';
import { el } from './strifeCard.js';
import { fill, savedBindings, onBindings } from '../input/bindings.js';
import { saveSettings } from './settings.js';

const FIT_W = 640, FIT_H = 480;
const KEYS = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };

// root: the #menu element. fullscreen: { on(), toggle() } or none. onResume(byClick): the fight goes on (byClick: a
// click, on RESUME, X, the scrim or a back tab).
export function createMenu(root, {
  getWorld, quests, input, audio, storage, fullscreen = null, onResume = () => {}, onReset = () => {},
} = {}) {
  let view = null;             // null, 'settings', 'controls', 'window' or 'confirm'
  let fromSettings = false;    // the window came from the panel (its back goes there)
  let lastPage = 'stats';      // the page looked at last in this session
  let returnFocus = null;      // the panel's button the view came from
  let pad = false;
  let statsBtn = null, fsBtn = null;

  const scrim = el('div', 'bk-menu-scrim');
  const panel = el('div', 'bk-menu-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Settings');
  panel.style.display = 'none';
  root.append(scrim, panel);

  const controls = createControlsPanel(root, { input, onBack: () => backOut(true) });
  const win = createWindow(root, {
    getWorld,
    quests,
    onBack: (byClick) => backOut(byClick),
    onPage: (p) => { lastPage = p; }
  });
  const panelNav = createNav(() => panel);

  // The question before a reset: CANCEL (focused) or RESET GAME.
  const ask = el('div', 'bk-menu-panel bk-menu-ask');
  ask.setAttribute('role', 'alertdialog');
  ask.setAttribute('aria-label', 'Reset game?');
  ask.style.display = 'none';
  root.append(ask);
  const askNav = createNav(() => ask);

  const persist = () => saveSettings(storage, {
    music: audio ? audio.musicVolume : 1,
    sfx: audio ? audio.sfxVolume : 1,
    bindings: savedBindings()
  });
  onBindings(() => persist());

  // A volume slider, 0 to 100 (a label above it, then the percent). set() takes 0..1; the change is heard at once
  // (preview), and saved.
  function volumeRow(text, nav, aria, get, set, preview) {
    const range = el('input', 'bk-sw-range');
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '1';
    range.value = String(Math.round(get() * 100));
    range.dataset.nav = nav;
    range.setAttribute('aria-label', aria);
    const pct = el('span', 'bk-menu-vtext', `${range.value}%`);
    range.addEventListener('input', () => {
      const v = Math.round(Number(range.value));
      set(v / 100);
      preview();
      persist();
      pct.textContent = `${v}%`;
    });
    const row = el('div', 'bk-menu-volume');
    row.append(range, pct);
    return [el('div', 'bk-menu-label', text), row];
  }
  const noop = () => {};
  const musicRow = () => volumeRow('Music', 'vol-music', 'Music volume',
    () => (audio ? audio.musicVolume : 1), audio ? (v) => audio.setMusicVolume(v) : noop, audio ? () => audio.previewMusic() : noop);
  const sfxRow = () => volumeRow('Sound effects', 'vol-sfx', 'Sound effects volume',
    () => (audio ? audio.sfxVolume : 1), audio ? (v) => audio.setSfxVolume(v) : noop, audio ? () => audio.previewSfx() : noop);

  function button(cls, text, navName, onClick) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.nav = navName;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  // The FULLSCREEN button: its word follows the state; disabled where the browser has no fullscreen.
  function refreshFs() {
    if (!fsBtn || !fullscreen) return;
    fsBtn.textContent = fullscreen.on() ? 'Leave fullscreen' : 'Fullscreen';
    fsBtn.disabled = !document.fullscreenEnabled;
  }
  if (fullscreen) document.addEventListener('fullscreenchange', refreshFs);

  // The settings panel, built fresh on each open (the same names, so the focus can be put back).
  function buildPanel() {
    panel.replaceChildren();
    const head = el('div', 'bk-menu-head');
    const x = button('bk-sw-button bk-sw-icon', 'X', 'close', () => resume(true));
    x.setAttribute('aria-label', 'Close settings');
    head.append(el('div', 'bk-sw-title', 'Settings'), x);

    const resumeBtn = button('bk-sw-button bk-sw-block', 'Resume', 'resume', () => resume(true));
    const pair = el('div', 'bk-menu-pair');
    pair.append(
      button('bk-sw-button', 'Controls', 'btn-controls', () => openControls()),
      statsBtn = button('bk-sw-button', fill('Stats ({deck})', pad), 'btn-stats', () => showWindow(lastPage, true))
    );

    panel.append(head, resumeBtn, pair, ...musicRow(), ...sfxRow());

    if (fullscreen) {
      const scrLabel = el('div', 'bk-menu-label', 'Screen');
      fsBtn = button('bk-sw-button bk-sw-block', '', 'fullscreen', () => { fullscreen.toggle(); });
      panel.append(scrLabel, fsBtn);
      refreshFs();
    }
    const reset = button('bk-sw-button bk-sw-block bk-sw-danger bk-menu-reset', 'Reset game', 'btn-reset', () => openAsk());
    panel.append(reset);
  }

  // The reset question: its title and text, then CANCEL and RESET GAME on the right.
  function buildAsk() {
    const title = el('div', 'bk-ask-title', 'Reset game?');
    const text = el('div', 'bk-ask-text', 'The fight starts over at wave 1. Your quests, controls and volume stay as they are.');
    const cancel = button('bk-sw-button', 'Cancel', 'ask-cancel', () => cancelAsk());
    const go = button('bk-sw-button bk-sw-danger', 'Reset game', 'ask-reset', () => reset(true));
    const row = el('div', 'bk-ask-row');
    row.append(cancel, go);
    ask.replaceChildren(title, text, row);
  }

  const activeNav = () => (view === 'window' ? win.nav : view === 'controls' ? controls.nav : view === 'confirm' ? askNav : panelNav);
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (controls.capturing()) return;   // a key capture waits: the input layer takes the key
    const enter = e.code === 'Space' || e.code === 'Enter';
    if (e.repeat && enter) { e.preventDefault(); return; }
    if (enter && e.defaultPrevented) return;   // a sylladex card has taken it
    if (enter && view === 'window' && !(e.target.closest && e.target.closest('button, input'))) {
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
    if (view !== 'window') return;
    const m = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
    if (m) { e.preventDefault(); win.show(PAGES[Number(m[1]) - 1].id); return; }
    if (e.code === 'BracketLeft') { e.preventDefault(); win.step(-1); }
    else if (e.code === 'BracketRight') { e.preventDefault(); win.step(1); }
  };

  function open(v) {
    if (view === null) window.addEventListener('keydown', onKey);
    view = v;
    root.classList.add('is-open');
  }
  function hideAll() {
    panel.style.display = 'none';
    ask.style.display = 'none';
    askNav.clear();
    controls.close();
    win.close();
  }

  function openSettings() {
    fromSettings = false;
    hideAll();
    buildPanel();
    panel.style.display = 'flex';
    open('settings');
    panelNav.focus('resume');
  }

  function openControls() {
    hideAll();
    returnFocus = 'btn-controls';
    open('controls');
    controls.open(pad);
  }

  // The window on a page: from the panel (fromSettings), or from the fight.
  function showWindow(page, fromPanel) {
    hideAll();
    fromSettings = !!fromPanel;
    returnFocus = 'btn-stats';
    open('window');
    win.open(page || lastPage, { fromSettings, gamepad: pad });
  }

  // RESET GAME asks first. Cancel (or Esc, B, the scrim) goes back to the settings with the focus on RESET GAME.
  function openAsk() {
    hideAll();
    returnFocus = 'btn-reset';
    buildAsk();
    ask.style.display = 'flex';
    open('confirm');
    askNav.focus('ask-cancel');
  }
  function cancelAsk() {
    returnFocus = 'btn-reset';
    toSettings();
  }

  // The new fight: the menu closes, and main.js starts it (onReset).
  function reset(byClick) {
    close();
    onReset(byClick);
  }

  function toSettings() {
    openSettings();
    if (returnFocus) panelNav.focus(returnFocus);
  }

  // Back one step: the controls and a window from the panel go to the panel; the panel and a window from the fight resume.
  function backOut(byClick) {
    if (view === 'settings') { resume(byClick); return; }
    if (view === 'confirm') { cancelAsk(); return; }
    if (view === 'controls' || (view === 'window' && fromSettings)) { toSettings(); return; }
    resume(byClick);
  }

  function close() {
    if (view === null) return;
    view = null;
    hideAll();
    root.classList.remove('is-open');
    window.removeEventListener('keydown', onKey);
    panelNav.clear();
  }

  function resume(byClick) {
    close();
    onResume(byClick);
  }

  scrim.addEventListener('click', () => { if (view) backOut(true); });

  // Fits the panels and the window (640 x 480) into the frame, never above 1, with the same factor.
  function fit() {
    const s = Math.min(1, (root.clientWidth * 0.97) / FIT_W, (root.clientHeight * 0.94) / FIT_H) || 1;
    root.style.setProperty('--fit', String(s));
  }
  window.addEventListener('resize', fit);
  fit();

  return {
    openSettings,
    openWindow(page) { showWindow(page, false); },
    close,
    // A pressed name from the input layer (menu mode). pause and menuBack step back; deck opens the window from the panel.
    press(name) {
      if (view === null) return;
      if (name === 'pause' || name === 'menuBack') { if (view !== 'window' || !win.back()) backOut(false); return; }
      if (name === 'deck') {
        if (view === 'settings') showWindow(lastPage, true);
        else if (view === 'window') backOut(false);
        return;
      }
      if (name === 'menuUp') activeNav().move(KEYS.ArrowUp);
      else if (name === 'menuDown') activeNav().move(KEYS.ArrowDown);
      else if (name === 'menuLeft') activeNav().move(KEYS.ArrowLeft);
      else if (name === 'menuRight') activeNav().move(KEYS.ArrowRight);
      else if (name === 'menuOk') activeNav().ok();
      else if (name === 'menuPrev' && view === 'window') win.step(-1);
      else if (name === 'menuNext' && view === 'window') win.step(1);
    },
    setDevice(on) {
      if (!!on === pad) return;
      pad = !!on;
      win.setDevice(pad);
      controls.setDevice(pad);
      if (statsBtn) statsBtn.textContent = fill('Stats ({deck})', pad);
    },
    get isOpen() { return view !== null; },
    get view() { return view; },
    get fromSettings() { return fromSettings; }
  };
}
