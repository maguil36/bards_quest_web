// mapArtWalls.js: wall art for the Derse base floors. Front faces (a wall with floor below it) get brick courses, gold
// trim, pilasters, banners, crystal alcoves and sky windows; wall tops get stone slabs with a coping edge and merlons
// where they border open air; lone wall blocks become ornate columns. Mixed into DerseArt.
Object.assign(DerseArt, {
  paintWallTile(B, c, r) {
    const below = B.T(c, r + 1);
    if (below === 1) return this.paintWallTop(B, c, r);
    const pillar = B.T(c - 1, r) !== 1 && B.T(c + 1, r) !== 1 && B.T(c, r - 1) !== 1 && below === 0;
    if (pillar) return this.paintPillar(B, c, r);
    return this.paintFront(B, c, r);
  },

  paintWallTop(B, c, r) {
    const { g, T, theme } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    g.fillStyle = theme.top[0]; g.fillRect(x, y, 32, 32);
    // 16px slabs in running bond
    for (let course = 0; course < 2; course++) {
      const y0 = y + course * 16;
      const jx = ((c + r + course) % 2) ? 8 : 24;
      g.fillStyle = U.mix(theme.top[0], (U.hash(c, r * 2 + course, 50) - 0.5) * 0.12);
      g.fillRect(x, y0, 32, 16);
      g.fillStyle = theme.top[1];
      g.fillRect(x, y0 + 15, 32, 1); g.fillRect(x + jx, y0, 1, 16);
      g.fillStyle = U.mix(theme.top[0], 0.14); g.fillRect(x, y0, 32, 1);
    }
    // raised panel with a bevel, gold studs and dithered shading, so large roofs read as worked stone
    g.fillStyle = theme.top[2]; g.fillRect(x + 5, y + 5, 22, 22);
    g.fillStyle = U.mix(theme.top[0], -0.06); g.fillRect(x + 7, y + 7, 18, 18);
    g.fillStyle = U.mix(theme.top[0], 0.2); g.fillRect(x + 5, y + 5, 22, 1); g.fillRect(x + 5, y + 5, 1, 22);
    g.fillStyle = U.mix(theme.top[1], -0.2); g.fillRect(x + 5, y + 26, 22, 1); g.fillRect(x + 26, y + 5, 1, 22);
    for (let k = 0; k < 18; k += 2) for (let m = (k / 2) % 2; m < 18; m += 2) if (U.hash(c * 18 + k, r * 18 + m, 52) > 0.5) { g.fillStyle = 'rgba(30,5,70,0.14)'; g.fillRect(x + 7 + k, y + 7 + m, 1, 1); }
    g.fillStyle = '#d9a441'; g.fillRect(x + 7, y + 7, 2, 2); g.fillRect(x + 23, y + 23, 2, 2);
    if (U.hash(c, r, 51) > 0.85) ArtUtil.stamp(g, ArtUtil.STAR, x + 12, y + 12, 'rgba(244,200,90,0.55)', 1);
    const open = (dc, dr) => B.T(c + dc, r + dr) === 2;
    const floorSide = (dc, dr) => B.T(c + dc, r + dr) === 0;
    // coping toward the room, merlons toward open air
    g.fillStyle = theme.coping;
    if (floorSide(0, -1)) { g.fillRect(x, y, 32, 3); g.fillStyle = '#2a0f4d'; g.fillRect(x, y, 32, 1); }
    if (floorSide(-1, 0)) { g.fillStyle = theme.coping; g.fillRect(x, y, 3, 32); g.fillStyle = '#2a0f4d'; g.fillRect(x, y, 1, 32); }
    if (floorSide(1, 0)) { g.fillStyle = theme.coping; g.fillRect(x + 29, y, 3, 32); g.fillStyle = '#2a0f4d'; g.fillRect(x + 31, y, 1, 32); }
    const merlons = (dc, dr) => {
      for (let k = 0; k < 4; k++) {
        const on = k % 2 === 0;
        const bx = dr ? x + k * 8 : (dc < 0 ? x : x + 24), by = dc ? y + k * 8 : (dr < 0 ? y : y + 24);
        const w = dr ? 8 : 8, h = 8;
        g.fillStyle = on ? theme.coping : '#2a0f4d';
        if (dr) g.fillRect(bx, dr < 0 ? y : y + 32 - 8, w, on ? 8 : 8);
        else g.fillRect(dc < 0 ? x : x + 24, by, 8, h);
        if (on) { g.fillStyle = '#2a0f4d'; if (dr) g.fillRect(bx, dr < 0 ? y : y + 31, w, 1); else g.fillRect(dc < 0 ? x : x + 31, by, 1, h); }
      }
    };
    if (open(0, -1)) merlons(0, -1);
    if (open(-1, 0)) merlons(-1, 0);
    if (open(1, 0)) merlons(1, 0);
    void T;
  },

  // A wall face: brick courses under a gold cap, with a decoration chosen from the wall run it sits in.
  paintFront(B, c, r) {
    const { g, theme, L } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    const isLamp = B.lamps.has(`${B.fx + c},${B.fy + r}`);
    g.fillStyle = theme.face[0]; g.fillRect(x, y, 32, 32);
    for (let k = 0, by = y + 4; by < y + 32; by += 7, k++) {
      g.fillStyle = theme.face[1]; g.fillRect(x, by + 6, 32, 1);
      for (let bx = x + (k % 2 ? 6 : 14); bx < x + 32; bx += 16) { g.fillRect(bx, by, 1, 7); }
      for (let n = 0; n < 3; n++) {
        const bw = 16, bx = x + (k % 2 ? -10 : -2) + n * bw;
        const jit = (U.hash(c * 3 + n, r * 5 + k, 60) - 0.5) * 0.16;
        g.fillStyle = U.mix(theme.face[0], jit);
        const l = Math.max(bx + 1, x), rr = Math.min(bx + bw - 1, x + 32);
        if (rr > l) g.fillRect(l, by, rr - l, 6);
      }
    }
    // soft light falloff: bright under the cap, darker at the foot
    g.fillStyle = 'rgba(255,200,255,0.07)'; g.fillRect(x, y + 4, 32, 6);
    g.fillStyle = 'rgba(5,0,20,0.28)'; g.fillRect(x, y + 25, 32, 7);
    // gold cap
    g.fillStyle = '#9c6f1f'; g.fillRect(x, y + 3, 32, 1);
    g.fillStyle = '#d9a441'; g.fillRect(x, y + 1, 32, 2);
    g.fillStyle = '#f4c85a'; g.fillRect(x, y, 32, 1);
    // plinth
    g.fillStyle = '#4a2480'; g.fillRect(x, y + 28, 32, 4);
    g.fillStyle = '#6a3d9a'; g.fillRect(x, y + 28, 32, 1);
    g.fillStyle = '#d9a441'; g.fillRect(x, y + 27, 32, 1);
    L.glints.push({ x: x + 3 + Math.floor(U.hash(c, r, 61) * 24), y, ph: U.hash(c, r, 62) });

    // position inside the run of front faces on this row
    let i = 0, n = 1;
    const isFace = cc => B.T(cc, r) === 1 && B.T(cc, r + 1) !== 1;
    while (isFace(c - 1 - i)) i++;
    let j = 0;
    while (isFace(c + 1 + j)) j++;
    n = i + j + 1;
    const outer = r === 0 && B.T(c, r - 1) === 2;
    const abs = B.fx + c;

    if (isLamp) this.paintSconceBack(B, x, y);
    else if (outer && n >= 2 && (i % 3 === 1)) this.paintWindow(B, c, x, y);
    else if (n >= 3 && i > 0 && i < n - 1 && abs % 3 === 1) this.paintAlcove(B, c, r, x, y);
    else if (n >= 3 && i > 0 && i < n - 1 && abs % 3 === 2) this.paintBanner(B, c, r, x, y);
    if (n >= 2 && (i === 0 || i === n - 1)) this.paintPilaster(B, x, y, i === 0 ? 0 : 26);

    // edges against open air at the sides
    if (B.T(c - 1, r) === 2) { g.fillStyle = '#d9a441'; g.fillRect(x, y, 2, 32); }
    if (B.T(c + 1, r) === 2) { g.fillStyle = '#d9a441'; g.fillRect(x + 30, y, 2, 32); }
    if (B.T(c, r + 1) === 2) this.paintCorbel(B, x, y);
  },

  paintSconceBack(B, x, y) {
    const { g } = B;
    g.fillStyle = 'rgba(8,0,24,0.35)'; g.fillRect(x + 6, y + 6, 20, 22);
    g.fillStyle = '#d9a441'; g.fillRect(x + 13, y + 24, 6, 2); g.fillRect(x + 15, y + 20, 2, 5);
  },

  paintPilaster(B, x, y, ox) {
    const { g } = B;
    g.fillStyle = '#5a2e92'; g.fillRect(x + ox, y + 4, 6, 24);
    g.fillStyle = '#7b4cc0'; g.fillRect(x + ox, y + 4, 2, 24);
    g.fillStyle = '#2a0f4d'; g.fillRect(x + ox + 5, y + 4, 1, 24);
    g.fillStyle = '#d9a441'; g.fillRect(x + ox - 1, y + 4, 8, 2); g.fillRect(x + ox - 1, y + 26, 8, 2);
  },

  paintBanner(B, c, r, x, y) {
    const { g } = B;
    g.fillStyle = '#d9a441'; g.fillRect(x + 7, y + 5, 18, 2);
    g.fillStyle = '#0b3a1c'; g.fillRect(x + 9, y + 7, 14, 17);
    for (let k = 0; k < 4; k++) g.fillRect(x + 9 + k * 2 + 1, y + 24 + k, 12 - k * 4 > 0 ? 14 - (k + 1) * 4 + 2 : 0, 1);
    g.fillStyle = '#1f7a3c'; g.fillRect(x + 10, y + 7, 12, 15);
    g.fillStyle = '#d9a441'; g.fillRect(x + 10, y + 7, 1, 15); g.fillRect(x + 21, y + 7, 1, 15);
    ArtUtil.stamp(g, ArtUtil.CRESCENT, x + 12, y + 10, '#f4c85a', 1);
    ArtUtil.stamp(g, ArtUtil.STAR, x + 12, y + 20, '#d9a441', 1);
    g.fillStyle = '#f4c85a'; g.fillRect(x + 6, y + 4, 2, 4); g.fillRect(x + 24, y + 4, 2, 4);
  },

  paintAlcove(B, c, r, x, y) {
    const { g, L } = B;
    const rows = ArtUtil.archRows(7, 21);
    rows.forEach((hw, k) => {
      g.fillStyle = '#d9a441'; g.fillRect(x + 16 - hw - 1, y + 6 + k, hw * 2 + 2, 1);
      g.fillStyle = k < 5 ? '#14052a' : '#1d0840'; g.fillRect(x + 16 - hw, y + 6 + k, hw * 2, 1);
    });
    g.fillStyle = '#2a0f4d'; g.fillRect(x + 9, y + 24, 14, 3);
    g.fillStyle = '#d9a441'; g.fillRect(x + 8, y + 27, 16, 1);
    // violet crystal on a pedestal
    g.fillStyle = '#b88cf0'; g.fillRect(x + 14, y + 13, 4, 10); g.fillRect(x + 13, y + 15, 6, 6);
    g.fillStyle = '#e7c8ff'; g.fillRect(x + 15, y + 14, 1, 8);
    g.fillStyle = '#7a4cc4'; g.fillRect(x + 17, y + 16, 1, 5);
    L.lights.push({ kind: 'crystal', x: x + 16, y: y + 18, r: 54, rgb: '190,130,255', ph: ArtUtil.hash(c, r, 70) });
  },

  paintWindow(B, c, x, y) {
    const { g, L } = B;
    const U = ArtUtil;
    const frame = U.archRows(10, 27), glass = U.archRows(8, 23);
    frame.forEach((hw, k) => {
      g.fillStyle = k < 2 ? '#f4c85a' : '#9a63e0'; g.fillRect(x + 16 - hw, y + 2 + k, hw * 2, 1);
    });
    frame.forEach((hw, k) => { g.fillStyle = '#d9a441'; g.fillRect(x + 16 - hw, y + 2 + k, 1, 1); g.fillRect(x + 15 + hw, y + 2 + k, 1, 1); });
    const seed = Math.floor(U.hash(c, B.fy, 80) * 1000);
    glass.forEach((hw, k) => {
      for (let px = -hw; px < hw; px++) {
        const gx = px + 8, gy = k;
        const t = gy / 23;
        let col = t < 0.4 ? '#0e0220' : t < 0.7 ? '#1a0838' : '#2a1052';
        if (U.hash(gx, gy, seed) > 0.965) col = '#fff3c8';
        else if (U.hash(gx, gy, seed + 1) > 0.985) col = '#c9a6ff';
        // distant spires against the dusk
        const hgt = 4 + Math.floor(U.hash(Math.floor(gx / 3), 0, seed + 2) * 9);
        if (gy > 23 - hgt && U.hash(Math.floor(gx / 3), 1, seed + 2) > 0.35) col = '#0a0118';
        g.fillStyle = col; g.fillRect(x + 16 + px, y + 4 + k, 1, 1);
      }
    });
    if (seed % 3 === 0) U.stamp(g, U.CRESCENT, x + 17, y + 8, '#e6d6ff', 1);
    g.fillStyle = '#2a0f4d'; g.fillRect(x + 15, y + 4, 2, 23); g.fillRect(x + 8, y + 15, 16, 2);
    g.fillStyle = '#d9a441'; g.fillRect(x + 4, y + 27, 24, 3);
    g.fillStyle = '#f4c85a'; g.fillRect(x + 4, y + 27, 24, 1);
    L.windows.push({ x: x + 16, y: y + 16, w: 16, h: 24, ph: U.hash(c, B.fy, 81), sx: x + 8, sy: y + 4 });
    L.lights.push({ kind: 'window', x: x + 16, y: y + 36, r: 70, rgb: '120,150,255', ph: U.hash(c, B.fy, 82) });
  },

  // Underside of a wall that hangs over the void: a corbelled ledge with a stone drip.
  paintCorbel(B, x, y) {
    const { g } = B;
    g.fillStyle = '#1b0836'; g.fillRect(x, y + 26, 32, 6);
    g.fillStyle = '#d9a441'; g.fillRect(x, y + 24, 32, 2);
    g.fillStyle = '#f4c85a'; g.fillRect(x, y + 24, 32, 1);
    g.fillStyle = '#4a2480';
    for (let k = 0; k < 4; k++) g.fillRect(x + 2 + k * 8, y + 26, 4, 4 - (k % 2));
  },

  // A lone wall block inside a room: an ornate column.
  paintPillar(B, c, r) {
    const { g, L } = B;
    const x = B.X(c), y = B.Y(r);
    const U = ArtUtil;
    g.fillStyle = '#1b0836'; g.fillRect(x + 2, y + 29, 28, 3);
    g.fillStyle = '#4a2480'; g.fillRect(x + 2, y + 26, 28, 4);
    g.fillStyle = '#d9a441'; g.fillRect(x + 2, y + 25, 28, 1);
    // shaft: lit left, shaded right
    g.fillStyle = '#7b4cc0'; g.fillRect(x + 7, y + 7, 18, 19);
    g.fillStyle = '#a66be6'; g.fillRect(x + 9, y + 7, 4, 19);
    g.fillStyle = '#5a2e92'; g.fillRect(x + 19, y + 7, 6, 19);
    g.fillStyle = '#3a1766'; g.fillRect(x + 24, y + 7, 1, 19);
    g.fillStyle = '#4a2480'; for (let k = 0; k < 4; k++) g.fillRect(x + 7, y + 11 + k * 5, 18, 1);
    // capital with gold and a crescent
    g.fillStyle = '#4a2480'; g.fillRect(x + 3, y + 3, 26, 5);
    g.fillStyle = '#d9a441'; g.fillRect(x + 2, y + 1, 28, 3); g.fillRect(x + 4, y + 7, 24, 1);
    g.fillStyle = '#f4c85a'; g.fillRect(x + 2, y + 1, 28, 1);
    U.stamp(g, U.CRESCENT, x + 12, y + 13, '#f4c85a', 1);
    g.fillStyle = 'rgba(5,0,20,0.35)'; g.fillRect(x, y + 31, 32, 1);
    L.glints.push({ x: x + 8, y: y + 2, ph: U.hash(c, r, 90) }, { x: x + 22, y: y + 2, ph: U.hash(c, r, 91) });
  },
});
