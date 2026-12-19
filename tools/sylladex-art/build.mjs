// Builds the gate fetch-modus art (modi/<Gate>Modus.png), the plain binary modus card (modi/BinaryModus.png) and the
// captchalogue cards (cards/card-<gate>.png) from the canon array art.
// Run from the repo root:  node tools/sylladex-art/build.mjs [--sheet <out.png>]
// See tools/sylladex-art/README.md.
import sharp from 'sharp';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SYL = path.join(ROOT, 'public/games/switch/images/sylladex');

// Canon colours (exact; checked by sampling the PNGs).
const CANON = { face: [0x06, 0xb6, 0xff], shade: [0x11, 0x93, 0xd6], grey: [0xa2, 0xa2, 0xa2], white: [255, 255, 255] };
// Canon array: x-height rows 331..351 (21 px), baseline row 351, stroke 4 px (measured in ArrayModus.png).
const BASE_ROW = 351;
const BAND = { top: 320, bottom: 366, left: 8, right: 282 }; // grey band under the face (rows/cols that may hold text)

// Section 1 colour table of MODUS_SPEC: frame / shade / ink.
const GATES = [
  { key: 'not',    name: 'Not',    word: 'not',    label: 'NOT',    frame: '#0f8b8d', shade: '#0a5c5e', ink: '#ffffff', symbol: 'not' },
  { key: 'and',    name: 'And',    word: 'and',    label: 'AND',    frame: '#e0607a', shade: '#a8435a', ink: '#ffffff', symbol: 'and' },
  { key: 'or',     name: 'Or',     word: 'or',     label: 'OR',     frame: '#f0aa38', shade: '#b47a22', ink: '#ffffff', symbol: 'or' },
  { key: 'nor',    name: 'Nor',    word: 'nor',    label: 'NOR',    frame: '#8a6cb4', shade: '#5f4a80', ink: '#ffffff', symbol: 'nor' },
  { key: 'xor',    name: 'Xor',    word: 'xor',    label: 'XOR',    frame: '#ff1f5a', shade: '#a80f3c', ink: '#ffffff', symbol: 'xor' },
  { key: 'xnor',   name: 'Xnor',   word: 'xnor',   label: 'XNOR',   frame: '#5878c2', shade: '#3c548a', ink: '#ffffff', symbol: 'xnor' },
  { key: 'nand',   name: 'Nand',   word: 'nand',   label: 'NAND',   frame: '#e6d79a', shade: '#a8995c', ink: '#3d3415', symbol: 'nand' },
  { key: 'buffer', name: 'Buffer', word: 'buffer', label: 'BUFFER', frame: '#8ea38a', shade: '#5f725c', ink: '#ffffff', symbol: 'buffer' },
];
// The plain binary modus card every character also carries (array + binary + gate): green, the seed bits 1010 / 0101.
const BINARY = { key: 'binary', name: 'Binary', word: 'binary', label: 'BINARY', frame: '#39b54a', shade: '#267a32', ink: '#ffffff', symbol: 'bits' };

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const hexOf = (rgb) => rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

