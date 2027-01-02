// options.js: the Options page. Each control is saved to localStorage as it changes and applied to the page at once.
const $ = (s, r = document) => r.querySelector(s);

// Keys
const K = {
  layout: 'mspa:ui:layout',
  autologs: 'mspa:pesterlog:default',
  keyboard: 'mspa:nav:keyboard',
  theme: 'mspa:theme',
  pageFont: 'mspa:font-ui',
  textSize: 'mspa:text-size',
  contrast: 'mspa:text:contrast',
  cleanLanguage: 'mspa:clean-language',
  extraFoul: 'mspa:extra-foul',
};

// Helpers
function get(key, fallback = null) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}
function set(key, v) {
  try { localStorage.setItem(key, v); } catch {}
}

// Layout (window.applyLayout is in BaseLayout.astro). The Auto entry also names the layout it gives on this screen.
const selLayout = $('#opt-layout');
function showLayout() {
  const choice = get(K.layout);
  selLayout.value = choice === 'mobile' || choice === 'desktop' ? choice : 'auto';
  const now = document.documentElement.getAttribute('data-layout') === 'mobile' ? 'Mobile' : 'Desktop';
  selLayout.options[0].textContent = selLayout.value === 'auto' ? `Auto (${now})` : 'Auto';
}
selLayout.addEventListener('change', () => {
  set(K.layout, selLayout.value);
  window.applyLayout();
});
new MutationObserver(showLayout).observe(document.documentElement, { attributes: true, attributeFilter: ['data-layout'] });
showLayout();

// Automatically open logs
const cbLogs = $('#opt-autologs');
function applyLogs() {
  const on = get(K.autologs, '0') === '1';
  if (cbLogs) cbLogs.checked = on;
}
cbLogs && cbLogs.addEventListener('change', () => {
  set(K.autologs, cbLogs.checked ? '1' : '0');
  applyLogs();
});
applyLogs();

// Keyboard navigation
const cbKeyboard = $('#opt-keyboard');
function applyKeyboard() {
  const on = get(K.keyboard, '0') === '1';
  if (cbKeyboard) cbKeyboard.checked = on;
}
cbKeyboard && cbKeyboard.addEventListener('change', () => {
  set(K.keyboard, cbKeyboard.checked ? '1' : '0');
  applyKeyboard();
});
applyKeyboard();

// Page theme (dropdown)
const selTheme = $('#opt-theme');
function applyTheme() {
  const t = selTheme?.value || get(K.theme, 'default') || 'default';
  if (selTheme) selTheme.value = t;

  // Ensure transition attribute is set (default to 'smooth' for options page)
  if (!document.documentElement.hasAttribute('data-transition')) {
    document.documentElement.setAttribute('data-transition', 'smooth');
  }

  if (t === 'default') {
    // Default: remove theme attribute and clear stored preference
    // This allows page-specific themes to be used
    document.documentElement.removeAttribute('data-theme');
    try { localStorage.removeItem(K.theme); } catch {}
  } else if (t === 'space') {
    // Space: explicitly set space theme (no colors)
    document.documentElement.removeAttribute('data-theme');
    set(K.theme, 'space');
  } else {
    // Specific theme: set it
    document.documentElement.setAttribute('data-theme', t);
    set(K.theme, t);
  }
  applyFoulRows();
}
selTheme && selTheme.addEventListener('change', applyTheme);
// Load stored theme on page load
if (selTheme) selTheme.value = get(K.theme, 'default');
applyTheme();

// Page font (dropdown: affects site UI titles and text)
const selFont = $('#opt-page-font');
function applyFont() {
  const v = selFont?.value || get(K.pageFont, 'system') || 'system';
  if (selFont) selFont.value = v;
  document.documentElement.setAttribute('data-font', v);
  set(K.pageFont, v);
}
selFont && selFont.addEventListener('change', applyFont);
if (selFont) selFont.value = get(K.pageFont, 'system');
applyFont();

// Font size (comic text under image and in logs)
const rngText = $('#opt-text-size');
const valText = $('#val-text-size');
function applyTextSize() {
  const v = rngText?.value || get(K.textSize, '18') || '18';
  document.documentElement.style.setProperty('--reader-text', v + 'px');
  if (valText) valText.textContent = v + 'px';
  set(K.textSize, v);
  if (rngText && rngText.value !== v) rngText.value = v;
}
rngText && rngText.addEventListener('input', applyTextSize);
// Load stored size on page load
const storedSize = get(K.textSize, '18');
if (rngText) rngText.value = storedSize;
if (valText) valText.textContent = storedSize + 'px';
applyTextSize();

// High contrast text colors
const cbContrast = $('#opt-contrast');
function applyContrast() {
  const on = get(K.contrast, '0') === '1';
  document.documentElement.setAttribute('data-contrast', on ? 'high' : 'normal');
  if (cbContrast) cbContrast.checked = on;
}
cbContrast && cbContrast.addEventListener('change', () => {
  set(K.contrast, cbContrast.checked ? '1' : '0');
  applyContrast();
});
applyContrast();

// Remove foul language (read by cleanLanguage.js on comic pages and in the Switch game)
const cbClean = $('#opt-clean-language');
function applyClean() {
  const on = get(K.cleanLanguage, '0') === '1';
  if (cbClean) cbClean.checked = on;
}
cbClean && cbClean.addEventListener('change', () => {
  set(K.cleanLanguage, cbClean.checked ? '1' : '0');
  applyClean();
});
applyClean();

// Add extra foul language (only offered while the Rage theme is chosen; replaces the row above then)
const cbExtra = $('#opt-extra-foul');
function applyExtra() {
  const on = get(K.extraFoul, '0') === '1';
  if (cbExtra) cbExtra.checked = on;
}
cbExtra && cbExtra.addEventListener('change', () => {
  set(K.extraFoul, cbExtra.checked ? '1' : '0');
  applyExtra();
});
applyExtra();

// Show the extra row (and hide the clean row) when the selected theme is Rage; the reverse otherwise.
// Called from applyTheme, which runs before the checkbox consts above exist, so it only looks up rows by id.
function applyFoulRows() {
  const rage = (selTheme?.value || get(K.theme, 'default')) === 'rage';
  const rowClean = $('#opt-row-clean');
  const rowExtra = $('#opt-row-extra');
  if (rowClean) rowClean.classList.toggle('hidden', rage);
  if (rowExtra) rowExtra.classList.toggle('hidden', !rage);
}
