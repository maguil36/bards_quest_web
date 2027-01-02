// mapStatsAreas.js: the six areas of the character window (E): Stats, Fraymotifs, Strife Options, Sylladex, Strife Portfolio
// and Grist. Mixin for MapCharacterStatsUI (map/mapCharacterStatsUI.js): `this` is the stats UI, and the method names are the
// ones the host calls. Plain HTML strings and DOM (no inline styles: CSP). The Sylladex, Strife Portfolio and Grist pages
// come from map/mapItemsPages.js and map/mapGristTorrent.js; Strife Options, Fraymotifs and Strife Portfolio from
// map/mapStatsStrife.js, map/mapStatsFray.js and map/mapStatsPortfolio.js; the styles are in css/switch-stats.css.
import { ABILITIES, CHARACTER_STATS } from '../battle/battleCombatData.js';
import { MAP_ABILITY_TEXTS } from './mapAbilityTexts.js';
import { fill, fillPlain, TOUCH } from '../gameKeys.js';
import { questStepText } from './mapQuestLogUI.js';
import { CHARACTER_QUESTS } from './mapQuestData.js';
import { CHARACTERS } from './mapCharacters.js';
import { el } from './mapStrifeUI.js';
import { gristTorrentEl } from './mapGristTorrent.js';
import { sylladexPageEl } from './mapItemsPages.js';
import { fraymotifAreaEl } from './mapStatsFray.js';
import { strifeAreaEl } from './mapStatsStrife.js';
import { portfolioAreaEl } from './mapStatsPortfolio.js';

// The areas in tab order; keys 1-6 pick them in this order, [ and ] step through them.
export const STATS_AREAS = ['stats', 'strife', 'fraymotifs', 'sylladex', 'portfolio', 'grist'];
// The areas that hide the left (portrait) panel and use the whole window width.
export const WIDE_AREAS = new Set(['strife', 'fraymotifs', 'sylladex', 'portfolio', 'grist']);

const AREA_KEY_INDEX = {};
STATS_AREAS.forEach((_, i) => { AREA_KEY_INDEX[`Digit${i + 1}`] = i; AREA_KEY_INDEX[`Numpad${i + 1}`] = i; });
const ACTIVATE_KEYS = ['Space', 'Enter', 'NumpadEnter'];
const ARROW_DIR = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
const KEY_HINTS = TOUCH ? {
  sylladex: 'Tap a card, then choose what to do  ·  B: close',
  portfolio: 'Tap the weapon to use  ·  B: close',
  grist: 'Tap the grist to download  ·  B: close'
} : {
  sylladex: 'Arrows: move  ·  Enter / {interact}: choose  ·  A / D: character  ·  1-6: area  ·  Esc: close',
  portfolio: 'Arrows: move  ·  Enter / {interact}: pick this weapon  ·  A / D: character  ·  1-6: area  ·  Esc: close',
  grist: 'Arrows: move  ·  Enter / {interact}: download  ·  A / D: character  ·  1-6: area  ·  Esc: close'
};
// The areas with a keyboard selection, and what it can land on (CSS selectors inside #statsModalContent).
const KBD_TARGETS = {
  sylladex: '.syl-bin-cell, .syl-bin-hand [tabindex="0"], .syl-bin-actions button, .syl-bin-badge-btn',
  portfolio: '.strife-pick',
  grist: '.gt-tile, .gt-filter, .gt-pager-btn, .gt-peer-head, .gt-clear'
};

