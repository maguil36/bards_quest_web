// storm.test.mjs: her Rage as a storm (render/stormFx.js). Small clouds from a damage factor of about 1.1, rain out of them from
// about 2.1 and lightning from about 3.1; nothing with no Rage; the clouds keep up with her when she runs; the rain is born out of
// the clouds and falls straight down, lands with a splash and never goes under the floor, under a curtain of fine drops; the clouds are drawn far to near; it is hidden when the
// camera is too close; reduced motion has half the clouds, a third of the rain and no lightning.
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { groundAt } from '../sim/ground.js';
import { createStormFx } from '../render/stormFx.js';
import { waterUniforms, pictureOf } from '../render/rainLook.js';
import { STORM } from '../data/visuals.js';
import { HILLS } from '../data/field.js';
import { TUNING } from '../data/tuning.js';

const FPS = 60;
const DMG = TUNING.rage.damageMax;
const RA = STORM.rain;
const rageAt = (d) => (d - 1) / (DMG - 1) * TUNING.rage.max;   // the Rage that gives the damage factor d
const camera = (x = 0, y = 2, z = -6) => { const c = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500); c.position.set(x, y, z); c.lookAt(0, 1, 0); c.updateMatrixWorld(); return c; };
const world = () => createWorld({ seed: 3, scenario: 'empty' });
const named = (scene, name) => scene.getObjectByName(name);
const clouds = (s) => named(s, 'rageClouds').count;
const rain = (s) => kinds(named(s, 'rageRain')).filter((k) => k < 0).length;
// What each instance of the rain is (aDrop.x): -1 a falling drop, 0 to 1 a splash and how far it is.
const kinds = (mesh) => Array.from({ length: mesh.count }, (_, k) => mesh.geometry.attributes.aDrop.array[k * 3]);
// A fake epic that counts the bolts; with c.list it keeps each one's ends (copies) and its tie.
const fakeEpic = (c) => ({
  bolt(from, to, hex, wide, time, core, tie) {
    c.n++;
    if (c.list) c.list.push({ from: new THREE.Vector3().copy(from), to: new THREE.Vector3().copy(to), tie });
  }
});
// The distance from point p to the segment from a to b.
function segDist(p, a, b) {
  const ab = [b.x - a.x, b.y - a.y, b.z - a.z], ap = [p.x - a.x, p.y - a.y, p.z - a.z];
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
  return Math.hypot(p.x - (a.x + ab[0] * t), p.y - (a.y + ab[1] * t), p.z - (a.z + ab[2] * t));
}
// The light of each cloud (the aLit attribute), for the clouds that are drawn.
const litOf = (s) => { const m = named(s, 'rageClouds'); return Array.from(m.geometry.attributes.aLit.array.slice(0, m.count)); };

// Long enough, and late enough, that the clouds have built up and chance evens out.
const LONG = { seconds: 36, from: 6 };

// The average of pick(scene, fx) over the frames from second `from` on, for `seconds` at `fps`, with her damage factor d.
function average(d, pick, { fps = FPS, seconds = 5, from = 2 } = {}) {
  const w = world(), s = new THREE.Scene(), fx = createStormFx(s, {}), cam = camera();
  w.player.rage = rageAt(d);
  let sum = 0, n = 0;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    fx.update(1 / fps, w, cam, null);
    if ((i + 1) / fps >= from) { sum += pick(s, fx); n++; }
  }
  return sum / n;
}

