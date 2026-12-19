// bitmapFont.js: BitmapFontRenderer, the pixel text renderer for the canvas (classic script).
// The letters are a hand-made pixel font in the style of the strife option art (images/battleUI/strife_options/*.png):
// 8 units tall, 2-unit stems, 1-unit serifs and flags. Letters that appear in that art (A B C D E F G I J L N O P R S T U V Y Z
// and ">") are copied from it at one unit per 3 art pixels; H K M Q W X, the digits and the punctuation are drawn to match.
// A unit is 1 canvas pixel at font size 14 (the battle log and the fraymotif names) and grows with bigger sizes.
// Text is upper-cased; a character with no glyph draws as a space.

const BITMAP_GLYPHS = {
  A: ['.#####...', '...###...', '..##.##..', '..##.##..', '..##.##..', '.#######.', '.##...##.', '####.####'],
  B: ['######.', '.##..##', '.##..##', '.#####.', '.##..##', '.##..##', '.##..##', '######.'],
  C: ['..####', '.##..#', '##...#', '##....', '##....', '##....', '.##..#', '..###.'],
  D: ['#####..', '.##.##.', '.##..##', '.##..##', '.##..##', '.##..##', '.##.##.', '#####..'],
  E: ['#######', '.##...#', '.##.#.#', '.####..', '.##.#..', '.##...#', '.##...#', '#######'],
  F: ['#######', '.##...#', '.##.#.#', '.####..', '.##.#..', '.##....', '.##....', '####...'],
  G: ['.#####.', '##...#.', '##...#.', '##.....', '##.####', '##..##.', '##..##.', '.####..'],
  H: ['####.####', '.##...##.', '.##...##.', '.#######.', '.##...##.', '.##...##.', '.##...##.', '####.####'],
  I: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  J: ['..#####', '....##.', '....##.', '....##.', '##..##.', '##..##.', '##..##.', '.####..'],
  K: ['####.###', '.##..##.', '.##.##..', '.####...', '.##.##..', '.##..##.', '.##..##.', '####..##'],
  L: ['####...', '.##....', '.##....', '.##....', '.##....', '.##...#', '.##...#', '#######'],
  M: ['###...###', '.###.###.', '.##.#.##.', '.##.#.##.', '.##...##.', '.##...##.', '.##...##.', '####.####'],
  N: ['###.####', '.###.##.', '.###.##.', '.###.##.', '.##.###.', '.##.###.', '.##.###.', '###..###'],
  O: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  P: ['######.', '.##..##', '.##..##', '.##..##', '.#####.', '.##....', '.##....', '####...'],
  Q: ['.####..', '##..##.', '##..##.', '##..##.', '##..##.', '##.###.', '##..##.', '.###.##'],
  R: ['######..', '.##..##.', '.##..##.', '.##..##.', '.#####..', '.##.##..', '.##..##.', '####..##'],
  S: ['.####.', '##..##', '##....', '.###..', '..###.', '....##', '##..##', '.####.'],
  T: ['######', '#.##.#', '#.##.#', '..##..', '..##..', '..##..', '..##..', '.####.'],
  U: ['###..###', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '..####..'],
  V: ['###..###', '.##..##.', '.##..##.', '..##.##.', '..##.##.', '...###..', '...###..', '...###..'],
  W: ['###...###', '.##...##.', '.##...##.', '.##.#.##.', '.##.#.##.', '.#######.', '.###.###.', '.##...##.'],
  X: ['###..###', '.##..##.', '..####..', '...##...', '..####..', '.##..##.', '.##..##.', '###..###'],
  Y: ['###..###', '.##..##.', '.##..##.', '..##.##.', '...###..', '...###..', '...###..', '..#####.'],
  Z: ['#######', '#....##', '....##.', '...##..', '..##...', '.##....', '##....#', '#######'],
  0: ['.####.', '##..##', '##.###', '##.###', '###.##', '###.##', '##..##', '.####.'],
  1: ['..##..', '####..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  2: ['.####.', '##..##', '....##', '...##.', '..##..', '.##...', '##...#', '######'],
  3: ['.####.', '##..##', '....##', '..###.', '....##', '....##', '##..##', '.####.'],
  4: ['...###.', '..####.', '.##.##.', '##..##.', '#######', '....##.', '....##.', '...####'],
  5: ['######', '##....', '##....', '#####.', '....##', '....##', '##..##', '.####.'],
  6: ['..###.', '.##...', '##....', '#####.', '##..##', '##..##', '##..##', '.####.'],
  7: ['######', '#...##', '....##', '...##.', '..##..', '..##..', '..##..', '.####.'],
  8: ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '.####.'],
  9: ['.####.', '##..##', '##..##', '##..##', '.#####', '....##', '...##.', '.###..'],
  '!': ['##', '##', '##', '##', '##', '..', '##', '##'],
  '?': ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..', '..##..'],
  '.': ['..', '..', '..', '..', '..', '..', '##', '##'],
  ',': ['..', '..', '..', '..', '..', '##', '##', '#.'],
  ':': ['..', '..', '##', '##', '..', '..', '##', '##'],
  ';': ['..', '..', '##', '##', '..', '##', '##', '#.'],
  "'": ['##', '##', '#.', '..', '..', '..', '..', '..'],
  '"': ['##.##', '##.##', '#..#.', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....', '.....'],
  '+': ['......', '..##..', '..##..', '######', '..##..', '..##..', '......', '......'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....', '.....'],
  '(': ['..##', '.##.', '##..', '##..', '##..', '##..', '.##.', '..##'],
  ')': ['##..', '.##.', '..##', '..##', '..##', '..##', '.##.', '##..'],
  '/': ['....##', '...##.', '...##.', '..##..', '..##..', '.##...', '.##...', '##....'],
  '%': ['##...#', '##..##', '...##.', '..##..', '.##...', '##..##', '#...##', '......'],
  '&': ['.###..', '##.##.', '##.##.', '.###..', '###.##', '##.##.', '##..##', '.###.#'],
  '#': ['.##.##.', '.##.##.', '#######', '.##.##.', '#######', '.##.##.', '.##.##.', '.......'],
  '>': ['........', '##......', '..##....', '....##..', '......##', '....##..', '..##....', '##......'],
  '<': ['........', '......##', '....##..', '..##....', '##......', '..##....', '....##..', '......##'],
  ' ': ['...', '...', '...', '...', '...', '...', '...', '...']
};
const BITMAP_GLYPH_ROWS = 8;
const BITMAP_PAD_TOP = 2;    // units of empty space above each glyph
const BITMAP_PAD_BOTTOM = 2; // and below it (line spacing in the battle log)
const BITMAP_LETTER_GAP = 1; // units between letters

class BitmapFontRenderer {
  // config.baseFontSize sets the unit (see unitFor); config.scale is the default CSS scale of renderText's canvas. Other
  // options of the old Courier-based renderer (fontFamily, opacityThreshold, ...) are accepted and ignored.
  constructor(config = {}) {
    this.config = {
      baseFontSize: config.baseFontSize || 14,
      scale: config.scale || 1
    };
    this.fontCache = {};
  }

  clearCache() {
    this.fontCache = {};
  }

  // Canvas pixels per font unit: 1 up to font size 20, then one more per 14.
  unitFor(fontSize) {
    return Math.max(1, Math.round(fontSize / 14));
  }

  // One white canvas per character (its width includes the gap after it). `dilate` draws the strokes one unit bolder.
  generateBitmapFont(dilate = false, customFontSize = null) {
    const unit = this.unitFor(customFontSize || this.config.baseFontSize);
    const cacheKey = `${unit}_${dilate ? 'bold' : 'normal'}`;
    if (this.fontCache[cacheKey]) return this.fontCache[cacheKey];

    const height = (BITMAP_PAD_TOP + BITMAP_GLYPH_ROWS + BITMAP_PAD_BOTTOM) * unit;
    const cache = {};
    for (const [char, rows] of Object.entries(BITMAP_GLYPHS)) {
      const glyphWidth = rows[0].length + (dilate ? 1 : 0);
      const canvas = document.createElement('canvas');
      canvas.width = (glyphWidth + BITMAP_LETTER_GAP) * unit;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] !== '#') continue;
          ctx.fillRect(x * unit, (BITMAP_PAD_TOP + y) * unit, (dilate ? 2 : 1) * unit, unit);
        }
      });
      cache[char] = canvas;
    }
    this.fontCache[cacheKey] = cache;
    return cache;
  }

  // Draws text in `color` (optional background, optional shadow offset by shadowOffset pixels) and returns a canvas whose
  // CSS size is its pixel size times `scale` (config.scale when null).
  renderText(text, color = '#fff', bgColor = null, shadowColor = null, shadowOffset = 1, scale = null, dilate = false, customFontSize = null) {
    const bitmapFont = this.generateBitmapFont(dilate, customFontSize);
    const space = bitmapFont[' '];

    let totalWidth = 0;
    const charData = [];
    String(text).toUpperCase().split('').forEach((char) => {
      const charCanvas = bitmapFont[char] || space;
      charData.push({ canvas: charCanvas, x: totalWidth });
      totalWidth += charCanvas.width;
    });

    const offset = shadowColor ? shadowOffset : 0;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, totalWidth + offset);
    canvas.height = space.height + offset;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Each glyph is tinted on a scratch canvas (fill the colour, keep it only where the white glyph is).
    const tint = (charCanvas, fill) => {
      const temp = document.createElement('canvas');
      temp.width = charCanvas.width;
      temp.height = charCanvas.height;
      const tctx = temp.getContext('2d');
      tctx.fillStyle = fill;
      tctx.fillRect(0, 0, temp.width, temp.height);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(charCanvas, 0, 0);
      return temp;
    };
    charData.forEach(({ canvas: charCanvas, x }) => {
      if (shadowColor) ctx.drawImage(tint(charCanvas, shadowColor), x + shadowOffset, shadowOffset);
      ctx.drawImage(tint(charCanvas, color), x, 0);
    });

    const finalScale = scale !== null ? scale : this.config.scale;
    canvas.style.cssText = `
      image-rendering: pixelated;
      image-rendering: -moz-crisp-edges;
      image-rendering: crisp-edges;
      width: ${canvas.width * finalScale}px;
      height: ${canvas.height * finalScale}px;
      transform-origin: top left;
    `;

    return canvas;
  }
}
