// mapArtFloor.js: floor slabs, inlays, carpet runners and wall-side shadows for the Derse base floors.
// Mixed into DerseArt. B is the build context made by DerseArt.buildLayer (g, T, X, Y, theme, carpet...).
Object.assign(DerseArt, {
  paintFloorTile(B, c, r) {
    const { g, theme } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    for (let course = 0; course < 2; course++) {
      const y0 = y + course * 16;
      const jx = 9 + Math.floor(U.hash(c, r * 2 + course, 3) * 14);
      for (let b = 0; b < 2; b++) {
        const x0 = b ? x + jx : x, w = b ? 32 - jx : jx;
        const base = theme.floor[(c + r + course + b) % theme.floor.length];
        const col = U.mix(base, (U.hash(c * 2 + b, r * 2 + course, 4) - 0.5) * 0.14);
        g.fillStyle = col; g.fillRect(x0, y0, w, 16);
        g.fillStyle = U.mix(base, 0.16); g.fillRect(x0, y0, w, 1); g.fillRect(x0, y0, 1, 16);
        g.fillStyle = U.mix(base, -0.34); g.fillRect(x0, y0 + 15, w, 1); g.fillRect(x0 + w - 1, y0, 1, 16);
        g.fillStyle = U.mix(base, -0.12); g.fillRect(x0 + 1, y0 + 14, w - 2, 1);
      }
    }
    // large-scale tint drift, so the hall is not one flat colour
    const drift = U.hash(Math.floor(c / 3), Math.floor(r / 3), 9);
    g.fillStyle = drift > 0.5 ? `rgba(120,80,200,${(drift - 0.5) * 0.18})` : `rgba(10,0,40,${(0.5 - drift) * 0.2})`;
    g.fillRect(x, y, 32, 32);
    // Wear: pale scuffs and dark pits.
    for (let i = 0; i < 6; i++) {
      const px = x + 2 + Math.floor(U.hash(c, r, 10 + i) * 28), py = y + 2 + Math.floor(U.hash(c, r, 20 + i) * 28);
      g.fillStyle = i % 2 ? 'rgba(255,230,255,0.10)' : 'rgba(10,0,30,0.20)';
      g.fillRect(px, py, i % 3 === 0 ? 2 : 1, 1);
    }
    if (U.hash(c, r, 5) > 0.93) { // a hairline crack
      g.fillStyle = 'rgba(15,2,40,0.55)';
      let cx = x + 6 + Math.floor(U.hash(c, r, 6) * 18), cy = y + 3;
      for (let k = 0; k < 9; k++) { g.fillRect(cx, cy, 1, 2); cy += 2; cx += U.hash(c, r, 30 + k) > 0.5 ? 1 : -1; }
    }
  },

  // Gold and violet inlays, kept dim so plates, holes and boulders still pop.
  paintInlay(B, c, r) {
    const { g, theme } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    if (theme.inlay === 'moon') {
      if (c % 6 === 2 && r % 6 === 2) { // crescent medallion
        g.fillStyle = 'rgba(20,4,50,0.35)'; g.fillRect(x + 7, y + 7, 18, 18);
        g.fillStyle = 'rgba(217,164,65,0.35)'; g.fillRect(x + 6, y + 6, 20, 1); g.fillRect(x + 6, y + 25, 20, 1); g.fillRect(x + 6, y + 6, 1, 20); g.fillRect(x + 25, y + 6, 1, 20);
        U.stamp(g, U.CRESCENT, x + 8, y + 8, 'rgba(244,200,90,0.75)', 2);
        B.L.glints.push({ x: x + 12, y: y + 10, ph: U.hash(c, r, 8) });
      } else if (c % 6 === 5 && r % 6 === 5) {
        U.stamp(g, U.STAR, x + 9, y + 9, 'rgba(244,200,90,0.5)', 2);
      }
    } else if (c % 4 === 0 && r % 4 === 0) { // concourse: gold studs at slab corners
      g.fillStyle = 'rgba(244,200,90,0.55)'; g.fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle = 'rgba(20,4,50,0.5)'; g.fillRect(x, y, 1, 1);
    }
  },

  // Woven green royal runners with gold edging, fringe at the loose ends, and a medallion per tile.
  paintCarpet(B, c, r) {
    const { g, carpet } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    const ax = B.fx + c, ay = B.fy + r;
    const has = (dx, dy) => carpet.has(`${ax + dx},${ay + dy}`);
    g.fillStyle = '#0e4a24'; g.fillRect(x, y, 32, 32);
    g.fillStyle = '#1f7a3c'; g.fillRect(x + 1, y + 1, 30, 30);
    // woven lattice: a diamond grid that lines up from tile to tile
    for (let j = 0; j < 32; j += 8) for (let i = 0; i < 32; i += 8) {
      g.fillStyle = '#2f9a50';
      g.fillRect(x + i + 3, y + j + 3, 2, 2); g.fillRect(x + i + 2, y + j + 4, 4, 1); g.fillRect(x + i + 4, y + j + 2, 1, 4);
      g.fillStyle = '#145c2d'; g.fillRect(x + i + 7, y + j + 7, 1, 1);
    }
    // centre medallion
    g.fillStyle = '#d9a441'; g.fillRect(x + 13, y + 14, 6, 4); g.fillRect(x + 14, y + 12, 4, 8);
    g.fillStyle = '#0b3a1c'; g.fillRect(x + 14, y + 14, 4, 4);
    g.fillStyle = '#f4c85a'; g.fillRect(x + 15, y + 15, 2, 2);
    const edge = (rx, ry, rw, rh, fx2, fy2, fw, fh) => {
      g.fillStyle = '#d9a441'; g.fillRect(x + rx, y + ry, rw, rh);
      g.fillStyle = '#f4c85a'; g.fillRect(x + fx2, y + fy2, fw, fh);
    };
    if (!has(0, -1)) { edge(0, 0, 32, 3, 0, 0, 32, 1); this.fringe(g, x, y - 3, 32, 1, U); }
    if (!has(0, 1)) { edge(0, 29, 32, 3, 0, 29, 32, 1); this.fringe(g, x, y + 32, 32, 1, U); }
    if (!has(-1, 0)) { edge(0, 0, 3, 32, 0, 0, 1, 32); }
    if (!has(1, 0)) { edge(29, 0, 3, 32, 29, 0, 1, 32); }
    g.fillStyle = 'rgba(6,40,18,0.8)';
    if (!has(0, -1)) g.fillRect(x, y + 3, 32, 1);
    if (!has(0, 1)) g.fillRect(x, y + 28, 32, 1);
    if (!has(-1, 0)) g.fillRect(x + 3, y, 1, 32);
    if (!has(1, 0)) g.fillRect(x + 28, y, 1, 32);
    if (U.hash(ax, ay, 40) > 0.7) B.L.glints.push({ x: x + 4 + Math.floor(U.hash(ax, ay, 41) * 24), y: y + 1, ph: U.hash(ax, ay, 42) });
  },

  // Gold tassels hanging off a runner end; vertical=1 means they point along y.
  fringe(g, x, y, w, vertical, U) {
    g.fillStyle = '#f4c85a';
    for (let i = 1; i < w; i += 3) g.fillRect(x + i, y, 1, 3);
  },

  // Soft darkness along the floor beside walls so the walls feel tall.
  paintWallShadow(B, c, r) {
    const { g, T } = B;
    const x = B.X(c), y = B.Y(r);
    const band = (alphas, horiz, dir) => alphas.forEach((a, k) => {
      g.fillStyle = `rgba(8,1,26,${a})`;
      const w = 3;
      if (horiz) g.fillRect(x, dir > 0 ? y + 32 - (k + 1) * w : y + k * w, 32, w);
      else g.fillRect(dir > 0 ? x + 32 - (k + 1) * 2 : x + k * 2, y, 2, 32);
    });
    if (T(c, r - 1) === 1) band([0.46, 0.3, 0.16, 0.07], true, -1);
    if (T(c - 1, r) === 1) band([0.3, 0.17, 0.07], false, -1);
    if (T(c + 1, r) === 1) band([0.3, 0.17, 0.07], false, 1);
  },
});
