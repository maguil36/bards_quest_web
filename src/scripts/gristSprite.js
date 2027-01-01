// gristSprite.js: the blood aspect's grist counter (src/sprites/blood.ts).
// Exports render(container, config, pov, inventory), called by leftSprite.js for a { type: 'grist' } config.
import { gristOrder, gristIconPaths } from '../sprites/blood';

// The grist counter. inventory maps each grist name to the amount the reader has at this page (leftSprite.js).
export function render(container, config, pov, inventory) {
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
