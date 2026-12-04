// Is a pixel position inside a floor (tile-unit rect, see game.rooms)?
function inFloor(floor, pos, t) {
  const col = (pos.x + t / 2) / t;
  const row = (pos.y + t / 2) / t;
  return col >= floor.x && col < floor.x + floor.width && row >= floor.y && row < floor.y + floor.height;
}

class GameRenderer {
  constructor() {
    this.tileSize = 32;
  }

  render(ctx, gameState) {
    if (!ctx || !gameState) return;

    const {
      canvas,
      camera,
      sprites,
      mapTiles,
      mapCols,
      mapRows,
      fillableChasms,
      boulders,
      obstacles,
      chests,
      npcs,
      agents,
      player,
      floatingTexts,
      inMiniGame,
      miniGame,
      logicPuzzle
    } = gameState;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Only the current floor is drawn. Objects carry their floor id.
    const floor = gameState.floor;
    const onFloor = (list = []) => (floor ? list.filter(o => o.floor === floor.id) : list);
    const decor = onFloor(gameState.decor);

    this.drawBackground(ctx, canvas, camera);
    if (floor && floor.id === 'skia') this.drawSkaiaOrb(ctx, camera, floor);
    this.drawMapTiles(ctx, canvas, camera, mapTiles, mapCols, mapRows, gameState.rooms, floor);
    this.drawCarpets(ctx, camera, decor);
    this.drawPads(ctx, camera, onFloor(gameState.pads));
    this.drawMiasma(ctx, canvas, camera, onFloor(gameState.miasma));
    this.drawPlates(ctx, canvas, camera, onFloor(gameState.plates));
    this.drawStairs(ctx, canvas, camera, onFloor(gameState.stairs));
    this.drawFillableChasms(ctx, canvas, camera, onFloor(fillableChasms));
    this.drawHoles(ctx, canvas, camera, onFloor(gameState.holes));
    this.drawBoulders(ctx, canvas, camera, onFloor(boulders));
    this.drawObstacles(ctx, canvas, camera, onFloor(obstacles));
    this.drawLamps(ctx, camera, decor);
    this.drawChests(ctx, canvas, camera, onFloor(chests));
    this.drawSigns(ctx, camera, onFloor(gameState.signs));
    this.drawItems(ctx, canvas, camera, gameState.gameState);
    // NPCs only show on the floor the camera is on (each floor is its own area).
    const npcsHere = floor ? (npcs || []).filter(n => n.position && inFloor(floor, n.position, this.tileSize)) : npcs;
    this.drawNPCs(ctx, canvas, camera, npcsHere, sprites, gameState.gameState);
    this.drawAgents(ctx, canvas, camera, onFloor(agents), sprites);
    this.drawPlayer(ctx, canvas, camera, player, sprites, gameState.gameState);
    this.drawInteractionPrompt(ctx, camera, gameState.interactionTarget);
    this.drawRoomHud(ctx, canvas, gameState);
    this.drawFloatingTexts(ctx, canvas, camera, floatingTexts);

    if (inMiniGame && miniGame) {
      miniGame.render(ctx);
    }

    if (logicPuzzle && logicPuzzle.active) {
      logicPuzzle.render();
    }

    // Stair fade and floor banner sit above the world (DOM modals sit above the canvas).
    this.drawFloorBanner(ctx, canvas, gameState.floorBanner);
    this.drawTransition(ctx, canvas, gameState.transition);
  }