// The number of bolts in `seconds` at her damage factor d, with a fake epic that counts them.
function bolts(d, seconds, change = {}) {
  const w = world(), c = { n: 0 }, fx = createStormFx(new THREE.Scene(), { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(d);
  Object.assign(w.player, change);
  for (let i = 0; i < Math.round(seconds * FPS); i++) fx.update(1 / FPS, w, cam, null);
  return c.n;
}

// The translation of each living instance of a mesh.
function placed(mesh) {
  const a = mesh.instanceMatrix.array, out = [];
  for (let i = 0; i < mesh.count; i++) out.push([a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]]);
  return out;
}

// The falling drops: each one's place (its lead, at the bottom of its streak), its way up (its column 1) and half its length.
// A drop is an upright streak, so its middle is half its length above the lead.
function drops(mesh) {
  const a = mesh.instanceMatrix.array, kind = kinds(mesh), out = [];
  for (let k = 0; k < mesh.count; k++) {
    if (kind[k] >= 0) continue;
    const o = k * 16, half = Math.sqrt(a[o + 4] ** 2 + a[o + 5] ** 2 + a[o + 6] ** 2);
    out.push({ x: a[o + 12], y: a[o + 13] - half, z: a[o + 14], up: [a[o + 4], a[o + 5], a[o + 6]], half });
  }
  return out;
}

// The splashes: each one's place and how far it is, 0 to 1.
function splashes(mesh) {
  const a = mesh.instanceMatrix.array, kind = kinds(mesh), out = [];
  for (let k = 0; k < mesh.count; k++) if (kind[k] >= 0) out.push({ x: a[k * 16 + 12], y: a[k * 16 + 13], z: a[k * 16 + 14], u: kind[k] });
  return out;
}

// The curtains of fine drops: each one's top and foot in the world, and how much of it is there.
function curtains(mesh) {
  const a = mesh.instanceMatrix.array, h = mesh.geometry.attributes.aCurtain.array, out = [];
  for (let k = 0; k < mesh.count; k++) {
    const o = k * 16, at = (s) => ({ x: a[o + 12] + s * a[o + 4], y: a[o + 13] + s * a[o + 5], z: a[o + 14] + s * a[o + 6] });
    out.push({ top: at(1), foot: at(-1), share: h[k * 4] });
  }
  return out;
}

// The living clouds: each one's middle and its radius (the length of its first column).
function cloudsOf(mesh) {
  const a = mesh.instanceMatrix.array, out = [];
  for (let k = 0; k < mesh.count; k++) {
    const o = k * 16;
    out.push({ x: a[o + 12], y: a[o + 13], z: a[o + 14], r: Math.sqrt(a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2) });
  }
  return out;
}

// Runs frames at `fps` with her damage factor d and the storm on `s`; the mesh counts after `seconds`.
function run(d, seconds, { up, s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera() } = {}) {
  w.player.rage = rageAt(d);
  if (up) w.player.up = { x: up[0], y: up[1], z: up[2] };
  for (let i = 0; i < Math.round(seconds * FPS); i++) fx.update(1 / FPS, w, cam, null);
  return { s, fx, w, cam };
}

// Calls fn with matchMedia saying the user wants reduced motion, and puts it back after.
function withReduced(fn) {
  const real = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  try { return fn(); } finally { if (real) globalThis.matchMedia = real; else delete globalThis.matchMedia; }
}

test('her storm: nothing drawn with no Rage', () => {
  const { s, fx } = run(1, 3);
  eq(fx.alive(), 0, 'nothing alive');
  eq(named(s, 'rageClouds').visible, false, 'clouds hidden');
  eq(named(s, 'rageRain').visible, false, 'rain hidden');
});

test('her storm: about one cloud at a time at a damage factor of 1.1', () => {
  const at11 = average(1.1, clouds), at115 = average(1.15, clouds);
  // A short-lived cloud can be gone a moment before the next comes.
  ok(at11 > 0.9 && at11 <= 1, `at x1.1 about 1, got ${at11}`);
  ok(at115 > 0.9 && at115 <= 1, `at x1.15 about 1, got ${at115}`);
  const { s } = run(1.1, 3);
  eq(named(s, 'rageRain').visible, false, 'no rain at x1.1');
});

test('her storm: about the full count of clouds at x2, and still no rain', () => {
  const avg = average(2, clouds);
  ok(Math.abs(avg - STORM.clouds.count) <= 0.25 * STORM.clouds.count, `at x2 about ${STORM.clouds.count} clouds, got ${avg}`);
  eq(average(2, rain), 0, 'no rain at x2');
});

test('her storm: at x2.5 clouds and rain, and no lightning', () => {
  const { s } = run(2.5, 3);
  ok(named(s, 'rageClouds').visible, 'clouds shown at x2.5');
  ok(named(s, 'rageRain').visible, 'rain shown at x2.5');
  eq(bolts(2.5, 5), 0, 'no bolts at x2.5');
});

test('her storm: the rain near its count at x3 once the clouds have built up, and no lightning at x3', () => {
  const avg = average(3, rain, { seconds: 10, from: 6 });
  ok(Math.abs(avg - RA.count) <= 0.4 * RA.count, `at x3 about ${RA.count} drops in the air from second 6 on, got ${avg}`);
  eq(bolts(3, 5), 0, 'no bolts at x3');
});

test('her storm: lightning from x3.1, more of it as the Rage goes on', () => {
  ok(bolts(3.5, 5) > 0, 'bolts at x3.5');
  const at32 = bolts(3.2, 10), at4 = bolts(4, 10);
  ok(at4 >= 4 * at32, `at x4 at least four times the bolts of x3.2: ${at4} against ${at32}`);
});

test('her storm: at x4 between 4 and 9 bolts a second', () => {
  const n = bolts(4, 30);
  ok(n >= 120 && n <= 270, `at x4 about 6 bolts a second, got ${n} in 30 s`);
});

test('her storm: the cloud that fires is lit and the others are not, and it is dark within 0.5 s', () => {
  const c = { n: 0 }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  let fired = false;
  for (let i = 0; i < 5 * FPS && !fired; i++) {
    fx.update(1 / FPS, w, cam, null);
    if (c.n > 0) fired = true;
  }
  ok(fired, 'a bolt fired');
  // Bolts are made in a group of one or two: each cloud that is lit fired, and none else is.
  const lit = litOf(s), on = lit.filter((x) => x > 0.9), off = lit.filter((x) => x <= 0.9);
  ok(on.length >= 1 && on.length <= 2, `one or two clouds lit: ${on.length} of ${lit.length}`);
  ok(off.every((x) => x < 0.05), `the others are not lit: ${off}`);
  w.player.staged = true;   // no more bolts, so only the decay is left
  for (let i = 0; i < Math.round(0.5 * FPS); i++) fx.update(1 / FPS, w, cam, null);
  ok(litOf(s).every((x) => x < 0.05), `the light is gone within 0.5 s: ${litOf(s)}`);
});

test('her storm: every bolt starts inside a living cloud and ends on her, near the line from her feet up', () => {
  const c = { n: 0, list: [] }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  let checked = 0;
  for (let i = 0; i < 10 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    const fresh = c.list.splice(0);
    if (!fresh.length) continue;
    const cl = cloudsOf(named(s, 'rageClouds')), feet = w.player.pos, top = { x: feet.x + w.player.up.x * 1.7, y: feet.y + w.player.up.y * 1.7, z: feet.z + w.player.up.z * 1.7 };
    for (const b of fresh) {
      b.tie(b.from, b.to);   // the ends as they are now
      ok(cl.some((q) => (b.from.x - q.x) ** 2 + (b.from.y - q.y) ** 2 + (b.from.z - q.z) ** 2 <= q.r * q.r), `a bolt starts inside a living cloud at ${b.from.x.toFixed(2)} ${b.from.y.toFixed(2)} ${b.from.z.toFixed(2)}`);
      ok(segDist(b.to, feet, top) <= 0.25, `a bolt ends on her: ${segDist(b.to, feet, top).toFixed(3)} m from her line`);
      checked++;
    }
  }
  ok(checked >= 20, `at least 20 bolts checked, got ${checked}`);
});

test('her storm: with her drawn bones lightning strikes her body where it is, low as she may be', () => {
  const c = { n: 0, list: [] }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  const bone = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); return o; };
  const bones = { head: bone(0.1, 1.2, 0.1), chest: bone(0.05, 0.95, 0), hips: bone(0, 0.6, 0), 'upperArm.L': bone(0.2, 1, 0), 'upperArm.R': bone(-0.2, 1, 0) };
  const off = (p) => Math.min(...Object.values(bones).map((o) => o.position.distanceTo(p)));
  for (let i = 0; i < 6 * FPS; i++) fx.update(1 / FPS, w, cam, null, bones);
  ok(c.list.length >= 10, `at least 10 bolts, got ${c.list.length}`);
  for (const b of c.list) ok(off(b.to) < 0.2, `a bolt ends on a bone: ${off(b.to).toFixed(3)} m off`);
  const last = c.list[c.list.length - 1], a = new THREE.Vector3(), to = new THREE.Vector3();
  last.tie(a, to);
  const before = off(to);
  for (const o of Object.values(bones)) o.position.y += 0.5;   // she gets up
  last.tie(a, to);
  ok(Math.abs(off(to) - before) < 1e-6, 'and it goes along with the bone');
});

