// mapArtExterior.js: the outside of the Derse tower. Static facade pieces (parapet, side faces, hanging base with
// buttresses and chains) go into the floor layer's margin; the starry void behind (sky, moons, spires, chains,
// rubble) is a parallax backdrop pre-rendered once and blitted each frame. Mixed into DerseArt.
Object.assign(DerseArt, {
  paintExterior(B) {
    const { g, W, H, T, theme } = B;
    const U = ArtUtil;
    // north: parapet behind the first wall row
    for (let c = 0; c < W; c++) {
      if (T(c, 0) !== 1 || T(c, 1) === 1) continue;
      const x = B.X(c), y = B.Y(0);
      g.fillStyle = theme.coping; g.fillRect(x, y - 8, 32, 8);
      g.fillStyle = '#2a0f4d'; g.fillRect(x, y - 8, 32, 1); g.fillRect(x, y - 1, 32, 1);
      for (let k = 0; k < 4; k += 2) { g.fillStyle = theme.coping; g.fillRect(x + k * 8, y - 14, 8, 6); g.fillStyle = '#2a0f4d'; g.fillRect(x + k * 8, y - 14, 8, 1); g.fillRect(x + k * 8 + 7, y - 14, 1, 6); }
      g.fillStyle = '#f4c85a'; g.fillRect(x, y - 8, 32, 1);
    }
    // sides: the outer face of the wall blocks at the floor's edges
    for (let r = 0; r < B.H; r++) {
      for (const side of [-1, 1]) {
        const c = side < 0 ? 0 : W - 1;
        if (T(c, r) !== 1) continue;
        const x = side < 0 ? B.X(0) - 12 : B.X(W);
        const y = B.Y(r);
        g.fillStyle = '#2a0f4d'; g.fillRect(x, y, 12, 32);
        g.fillStyle = '#1b0836'; g.fillRect(side < 0 ? x : x + 8, y, 4, 32);
        for (let by = 0; by < 32; by += 8) { g.fillStyle = '#3a1766'; g.fillRect(x + (side < 0 ? 5 : 1), y + by, 6, 7); }
        g.fillStyle = '#d9a441'; g.fillRect(side < 0 ? x + 11 : x, y, 1, 32);
        if (r % 6 === 3) { g.fillStyle = '#f4c85a'; g.fillRect(x + 4, y + 8, 4, 12); g.fillStyle = '#14052a'; g.fillRect(x + 5, y + 10, 2, 8); }
      }
    }
    // south: the tower's base hangs into the void: corbel, brick drop, buttresses, chains, fading to mist
    const y0 = B.Y(H), dropH = theme.drop;
    for (let c = 0; c < W; c++) {
      if (T(c, H - 1) !== 1) continue;
      const x = B.X(c);
      g.fillStyle = '#2a0f4d'; g.fillRect(x, y0, 32, dropH);
      for (let by = 0, k = 0; by < dropH; by += 8, k++) {
        g.fillStyle = '#3a1766'; g.fillRect(x + (k % 2 ? 0 : 8), y0 + by, 22, 7);
        g.fillStyle = U.mix('#3a1766', (U.hash(c, k, 95) - 0.5) * 0.2); g.fillRect(x + (k % 2 ? 0 : 8), y0 + by, 22, 1);
      }
      g.fillStyle = '#d9a441'; g.fillRect(x, y0, 32, 3); g.fillStyle = '#f4c85a'; g.fillRect(x, y0, 32, 1);
    }
    for (let c = 0; c < W; c++) {
      if (T(c, H - 1) !== 1) continue;
      const x = B.X(c);
      if (c % 8 === 3) { // buttress with a lit arrow slit
        g.fillStyle = '#4a2480'; g.fillRect(x + 4, y0 + 3, 24, dropH - 20);
        g.fillStyle = '#6a3d9a'; g.fillRect(x + 4, y0 + 3, 4, dropH - 20);
        g.fillStyle = '#d9a441'; g.fillRect(x + 2, y0 + 3, 28, 3);
        g.fillStyle = '#14052a'; g.fillRect(x + 14, y0 + 16, 4, 20); g.fillStyle = '#f4c85a'; g.fillRect(x + 15, y0 + 19, 2, 14);
        B.L.lights.push({ kind: 'slit', x: x + 16, y: y0 + 26, r: 26, rgb: '244,200,90', ph: U.hash(c, 0, 96), out: true });
      } else if (c % 8 === 7) { // a chain hanging from the ledge
        for (let ly = 4; ly < dropH + 24; ly += 6) { g.fillStyle = (ly / 6) % 2 ? '#9c6f1f' : '#d9a441'; g.fillRect(x + 14, y0 + ly, 4, 5); g.fillStyle = '#1b0836'; g.fillRect(x + 15, y0 + ly + 1, 2, 3); }
      }
    }
    g.globalCompositeOperation = 'destination-out';
    const fade = g.createLinearGradient(0, y0 + dropH * 0.3, 0, y0 + dropH + 24);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fade; g.fillRect(0, y0, B.canvas.width, dropH + 40);
    g.globalCompositeOperation = 'source-over';
  },

  // Pre-rendered parallax strips for the sky behind the tower.
  buildBackdrop(canvas, floorId) {
    const U = ArtUtil;
    const seed = floorId === 'base1' ? 7 : 19;
    const mk = (w, h, draw) => { const cv = U.newCanvas(w, h); draw(cv.getContext('2d'), w, h); return cv; };
    const spires = (g, w, h, count, body, trim, glow, widthBase, seedOff) => {
      for (let i = 0; i < count; i++) {
        const sw = widthBase + Math.floor(U.hash(i, seedOff, seed) * widthBase);
        const sx = Math.floor((i + U.hash(i, seedOff, seed + 1) * 0.6) * (w / count));
        const top = 60 + Math.floor(U.hash(i, seedOff, seed + 2) * (h * 0.4));
        g.fillStyle = body; g.fillRect(sx, top, sw, h - top);
        g.fillStyle = trim; g.fillRect(sx - 3, top, sw + 6, 5);
        g.fillStyle = body; // pointed roof with a gold finial
        for (let k = 0; k < 14; k++) g.fillRect(sx + Math.floor(k * sw / 28), top - k * 3 - 3, sw - Math.floor(k * sw / 14), 3);
        g.fillStyle = glow; g.fillRect(sx + Math.floor(sw / 2) - 1, top - 50, 2, 8);
        for (let wy = top + 14; wy < h - 20; wy += 26) {
          if (U.hash(i, wy, seed + 3) > 0.45) { g.fillStyle = glow; g.fillRect(sx + Math.floor(sw / 2) - 2, wy, 4, 9); }
          g.fillStyle = trim; if (U.hash(i, wy, seed + 4) > 0.8) g.fillRect(sx - 2, wy + 18, sw + 4, 3);
        }
        if (U.hash(i, seedOff, seed + 5) > 0.55) { // flying bridge to the next spire
          g.fillStyle = body; g.fillRect(sx + sw, top + 40, Math.floor(w / count) - sw, 4);
          g.fillStyle = trim; g.fillRect(sx + sw, top + 40, Math.floor(w / count) - sw, 1);
        }
      }
    };
    return {
      far: mk(1280, 700, (g, w, h) => spires(g, w, h, 9, '#150727', '#2a1150', '#5d3a98', 30, 1)),
      near: mk(1280, 760, (g, w, h) => spires(g, w, h, 6, '#220c3e', '#4a2480', '#d9a441', 44, 2)),
      chain: mk(8, 700, (g, w, h) => { for (let y = 0; y < h; y += 8) { g.fillStyle = (y / 8) % 2 ? '#2f1858' : '#5a3a92'; g.fillRect(1, y, 6, 6); g.fillStyle = '#12041f'; g.fillRect(3, y + 1, 2, 4); } }),
      rubble: [0, 1, 2].map(k => mk(28, 22, g => {
        g.fillStyle = '#3a1766'; g.beginPath(); g.moveTo(2, 14 + k); g.lineTo(8, 2); g.lineTo(22 - k, 5); g.lineTo(26, 15); g.lineTo(14, 21); g.closePath(); g.fill();
        g.fillStyle = '#6a3d9a'; g.fillRect(8, 3, 12, 2); g.fillStyle = '#1b0836'; g.fillRect(6, 16, 14, 3); g.fillStyle = '#d9a441'; if (k === 1) g.fillRect(12, 8, 4, 2);
      })),
      stars: Array.from({ length: 110 }, (_, i) => ({ x: Math.floor(U.hash(i, 1, seed) * 640), y: Math.floor(U.hash(i, 2, seed) * 480), big: U.hash(i, 3, seed) > 0.85, ph: U.hash(i, 4, seed), tint: U.hash(i, 5, seed) > 0.7 ? '#ffe6a8' : '#cdb6ff' })),
    };
  },

  drawBackdrop(ctx, canvas, camera, floor) {
    const U = ArtUtil;
    const key = floor.id;
    this._bd = this._bd || {};
    const bd = this._bd[key] || (this._bd[key] = this.buildBackdrop(canvas, key));
    const W = canvas.width, Hh = canvas.height;
    const now = Date.now() / 1000;
    const wrap = (v, s) => ((v % s) + s) % s;
    // banded sky: deep violet fading to a lit horizon
    const sky = ['#06010d', '#0a0216', '#0e0320', '#13042b', '#190636', '#200941'];
    sky.forEach((c, i) => { ctx.fillStyle = c; const y0 = Math.floor(i * Hh / sky.length); ctx.fillRect(0, y0, W, Math.ceil(Hh / sky.length) + 1); });
    for (let i = 1; i < sky.length; i++) { // dithered seams between bands
      const y0 = Math.floor(i * Hh / sky.length);
      ctx.fillStyle = sky[i];
      for (let x = 0; x < W; x += 4) ctx.fillRect(x + (i % 2) * 2, y0 - 2, 2, 2);
    }
    // stars (slow parallax) with a gentle twinkle
    for (const s of bd.stars) {
      const x = wrap(s.x - camera.x * 0.03, W), y = wrap(s.y - camera.y * 0.03, Hh);
      const tw = U.reducedMotion() ? 0.8 : 0.55 + 0.45 * Math.sin(now * 1.6 + s.ph * 40);
      ctx.globalAlpha = 0.35 + 0.65 * tw;
      ctx.fillStyle = s.tint;
      ctx.fillRect(x, y, s.big ? 3 : 2, s.big ? 3 : 2);
      if (s.big && tw > 0.8) { ctx.fillRect(x - 2, y + 1, 7, 1); ctx.fillRect(x + 1, y - 2, 1, 7); }
    }
    ctx.globalAlpha = 1;
    // moons: a large crescent and a small gold companion
    const mx = wrap(470 - camera.x * 0.04, W + 200) - 60, my = wrap(90 - camera.y * 0.04, Hh + 200) - 20;
    ctx.fillStyle = 'rgba(190,150,255,0.10)'; ctx.fillRect(mx - 24, my - 24, 96, 96);
    ctx.fillStyle = 'rgba(190,150,255,0.14)'; ctx.fillRect(mx - 12, my - 12, 72, 72);
    U.stamp(ctx, U.CRESCENT, mx, my, '#e8dcff', 6);
    U.stamp(ctx, U.CRESCENT, mx, my, '#c6b0f0', 6 * 0);
    const m2x = wrap(120 - camera.x * 0.06, W + 100) - 30, m2y = wrap(300 - camera.y * 0.06, Hh + 100) - 30;
    ctx.fillStyle = '#d9a441'; ctx.fillRect(m2x + 3, m2y, 8, 14); ctx.fillRect(m2x, m2y + 3, 14, 8);
    ctx.fillStyle = '#f4c85a'; ctx.fillRect(m2x + 3, m2y + 3, 5, 5);
    // spires: far then near, wrapped
    const blit = (cv, depth, dy, alpha = 1) => {
      ctx.globalAlpha = alpha;
      const ox = wrap(-camera.x * depth, cv.width), oy = Math.floor(Hh - cv.height + dy - camera.y * depth * 0.5);
      for (let k = -1; k <= 1; k++) ctx.drawImage(cv, Math.floor(ox - cv.width + k * 0 + (k + 1) * cv.width * (k >= 0 ? 1 : 0)), oy);
      ctx.globalAlpha = 1;
    };
    const tile = (cv, depth, dy, alpha) => {
      const ox = Math.floor(wrap(-camera.x * depth, cv.width));
      const oy = Math.floor(Hh - cv.height + dy - Math.min(camera.y * depth * 0.5, 160));
      ctx.globalAlpha = alpha;
      ctx.drawImage(cv, ox - cv.width, oy);
      ctx.drawImage(cv, ox, oy);
      if (ox + cv.width < W) ctx.drawImage(cv, ox + cv.width, oy);
      ctx.globalAlpha = 1;
    };
    void blit;
    tile(bd.far, 0.12, 120, 0.95);
    // glow band behind the near spires
    const haze = ctx.createLinearGradient(0, Hh * 0.45, 0, Hh);
    haze.addColorStop(0, 'rgba(90,40,160,0)'); haze.addColorStop(1, 'rgba(120,60,200,0.30)');
    ctx.fillStyle = haze; ctx.fillRect(0, Hh * 0.45, W, Hh * 0.55);
    tile(bd.near, 0.3, 200, 1);
    // hanging chains and drifting rubble
    for (let i = 0; i < 5; i++) {
      const x = wrap(i * 163 + 60 - camera.x * 0.5 + Math.sin(now * 0.6 + i) * (U.reducedMotion() ? 0 : 3), W + 80) - 40;
      ctx.globalAlpha = 0.8; ctx.drawImage(bd.chain, Math.floor(x), Math.floor(-120 - ((camera.y * 0.5) % 120)));
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {
      const bob = U.reducedMotion() ? 0 : Math.sin(now * 0.7 + i * 2) * 4;
      const x = wrap(i * 211 + 40 - camera.x * 0.45, W + 120) - 60;
      const y = wrap(i * 137 + 30 - camera.y * 0.45, Hh + 120) - 60 + bob;
      ctx.drawImage(bd.rubble[i % 3], Math.floor(x), Math.floor(y));
    }
  },
});
