// Renders the Switch map plan to docs/switch-map-plan/index.html.
// Run from the repo root: node docs/switch-map-plan/render.mjs
import { writeFileSync } from 'node:fs';
import { FLOORS as BASE } from '../../public/games/switch/map/floors/base.js';
import { FLOORS as WEST } from '../../public/games/switch/map/floors/west.js';
import { FLOORS as EAST } from '../../public/games/switch/map/floors/east.js';
import { NOTES, PROPOSED, INTRO } from './notes.mjs';
import { ROUND3_FLOORS } from './round3Floors.mjs';
import { ROUND3_INTRO, ROUND3_NOTES } from './round3Notes.mjs';
import { formatGristAmount } from '../../public/games/switch/map/mapGrist.js';

const T = 16;
const floors = [...BASE, ...WEST, ...EAST];
const CHAR = {
    1: ['opal', 'Opal', '#e8e8e8'], 2: ['austine', 'Austine', '#00b35c'], 3: ['alexis', 'Alexis', '#b04ad0'],
    4: ['tyson', 'Tyson', '#7aa83a'], 5: ['chloe', 'Chloe', '#4ac925'], 6: ['isabela', 'Isabela', '#e03030'],
    7: ['nicholas', 'Nicholas', '#f2a400'], 8: ['victor', 'Victor', '#ff5050'],
};
const BOSS = { hb: 'HB', ss: 'SS', dd: 'DD', cd: 'CD' };
// Stronger Derse enemies on the plan: an agent (a) and an archagent (A).
const ELITE = { derseAgent: ['#e07020', 'a'], derseArchagent: ['#6a0a2a', 'A'] };
// Chest items that were only placeholders; the plan turns them into grist.
const PLACEHOLDERS = ['puzzlePiece', 'shieldOfValor', 'heroicSword', 'healingTool', 'opalMap', 'austineMap'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rowName = y => { let s = ''; for (let n = y + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

function listByMarker(floor) {
    const lists = { S: 'signs', C: 'chests', E: 'guards', P: 'plates', L: 'levers', K: 'seals', G: 'gates', r: 'rockPlates', x: 'fragileGaps', y: 'frames' };
    const idx = {}, out = [];
    floor.rows.forEach((row, y) => [...row].forEach((m, x) => {
        let data;
        if (lists[m]) data = (floor[lists[m]] || [])[idx[m] = (idx[m] ?? -1) + 1];
        if (m === '^' || m === 'v') data = floor.stairs[idx.st = (idx.st ?? -1) + 1];
        out.push({ x, y, m, data });
    }));
    return out;
}

function svgFor(floor, extra = {}) {
    const w = floor.rows[0].length, h = floor.rows.length;
    const cells = listByMarker(floor);
    const parts = [];
    const rect = (x, y, fill, more = '') => parts.push(`<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" fill="${fill}" ${more}/>`);
    const text = (x, y, s, fill = '#fff', size = 10, anchor = 'middle', weight = 'bold') =>
        parts.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" font-family="Menlo,monospace">${esc(s)}</text>`);
    const labels = [];

    for (const { x, y, m } of cells) {
        const checker = (x + y) % 2 ? '#3d2b5c' : '#46326a';
        if (m === '#') rect(x, y, '#1a1226');
        else if (m === '*') { rect(x, y, '#1a1226'); parts.push(`<circle cx="${x * T + 8}" cy="${y * T + 8}" r="4" fill="#c58bff"/>`); }
        // A floor with windows: true draws its void as see-through windows (Opal warps across, nobody walks).
        else if (m === '~') rect(x, y, floor.windows ? '#0d3b4f' : '#05040a', floor.windows ? 'stroke="#6fe3ff" stroke-dasharray="2,2"' : '');
        else if (m === '=') rect(x, y, '#7a2a86');
        else if (m === 'o') rect(x, y, '#05040a', 'stroke="#ff8a3d" stroke-dasharray="2,2"');
        // A deep gap: Isabela fills it like a gap, but it costs 100 Build grist (ten clicks of hers).
        else if (m === 'O') { rect(x, y, '#05040a', 'stroke="#ff3d3d" stroke-width="1.5" stroke-dasharray="2,2"'); parts.push(`<text x="${x * T + 8}" y="${y * T + 11}" fill="#ff7a5a" font-size="7" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">100</text>`); }
        // A bridge a lever breaks (x): a gap Isabela fills, which falls away for good when its lever is pulled.
        else if (m === 'x') { rect(x, y, '#05040a', 'stroke="#ff8a3d" stroke-dasharray="2,2"'); parts.push(`<path d="M${x * T + 4} ${y * T + 4} L${x * T + 12} ${y * T + 12} M${x * T + 12} ${y * T + 4} L${x * T + 4} ${y * T + 12}" stroke="#ff4040" stroke-width="1.6"/>`); }
        // A bridge frame (y): open sky until its lever is pulled, then a gap she can fill.
        else if (m === 'y') { rect(x, y, '#05040a'); parts.push(`<rect x="${x * T + 2.5}" y="${y * T + 2.5}" width="11" height="11" fill="none" stroke="#6fe3ff" stroke-width="1" stroke-dasharray="1.5,1.5"/>`); }
        // A pet flap: a wall with a small door only Chloe's pet fits through.
        else if (m === 'f') { rect(x, y, '#1a1226'); parts.push(`<path d="M${x * T + 4} ${y * T + 15} v-6 a4 4 0 0 1 8 0 v6 z" fill="#ff9ad5"/>`); }
        // Mirrors (plan only): solid; nobody walks through them.
        else if (m === '/' || m === '\\') { rect(x, y, checker); parts.push(m === '/' ? `<line x1="${x * T + 2}" y1="${y * T + 14}" x2="${x * T + 14}" y2="${y * T + 2}" stroke="#bff3ff" stroke-width="2.5"/>` : `<line x1="${x * T + 2}" y1="${y * T + 2}" x2="${x * T + 14}" y2="${y * T + 14}" stroke="#bff3ff" stroke-width="2.5"/>`); }
        // Fixed bars: a wall you can see (and so warp) through. Nobody walks through and they never open.
        else if (m === '|') { rect(x, y, '#2a2238'); for (let i = 3; i < 16; i += 4) parts.push(`<line x1="${x * T + i}" y1="${y * T}" x2="${x * T + i}" y2="${y * T + 16}" stroke="#8a8a99" stroke-width="1.2"/>`); }
        else rect(x, y, checker);
    }
    // Coordinate grid: faint lines on every cell edge, brighter every 5th.
    for (let x = 0; x <= w; x++) {
        const major = x % 5 === 0;
        parts.push(`<line x1="${x * T}" y1="0" x2="${x * T}" y2="${h * T}" stroke="${major ? '#f0c419' : '#000'}" stroke-width="${major ? 0.8 : 0.6}" opacity="${major ? 0.3 : 0.35}"/>`);
    }
    for (let y = 0; y <= h; y++) {
        const major = y % 5 === 0;
        parts.push(`<line x1="0" y1="${y * T}" x2="${w * T}" y2="${y * T}" stroke="${major ? '#f0c419' : '#000'}" stroke-width="${major ? 0.8 : 0.6}" opacity="${major ? 0.3 : 0.35}"/>`);
    }
    // Zones (scaffolding step): a numbered, tinted area per part of the floor, with a dashed edge.
    for (const z of floor.zones || []) {
        const zx = z.x0 * T, zy = z.y0 * T, zw = (z.x1 - z.x0 + 1) * T, zh = (z.y1 - z.y0 + 1) * T;
        for (const c of cells) {
            if (c.x < z.x0 || c.x > z.x1 || c.y < z.y0 || c.y > z.y1 || c.m === '#' || c.m === '*') continue;
            parts.push(`<rect x="${c.x * T}" y="${c.y * T}" width="${T}" height="${T}" fill="${z.color}" fill-opacity="0.2"/>`);
        }
        parts.push(`<rect x="${zx + 1}" y="${zy + 1}" width="${zw - 2}" height="${zh - 2}" fill="none" stroke="${z.color}" stroke-width="1.5" stroke-dasharray="5,3"/>`);
        const [bx, by] = z.badge ? [z.badge[0] * T + 8, z.badge[1] * T + 8] : [zx + 10, zy + 10];
        parts.push(`<circle cx="${bx}" cy="${by}" r="8" fill="${z.color}"/>`);
        text(bx, by + 4, String(z.n), '#000', 11);
    }
    for (const { x, y, m, data } of cells) {
        const cx = x * T + 8, cy = y * T + 8;
        if (extra.hide?.includes(m) || extra.hideAt?.includes(`${x},${y}`)) continue;
        if (m === 'B') parts.push(`<circle cx="${cx}" cy="${cy}" r="6.5" fill="#8d8d99" stroke="#555"/>`);
        if (m === 'R') parts.push(`<rect x="${x * T + 2}" y="${y * T + 2}" width="12" height="12" fill="#8a5a33"/>`);
        // A rock on a plate (r): its weight holds the plate down until Alexis smashes it.
        if (m === 'r') parts.push(`<rect x="${x * T + 1}" y="${y * T + 1}" width="14" height="14" fill="none" stroke="#ff9a3d" stroke-width="1.5"/><rect x="${x * T + 3.5}" y="${y * T + 3.5}" width="9" height="9" fill="#8a5a33"/>`);
        if (m === 'K') {
            // A seal with only: 'austine' opens for him alone (by hand, or at once with the amulet); its letter is the lock type.
            const LOCK = { neighbor: '+', rowcol: 'x', diag: '/', block: '#', mixed: '?' };
            parts.push(`<rect x="${x * T + 1}" y="${y * T + 1}" width="14" height="14" fill="${data?.only ? '#035e1a' : '#0b5d33'}" ${data?.only ? 'stroke="#00ff6a" stroke-width="1.5"' : ''}/>`);
            text(cx, cy + 4, data?.only ? (LOCK[data.puzzleType] || 'K') : 'K', '#7dffb0');
        }
        if (m === 'D') {   // an entrance door to the outside (plan marker; data in floor.doors)
            parts.push(`<rect x="${x * T + 1}" y="${y * T + 1}" width="14" height="14" fill="#6b3f1f" stroke="#f0c419" stroke-width="1.5"/>`);
            const door = (floor.doors || [])[cells.filter(c => c.m === 'D').findIndex(c => c.x === x && c.y === y)];
            const name = door?.label ?? 'entrance door';
            if (name) labels.push([cx + (x + 1 < w && floor.rows[y][x + 1] === 'D' ? 8 : 0), y === 0 ? cy + 22 : cy - 10, name, '#f0c419']);
        }
        if (m === 'L') { parts.push(`<rect x="${x * T + 3}" y="${y * T + 3}" width="10" height="10" fill="#d4a017"/>`); text(cx, cy + 4, 'L', '#000'); }
        if (m === 'P') {
            // A dreamer's plate (only: id, so far just Chloe's large plate) is drawn in that dreamer's colour and labelled.
            const who = data?.only && Object.values(CHAR).find(([id]) => id === data.only);
            // Plate kinds: hold (only while held, orange) and lever (flips a lever that keeps the door open, gold).
            // A timed plate (data.timed, seconds) keeps its gate open that long after you step off; it is cyan.
            const edge = who ? who[2] : data?.timed ? '#3df0ff' : data?.petOnly ? '#ff9ad5' : data?.hold ? '#ff9a3d' : data?.latch ? '#f0c419' : '#9fe0ff';
            parts.push(`<rect x="${x * T + 2}" y="${y * T + 2}" width="12" height="12" fill="${who ? who[2] + '55' : 'none'}" stroke="${edge}" stroke-width="2"/>`);
            if (who && !data.planNoLabel) labels.push([cx, cy + 20, `${who[1]}'s plate (large)`, who[2]]);
        }
        if (m === 'Z') { parts.push(`<rect x="${x * T + 2}" y="${y * T + 2}" width="12" height="12" fill="#6b6b80" stroke="#fff"/>`); text(cx, cy + 4, 'Z', '#fff'); }
        if (m === 'H') parts.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#000" stroke="#8d8d99" stroke-width="2"/>`);
        // Gates: bars (see-through, Opal warps across), a shutter (data.shutter: a window while open, a wall when shut)
        // or a solid door (data.solid: blocks sight while shut).
        if (m === 'G' && data?.shutter) { rect(x, y, '#0d3b4f', 'stroke="#6fe3ff" stroke-dasharray="2,2"'); parts.push(`<rect x="${x * T + 1}" y="${y * T + 1}" width="${T - 2}" height="${T - 2}" fill="none" stroke="#ff7a7a" stroke-width="1"/>`); }
        else if (m === 'G' && data?.solid) { rect(x, y, '#5a4636'); parts.push(`<rect x="${x * T + 2}" y="${y * T + 2}" width="${T - 4}" height="${T - 4}" fill="none" stroke="#bbb" stroke-width="1.2"/>`); }
        else if (m === 'G') { parts.push(`<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" fill="#555"/>`); for (let i = 3; i < 16; i += 4) parts.push(`<line x1="${x * T + i}" y1="${y * T}" x2="${x * T + i}" y2="${y * T + 16}" stroke="#bbb"/>`); }
        if (m === 'S') { parts.push(`<rect x="${x * T + 3}" y="${y * T + 4}" width="10" height="7" fill="#d8c28a"/>`); }
        if (m === 'C') {
            parts.push(`<rect x="${x * T + 2}" y="${y * T + 3}" width="12" height="10" fill="#f0c419" stroke="#7a5a00"/>`);
            const placeholder = PLACEHOLDERS.includes(data?.item);
            if (data && !data.noLabel) labels.push([cx, cy - 10, data.item === 'grist' ? `${data.gristType || 'build'} ${formatGristAmount(data.amount)}` : placeholder ? `grist (was ${data.item})` : data.item, placeholder ? '#ffb86b' : '#ffe27a']);
        }
        if (m === 'E') {
            const boss = BOSS[data?.type];
            const elite = ELITE[data?.type];
            // A standing guard (dir, range) is drawn with its line of sight.
            const SIGHT = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
            if (data?.dir && data?.range && !data.patrol) {
                const [dx, dy] = SIGHT[data.dir];
                for (let k = 1; k <= data.range; k++) {
                    const sx = x + dx * k, sy = y + dy * k;
                    if (sy < 0 || sy >= h || sx < 0 || sx >= w || '#*'.includes(floor.rows[sy][sx])) break;
                    parts.push(`<rect x="${sx * T}" y="${sy * T}" width="${T}" height="${T}" fill="#ff3b3b" fill-opacity="0.16"/>`);
                }
            }
            parts.push(`<circle cx="${cx}" cy="${cy}" r="${boss || elite ? 7.5 : 5.5}" fill="${boss ? '#ff2050' : elite ? elite[0] : '#c0392b'}" stroke="#000"/>`);
            if (boss) text(cx, cy + 3.5, boss, '#fff', 8);
            else if (elite) text(cx, cy + 3.5, elite[1], '#fff', 8);
            if (data?.onlyFights) labels.push([cx, cy - 12, `${boss || data.type} (fights ${data.onlyFights} only)`, '#ff8aa0']);
            if (data?.patrol) {
                let px = cx, py = cy;
                const pts = [[px, py]];
                for (const [dx, dy] of data.patrol) pts.push([cx + dx * T, cy + dy * T]);
                parts.push(`<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#ff5a5a" stroke-width="1.5" stroke-dasharray="3,2"/>`);
            }
        }
        if (m === '^' || m === 'v') {
            parts.push(`<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" fill="#e8e0ff"/>`);
            text(cx, cy + 4, m === '^' ? '▲' : '▼', '#3b1d6e', 11);
            if (data) labels.push([cx, cy + (y < 3 ? 22 : -10), `${m === '^' ? 'up' : 'down'} to ${data.to}`, '#e8e0ff']);
        }
        if (CHAR[m] && !extra.hideSpawns) {
            const [, name, color] = CHAR[m];
            parts.push(`<circle cx="${cx}" cy="${cy}" r="7" fill="${color}" stroke="#000"/>`);
            labels.push([cx, cy - 10, name, color]);
        }
        if (m === 'p') { parts.push(`<circle cx="${cx}" cy="${cy}" r="5" fill="#ff9ad5"/>`); labels.push([cx, cy + 18, 'pet', '#ff9ad5']); }
    }

    // Spire sentries (map/mapSentries.js): a guard standing on each spire stair until the spires open.
    for (const st of floor.sentries || []) {
        parts.push(`<circle cx="${st.x * T + 8}" cy="${st.y * T + 8}" r="5.5" fill="#c0392b" stroke="#fff" stroke-width="1.5"/>`);
        labels.push([st.x * T + 8, st.y * T + 30, 'spire sentry', '#ff8a8a']);
    }
    // Plan-only labels on any marker (data.planLabel, data.planColor).
    for (const l of floor.planLabels || []) labels.push([l.x * T + 8, l.y * T - 4, l.text, l.color]);
    for (const { x, y, data } of cells) if (data?.planLabel) labels.push([x * T + 8, y < 3 ? y * T + 30 : y * T - 4, data.planLabel, data.planColor || '#ffe27a']);

    // Lever plates: a gold dashed line from the plate to the lever it flips.
    for (const p of cells.filter(c => c.m === 'P' && c.data?.latch)) {
        for (const l of cells.filter(c => c.m === 'L' && c.data?.signal === p.data.latch)) {
            parts.push(`<line x1="${p.x * T + 8}" y1="${p.y * T + 8}" x2="${l.x * T + 8}" y2="${l.y * T + 8}" stroke="#f0c419" stroke-width="1.2" stroke-dasharray="2,2"/>`);
        }
    }

    // Gate wiring: dashed line from each gate to the triggers on this floor that feed it.
    const triggers = cells.filter(c => ['P', 'L', 'K', 'r'].includes(c.m) && c.data);
    // A seal's byHand / auto signals (Austine's rooms) come from that seal.
    const feeds = (t, sig) => t.data.signal === sig || t.data.byHand === sig || t.data.auto === sig;
    for (const gate of cells.filter(c => c.m === 'G' && c.data)) {
        for (const sig of gate.data.opens) {
            for (const t of triggers.filter(t => feeds(t, sig))) {
                parts.push(`<line x1="${gate.x * T + 8}" y1="${gate.y * T + 8}" x2="${t.x * T + 8}" y2="${t.y * T + 8}" stroke="#9fe0ff" stroke-width="1.2" stroke-dasharray="4,3" opacity="0.85"/>`);
            }
            if (!triggers.some(t => feeds(t, sig))) labels.push([gate.x * T + 8, gate.y * T - 4, `needs ${sig} (other floor)`, '#9fe0ff']);
        }
        // A `closes` signal shuts the gate while it is on (red dashed line to its lever).
        for (const sig of gate.data.closes || []) {
            for (const t of triggers.filter(t => t.data.signal === sig)) {
                parts.push(`<line x1="${gate.x * T + 8}" y1="${gate.y * T + 8}" x2="${t.x * T + 8}" y2="${t.y * T + 8}" stroke="#ff7a7a" stroke-width="1.2" stroke-dasharray="4,3" opacity="0.85"/>`);
            }
        }
    }

    for (const p of extra.overlays || []) parts.push(p(T));
    for (let [x, y, s, c] of labels) {
        x = Math.max(s.length * 3 + 4, Math.min(w * T - s.length * 3 - 4, x));
        parts.push(`<text x="${x}" y="${y}" fill="#000" stroke="#000" stroke-width="3" font-size="9.5" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">${esc(s)}</text>`);
        text(x, y, s, c, 9.5);
    }
    // Margins hold the axis labels: column numbers above and below, row letters left and right.
    const ML = 22, MR = 22, MT = 14, MB = 14;
    const W = w * T + ML + MR, H = h * T + MT + MB;
    const ax = (x, y, s, major) => `<text x="${x}" y="${y}" fill="${major ? '#f0c419' : '#9a8bb5'}" font-size="8" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">${s}</text>`;
    const axis = [];
    for (let x = 0; x < w; x++) {
        const cx = ML + x * T + 8, major = x % 5 === 0;
        axis.push(ax(cx, MT - 4, x, major), ax(cx, MT + h * T + 10, x, major));
    }
    for (let y = 0; y < h; y++) {
        const by = MT + y * T + 11, major = y % 5 === 0;
        axis.push(ax(ML / 2, by, rowName(y), major), ax(ML + w * T + MR / 2, by, rowName(y), major));
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${axis.join('')}<g transform="translate(${ML},${MT})">${parts.join('')}</g></svg>`;
}

const legend = `
<div class="legend">
  <span><i style="background:#46326a"></i>floor</span><span><i style="background:#7a2a86"></i>carpet</span>
  <span><i style="background:#1a1226"></i>wall</span><span><i style="background:#05040a"></i>open sky (void)</span><span><i style="background:#0d3b4f;outline:1px dashed #6fe3ff"></i>window (Opal sees and warps through; nobody walks)</span><span><i style="background:repeating-linear-gradient(90deg,#2a2238 0 2px,#8a8a99 2px 3px)"></i>fixed bars (see-through wall, never opens)</span>
  <span><i style="background:#05040a;outline:1px dashed #ff8a3d"></i>gap (Isabela)</span><span><i style="background:#8d8d99;border-radius:50%"></i>boulder</span>
  <span><i style="background:#8a5a33"></i>rubble (Alexis)</span><span><i style="background:#0b5d33"></i>mind seal (logic puzzle, anyone)</span>
  <span><i style="background:#d4a017"></i>lever (anyone)</span>
  <span><i style="border:2px solid #9fe0ff"></i>pressure plate</span><span><i style="border:2px solid #ff9a3d"></i>hold plate (open only while held)</span><span><i style="border:2px solid #f0c419"></i>lever plate (flips a lever that keeps the door open)</span><span><i style="background:#555"></i>gate (bars)</span><span><i style="background:#5a4636;outline:1px solid #bbb"></i>solid door (blocks sight while shut)</span><span><i style="background:#0d3b4f;outline:1px solid #ff7a7a"></i>shutter window (warp through while open; a wall when shut)</span>
  <span><i style="background:#f0c419"></i>chest</span><span><i style="background:#c0392b;border-radius:50%"></i>guard</span>
  <span><i style="background:#e07020;border-radius:50%"></i>agent (a)</span><span><i style="background:#6a0a2a;border-radius:50%"></i>archagent (A)</span><span><i style="background:rgba(255,59,59,.3)"></i>a standing guard's line of sight</span>
  <span><i style="background:#05040a;outline:1px dashed #ff3d3d"></i>deep gap (Isabela, 100 Build grist)</span><span><i style="background:#05040a;outline:1px dashed #ff8a3d;color:#ff4040;font-style:normal;font-size:10px;line-height:12px;text-align:center">x</i>bridge a lever breaks</span><span><i style="background:#05040a;outline:1px dashed #6fe3ff"></i>bridge frame a lever lowers</span><span><i style="background:#8a5a33;outline:2px solid #ff9a3d"></i>rock on a plate (Alexis)</span><span><i style="background:#ff9ad5"></i>pet flap (only Chloe's pet fits)</span><span><i style="background:linear-gradient(135deg,transparent 45%,#bff3ff 45% 55%,transparent 55%)"></i>mirror (turns Nicholas's shot)</span><span><i style="border:2px solid #3df0ff"></i>timed plate (gate stays open a few seconds)</span><span><i style="background:#035e1a;outline:1px solid #00ff6a"></i>Austine's seal (only he opens it; + x / # ? = lock type)</span>
  <span><i style="background:#ff2050;border-radius:50%"></i>boss</span><span><i style="background:#e8e0ff"></i>stairs</span>
  <span><i style="background:#d8c28a"></i>sign</span><span><i style="background:#6b3f1f;outline:1px solid #f0c419"></i>entrance door</span><span><i style="border-top:2px dashed #9fe0ff"></i>what opens a gate</span><span><i style="border-top:2px dashed #ff7a7a"></i>what closes a gate (open while that lever is off)</span>
  <span><i style="border-top:2px dashed #ff5a5a"></i>guard patrol</span>
  <span>cells: x is the number along the top, y the letter down the side, so <b>24C</b> is column 24, row C</span>
</div>`;

const section = (id, title, svg, notes) => `
<section id="${id}">
  <h2>${esc(title)}</h2>
  <div class="row"><div class="map">${svg}</div>
  <div class="notes">${notes}</div></div>
</section>`;

let html = `<!doctype html><html><head><meta charset="utf-8"><title>Switch map plan</title>
<style>
body{background:#120c1c;color:#e9e1f7;font:14px/1.45 -apple-system,Segoe UI,sans-serif;margin:24px;max-width:1500px}
h1{color:#f0c419;margin:0 0 4px} h2{color:#d9b8ff;border-bottom:1px solid #3a2b55;padding-bottom:4px;margin-top:40px}
h3{color:#f0c419;margin:12px 0 4px;font-size:14px}
.row{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap} .map{flex:none;background:#000;padding:6px;border:1px solid #3a2b55}
.notes{flex:1;min-width:320px;max-width:560px} .notes ul{padding-left:18px;margin:4px 0}
.change{color:#ffb86b} .new{color:#7dffb0} .q{color:#9fe0ff}
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px;margin:10px 0 0}
.legend i{display:inline-block;width:12px;height:12px;margin-right:5px;vertical-align:-2px}
.flow{display:grid;grid-template-columns:repeat(4,minmax(200px,1fr));gap:10px;margin-top:10px}
.flow div{background:#1f1630;border:1px solid #3a2b55;border-radius:6px;padding:8px 10px;font-size:13px}
.flow b{color:#f0c419}
.items{border-collapse:collapse;margin:6px 0;font-size:13px} .items td,.items th{border:1px solid #3a2b55;padding:4px 8px;text-align:left} .items th{color:#f0c419}
</style></head><body>
<h1>Switch: Derse towers map plan</h1>
<div>Draft for approval. The floor layouts are built; the green and orange items are not. <span class="new">Green</span> = new from your notes, <span class="change">orange</span> = a change to what's built, <span class="q">blue</span> = a question for you.</div>
${legend}`;

html += ROUND3_INTRO;
for (const id of ['base1', 'base2', 'east4', 'skia', 'skywalk', 'far2', 'far1', 'far3', 'west5']) {
    const floor = ROUND3_FLOORS[id];
    html += section(`r3-${id}`, `Proposed: ${floor.label.includes(floor.name) ? floor.label : floor.label + " · " + floor.name}`, svgFor(floor), ROUND3_NOTES[id] || '');
}
html += `<h2 id="built" style="margin-top:60px">Built floors (as they are in the game now)</h2>` + INTRO;
for (const floor of floors) {
    const extra = PROPOSED[floor.id] || {};
    const title = `${floor.label.includes(floor.name) ? floor.label : floor.label + " · " + floor.name}`;
    html += section(floor.id, title, svgFor(floor, extra), NOTES[floor.id] || '');
}
html += '</body></html>';
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('wrote docs/switch-map-plan/index.html');