test('her storm: a bolt keeps its ends with its owners while she runs at 10 m/s', () => {
  const c = { n: 0, list: [] }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  let b = null;
  for (let i = 0; i < 5 * FPS && !b; i++) { fx.update(1 / FPS, w, cam, null); if (c.list.length) b = c.list[0]; }
  ok(b, 'a bolt fired');
  const from0 = new THREE.Vector3(), to0 = new THREE.Vector3();
  b.tie(from0, to0);
  const x0 = w.player.pos.x;
  for (let i = 0; i < 6; i++) { w.player.vel.x = 10; w.player.pos.x += 10 / FPS; fx.update(1 / FPS, w, cam, null); }
  const from1 = new THREE.Vector3(), to1 = new THREE.Vector3();
  b.tie(from1, to1);
  ok(Math.abs(to1.x - to0.x - (w.player.pos.x - x0)) < 1e-6 && Math.abs(to1.y - to0.y) < 1e-6, `the end moved with her: ${to1.x - to0.x} against ${w.player.pos.x - x0}`);
  const cl = cloudsOf(named(s, 'rageClouds'));
  ok(cl.some((q) => (from1.x - q.x) ** 2 + (from1.y - q.y) ** 2 + (from1.z - q.z) ** 2 <= q.r * q.r), 'the start is still inside a living cloud');
  ok(segDist(to1, w.player.pos, { x: w.player.pos.x, y: w.player.pos.y + 1.7, z: w.player.pos.z }) <= 0.25, 'the end is still on her');
});

