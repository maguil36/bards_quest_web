// mapArtDerse.js: host for the illustrated Derse art on floors base1 (1F) and base2 (2F). All other floors keep the
// original renderer. The static floor image is a PNG baked from buildLayer() (images/map/floors/<id>.png plus
// <id>.json for lights/windows/glints); if the PNG is not loaded yet, the same art is built live into a canvas.
// Docs: docs/game-switch-map-renderer.md
Object.assign(DerseArt, {
  M: 6, // margin, in tiles, around the floor rect for the exterior facade
  THEMES: {
    base1: { floor: ['#6a3d9a', '#5f3690', '#6f43a2'], top: ['#7a45bd', '#5f2f9c', '#8a55d0'], face: '#3a1766', coping: '#a66be6', inlay: 'moon', ambient: 0.30, drop: 150 },
    base2: { floor: ['#54418f', '#4a3884', '#5a469a'], top: ['#6a4ab8', '#4f3792', '#7a5ac8'], face: '#2f1a62', coping: '#9a78e6', inlay: 'studs', ambient: 0.34, drop: 110 },
  },
  _layers: {},
  _imgs: {},

  applies(floor) { return !!floor && !!this.THEMES[floor.id]; },

  // Tiles and carpet decor of one floor -> a cheap change signature.
  signature(floor, tiles) {
    let s = 0;
    for (let r = 0; r < floor.height; r++) { const row = tiles[floor.y + r]; for (let c = 0; c < floor.width; c++) s = (s * 3 + row[floor.x + c] + 1) % 1000003; }
    return s;
  },

  buildLayer(floor, tiles, decor) {
    const U = ArtUtil, M = this.M, W = floor.width, H = floor.height;
    const theme = { ...this.THEMES[floor.id] };
    theme.face = [theme.face, U.mix(theme.face, -0.45)];
    const canvas = U.newCanvas((W + M * 2) * 32, (H + M * 2) * 32);
    const L = { theme: this.THEMES[floor.id], lights: [], windows: [], glints: [], lamps: [], gen: canvas, ox: (floor.x - M) * 32, oy: (floor.y - M) * 32, canvas };
    const carpet = new Set(decor.filter(d => d.type === 'carpet').map(d => `${d.x / 32},${d.y / 32}`));
    const lamps = new Set(decor.filter(d => d.type === 'lamp').map(d => `${d.x / 32},${d.y / 32}`));
    const B = { g: canvas.getContext('2d'), canvas, W, H, M, fx: floor.x, fy: floor.y, theme, carpet, lamps, L,
      T: (c, r) => (c < 0 || r < 0 || c >= W || r >= H ? 2 : tiles[floor.y + r][floor.x + c]),
      X: c => (c + M) * 32, Y: r => (r + M) * 32 };
    B.g.imageSmoothingEnabled = false;
    this.paintExterior(B);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (B.T(c, r) === 0) {
      this.paintFloorTile(B, c, r);
      if (!carpet.has(`${floor.x + c},${floor.y + r}`)) this.paintInlay(B, c, r);
    }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (B.T(c, r) === 0 && carpet.has(`${floor.x + c},${floor.y + r}`)) this.paintCarpet(B, c, r);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (B.T(c, r) === 0) this.paintWallShadow(B, c, r);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (B.T(c, r) === 1) this.paintWallTile(B, c, r);
    L.lights.forEach(l => { l.x += L.ox; l.y += L.oy; });
    L.windows.forEach(w => { w.x += L.ox; w.y += L.oy; w.sx += L.ox; w.sy += L.oy; });
    L.glints.forEach(gl => { gl.x += L.ox; gl.y += L.oy; });
    L.lamps = decor.filter(d => d.type === 'lamp');
    return L;
  },

  // Get the layer for this floor: generated once, reloaded from PNG when available.
  layerFor(floor, tiles, decor) {
    const sig = this.signature(floor, tiles) + decor.length * 7;
    let L = this._layers[floor.id];
    if (!L || L.sig !== sig) {
      L = this.buildLayer(floor, tiles, decor);
      L.sig = sig;
      this._layers[floor.id] = L;
      L.baked = false;
      this.loadBaked(floor, L);
    }
    return L;
  },

  loadBaked(floor, L) {
    const id = floor.id;
    if (this._imgs[id] !== undefined) { this.applyBaked(L, this._imgs[id]); return; }
    this._imgs[id] = null;
    const img = new Image();
    img.onload = () => {
      fetch(`images/map/floors/${id}.json`).then(r => r.json()).then(data => {
        this._imgs[id] = { img, data };
        const cur = this._layers[id];
        if (cur) this.applyBaked(cur, this._imgs[id]);
      }).catch(() => {});
    };
    img.src = `images/map/floors/${id}.png`;
  },

  applyBaked(L, baked) {
    // Use the PNG only if it was baked from the same floor data (the signature is stored in the JSON).
    if (!baked || baked.data.sig !== L.sig) return;
    L.canvas = baked.img;
    L.baked = true;
  },

  drawWorld(ctx, canvas, camera, floor, tiles, decor) {
    const L = this.layerFor(floor, tiles, decor);
    const cx = Math.ceil(camera.x), cy = Math.ceil(camera.y);
    let sx = cx - L.ox, sy = cy - L.oy, w = canvas.width, h = canvas.height, dx = 0, dy = 0;
    if (sx < 0) { dx = -sx; w += sx; sx = 0; }
    if (sy < 0) { dy = -sy; h += sy; sy = 0; }
    w = Math.min(w, L.canvas.width - sx); h = Math.min(h, L.canvas.height - sy);
    if (w > 0 && h > 0) ctx.drawImage(L.canvas, sx, sy, w, h, dx, dy, w, h);
    return L;
  },

  // Authoring helper (run in the debug page after visiting the floor): the generated layer as PNG data and its
  // signature, ready to save as images/map/floors/<id>.png and <id>.json. See docs/game-switch-map-renderer.md.
  exportLayer(id) {
    const L = this._layers[id];
    return L && { png: L.gen.toDataURL('image/png'), json: JSON.stringify({ sig: L.sig, width: L.gen.width, height: L.gen.height }) };
  },

  drawBackground(ctx, canvas, camera, floor) { this.drawBackdrop(ctx, canvas, camera, floor); },
});
