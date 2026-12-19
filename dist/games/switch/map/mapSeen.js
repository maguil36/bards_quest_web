// mapSeen.js: seen tiles, the game's "fog of memory". Every tile of the world grid that has been in the party's line of
// sight is remembered (one bit per tile, shared by every character, saved as base64 in the save as `seenTiles`).
// Tiles never seen are drawn with a faint dark overlay (drawUnseen, called by GameRenderer after the world is drawn).
// Only tiles on the player's floor are marked or darkened. The walls that stop sight are marked too (clearLine does not
// test its end tile), so room walls look as they always did.
// Docs: docs/game-switch-map-renderer.md ("Seen tiles").

const OVERLAY = 'rgba(0, 0, 0, 0.22)';

// The bit for a world tile (row-major over the world grid).
const bitOf = (game, col, row) => row * game.mapCols + col;

// The record for the world grid, created (empty) when missing or the wrong size. Null before the world is loaded.
export function ensureSeen(game) {
  if (!game.mapRows || !game.mapCols) return null;
  const gs = game.gameState;
  const size = Math.ceil((game.mapRows * game.mapCols) / 8);
  if (!gs.seenTiles || gs.seenTiles.length !== size) gs.seenTiles = new Uint8Array(size);
  return gs.seenTiles;
}

export function isSeen(game, col, row) {
  const bits = game.gameState.seenTiles;
  if (!bits || col < 0 || row < 0 || col >= game.mapCols || row >= game.mapRows) return false;
  const i = bitOf(game, col, row);
  return (bits[i >> 3] & (1 << (i & 7))) !== 0;
}

function setSeen(game, bits, col, row) {
  const i = bitOf(game, col, row);
  bits[i >> 3] |= 1 << (i & 7);
}

// Is a tile inside a floor rect (tile units, see game.rooms)?
const inFloor = (floor, col, row) =>
  col >= floor.x && col < floor.x + floor.width && row >= floor.y && row < floor.y + floor.height;

// Marks every tile on the player's floor that the player can see from where they stand: the tile itself and its 8
// neighbours always, and every tile in the view (camera now and where it is heading, plus a 1-tile margin) whose line
// of sight is clear (through closed gate bars, like Opal's teleport). Returns how many tiles became seen.
export function updateSeen(game) {
  const bits = ensureSeen(game);
  const { player, tileSize: t, camera, mapInteractions } = game;
  const floor = game.getFloorAt(player.x + player.width / 2, player.y + player.height / 2);
  if (!bits || !floor) return 0;

  const before = countBits(bits);
  const me = { col: Math.round(player.x / t), row: Math.round(player.y / t) };
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const col = me.col + dc;
      const row = me.row + dr;
      if (inFloor(floor, col, row)) setSeen(game, bits, col, row);
    }
  }

  // The view: where the camera is now and where it is easing to, so tiles that come into view are covered.
  const target = mapInteractions.cameraTarget();
  const x0 = Math.min(camera.x, target.x);
  const x1 = Math.max(camera.x, target.x) + camera.width;
  const y0 = Math.min(camera.y, target.y);
  const y1 = Math.max(camera.y, target.y) + camera.height;
  const c0 = Math.max(floor.x, Math.floor(x0 / t) - 1);
  const c1 = Math.min(floor.x + floor.width - 1, Math.ceil(x1 / t) + 1);
  const r0 = Math.max(floor.y, Math.floor(y0 / t) - 1);
  const r1 = Math.min(floor.y + floor.height - 1, Math.ceil(y1 / t) + 1);

  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      if (isSeen(game, col, row)) continue;
      if (mapInteractions.clearLine(me, { col, row }, { throughBars: true })) setSeen(game, bits, col, row);
    }
  }
  return countBits(bits) - before;
}

// Called every frame by MapOrchestrator. Does the work only when the player's tile or floor changed (a step, stairs,
// a teleport, a party switch, a load). Saves when new tiles were revealed, so the record survives a reload.
export function trackSeen(game) {
  const { player, tileSize: t } = game;
  const floor = game.getFloorAt(player.x + player.width / 2, player.y + player.height / 2);
  const key = `${floor ? floor.id : ''}:${Math.round(player.x / t)}:${Math.round(player.y / t)}`;
  if (key === game.seenKey) return;
  game.seenKey = key;
  if (updateSeen(game) > 0) game.gameState.save();
}

function countBits(bits) {
  let n = 0;
  for (let i = 0; i < bits.length; i++) {
    let v = bits[i];
    while (v) { v &= v - 1; n++; }
  }
  return n;
}

// Number of seen tiles in the world, or in one floor when floorId is given.
export function seenCount(game, floorId = null) {
  const floor = floorId ? game.rooms.find((f) => f.id === floorId) : null;
  let n = 0;
  for (let row = 0; row < game.mapRows; row++) {
    for (let col = 0; col < game.mapCols; col++) {
      if (floorId && (!floor || !inFloor(floor, col, row))) continue;
      if (isSeen(game, col, row)) n++;
    }
  }
  return n;
}

// Debug: marks every world tile seen, or forgets them all and re-marks what the player sees from where they stand.
export function revealAll(game) {
  const bits = ensureSeen(game);
  if (bits) bits.fill(0xff);
}

export function resetSeen(game) {
  const bits = ensureSeen(game);
  if (bits) bits.fill(0);
  game.seenKey = null;
  updateSeen(game);
}

// Save format: the bitset as a base64 string, or null. An old save without the field loads as null (nothing seen yet).
export function encodeSeen(bits) {
  if (!bits) return null;
  let text = '';
  for (let i = 0; i < bits.length; i++) text += String.fromCharCode(bits[i]);
  return btoa(text);
}

export function decodeSeen(text) {
  if (typeof text !== 'string' || !text) return null;
  try {
    const raw = atob(text);
    const bits = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bits[i] = raw.charCodeAt(i);
    return bits;
  } catch (e) {
    return null;
  }
}

// Draws the dark overlay over every unseen tile of the floor that is on screen, in one path (one fill call).
// Tiles are placed exactly as GameRenderer.drawMapTiles places them. A missing record draws every tile as unseen.
export function drawUnseen(ctx, canvas, camera, floor, bits, cols, t) {
  if (!floor) return;
  const c0 = Math.max(floor.x, Math.floor(camera.x / t));
  const c1 = Math.min(floor.x + floor.width, Math.ceil((camera.x + canvas.width) / t));
  const r0 = Math.max(floor.y, Math.floor(camera.y / t));
  const r1 = Math.min(floor.y + floor.height, Math.ceil((camera.y + canvas.height) / t));
  ctx.fillStyle = OVERLAY;
  ctx.beginPath();
  for (let row = r0; row < r1; row++) {
    for (let col = c0; col < c1; col++) {
      if (bits) {
        const i = row * cols + col;
        if (bits[i >> 3] & (1 << (i & 7))) continue;
      }
      ctx.rect(Math.floor(col * t - camera.x), Math.floor(row * t - camera.y), t, t);
    }
  }
  ctx.fill();
}

// Classic-script renderer (map/mapRenderer.js) reads this, like DerseArt.
window.MapSeen = { drawUnseen };
