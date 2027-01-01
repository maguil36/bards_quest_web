// reader.js: the comic reader page (read/[id]/[page].astro). The page's theme, the saves and the autosave, the dialog
// log, and the keys. The page markup carries the page's data in #reader-root's data-* attributes.
import { chosenTheme, setTheme, setTransition, fadeTheme } from './theme.js';
import { setupScrollTransition, setupCrawlTransition } from './themeScroll.js';

const root = document.getElementById('reader-root');
const chapterId = Number(root.getAttribute('data-chapter') || '0');
const total = Number(root.getAttribute('data-total') || '0');
const cur = Number(root.getAttribute('data-page') || '1');
const defaultTheme = root.getAttribute('data-default-theme') || '';
const originalTheme = root.getAttribute('data-original-theme') || '';
const overruleTheme = root.getAttribute('data-overrule-theme') === '1';
const transitionType = root.getAttribute('data-transition') || 'smooth';

// Theme. The page starts in its own theme (BaseLayout sets it before the first paint). A theme the reader chose on the
// Options page wins over the page's theme, unless the page overrules it. Choosing a theme turns transitions off.
const chosen = chosenTheme();
const skipTransition = !!chosen && !overruleTheme;

let effectiveTheme;
if (overruleTheme && defaultTheme) {
  // Page forces its theme - ignore user preference
  effectiveTheme = defaultTheme;
} else if (chosen) {
  // The reader's own theme (space included)
  effectiveTheme = chosen;
} else {
  // No preference: the page's theme, or space
  effectiveTheme = defaultTheme || 'space';
}

setTransition(skipTransition ? 'instant' : transitionType);

// A page that changes theme starts in the original one and changes to the effective one.
if (originalTheme && originalTheme !== effectiveTheme && !skipTransition) {
  if (transitionType === 'scroll') {
    setupScrollTransition(originalTheme, effectiveTheme);
  } else if (transitionType === 'crawl') {
    setupCrawlTransition(originalTheme, effectiveTheme);
  } else {
    fadeTheme(originalTheme, effectiveTheme, transitionType);
  }
} else {
  setTheme(effectiveTheme);
}

// Options > Remove foul language (cleanLanguage.js): mask swear words in the page text and chat logs.
if (window.BQClean) window.BQClean.cleanTree(root);

// Record every page the reader has actually opened (e.g. "2/1"). The Switch
// game reads this to pick its ending. Lives under the progress: prefix so
// Options export/reset handle it.
try {
  const visitedKey = 'progress:visited-series-1';
  const visited = JSON.parse(localStorage.getItem(visitedKey) || '[]');
  const tag = `${chapterId}/${cur}`;
  if (Array.isArray(visited) && !visited.includes(tag)) {
    visited.push(tag);
    localStorage.setItem(visitedKey, JSON.stringify(visited));
  }
} catch {}

const key = 'progress:series-1';
const cookieName = 'savegame';

const saveData = (c, p) => {
  const payload = JSON.stringify({ chapter: c, page: p, at: Date.now() });
  try { localStorage.setItem(key, payload); } catch {}
  const exp = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${cookieName}=${encodeURIComponent(payload)}; expires=${exp}; path=/; SameSite=Lax`;
};
const loadData = () => {
  try {
    const m = document.cookie.match(new RegExp('(?:^|; )' + cookieName + '=([^;]*)'));
    if (m) return JSON.parse(decodeURIComponent(m[1]));
  } catch {}
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  return null;
};
const deleteData = () => {
  document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
  try { localStorage.removeItem(key); } catch {}
};

// Elements
const $ = (id) => document.getElementById(id);
const linkBack = $('link-back');
const linkSave = $('link-save');
const linkAuto = $('link-auto');
const linkLoad = $('link-load');
const linkDelete = $('link-delete');
const cmdNext = $('cmd-next');

const btnToggleLog = $('btn-toggle-log');
const pesterlog = $('pesterlog');

// Respect default pesterlog preference from Options
try {
  const showLogDefault = localStorage.getItem('mspa:pesterlog:default') === '1';
  if (pesterlog && showLogDefault) {
    pesterlog.removeAttribute('hidden');
    if (btnToggleLog) btnToggleLog.textContent = 'Hide Dialog';
  }
} catch {}

// Auto Save toggle
const autoKey = 'autosave:series-1';
const setAuto = (on) => {
  try { localStorage.setItem(autoKey, on ? '1' : '0'); } catch {}
  if (linkAuto) {
    linkAuto.setAttribute('aria-pressed', on ? 'true' : 'false');
    linkAuto.textContent = on ? 'Auto Log: ON' : 'Auto Log: OFF';
  }
};
const getAuto = () => {
  try { return localStorage.getItem(autoKey) === '1'; } catch { return false; }
};
setAuto(getAuto());

// Keyboard navigation (only if enabled in Options)
const getKbd = () => {
  try { return localStorage.getItem('mspa:nav:keyboard') === '1'; } catch { return false; }
};

// Shows or hides the dialog log and sets its button's text.
function toggleDialog() {
  const hidden = pesterlog.hasAttribute('hidden');
  if (hidden) {
    pesterlog.removeAttribute('hidden');
    btnToggleLog.textContent = 'Hide Dialog';
  } else {
    pesterlog.setAttribute('hidden', '');
    btnToggleLog.textContent = 'Show Dialog';
  }
}

function onKey(e) {
  if (!getKbd()) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return; // Alt/Cmd + Left is the browser's own Back
  if (e.key === 'ArrowRight' && cur < total) {
    if (getAuto()) saveData(chapterId, cur + 1);
    location.href = `/read/${chapterId}/${cur + 1}/`;
  } else if (e.key === 'ArrowLeft' && linkBack) {
    location.href = linkBack.href;
  } else if (e.code === 'Space' || e.key === ' ') {
    // Space toggles log visibility
    if (pesterlog && btnToggleLog) {
      e.preventDefault();
      toggleDialog();
    }
  }
}
document.addEventListener('keydown', onKey);

// Links / buttons
linkSave && linkSave.addEventListener('click', (e) => { e.preventDefault(); saveData(chapterId, cur); alert('Game saved.'); });
linkAuto && linkAuto.addEventListener('click', (e) => { e.preventDefault(); setAuto(!getAuto()); });
linkLoad && linkLoad.addEventListener('click', (e) => {
  e.preventDefault();
  const p = loadData();
  if (p && p.chapter && p.page) location.href = `/read/${p.chapter}/${p.page}/`;
  else alert('No save data found.');
});
linkDelete && linkDelete.addEventListener('click', (e) => {
  e.preventDefault();
  if (confirm('Delete saved game data?')) { deleteData(); alert('Save deleted.'); }
});

// Command link (Next): autosave before following if enabled
cmdNext && cmdNext.addEventListener('click', (e) => {
  if (getAuto()) {
    e.preventDefault();
    const href = cmdNext.getAttribute('href');
    saveData(chapterId, Math.min(cur + 1, total));
    if (href) location.href = href;
  }
});

// Log toggle
btnToggleLog && btnToggleLog.addEventListener('click', () => {
  if (!pesterlog) return;
  toggleDialog();
});