test('her storm: no lightning while staged, in Rage Mode or dead', () => {
  eq(bolts(4, 5, { staged: true }), 0, 'none while staged');
  eq(bolts(4, 5, { rageMode: true }), 0, 'none in Rage Mode');
  // Strong and alive for 2 s, then dead: no bolt in the last second.
  const w = world(), c = { n: 0 }, fx = createStormFx(new THREE.Scene(), { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  for (let i = 0; i < 2 * FPS; i++) fx.update(1 / FPS, w, cam, null);
  ok(c.n > 0, 'bolts while alive at x4');
  w.player.state = 'dead';
  for (let i = 0; i < FPS; i++) fx.update(1 / FPS, w, cam, null);
  c.n = 0;
  for (let i = 0; i < FPS; i++) fx.update(1 / FPS, w, cam, null);
  eq(c.n, 0, 'no bolt in the last second after she dies');
});

test('her storm: the same counts at 30 and at 120 frames a second', () => {
  const cSlow = average(2, clouds, { fps: 30, ...LONG }), cFast = average(2, clouds, { fps: 120, ...LONG });
  ok(Math.abs(cSlow - cFast) <= 0.25 * cFast, `clouds: 30 fps ${cSlow}, 120 fps ${cFast}`);
  const rSlow = average(3, rain, { fps: 30, ...LONG }), rFast = average(3, rain, { fps: 120, ...LONG });
  ok(Math.abs(rSlow - rFast) <= 0.25 * rFast, `rain: 30 fps ${rSlow}, 120 fps ${rFast}`);
});

test('her storm: every drop is born out of a living cloud, below its middle, and falls straight down', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera();
  w.player.rage = rageAt(3);
  let prev = new Map(), born = 0, falls = 0;
  for (let i = 0; i < 6 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    const cl = cloudsOf(named(s, 'rageClouds')), now = new Map();
    for (const dr of drops(named(s, 'rageRain'))) {
      // A straight fall keeps x and z, so a drop is the same one from frame to frame while they stay the same.
      const key = `${dr.x},${dr.z}`;
      now.set(key, dr);
      ok(Math.abs(dr.up[0]) < 1e-6 && Math.abs(dr.up[2]) < 1e-6 && dr.up[1] > 0, 'an upright streak');
      if (prev.has(key)) {
        falls++;
        ok(dr.y < prev.get(key).y, `a drop falls: ${prev.get(key).y} to ${dr.y}`);
      } else {
        born++;
        const inside = cl.some((c) => {
          const dx = dr.x - c.x, dz = dr.z - c.z;
          return dx * dx + dz * dz <= (RA.under * c.r + 0.1) ** 2 && dr.y <= c.y + 0.05 && dr.y >= c.y - c.r - 0.05;
        });
        ok(inside, `a new drop at ${dr.x.toFixed(2)} ${dr.y.toFixed(2)} ${dr.z.toFixed(2)} is born inside a living cloud, below its middle`);
      }
    }
    prev = now;
  }
  ok(born >= 20, `at least 20 drops born, got ${born}`);
  ok(falls >= 300, `at least 300 falling samples, got ${falls}`);
});

test('her storm: a drop falls faster and its streak grows longer on its way down, and a splash comes up where it lands', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera(), mesh = () => named(s, 'rageRain');
  w.player.rage = rageAt(3);
  const first = new Map(), last = new Map();
  let landed = 0, splashed = 0;
  for (let i = 0; i < 6 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    const now = new Set(), sp = splashes(mesh());
    for (const q of sp) ok(q.u <= 1 && Math.abs(q.y - groundAt(w, q.x, q.z)) < 0.02, `a splash lies on the floor: ${q.y}`);
    for (const dr of drops(mesh())) {
      const key = `${dr.x},${dr.z}`;
      now.add(key);
      if (!first.has(key)) first.set(key, dr);
      last.set(key, { dr, i });
    }
    for (const [key, { dr, i: seen }] of last) {
      if (now.has(key) || seen !== i - 1) continue;
      landed++;
      if (sp.some((q) => Math.abs(q.x - dr.x) < 1e-6 && Math.abs(q.z - dr.z) < 1e-6)) splashed++;
      ok(dr.half > first.get(key).half, 'longer at the floor than at the cloud');
    }
  }
  ok(landed >= 100, `at least 100 drops landed, got ${landed}`);
  eq(splashed, landed, 'each of them with a splash');
});

