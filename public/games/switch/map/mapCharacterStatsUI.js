// mapCharacterStatsUI.js: the character window (E): one window with six areas (Stats, Fraymotifs, Strife Options, Sylladex,
// Strife Portfolio, Grist). This file is the host: the header, the portrait panel, the party toolbar and the area tabs. The
// area contents and the keys are in map/mapStatsAreas.js (mixed in at the bottom). Colours and bar widths are set with CSSOM.
import { CHARACTER_STATS } from '../battle/battleCombatData.js';
import { CHARACTERS, CHARACTER_BASE_HP } from './mapCharacters.js';
import { vialMarkup, setVial } from '../battle/battleVial.js';
import { statsAreaMethods, STATS_AREAS, WIDE_AREAS } from './mapStatsAreas.js';

// Bars carry their width as data-fill (a percentage). Set with CSSOM after the markup is inserted, so the
// stylesheet stays CSP-safe (no inline style attributes in innerHTML).
function applyFillWidths(root) {
  root.querySelectorAll('[data-fill]').forEach((el) => {
    el.style.width = `${el.dataset.fill}%`;
  });
}

export class MapCharacterStatsUI {
  constructor(gameState) {
    this.gameState = gameState;
    // The party member the window is showing when browsing with the nav (null = the character you play now).
    this.viewId = null;
    // The area shown (one of STATS_AREAS). Kept while the game runs, so each open starts on the last area used.
    this.area = 'stats';
    // The keyboard selection of the Sylladex, Strife Portfolio and Grist areas (mapStatsAreas.js): its target index and the
    // area and character it belongs to, and the weapon the character holds (the Portfolio starts on it).
    this.kbdIndex = -1;
    this.kbdKey = null;
    this.pickWeapon = null;
    document.querySelectorAll('#statsTabs .stats-tab').forEach((t) => {
      t.addEventListener('click', () => this.setArea(t.dataset.area));
    });
  }

  // Party browsing: the roster is the character you play now, then the party members in join order.
  // Only ids with both CHARACTERS and CHARACTER_STATS entries can be shown.
  statsRoster() {
    const ids = [this.gameState.currentCharacter, ...this.gameState.partyIds()];
    const seen = new Set();
    return ids.filter((id) => {
      if (!id || seen.has(id) || !CHARACTERS[id] || !CHARACTER_STATS[id]) return false;
      seen.add(id);
      return true;
    });
  }

  // The character the window shows: the browsed one if it is still in the roster, else the character you play now.
  shownId() {
    const roster = this.statsRoster();
    return this.viewId && roster.includes(this.viewId) ? this.viewId : this.gameState.currentCharacter;
  }

  // Steps the window through the roster (dir -1 or +1, wrapping). Returns false when there is nobody to browse to.
  cycleStats(dir) {
    const roster = this.statsRoster();
    const n = roster.length;
    if (n < 2) return false;
    const index = roster.indexOf(this.shownId());
    const next = roster[(index + dir + n) % n];
    this.viewId = next;
    this.updateStatsModal();
    return true;
  }

  // Called when the window opens: it starts on the character you play now, and on `area` when one is given (else on the
  // area last used).
  resetStatsView(area) {
    this.viewId = null;
    this.lastShownId = null;
    this.lastRenderedArea = null;
    if (STATS_AREAS.includes(area)) this.area = area;
  }

