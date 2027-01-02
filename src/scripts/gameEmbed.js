// gameEmbed.js: behaviour of every game embed (GameEmbed.astro). Each .game-embed-container carries data-next, the
// address of the comic page after the page it is on.
import { listenForGameTheme } from './theme.js';

listenForGameTheme();

// A game that reports completion sends the reader on to the next comic page.
const containers = document.querySelectorAll('.game-embed-container');
containers.forEach((embed) => {
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data === 'gameComplete') window.location.href = embed.dataset.next;
  });
});

containers.forEach((embed) => {
  const gameIframe = embed.querySelector('.game-iframe');
  const playButton = embed.querySelector('.game-touch-play');
  // ?debug=1 on the comic page opens the game in debug mode too.
  const debug = new URLSearchParams(window.location.search).get('debug') === '1';
  const debugSuffix = debug ? '&debug=1' : '';

  // Tap to play: the game opens in this tab, with its own controls, and "Back to comic" returns here.
  const urlTouch = new URLSearchParams(window.location.search).get('touch');
  const touchDevice = urlTouch === '1' || (urlTouch !== '0' && window.matchMedia('(pointer: coarse)').matches);
  if (touchDevice && gameIframe && playButton) {
    gameIframe.hidden = true;
    playButton.hidden = false;
    const note = embed.querySelector('.game-touch-note');
    if (note) note.hidden = false;
    playButton.addEventListener('click', () => {
      const here = window.location.pathname + window.location.search;
      window.location.href = `${gameIframe.dataset.src}${debugSuffix}&touch=1` +
        `&return=${encodeURIComponent(here)}&next=${encodeURIComponent(embed.dataset.next)}`;
    });
  }

  // The frame is loaded here, and never on a touch device: hidden, the game would still run and write a save.
  // Keyboard focus goes to the game as soon as it loads, so arrows and Space move the player instead of
  // scrolling the comic page. Not while the reader is typing in a field on the page.
  if (gameIframe && !touchDevice) {
    const focusGame = () => {
      const active = document.activeElement;
      const typing = !!active && (active.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName));
      if (!typing) gameIframe.focus();
    };
    gameIframe.addEventListener('load', focusGame);
    gameIframe.src = gameIframe.dataset.src + debugSuffix;
    focusGame();
  }
});
