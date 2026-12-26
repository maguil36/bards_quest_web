// registry.js: the fraymotif registry. Each character module (battle/fraymotifs/<character>.js) exports FRAYMOTIFS, an array
// of entries: data fields plus `run(ctx)`. battleFraymotifData.js registers every module here at load time; the combat
// engine (battleCombatFrayMotif.js) looks the runner up by id. API and the ctx helpers: battle/fraymotifs/README.md.

const RUNNERS = new Map();
const ENTRIES = new Map();

// map: { [characterId]: entries[] }. Re-registering a character replaces its entries.
export function registerFraymotifs(map) {
  for (const [characterId, entries] of Object.entries(map || {})) {
    for (const entry of entries || []) {
      if (!entry || !entry.id) throw new Error(`fraymotif without an id in ${characterId}`);
      if (typeof entry.run !== 'function') throw new Error(`fraymotif ${entry.id} has no run(ctx)`);
      RUNNERS.set(entry.id, entry.run);
    }
    ENTRIES.set(characterId, entries);
  }
}

// The run(ctx) function of a fraymotif id, or null.
export function getFraymotifRunner(id) {
  return RUNNERS.get(id) || null;
}

// The entries of one character, in registration order (before the menu sort in battleFraymotifData.js).
export function getFraymotifEntries(characterId) {
  return ENTRIES.get(characterId) || [];
}

// Inline highlight tokens in the text fields: `{kind:text}` (kinds: dmg, up, down, heal, turn, status). The tooltip colours
// them (css/switch-battle.css, .fm-tok-<kind>); plain-text places strip them with fraymotifPlainText.
const TOKEN_PATTERN = /\{(dmg|up|down|heal|turn|status):([^{}]*)\}/g;

// The text split into parts: { kind, text }, where kind is one of the token kinds or 'plain'.
export function fraymotifTextTokens(str) {
  const text = String(str || '');
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    if (match.index > last) parts.push({ kind: 'plain', text: text.slice(last, match.index) });
    parts.push({ kind: match[1], text: match[2] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: 'plain', text: text.slice(last) });
  return parts;
}

// The text with every token reduced to its words: `{dmg:500 damage}` -> `500 damage`.
export function fraymotifPlainText(str) {
  return fraymotifTextTokens(str).map((part) => part.text).join('');
}
