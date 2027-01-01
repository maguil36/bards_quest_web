// pages.test.mjs: the settings window's texts and numbers (ui/pageData.js, ui/pages/) against the controls table and the data.
import { readFileSync, existsSync } from 'node:fs';
import { test, eq, ok, near } from './kit.mjs';
import { CONTROLS, TRICKS } from '../data/controls.js';
import { PAGES, statBars, waveNow, strifeOptions, fraymotifTexts, ammoItems, SHIELD_TEXT } from '../ui/pageData.js';
import { fill, label } from '../input/bindings.js';
import { createWorld } from '../sim/world.js';
import { WAVES } from '../data/waves.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { shieldRule } from '../sim/shield.js';

// Every text the pages show, the keyboard's and the controller's alike (the braces are read by fill).
function allTexts(world) {
  const out = [...PAGES.map((p) => p.about)];
  for (const b of statBars(world)) {
    out.push(b.name, b.now, b.line);
    for (const r of b.rows) {
      out.push(r.text);
      for (const k of [r.key, r.padKey, r.cost]) if (k) out.push(k);
    }
  }
  for (const o of strifeOptions()) {
    out.push(o.keys, o.name, o.text);
    if (o.pad) out.push(o.pad);
  }
  for (const f of fraymotifTexts()) out.push(f.text);
  for (const a of ammoItems(world)) out.push(a.text);
  out.push(...Object.values(SHIELD_TEXT));
  for (const t of TRICKS) { if (t.keys) out.push(t.keys); if (t.pad) out.push(t.pad); }
  return out;
}

test('every {id} in the page texts is a control of the table', () => {
  const ids = new Set(CONTROLS.map((c) => c.id));
  for (const t of allTexts(createWorld({ seed: 1 }))) {
    for (const m of t.matchAll(/\{(\w+)\}/g)) ok(ids.has(m[1]), `unknown control {${m[1]}} in "${t}"`);
  }
});

test('fill leaves no brace in any page text, on both devices', () => {
  for (const pad of [false, true]) {
    for (const t of allTexts(createWorld({ seed: 1 }))) {
      const s = fill(t, pad);
      ok(!/[{}]/.test(s), `brace left (${pad ? 'pad' : 'keys'}): "${s}"`);
    }
  }
});

test('every control has a label on each device it can use', () => {
  for (const c of CONTROLS) {
    if (c.keys && c.keys.length) ok(label(c.id).length > 0, `no keyboard label for ${c.id}`);
    if (c.pad !== undefined || c.move) ok(label(c.id, true).length > 0, `no pad label for ${c.id}`);
  }
});

test('the pages are the six, in tab order; the quests are a page of their own, not a tab', () => {
  eq(PAGES.map((p) => p.id).join(','), 'stats,strife,fraymotifs,sylladex,portfolio,grist');
});

test('every strife option has its picture file', () => {
  for (const o of strifeOptions()) {
    ok(existsSync(new URL(`../../switch/images/battleUI/strife_options/${o.id}.png`, import.meta.url)), `no picture for ${o.id}`);
  }
});

test('statBars: the rage line at full Rage names x4 and x1.5, and x1 with the RPG', () => {
  const w = createWorld({ seed: 1 });
  w.player.rage = TUNING.rage.max;
  w.player.weapon = 'whip';
  const line = () => statBars(w).find((b) => b.id === 'rage').line;
  ok(line().startsWith('x4 damage and x1.5 attack speed'), line());
  ok(line().includes('Full: x4 and x1.5'), line());
  w.player.weapon = 'rpg';
  ok(line().startsWith('x1 damage and x1 attack speed'), line());
});

test('statBars: five bars in order, each fill from 0 to 1, whatever the numbers are', () => {
  const w = createWorld({ seed: 1 });
  eq(statBars(w).map((b) => b.id).join(','), 'health,rage,anthem,guard,timing');
  for (const [hp, rage, anthem, guard, flow] of [[-5, 0, 0, 0, 0], [9999, TUNING.rage.max * 3, 250, 2, 99], [null, null, null, null, null]]) {
    w.player.hp = hp ?? w.player.maxHp;
    w.player.rage = rage ?? 0;
    w.player.anthem = anthem ?? 0;
    w.player.guard = guard;
    w.player.flow = flow ?? 0;
    for (const b of statBars(w)) ok(b.frac >= 0 && b.frac <= 1, `${b.id} frac ${b.frac}`);
  }
  for (const b of statBars(w)) eq(!!b.steps, b.id === 'timing', `steps only on timing: ${b.id}`);
});

test('statBars: timing has its steps, one for each step of the flow, and the bar fills the same share', () => {
  const w = createWorld({ seed: 1 });
  w.player.flow = 2;
  const t = statBars(w).find((b) => b.id === 'timing');
  eq(t.steps.on, 2, 'on');
  eq(t.steps.of, TUNING.flow.max, 'of');
  near(t.frac, 2 / TUNING.flow.max, 1e-9, 'frac');
});

test('the Raucous Ritardando text fits its bar: under 400 characters', () => {
  const text = fraymotifTexts().find((f) => f.id === 'raucous-ritardando').text;
  ok(text.length < 400, `${text.length} characters`);
});

test('waveNow names the wave and the enemies left', () => {
  const w = createWorld({ seed: 1 });
  w.wave = null;
  w.enemies = [];
  eq(waveNow(w).title, 'Skaia');
  eq(waveNow(w).text, 'Nobody left on the field');
  w.wave = { n: 2 };
  w.enemies = [{ hp: 5, state: 'idle' }, { hp: 0, state: 'dead' }];
  eq(waveNow(w).title, `Wave 2 of ${WAVES.length}`);
  eq(waveNow(w).text, '1 left on the field');
});

test('SHIELD_TEXT agrees with shieldRule and the shield points of the enemies', () => {
  const points = ENEMIES.shieldPawn.shield;
  const projectiles = readFileSync(new URL('../sim/projectiles.js', import.meta.url), 'utf8');
  const rocket = Number(/shield: hard \? pr\.shield \?\? (\d+)/.exec(projectiles)[1]);
  eq(points / shieldRule('ballAndChain', true), 2, 'throws');
  eq(WEAPONS.whip.moves.P1.shield, 'take', 'Come Here');
  eq(Object.values(WEAPONS.whip.moves).filter((m) => m.shield === 'take' && m.combo).length, 6, 'whip combos that take it');
  eq(points / shieldRule('polearm', false), 12, 'polearm light hits');
  eq(points / shieldRule('polearm', true), 6, 'polearm heavy hits');
  eq(points / shieldRule('bow', false), 12, 'arrows');
  eq(points / rocket, 2, 'rockets');
  ok(SHIELD_TEXT.polearm.includes('12 light hits or 6 heavy'), 'polearm text');
  ok(SHIELD_TEXT.bow.startsWith('12 arrows'), 'bow text');
  ok(SHIELD_TEXT.rpg.startsWith('2 rockets'), 'rpg text');
  eq(Object.keys(SHIELD_TEXT).sort().join(','), Object.keys(WEAPONS).sort().join(','), 'a text for each weapon');
});