async function readRaw(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: Buffer.from(data), w: info.width, h: info.height };
}
async function writePng(img, file) {
  await sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } }).png().toFile(file);
}
const pxAt = (img, x, y) => {
  const i = (y * img.w + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
};
const setPx = (img, x, y, rgb) => {
  const i = (y * img.w + x) * 4;
  img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255;
};

// ---------- WCAG contrast and the band text colour ----------
function relLum(rgb) {
  const c = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const la = relLum(a), lb = relLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// Band text colour: the higher of frame / shade against the band grey; if both are under 2.0, the shade darkened 25%.
function bandText(g) {
  const frame = hexToRgb(g.frame), shade = hexToRgb(g.shade);
  const cf = contrast(frame, CANON.grey), cs = contrast(shade, CANON.grey);
  let rgb, why;
  if (Math.max(cf, cs) >= 2) {
    rgb = cf >= cs ? frame : shade;
    why = cf >= cs ? 'frame' : 'shade';
  } else {
    rgb = shade.map((v) => v * 0.75);
    why = 'shade darkened 25%';
  }
  return { rgb, hex: rgbToHex(rgb), ratio: contrast(rgb, CANON.grey), why, cf, cs };
}

// ---------- the lowercase pixel font ----------
// A glyph is { rows: string[] ('#' = ink), base: index of the baseline row }. Rows above the baseline are the ascender
// and x-height; the x-height is 21 rows, the same as the canon band words (array, recipe).
// Canon letters are cut from the canon band words at native size; the rest are drawn on the canon grid:
// 4 px per cell across, and x-height rows 4,4,5,4,4 px tall (as the canon letters are), 4 px per ascender row.
const X_ROWS = [4, 4, 5, 4, 4];
const ASC_ROW = 4; // one 4 px row above the x-height for b d f t (keeps 'buffer' and 'not' inside the band)

function fromCells(asc, xh) {
  const rows = [];
  for (const a of asc) for (let k = 0; k < ASC_ROW; k++) rows.push(expand(a));
  xh.forEach((line, i) => { for (let k = 0; k < X_ROWS[i]; k++) rows.push(expand(line)); });
  return { rows, base: asc.length * ASC_ROW + 20 };
}
function expand(line) {
  let s = '';
  for (const ch of line) s += (ch === '#' ? '####' : '....');
  return s;
}

// Hand-drawn letters the canon band words do not contain (b d f n o t u x and +).
const HAND = {
  b: fromCells(['#....'], ['####.', '#...#', '#...#', '#...#', '####.']),
  d: fromCells(['....#'], ['.####', '#...#', '#...#', '#...#', '.####']),
  f: fromCells(['...##'], ['####.', '.#...', '.#...', '.#...', '.#...']),
  t: fromCells(['..#..'], ['#####', '..#..', '..#..', '..#..', '..##.']),
  r: fromCells([], ['####.', '#...#', '#....', '#....', '#....']),
  n: fromCells([], ['####.', '#...#', '#...#', '#...#', '#...#']),
  o: fromCells([], ['.###.', '#...#', '#...#', '#...#', '.###.']),
  u: fromCells([], ['#...#', '#...#', '#...#', '#...#', '.###.']),
  x: fromCells([], ['#...#', '.#.#.', '..#..', '.#.#.', '#...#']),
  '+': fromCells([], ['.....', '..#..', '#####', '..#..', '.....']),
};

// Canon letters, cut from the band words (box = x range of one letter, base = baseline row, asc/desc = extra rows).
// array (ArrayModus.png, face #06b6ff): a r y.  recipe (RecipeModus.png, face #ff0000): r e c i p e.
const CANON_CUTS = [
  { file: 'modi/ArrayModus.png', face: CANON.face, ch: 'a', x0: 87, x1: 108, base: 351, asc: 0, desc: 0 },
  { file: 'modi/ArrayModus.png', face: CANON.face, ch: 'y', x0: 174, x1: 199, base: 351, asc: 0, desc: 9 },
  { file: 'modi/RecipeModus.png', face: [0xff, 0, 0], ch: 'e', x0: 97, x1: 116, base: 357, asc: 0, desc: 0 },
  { file: 'modi/RecipeModus.png', face: [0xff, 0, 0], ch: 'c', x0: 121, x1: 141, base: 357, asc: 0, desc: 0 },
  { file: 'modi/RecipeModus.png', face: [0xff, 0, 0], ch: 'i', x0: 150, x1: 161, base: 357, asc: 12, desc: 0 },
  { file: 'modi/RecipeModus.png', face: [0xff, 0, 0], ch: 'p', x0: 170, x1: 190, base: 357, asc: 0, desc: 8 },
];

async function loadFont() {
  const font = { ...HAND };
  const cache = {};
  for (const cut of CANON_CUTS) {
    if (!cache[cut.file]) cache[cut.file] = await readRaw(path.join(SYL, cut.file));
    const img = cache[cut.file];
    const top = cut.base - 20 - cut.asc, bottom = cut.base + cut.desc;
    const rows = [];
    for (let y = top; y <= bottom; y++) {
      let s = '';
      for (let x = cut.x0; x <= cut.x1; x++) {
        const p = pxAt(img, x, y);
        s += (p[3] === 255 && same(p, cut.face)) ? '#' : '.';
      }
      rows.push(s);
    }
    font[cut.ch] = { rows, base: cut.base - top };
  }
  return font;
}

// Scale a glyph by f (1, 0.5, 0.75 ...) with nearest sampling, keeping the baseline.
function scaleGlyph(g, f) {
  if (f === 1) return g;
  const H = g.rows.length, W = g.rows[0].length;
  const oh = Math.max(1, Math.round(H * f)), ow = Math.max(1, Math.round(W * f));
  const rows = [];
  for (let j = 0; j < oh; j++) {
    const sy = Math.min(H - 1, Math.floor((j + 0.5) / f));
    let s = '';
    for (let i = 0; i < ow; i++) s += g.rows[sy][Math.min(W - 1, Math.floor((i + 0.5) / f))];
    rows.push(s);
  }
  return { rows, base: Math.min(oh - 1, Math.floor((g.base + 0.5) * f)) };
}

// A word as one bitmap with its baseline on row `base`, letters `gap` px apart.
function layoutWord(font, text, f) {
  const gap = Math.max(1, Math.round(4 * f));
  const gl = [...text].map((ch) => {
    if (ch === ' ') return null;
    const g = font[ch];
    if (!g) throw new Error('no glyph for ' + JSON.stringify(ch));
    return scaleGlyph(g, f);
  });
  const above = Math.max(...gl.filter(Boolean).map((g) => g.base));
  const below = Math.max(...gl.filter(Boolean).map((g) => g.rows.length - 1 - g.base));
  const H = above + below + 1;
  let W = 0;
  const pieces = [];
  for (const g of gl) {
    if (!g) { W += gap * 3; continue; }
    pieces.push({ g, x: W, y: above - g.base });
    W += g.rows[0].length + gap;
  }
  W -= gap;
  const grid = Array.from({ length: H }, () => Array(W).fill(false));
  for (const { g, x, y } of pieces) {
    g.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '#') grid[y + r][x + c] = true; });
  }
  return { grid, W, H, base: above };
}