  // The void around the towers: stars and two depths of distant Derse spires.
  drawBackground(ctx, canvas, camera) {
    ctx.fillStyle = '#0b0214';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const wrap = (value, size) => ((value % size) + size) % size;

    ctx.fillStyle = '#8f6bd1';
    for (let i = 0; i < 60; i++) {
      ctx.fillRect(wrap(i * 137 - camera.x * 0.05, canvas.width), wrap(i * 89 - camera.y * 0.05, canvas.height), 2, 2);
    }

    for (const [depth, color, lights, width] of [[0.15, '#1c0933', '#6d3fa8', 34], [0.35, '#2a0f4a', '#d9a441', 48]]) {
      for (let i = 0; i < 9; i++) {
        const x = wrap(i * 163 + depth * 900 - camera.x * depth, canvas.width + 160) - 80;
        const y = wrap(i * 211 + depth * 500 - camera.y * depth, canvas.height + 320) - 80;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, 260);
        ctx.beginPath();
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x + width / 2, y - 46);
        ctx.lineTo(x + width + 6, y);
        ctx.fill();
        ctx.fillRect(x - 6, y, width + 12, 8);
        ctx.fillStyle = lights;
        for (let row = 0; row < 4; row++) ctx.fillRect(x + width / 2 - 3, y + 24 + row * 46, 6, 12);
      }
    }
  }

  drawMapTiles(ctx, canvas, camera, mapTiles, mapCols, mapRows, rooms = [], floor = null) {
    const t = this.tileSize;
    // Tiles outside the current floor are void, which the backdrop already covers.
    const minCol = floor ? floor.x : 0;
    const minRow = floor ? floor.y : 0;
    const maxCol = Math.min(mapCols, floor ? floor.x + floor.width : mapCols);
    const maxRow = Math.min(mapRows, floor ? floor.y + floor.height : mapRows);
    const startCol = Math.max(minCol, Math.floor(camera.x / t));
    const endCol = Math.min(maxCol, Math.ceil((camera.x + canvas.width) / t));
    const startRow = Math.max(minRow, Math.floor(camera.y / t));
    const endRow = Math.min(maxRow, Math.ceil((camera.y + canvas.height) / t));

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const type = mapTiles[row][col];
        const x = Math.floor(col * t - camera.x);
        const y = Math.floor(row * t - camera.y);
        const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };

        if (type === 0) {
          const warded = rooms.some(r => r.warded && col >= r.x && col < r.x + r.width && row >= r.y && row < r.y + r.height);
          const even = (col + row) % 2 === 0;
          rect(even ? '#6a3d9a' : '#55307f', 0, 0, t + 1, t + 1);
          rect(even ? '#7b4cae' : '#643a92', 0, 0, t, 2);
          rect('#44256a', 0, t - 2, t, 2);
          if (warded && col % 3 === 0 && row % 3 === 0) {
            ctx.strokeStyle = 'rgba(244, 200, 90, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x + t / 2, y + t / 2, 8, 0, Math.PI * 2);
            ctx.moveTo(x + t / 2, y + 6);
            ctx.lineTo(x + t / 2, y + t - 6);
            ctx.stroke();
          }
        } else if (type === 1) {
          const below = mapTiles[row + 1]?.[col];
          if (below !== 1) {
            // Front face: brickwork, with a lit slit window here and there.
            rect('#3a1766', 0, 0, t + 1, t + 1);
            rect('#d9a441', 0, 0, t, 3);
            for (let by = 9; by < t; by += 8) rect('#2a0f4d', 0, by, t, 1);
            for (let by = 3, n = 0; by < t; by += 8, n++) rect('#2a0f4d', n % 2 ? 8 : 22, by, 1, 8);
            if (col % 4 === 1) { rect('#14052a', 12, 8, 8, 18); rect('#f4c85a', 14, 11, 4, 13); }
            if (below === 2) rect('#1b0836', 0, t - 6, t, 6);
          } else {
            rect('#8a4fd0', 0, 0, t + 1, t + 1);
            rect('#a66be6', 3, 3, t - 6, t - 6);
            rect('#9356d8', 8, 8, t - 16, t - 16);
          }
        }
      }
    }
  }

  // The Skaia orb hangs in the observatory well. Drawn under the floor tiles, so it shows through the void.
  drawSkaiaOrb(ctx, camera, floor) {
    const t = this.tileSize;
    const cx = (floor.x + floor.width / 2) * t - camera.x;
    const cy = (floor.y + floor.height / 2) * t - camera.y;
    const now = Date.now() / 1000;

    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
    glow.addColorStop(0, 'rgba(255, 252, 230, 0.95)');
    glow.addColorStop(0.18, 'rgba(255, 226, 150, 0.85)');
    glow.addColorStop(0.45, 'rgba(120, 170, 255, 0.45)');
    glow.addColorStop(1, 'rgba(40, 60, 170, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(244, 200, 90, 0.7)' : 'rgba(150, 200, 255, 0.6)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 + i * 28, 22 + i * 10, now * (0.5 + i * 0.2) + i, 0, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Royal purple runners with thin gold edges where they stop.
  drawCarpets(ctx, camera, decor) {
    const t = this.tileSize;
    const carpet = new Set(decor.filter(d => d.type === 'carpet').map(d => `${d.x},${d.y}`));
    for (const d of decor) {
      if (d.type !== 'carpet') continue;
      const x = Math.floor(d.x - camera.x);
      const y = Math.floor(d.y - camera.y);
      const has = (dx, dy) => carpet.has(`${d.x + dx * t},${d.y + dy * t}`);
      ctx.fillStyle = '#5b1f7e';
      ctx.fillRect(x, y, t, t);
      ctx.fillStyle = '#6f2c96';
      ctx.fillRect(x + 4, y + 4, t - 8, t - 8);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(x + t / 2 - 1, y + t / 2 - 1, 2, 2);
      if (!has(0, -1)) ctx.fillRect(x, y, t, 2);
      if (!has(0, 1)) ctx.fillRect(x, y + t - 2, t, 2);
      if (!has(-1, 0)) ctx.fillRect(x, y, 2, t);
      if (!has(1, 0)) ctx.fillRect(x + t - 2, y, 2, t);
    }
  }

  // A violet-flame brazier on the wall tile, with a soft glow.
  // Prospit transport pad: a gold ring with a slow pulse. Decoration only; you walk over it.
  drawPads(ctx, camera, pads) {
    const t = this.tileSize;
    const pulse = (Math.sin(Date.now() / 700) + 1) / 2; // 0..1
    for (const p of pads) {
      const cx = Math.round(p.x - camera.x);
      const cy = Math.round(p.y - camera.y);
      const r = t * 0.8;
      const glowR = r * 1.5 + pulse * 4;
      const glow = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, glowR);
      glow.addColorStop(0, `rgba(247, 226, 122, ${0.35 + 0.15 * pulse})`);
      glow.addColorStop(1, 'rgba(247, 226, 122, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = `rgba(247, 226, 122, ${0.6 + 0.4 * pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1;
      ctx.strokeStyle = '#fffbe0';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawLamps(ctx, camera, decor) {
    const t = this.tileSize;
    const flicker = Math.sin(Date.now() / 120) * 1.5;
    for (const d of decor) {
      if (d.type !== 'lamp') continue;
      const x = Math.floor(d.x - camera.x);
      const y = Math.floor(d.y - camera.y);
      const cx = x + t / 2;

      const glow = ctx.createRadialGradient(cx, y + 12, 2, cx, y + 12, 26);
      glow.addColorStop(0, 'rgba(180, 110, 255, 0.5)');
      glow.addColorStop(1, 'rgba(180, 110, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 26, y - 14, 52, 52);

      ctx.fillStyle = '#3a2a16';
      ctx.fillRect(x + 13, y + 26, 6, 4);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(x + 8, y + 19, 16, 3);
      ctx.fillRect(x + 9, y + 22, 14, 2);

      ctx.fillStyle = '#8a3fd6';
      ctx.beginPath();
      ctx.moveTo(cx, y + 3 + flicker);
      ctx.quadraticCurveTo(cx + 8, y + 12, cx, y + 19);
      ctx.quadraticCurveTo(cx - 8, y + 12, cx, y + 3 + flicker);
      ctx.fill();
      ctx.fillStyle = '#e7c8ff';
      ctx.beginPath();
      ctx.moveTo(cx, y + 9);
      ctx.quadraticCurveTo(cx + 3, y + 13, cx, y + 17);
      ctx.quadraticCurveTo(cx - 3, y + 13, cx, y + 9);
      ctx.fill();
    }
  }

  // Up: steps climb toward a lit top. Down: steps sink into darkness.
  drawStairs(ctx, canvas, camera, stairs) {
    const t = this.tileSize;
    for (const s of stairs) {
      const x = Math.floor(s.x - camera.x);
      const y = Math.floor(s.y - camera.y);
      if (!this.onScreen(canvas, x, y)) continue;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };

      if (s.dir === 'up') {
        rect('#1a0b33', 0, 0, t, t);
        ['#2d1650', '#43267a', '#5c3a9c', '#7a55bb'].forEach((color, i) => {
          rect(color, 2 + i * 3, t - 8 * (i + 1), t - 4 - i * 6, 8);
        });
        rect('#f4c85a', 2, 0, t - 4, 2);
      } else {
        ['#4a2a80', '#2e1856', '#1c0c38', '#0a0414'].forEach((color, i) => {
          rect(color, 2 + i * 3, i * 8, t - 4 - i * 6, 8);
        });
      }
      rect('#d9a441', 0, 0, 2, t);
      rect('#d9a441', t - 2, 0, 2, t);
    }
  }

  // Stone squares with a rune. Glows gold while something holds them down.
  drawPlates(ctx, canvas, camera, plates) {
    const t = this.tileSize;
    for (const p of plates) {
      const x = Math.floor(p.x - camera.x);
      const y = Math.floor(p.y - camera.y);
      if (!this.onScreen(canvas, x, y)) continue;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
      const pressed = !!p.pressed;

      rect('#1b1426', 2, 2, t - 4, t - 4);
      rect(pressed ? '#7a5a22' : '#4d4262', 4, 4, t - 8, t - 8);
      rect('#2b2236', 4, t / 2 - 1, t - 8, 1);

      ctx.save();
      ctx.strokeStyle = pressed ? '#ffe39a' : '#9a86b8';
      ctx.lineWidth = 2;
      if (pressed) {
        ctx.shadowColor = '#f4c85a';
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.moveTo(x + t / 2, y + 8);
      ctx.lineTo(x + t - 8, y + t / 2);
      ctx.lineTo(x + t / 2, y + t - 8);
      ctx.lineTo(x + 8, y + t / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Dark green-black fog that drifts over its tile.
  drawMiasma(ctx, canvas, camera, miasma) {
    const t = this.tileSize;
    const now = Date.now() / 900;
    for (const m of miasma) {
      const x = Math.floor(m.x - camera.x);
      const y = Math.floor(m.y - camera.y);
      if (!this.onScreen(canvas, x, y)) continue;
      ctx.fillStyle = 'rgba(8, 24, 14, 0.85)';
      ctx.fillRect(x, y, t, t);
      for (let i = 0; i < 3; i++) {
        const phase = now + i * 2.1 + (m.x + m.y) * 0.05;
        const bx = x + t / 2 + Math.cos(phase) * 6;
        const by = y + t / 2 + Math.sin(phase * 1.3) * 6;
        ctx.fillStyle = i % 2 ? 'rgba(40, 110, 60, 0.35)' : 'rgba(20, 70, 40, 0.4)';
        ctx.beginPath();
        ctx.arc(bx, by, 9 + i * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  onScreen(canvas, x, y) {
    const t = this.tileSize;
    return x > -t && x < canvas.width && y > -t && y < canvas.height;
  }

  // Black-out for the stair fade. Fades out to black, then back in.
  drawTransition(ctx, canvas, tr) {
    if (!tr) return;
    const p = Math.min(1, tr.t / tr.duration);
    const alpha = tr.phase === 'out' ? p : 1 - p;
    if (alpha <= 0) return;
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Floor name card shown after a stair warp: fades in, holds, fades out.
  drawFloorBanner(ctx, canvas, banner) {
    if (!banner) return;
    const alpha = Math.min(1, banner.t / 200, (banner.duration - banner.t) / 400);
    if (alpha <= 0) return;
    const w = 320;
    const h = 56;
    const x = (canvas.width - w) / 2;
    const y = 44;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(11, 2, 20, 0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    const repeated = banner.label.includes(banner.name);
    if (!repeated) {
      ctx.fillStyle = '#d9a441';
      ctx.font = '12px monospace';
      ctx.fillText(banner.label, canvas.width / 2, y + 16);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(banner.name, canvas.width / 2, repeated ? y + h / 2 : y + 38);
    ctx.restore();
  }

  drawFillableChasms(ctx, canvas, camera, chasms) {
    const t = this.tileSize;
    for (const chasm of chasms) {
      const x = chasm.x - camera.x;
      const y = chasm.y - camera.y;
      if (!this.onScreen(canvas, x, y)) continue;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };

      if (chasm.filled) {
        rect('#b08ad8', 0, 0, t, t);
        for (let i = 7; i < t; i += 8) rect('#7a55a8', 0, i, t, 2);
        rect('#d85221', 0, 0, 2, t);
        rect('#d85221', t - 2, 0, 2, t);
      } else {
        rect('#0b0214', 0, 0, t, t);
        const pulse = 0.35 + Math.sin(Date.now() / 400) * 0.2;
        ctx.strokeStyle = `rgba(216, 82, 33, ${pulse})`;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(x + 3, y + 3, t - 6, t - 6);
        ctx.setLineDash([]);
      }
    }
  }

  // Holes: unfilled is a round pit with a rim (Isabela's gaps are square and orange-edged).
  // Filled is floor with a sunk stone disc, so boulders can roll over it.
  drawHoles(ctx, canvas, camera, holes) {
    const t = this.tileSize;
    for (const hole of holes) {
      const x = hole.x - camera.x;
      const y = hole.y - camera.y;
      if (!this.onScreen(canvas, x, y)) continue;
      const cx = x + t / 2;
      const cy = y + t / 2;
      const disc = (color, r, dx = 0, dy = 0) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      };

      if (hole.filled) {
        disc('rgba(0, 0, 0, 0.3)', 11, 0, 2);
        disc('#5f4d74', 11);
        disc('#7d6a94', 9, -1, -1);
        disc('#9d8ab4', 4, -3, -3);
      } else {
        disc('#4a3868', 15);
        disc('#2a1d40', 13, 0, 1);
        disc('#05010b', 11, 0, 1);
        const pulse = 0.2 + Math.sin(Date.now() / 500) * 0.1;
        ctx.strokeStyle = `rgba(160, 120, 220, ${pulse + 0.2})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawBoulders(ctx, canvas, camera, boulders) {
    const t = this.tileSize;
    for (const boulder of boulders) {
      const x = boulder.x - camera.x;
      const y = boulder.y - camera.y;
      if (!this.onScreen(canvas, x, y)) continue;
      const circle = (color, cx, cy, r) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x + cx, y + cy, r, 0, Math.PI * 2);
        ctx.fill();
      };
      circle('rgba(0,0,0,0.35)', t / 2, t - 6, 13);
      circle('#1d0b36', t / 2, t / 2, 15);
      circle('#b9a6d8', t / 2, t / 2, 13);
      circle('#e4d8f6', 11, 11, 5);
      ctx.strokeStyle = '#5d4a82';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 11, y + 14, 10, 10);
    }
  }

  drawObstacles(ctx, canvas, camera, obstacles) {
    const t = this.tileSize;
    for (const o of obstacles) {
      if (o.broken) continue;
      const x = o.x - camera.x;
      const y = o.y - camera.y;
      if (!this.onScreen(canvas, x, y)) continue;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };

      if (o.type === 'rubble') {
        rect('#2a1448', 1, 14, 30, 17);
        rect('#9a86b8', 3, 17, 13, 12);
        rect('#7d689c', 17, 15, 12, 14);
        rect('#b3a0cf', 9, 5, 14, 12);
        rect('#4a356b', 15, 7, 2, 18);
      } else if (o.type === 'growth') {
        ctx.strokeStyle = '#8d8a7a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (const [a, b] of [[4, 14], [16, 2], [28, 18]]) {
          ctx.moveTo(x + a, y + t);
          ctx.quadraticCurveTo(x + b, y + 16, x + t - a, y + 2);
        }
        ctx.stroke();
        rect('#5b584c', 8, 10, 5, 5);
        rect('#5b584c', 20, 20, 5, 5);
      } else if (o.type === 'gate' && o.open) {
        // Open: the floor shows through, with recessed grooves.
        rect('rgba(10, 4, 20, 0.45)', 0, 0, t, t);
        for (let i = 4; i < t; i += 8) rect('#0b0416', i, 2, 2, t - 4);
      } else if (o.type === 'gate') {
        // Closed: an iron portcullis with a gold top rail.
        rect('#d9a441', 0, 0, t, 3);
        rect('#5d5a6c', 0, 14, t, 3);
        for (let i = 2; i < t; i += 8) {
          rect('#8d8a9c', i, 3, 3, t - 3);
          rect('#c8c3d6', i, 3, 1, t - 3);
        }
      } else if (o.type === 'lever') {
        const up = !!o.pulled;
        const hx = x + (up ? 24 : 8);
        rect('#1d1030', 6, 22, 20, 8);
        rect('#5d4a82', 4, 28, 24, 3);
        ctx.strokeStyle = up ? '#f4c85a' : '#9a86b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 22);
        ctx.lineTo(hx, y + 6);
        ctx.stroke();
        ctx.fillStyle = up ? '#ffe39a' : '#d9d0ec';
        ctx.beginPath();
        ctx.arc(hx, y + 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === 'seal') {
        // Mind seal: a green glyph door.
        rect('#06170e', 1, 1, t - 2, t - 2);
        rect('#1f5a3a', 3, 3, t - 6, t - 6);
        ctx.strokeStyle = '#5fe39b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 9, 0, Math.PI * 2);
        ctx.moveTo(x + 20, y + 16);
        ctx.arc(x + 16, y + 16, 4, 0, Math.PI * 2);
        ctx.moveTo(x + 16, y + 3);
        ctx.lineTo(x + 16, y + 29);
        ctx.moveTo(x + 3, y + 16);
        ctx.lineTo(x + 29, y + 16);
        ctx.stroke();
      } else if (o.type === 'reset') {
        // Reset stone: a violet rune slab that glows.
        const glow = 0.5 + Math.sin(Date.now() / 300) * 0.3;
        ctx.fillStyle = `rgba(170, 100, 255, ${glow * 0.45})`;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 15, 0, Math.PI * 2);
        ctx.fill();
        rect('#2b1450', 4, 4, t - 8, t - 8);
        rect('#5c3a9a', 6, 6, t - 12, t - 12);
        ctx.strokeStyle = `rgba(230, 200, 255, ${0.6 + glow * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 8);
        ctx.lineTo(x + 16, y + 24);
        ctx.moveTo(x + 10, y + 13);
        ctx.lineTo(x + 16, y + 8);
        ctx.lineTo(x + 22, y + 13);
        ctx.moveTo(x + 10, y + 19);
        ctx.lineTo(x + 22, y + 19);
        ctx.stroke();
      } else {
        rect('#2a1448', 13, 18, 6, 14);
        for (const [color, r] of [['#fff', 14], ['#f2a400', 10], ['#fff', 6], ['#f2a400', 3]]) {
          ctx.fillStyle = o.hit ? '#665c77' : color;
          ctx.beginPath();
          ctx.arc(x + 16, y + 15, r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (o.hit) rect('#f4e0b0', 15, 13, 17, 3);
      }
    }
  }

  drawChests(ctx, canvas, camera, chests) {
    for (const chest of chests) {
      if (chest.opened) continue;
      const x = chest.x - camera.x;
      const y = chest.y - camera.y;
      if (!this.onScreen(canvas, x, y)) continue;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
      const sealed = chest.requiresPuzzle && !chest.puzzleSolved;

      rect('rgba(0,0,0,0.35)', 4, 27, 24, 4);
      rect('#1d0b36', 3, 8, 26, 21);
      rect(sealed ? '#2f6f78' : '#4b1f86', 5, 10, 22, 17);
      rect('#d9a441', 5, 16, 22, 3);
      rect('#d9a441', 8, 10, 3, 17);
      rect('#d9a441', 21, 10, 3, 17);
      rect(sealed ? '#9ff4ff' : '#fff2b0', 14, 15, 4, 6);
    }
  }

  drawSigns(ctx, camera, signs = []) {
    for (const sign of signs) {
      const x = sign.x - camera.x;
      const y = sign.y - camera.y;
      const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
      rect('#2a1448', 14, 18, 4, 12);
      rect('#d9a441', 5, 5, 22, 16);
      rect('#2a1448', 7, 7, 18, 12);
      rect('#e4d8f6', 10, 10, 12, 2);
      rect('#e4d8f6', 10, 14, 9, 2);
    }
  }

  // Floor label and name, grist, and the text of any plaque the player is standing beside.
  drawRoomHud(ctx, canvas, state) {
    const { player, floor, signs = [], gameState, playerBusy } = state;
    if (playerBusy) return;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px monospace';
    const panel = (text, x, y, align) => {
      const width = ctx.measureText(text).width + 16;
      const left = align === 'right' ? x - width : x;
      ctx.fillStyle = 'rgba(11, 2, 20, 0.85)';
      ctx.fillRect(left, y, width, 22);
      ctx.fillStyle = '#f4c85a';
      ctx.fillText(text, left + 8, y + 12);
    };
    if (floor) {
      const title = floor.label.includes(floor.name) ? floor.label : `${floor.label} — ${floor.name}`;
      panel(floor.warded ? `${title}  [warded]` : title, 8, 8);
    }
    panel(`Grist ${gameState.grist}`, canvas.width - 8, 8, 'right');

    const sign = signs.find(s => Math.hypot(player.x - s.x, player.y - s.y) < this.tileSize * 1.6);
    if (sign) {
      const lines = [''];
      for (const word of sign.text.split(' ')) {
        const next = `${lines[lines.length - 1]} ${word}`.trim();
        if (ctx.measureText(next).width > canvas.width - 60) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      const height = lines.length * 18 + 16;
      const top = canvas.height - height - 10;
      ctx.fillStyle = 'rgba(11, 2, 20, 0.92)';
      ctx.fillRect(16, top, canvas.width - 32, height);
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, top, canvas.width - 32, height);
      ctx.fillStyle = '#fff';
      lines.forEach((line, i) => ctx.fillText(line, 30, top + 17 + i * 18));
    }
    ctx.restore();
  }

  drawItems(ctx, canvas, camera, gameState) {
    const tile = this.tileSize;
    
    if (gameState && gameState.gameItems) {
      for (const [itemId, itemData] of Object.entries(gameState.gameItems)) {
        if (!itemData.collected) {
          const screenX = itemData.x - camera.x;
          const screenY = itemData.y - camera.y;

          if (screenX > -tile && screenX < canvas.width &&
              screenY > -tile && screenY < canvas.height) {

            ctx.fillStyle = '#FFD700';
            ctx.shadowColor = '#FFD700';
            ctx.shadowBlur = 10;

            ctx.beginPath();
            ctx.arc(screenX + tile/2, screenY + tile/2, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(itemId, screenX + tile/2, screenY - 8);
          }
        }
      }
    }
  }

  drawNPCs(ctx, canvas, camera, npcs, sprites, saveState) {
    const tile = this.tileSize;

    if (Array.isArray(npcs)) {
      for (const npc of npcs) {
        if (!npc || !npc.position) continue;
        const screenX = npc.position.x - camera.x;
        const screenY = npc.position.y - camera.y;

        if (screenX > -tile && screenX < canvas.width &&
            screenY > -tile && screenY < canvas.height) {
          if (npc.id === 'pet') {
            this.drawPet(ctx, screenX, screenY, npc, !!saveState?.petGivenToChloe);
            continue;
          }
          const frame = npc.animationFrame || 0;
          const sprite = sprites && sprites.npcs && sprites.npcs[npc.id];

          if (sprite && sprite.forward_still) {
            let spriteImage = null;
            let shouldFlip = false;

            const direction = npc.direction || 'down';

            if (direction === 'down') {
              spriteImage = (frame % 2 === 0) ? sprite.forward_left : sprite.forward_right;
            } else if (direction === 'up') {
              spriteImage = (frame % 2 === 0) ? sprite.back_left : sprite.back_right;
            } else if (direction === 'left') {
              spriteImage = (frame % 2 === 0) ? sprite.side_still : sprite.side_walk;
            } else if (direction === 'right') {
              shouldFlip = true;
              spriteImage = (frame % 2 === 0) ? sprite.side_still : sprite.side_walk;
            }

            if (spriteImage && spriteImage.complete) {
              ctx.save();
              if (shouldFlip) {
                ctx.translate(screenX + tile, screenY);
                ctx.scale(-1, 1);
                ctx.drawImage(spriteImage, 0, 0, tile, tile);
              } else {
                ctx.drawImage(spriteImage, screenX, screenY, tile, tile);
              }
              ctx.restore();
            } else {
              ctx.fillStyle = npc.color || '#888';
              ctx.fillRect(screenX, screenY, tile, tile);
            }
          } else if (sprite && sprite.width) {
            const dirRow = 0;
            ctx.drawImage(
              sprite,
              frame * tile, dirRow * tile, tile, tile,
              screenX, screenY, tile, tile
            );
          } else {
            ctx.fillStyle = npc.color || '#888';
            ctx.fillRect(screenX, screenY, tile, tile);
          }

          ctx.fillStyle = npc.color || '#fff';
          ctx.font = '12px Arial';
          ctx.textAlign = 'center';
          ctx.fillText(npc.name || npc.id, screenX + (tile / 2), screenY - 5);
        }
      }
    }
  }

  // The lost pet: a small procedural four-legged critter, facing left or right, trotting while it moves.
  drawPet(ctx, x, y, pet, belongsToChloe) {
    const t = this.tileSize;
    const ox = x + 6;
    const oy = y + 12;
    const right = pet.facing !== 'left';
    const trot = pet.isMoving ? Math.floor(Date.now() / 110) % 2 : 0;
    const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(ox + dx, oy + dy, w, h); };
    const brown = '#8b4513';
    const cream = '#e8d3a8';
    const dark = '#4a2409';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x + t / 2, y + t - 2, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs: the two diagonal pairs swap while trotting.
    const legs = [[3, 0], [7, 1], [11, 1], [15, 0]];
    for (const [lx, pair] of legs) {
      const lift = trot === pair ? 2 : 0;
      rect(dark, lx, 12 + lift, 2, 4 - lift);
    }
    // Tail, body and belly.
    rect(brown, right ? 1 : 17, 6, 2, 2);
    rect(brown, right ? 2 : 16, 4, 2, 2);
    rect(brown, 3, 6, 15, 6);
    rect(cream, 5, 10, 11, 2);
    // Head with an ear, eye and snout on the facing side.
    const hx = right ? 14 : 1;
    rect(brown, hx, 3, 6, 6);
    rect(dark, hx + (right ? 2 : 1), 0, 2, 4);
    rect('#000', hx + (right ? 4 : 1), 5, 1, 1);
    rect(cream, right ? hx + 4 : hx, 7, 2, 2);

    ctx.fillStyle = belongsToChloe ? '#f4d8a8' : '#fff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(belongsToChloe ? "Chloe's pet" : (pet.name || 'Lost Pet'), x + t / 2, y - 5);
  }

  drawAgents(ctx, canvas, camera, agents, sprites) {
    const tile = this.tileSize;

    for (const agent of agents) {
      if (!agent.defeated) {
        const screenX = agent.x - camera.x;
        const screenY = agent.y - camera.y;

        if (screenX > -tile && screenX < canvas.width &&
            screenY > -tile && screenY < canvas.height) {

          this.drawGuard(ctx, screenX, screenY, agent);

          if (agent.alerted) {
            ctx.save();
            ctx.fillStyle = '#ff0000';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.font = 'bold 24px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            const alertX = screenX + tile / 2;
            const alertY = screenY - 5;
            ctx.strokeText('!', alertX, alertY);
            ctx.fillText('!', alertX, alertY);
            ctx.restore();
          }

          if (agent.chasing) {
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 2;
            ctx.strokeRect(screenX - 2, screenY - 2, tile + 4, tile + 4);
          }

          const centerX = screenX + tile / 2;
          const centerY = screenY + tile / 2;
          const visionLength = agent.detectionRange * tile;
          ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)';
          ctx.lineWidth = 1;
          ctx.beginPath();

          switch (agent.direction) {
            case 'up':
              ctx.moveTo(centerX, centerY);
              ctx.lineTo(centerX - 8, centerY - visionLength);
              ctx.lineTo(centerX + 8, centerY - visionLength);
              break;
            case 'down':
              ctx.moveTo(centerX, centerY);
              ctx.lineTo(centerX - 8, centerY + visionLength);
              ctx.lineTo(centerX + 8, centerY + visionLength);
              break;
            case 'left':
              ctx.moveTo(centerX, centerY);
              ctx.lineTo(centerX - visionLength, centerY - 8);
              ctx.lineTo(centerX - visionLength, centerY + 8);
              break;
            case 'right':
              ctx.moveTo(centerX, centerY);
              ctx.lineTo(centerX + visionLength, centerY - 8);
              ctx.lineTo(centerX + visionLength, centerY + 8);
              break;
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
  }

  drawGuard(ctx, x, y, agent) {
    const colors = { derseGuard: '#6d3fa8', derseAgent: '#3b2a58', derseArchagent: '#a1226b', dd: '#1f7a8c', cd: '#8c5a1f', hb: '#2f7d3a', ss: '#b3202a' };
    const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
    const boss = ['dd', 'cd', 'hb', 'ss'].includes(agent.type);
    const step = (agent.animationFrame || 0) % 2 ? 2 : 0;
    const coat = colors[agent.type] || colors.derseAgent;

    rect('rgba(0,0,0,0.4)', 6, 28, 20, 4);
    rect('#0d0814', 10, 24 - step, 4, 7);
    rect('#0d0814', 18, 22 + step, 4, 7);
    rect(coat, 8, 15, 16, 11);
    rect('#e8e0f4', 15, 16, 2, 8);
    rect('#0d0814', 9, 3, 14, 13);
    rect('#2a2236', 11, 4, 5, 3);
    if (boss) {
      rect(coat, 7, 1, 18, 4);
      rect('#f4c85a', 11, -4, 3, 6);
      rect('#f4c85a', 18, -4, 3, 6);
    }
    const eyes = { down: [12, 18], left: [10, 15], right: [15, 20], up: [] }[agent.direction] || [12, 18];
    eyes.forEach(ex => rect('#ffffff', ex, 9, 2, 3));
  }

  drawPlayer(ctx, canvas, camera, player, sprites, gameState) {
    const tile = this.tileSize;
    const currentChar = gameState.getCurrentCharacter();
    const playerScreenX = player.x - camera.x;
    const playerScreenY = player.y - camera.y;

    const playerFrame = (typeof player.animationFrame === 'number') ? player.animationFrame : 0;
    const playerDirRow = player.direction === 'down' ? 0 :
                         player.direction === 'left' ? 1 :
                         player.direction === 'right' ? 2 : 3;
    const charSprite = sprites && sprites.characters && sprites.characters[currentChar.id];

    if (charSprite && charSprite.forward_still) {
      let spriteImage = null;
      let shouldFlip = false;

      if (player.direction === 'down') {
        if (player.isMoving) {
          spriteImage = (playerFrame % 2 === 0) ? charSprite.forward_left : charSprite.forward_right;
        } else {
          spriteImage = charSprite.forward_still;
        }
      } else if (player.direction === 'up') {
        if (player.isMoving) {
          spriteImage = (playerFrame % 2 === 0) ? charSprite.back_left : charSprite.back_right;
        } else {
          spriteImage = charSprite.back_left;
        }
      } else if (player.direction === 'left') {
        if (player.isMoving) {
          spriteImage = (playerFrame % 2 === 0) ? charSprite.side_still : charSprite.side_walk;
        } else {
          spriteImage = charSprite.side_still;
        }
      } else if (player.direction === 'right') {
        shouldFlip = true;
        if (player.isMoving) {
          spriteImage = (playerFrame % 2 === 0) ? charSprite.side_still : charSprite.side_walk;
        } else {
          spriteImage = charSprite.side_still;
        }
      }

      if (spriteImage && spriteImage.complete) {
        ctx.save();
        if (shouldFlip) {
          ctx.translate(playerScreenX + tile, playerScreenY);
          ctx.scale(-1, 1);
          ctx.drawImage(spriteImage, 0, 0, tile, tile);
        } else {
          ctx.drawImage(spriteImage, playerScreenX, playerScreenY, tile, tile);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = currentChar.color || '#fff';
        ctx.fillRect(playerScreenX, playerScreenY, tile, tile);
      }
    } else if (charSprite && charSprite.width) {
      ctx.drawImage(
        charSprite,
        playerFrame * tile, playerDirRow * tile, tile, tile,
        playerScreenX, playerScreenY, tile, tile
      );
    } else {
      ctx.fillStyle = currentChar.color || '#fff';
      ctx.fillRect(playerScreenX, playerScreenY, tile, tile);
    }

    ctx.fillStyle = currentChar.color || '#fff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(currentChar.name, playerScreenX + (tile / 2), playerScreenY - 5);
  }

  drawInteractionPrompt(ctx, camera, target) {
    if (!target) return;
    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const x = Math.round(target.x - camera.x);
    const y = Math.round(target.y - camera.y) + 9;
    const width = ctx.measureText(target.label).width + 12;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(x - width / 2, y - 9, width, 18);
    ctx.fillStyle = '#fff';
    ctx.fillText(target.label, x, y);
    ctx.restore();
  }

  drawFloatingTexts(ctx, canvas, camera, floatingTexts) {
    if (floatingTexts && floatingTexts.length > 0) {
      ctx.save();
      for (const text of floatingTexts) {
        ctx.globalAlpha = text.alpha;
        ctx.fillStyle = text.color;
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 4;
        const screenX = text.x - camera.x;
        const screenY = text.y - camera.y;
        ctx.fillText(text.text, screenX, screenY);
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  drawHumanFrame(ctx, x, y, size, color, direction, frame) {
    ctx.clearRect(x, y, size, size);

    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(x + size/2, y + size - 4, size/3, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    const headR = 5;
    const bodyH = 12;
    const bodyW = 8;
    const centerX = x + size/2;
    const baseY = y + size/2;

    const swing = (frame === 0 || frame === 2) ? 2 : -2;

    ctx.fillStyle = color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(centerX, baseY - 10, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(centerX - bodyW/2, baseY - bodyH/2, bodyW, bodyH);
    ctx.strokeRect(centerX - bodyW/2, baseY - bodyH/2, bodyW, bodyH);

    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(centerX - bodyW/2, baseY - bodyH/2 + 3);
    ctx.lineTo(centerX - bodyW/2 - 6, baseY - bodyH/2 + 3 + (direction === 1 ? swing : direction === 2 ? -swing : swing));
    ctx.moveTo(centerX + bodyW/2, baseY - bodyH/2 + 3);
    ctx.lineTo(centerX + bodyW/2 + 6, baseY - bodyH/2 + 3 + (direction === 1 ? -swing : direction === 2 ? swing : -swing));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX - 3, baseY + bodyH/2);
    ctx.lineTo(centerX - 3 + (direction === 1 ? -swing : direction === 2 ? swing : -swing), baseY + bodyH/2 + 8);
    ctx.moveTo(centerX + 3, baseY + bodyH/2);
    ctx.lineTo(centerX + 3 + (direction === 1 ? swing : direction === 2 ? -swing : swing), baseY + bodyH/2 + 8);
    ctx.stroke();

    ctx.fillStyle = '#000';
    if (direction === 0) {
      ctx.fillRect(centerX - 3, baseY - 12, 2, 2);
      ctx.fillRect(centerX + 1, baseY - 12, 2, 2);
    } else if (direction === 3) {
      ctx.fillRect(centerX - 3, baseY - 12, 2, 2);
      ctx.fillRect(centerX + 1, baseY - 12, 2, 2);
    } else if (direction === 1) {
      ctx.fillRect(centerX - 4, baseY - 12, 2, 2);
    } else if (direction === 2) {
      ctx.fillRect(centerX + 2, baseY - 12, 2, 2);
    }
  }
}