test('her storm: a curtain of fine drops hangs from each raining cloud to the floor, and behind a cloud that moves', () => {
  const { s, fx, w, cam } = run(3, 6), cur = named(s, 'rageCurtain');
  ok(cur.visible && cur.count > 0, 'there are curtains');
  let whole = 0;
  for (let i = 0; i < 3 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    for (const c of curtains(cur)) {
      ok(c.top.y > c.foot.y && c.foot.y >= groundAt(w, c.foot.x, c.foot.z) - 1e-4, `from the top to above the floor: ${c.top.y} ${c.foot.y}`);
      if (c.foot.y < 0.01 && c.top.y > 1) whole++;
    }
  }
  ok(whole > FPS, `curtains that reach the floor, got ${whole}`);
  let long = 0;
  for (let i = 0; i < 3 * FPS; i++) {
    w.player.vel.x = 10; w.player.pos.x += 10 / FPS;
    fx.update(1 / FPS, w, cam, null);
    if (i < 2 * FPS) continue;   // she has been running for a while
    for (const c of curtains(cur)) if (c.top.y - c.foot.y > 0.8) { long++; ok(c.foot.x < c.top.x - 0.2, 'the foot hangs behind her way'); }
  }
  ok(long > 0, 'there were long ones');
  w.player.rage = rageAt(1.9);
  for (let i = 0; i < FPS; i++) fx.update(1 / FPS, w, cam, null);
  eq(cur.visible, false, 'none without rain');
});

