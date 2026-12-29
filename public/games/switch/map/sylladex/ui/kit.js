// kit.js: the shared sylladex look (sylladex-look spec §1, §2, §4). Every sylladex page builds its cards, page frame,
// fetch modus badges and buttons from here. The card and badge art are the user's reference PNGs (images/sylladex/).
// Classes use the syl-kit- prefix (css/switch-sylladex-kit.css). Colours reach the DOM only as CSS variables set with
// style.setProperty (no style attributes, so the game runs under the CSP). SVG is built with createElementNS.

// Art paths are relative to this file, so they resolve on any page that loads it.
const ART = new URL('../../../images/sylladex/', import.meta.url).href;
const cardArt = (name) => `${ART}cards/card-${name}.png`;

// The stepped white face alone (bare and white cards): the face box of a card, no frame.
const FACE_ART = cardArt('face');

// The palettes: the array card (the default), the recipe card (the alchemizer's punched cards) and the eight binary gate
// cards (images/sylladex/cards/card-<gate>.png, colours from map/sylladex/modi.js SYLLADEX_PALETTES).
const GATE_PALETTES = {
  not: { frame: '#0f8b8d', shade: '#0a5c5e', ink: '#ffffff' },
  and: { frame: '#e0607a', shade: '#a8435a', ink: '#ffffff' },
  or: { frame: '#f0aa38', shade: '#b47a22', ink: '#ffffff' },
  nor: { frame: '#8a6cb4', shade: '#5f4a80', ink: '#ffffff' },
  xor: { frame: '#ff1f5a', shade: '#a80f3c', ink: '#ffffff' },
  xnor: { frame: '#5878c2', shade: '#3c548a', ink: '#ffffff' },
  nand: { frame: '#e6d79a', shade: '#a8995c', ink: '#3d3415' },
  buffer: { frame: '#8ea38a', shade: '#5f725c', ink: '#ffffff' }
};

export const PALETTES = {
  array: { frame: '#06b6ff', shade: '#1193d6', ink: '#ffffff', img: cardArt('array') },
  recipe: { frame: '#ff0000', shade: '#c50000', ink: '#ffffff', img: cardArt('recipe') },
  ...Object.fromEntries(Object.entries(GATE_PALETTES).map(([key, pal]) => [key, { ...pal, img: cardArt(key) }]))
};

// The fetch modus badge images (images/sylladex/modi/): every character's three modus cards, array + binary + gate.
// Keys: array (the canon ArrayModus.png), recipe (the canon RecipeModus.png, Isabela's cookbook), binary (BinaryModus.png), and each gate (<Gate>Modus.png, e.g. NotModus.png).
const BADGE_FILES = {
  array: 'ArrayModus.png',
  recipe: 'RecipeModus.png',
  binary: 'BinaryModus.png',
  ...Object.fromEntries(Object.keys(GATE_PALETTES).map((gate) => [gate, `${gate[0].toUpperCase()}${gate.slice(1)}Modus.png`]))
};
// The modus cards a character carries, left to right: array + binary + gate; Isabela carries her cookbook (the recipe
// modus) in place of the array.
export const modusStack = (gate, charId) => [charId === 'isabela' ? 'recipe' : 'array', 'binary', gate];
// The same as a title: "array + binary + not".
export const modusTitle = (gate, charId) => modusStack(gate, charId).join(' + ');

const SVG_NS = 'http://www.w3.org/2000/svg';
const SIZE_KEYS = ['sm', 'md', 'lg'];
const PUNCH_GRID = { sm: [3, 4], md: [4, 5], lg: [5, 7] };
const GLYPH_CHARS = '0123456789ABCDEF#%&@';

// ---------- small helpers ----------

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function svg(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key of Object.keys(attrs)) node.setAttribute(key, String(attrs[key]));
  return node;
}

function svgRoot(viewBox, cls) {
  const root = svg('svg', { viewBox, 'shape-rendering': 'crispEdges', focusable: 'false', 'aria-hidden': 'true' });
  if (cls) root.setAttribute('class', cls);
  return root;
}

function setVars(node, vars) {
  for (const key of Object.keys(vars)) node.style.setProperty(key, vars[key]);
}

function hashString(str) {
  let h = 2166136261;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x80000000;
  };
}

// The card image for an object palette: the PALETTES entry with the same frame (and shade, when one matches both), else
// the array card.
function imageForPalette(pal) {
  const frame = String(pal.frame || '').toLowerCase();
  const keyed = Object.values(PALETTES).filter((p) => !Array.isArray(p));
  const shade = String(pal.shade || '').toLowerCase();
  const match = keyed.find((p) => p.frame === frame && p.shade === shade) || keyed.find((p) => p.frame === frame);
  return match ? match.img : cardArt('array');
}

