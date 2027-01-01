// sprites.js: the left sprite's renderers. Each one fills the sprite container for one aspect config (leftSprite.js
// picks the renderer from config.type).
import { startClock } from './clock.js';
import { lightCharacterPaths } from '../sprites/light';
import { getLevelName } from '../sprites/breath';
import { gristOrder, gristIconPaths } from '../sprites/blood';

export function renderClock(container, config) {
  container.innerHTML = `
        <div style="position: relative; width: 72px; height: 72px;">
          <div id="clock-date" style="position: absolute; top: -16px; left: 0; right: 0; font-size: 10px; font-weight: bold; color: #FF2106; font-family: monospace; text-align: center;"></div>
          <canvas id="clock-canvas" width="72" height="72" style="display: block;"></canvas>
        </div>
      `;
  startClock(container.querySelector('#clock-canvas'), container.querySelector('#clock-date'), config);
}

export function renderStatic(container, config, theme, pov) {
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

// The echeladder: a scrollable list of levels with the current one in view. Its styles are in
// public/styles/02-base-layout.css (the last block, under the echeladder comment).
export function renderBreath(container, config, pov) {
  const currentLevel = config.currentLevel || config.level || 1;
  const character = config.pov || config.character || pov;

  const totalLevels = 50;
  const rungHeight = 14;
  const innerHeight = 56;
  const innerWidth = 72;
  const borderWidth = 12;
  const outerHeight = innerHeight + (borderWidth * 3);
  const outerWidth = innerWidth + (borderWidth * 3);

  // Seeded random number generator
  function seededRandom(seed) {
    let x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  }

  // Generate seed from character name
  function getCharacterSeed(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash) + name.charCodeAt(i);
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  const characterSeed = getCharacterSeed(character.toLowerCase());

  function getSeededColor(level) {
    const seed = characterSeed + level * 1000;
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
      const randomValue = seededRandom(seed + i);
      color += letters[Math.floor(randomValue * 16)];
    }
    return color;
  }

  let rungs = '';
  for (let i = totalLevels; i >= 1; i--) {
    const levelName = getLevelName(character, i);
    const isCurrentLevel = i === currentLevel;
    const isFutureLevel = i > currentLevel;
    const isPastLevel = i <= currentLevel;

    let bgColor = '#000';
    let textColor = '#fff';

    if (isPastLevel) {
      bgColor = getSeededColor(i * 2);
      textColor = getSeededColor(i * 2 + 1);
    }

    rungs += `
          <div class="echeladder-rung ${isCurrentLevel ? 'current' : ''} ${isFutureLevel ? 'future' : ''}" data-level="${i}" title="${levelName}" style="height: ${rungHeight}px; display: flex; align-items: center; padding: 0 4px; background: ${bgColor}; color: ${textColor}; font-weight: bold; font-family: 'Courier New', monospace; border-bottom: 2px solid #4a92f7;">
            <span class="rung-name" style="font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -0.5px;">${levelName}</span>
          </div>
        `;
  }

  container.innerHTML = `
        <div class="echeladder-outer-frame" style="width: ${outerWidth}px; height: ${outerHeight}px; position: relative; left: -${(outerWidth - 72) / 2 }px; top: -${(outerHeight - 72) / 2 + 4}px;">
          <div class="echeladder-container" style="height: ${innerHeight}px; width: ${innerWidth}px; position: relative; overflow: visible; background: #000; margin-top: 3px; margin-left: -4px; margin-top: 5px;">
            <div class="custom-scrollbar" style="position: absolute; left: 0; top: 0; bottom: 0; width: 10px; background: #f1f1ec; border-right: 2px solid #4a92f7; z-index: 1;">
              <button class="scrollbar-button scrollbar-up" style="width: 100%; height: 10px; background: #f1f1ec; border: none; color: #000; cursor: pointer; font-size: 6px; display: flex; align-items: center; justify-content: center; padding: 0;" aria-label="Scroll up">▲</button>
              <div class="scrollbar-track" style="position: relative; height: calc(100% - 20px); background: #f1f1ec;">
                <div class="scrollbar-thumb" style="position: absolute; width: 100%; background: #aac9eb; cursor: grab; border: 1px outset #6f89b0;"></div>
              </div>
              <button class="scrollbar-button scrollbar-down" style="width: 100%; height: 10px; background: #f1f1ec; border: none; color: #000; cursor: pointer; font-size: 6px; display: flex; align-items: center; justify-content: center; padding: 0;" aria-label="Scroll down">▼</button>
            </div>
            <div class="echeladder-content-wrapper" style="position: absolute; width: calc(100% - 10px); left: 10px; top: 0; bottom: 0; overflow: hidden; border: 2px solid #4a92f7; border-left: none;">
              <div class="echeladder-content" style="position: relative; width: 100%;">
                ${rungs}
              </div>
            </div>
          </div>
        </div>
      `;

  const echeladderContent = container.querySelector('.echeladder-content');
  const scrollbarThumb = container.querySelector('.scrollbar-thumb');
  const scrollbarTrack = container.querySelector('.scrollbar-track');
  const scrollUpBtn = container.querySelector('.scrollbar-up');
  const scrollDownBtn = container.querySelector('.scrollbar-down');
  const echeladderContainer = container.querySelector('.echeladder-container');

  const contentHeight = totalLevels * rungHeight;
  const scrollableHeight = contentHeight - innerHeight;
  const trackHeight = scrollbarTrack.clientHeight;
  const thumbHeight = Math.max(12, (innerHeight / contentHeight) * trackHeight * 0.7);
  scrollbarThumb.style.height = `${thumbHeight}px`;

  const currentRung = container.querySelector(`.echeladder-rung[data-level="${currentLevel}"]`);
  if (currentRung) {
    const scrollPosition = (totalLevels - currentLevel) * rungHeight - rungHeight;
    echeladderContent.style.top = `-${scrollPosition}px`;

    const thumbPosition = (scrollPosition / scrollableHeight) * (trackHeight - thumbHeight);
    scrollbarThumb.style.top = `${thumbPosition}px`;
  }

  function updateScroll(scrollTop) {
    scrollTop = Math.max(0, Math.min(scrollTop, scrollableHeight));
    echeladderContent.style.top = `-${scrollTop}px`;

    const thumbPosition = (scrollTop / scrollableHeight) * (trackHeight - thumbHeight);
    scrollbarThumb.style.top = `${thumbPosition}px`;
  }

  scrollUpBtn.addEventListener('click', () => {
    const currentScroll = Math.abs(parseInt(echeladderContent.style.top) || 0);
    updateScroll(currentScroll - rungHeight);
  });

  scrollDownBtn.addEventListener('click', () => {
    const currentScroll = Math.abs(parseInt(echeladderContent.style.top) || 0);
    updateScroll(currentScroll + rungHeight);
  });

  scrollUpBtn.addEventListener('mouseenter', () => {
    scrollUpBtn.style.background = '#ffffff';
  });
  scrollUpBtn.addEventListener('mouseleave', () => {
    scrollUpBtn.style.background = '#f1f1ec';
  });

  scrollDownBtn.addEventListener('mouseenter', () => {
    scrollDownBtn.style.background = '#ffffff';
  });
  scrollDownBtn.addEventListener('mouseleave', () => {
    scrollDownBtn.style.background = '#f1f1ec';
  });

  // Dragging the thumb: the pointer is captured, so the drag keeps going outside the thumb.
  let isDragging = false;
  let startY = 0;
  let startThumbTop = 0;

  scrollbarThumb.addEventListener('pointerdown', (e) => {
    isDragging = true;
    startY = e.clientY;
    startThumbTop = parseInt(scrollbarThumb.style.top) || 0;
    scrollbarThumb.style.cursor = 'grabbing';
    scrollbarThumb.style.border = '1px inset #6f89b0';
    scrollbarThumb.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  scrollbarThumb.addEventListener('mouseenter', () => {
    if (!isDragging) {
      scrollbarThumb.style.background = '#c0e0ff';
    }
  });

  scrollbarThumb.addEventListener('mouseleave', () => {
    if (!isDragging) {
      scrollbarThumb.style.background = '#aac9eb';
    }
  });

  scrollbarThumb.addEventListener('pointermove', (e) => {
    if (!isDragging) return;

    const deltaY = e.clientY - startY;
    const newThumbTop = Math.max(0, Math.min(startThumbTop + deltaY, trackHeight - thumbHeight));
    scrollbarThumb.style.top = `${newThumbTop}px`;

    const scrollRatio = newThumbTop / (trackHeight - thumbHeight);
    const newScrollTop = scrollRatio * scrollableHeight;
    echeladderContent.style.top = `-${newScrollTop}px`;
  });

  function endDrag() {
    if (isDragging) {
      isDragging = false;
      scrollbarThumb.style.cursor = 'grab';
      scrollbarThumb.style.border = '1px outset #6f89b0';
      scrollbarThumb.style.background = '#aac9eb';
    }
  }
  scrollbarThumb.addEventListener('pointerup', endDrag);
  scrollbarThumb.addEventListener('pointercancel', endDrag);

  echeladderContainer.addEventListener('wheel', (e) => {
    e.preventDefault();
    const currentScroll = Math.abs(parseInt(echeladderContent.style.top) || 0);
    const delta = e.deltaY > 0 ? rungHeight : -rungHeight;
    updateScroll(currentScroll + delta);
  });
}

export function renderGodTier(container, config) {
  const aspectName = config.aspect.toLowerCase();
  container.innerHTML = `
        <img src="/images/aspects/${aspectName}.svg" alt="${config.aspect} aspect" style="width: 72px; height: 72px;" title="${config.characterName} - ${config.class} of ${config.aspect}" />
      `;
}

// The life sprite: the game's HEALTH VIAL (public/games/switch/battle/battleVial.js, styles in public/styles.css),
// scaled to 0.44x inside the 72x72 box. The rod and gel positions use the same math as battleVial.js.
export function renderHealthBar(container, config) {
  const maxHp = config.maxHealth > 0 ? config.maxHealth : 1;
  const frac = Math.max(0, Math.min(1, config.currentHealth / maxHp));
  const gel = /^#[0-9a-f]{3,8}$/i.test(config.color || '') ? config.color : '#f10bd2';
  const rodX = (frac > 0 ? 10 + 148 * frac : 0) - 2 - 156;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const numbers = config.showNumbers !== false
    ? `<div style="position: absolute; left: 0; right: 0; top: 3px; text-align: center; font: bold 10px/12px monospace; color: ${gel};">${esc(`${config.currentHealth}/${config.maxHealth}`)}</div>`
    : '';
  const name = config.name
    ? `<div style="position: absolute; left: 0; right: 0; bottom: 1px; text-align: center; font: bold 9px/11px sans-serif; color: ${gel}; white-space: nowrap; overflow: hidden;">${esc(config.name)}</div>`
    : '';

  container.innerHTML = `
        <div style="position: relative; width: 72px; height: 72px;">
          ${numbers}
          <div class="hp-vial vial-hero" role="img" aria-label="Health vial" style="--vial-gel: ${gel}; position: absolute; left: 50%; top: 50%; margin: -22px 0 0 -80px; transform: scale(0.44); transform-origin: 50% 50%;">
            <div class="vial-capsule"></div>
            <div class="hp-track vial-track"></div>
            <div class="vial-rodclip"><div class="vial-rod" style="transform: translateX(${rodX}px);"></div></div>
            <div class="vial-rodclip vial-rodclip-out"><div class="vial-rod vial-rod-out" style="transform: translateX(${rodX}px);"></div></div>
            <div class="hp-current vial-gel" style="width: ${148 * frac}px;"></div>
          </div>
          ${name}
        </div>
      `;
}

// The grist counter. inventory maps each grist name to the amount the reader has at this page (leftSprite.js).
export function renderGrist(container, inventory) {
  const availableGrists = gristOrder.filter(gristType => inventory[gristType] && inventory[gristType] > 0);

  if (availableGrists.length === 0) {
    container.innerHTML = '';
    return;
  }

  // Compact amounts: 1,600 / 12.5k / 340k / 4.2M / ZILLION (1,000,000,000 or more)
  const formatAmount = (n) => {
    if (n >= 1000000000) return 'ZILLION';
    if (n < 10000) return Math.floor(n).toLocaleString('en-US');
    const useMillions = n >= 999950;
    const value = (useMillions ? n / 1000000 : n / 1000);
    const rounded = value < 100 ? Math.round(value * 10) / 10 : Math.round(value);
    return rounded + (useMillions ? 'M' : 'k');
  };

  const gristHTML = availableGrists.map((gristType, index) => {
    const amount = inventory[gristType];
    const label = formatAmount(amount);
    const iconPath = gristIconPaths[gristType];
    return `
          <div class="grist-item" data-index="${index}" data-grist="${gristType}">
            <img src="${iconPath}" alt="${gristType}" class="grist-icon" />
            <span class="grist-amount${label.length > 6 ? ' grist-amount-wide' : ''}" title="${amount.toLocaleString('en-US')}">${label}</span>
          </div>
        `;
  }).join('');

  container.innerHTML = `
        <div class="grist-counter" id="grist-counter">
          <div class="grist-list" id="grist-list">
            ${gristHTML}
          </div>
        </div>
      `;

  requestAnimationFrame(() => {
    initGristCounter(availableGrists.length);
  });

  // The counter: hovering opens it to show the neighbours of the shown grist; the wheel moves through the list.
  function initGristCounter(totalItems) {
    const counter = container.querySelector('#grist-counter');
    const list = container.querySelector('#grist-list');
    if (!counter || !list) return;

    const items = list.querySelectorAll('.grist-item');
    // A game redraws the sprite each time grist is picked up: it stays on the type the reader scrolled to.
    let currentIndex = Math.max(0, [...items].findIndex((item) => item.dataset.grist === window.__gristShown));

    function updateDisplay(isExpanded = false) {
      items.forEach((item, index) => {
        item.classList.remove('active', 'above', 'below');

        if (isExpanded) {
          const prevIndex = (currentIndex - 1 + totalItems) % totalItems;
          const nextIndex = (currentIndex + 1) % totalItems;

          if (index === currentIndex) {
            item.classList.add('active');
            item.style.display = 'flex';
          } else if (index === prevIndex) {
            item.classList.add('above');
            item.style.display = 'flex';
          } else if (index === nextIndex) {
            item.classList.add('below');
            item.style.display = 'flex';
          } else {
            item.style.display = 'none';
          }
        } else {
          if (index === currentIndex) {
            item.classList.add('active');
            item.style.display = 'flex';
          } else {
            item.style.display = 'none';
          }
        }
      });

      if (isExpanded) {
        counter.classList.add('expanded');
      } else {
        counter.classList.remove('expanded');
      }
    }

    updateDisplay(counter.matches(':hover'));

    counter.addEventListener('mouseenter', () => {
      updateDisplay(true);
    });

    counter.addEventListener('mouseleave', () => {
      updateDisplay(false);
    });

    counter.addEventListener('wheel', (e) => {
      e.preventDefault();

      if (e.deltaY > 0) {
        currentIndex = (currentIndex + 1) % totalItems;
      } else {
        currentIndex = (currentIndex - 1 + totalItems) % totalItems;
      }
      window.__gristShown = items[currentIndex]?.dataset.grist;

      const isHovering = counter.matches(':hover');
      updateDisplay(isHovering);
    });

    counter.style.cursor = 'pointer';
  }
}
