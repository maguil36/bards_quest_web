// pages.test.mjs: the settings window's texts and numbers (ui/pageData.js, ui/pages/) against the controls table and the data.
import { readFileSync, existsSync } from 'node:fs';
import { test, eq, ok } from './kit.mjs';
import { CONTROLS, TRICKS } from '../data/controls.js';
import { PAGES, statNow, statTexts, waveNow, strifeOptions, fraymotifTexts, ammoItems, SHIELD_TEXT } from '../ui/pageData.js';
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
  for (const [, t] of statTexts()) out.push(t);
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

test('statNow at full Rage reads x4 and x1.5, and x1 with the RPG', () => {
  const w = createWorld({ seed: 1 });
  w.player.rage = TUNING.rage.max;
  w.player.weapon = 'whip';
  const get = (name) => statNow(w).find(([k]) => k === name)[1];
  eq(get('Damage'), 'x4', 'damage');
  eq(get('Attack speed'), 'x1.5', 'attack speed');
  w.player.weapon = 'rpg';
  eq(get('Damage'), 'x1', 'damage with the RPG');
  eq(get('Attack speed'), 'x1', 'attack speed with the RPG');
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