// Turns a palette argument into { frame, shade, ink, img, ... }. Accepts a PALETTES key or an object. Unknown keys fall
// back to array.
export function resolvePalette(palette) {
  if (palette && typeof palette === 'object') {
    return { ...palette, img: palette.img || imageForPalette(palette) };
  }
  return PALETTES[palette] || PALETTES.array;
}

// ---------- captchalogue card (spec §1) ----------

function notchGlyph() {
  const glyph = svgRoot('0 0 16 16', 'syl-kit-notch');
  glyph.append(svg('polygon', { points: '1,1 10,1 10,4 13,4 13,15 1,15' }));
  return glyph;
}

function lockIcon() {
  const lock = svgRoot('0 0 8 10', 'syl-kit-lock');
  lock.append(
    svg('rect', { x: 2, y: 0, width: 4, height: 1 }),
    svg('rect', { x: 1, y: 1, width: 1, height: 3 }),
    svg('rect', { x: 6, y: 1, width: 1, height: 3 }),
    svg('rect', { x: 0, y: 4, width: 8, height: 6 })
  );
  return lock;
}

function punchGrid(sizeKey) {
  const [cols, rows] = PUNCH_GRID[sizeKey] || PUNCH_GRID.md;
  const grid = svgRoot('0 0 100 100', 'syl-kit-punch-grid');
  grid.setAttribute('preserveAspectRatio', 'none');
  const cellW = 100 / cols;
  const cellH = 100 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid.append(svg('rect', {
        x: c * cellW + cellW * 0.25,
        y: r * cellH + cellH * 0.25,
        width: cellW * 0.5,
        height: cellH * 0.5,
        fill: '#ffffff',
        stroke: '#000000',
        'stroke-width': 1,
        'vector-effect': 'non-scaling-stroke'
      }));
    }
  }
  return grid;
}

// Encrypted faces (EncryptionModus.png): short lines of small green code filling the black face. Every line is seeded
// filler code, seeded from the scrambled text so it stays stable; the name is never printed here. Lines per size:
// sm 4, md 5, lg 6; characters per line: sm 6, md 8, lg 10 (each line is nowrap and clipped to the face).
const GLYPH_LINES = { sm: 4, md: 5, lg: 6 };
const GLYPH_WIDTH = { sm: 6, md: 8, lg: 10 };
function glyphLines(scrambled, sizeKey) {
  const wrap = el('span', 'syl-kit-glyphs');
  const key = GLYPH_LINES[sizeKey] ? sizeKey : 'md';
  const rnd = seededRandom(hashString(String(scrambled || 'glyphs')));
  for (let i = 0; i < GLYPH_LINES[key]; i++) {
    let line = '';
    for (let j = 0; j < GLYPH_WIDTH[key]; j++) line += GLYPH_CHARS[Math.floor(rnd() * GLYPH_CHARS.length)];
    wrap.append(el('span', 'syl-kit-glyph-line', line));
  }
  return wrap;
}

// white: a face-down card with the white face and no notch (MemoryModus.png); bare: the white face with no frame
// (example_sylladex deck bar); placeholder: the faint empty-selection card.
const CARD_FLAGS = ['selected', 'dim', 'locked', 'facedown', 'encrypted', 'punched', 'white', 'bare', 'placeholder'];

// The captchalogue card: the card image (cards/card-<palette>.png) filling the box, the face box over its white face
// (pic, initials, name, lock, dot, glyphs, punch grid), and the count x<n> at the count spot. Returns a <button> when
// onClick is a function, else a <div>.
export function captchaCard(opts = {}) {
  const {
    pic, initials, name, palette, band, count = 1, size = 'md', scrambled, dot, onClick
  } = opts;
  const pal = resolvePalette(palette ?? 'array');
  const sizeKey = SIZE_KEYS.includes(size) ? size : 'md';
  const isButton = typeof onClick === 'function';
  const root = el(isButton ? 'button' : 'div', `syl-kit-card syl-kit-size-${sizeKey}`);
  if (isButton) {
    root.type = 'button';
    root.addEventListener('click', onClick);
  }
  if (name) {
    root.title = name;
    if (isButton) root.setAttribute('aria-label', name);
  }

  setVars(root, { '--kit-frame': pal.frame, '--kit-shade': pal.shade, '--kit-ink': pal.ink });
  const isBare = !!(opts.bare || opts.white);
  const bandColour = typeof band === 'string' && band ? band : (pal.band || '');
  if (bandColour) {
    setVars(root, { '--kit-band': bandColour, '--kit-band-ink': pal.bandInk || pal.ink });
    root.classList.add('is-band');
  }
  if (dot) setVars(root, { '--kit-dot': dot });
  for (const flag of CARD_FLAGS) {
    if (opts[flag]) root.classList.add('is-' + flag);
  }
  if (isBare) root.classList.add('is-bare');

  // The card art: the frame PNG, or the bare white face.
  const art = el('img', 'syl-kit-art');
  art.src = isBare ? FACE_ART : pal.img;
  art.alt = '';
  art.draggable = false;
  root.append(art);
  if (bandColour && !isBare) root.append(el('span', 'syl-kit-band'));

  const face = el('span', 'syl-kit-face');
  if (opts.punched) face.append(punchGrid(sizeKey));
  if (opts.facedown) {
    if (!isBare) face.append(notchGlyph());
  } else if (opts.encrypted) {
    face.append(glyphLines(scrambled, sizeKey));
  } else if (!opts.placeholder) {
    if (pic) {
      const img = el('img', 'syl-kit-pic');
      img.src = pic;
      img.alt = '';
      face.append(img);
    } else if (initials) {
      face.append(el('span', 'syl-kit-initials', initials));
    }
    if (name) face.append(el('span', 'syl-kit-name', name));
  }
  if (opts.locked) face.append(lockIcon());
  if (dot) face.append(el('span', 'syl-kit-dot'));
  root.append(face);

  // The count: always on a framed card; on a bare card only when there is more than one.
  if (!isBare || count > 1) root.append(el('span', 'syl-kit-x', `x${count}`));
  return root;
}

