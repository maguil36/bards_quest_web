// mapGristTorrent.js: the gristTorrent view of the per-player grist caches. Shown in the character window's Grist area
// (mapStatsAreas.js) and on the Alchemizer's Grist Cache page (mapAlchemizerPages.js). Each player is a peer column with
// one tile per grist type they hold or are moving. Downloads are one-way into the played character (the "you" column,
// gameState.currentCharacter): click a tile in another player's column, or drag it onto your own column, to download it.
// Your own tiles are not draggable and do nothing on click. The transfers themselves run in GameState
// (mapGristTransfers.js) and game.js calls refreshGristTorrents() while they move. Looks are in css/switch-torrent.css.
// Plain DOM, no inline styles (CSP).
import { GRIST_TYPES, GRIST_PLAYERS, gristLimit, gristSpeed, gristType, formatGristAmount, formatGristShort } from './mapGrist.js';
import { CHARACTERS } from './mapCharacters.js';
import { el } from './mapStrifeUI.js';
import { fillPlain } from '../gameKeys.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PAGE_SIZE = 4;
const REFRESH_MS = 150;
const FILTERS = [
  { id: 'all', label: 'All', dot: 'is-all', test: () => true },
  { id: 'downloading', label: 'Downloading', dot: 'is-down', test: (t) => t.state === 'active' },
  { id: 'paused', label: 'Paused', dot: 'is-paused', test: (t) => t.state === 'paused' },
  { id: 'finished', label: 'Finished', dot: 'is-finished', test: (t) => t.state === 'done' || t.state === 'stopped' }
];

// UI state shared by every view, so the page and filter survive a re-render.
const ui = { page: 0, filter: 'all', message: '', isError: false, messageFor: null };
const views = new Set();
let dragging = false;
let lastRefresh = -Infinity;
let trailTimer = null; // the one pending trailing refresh, so the last change inside a throttle window still shows
let gradientSeq = 0;

const nameOf = (id) => CHARACTERS[id]?.name || id;
const colorOf = (id) => CHARACTERS[id]?.color || '#888';
const typeName = (type) => gristType(type)?.name || type;
const isLive = (t) => t.state === 'active' || t.state === 'paused';
const pct = (part, whole) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0);

// Current character first, then the other online players in roster order, then the offline ones.
function orderedPlayers(gs) {
  const cur = gs.currentCharacter;
  const online = GRIST_PLAYERS.filter((id) => id !== cur && gs.gristPeerOnline(id));
  const offline = GRIST_PLAYERS.filter((id) => !gs.gristPeerOnline(id));
  return [...(gs.gristPeerOnline(cur) ? [cur] : []), ...online, ...offline];
}

// The tiles of a player: the types held, plus any type with a running or paused download in or out.
function tilesFor(gs, id) {
  return GRIST_TYPES.filter((t) => gs.getGrist(t.id, id) > 0
    || gs.gristTransfers.some((x) => isLive(x) && x.type === t.id && (x.from === id || x.to === id)));
}

// Seeding: a running download goes out of the tile. Leeching: one comes in. Paused: only paused downloads touch it,
// and the sender (paused-seed, green dashes) is told apart from the receiver (paused-leech, red dashes).
function tileClasses(gs, id, type) {
  const cls = ['gt-tile'];
  const live = gs.gristTransfers.filter((x) => isLive(x) && x.type === type);
  if (live.some((x) => x.state === 'active' && x.from === id)) cls.push('is-seeding');
  else if (live.some((x) => x.state === 'active' && x.to === id)) cls.push('is-leeching');
  else if (live.some((x) => x.from === id)) cls.push('is-paused-seed');
  else if (live.some((x) => x.to === id)) cls.push('is-paused-leech');
  if (id === gs.currentCharacter) cls.push('is-own');
  return cls;
}

