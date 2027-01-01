// leftSprite.js: the left sprite (the aspect config of the current theme) and the aspect symbol on the right.
// The page data comes from the <script id="sprite-data"> that MSPALayout writes: the page number, its config, and the
// grist of every page ({ character: { pageNumber: deltas } }).
import { renderClock, renderStatic, renderBreath, renderGodTier, renderHealthBar, renderGrist } from './sprites.js';
import { renderStrife } from './strifeSprite.js';
import { renderSylladex } from './sylladexSprite.js';
import { getCharacterLevel } from '../sprites/breath';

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

let voidMessageLogged = false;

function updateLeftSprite() {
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
      const level = getCharacterLevel(pov);
      config = {
        type: 'breath',
        currentLevel: level,
        pov: pov
      };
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

  if (config.type === 'clock') {
    renderClock(container, config);
  } else if (config.type === 'static') {
    renderStatic(container, config, theme, pov);
  } else if (config.type === 'breath') {
    renderBreath(container, config, pov);
  } else if (config.type === 'godtier') {
    renderGodTier(container, config);
  } else if (config.type === 'healthbar') {
    renderHealthBar(container, config);
  } else if (config.type === 'grist') {
    // The Switch game's grist totals stand in for the page's own while they are set.
    const character = config.character || pov;
    const inventory = window.__switchGameGrist || gristAt(character, config.pageNumber);
    renderGrist(container, inventory);
  } else if (config.type === 'strife') {
    renderStrife(container, config, pov);
  } else if (config.type === 'inventory') {
    renderSylladex(container, config);
  } else if (config.type === 'hidden') {
    container.innerHTML = '';
  } else if (configs.space) {
    // Mind has a sentence but no picture of its own: the page's space sprite stands in.
    renderStatic(container, configs.space, 'space', pov);
  }
}

window.updateLeftSprite = updateLeftSprite;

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