// ---------- page frame (spec §2) ----------

// The faint card shown in the selected slot when nothing is selected: the palette's card at 45%, its face empty.
export function placeholderCard(palette) {
  return captchaCard({ placeholder: true, palette, size: 'lg' });
}

// The sylladex page layout: scene (selected slot, detail slot, badge slot), status line, deck bar with the title strip
// and the deck area. The page fills its container; the deck area scrolls. compact: the selected card is md (not lg) and
// the scene is short (about 130px), so the deck area gets the rest of the height.
export function pageFrame({ palette, modusTitle = '', count = 0, capacity = 0, badges = [], compact = false } = {}) {
  const pal = resolvePalette(palette ?? 'array');
  const root = el('div', 'syl-kit-page');
  root.classList.toggle('is-compact', !!compact);
  setVars(root, { '--kit-frame': pal.frame, '--kit-shade': pal.shade, '--kit-ink': pal.ink });
  if (pal.deck) setVars(root, { '--kit-deck': pal.deck });

  const scene = el('div', 'syl-kit-scene');
  const selectedSlot = el('div', 'syl-kit-selected');
  const detailSlot = el('div', 'syl-kit-detail');
  const badgeSlot = el('div', 'syl-kit-badges');
  for (const key of badges) badgeSlot.append(modusBadge(key));
  scene.append(selectedSlot, detailSlot, badgeSlot);

  const statusLine = el('div', 'syl-kit-status');
  statusLine.setAttribute('aria-live', 'polite');

  const deckBar = el('div', 'syl-kit-deckbar');
  const strip = el('div', 'syl-kit-deckstrip');
  strip.append(
    el('span', 'syl-kit-deck-title', `sylladex :: ${modusTitle} modus`),
    el('span', 'syl-kit-deck-count', `${count}/${capacity}`)
  );
  const deckArea = el('div', 'syl-kit-deck' + (pal.deck ? ' syl-kit-deck-grid' : ''));
  deckBar.append(strip, deckArea);

  root.append(scene, statusLine, deckBar);
  return { root, selectedSlot, detailSlot, badgeSlot, statusLine, deckArea };
}

// ---------- fetch modus badges (spec §4) ----------

// The fetch modus badge for one modus key (array, binary, not ... buffer): the modus PNG in a div with role img.
// Stacking several badges is done by pageFrame's badge slot.
export function modusBadge(modusKey) {
  const file = BADGE_FILES[modusKey];
  if (!file) return el('div', 'syl-kit-badge', String(modusKey));
  const root = el('div', `syl-kit-badge syl-kit-badge-${modusKey}`);
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', `fetch modus: ${modusKey}`);
  const img = el('img', 'syl-kit-badge-img');
  img.src = `${ART}modi/${file}`;
  img.alt = '';
  img.draggable = false;
  root.append(img);
  return root;
}

// ---------- pixel button ----------

// A flat pixel button. palette (optional) sets its frame, shade and ink; otherwise it inherits the page's.
export function pixelButton(label, { onClick, disabled = false, palette } = {}) {
  const button = el('button', 'syl-kit-btn', label);
  button.type = 'button';
  if (palette) {
    const pal = resolvePalette(palette);
    setVars(button, { '--kit-frame': pal.frame, '--kit-shade': pal.shade, '--kit-ink': pal.ink });
  }
  if (typeof onClick === 'function') button.addEventListener('click', onClick);
  if (disabled) button.disabled = true;
  return button;
}
