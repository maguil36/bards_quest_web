// theme.js: the page theme on <html data-theme>. Space is the default look, so it has no attribute.
// The theme a page starts with is set before the first paint by the inline script in BaseLayout.astro.

const THEMES = ['space', 'breath', 'light', 'time', 'heart', 'mind', 'hope', 'rage', 'life', 'doom', 'blood', 'void'];
const root = document.documentElement;

export function currentTheme() {
  return root.getAttribute('data-theme') || 'space';
}

export function setTheme(name) {
  if (name === 'space') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', name);
}

export function setTransition(type) {
  root.setAttribute('data-transition', type);
}

// The theme chosen on the Options page, or '' when the pages' own themes are used.
export function chosenTheme() {
  let saved = null;
  try { saved = localStorage.getItem('mspa:theme'); } catch { /* storage is off */ }
  return saved && saved !== 'default' ? saved : '';
}

// Fades from one theme to another: `from` is put on the page at once, `to` a frame later under the transition.
export function fadeTheme(from, to, transition) {
  setTransition('instant');
  setTheme(from);
  void root.offsetHeight;   // the browser must draw `from` before the transition starts
  setTransition(transition);
  requestAnimationFrame(() => setTheme(to));
}

// A game in a frame asks for the theme of the character being played. Only this site's own pages may ask, and a theme
// chosen by the reader wins.
export function listenForGameTheme() {
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.data?.type !== 'GAME_THEME_CHANGE') return;
    const theme = event.data.theme;
    if (!THEMES.includes(theme) || chosenTheme() || theme === currentTheme()) return;
    fadeTheme(currentTheme(), theme, 'smooth');
  });
}