test('her storm: no drop while no cloud is ripe yet', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera();
  w.player.rage = rageAt(3);
  // Every cloud is new in the first half second: none is ripe (RA.ripe of its life, at least 3.2 s).
  for (let i = 0; i < Math.round(0.5 * FPS); i++) {
    fx.update(1 / FPS, w, cam, null);
    eq(named(s, 'rageRain').count, 0, `no drop at frame ${i}`);
  }
});

test('her storm: no drop is ever under the floor', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera();
  w.field = { hills: HILLS.map(() => ({ now: 1, to: 1 })) };   // every hill up
  w.player.pos.x = HILLS[0].x; w.player.pos.z = HILLS[0].z;     // her on the top of one hill
  w.player.pos.y = groundAt(w, HILLS[0].x, HILLS[0].z);
  w.player.rage = rageAt(3);
  let seen = 0;
  for (let i = 0; i < 4 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    for (const dr of drops(named(s, 'rageRain'))) {
      seen++;
      ok(dr.y >= groundAt(w, dr.x, dr.z) - 1e-4, `a drop is above the ground: ${dr.y} against ${groundAt(w, dr.x, dr.z)}`);
    }
  }
  ok(seen > 0, 'there were drops on the hill');
});

test('her storm: the clouds keep up with her when she runs at 10 m/s, a little behind, and the rain with them', () => {
  const w = world(), s = new THREE.Scene(), fx = createStormFx(s, {}), cam = camera();
  w.player.rage = rageAt(3);
  let dxSum = 0, dropSamples = 0;
  for (let i = 0; i < 4 * FPS; i++) {
    w.player.vel.x = 10;
    w.player.pos.x += 10 / FPS;
    fx.update(1 / FPS, w, cam, null);
    if (i < FPS) continue;
    for (const dr of drops(named(s, 'rageRain'))) { dxSum += dr.x - w.player.pos.x; dropSamples++; }
  }
  const pts = placed(named(s, 'rageClouds'));
  ok(pts.length > 0, 'clouds are there');
  const mean = pts.reduce((n, q) => n + q[0], 0) / pts.length;
  const lag = w.player.pos.x - mean;
  ok(lag > 0.3 && lag < 3.5, `the clouds are ${lag.toFixed(2)} m behind her`);
  ok(dropSamples > 100, `drops fell while she ran: ${dropSamples} samples`);
  const back = -dxSum / dropSamples;
  ok(back > 0.3 && back < 5, `the rain falls ${back.toFixed(2)} m behind her`);
});

test('her storm: the clouds are packed far to near, with their weight in 0 to 1', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera();
  w.player.rage = rageAt(2.5);
  for (let i = 0; i < 4 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    const mesh = named(s, 'rageClouds'), pts = placed(mesh), dist = pts.map(([x, y, z]) => (x - cam.position.x) ** 2 + (y - cam.position.y) ** 2 + (z - cam.position.z) ** 2);
    for (let k = 1; k < dist.length; k++) ok(dist[k - 1] >= dist[k] - 1e-6, `far to near at frame ${i}, cloud ${k}`);
    const attr = mesh.geometry.attributes.aCloud.array;
    for (let k = 0; k < mesh.count; k++) ok(attr[k * 4 + 3] >= 0 && attr[k * 4 + 3] <= 1, `weight in 0 to 1: ${attr[k * 4 + 3]}`);
  }
});

