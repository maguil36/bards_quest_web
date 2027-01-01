// settingsPanel.js: the SETTINGS panel and the reset question, shared by the games. Top to bottom: the title and X,
// RESUME, FULLSCREEN (no button when fullscreen is null), CONTROLS, STATS and QUESTS in one row, the MUSIC and SOUND
// EFFECTS sliders, RESET GAME, which asks first. The game draws the scrim and decides what each callback does: a page
// (onPage) or a resume is its call. The game's own key layer drives it through `nav` (the shown one) and the view.
import { el } from './dom.js';
import { createNav } from './nav.js';

const NO_VOLUME = { get: () => 1, set() {}, preview() {} };

// keyText(id): the key's name for 'controls' | 'stats' | 'quests', '' when there is none (then no brackets).
// music, sfx: { get() -> 0..1, set(v), preview() }. onChange(): after a slider moved (save it). onResume(byClick).
// onPage(name). resetText: the question's text. onReset(byClick).
export function createSettingsPanel(parent, {
  keyText = () => '', fullscreen = null, music = NO_VOLUME, sfx = NO_VOLUME, onChange = () => {},
  onResume = () => {}, onPage = () => {}, resetText = '', onReset = () => {},
} = {}) {
  const panel = el('div', 'gs-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Settings');
  panel.style.display = 'none';
  const askBox = el('div', 'gs-panel gs-ask');
  askBox.setAttribute('role', 'alertdialog');
  askBox.setAttribute('aria-label', 'Reset game?');
  askBox.style.display = 'none';
  parent.append(panel, askBox);
  const panelNav = createNav(() => panel);
  const askNav = createNav(() => askBox);
  let view = null;   // null, 'settings' or 'confirm'

  function button(cls, text, navName, onClick) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.nav = navName;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
  }

  // The head: the title and the X.
  const x = button('gs-button gs-icon', 'X', 'close', () => onResume(true));
  x.setAttribute('aria-label', 'Close settings');
  const head = el('div', 'gs-head');
  head.append(el('div', 'gs-title', 'Settings'), x);

  const resumeBtn = button('gs-button gs-block', 'Resume', 'resume', () => onResume(true));

  let fsBtn = null;
  if (fullscreen) fsBtn = button('gs-button gs-block', '', 'fullscreen', () => fullscreen.toggle());
  function refreshFs() {
    if (!fsBtn) return;
    fsBtn.textContent = fullscreen.on() ? 'Exit fullscreen' : 'Fullscreen';
    fsBtn.disabled = !fullscreen.can();
  }
  if (fullscreen) document.addEventListener('fullscreenchange', refreshFs);

  // The three pages in one row, with the player's keys.
  const named = (id, text) => (keyText(id) ? `${text} (${keyText(id)})` : text);
  const btnControls = button('gs-button', '', 'btn-controls', () => onPage('controls'));
  const btnStats = button('gs-button', '', 'btn-stats', () => onPage('stats'));
  const btnQuests = button('gs-button', '', 'btn-quests', () => onPage('quests'));
  const trio = el('div', 'gs-trio');
  trio.append(btnControls, btnStats, btnQuests);
  function relabel() {
    btnControls.textContent = named('controls', 'Controls');
    btnStats.textContent = named('stats', 'Stats');
    btnQuests.textContent = named('quests', 'Quests');
  }

  // A volume slider, 0 to 100 with its percent. The change is heard at once (preview) and saved (onChange).
  function volumeRow(text, navName, aria, s) {
    const range = el('input', 'gs-range');
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '1';
    range.dataset.nav = navName;
    range.setAttribute('aria-label', aria);
    const pct = el('span', 'gs-vtext');
    range.addEventListener('input', () => {
      const v = Math.round(Number(range.value));
      s.set(v / 100);
      s.preview();
      pct.textContent = `${v}%`;
      onChange();
    });
    const line = el('div', 'gs-volume');
    line.append(range, pct);
    const show = () => {
      range.value = String(Math.round(s.get() * 100));
      pct.textContent = `${range.value}%`;
    };
    return { nodes: [el('div', 'gs-label', text), line], show };
  }
  const musicRow = volumeRow('Music', 'vol-music', 'Music volume', music);
  const sfxRow = volumeRow('Sound effects', 'vol-sfx', 'Sound effects volume', sfx);
  function refreshVolumes() {
    musicRow.show();
    sfxRow.show();
  }

  // RESET GAME: asks first.
  const resetBtn = button('gs-button gs-block gs-danger gs-reset', 'Reset game', 'btn-reset', () => openAsk());
  panel.append(head, resumeBtn);
  if (fsBtn) panel.append(fsBtn);
  panel.append(trio, ...musicRow.nodes, ...sfxRow.nodes, resetBtn);

  // The question: its title and text, then CANCEL (focused) and RESET GAME on the right.
  const askTitle = el('div', 'gs-ask-title', 'Reset game?');
  const askText = el('div', 'gs-ask-text', resetText);
  const cancel = button('gs-button', 'Cancel', 'ask-cancel', () => cancelAsk());
  const go = button('gs-button gs-danger', 'Reset game', 'ask-reset', () => onReset(true));
  const askRow = el('div', 'gs-ask-row');
  askRow.append(cancel, go);
  askBox.append(askTitle, askText, askRow);

  function open(focus = 'resume') {
    view = 'settings';
    askBox.style.display = 'none';
    askNav.clear();
    refreshVolumes();
    refreshFs();
    relabel();
    panel.style.display = 'flex';
    if (!panelNav.focus(focus)) panelNav.focus('resume');
  }
  function openAsk() {
    view = 'confirm';
    panel.style.display = 'none';
    panelNav.clear();
    askBox.style.display = 'flex';
    askNav.focus('ask-cancel');
  }
  // Back to the panel, with the focus on RESET GAME.
  function cancelAsk() {
    open('btn-reset');
  }
  function close() {
    view = null;
    panel.style.display = 'none';
    askBox.style.display = 'none';
    panelNav.clear();
    askNav.clear();
  }

  relabel();

  return {
    open,
    ask: openAsk,
    cancelAsk,
    close,
    relabel,
    get nav() { return view === 'confirm' ? askNav : panelNav; },
    get view() { return view; }
  };
}