// Decides when the DOM must be rebuilt. Amounts and speeds only change text and widths, so paint() handles those.
function structureKey(gs) {
  const order = orderedPlayers(gs);
  const shown = order.slice(ui.page * PAGE_SIZE, ui.page * PAGE_SIZE + PAGE_SIZE);
  return JSON.stringify([
    ui.page,
    ui.filter,
    gs.currentCharacter,
    order.map((id) => (gs.gristPeerOnline(id) ? 1 : 0)),
    shown.map((id) => tilesFor(gs, id).map((t) => t.id)),
    gs.gristTransfers.map((t) => [t.id, t.state])
  ]);
}

function visibleTransfers(gs) {
  const test = FILTERS.find((f) => f.id === ui.filter).test;
  return gs.gristTransfers.filter(test).sort((a, b) => b.id - a.id);
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function hexPoints(cx, cy, r) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

// The green gem with the white down-arrow. Each logo gets its own gradient id.
function logoSvg() {
  const gradId = `gt-grad-${++gradientSeq}`;
  const svg = svgEl('svg', { class: 'gt-logo', viewBox: '0 0 34 34', 'aria-hidden': 'true' });
  const defs = svgEl('defs');
  const grad = svgEl('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(svgEl('stop', { offset: 0, 'stop-color': '#5fdc52' }), svgEl('stop', { offset: 1, 'stop-color': '#1e9e26' }));
  defs.append(grad);
  svg.append(
    defs,
    svgEl('polygon', { points: hexPoints(17, 17, 16), fill: `url(#${gradId})`, stroke: '#17802a', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
    svgEl('path', { d: 'M14 8h6v8h4l-7 8-7-8h4z', fill: '#fff' })
  );
  return svg;
}

// The spirograph rosette of a peer: eight thin ellipses turned in 22.5 degree steps.
function rosetteSvg(color) {
  const svg = svgEl('svg', { class: 'gt-rosette', viewBox: '0 0 26 26', 'aria-hidden': 'true' });
  for (let i = 0; i < 8; i++) {
    svg.append(svgEl('ellipse', { cx: 13, cy: 13, rx: 11, ry: 5, transform: `rotate(${i * 22.5} 13 13)`, fill: 'none', stroke: color, 'stroke-width': 1 }));
  }
  return svg;
}

function iconEl(src) {
  const pic = document.createElement('img');
  pic.src = src;
  pic.alt = '';
  pic.draggable = false;
  return pic;
}

// ---- Building the DOM (render) ----

function renderView(view) {
  const gs = view.gs;
  const order = orderedPlayers(gs);
  const pages = Math.max(1, Math.ceil(order.length / PAGE_SIZE));
  ui.page = Math.min(Math.max(ui.page, 0), pages - 1);
  const shown = order.slice(ui.page * PAGE_SIZE, ui.page * PAGE_SIZE + PAGE_SIZE);
  const peers = el('div', 'gt-peers');
  peers.append(...shown.map((id) => peerColumn(view, id)));
  view.root.replaceChildren(headEl(order.length, pages), peers, el('div', 'gt-msg'), bottomEl(view));
  view.key = structureKey(gs);
  paint(view);
}

function headEl(count, pages) {
  const head = el('div', 'gt-head');
  head.append(logoSvg(), el('span', 'gt-word', 'gristTorrent'));
  if (count > PAGE_SIZE) {
    const start = ui.page * PAGE_SIZE + 1;
    const end = Math.min(count, start + PAGE_SIZE - 1);
    const pager = el('div', 'gt-pager');
    pager.append(
      pagerButton('◀', 'Previous players', ui.page > 0, -1),
      el('span', '', `${start}–${end} of ${count}`),
      pagerButton('▶', 'Next players', ui.page < pages - 1, 1)
    );
    head.append(pager);
  }
  return head;
}

function pagerButton(glyph, title, enabled, dir) {
  const b = el('button', 'gt-pager-btn', glyph);
  b.type = 'button';
  b.title = title;
  b.disabled = !enabled;
  b.addEventListener('click', () => { ui.page += dir; renderAll(); });
  return b;
}

function peerColumn(view, id) {
  const gs = view.gs;
  const online = gs.gristPeerOnline(id);
  const col = el('div', 'gt-peer');
  col.dataset.peer = id;
  const head = el('button', 'gt-peer-head');
  head.type = 'button';
  const names = el('span', 'gt-peer-text');
  names.append(el('span', 'gt-peer-name', nameOf(id)), el('span', 'gt-status'));
  head.append(rosetteSvg(colorOf(id)), names);
  // The limit shown is a regular type's (Isabela's Build and Zillium differ).
  head.title = `${nameOf(id)}: downloads ${gristSpeed(id)} grist/s, split between running downloads. Limit ${formatGristAmount(gristLimit(id, 'amber'))} per grist.`;
  const body = el('div', 'gt-peer-tiles');
  const tiles = online ? tilesFor(gs, id) : [];
  if (!online) body.append(el('div', 'gt-off', 'offline'));
  else if (!tiles.length) body.append(el('div', 'gt-off', 'no grist'));
  for (const t of tiles) body.append(tileEl(gs, id, t.id));
  col.append(head, body);
  col.addEventListener('click', (e) => columnClick(view, id, e));
  col.addEventListener('dragover', (e) => columnDragOver(id, gs, e));
  col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('is-dragover'); });
  col.addEventListener('drop', (e) => columnDrop(view, id, e));
  return col;
}

// A tile of another player is draggable and clickable; the played character's own tiles are neither (see columnClick).
function tileEl(gs, id, type) {
  const tile = el('button', 'gt-tile');
  tile.type = 'button';
  tile.draggable = id !== gs.currentCharacter;
  tile.dataset.peer = id;
  tile.dataset.type = type;
  const main = el('div', 'gt-tile-main');
  const bar = el('div', 'gt-bar');
  bar.append(el('div', 'gt-fill'));
  main.append(bar, el('div', 'gt-num'));
  tile.append(iconEl(gristType(type).icon), main);
  tile.addEventListener('dragstart', (e) => {
    dragging = true;
    e.dataTransfer.setData('text/plain', `gt:${id}:${type}`);
    e.dataTransfer.effectAllowed = 'move';
  });
  tile.addEventListener('dragend', endDrag);
  return tile;
}

function bottomEl(view) {
  const bottom = el('div', 'gt-bottom');
  const filters = el('div', 'gt-filters');
  for (const f of FILTERS) {
    const b = el('button', 'gt-filter');
    b.type = 'button';
    b.dataset.filter = f.id;
    b.append(el('i', `gt-dot ${f.dot}`), el('span', 'gt-filter-text'));
    b.addEventListener('click', () => { ui.filter = f.id; renderAll(); });
    filters.append(b);
  }
  bottom.append(filters, tableEl(view));
  return bottom;
}

function tableEl(view) {
  const gs = view.gs;
  const table = el('div', 'gt-table');
  const head = el('div', 'gt-cols gt-thead');
  // The actions cell holds the Clear link while any transfer has finished.
  const acts = el('div', 'gt-c-act');
  if (gs.gristTransfers.some(FILTERS.find((f) => f.id === 'finished').test)) {
    const clear = el('button', 'gt-clear', 'Clear');
    clear.type = 'button';
    clear.title = 'Clear finished';
    clear.addEventListener('click', () => { gs.clearFinishedGristTransfers(); renderAll(); });
    acts.append(clear);
  }
  head.append(el('div', 'gt-c-grist', 'Grist'), el('div', 'gt-c-route', 'From → To'), el('div', 'gt-c-speed', 'Speed'),
    el('div', 'gt-c-done', 'Downloaded'), acts);
  const body = el('div', 'gt-tbody');
  const rows = visibleTransfers(gs);
  if (!rows.length) {
    body.append(el('div', 'gt-none', gs.gristTransfers.length ? 'Nothing in this filter.' : fillPlain(`{Click} another player's grist to download it to ${nameOf(gs.currentCharacter)}.`)));
  }
  for (const t of rows) body.append(rowEl(gs, t));
  table.append(head, body);
  return table;
}

function rowEl(gs, t) {
  const row = el('div', 'gt-cols gt-row');
  row.dataset.id = t.id;
  const done = el('div', 'gt-c-done');
  const track = el('div', 'gt-track');
  track.append(el('i'));
  done.append(el('span'), track);
  const grist = el('div', 'gt-c-grist');
  grist.append(iconEl(gristType(t.type).icon));
  row.append(grist, el('div', 'gt-c-route', `${nameOf(t.from)} → ${nameOf(t.to)}`), el('div', 'gt-c-speed'), done, actionsEl(gs, t));
  return row;
}

function actionsEl(gs, t) {
  const acts = el('div', 'gt-c-act');
  const button = (glyph, title, action, cls = '') => {
    const b = el('button', cls ? `gt-act ${cls}` : 'gt-act', glyph);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', () => { action(); renderAll(); });
    return b;
  };
  if (t.state === 'active') {
    // The pause glyph is a pair of bars, drawn smaller (gt-act-pause) so the three action glyphs look the same size.
    acts.append(button('❚❚', 'Pause', () => gs.pauseGristTransfer(t.id), 'gt-act-pause'), button('✕', 'Cancel', () => gs.cancelGristTransfer(t.id)));
  } else if (t.state === 'paused') {
    acts.append(button('▶', 'Resume', () => gs.resumeGristTransfer(t.id)), button('✕', 'Cancel', () => gs.cancelGristTransfer(t.id)));
  } else {
    acts.append(button('✕', 'Remove', () => gs.removeGristTransfer(t.id)));
  }
  return acts;
}

// ---- Painting: text, widths and classes on the existing DOM ----

function paint(view) {
  const gs = view.gs;
  const root = view.root;
  for (const col of root.querySelectorAll('.gt-peer')) paintColumn(gs, col);
  for (const tile of root.querySelectorAll('.gt-tile')) paintTile(gs, tile);
  const byId = new Map(gs.gristTransfers.map((t) => [String(t.id), t]));
  for (const row of root.querySelectorAll('.gt-row')) {
    const t = byId.get(row.dataset.id);
    if (t) paintRow(gs, row, t);
  }
  for (const f of FILTERS) {
    const b = root.querySelector(`.gt-filter[data-filter="${f.id}"]`);
    if (!b) continue;
    const n = gs.gristTransfers.filter(f.test).length;
    b.classList.toggle('is-on', ui.filter === f.id);
    b.querySelector('.gt-filter-text').textContent = `${f.label} (${n})`;
  }
  // A message about the last download belongs to the character who started it: a switch brings the hint back.
  if (ui.messageFor !== gs.currentCharacter) {
    ui.message = '';
    ui.isError = false;
    ui.messageFor = gs.currentCharacter;
  }
  const msg = root.querySelector('.gt-msg');
  if (msg) {
    msg.textContent = ui.message || fillPlain(`{Click} another player's grist to download it to ${nameOf(gs.currentCharacter)}`);
    msg.classList.toggle('is-error', ui.isError);
    msg.classList.toggle('is-hint', !ui.message);
  }
}

function paintColumn(gs, col) {
  const id = col.dataset.peer;
  const online = gs.gristPeerOnline(id);
  const you = id === gs.currentCharacter;
  col.classList.toggle('is-offline', !online);
  col.classList.toggle('is-you', you);
  col.querySelector('.gt-status').textContent = `${you ? 'you · ' : ''}${gs.gristPeerStatus(id)} · ${gristSpeed(id)} g/s`;
}

function paintTile(gs, tile) {
  const id = tile.dataset.peer;
  const type = tile.dataset.type;
  const held = gs.getGrist(type, id);
  const limit = gristLimit(id, type);
  tile.className = tileClasses(gs, id, type).join(' ');
  const hint = id === gs.currentCharacter ? '' : fillPlain(` — {click} to download to ${nameOf(gs.currentCharacter)}`);
  tile.title = `${typeName(type)}: ${formatGristAmount(held)} / ${formatGristAmount(limit)}${hint}`;
  tile.querySelector('.gt-fill').style.width = `${pct(held, limit)}%`;
  tile.querySelector('.gt-num').textContent = held < 100000 ? formatGristAmount(held) : formatGristShort(held);
}

function paintRow(gs, row, t) {
  const speed = row.querySelector('.gt-c-speed');
  speed.classList.toggle('is-reason', t.state === 'stopped');
  if (t.state === 'active') speed.textContent = `${Math.round(gs.gristTransferRate(t))} g/s`;
  else if (t.state === 'paused') speed.textContent = 'paused';
  else if (t.state === 'done') speed.textContent = 'done';
  else speed.textContent = t.reason || 'stopped';
  row.querySelector('.gt-c-done span').textContent = `${formatGristAmount(t.moved)} / ${formatGristAmount(t.total)}`;
  row.querySelector('.gt-track i').style.width = `${pct(t.moved, t.total)}%`;
}

// ---- Actions ----

function renderAll() {
  for (const view of [...views]) {
    if (view.root.isConnected) renderView(view);
    else views.delete(view);
  }
}

function updateView(view) {
  const key = structureKey(view.gs);
  // While a tile is being dragged the DOM stays put (the drag source must survive); the rebuild comes after the drop.
  if (key === view.key || dragging) paint(view);
  else renderView(view);
}

// Starts (or tops up) a download and says what happened in the message line.
function sendTo(gs, from, to, type) {
  const res = gs.startGristTransfer(from, to, type);
  ui.isError = !res.ok;
  ui.messageFor = to;
  ui.message = res.ok ? `Downloading ${typeName(type)}: ${nameOf(from)} → ${nameOf(to)}` : res.reason;
}

// A click on a tile in another online player's column downloads it to the played character. Own tiles do nothing.
function columnClick(view, id, e) {
  const gs = view.gs;
  if (!gs.gristPeerOnline(id) || id === gs.currentCharacter) return;
  const tile = e.target.closest('.gt-tile');
  if (!tile) return;
  sendTo(gs, id, gs.currentCharacter, tile.dataset.type);
  renderAll();
}

// Only the played character's column accepts a drop; every other column is not a drop target.
function columnDragOver(id, gs, e) {
  if (!dragging || id !== gs.currentCharacter || !gs.gristPeerOnline(id)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('is-dragover');
}

function columnDrop(view, id, e) {
  if (id !== view.gs.currentCharacter) return;
  e.preventDefault();
  e.currentTarget.classList.remove('is-dragover');
  dragging = false;
  const [tag, from, type] = (e.dataTransfer.getData('text/plain') || '').split(':');
  if (tag === 'gt' && from && type) sendTo(view.gs, from, id, type);
  renderAll();
}

function endDrag() {
  dragging = false;
  for (const view of views) view.root.querySelectorAll('.is-dragover').forEach((n) => n.classList.remove('is-dragover'));
  renderAll();
}

// ---- Exports ----

// The torrent view for one GameState. The caller appends the returned root, which fills its parent.
export function gristTorrentEl(gameState) {
  const view = { gs: gameState, root: el('div', 'gt'), key: null };
  views.add(view);
  renderView(view);
  return view.root;
}

// Called once per frame while transfers run (game.js), and after any change. Throttled; live views only. A call inside
// the throttle window schedules one trailing refresh for the end of the window, so the last change is always shown.
export function refreshGristTorrents() {
  const now = performance.now();
  if (now - lastRefresh < REFRESH_MS) {
    if (trailTimer === null) trailTimer = setTimeout(runRefresh, REFRESH_MS - (now - lastRefresh));
    return;
  }
  runRefresh();
}

function runRefresh() {
  if (trailTimer !== null) clearTimeout(trailTimer);
  trailTimer = null;
  lastRefresh = performance.now();
  for (const view of [...views]) {
    if (view.root.isConnected) updateView(view);
    else views.delete(view);
  }
}