test('her storm: the clouds come apart as they age, and have no rotation', () => {
  const s = new THREE.Scene(), fx = createStormFx(s, {}), w = world(), cam = camera();
  w.player.rage = rageAt(2.5);
  let youngest = 1, oldest = 0;
  for (let i = 0; i < 6 * FPS; i++) {
    fx.update(1 / FPS, w, cam, null);
    const mesh = named(s, 'rageClouds'), attr = mesh.geometry.attributes.aCloud.array, a = mesh.instanceMatrix.array;
    for (let k = 0; k < mesh.count; k++) {
      youngest = Math.min(youngest, attr[k * 4 + 2]);
      oldest = Math.max(oldest, attr[k * 4 + 2]);
      const o = k * 16, r = a[o];
      ok(Math.abs(a[o + 1]) < 1e-6 && Math.abs(a[o + 2]) < 1e-6 && Math.abs(a[o + 4]) < 1e-6 && Math.abs(a[o + 6]) < 1e-6 && Math.abs(a[o + 8]) < 1e-6 && Math.abs(a[o + 9]) < 1e-6, 'no rotation');
      ok(Math.abs(a[o + 5] - r) < 1e-6 && Math.abs(a[o + 10] - r) < 1e-6, 'uniform scale');
    }
  }
  ok(youngest < 0.05, `a new cloud has come apart very little: ${youngest}`);
  ok(oldest > 0.6, `an old cloud has come apart: ${oldest}`);
});

test('her storm: nothing is NaN after 20 s, whichever way is up', () => {
  for (const up of [[0, 1, 0], [0, -1, 0], [1, 0, 0]]) {
    const { s } = run(4, 20, { up });
    for (const name of ['rageClouds', 'rageRain', 'rageCurtain']) {
      const m = named(s, name);
      ok(m.instanceMatrix.array.every((x) => Number.isFinite(x)), `${name} finite with up ${up}`);
      ok(m.geometry.attributes[{ rageClouds: 'aCloud', rageRain: 'aDrop', rageCurtain: 'aCurtain' }[name]].array.every((x) => Number.isFinite(x)), `${name} attributes finite with up ${up}`);
    }
  }
});

test('her storm: born round her body along up, walls and ceiling too', () => {
  for (const up of [[1, 0, 0], [0, -1, 0]]) {
    const { s } = run(2, 0.3, { up });
    const pts = placed(named(s, 'rageClouds'));
    ok(pts.length > 0, `clouds with up ${up}`);
    // Along up, from her feet: they come out of her body and drift outward and up.
    const along = pts.reduce((n, q) => n + q[0] * up[0] + q[1] * up[1] + q[2] * up[2], 0) / pts.length;
    ok(along > 0.3, `along up ${up}: ${along.toFixed(2)} m`);
  }
});

test('her storm: dt 0 changes nothing', () => {
  const { s, fx, w, cam } = run(3, 1);
  const mesh = named(s, 'rageRain'), cloudMesh = named(s, 'rageClouds');
  const before = { c: cloudMesh.count, d: mesh.count, a: fx.alive(), m: cloudMesh.instanceMatrix.array.slice(), dm: mesh.instanceMatrix.array.slice() };
  w.player.pos.x += 5;
  fx.update(0, w, cam, null);
  eq(cloudMesh.count, before.c, 'clouds count');
  eq(mesh.count, before.d, 'rain count');
  eq(fx.alive(), before.a, 'alive');
  ok(cloudMesh.instanceMatrix.array.every((x, i) => x === before.m[i]), 'cloud matrices unchanged');
  ok(mesh.instanceMatrix.array.every((x, i) => x === before.dm[i]), 'rain matrices unchanged');
});

