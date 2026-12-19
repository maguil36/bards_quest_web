// battleNames.js: how battlers are named and coloured in battle text. battlerName() gives the player-facing name ("Derse
// Agent", "Opal") instead of a raw id; logColor() is the colour a battle log line takes from whoever does the action: a hero's
// name-tag colour (map/mapCharacters.js CHARACTERS[id].color), lifted only as far as it needs to read on the log, and one
// fixed Derse red for every enemy.

import { CHARACTERS } from '../map/mapCharacters.js';
import { ENEMY_DISPLAY_NAMES } from './battleCombatData.js';

// The log sits over the dark sky of the battle background.
const LOG_BACKGROUND = '#05030a';
const ENEMY_LOG_COLOR = '#ff4d5e';
const MIN_CONTRAST = 4.5;

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export function enemyDisplayName(id) {
  return ENEMY_DISPLAY_NAMES[id] || capitalize(String(id || '').replace(/([a-z])([A-Z])/g, '$1 $2'));
}

export function characterDisplayName(id) {
  return CHARACTERS[id]?.name || capitalize(id || '?');
}

// The name a battler goes by in text: a hero's character name, an enemy's display name (with its A / B suffix in a squad).
export function battlerName(b) {
  if (!b) return '?';
  if (b.isPlayer) return characterDisplayName(b.id);
  return b.name || enemyDisplayName(b.id);
}

function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

const toHex = (rgb) => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

function luminance([r, g, b]) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(rgbA, rgbB) {
  const la = luminance(rgbA);
  const lb = luminance(rgbB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// The colour itself while it reads on the log; otherwise mixed toward white until it does.
export function readableOnLog(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const bg = hexToRgb(LOG_BACKGROUND);
  let out = rgb;
  for (let t = 0; t <= 1 && contrast(out, bg) < MIN_CONTRAST; t += 0.02) {
    out = rgb.map(v => v + (255 - v) * t);
  }
  return toHex(out);
}

export function heroLogColor(id) {
  return readableOnLog(CHARACTERS[id]?.color || '#ffffff');
}

// The log colour of a battler's line: its hero colour, or the enemy red.
export function logColor(b) {
  if (!b) return '#ffffff';
  return b.isPlayer ? heroLogColor(b.id) : ENEMY_LOG_COLOR;
}
