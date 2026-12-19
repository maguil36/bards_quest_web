// mapStatsAreas.js: the six areas of the character window (E): Stats, Fraymotifs, Strife Options, Sylladex, Strife Portfolio
// and Grist. Mixin for MapCharacterStatsUI (map/mapCharacterStatsUI.js): `this` is the stats UI, and the method names are the
// ones the host calls. Plain HTML strings and DOM (no inline styles: CSP). The Sylladex, Strife Portfolio and Grist pages
// come from map/mapItemsPages.js and map/mapGristTorrent.js; Strife Options, Fraymotifs and Strife Portfolio from
// map/mapStatsStrife.js, map/mapStatsFray.js and map/mapStatsPortfolio.js; the styles are in css/switch-stats.css.
import { ABILITIES, CHARACTER_STATS } from '../battle/battleCombatData.js';
import { MAP_ABILITY_TEXTS } from './mapAbilityTexts.js';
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
        html += `<li class="stats-ability-item">${line}</li>`;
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
  // Left/Right or A/D step the roster on every area; 1-6 pick an area; [ and ] step the areas; on the Strife Portfolio
  // Up/Down or W/S move the weapon focus ring and Space/Enter picks it. Space and Enter never reach the map while open.
  // Returns true when the key was used (the caller then stops the event).
  handleStatsKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const code = e.code;
    // In the Sylladex area, with focus inside a [data-syl-arrows] page (the cipher dial), Left/Right are left to that page.
    const dialArrow = (code === 'ArrowLeft' || code === 'ArrowRight') && this.area === 'sylladex'
      && !!document.activeElement?.closest?.('[data-syl-arrows]');
    const roster = dialArrow ? 0 : (code === 'ArrowLeft' || code === 'KeyA' ? -1 : (code === 'ArrowRight' || code === 'KeyD' ? 1 : 0));
    const areaIndex = AREA_KEY_INDEX[code] ?? -1;
    const areaStep = code === 'BracketLeft' ? -1 : (code === 'BracketRight' ? 1 : 0);
    const focusStep = code === 'ArrowUp' || code === 'KeyW' ? -1 : (code === 'ArrowDown' || code === 'KeyS' ? 1 : 0);
    const activate = ACTIVATE_KEYS.includes(code);
    if (!roster && areaIndex < 0 && !areaStep && !focusStep && !activate) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return true;
    if (roster) this.cycleStats(roster);
    else if (areaIndex >= 0) this.setArea(STATS_AREAS[areaIndex]);
    else if (areaStep) this.cycleArea(areaStep);
    else if (this.area === 'portfolio') {
      this.pickKeyed = true;
      if (activate) this.pickNode?.click();
      else this.moveStatsFocus(focusStep);
    }
    return true;
  },

  // The strife portfolio's weapons in the right panel (the pick targets).
  statsPickEls() {
    const root = document.getElementById('statsModalContent');
    return root ? [...root.querySelectorAll('.strife-pick')] : [];
  },

  // Moves the focus ring along the portfolio's weapons. The first move lands on the weapon the character holds.
  moveStatsFocus(dir) {
    const picks = this.statsPickEls();
    if (!picks.length) return;
    let idx = picks.indexOf(this.pickNode);
    if (idx < 0) idx = Math.max(0, picks.findIndex((p) => p.dataset.weapon === this.pickWeapon));
    else idx = (idx + dir + picks.length) % picks.length;
    this.setPickFocus(picks[idx]);
  },

  setPickFocus(node) {
    this.pickNode = node || null;
    this.pickWeapon = node?.dataset.weapon || this.pickWeapon;
    this.statsPickEls().forEach((p) => p.classList.toggle('is-focus', this.pickKeyed && p === node));
  },

  // After a render, the focus ring goes back on the same weapon (or the first weapon when it is gone).
  restorePickFocus() {
    const picks = this.statsPickEls();
    const node = picks.find((p) => p.dataset.weapon === this.pickWeapon) || picks[0] || null;
    this.setPickFocus(node);
  }
};
