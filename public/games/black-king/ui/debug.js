// debug.js: the debug panel (docs/game-black-king.md section 12). Enabled with ?debug=1 by main.js.
// It drives the game only through `game` (window.BlackKing): game.world, game.setScene(name),
// game.paused, game.stepOnce(), game.debugFlags, game.renderStats() (optional).
// Optional sim modules are loaded with a guard, so the panel still works if they are missing.
import { TUNING } from '../data/tuning.js';

const SCENE_FALLBACK = ['sandbox', 'gravity', 'parry', 'pawn-panic', 'wave-1', 'wave-2', 'wave-3'];
const ENEMY_TYPES = ['pawn', 'shield', 'ranged', 'rook', 'bishop'];

async function optional(path) {
  try { return await import(path); } catch (e) { return null; }
}

// Every number in TUNING with its dotted path. Pure.
export function tuningLeaves(obj, prefix = '') {
  const out = [];
  for (const k of Object.keys(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    const v = obj[k];
    if (typeof v === 'number') out.push({ path, value: v });
    else if (v && typeof v === 'object') out.push(...tuningLeaves(v, path));
  }
  return out;
}

// Just the values that differ from the snapshot, as `path = value;` lines. Pure.
export function changedTuningLines(current, original) {
  const orig = new Map(tuningLeaves(original).map((l) => [l.path, l.value]));
  return tuningLeaves(current)
    .filter((l) => orig.get(l.path) !== l.value)
    .map((l) => `TUNING.${l.path} = ${l.value};`);
}

const deepCopy = (o) => JSON.parse(JSON.stringify(o));

export function createDebug(game) {
  const original = deepCopy(TUNING);
  const root = document.createElement('div');
  root.className = 'bk-debug';
  game.debugFlags = game.debugFlags || { hitboxes: false };

  const head = el('div', 'bk-dbg-head');
  const title = el('span', 'bk-dbg-title', 'BLACK KING DEBUG');
  const toggle = el('button', 'bk-dbg-btn', '_');
  head.append(title, toggle);
  const body = el('div', 'bk-dbg-body');
  root.append(head, body);
  document.body.append(root);

  let open = true;
  toggle.addEventListener('click', () => { open = !open; body.style.display = open ? '' : 'none'; toggle.textContent = open ? '_' : '+'; });

  // Scenes
  body.append(section('Scene'));
  const sceneSel = el('select', 'bk-dbg-select');
  const sceneRow = row('Scene', sceneSel);
  const sceneBtn = el('button', 'bk-dbg-btn', 'Load');
  sceneRow.append(sceneBtn);
  body.append(sceneRow);
  sceneBtn.addEventListener('click', () => game.setScene && game.setScene(sceneSel.value));
  const fillScenes = (names) => {
    sceneSel.replaceChildren(...names.map((n) => opt(n)));
  };
  fillScenes(SCENE_FALLBACK);
  optional('../sim/scenarios.js').then((m) => {
    if (!m || !m.SCENARIOS) return;
    const names = Array.isArray(m.SCENARIOS) ? m.SCENARIOS : Object.keys(m.SCENARIOS);
    if (names.length) fillScenes(names);
  });

  // Spawn and player
  body.append(section('Spawn'));
  let spawnFn = null;
  optional('../sim/enemies/index.js').then((m) => { spawnFn = m && m.spawnEnemy ? m.spawnEnemy : null; });
  const spawnButtons = ENEMY_TYPES.map((t) => btn(t, () => {
    const w = game.world;
    if (!w || !spawnFn) { note('spawn not available yet'); return; }
    const p = w.player;
    spawnFn(w, t, { x: p.pos.x + p.facing.x * 6, y: p.pos.y, z: p.pos.z + p.facing.z * 6 });
  }));
  body.append(row('Enemy', ...spawnButtons));
  body.append(row('Player',
    btn('Rage 100', () => withWorld((w) => { w.player.rage = TUNING.rage.max; })),
    btn('Rage 0', () => withWorld((w) => { w.player.rage = 0; })),
    btn('Anthem full', () => withWorld((w) => { w.player.anthem = TUNING.anthem.full; })),
    btn('Heal full', () => withWorld((w) => { w.player.hp = w.player.maxHp; }))
  ));

  // Toggles and time
  body.append(section('Toggles'));
  const god = check('God mode', () => game.world && game.world.debug.god, (on) => withWorld((w) => { w.debug.god = on; }));
  const freeze = check('Freeze AI', () => game.world && game.world.debug.freezeAI, (on) => withWorld((w) => { w.debug.freezeAI = on; }));
  const hit = check('Hitboxes', () => game.debugFlags.hitboxes, (on) => { game.debugFlags.hitboxes = on; });
  body.append(god.row, freeze.row, hit.row);

  body.append(section('Time'));
  const slow = el('input', 'bk-dbg-range'); slow.type = 'range'; slow.min = '0.05'; slow.max = '1'; slow.step = '0.05'; slow.value = '1';
  const slowVal = el('span', 'bk-dbg-val', '1.00');
  slow.addEventListener('input', () => { withWorld((w) => { w.timeScale = Number(slow.value); }); slowVal.textContent = Number(slow.value).toFixed(2); });
  body.append(row('Slow motion', slow, slowVal));
  const pauseBtn = btn('Pause', () => { game.paused = !game.paused; pauseBtn.textContent = game.paused ? 'Resume' : 'Pause'; });
  body.append(row('Frame', pauseBtn, btn('Step 1', () => { game.paused = true; pauseBtn.textContent = 'Resume'; game.stepOnce && game.stepOnce(); })));

  // State text
  body.append(section('Enemies'));
  const stateBox = el('pre', 'bk-dbg-pre', '');
  body.append(stateBox);
  const stats = el('pre', 'bk-dbg-pre', '');
  body.append(section('Performance'), stats);

  // Tuning sliders, one per number in TUNING.
  body.append(section('Tuning'));
  const sliders = [];
  const tuningBox = el('div', 'bk-dbg-tuning');
  for (const leaf of tuningLeaves(TUNING)) {
    const range = el('input', 'bk-dbg-range'); range.type = 'range';
    const span = Math.max(Math.abs(leaf.value) * 3, 10);
    range.min = leaf.value < 0 ? String(-span) : '0';
    range.max = String(leaf.value < 0 ? 0 : span);
    range.step = String(leaf.value % 1 === 0 && span >= 10 ? 1 : 0.01);
    range.value = String(leaf.value);
    const val = el('span', 'bk-dbg-val', String(leaf.value));
    const label = el('span', 'bk-dbg-label', leaf.path);
    range.addEventListener('input', () => {
      const v = Number(range.value);
      setPath(TUNING, leaf.path, v);
      val.textContent = String(+v.toFixed(3));
    });
    tuningBox.append(row(null, label, range, val));
    sliders.push({ leaf, range, val });
  }
  body.append(tuningBox);
  const copyBtn = el('button', 'bk-dbg-btn', 'Copy changes');
  const copyNote = el('span', 'bk-dbg-note', '');
  copyBtn.addEventListener('click', async () => {
    const lines = changedTuningLines(TUNING, original);
    const text = lines.length ? lines.join('\n') : '// no changes';
    try { await navigator.clipboard.writeText(text); copyNote.textContent = `${lines.length} copied`; }
    catch (e) { copyNote.textContent = 'copy failed'; console.log(text); }
  });
  body.append(row(null, copyBtn, copyNote));

  // Live refresh: state text and stats, about four times a second.
  let frameMs = 0, last = performance.now(), fps = 0, lastText = '';
  let raf = 0;
  function frame(now) {
    const dt = now - last; last = now;
    frameMs = frameMs * 0.9 + dt * 0.1;
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  const timer = setInterval(() => {
    fps = frameMs ? 1000 / frameMs : 0;
    syncSlidersNow();
    const w = game.world;
    const rs = game.renderStats ? game.renderStats() : null;
    stats.textContent = [
      `fps ${fps.toFixed(0)}  frame ${frameMs.toFixed(1)} ms`,
      rs ? `draw calls ${rs.calls}  triangles ${rs.triangles}` : 'draw calls: n/a',
      w ? `t ${w.time.toFixed(1)}  tick ${w.tick}  events ${w.events.length}` : ''
    ].join('\n');
    if (w) {
      const text = w.enemies.map((e) => [
        `#${e.id} ${e.type} ${e.state}`,
        `hp ${Math.ceil(e.hp)}/${e.maxHp} morale ${Math.round(e.morale || 0)}`,
        `${e.antagonized ? 'ANTAG ' : ''}${e.broken ? 'BROKEN ' : ''}${e.grounded ? '' : 'AIR'}`
      ].join('  ')).join('\n') || 'no enemies';
      if (text !== lastText) { stateBox.textContent = text; lastText = text; }
      god.input.checked = !!w.debug.god;
      freeze.input.checked = !!w.debug.freezeAI;
    }
  }, 250);

  // Slider values follow TUNING if something else changed it.
  function syncSlidersNow() {
    for (const s of sliders) {
      const v = getPath(TUNING, s.leaf.path);
      if (Number(s.range.value) !== v) { s.range.value = String(v); s.val.textContent = String(v); }
    }
  }
  function withWorld(fn) { if (game.world) fn(game.world); }
  function note(msg) { copyNote.textContent = msg; }

  return {
    setVisible(on) { root.style.display = on ? '' : 'none'; },
    dispose() {
      clearInterval(timer);
      cancelAnimationFrame(raf);
      root.remove();
    },
    syncSliders: syncSlidersNow
  };
}

function getPath(obj, path) { return path.split('.').reduce((o, k) => o[k], obj); }
function setPath(obj, path, v) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => o[k], obj)[last] = v;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function section(t) { return el('div', 'bk-dbg-section', t); }
function opt(v) { const o = el('option', null, v); o.value = v; return o; }
function row(label, ...parts) {
  const r = el('div', 'bk-dbg-row');
  if (label) r.append(el('span', 'bk-dbg-label', label));
  r.append(...parts);
  return r;
}
function btn(text, fn) {
  const b = el('button', 'bk-dbg-btn', text);
  b.addEventListener('click', fn);
  return b;
}
function check(label, get, set) {
  const input = el('input'); input.type = 'checkbox';
  input.checked = !!get();
  input.addEventListener('change', () => set(input.checked));
  return { input, row: row(label, input) };
}
