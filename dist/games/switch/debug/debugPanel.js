// debugPanel.js: the debug panel (backtick toggles, themed with .sw-panel); keys go to it while open, shift+click teleports.
import { CHARACTERS } from '../map/mapCharacters.js';
import { GRIST_TYPES } from '../map/mapGrist.js';
import { CHARACTER_QUESTS } from '../map/mapQuestData.js';
import { ENEMY_MOVES } from '../battle/battleCombatData.js';
import { PLAYABLE } from './debugBattle.js';

function el(tag, cls, text, attrs) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    if (attrs) for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
}
const options = (select, values) => { values.forEach((v) => select.appendChild(el('option', '', v, { value: v }))); return select; };

export function createPanel(api) {
    const { game } = api;
    const root = el('div', 'sw-panel sw-debug', undefined, { id: 'swDebugPanel', hidden: '' });
    const readout = el('pre', 'sw-debug-readout');
    const results = el('div', 'sw-debug-results');
    const status = el('div', 'sw-small sw-debug-status', 'Ready.');
    let open = false;
    let busy = false;

    const section = (title) => { const s = el('div', 'sw-debug-section'); s.appendChild(el('div', 'sw-debug-title', title)); root.appendChild(s); return s; };
    const row = (parent) => { const r = el('div', 'sw-debug-row'); parent.appendChild(r); return r; };
    const button = (parent, label, fn, cls = '') => {
        const b = el('button', `sw-button sw-debug-btn ${cls}`, label, { type: 'button' });
        b.addEventListener('click', async () => {
            try { const r = await fn(); if (r !== undefined && typeof r !== 'object') status.textContent = String(r); } catch (e) { status.textContent = `Error: ${e.message}`; }
        });
        parent.appendChild(b);
        return b;
    };
    const input = (parent, type, value, width) => { const i = el('input', `sw-debug-input ${width || ''}`, undefined, { type, value }); parent.appendChild(i); return i; };

    root.appendChild(el('div', 'sw-title', 'Debug (` to close)'));
    root.appendChild(readout);

    // Teleport
    let s = section('Teleport (floor tile, or shift+click the map)');
    let r = row(s);
    const floorSel = options(el('select', 'sw-debug-input'), api.floors().map((f) => f.id)); r.appendChild(floorSel);
    const tx = input(r, 'number', '10', 'sw-debug-num'), ty = input(r, 'number', '10', 'sw-debug-num');
    button(r, 'Go', async () => { const w = await api.teleport(floorSel.value, +tx.value, +ty.value); return w.blocked ? 'Teleported (tile is blocked)' : 'Teleported'; });

    // Characters
    s = section('Characters and quests');
    r = row(s);
    const charSel = options(el('select', 'sw-debug-input'), Object.keys(CHARACTERS)); r.appendChild(charSel);
    button(r, 'Switch', async () => { const x = await api.switchTo(charSel.value); return x.ok ? `Now ${charSel.value}` : x.reason; });
    button(r, 'Unlock all', () => { api.unlockAll(); return 'Everyone playable'; });
    r = row(s);
    const questSel = options(el('select', 'sw-debug-input'), Object.keys(CHARACTER_QUESTS)); r.appendChild(questSel);
    const step = input(r, 'number', '0', 'sw-debug-num');
    button(r, 'Set step', () => JSON.stringify(api.setQuestStep(questSel.value, +step.value)));
    button(r, 'Done', () => JSON.stringify(api.completeQuest(questSel.value)));

    // Items
    s = section('Items and grist');
    r = row(s);
    const item = input(r, 'text', 'queen_map', 'sw-debug-wide');
    button(r, 'Give', () => (api.give(item.value) ? 'Given' : 'Inventory full'));
    r = row(s);
    const gristSel = options(el('select', 'sw-debug-input'), GRIST_TYPES.map((t) => t.id)); r.appendChild(gristSel);
    const grist = input(r, 'number', '100', 'sw-debug-num');
    button(r, 'Set grist', () => `${gristSel.value} ${api.setGrist(+grist.value, gristSel.value)}`);
    r = row(s);
    const potions = input(r, 'number', '3', 'sw-debug-num');
    button(r, 'Set potions (each)', () => `potions ${JSON.stringify(api.setPotions(+potions.value))}`);

    // Toggles
    s = section('Toggles');
    r = row(s);
    const toggle = (label, fn, getter) => {
        const b = button(r, label, () => { const on = fn(!getter()); b.classList.toggle('is-on', on); return `${label}: ${on ? 'on' : 'off'}`; });
        b.classList.toggle('is-on', !!getter());
        return b;
    };
    toggle('God', (v) => api.god(v), () => api.flags.god);
    toggle('No fights', (v) => api.noEncounters(v), () => api.flags.noEncounters);
    button(r, 'Full charge', () => `Charge ${api.fullCharge()}`);
    r = row(s);
    const seed = input(r, 'number', '1', 'sw-debug-num');
    button(r, 'Seed', () => `Seed ${api.seed(+seed.value)}`);
    button(r, 'Unseed', () => { api.seed(null); return 'Random restored'; });

    // Battle
    s = section('Battle');
    r = row(s);
    const bChar = options(el('select', 'sw-debug-input'), PLAYABLE); r.appendChild(bChar);
    const bEnemy = options(el('select', 'sw-debug-input'), Object.keys(ENEMY_MOVES)); r.appendChild(bEnemy);
    button(r, 'Start', async () => { await api.battle({ character: bChar.value, enemy: bEnemy.value, charge: 1000 }); return 'Battle ready'; });
    button(r, 'End', async () => { await api.endBattle(); return 'Battle ended'; });

    // Tests
    s = section('Auto tests');
    const tChar = options(el('select', 'sw-debug-input'), ['all', ...PLAYABLE]); const tRow = row(s); tRow.appendChild(tChar);
    const chars = () => (tChar.value === 'all' ? PLAYABLE : [tChar.value]);
    const suites = [
        ['Fraymotifs', () => api.runAllFraymotifs({ characters: chars() })],
        ['Strife', () => api.runAllStrife({ characters: chars() })],
        ['Enemy moves', () => api.runEnemyMoves({})],
        ['AI choices', () => api.runAllAIChoices({})],
        ['Guard sim', () => api.runGuardSimAll({})]
    ];
    r = row(s);
    suites.forEach(([label, fn]) => button(r, label, async () => {
        if (busy) return 'A suite is already running';
        busy = true; status.textContent = `${label}: running...`;
        try { const list = await fn(); show(label, [].concat(list)); } finally { busy = false; }
    }));
    s.appendChild(status);
    s.appendChild(results);

    function show(label, list) {
        results.replaceChildren();
        const bad = list.filter((x) => !x.ok);
        status.textContent = `${label}: ${list.length - bad.length}/${list.length} passed`;
        for (const x of list) {
            const line = el('div', `sw-debug-result ${x.ok ? 'is-ok' : 'is-bad'}`, `${x.ok ? 'ok ' : 'FAIL'} ${x.name} ${x.ms}ms`);
            if (!x.ok) line.appendChild(el('div', 'sw-small', x.problems.join('; ')));
            results.appendChild(line);
        }
    }

    document.body.appendChild(root);

    function refresh() {
        if (!open) return;
        const w = api.where();
        const gs = game.gameState;
        const near = game.agents.filter((a) => !a.defeated && a.floor === w.currentFloor)
            .map((a) => ({ a, d: Math.hypot(a.x - game.player.x, a.y - game.player.y) / game.tileSize }))
            .filter((g) => g.d < 9).sort((p, q) => p.d - q.d).slice(0, 4);
        const hp = gs.characters[w.character]?.currentHp;
        readout.textContent = [
            `${w.character}  hp ${hp ?? '?'}  mode ${w.mode}`,
            `floor ${w.floor}  tile ${w.tile ? `${w.tile.x},${w.tile.y}` : '-'}${w.frozen ? '  FROZEN' : ''}`,
            ...near.map(({ a, d }) => `${a.type} ${d.toFixed(1)}t ${a.chasing ? 'CHASE' : a.alerted ? 'ALERT' : 'patrol'}`)
        ].join('\n');
    }
    setInterval(refresh, 250);

    function setOpen(v) {
        open = v;
        root.hidden = !v;
        if (v) refresh(); else if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    }

    // Keys: backtick toggles anywhere; while open, real key presses never reach the game (typing in the panel still works).
    window.addEventListener('keydown', (e) => {
        if (e.key === '`' || e.code === 'Backquote') { e.preventDefault(); e.stopImmediatePropagation(); setOpen(!open); return; }
        if (!open || !e.isTrusted) return;
        if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); return; }
        e.stopImmediatePropagation();
    }, true);

    // Shift+click on the canvas: screen -> canvas pixels (the stage scale is inside getBoundingClientRect) -> world tile.
    game.canvas.addEventListener('click', async (e) => {
        if (!e.shiftKey) return;
        e.stopImmediatePropagation();
        const rect = game.canvas.getBoundingClientRect();
        const px = game.camera.x + (e.clientX - rect.left) * (game.canvas.width / rect.width);
        const py = game.camera.y + (e.clientY - rect.top) * (game.canvas.height / rect.height);
        const wx = Math.floor(px / game.tileSize), wy = Math.floor(py / game.tileSize);
        const floor = game.getFloorAt(wx * game.tileSize, wy * game.tileSize);
        if (!floor) { status.textContent = 'That is outside every floor'; return; }
        try { await api.teleport(floor.id, wx - floor.x, wy - floor.y); status.textContent = `Teleported to ${floor.id} ${wx - floor.x},${wy - floor.y}`; } catch (err) { status.textContent = err.message; }
    }, true);

    return { setOpen, isOpen: () => open, root };
}