// Several laid-out pieces side by side on one shared baseline, `gap` px apart.
function joinLine(parts, gap) {
  const above = Math.max(...parts.map((p) => p.base));
  const below = Math.max(...parts.map((p) => p.H - 1 - p.base));
  const H = above + below + 1;
  const W = parts.reduce((a, p) => a + p.W, 0) + gap * (parts.length - 1);
  const grid = Array.from({ length: H }, () => Array(W).fill(false));
  let x = 0;
  for (const p of parts) {
    const y = above - p.base;
    for (let r = 0; r < p.H; r++) for (let c = 0; c < p.W; c++) if (p.grid[r][c]) grid[y + r][x + c] = true;
    x += p.W + gap;
  }
  return { grid, W, H, base: above };
}

// Draw a laid-out word with its baseline on row `baseY`, centred in the band. Throws if any ink leaves the band.
function drawWord(img, word, baseY, rgb) {
  const x0 = Math.round((img.w - word.W) / 2);
  const y0 = baseY - word.base;
  if (y0 < BAND.top || y0 + word.H - 1 > BAND.bottom || x0 < BAND.left || x0 + word.W - 1 > BAND.right) {
    return false;
  }
  for (let r = 0; r < word.H; r++) for (let c = 0; c < word.W; c++) if (word.grid[r][c]) setPx(img, x0 + c, y0 + r, rgb);
  return { top: y0, bottom: y0 + word.H - 1 };
}

