// mapArtUtil.js: shared helpers for the hand-drawn Derse floor art (1F and 2F). See docs/game-switch-map-renderer.md.
// Classic script, loaded before the other mapArt*.js files. Declares the DerseArt host object that those files extend.
const DerseArt = {};

const ArtUtil = {
  // Deterministic 0..1 noise from two integers and a salt. Never use Math.random for art.
  hash(a, b, s = 0) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  },

  // Blend a #rrggbb colour toward white (amt > 0) or black (amt < 0). Cached.
  _mix: new Map(),
  mix(hex, amt) {
    const key = hex + amt;
    let out = this._mix.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
    out = `rgb(${ch[0]},${ch[1]},${ch[2]})`;
    this._mix.set(key, out);
    return out;
  },

  // Pixel motifs: '#' pixels are filled.
  CRESCENT: ['..####..', '.###....', '###.....', '###.....', '###.....', '###.....', '.###....', '..####..'],
  STAR: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  stamp(g, rows, x, y, color, scale = 1) {
    g.fillStyle = color;
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i * scale, y + j * scale, scale, scale);
    });
  },

  // Half-widths per row of an arched opening: a round cap of radius `half`, then straight sides.
  archRows(half, height) {
    const rows = [];
    for (let j = 0; j < height; j++) {
      if (j >= half) rows.push(half);
      else rows.push(Math.max(1, Math.round(Math.sqrt(half * half - (half - j - 0.5) ** 2))));
    }
    return rows;
  },

  // Soft round light, rendered once per colour and size, then scaled with drawImage.
  _lights: new Map(),
  lightSprite(rgb, size = 128) {
    const key = rgb + size;
    let cv = this._lights.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.35, `rgba(${rgb},0.55)`);
    grad.addColorStop(0.7, `rgba(${rgb},0.16)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this._lights.set(key, cv);
    return cv;
  },

  // Calm lights for people who ask for less motion: glow, but no flicker.
  _reduced: null,
  reducedMotion() {
    if (this._reduced === null) {
      const q = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this._reduced = !!(q && q.matches);
      if (q && q.addEventListener) q.addEventListener('change', e => { this._reduced = e.matches; });
    }
    return this._reduced;
  },

  newCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    return cv;
  },
};