  // The HEALTH VIAL over the portrait's bottom-right corner (#statsVial, css/switch-stats.css). A new vial is built each time:
  // when the window is opening it snaps to the HP; when it is already open (a character switch, a re-render) it starts from
  // the fraction it showed before, so the rod slides. 0 HP shows an empty capsule (the stats CSS keeps it visible, no pop).
  updateVial(frac) {
    const wrap = document.getElementById('statsVial');
    if (!wrap) return;
    const modal = document.getElementById('characterStatsModal');
    const open = !!modal && modal.style.display === 'block';
    const prev = open && Number.isFinite(this.vialPrev) ? this.vialPrev : null;
    wrap.innerHTML = vialMarkup('stats-hp-vial', false);
    setVial(wrap.firstElementChild, frac, prev);
    this.vialPrev = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0));
  }

  calculateXpForLevel(level) {
    return Math.floor(Math.pow(level, 3));
  }

  updateStatsModal() {
    const characterId = this.shownId();
    const stats = CHARACTER_STATS[characterId];
    const character = CHARACTERS[characterId];

    if (!stats || !character) {
      const container = document.getElementById('statsModalContent');
      if (container) {
        container.innerHTML = '<div class="stats-empty">No character data available</div>';
      }
      return;
    }

    // A new character (or a fresh open) starts the focus ring on the weapon the character holds.
    const changed = characterId !== this.lastShownId;
    if (changed) {
      this.lastShownId = characterId;
      this.pickWeapon = this.gameState.getEquippedWeapon(characterId) || null;
    }

    const modal = document.getElementById('characterStatsModal');
    const portraitImg = document.getElementById('statsPortraitImage');
    const characterNameEl = document.getElementById('statsCharacterName');
    const portraitSrc = `images/characters/${characterId}/talk_1.png`;

    if (portraitImg) {
      portraitImg.style.display = '';
      portraitImg.src = portraitSrc;
      portraitImg.onerror = () => {
        portraitImg.style.display = 'none';
      };
    }

    const tabIcon = document.getElementById('statsTabIcon');
    if (tabIcon) tabIcon.src = portraitSrc;

    // The header name. The character's colour is an accent (the underline bar, the quest box bar, the vial), set as a custom
    // property; it is never the text colour, since some colours are very pale or very dark.
    const statsModalTitle = document.getElementById('statsModalTitle');
    if (statsModalTitle) statsModalTitle.textContent = character.name;
    if (modal) modal.style.setProperty('--char-colour', character.color || '');

    if (characterNameEl) characterNameEl.textContent = character.name;

    const mapCharacter = this.gameState.characters[characterId];
    const currentHp = mapCharacter ? mapCharacter.currentHp : CHARACTER_BASE_HP[characterId];
    const maxHp = stats.maxHp;
    // The vial's gel and capsule tint take the character's colour (--vial-gel and the vial-hero class; css/switch-battle-vial.css).
    const vialWrap = document.getElementById('statsVial');
    if (vialWrap && character.color) {
      vialWrap.style.setProperty('--vial-gel', character.color);
      vialWrap.classList.add('vial-hero');
    }
    this.updateVial(maxHp > 0 ? currentHp / maxHp : 0);

    // HP numbers sit on top of the vial (#statsHpText); the level badge and XP row sit in the portrait area.
    const hpTextEl = document.getElementById('statsHpText');
    if (hpTextEl) hpTextEl.textContent = `${currentHp} / ${maxHp}`;

    const currentLevel = this.gameState.levels?.[characterId] || 1;
    const currentXp = this.gameState.xp?.[characterId] || 0;
    const xpForNextLevel = this.calculateXpForLevel(currentLevel + 1);
    const xpForCurrentLevel = this.calculateXpForLevel(currentLevel);
    const xpProgress = currentXp - xpForCurrentLevel;
    const xpNeeded = xpForNextLevel - xpForCurrentLevel;
    const xpPercent = currentLevel >= 100 ? 100 : (xpProgress / xpNeeded) * 100;

    const levelBadgeEl = document.getElementById('statsLevelBadge');
    if (levelBadgeEl) levelBadgeEl.textContent = `LV ${currentLevel}`;

    const xpFillEl = document.getElementById('statsXpFill');
    if (xpFillEl) {
      const fillPercent = currentLevel >= 100 ? 100 : Math.max(0, Math.min(100, xpPercent));
      xpFillEl.style.width = `${fillPercent}%`;
    }
    const xpTextEl = document.getElementById('statsXpText');
    if (xpTextEl) xpTextEl.textContent = currentLevel >= 100 ? 'MAX' : `${xpProgress}/${xpNeeded}`;

    this.renderQuestBox(characterId, character);
    this.renderAreaTabs();
    const body = document.getElementById('statsModalBody');
    if (body) body.classList.toggle('is-wide', WIDE_AREAS.has(this.area));

    const container = document.getElementById('statsModalContent');
    if (container) {
      container.replaceChildren(this.areaContentEl(this.area, characterId));
      applyFillWidths(container);
    }
    // A new character or area starts the right panel at the top (after the new content is in place).
    const info = document.getElementById('statsInfoSection');
    if (info && (changed || this.area !== this.lastRenderedArea)) info.scrollTop = 0;
    this.lastRenderedArea = this.area;

    this.restoreKbd();
    this.renderToolbar(this.statsRoster(), characterId);
  }

  // The party toolbar (#statsPartyNav): one tool button per roster member, the shown one marked active. A click shows that
  // member. #statsPartyPos keeps the position as text (n/total) for screen readers and tests.
  renderToolbar(roster, shownId) {
    const nav = document.getElementById('statsPartyNav');
    if (nav) {
      nav.textContent = '';
      roster.forEach((id) => {
        const member = CHARACTERS[id];
        const active = id === shownId;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = active ? 'stats-tool is-active' : 'stats-tool';
        btn.title = member.name;
        btn.setAttribute('aria-label', member.name);
        btn.setAttribute('aria-pressed', String(active));
        const img = document.createElement('img');
        img.src = `images/characters/${id}/talk_1.png`;
        img.alt = '';
        btn.appendChild(img);
        btn.addEventListener('click', () => {
          this.viewId = id;
          this.updateStatsModal();
        });
        nav.appendChild(btn);
      });
    }
    const posEl = document.getElementById('statsPartyPos');
    if (posEl) posEl.textContent = `${Math.max(0, roster.indexOf(shownId)) + 1}/${roster.length}`;
  }
}

Object.assign(MapCharacterStatsUI.prototype, statsAreaMethods);