// ---------- gate symbol: vector shapes on a cell grid (cell = 4 px) ----------
const COLS = 44, ROWS = 28, CELL = 4;
const TOP = 5, BOT = 23, MID = 14, L = 12, TIP = 30, BUB_X = TIP + 4.2, BUB_OUT = 4.2, BUB_IN = 2.2;
const STROKE = 1.0; // half-width in cells: lines are about 2 cells (8 px) thick

function quad(p0, c, p1, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  return pts;
}
function arc(cx, cy, r, a0, a1, n = 60) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
const bodyAnd = () => [
  [[L, TOP], [L, BOT]],
  [[L, TOP], [21, TOP]],
  [[L, BOT], [21, BOT]],
  arc(21, MID, 9, -Math.PI / 2, Math.PI / 2),
];
const bodyOr = (back2) => {
  const lines = [
    quad([L, TOP], [24, TOP], [TIP, MID]),
    quad([TIP, MID], [24, BOT], [L, BOT]),
    quad([L, BOT], [16, MID], [L, TOP]),
  ];
  if (back2) lines.push(quad([7, TOP], [11, MID], [7, BOT]));
  return lines;
};
const bodyTri = () => [[[L, TOP], [L, BOT], [TIP, MID], [L, TOP]]];

// Each gate: polylines (in cell coordinates) and bubble rings [cx, cy].
const SHAPES = {
  not:    { lines: [...bodyTri(), [[0, MID], [L, MID]], [[BUB_X + BUB_OUT, MID], [COLS - 1, MID]]], rings: [[BUB_X, MID]] },
  buffer: { lines: [...bodyTri(), [[0, MID], [L, MID]], [[TIP, MID], [COLS - 1, MID]]], rings: [] },
  and:    { lines: [...bodyAnd(), [[0, MID - 5], [L, MID - 5]], [[0, MID + 5], [L, MID + 5]], [[TIP, MID], [COLS - 1, MID]]], rings: [] },
  nand:   { lines: [...bodyAnd(), [[0, MID - 5], [L, MID - 5]], [[0, MID + 5], [L, MID + 5]], [[BUB_X + BUB_OUT, MID], [COLS - 1, MID]]], rings: [[BUB_X, MID]] },
  or:     { lines: [...bodyOr(false), [[0, MID - 5], [13.5, MID - 5]], [[0, MID + 5], [13.5, MID + 5]], [[TIP, MID], [COLS - 1, MID]]], rings: [] },
  nor:    { lines: [...bodyOr(false), [[0, MID - 5], [13.5, MID - 5]], [[0, MID + 5], [13.5, MID + 5]], [[BUB_X + BUB_OUT, MID], [COLS - 1, MID]]], rings: [[BUB_X, MID]] },
  xor:    { lines: [...bodyOr(true), [[0, MID - 5], [13.5, MID - 5]], [[0, MID + 5], [13.5, MID + 5]], [[TIP, MID], [COLS - 1, MID]]], rings: [] },
  xnor:   { lines: [...bodyOr(true), [[0, MID - 5], [13.5, MID - 5]], [[0, MID + 5], [13.5, MID + 5]], [[BUB_X + BUB_OUT, MID], [COLS - 1, MID]]], rings: [[BUB_X, MID]] },
};

// The binary card's icon: "1010" over "0101" in 7 x 11 cell digits (2-cell strokes), centred in the 44 x 28 grid.
const DIGITS = {
  0: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  1: ['...##..', '..###..', '.####..', '...##..', '...##..', '...##..', '...##..', '...##..', '...##..', '...##..', '.######'],
};
function bitCells() {
  const on = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const rows = ['1010', '0101'];
  const dw = 7, dh = 11, gx = 3, gy = 4;
  const w = rows[0].length * dw + (rows[0].length - 1) * gx;
  const x0 = Math.floor((COLS - w) / 2), y0 = Math.floor((ROWS - (dh * 2 + gy)) / 2);
  rows.forEach((line, ri) => [...line].forEach((d, di) => {
    DIGITS[d].forEach((row, r) => { for (let c = 0; c < dw; c++) if (row[c] === '#') on[y0 + ri * (dh + gy) + r][x0 + di * (dw + gx) + c] = true; });
  }));
  return on;
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}

