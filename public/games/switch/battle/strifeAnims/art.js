// art.js: the pixel pictures of the strife option animations, drawn from text grids into crisp SVG data URIs (the CSP allows
// images from data:). Each picture is { url, w, h } (w and h in art pixels); a piece shows it scaled up, pixelated.

const cache = new Map();

// rows: strings of palette keys ('.' or a key missing from pal is clear). pal: { key: '#rrggbb' }.
export function pixelArt(rows, pal) {
  const key = `${rows.join('/')}|${JSON.stringify(pal)}`;
  if (cache.has(key)) return cache.get(key);
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      if (!pal[ch]) { x++; continue; }
      let n = 1;
      while (row[x + n] === ch) n++;
      rects += `<rect x='${x}' y='${y}' width='${n}' height='1' fill='${pal[ch]}'/>`;
      x += n;
    }
  });
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${rects}</svg>`;
  const art = { url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, w, h };
  cache.set(key, art);
  return art;
}

// A pixel ring (or a filled disc) n pixels across.
export function ringArt(n, color, { thick = 1, fill = null } = {}) {
  const c = (n - 1) / 2, r = n / 2 - 0.5, rows = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c);
      row += d <= r + 0.35 && d >= r - thick + 0.35 ? 'a' : (fill && d < r - thick + 0.35 ? 'b' : '.');
    }
    rows.push(row);
  }
  return pixelArt(rows, { a: color, b: fill || color });
}

// A targeting reticle n pixels across: corner brackets and a centre cross.
export function reticleArt(n, color) {
  const rows = [];
  const m = Math.floor(n / 2), arm = Math.max(3, Math.floor(n / 4));
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const edgeX = x === 0 || x === n - 1, edgeY = y === 0 || y === n - 1;
      const nearX = x < arm || x >= n - arm, nearY = y < arm || y >= n - arm;
      const corner = (edgeX && nearY) || (edgeY && nearX);
      const cross = (x === m && (Math.abs(y - m) >= 2 && Math.abs(y - m) <= arm)) || (y === m && (Math.abs(x - m) >= 2 && Math.abs(x - m) <= arm));
      row += corner || cross || (x === m && y === m) ? 'a' : '.';
    }
    rows.push(row);
  }
  return pixelArt(rows, { a: color });
}

const K = '#0b0914';

export const ART = {
  // The iron ball of Tyson's ball and chain (ABSTAIN's wind-up).
  ironBall: pixelArt([
    '...kkkk...',
    '.kkggkkkk.',
    '.kgggkkkk.',
    'kkggkkkkkk',
    'kkkkkkkkkk',
    'kkkkkkkknk',
    'kkkkkkknnk',
    '.kkkkknnk.',
    '.kkkkkkkk.',
    '...kkkk...'
  ], { k: '#2a2733', g: '#9b98b6', n: '#4b4760' }),

  // Chloe's animal companion, two running poses (legs out, legs tucked). Faces right.
  beastA: pixelArt([
    '...............kk....',
    '..............kwwk...',
    '..kk.........kwwwwkk.',
    '.kwwk.......kwwwrwwwk',
    'kwwwwkkkkkkkwwwwwwkk.',
    '.kwwwwwwwwwwwwwwwk...',
    '..kwwwwwwwwwwwwwk....',
    '...kwwwwwwwwwwwk.....',
    '...kwwkkkkkkkwwk.....',
    '..kwk.........kwk....',
    '.kwk...........kwk...',
    '.kk.............kk...'
  ], { k: K, w: '#d9d2c3', r: '#e0245e' }),
  beastB: pixelArt([
    '...............kk....',
    '..............kwwk...',
    '..kk.........kwwwwkk.',
    '.kwwk.......kwwwrwwwk',
    'kwwwwkkkkkkkwwwwwwkk.',
    '.kwwwwwwwwwwwwwwwk...',
    '..kwwwwwwwwwwwwwk....',
    '...kwwwwwwwwwwwk.....',
    '....kwwkkkkkwwk......',
    '.....kwk...kwk.......',
    '......kwk.kwk........',
    '.......kk.kk.........'
  ], { k: K, w: '#d9d2c3', r: '#e0245e' }),

  burst: pixelArt([
    '.....r.....',
    '..r..o..r..',
    '...ooyoo...',
    '...oyyyo...',
    'r.oyywyyo.r',
    'rooywwwyoor',
    'r.oyywyyo.r',
    '...oyyyo...',
    '...ooyoo...',
    '..r..o..r..',
    '.....r.....'
  ], { r: '#d32f2f', o: '#ff8a00', y: '#ffe600', w: '#ffffff' }),

  smoke: pixelArt([
    '..ssss..',
    '.ssssss.',
    'sssssssd',
    'sssssssd',
    'ssssssdd',
    '.ssssdd.',
    '..dddd..'
  ], { s: '#8f8ba3', d: '#55516a' }),
  puff: pixelArt([
    '..ss..',
    '.ssss.',
    'ssssss',
    '.ssss.'
  ], { s: '#c9c5d6' }),

  star: pixelArt([
    '...w...',
    '...w...',
    '..wyw..',
    'wwyyyww',
    '..wyw..',
    '...w...',
    '...w...'
  ], { w: '#ffffff', y: '#ffe600' }),
  twinkle: pixelArt([
    '..w..',
    '.www.',
    'wwwww',
    '.www.',
    '..w..'
  ], { w: '#ffffff' }),

  vein: pixelArt([
    '.rr...rr.',
    'rr.....rr',
    'r.......r',
    '.........',
    '.........',
    '.........',
    'r.......r',
    'rr.....rr',
    '.rr...rr.'
  ], { r: '#ff1744' }),

  sweat: pixelArt([
    '..b..',
    '..b..',
    '.bbb.',
    'bbwbb',
    'bwbbb',
    'bbbbb',
    '.bbb.'
  ], { b: '#7fc8ff', w: '#ffffff' }),

  flame: pixelArt([
    '..y..',
    '..y..',
    '.yoy.',
    '.yoy.',
    'yoroy',
    'yoroy',
    'orrro',
    '.rrr.',
    '..r..'
  ], { y: '#ffe600', o: '#ff8a00', r: '#d32f2f' }),

  zig: pixelArt([
    'y...y...y...',
    'yy.yyy.yyy.y',
    '.yyy.yyy.yyy',
    '..y...y...y.'
  ], { y: '#ffe600' }),

  hand: pixelArt([
    '.....kkkkkkkk.',
    '....kwwwwwwwwk',
    'kkkkwwwkkkkkk.',
    'kwwwwwwk......',
    'kwwwwwwk......',
    'kwwwwwwk......',
    '.kkkkkk.......'
  ], { k: K, w: '#ffffff' }),

  plus: pixelArt([
    '.kkk.',
    'kkgkk',
    'kgggk',
    'kkgkk',
    '.kkk.'
  ], { k: '#0d4d1c', g: '#69f0ae' }),

  crack: pixelArt([
    '...k......',
    '....k.....',
    '...k.k....',
    '..k...k...',
    '.k.....kk.',
    'k........k'
  ], { k: '#16131f' }),

  drop: pixelArt([
    '.g.',
    'ggg',
    'gpg',
    '.g.'
  ], { g: '#9ccc3c', p: '#7b1fa2' }),

  skull: pixelArt([
    '.ggggg.',
    'ggggggg',
    'gkggkgg',
    'ggggggg',
    '.g.g.g.'
  ], { g: '#b5e655', k: '#2b1d3a' }),

  diamond: pixelArt([
    '...g...',
    '..ggg..',
    '.ggwgg.',
    'ggwwwgg',
    '.ggwgg.',
    '..ggg..',
    '...g...'
  ], { g: '#00e676', w: '#ffffff' }),

  bubble: pixelArt([
    '.ww.',
    'w..w',
    'w..w',
    '.ww.'
  ], { w: '#ffffff' }),

  swirl: pixelArt([
    '..www..',
    '.w...w.',
    'w..w..w',
    'w.w.w.w',
    'w..ww.w',
    '.w....w',
    '..wwww.'
  ], { w: '#ffe600' })
};

// A potion bottle with its liquid in `liquid`.
export const potionArt = (liquid) => pixelArt([
  '...kkk...',
  '...kck...',
  '..kkkkk..',
  '...kgk...',
  '...kgk...',
  '..kgggk..',
  '.kgllllk.',
  'kgllllllk',
  'khllllllk',
  'khllllllk',
  'klllllllk',
  '.kkkkkkk.'
], { k: K, c: '#a0703c', g: '#d7f0ff', l: liquid, h: '#ffffff' });