export const statsAreaMethods = {
  // The right panel's content for one area: a fresh element each time.
  areaContentEl(area, characterId) {
    const gs = this.gameState;
    const char = CHARACTERS[characterId];
    if (area === 'sylladex') return sylladexPageEl(this, gs, char);
    if (area === 'portfolio') return portfolioAreaEl(this, characterId, { onPick: () => this.updateStatsModal() });
    if (area === 'fraymotifs') return fraymotifAreaEl(this, characterId);
    if (area === 'strife') return strifeAreaEl(this, characterId);
    if (area === 'grist') {
      const wrap = el('div', 'stats-grist');
      wrap.append(gristTorrentEl(gs));
      return wrap;
    }
    const wrap = el('div', `stats-area stats-area-${area}`);
    wrap.innerHTML = this.statsHtml(characterId);
    return wrap;
  },

  // Stats area: Battle Stats, Combat Ability and Map Abilities (with the party line).
  statsHtml(characterId) {
    const stats = CHARACTER_STATS[characterId];
    const mapCharacter = this.gameState.characters[characterId];
    const growth = mapCharacter?.statGrowth || {};
    const stat = (label, key, value) => `<div class="stat-item"><span class="stat-label">${label}</span><span class="stat-value">${value}${growth[key] > 0 ? `<span class="stat-growth">+${growth[key]}</span>` : ''}</span></div>`;
    let html = '';
    html += '<div class="stats-section">';
    html += '<div class="stats-section-title">Battle Stats</div>';
    html += '<div class="stats-grid">';
    html += stat('Attack', 'attack', stats.attack);
    html += stat('Defense', 'defense', stats.defense);
    html += stat('Sp. Atk', 'specialAttack', stats.specialAttack);
    html += stat('Sp. Def', 'specialDefense', stats.specialDefense);
    html += stat('Speed', 'speed', stats.speed);
    html += '</div>';
    html += '</div>';

    const combatAbility = ABILITIES[characterId];
    if (combatAbility) {
      html += '<div class="stats-section">';
      html += '<div class="stats-section-title">Combat Ability</div>';
      html += '<div class="stats-ability-combat">';
      html += `<div class="stats-ability-name stats-ability-title">${combatAbility.name}</div>`;
      if (combatAbility.description) html += `<div class="stats-ability-desc">${combatAbility.description}</div>`;
      html += '</div>';
      html += '</div>';
    }

    const mapTexts = MAP_ABILITY_TEXTS[characterId];
    if (mapTexts && mapTexts.lines.length > 0) {
      html += '<div class="stats-section">';
      html += '<div class="stats-section-title">Map Abilities</div>';
      html += '<ul class="stats-abilities-list">';
      mapTexts.lines.forEach((line) => {
        html += `<li class="stats-ability-item">${fill(line)}</li>`;
      });
      html += '</ul>';
      html += '</div>';
    }
    return html;
  },

  // The Current Quest box (left panel, under the name): the quest name and the current step, or "Quest complete!".
  renderQuestBox(characterId, character) {
    const box = document.getElementById('statsQuestBox');
    if (!box) return;
    box.replaceChildren();
    const questData = CHARACTER_QUESTS[characterId];
    if (!questData) return;
    const done = this.gameState.questProgress?.[characterId]?.completed;
    const stepText = questStepText(this.gameState, characterId);
    const quest = el('div', 'stats-quest');
    if (character.color) quest.style.setProperty('--quest-colour', character.color);
    quest.append(
      el('div', 'stats-quest-title', `Current Quest: ${questData.name}`),
      el('div', 'stats-quest-step', done ? 'Quest complete!' : (stepText || 'No active step'))
    );
    box.append(quest);
  },

  // The area tabs (#statsTabs): the shown one is active and selected.
  renderAreaTabs() {
    document.querySelectorAll('#statsTabs .stats-tab').forEach((t) => {
      const on = t.dataset.area === this.area;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  },

  // Shows an area (kept for the rest of the game) and redraws the window.
  setArea(area) {
    if (!STATS_AREAS.includes(area)) return;
    this.area = area;
    this.updateStatsModal();
  },

  cycleArea(dir) {
    const n = STATS_AREAS.length;
    const index = STATS_AREAS.indexOf(this.area);
    this.setArea(STATS_AREAS[(index + dir + n) % n]);
  },

  // ---- Keys (window-level capture listener in gameInput.js, while the window is open) ----
  // 1-6 pick an area; [ and ] step the areas. Left/Right or A/D step the roster on the Stats, Strife Options and Fraymotifs
  // areas. On the Sylladex, Strife Portfolio and Grist areas the arrows move a visible selection over the cards, tiles and
  // buttons (KBD_TARGETS), A/D step the roster, and Space/Enter does what a click does. Returns true when the key was used
  // (the caller then stops the event).
  handleStatsKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const code = e.code;
    const selecting = KBD_TARGETS[this.area] !== undefined;
    // With focus inside a [data-syl-arrows] page (a cipher dial), the arrows are left to that page.
    const dialArrow = (code === 'ArrowLeft' || code === 'ArrowRight') && !!document.activeElement?.closest?.('[data-syl-arrows]');
    const arrow = dialArrow ? null : ARROW_DIR[code];
    const rosterKey = selecting ? (code === 'KeyA' ? -1 : (code === 'KeyD' ? 1 : 0))
      : (code === 'ArrowLeft' || code === 'KeyA' ? -1 : (code === 'ArrowRight' || code === 'KeyD' ? 1 : 0));
    const roster = dialArrow ? 0 : rosterKey;
    const areaIndex = AREA_KEY_INDEX[code] ?? -1;
    const areaStep = code === 'BracketLeft' ? -1 : (code === 'BracketRight' ? 1 : 0);
    const activate = selecting && ACTIVATE_KEYS.includes(code);
    const moveSel = selecting && !!arrow;
    if (!roster && areaIndex < 0 && !areaStep && !moveSel && !activate) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return true;
    if (roster) this.cycleStats(roster);
    else if (areaIndex >= 0) this.setArea(STATS_AREAS[areaIndex]);
    else if (areaStep) this.cycleArea(areaStep);
    else if (moveSel) this.moveKbd(arrow);
    else if (activate) this.activateKbd();
    return true;
  },

  // The keyboard targets of the open area, in the right panel (empty on the other areas).
  kbdTargets() {
    const sel = KBD_TARGETS[this.area];
    const root = document.getElementById('statsModalContent');
    if (!sel || !root) return [];
    return [...root.querySelectorAll(sel)].filter((n) => n.getClientRects().length > 0 && !n.disabled);
  },

  // Shows the keyboard selection on target `index` (or none) and moves DOM focus there, so the target's own key handling works.
  setKbd(index) {
    const list = this.kbdTargets();
    list.forEach((n) => { n.classList.remove('is-kbd'); n.classList.remove('is-focus'); });
    this.kbdIndex = index;
    const node = list[index];
    if (!node) return;
    node.classList.add('is-kbd');
    if (this.area === 'portfolio') node.classList.add('is-focus');
    node.focus?.({ preventScroll: true });
  },

  // Arrow in a direction: the nearest target that lies that way (by screen position). The first arrow picks the start:
  // the equipped weapon on the Strife Portfolio, else the first target.
  moveKbd(dir) {
    const list = this.kbdTargets();
    if (!list.length) return;
    const cur = this.kbdIndex >= 0 && this.kbdIndex < list.length ? this.kbdIndex : -1;
    if (cur < 0) {
      const start = this.area === 'portfolio' ? Math.max(0, list.findIndex((n) => n.dataset.weapon === this.pickWeapon)) : 0;
      this.setKbd(start);
      return;
    }
    const centre = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const from = centre(list[cur]);
    let best = -1;
    let bestScore = Infinity;
    list.forEach((n, i) => {
      if (i === cur) return;
      const c = centre(n);
      const dx = c.x - from.x;
      const dy = c.y - from.y;
      if (dir.x * dx <= 1 && dir.y * dy <= 1) return; // not that way
      const along = dir.x ? Math.abs(dx) : Math.abs(dy);
      const across = dir.x ? Math.abs(dy) : Math.abs(dx);
      const score = along + across * 2;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    if (best >= 0) this.setKbd(best);
  },

  // Space/Enter: the selected target does what a click does.
  activateKbd() {
    const node = this.kbdTargets()[this.kbdIndex];
    if (!node) return;
    node.click();
  },

  // The one-line key hint at the bottom of the window (#statsKeyHint), on the areas with a keyboard selection.
  renderKeyHint() {
    const hint = document.getElementById('statsKeyHint');
    if (!hint) return;
    const text = KEY_HINTS[this.area] ? fillPlain(KEY_HINTS[this.area]) : '';
    hint.textContent = text;
    hint.hidden = !text;
  },

  // After a render the selection stays on the same position (clamped), while the same area and character are shown.
  restoreKbd() {
    this.renderKeyHint();
    const key = `${this.area}|${this.shownId()}`;
    if (this.kbdKey !== key) { this.kbdKey = key; this.kbdIndex = -1; }
    if (!KBD_TARGETS[this.area] || this.kbdIndex < 0) return;
    const count = this.kbdTargets().length;
    if (!count) { this.kbdIndex = -1; return; }
    this.setKbd(Math.min(this.kbdIndex, count - 1));
  }
};
