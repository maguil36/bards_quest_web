// mapRendererHud.js: GameRenderer methods for the text drawn on top of the world: name labels (with overlap
// avoidance), the "SPACE: ..." prompt, floor label and grist, plaque text, floating text and the floor banner.
// Classic script loaded after mapRenderer.js; mixed into GameRenderer.prototype so method names and `this` are unchanged.
// All text uses the self-hosted pixel font (css/switch-theme.css). Panels match the DOM theme: flat, gold 2px border.
const SW_FONT = '"Press Start 2P", "Courier New", monospace';
const SW_PANEL_FILL = 'rgba(18, 16, 28, 0.92)';
const SW_GOLD = '#e8b64c';

// The pixel font only covers plain ASCII; map the usual typographic characters onto it.
function swClean(t) {
  return String(t).replace(/[\u00b7\u2022]/g, '-').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...');
}

// Lift very dark character colours (Tyson, Alexis) so text stays readable on the purple floor.
function swLiftColor(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
  if (!m) return '#f2ecff';
  let [r, g, b] = [m[1], m[2], m[3]].map(v => parseInt(v, 16));
  for (let i = 0; i < 12 && 0.299 * r + 0.587 * g + 0.114 * b < 110; i++) {
    r += (255 - r) * 0.2; g += (255 - g) * 0.2; b += (255 - b) * 0.2;
  }
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

// Flat panel: dark fill, 2px gold border.
function swPanel(ctx, x, y, w, h, border = SW_GOLD) {
  ctx.fillStyle = SW_PANEL_FILL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

// Text with a dark outline so it reads on any floor colour.
function swOutlinedText(ctx, text, x, y, fill) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0b0914';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

const rendererHudMethods = {
  // Labels are queued while sprites are drawn and placed together in drawLabels, so crowded rooms do not stack them.
  queueLabel(text, color, x, y, isPlayer = false) {
    if (!this.labels) this.labels = [];
    this.labels.push({ text: swClean(text), color, x, y, isPlayer });
  },

  drawLabels(ctx, canvas) {
    const labels = this.labels || [];
    if (!labels.length) return;
    ctx.save();
    ctx.font = `8px ${SW_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // The player first (never moved), then the rest nearest the bottom first.
    const order = [...labels].sort((a, b) => (b.isPlayer - a.isPlayer) || (b.y - a.y));
    const placed = [];
    for (const l of order) {
      const w = ctx.measureText(l.text).width + 4;
      let x = Math.max(w / 2 + 2, Math.min(canvas.width - w / 2 - 2, l.x));
      let y = Math.max(12, l.y);
      const hits = () => placed.some(r => x - w / 2 < r.x + r.w && x + w / 2 > r.x && y - 10 < r.y + 10 && y > r.y - 10 + 0.5);
      for (let i = 0; i < 6 && hits(); i++) y -= 11;
      if (y < 12) y = 12;
      placed.push({ x: x - w / 2, y: y - 10, w });
      swOutlinedText(ctx, l.text, x, y, l.isPlayer ? '#ffffff' : swLiftColor(l.color));
    }
    ctx.restore();
    this.labels = [];
  },

  // Floor name card shown after a stair warp: fades in, holds, fades out.
  drawFloorBanner(ctx, canvas, banner) {
    if (!banner) return;
    const alpha = Math.min(1, banner.t / 200, (banner.duration - banner.t) / 400);
    if (alpha <= 0) return;
    const repeated = banner.label.includes(banner.name);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 14;
    ctx.font = `${size}px ${SW_FONT}`;
    while (size > 8 && ctx.measureText(swClean(banner.name)).width > canvas.width - 80) { size -= 2; ctx.font = `${size}px ${SW_FONT}`; }
    const w = Math.min(canvas.width - 24, Math.max(320, ctx.measureText(swClean(banner.name)).width + 48));
    const h = repeated ? 48 : 62;
    const x = (canvas.width - w) / 2;
    const y = 44;
    swPanel(ctx, x, y, w, h);
    if (!repeated) {
      ctx.fillStyle = SW_GOLD;
      ctx.font = `8px ${SW_FONT}`;
      ctx.fillText(swClean(banner.label), canvas.width / 2, y + 18);
    }
    ctx.fillStyle = '#f2ecff';
    ctx.font = `${size}px ${SW_FONT}`;
    ctx.fillText(swClean(banner.name), canvas.width / 2, repeated ? y + h / 2 + 1 : y + 41);
    ctx.restore();
  },

  // Floor label and name, grist, and the text of any plaque the player is standing beside.
  drawRoomHud(ctx, canvas, state) {
    const { player, floor, signs = [], gameState, playerBusy } = state;
    if (playerBusy || state.inMiniGame) return;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `8px ${SW_FONT}`;
    const panel = (text, x, y, align) => {
      const width = Math.ceil(ctx.measureText(text).width) + 16;
      const left = align === 'right' ? x - width : x;
      swPanel(ctx, left, y, width, 22);
      ctx.fillStyle = SW_GOLD;
      ctx.fillText(text, left + 8, y + 12);
    };
    if (floor) {
      const title = floor.label.includes(floor.name) ? floor.label : `${floor.label} - ${floor.name}`;
      panel(swClean(title), 8, 8);
    }
    // Leaves room for the settings gear in the top-right corner.
    panel(`Grist ${gameState.grist}`, canvas.width - 44, 8, 'right');

    const sign = signs.find(s => Math.hypot(player.x - s.x, player.y - s.y) < this.tileSize * 1.6);
    if (sign) {
      const maxW = canvas.width - 64;
      const lines = [''];
      for (const word of swClean(sign.text).split(' ')) {
        const next = `${lines[lines.length - 1]} ${word}`.trim();
        if (ctx.measureText(next).width > maxW) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      const height = lines.length * 16 + 18;
      const top = canvas.height - height - 10;
      swPanel(ctx, 16, top, canvas.width - 32, height);
      ctx.fillStyle = '#f2ecff';
      lines.forEach((line, i) => ctx.fillText(line, 30, top + 17 + i * 16));
    }
    ctx.restore();
  },

  drawInteractionPrompt(ctx, camera, target) {
    if (!target) return;
    ctx.save();
    ctx.font = `8px ${SW_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = Math.ceil(ctx.measureText(swClean(target.label)).width) + 16;
    const x = Math.round(Math.max(width / 2 + 4, Math.min(640 - width / 2 - 4, target.x - camera.x)));
    const y = Math.round(target.y - camera.y) + 12;
    swPanel(ctx, Math.round(x - width / 2), y - 11, width, 22);
    ctx.fillStyle = '#f2ecff';
    ctx.fillText(swClean(target.label), x, y + 1);
    ctx.restore();
  },

  drawFloatingTexts(ctx, canvas, camera, floatingTexts) {
    if (!floatingTexts || floatingTexts.length === 0) return;
    ctx.save();
    ctx.font = `8px ${SW_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const text of floatingTexts) {
      ctx.globalAlpha = Math.max(0, text.alpha);
      const label = swClean(text.text);
      const w = ctx.measureText(label).width / 2 + 4;
      const x = Math.max(w, Math.min(canvas.width - w, text.x - camera.x));
      swOutlinedText(ctx, label, x, text.y - camera.y, swLiftColor(text.color));
    }
    ctx.restore();
  }
};

Object.assign(GameRenderer.prototype, rendererHudMethods);
