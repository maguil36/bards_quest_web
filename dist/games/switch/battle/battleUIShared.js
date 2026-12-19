// battleUIShared.js: HTML escaping and stat badge labels shared by the battle UI modules (battleUI*.js).

export const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export const STAT_BADGE_LABELS = {
  attack: 'ATK',
  defense: 'DEF',
  specialAttack: 'SP.ATK',
  specialDefense: 'SP.DEF',
  speed: 'SPD',
  accuracy: 'ACC',
  evasion: 'EVA'
};
