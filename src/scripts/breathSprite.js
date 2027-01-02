// breathSprite.js: the breath aspect's echeladder, the POV character's levels (src/sprites/breath.ts).
// Exports render(container, config, pov), called by leftSprite.js for a { type: 'breath' } config.
import { getLevelName, getCharacterLevel } from '../sprites/breath';

// The echeladder: a scrollable list of levels with the current one in view. Its styles are in
// public/styles/02-base-layout.css (the last block, under the echeladder comment).
export function render(container, config, pov) {
  const character = config.pov || config.character || pov;
  const currentLevel = config.currentLevel || config.level || getCharacterLevel(character);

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
            <div class="echeladder-content-wrapper" style="position: absolute; width: calc(100% - 10px); left: 10px; top: 0; bottom: 0; overflow: hidden; border: 2px solid #4a92f7; border-left: none; touch-action: none;">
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
    if (e.pointerType !== 'mouse') return;   // a finger: the list's own drag below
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

  // A finger drags the list, which follows it. On the scrollbar the thumb follows it instead. The pointer is captured only
  // once it moves, so a tap on an arrow stays a tap.
  echeladderContainer.style.touchAction = 'none';
  let rungDrag = null;
  echeladderContainer.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const onBar = !!e.target.closest('.custom-scrollbar');
    rungDrag = {
      startY: e.clientY,
      startScroll: Math.abs(parseInt(echeladderContent.style.top) || 0),
      ratio: onBar ? -scrollableHeight / (trackHeight - thumbHeight) : 1
    };
  });
  echeladderContainer.addEventListener('pointermove', (e) => {
    if (!rungDrag) return;
    const moved = e.clientY - rungDrag.startY;
    if (!rungDrag.moving && Math.abs(moved) < 5) return;
    if (!rungDrag.moving) echeladderContainer.setPointerCapture(e.pointerId);
    rungDrag.moving = true;
    updateScroll(rungDrag.startScroll - moved * rungDrag.ratio);
  });
  const endRungDrag = () => { rungDrag = null; };
  echeladderContainer.addEventListener('pointerup', endRungDrag);
  echeladderContainer.addEventListener('pointercancel', endRungDrag);
}
