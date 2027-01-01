// leftSprite.js: the left sprite (the aspect config of the current theme) and the aspect symbol on the right.
// The page data comes from the <script id="sprite-data"> that MSPALayout writes: the page number, its config, and the
// grist of every page ({ character: { pageNumber: deltas } }).
import { lightCharacterPaths } from '../sprites/light';

const data = JSON.parse(document.getElementById('sprite-data').textContent);
const currentPage = data.page;
const configs = data.config || {};
window.__mspaCurrentPage = currentPage;

// The grist a character has at a page: the sum of its deltas on every page up to it.
function gristAt(character, pageNumber) {
  const inventory = {};
  const pages = data.grist[character] || {};
  const sortedPages = Object.keys(pages).map(Number).sort((a, b) => a - b);

  for (const page of sortedPages) {
    if (page > pageNumber) break;

    const deltas = pages[page];
    for (const [gristType, amount] of Object.entries(deltas)) {
      inventory[gristType] = (inventory[gristType] || 0) + amount;
    }
  }

  return inventory;
}

// The HP the player last had in the Switch game (SWITCH_HEALTH, gameBridge.js), or null.
function getGameHealth() {
  let h = window.__switchGameHealth;
  if (!h) {
    try { h = JSON.parse(localStorage.getItem('mspa:switch-health') || 'null'); } catch (e) { h = null; }
  }
  return h && typeof h.hp === 'number' && typeof h.maxHp === 'number' && h.maxHp > 0 ? h : null;
}

// The small sprites are drawn here.
function renderStatic(container, config, theme, pov) {
  if (theme === 'light') {
    const characterPath = lightCharacterPaths[pov.toLowerCase()];

    if (characterPath && config.tooltip) {
      container.innerHTML = `
            <div class="light-tooltip-container">
              <img src="${characterPath}" alt="${pov}" class="light-character-icon" />
              <span class="light-tooltip">${config.tooltip}</span>
            </div>
          `;
    } else {
      container.innerHTML = config.svg;
    }
  } else {
    container.innerHTML = config.svg;
  }
}

function renderGodTier(container, config) {
  const aspectName = config.aspect.toLowerCase();
  container.innerHTML = `
        <img src="/images/aspects/${aspectName}.svg" alt="${config.aspect} aspect" style="width: 72px; height: 72px;" title="${config.characterName} - ${config.class} of ${config.aspect}" />
      `;
}

// The code of each aspect that has its own file, by config type. The paths are literal, so the build makes a file for
// each. The code is loaded the first time a page shows the aspect.
const LOAD = {
  clock: () => import('./clockSprite.js'),
  breath: () => import('./breathSprite.js'),
  healthbar: () => import('./healthSprite.js'),
  grist: () => import('./gristSprite.js'),
  strife: () => import('./strifeSprite.js'),
  inventory: () => import('./sylladexSprite.js')
};
// The render function of each aspect whose code has arrived, by config type.
const ready = {};

let voidMessageLogged = false;
// Counts the calls of updateLeftSprite, so a load that arrives late does not draw over a newer call.
let spriteCall = 0;

// Draws an aspect whose code is in ready.
function drawLoaded(type, container, config, pov) {
  if (type === 'grist') {
    // The Switch game's grist totals stand in for the page's own while they are set.
    const inventory = window.__switchGameGrist || gristAt(config.character || pov, config.pageNumber);
    ready.grist(container, config, pov, inventory);
  } else {
    ready[type](container, config, pov);
  }
}

function updateLeftSprite() {
  const call = ++spriteCall;
  const theme = document.documentElement.getAttribute('data-theme') || 'space';
  let config = configs[theme];
  const pov = configs.pov || 'alexis';

  // Life: the game page and every page after it show the game's HP; earlier pages keep their own life config.
  if (theme === 'life') {
    const gameHealth = getGameHealth();
    if (gameHealth && currentPage >= (Number(gameHealth.page) || 0)) {
      config = {
        type: 'healthbar',
        currentHealth: gameHealth.hp,
        maxHealth: gameHealth.maxHp,
        showNumbers: true,
        color: gameHealth.color,
        name: gameHealth.name
      };
    }
  }
  const container = document.getElementById('left-sprite-container');

  if (!container) return;

  if (!config) {
    if (theme === 'breath') {
      config = { type: 'breath', pov };
    } else if (theme === 'rage') {
      config = { type: 'strife' };
    } else if (theme === 'doom') {
      config = { type: 'inventory', items: [], maxSlots: 8 };
    } else {
      container.innerHTML = '';
      return;
    }
  }

  if (theme === 'void' && configs.void && configs.void.message && !voidMessageLogged) {
    console.log('%c' + configs.void.message, 'color: #000080; font-style: italic;');
    voidMessageLogged = true;
  } else if (theme !== 'void') {
    voidMessageLogged = false;
  }

  if (Object.hasOwn(LOAD, config.type)) {
    const type = config.type;
    if (ready[type]) {
      drawLoaded(type, container, config, pov);
    } else {
      // The sprite that is there stays until the code arrives.
      LOAD[type]().then((module) => {
        ready[type] = module.render;
        if (call === spriteCall) updateLeftSprite();
      }, () => {});
    }
  } else if (config.type === 'static') {
    renderStatic(container, config, theme, pov);
  } else if (config.type === 'godtier') {
    renderGodTier(container, config);
  } else if (config.type === 'hidden') {
    container.innerHTML = '';
  } else if (configs.space) {
    // Mind has a sentence but no picture of its own: the page's space sprite stands in.
    renderStatic(container, configs.space, 'space', pov);
  }
}

window.updateLeftSprite = updateLeftSprite;

// On a page with a game the theme can change at any time, so once the window has loaded, the code of every aspect loads
// while the browser is idle. Only ready is filled: the page's sprite is not drawn again here.
if (document.querySelector('iframe.game-iframe')) {
  const loadAll = () => {
    for (const [type, load] of Object.entries(LOAD)) {
      if (!ready[type]) load().then((module) => { ready[type] = module.render; }, () => {});
    }
  };
  const whenIdle = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(loadAll);
    else setTimeout(loadAll, 1500);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}

// The aspect symbol on the right. It shows the theme the page is in, and redraws the left sprite, but only when the
// theme has really changed since the last one drawn (a page may set the same attribute again).
const aspectSprite = document.getElementById('aspect-sprite');
let drawnTheme = null;

function drawTheme() {
  const theme = document.documentElement.getAttribute('data-theme') || 'space';
  if (theme === drawnTheme) return;
  drawnTheme = theme;
  aspectSprite.src = `/images/aspects/${theme}.svg`;
  aspectSprite.alt = `${theme} aspect symbol`;
  updateLeftSprite();
}

drawTheme();
new MutationObserver(drawTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme']
});
