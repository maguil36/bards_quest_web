// mapArtLight.js: animated lighting for the Derse base floors: lamps, crystals, windows and the Prospit pad cut light
// pools out of a soft ambient darkness, then add a coloured glow; gold trim glints. All sprites are pre-rendered and
// scaled with drawImage. Flicker is sin waves plus rare brief dips; prefers-reduced-motion keeps the glow but drops flicker.
Object.assign(DerseArt, {
  // 0..1 brightness of one light at time t (seconds).
  lightLevel(l, t) {
    const calm = ArtUtil.reducedMotion();
    if (l.kind === 'window' || l.kind === 'slit') return 0.78 + 0.16 * Math.sin(t * 0.8 + l.ph * 9) + (calm ? 0 : 0.06 * Math.sin(t * 2.3 + l.ph * 5));
    if (l.kind === 'pad') return 0.85 + 0.15 * Math.sin(t * 1.4);
    if (calm) return 0.88 + 0.06 * Math.sin(t * 1.2 + l.ph * 13);
    let f = 0.84 + 0.09 * Math.sin(t * 7.1 + l.ph * 13) + 0.06 * Math.sin(t * 13.3 + l.ph * 7);
    if (l.kind === 'crystal') f = 0.82 + 0.16 * Math.sin(t * 2.1 + l.ph * 11);
    else if (ArtUtil.hash(Math.floor(t * 5 + l.ph * 40), Math.floor(l.ph * 1000), 7) < 0.05) f *= 0.55; // brief stutter
    return f;
  },

  // Lamp bodies and animated violet flames sit on the wall tiles (replaces GameRenderer.drawLamps on these floors).
  drawLamps(ctx, camera, decor) {
    const t = Date.now() / 1000;
    const cx0 = Math.ceil(camera.x), cy0 = Math.ceil(camera.y);
    for (const d of decor) {
      if (d.type !== 'lamp') continue;
      const x = d.x - cx0, y = d.y - cy0;
      if (x < -40 || y < -40 || x > 680 || y > 520) continue;
      const ph = ArtUtil.hash(d.x, d.y, 3);
      const f = this.lightLevel({ kind: 'lamp', ph }, t);
      const lift = Math.round((f - 0.8) * 8);
      ctx.fillStyle = '#3a2a16'; ctx.fillRect(x + 13, y + 26, 6, 4);
      ctx.fillStyle = '#9c6f1f'; ctx.fillRect(x + 7, y + 18, 18, 1);
      ctx.fillStyle = '#d9a441'; ctx.fillRect(x + 8, y + 19, 16, 3); ctx.fillRect(x + 9, y + 22, 14, 2);
      ctx.fillStyle = '#f4c85a'; ctx.fillRect(x + 8, y + 19, 16, 1);
      ctx.fillStyle = '#6a2fb8'; // flame: stepped pixel teardrop
      const h = 14 + lift;
      for (let k = 0; k < h; k++) {
        const w = Math.max(2, Math.round(Math.sin((k / h) * Math.PI * 0.9 + 0.35) * 5.5));
        ctx.fillRect(x + 16 - w, y + 18 - k, w * 2, 1);
      }
      ctx.fillStyle = '#a56cf0';
      for (let k = 0; k < h - 3; k++) { const w = Math.max(1, Math.round(Math.sin((k / h) * Math.PI * 0.9 + 0.35) * 3.5)); ctx.fillRect(x + 16 - w, y + 17 - k, w * 2, 1); }
      ctx.fillStyle = '#efdcff'; ctx.fillRect(x + 15, y + 12 - Math.floor(lift / 2), 2, 5);
    }
  },

  drawLighting(ctx, canvas, camera, floor, layer, pads) {
    const t = Date.now() / 1000;
    const cx0 = Math.ceil(camera.x), cy0 = Math.ceil(camera.y);
    const W = canvas.width, H = canvas.height;
    if (!this._dark || this._dark.width !== W || this._dark.height !== H) {
      this._dark = ArtUtil.newCanvas(W, H);
    }
    const g = this._dark.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.fillStyle = `rgba(8,2,30,${layer.theme.ambient})`;
    g.fillRect(0, 0, W, H);
    const lights = [];
    for (const l of layer.lights) {
      const x = l.x - cx0, y = l.y - cy0;
      if (x < -l.r - 40 || y < -l.r - 40 || x > W + l.r + 40 || y > H + l.r + 40) continue;
      lights.push({ ...l, sx: x, sy: y });
    }
    for (const d of layer.lamps) {
      const x = d.x + 16 - cx0, y = d.y + 14 - cy0;
      if (x < -140 || y < -140 || x > W + 140 || y > H + 140) continue;
      lights.push({ kind: 'lamp', sx: x, sy: y, r: 118, rgb: '170,100,255', ph: ArtUtil.hash(d.x, d.y, 3) });
    }
    for (const p of pads || []) lights.push({ kind: 'pad', sx: p.x - cx0, sy: p.y - cy0, r: 100, rgb: '247,226,122', ph: 0 });

    g.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const f = this.lightLevel(l, t);
      g.globalAlpha = Math.min(1, f * 0.95);
      const spr = ArtUtil.lightSprite('255,255,255');
      if (l.kind === 'window') g.drawImage(spr, l.sx - l.r * 0.7, l.sy - l.r * 0.5, l.r * 1.4, l.r * 2);
      else g.drawImage(spr, l.sx - l.r, l.sy - l.r, l.r * 2, l.r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(this._dark, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.out) continue;
      const f = this.lightLevel(l, t);
      const spr = ArtUtil.lightSprite(l.rgb);
      ctx.globalAlpha = (l.kind === 'window' ? 0.22 : l.kind === 'pad' ? 0.3 : 0.24) * f;
      if (l.kind === 'window') ctx.drawImage(spr, l.sx - l.r * 0.7, l.sy - l.r * 0.5, l.r * 1.4, l.r * 2);
      else ctx.drawImage(spr, l.sx - l.r, l.sy - l.r, l.r * 2, l.r * 2);
    }
    // window glass shimmer: a pale diagonal sweep across each pane
    for (const w of layer.windows) {
      const x = w.sx - cx0, y = w.sy - cy0;
      if (x < -20 || y < -20 || x > W || y > H) continue;
      const s = (t * 0.35 + w.ph) % 1;
      ctx.globalAlpha = 0.28 * Math.sin(s * Math.PI);
      ctx.fillStyle = '#cfe0ff';
      const gx = x + 3 + Math.floor(s * 12);
      ctx.fillRect(gx, y + 6, 2, 16); ctx.fillRect(gx + 3, y + 8, 1, 12);
    }
    // gold trim glints
    ctx.fillStyle = '#fff6c8';
    for (const gl of layer.glints) {
      const x = gl.x - cx0, y = gl.y - cy0;
      if (x < -4 || y < -4 || x > W || y > H) continue;
      const s = (t * 0.22 + gl.ph) % 1;
      if (s > 0.07) continue;
      ctx.globalAlpha = Math.sin((s / 0.07) * Math.PI);
      ctx.fillRect(x, y - 1, 1, 4); ctx.fillRect(x - 1, y, 3, 2);
    }
    ctx.restore();
  },
});