function gateCells(symbol) {
  const sh = SHAPES[symbol];
  const segs = [];
  for (const pl of sh.lines) for (let i = 0; i + 1 < pl.length; i++) segs.push([pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1]]);
  const on = [];
  for (let r = 0; r < ROWS; r++) {
    on[r] = [];
    for (let c = 0; c < COLS; c++) {
      const px = c + 0.5, py = r + 0.5;
      let hit = false;
      for (const s of segs) {
        if (distToSeg(px, py, s[0], s[1], s[2], s[3]) <= STROKE) { hit = true; break; }
      }
      if (!hit) {
        for (const [cx, cy] of sh.rings) {
          const d = Math.hypot(px - cx, py - cy);
          if (d >= BUB_IN && d <= BUB_OUT) { hit = true; break; }
        }
      }
      on[r][c] = hit;
    }
  }
  return on;
}

// ---------- modus card ----------
function buildModus(src, g, font, log) {
  const img = { data: Buffer.from(src.data), w: src.w, h: src.h };
  const frame = hexToRgb(g.frame), shade = hexToRgb(g.shade);
  const text = bandText(g);
  log.push(`${g.key.padEnd(7)} band text ${text.hex} (${text.why}) ratio ${text.ratio.toFixed(2)} on #a2a2a2 [frame ${contrast(frame, CANON.grey).toFixed(2)}, shade ${contrast(shade, CANON.grey).toFixed(2)}]`);
  const fill = (x0, y0, x1, y1, pick) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const r = pick(pxAt(img, x, y));
      if (r) setPx(img, x, y, r);
    }
  };
  // 1. erase the array icon: white page glyphs become the face colour
  fill(110, 118, 180, 280, (p) => (same(p, CANON.white) ? CANON.face : null));
  // 2. erase the word "array" with the backing grey (the stray a6a6a6 pixel included)
  fill(70, 326, 208, 364, (p) => (p[3] === 255 && !same(p, CANON.grey) && p[0] !== 0xbe ? CANON.grey : null));
  // 3. recolour the canon palette: face -> frame (the "fetch modus" text, above row 46, -> band text colour), shade -> shade
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const p = pxAt(img, x, y);
    if (p[3] === 0) continue;
    if (same(p, CANON.face)) setPx(img, x, y, y < 46 ? text.rgb : frame);
    else if (same(p, CANON.shade)) setPx(img, x, y, shade);
  }
  // 4. the gate symbol, white, centred on the face
  const cells = g.symbol === 'bits' ? bitCells() : gateCells(g.symbol);
  const ox = 50, oy = 122; // 44 x 28 cells of 4 px
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!cells[r][c]) continue;
    for (let dy = 0; dy < CELL; dy++) for (let dx = 0; dx < CELL; dx++) setPx(img, ox + c * CELL + dx, oy + r * CELL + dy, CANON.white);
  }
  // 5. the modus word (the gate, or "binary") at canon size on the canon baseline (row 351), centred in the band.
  // It drops to 0.75 only if it does not fit.
  // A word with a tall letter (the i of "binary") sits on recipe's canon baseline (row 357) instead.
  let line = null;
  for (const f of [1, 0.75]) {
    for (const base of [BASE_ROW, 357]) {
      const cand = layoutWord(font, g.word, f);
      const x0 = Math.round((img.w - cand.W) / 2), y0 = base - cand.base;
      if (y0 >= BAND.top && y0 + cand.H - 1 <= BAND.bottom && x0 >= BAND.left && x0 + cand.W - 1 <= BAND.right) {
        line = { cand, f, base };
        break;
      }
    }
    if (line) break;
  }
  if (!line) throw new Error(`${g.key}: band text does not fit`);
  drawWord(img, line.cand, line.base, text.rgb);
  log.push(`${g.key.padEnd(7)} word "${g.word}" at ${line.f === 1 ? 'canon size' : 'scale ' + line.f}`);
  return img;
}