test('her storm: a jump of 30 m drops everything alive', () => {
  const w = world(), s = new THREE.Scene(), fx = createStormFx(s, {}), cam = camera();
  w.player.rage = rageAt(2.5);
  for (let i = 0; i < 2 * FPS; i++) fx.update(1 / FPS, w, cam, null);
  w.player.pos.x += 30;
  fx.update(1 / FPS, w, cam, null);
  for (const name of ['rageClouds', 'rageRain', 'rageCurtain']) {
    for (const [x, y, z] of placed(named(s, name))) ok(Math.sqrt((x - 30) ** 2 + y * y + z * z) < 4, `${name} near her new place: ${x} ${y} ${z}`);
  }
});

test('her storm: a bolt in the air stays where it is when she is put somewhere else', () => {
  const c = { n: 0, list: [] }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera();
  w.player.rage = rageAt(4);
  for (let i = 0; i < 5 * FPS && !c.list.length; i++) fx.update(1 / FPS, w, cam, null);
  const b = c.list[0], from = b.from.clone(), to = b.to.clone();
  w.player.pos.x += 30;
  fx.update(1 / FPS, w, cam, null);
  b.tie(from, to);
  ok(from.distanceTo(b.from) < 1e-9 && to.distanceTo(b.to) < 1e-9, 'both ends stayed');
});

test('her storm: the rain copies the picture once in each render, and again when its size changes', () => {
  const uniforms = waterUniforms(), pic = pictureOf(uniforms), cam = camera();
  const size = new THREE.Vector2(300, 200), info = { render: { frame: 1 } };
  let copies = 0;
  const renderer = { info, getDrawingBufferSize: (v) => v.copy(size), getRenderTarget: () => null, copyFramebufferToTexture: () => { copies++; } };
  pic.copy(renderer, null, cam); pic.copy(renderer, null, cam);
  eq(copies, 1, 'two meshes, one copy');
  info.render.frame++;
  size.set(640, 480);
  pic.copy(renderer, null, cam);
  eq(copies, 2, 'the next render copies again, also with the game paused');
  eq(uniforms.tPicture.value.image.width, 640, 'at the new size');
});

test('her storm: reset() hides it and empties it', () => {
  const { s, fx } = run(3, 1);
  ok(fx.alive() > 0, 'shown before the reset');
  fx.reset();
  eq(fx.alive(), 0, 'nothing alive after the reset');
  eq(named(s, 'rageClouds').visible, false, 'clouds hidden after the reset');
  eq(named(s, 'rageRain').visible, false, 'rain hidden after the reset');
});

test('her storm: with the camera too close nothing is drawn, and there is no lightning', () => {
  const c = { n: 0 }, w = world(), s = new THREE.Scene(), fx = createStormFx(s, { epic: fakeEpic(c) }), cam = camera(0, 2, -1.5);
  w.player.rage = rageAt(4);
  for (let i = 0; i < 3 * FPS; i++) fx.update(1 / FPS, w, cam, null);
  eq(named(s, 'rageClouds').visible, false, 'clouds hidden at 1.8 m');
  eq(named(s, 'rageRain').visible, false, 'rain hidden at 1.8 m');
  eq(c.n, 0, 'no lightning');
});

test('her storm: with reduced motion, half the clouds, a third of the rain and no lightning', () => {
  const avg = withReduced(() => average(2, clouds));
  ok(avg >= 0.375 * STORM.clouds.count && avg <= 0.625 * STORM.clouds.count, `about half the clouds, got ${avg}`);
  const rainAvg = withReduced(() => average(3, rain, LONG));
  ok(rainAvg >= 0.22 * RA.count && rainAvg <= 0.45 * RA.count, `about a third of the rain, got ${rainAvg}`);
  eq(withReduced(() => bolts(4, 5)), 0, 'no bolts');
});