// ---------- captchalogue card: recolour the array card ----------
function buildCard(src, g) {
  const img = { data: Buffer.from(src.data), w: src.w, h: src.h };
  const frame = hexToRgb(g.frame), shade = hexToRgb(g.shade);
  const unknown = new Map();
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const p = pxAt(img, x, y);
    if (p[3] === 0) continue;
    if (same(p, CANON.face)) setPx(img, x, y, frame);
    else if (same(p, CANON.shade)) setPx(img, x, y, shade);
    else if (!(p[0] === p[1] && p[1] === p[2])) unknown.set(hexOf(p), (unknown.get(hexOf(p)) || 0) + 1);
  }
  if (unknown.size) throw new Error('unmapped card colours: ' + JSON.stringify([...unknown]));
  return img;
}

// ---------- contact sheet ----------
async function sheet(out, modi, cards) {
  const W = 2400, pad = 24;
  const n = modi.length;
  const colW = Math.floor((W - pad * (n + 1)) / n);
  const modiH = Math.round(376 * colW / 296), cardH = Math.round(412 * colW / 325);
  const H = pad + modiH + pad + cardH + pad;
  const comps = [];
  for (let i = 0; i < n; i++) {
    comps.push({ input: await sharp(modi[i]).resize(colW, modiH).png().toBuffer(), left: pad + i * (colW + pad), top: pad });
    if (cards[i]) comps.push({ input: await sharp(cards[i]).resize(colW, cardH).png().toBuffer(), left: pad + i * (colW + pad), top: pad + modiH + pad });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 236, g: 236, b: 236, alpha: 1 } } })
    .composite(comps).png().toFile(out);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
const args = process.argv.slice(2);
const sheetIdx = args.indexOf('--sheet');
const sheetOut = sheetIdx >= 0 ? args[sheetIdx + 1] : null;

const arrayModus = await readRaw(path.join(SYL, 'modi/ArrayModus.png'));
const arrayCard = await readRaw(path.join(SYL, 'cards/card-array.png'));
if (arrayModus.w !== 296 || arrayModus.h !== 376 || arrayCard.w !== 325 || arrayCard.h !== 412) throw new Error('unexpected canon sizes');
const font = await loadFont();

const log = [];
const modiFiles = [], cardFiles = [];
for (const g of GATES) {
  const m = buildModus(arrayModus, g, font, log);
  const mf = path.join(SYL, `modi/${g.name}Modus.png`);
  await writePng(m, mf);
  modiFiles.push(mf);
  const c = buildCard(arrayCard, g);
  const cf = path.join(SYL, `cards/card-${g.key}.png`);
  await writePng(c, cf);
  cardFiles.push(cf);
  console.log('wrote', path.relative(ROOT, mf), path.relative(ROOT, cf));
}
const bm = buildModus(arrayModus, BINARY, font, log);
const bmf = path.join(SYL, 'modi/BinaryModus.png');
await writePng(bm, bmf);
modiFiles.unshift(bmf);
cardFiles.unshift(null);
console.log('wrote', path.relative(ROOT, bmf));
console.log(log.join('\n'));
if (sheetOut) {
  await sheet(sheetOut, modiFiles, cardFiles);
  console.log('wrote sheet', sheetOut);
}
}

export { loadFont, layoutWord, joinLine, scaleGlyph, BASE_ROW, BAND, CANON, GATES, BINARY, bandText, buildModus };
