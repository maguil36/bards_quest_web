// fugueFx.js: Fury Fugue's look. While it runs: a thin dark red ring on the floor at its radius (the picture itself turns
// red: render/worldFx.js). In its ending (sim/motifs/fugueEndings.js; the camera is cinema.js): the storm of the whip's lashes, its one crack and
// what that leaves of them; the tornado of the turning polearm; the knives' cuts, which all open at once; the hole the ball
// makes; the fire behind the axe. Nothing is allocated per frame. It all hides when the motif is not Fury Fugue; reset()
// clears it on restart. `shared`: the pools of effects.js (spark, dust, star, ink), and the big ones of epic.js as `epic`.
import * as THREE from '../vendor/three.module.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { FUGUE } from '../data/fugue.js';
import { drape } from './hills.js';

const F = FRAYMOTIFS['fury-fugue'];
const RING_WIDTH = 0.08;      // m: the ring's thickness, inside the radius
const RING_COLOUR = 0x5a0a10, RING_OPACITY = 0.5;   // a steady dark red: discreet
const GOLD = new THREE.Color(0xf0b020);
const WHITE = 0xffffff, INK = 0x9d2be0, HOT = 0xff4a5e, FIRE = 0xff7a1e, WIND = 0xbfe0ff, DUST = 0xd8d0c4;
const BLOOD_DARK = 0x1c0308;   // what the picture darkens to behind an ending
const WINDS = 3, CUTS = 26;                           // rotor rings, and slash lines at once
const ROCKETS = 14, ROCKET_GAP = 0.085;                // what is left of the heap goes off one after the other: how many, s apart
const FROZEN = 0.12 + FUGUE.whip.freeze / FUGUE.whip.slow - FUGUE.whip.freeze;   // s the crack holds the world, on top of its own time
const FUNNEL_HIGH = 9;                                // m the tornado is high
const wild = (n) => (Math.random() - 0.5) * 2 * n;
const flat = (geo) => geo.rotateX(-Math.PI / 2);

export function createFugueFx(scene, shared) {
  const epic = shared.epic;
  const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, ...extra });
  const add = (mesh, order) => { mesh.renderOrder = order; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); return mesh; };

  // The ring lies on the floor, centred on her.
  const ringMat = drape(glow(RING_COLOUR));
  const ring = add(new THREE.Mesh(flat(new THREE.RingGeometry(F.radius - RING_WIDTH, F.radius, 128, 1)), ringMat), 4);

  // Wind: thin arcs that turn with the polearm, and a tornado round them. Slash lines through the air.
  const arcGeo = flat(new THREE.RingGeometry(0.93, 1, 48, 1, 0, Math.PI * 1.25));
  const winds = Array.from({ length: WINDS }, () => add(new THREE.Mesh(arcGeo, glow(WIND)), 6));
  const funnelUni = { uTime: { value: 0 }, uA: { value: 0 } };
  const funnel = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 14, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: funnelUni,
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vEdge;
void main() {
  vUv = uv;
  vec3 p = position, n = normalize(vec3(normal.x, 0.0, normal.z));
  float wide = 1.3 + 4.6 * pow(uv.y, 1.6) + 0.25 * sin(uv.y * 9.0 - uTime * 11.0);
  p.xz = p.xz * wide + vec2(sin(uv.y * 4.0 + uTime * 5.0), cos(uv.y * 4.0 + uTime * 5.0)) * 0.45 * uv.y;
  p.y *= ${FUNNEL_HIGH.toFixed(1)};
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vEdge = abs(dot(normalize(normalMatrix * n), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform float uTime; uniform float uA; varying vec2 vUv; varying float vEdge;
void main() {
  float streak = 0.5 + 0.5 * sin((vUv.x * 5.0 + vUv.y * 2.6) * 6.2831853 - uTime * 21.0), fine = 0.5 + 0.5 * sin((vUv.x * 13.0 + vUv.y * 5.0) * 6.2831853 - uTime * 34.0);
  float a = smoothstep(0.45, 1.0, streak) * 0.55 + smoothstep(0.7, 1.0, fine) * 0.45;
  a = (a + 0.35 * (1.0 - vEdge)) * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  gl_FragColor = vec4(mix(vec3(0.42, 0.62, 0.86), vec3(1.0), streak * 0.8), a * uA);
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
  })), 6);
  const cutGeo = new THREE.PlaneGeometry(1, 1);
  const cuts = Array.from({ length: CUTS }, () => ({ mesh: add(new THREE.Mesh(cutGeo, glow(WHITE)), 8), t: 0, time: 0, long: 1, roll: 0 }));
  const rockets = Array.from({ length: ROCKETS }, () => ({ wait: -1, x: 0, y: 0, z: 0, hex: 0 }));
  let clock = 0, wind = 0, lastCut = null;   // lastCut: where the knives cut last

  const wave = (pos, radius, hex, time = 0.55) => epic.wave(pos, hex, radius, time);

  // A line of light through a body, turned at random.
  function cut(pos, hex, long = 2.6, time = 0.22) {
    const c = cuts.find((x) => !x.mesh.visible) || cuts[0];
    c.t = 0; c.time = time; c.long = long; c.roll = Math.random() * Math.PI;
    c.mesh.position.set(pos.x, pos.y, pos.z);
    c.mesh.material.color.set(hex);
    c.mesh.visible = true;
  }

  const spray = (n, p, speed, up, life, hex, emit = shared.spark, spread = 0.3) => {
    for (let i = 0; i < n; i++) emit(p.x + wild(spread), p.y + wild(spread), p.z + wild(spread), wild(speed), Math.random() * up, wild(speed), life, hex);
  };
  const chest = (p) => ({ x: p.x, y: p.y + 1, z: p.z });

  // Everything that bursts, cracks or cuts in an ending, by the events of sim/motifs/fugueEndings.js.
  function handle(events, world) {
    for (const e of events) {
      const f = world.motif?.data?.finish;
      switch (e.type) {
        case 'fugueStart': {
          const p = world.player.pos;
          lastCut = null;
          epic.flash(HOT, 0.5, 0.25);
          epic.lines(WHITE, 0.7, 0.45, chest(p));
          if (e.kind === 'dualKnife') epic.veil(BLOOD_DARK, 0.62, f.marks.fall, { rise: 0.3, fall: 0.06 });
          break;
        }
        case 'fugueHit': {
          const p = e.pos.y === undefined ? chest(e.pos) : e.pos, power = e.power || 1;
          spray(Math.round(6 + 6 * power), p, 6, 7, 0.35, GOLD.getHex());
          shared.star(p, WHITE, 0.8 + 0.4 * power, { time: 0.16 });
          if (e.kind === 'dualKnife' || e.kind === 'axe') { cut(p, WHITE, 3); cut(p, e.kind === 'axe' ? GOLD : HOT, 2.2, 0.3); }
          if (e.kind === 'ballAndChain' && power > 1) { epic.arc(p, GOLD, 2.6, 0.24); epic.shell(p, HOT, 2.2, 0.3); spray(16, p, 11, 9, 0.6, FIRE); }
          if (e.kind === 'polearm') epic.arc(p, WIND, 2.2, 0.2);
          if (e.kind === 'axe') { epic.arc(p, FIRE, 2.4, 0.22); spray(12, p, 8, 8, 0.6, FIRE); }
          // The line from one to the next stays in the air until all of them fall.
          if (e.kind === 'dualKnife' && f) {
            const from = lastCut || chest(f.at), hold = Math.max(0.1, f.marks.fall - f.t);
            epic.beam(from, p, HOT, 0.13, hold + 0.3, hold);
            epic.arc(p, HOT, 2, 0.25);
            lastCut = { x: p.x, y: p.y, z: p.z };
          }
          break;
        }
        case 'fugueRip': {
          epic.veil(BLOOD_DARK, 0.62, f.marks.burst - f.t, { rise: 0.45, fall: 0.03 });
          epic.spikes(e.pos, 3.4, 30, 2.8);
          epic.pillar(e.pos, HOT, 1.7, 26, 0.7);
          epic.arc({ x: e.pos.x, y: e.pos.y + 2.2, z: e.pos.z }, HOT, 4.6, 0.3, Math.PI / 2);
          wave(e.pos, 9, WHITE, 0.45); wave(e.pos, 14, HOT, 0.8);
          spray(40, e.pos, 5, 15, 0.9, DUST, shared.dust, 1.2);
          spray(30, e.pos, 5, 17, 0.8, GOLD.getHex(), shared.spark, 1);
          break;
        }
        // Each lash a crescent, bigger and redder than the one before.
        case 'fugueLash': {
          const u = e.k / e.of;
          epic.arc(e.pos, e.k % 2 ? HOT : 0xff1f3d, 2.8 + 1.9 * u, 0.26, e.k * 2.1);
          epic.arc(e.sky, e.k % 3 ? 0xff1f3d : GOLD.getHex(), 3.4 + 2.6 * u, 0.2, e.k * 2.1 + 1.3);
          cut(e.pos, WHITE, 4 + 5 * u, 0.16);
          for (let i = 0; i < 9; i++) shared.spark(e.pos.x, e.pos.y, e.pos.z, e.dir.x * 11 + wild(4), e.dir.y * 9 + wild(4), e.dir.z * 11 + wild(4), 0.4, i % 2 ? HOT : WHITE);
          if (e.k === Math.floor(e.of / 2)) epic.lines(HOT, 0.5, 1, e.sky);
          break;
        }
        case 'fugueHush': epic.veil(0x0c0104, 0.72, f.marks.burst - f.t + FROZEN, { rise: 0.02, fall: 0.03 }); break;
        // One white line through all of them, and the ring where the end of the whip went through the speed of sound.
        case 'fugueCrack': {
          const h = e.hand, s = { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z }, d = { x: s.x - h.x, y: s.y - h.y, z: s.z - h.z };
          epic.beam(h, { x: h.x + d.x * 3.4, y: h.y + d.y * 3.4, z: h.z + d.z * 3.4 }, HOT, 0.5, 0.75, 0.42);
          epic.boom({ x: h.x + d.x * 0.72, y: h.y + d.y * 0.72, z: h.z + d.z * 0.72 }, d, WHITE, 3.4, 0.5);
          epic.boom({ x: h.x + d.x * 1.25, y: h.y + d.y * 1.25, z: h.z + d.z * 1.25 }, d, WHITE, 5.5, 0.7);
          shared.star(s, WHITE, 5, { time: 0.4 });
          break;
        }
        case 'fugueBurst': {
          const s = { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z };
          epic.flash(WHITE, 0.9, 0.35);
          epic.lines(WHITE, 0.9, 0.6, s);
          epic.shell(s, HOT, 15, 0.8); epic.shell(s, WHITE, 8, 0.5);
          shared.star(s, WHITE, 9, { time: 0.26 }); shared.star(s, HOT, 6, { time: 0.42 }); shared.star(s, GOLD.getHex(), 4.5, { time: 0.55 });
          wave(e.floor, 16, WHITE, 0.6); wave(e.floor, 28, HOT, 1);
          epic.spikes(e.floor, 5, 24, 1.7);
          for (let i = 0; i < 5; i++) epic.bolt(s, { x: s.x + wild(12), y: e.floor.y, z: s.z + wild(12) }, HOT, 0.14, 0.3 + 0.08 * i);
          // Each of them goes off like a rocket, and rains down.
          e.at.forEach((p, i) => {
            const at = chest(p), hue = [HOT, GOLD.getHex(), INK][i % 3];
            shared.ink(at, INK, 1.3);
            shared.star(at, hue, 2.6, { time: 0.4 });
            epic.arc(at, hue, 3, 0.3);
            spray(18, at, 12, 9, 1.5, hue, shared.spark, 0.2);
          });
          rockets.forEach((k, i) => {
            const a = i * 2.4, far = 2.5 + 5.5 * Math.random();
            k.wait = 0.12 + i * ROCKET_GAP; k.hex = [GOLD.getHex(), HOT, INK, 0xffffff][i % 4];
            k.x = s.x + Math.cos(a) * far; k.y = s.y - 1 + 4.5 * Math.random(); k.z = s.z + Math.sin(a) * far;
          });
          spray(60, s, 16, 12, 1.9, GOLD.getHex(), shared.spark, 0.8);
          spray(30, e.floor, 13, 2, 1, DUST, shared.dust, 1.5);
          break;
        }
        case 'fugueFling': {
          const floor = { x: e.pos.x, y: f ? f.at.y : e.pos.y, z: e.pos.z };
          epic.flash(WHITE, 0.7, 0.3);
          epic.lines(WHITE, 0.8, 0.5, e.pos);
          epic.boom(e.pos, { x: 0, y: 1, z: 0 }, WHITE, 13, 0.6); epic.boom(e.pos, { x: 0, y: 1, z: 0 }, WIND, 20, 0.95);
          epic.shell(e.pos, WIND, 9, 0.6);
          epic.spikes(floor, 4.2, 30, 1.9);
          wave(floor, 11, WHITE, 0.5); wave(floor, 20, WIND, 0.9);
          shared.star(e.pos, WHITE, 6, { time: 0.26 });
          for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; shared.dust(floor.x + Math.cos(a) * 2, floor.y + 0.2, floor.z + Math.sin(a) * 2, Math.cos(a) * 14, 1.5, Math.sin(a) * 14, 0.9, DUST); }
          break;
        }
        case 'fugueFall': {
          const p = chest(e.pos);
          epic.flash(HOT, 0.6, 0.3);
          epic.lines(WHITE, 0.7, 0.5, p);
          shared.star(p, WHITE, 5, { time: 0.28 }); shared.star(p, HOT, 3.6, { time: 0.45 });
          wave(e.pos, 10, WHITE, 0.45); wave(e.pos, 17, HOT, 0.8);
          for (const at of e.at || []) { cut(chest(at), WHITE, 6, 0.4); epic.arc(chest(at), HOT, 3, 0.32); epic.arc(chest(at), WHITE, 2.3, 0.26); spray(16, chest(at), 9, 10, 0.9, HOT); shared.ink(chest(at), INK, 1.1); }
          break;
        }
        case 'fugueSmash': {
          epic.flash(GOLD.getHex(), 0.75, 0.35);
          epic.lines(WHITE, 0.85, 0.6, chest(e.pos));
          epic.spikes(e.pos, 6, 46, 3);
          epic.pillar(e.pos, GOLD.getHex(), 2.4, 40, 0.9);
          epic.shell(chest(e.pos), GOLD.getHex(), 9, 0.6);
          wave(e.pos, 9, WHITE, 0.45); wave(e.pos, 16, GOLD.getHex(), 0.75); wave(e.pos, 26, HOT, 1.1);
          spray(50, e.pos, 11, 12, 1, DUST, shared.dust, 0.8);
          spray(50, e.pos, 13, 14, 0.9, FIRE, shared.spark, 0.5);
          break;
        }
        case 'fugueCatch': {
          epic.lines(GOLD.getHex(), 0.8, 0.5, e.pos);
          epic.shell(e.pos, FIRE, 4.5, 0.45);
          epic.boom(e.pos, { x: world.player.facing.x, y: 0, z: world.player.facing.z }, GOLD.getHex(), 5, 0.5);
          shared.star(e.pos, WHITE, 2.2, { time: 0.16 });
          wave(e.pos, 9, GOLD.getHex(), 0.6);
          spray(36, e.pos, 9, 10, 0.8, FIRE);
          break;
        }
        case 'fugueLand': spray(14, e.pos, 5, 1.2, 0.6, DUST, shared.dust); wave(e.pos, 3.5, WHITE, 0.35); break;
        default: break;
      }
    }
  }

  // Air dragged round by the polearm, from the first turn to the fling.
  function drawWind(f, dt, p) {
    const on = f.kind === 'polearm' && f.t >= f.marks.spin && f.t < f.marks.land;
    wind += ((on ? 1 : 0) - wind) * (1 - Math.exp(-dt * 6));
    winds.forEach((m, i) => {
      m.visible = wind > 0.02;
      if (!m.visible) return;
      m.position.set(p.pos.x, p.pos.y + 2.25 - i * 0.75, p.pos.z);
      m.rotation.y = clock * (17 - i * 4) + i * 2;
      m.scale.setScalar(3.1 + i * 1.5 + Math.sin(clock * 6 + i) * 0.2);
      m.material.opacity = wind * (0.7 - i * 0.18);
    });
    funnel.visible = wind > 0.02;
    if (funnel.visible) { funnel.position.set(f.at.x, f.at.y - 0.1, f.at.z); funnel.scale.set(0.4 + 0.6 * wind, 0.3 + 0.7 * wind, 0.4 + 0.6 * wind); funnelUni.uTime.value = clock; funnelUni.uA.value = 0.8 * wind; }
    for (let n = 0; on && n < 3; n++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4;
      shared.dust(p.pos.x + Math.cos(a) * r, p.pos.y - (p.pos.y - f.at.y) + 0.15, p.pos.z + Math.sin(a) * r, -Math.sin(a) * 8, 1.2 + Math.random(), Math.cos(a) * 8, 0.5, DUST);
    }
  }

  function drawRockets(dt) {
    for (const k of rockets) {
      if (k.wait < 0 || (k.wait -= dt) > 0) continue;
      k.wait = -1;
      epic.shell(k, k.hex, 3.4, 0.5);
      shared.star(k, k.hex, 3.2, { time: 0.35 });
      for (let i = 0; i < 26; i++) {   // a ball of sparks, and it hangs down as it goes out
        const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, out = Math.sqrt(1 - up * up) * 9;
        shared.spark(k.x, k.y, k.z, Math.cos(a) * out, up * 7 + 3, Math.sin(a) * out, 0.9 + Math.random() * 0.8, i % 3 ? k.hex : WHITE);
      }
    }
  }

  function drawPools(dt, camera) {
    for (const c of cuts) {
      if (!c.mesh.visible) continue;
      c.t += dt;
      const k = c.t / c.time;
      if (k >= 1) { c.mesh.visible = false; continue; }
      if (camera) c.mesh.quaternion.copy(camera.quaternion);
      c.mesh.rotateZ(c.roll);
      c.mesh.scale.set(c.long * Math.min(1, 0.4 + k * 4), 0.11 * (1 - k), 1);
      c.mesh.material.opacity = 1 - k * k;
    }
  }

  // The axe burns as it flies.
  function drawFire(f) {
    if (f.kind !== 'axe' || !f.end) return;
    for (let i = 0; i < 3; i++) shared.spark(f.end.x + wild(0.3), f.end.y + wild(0.3), f.end.z + wild(0.3), wild(1.6), 1 + Math.random() * 2, wild(1.6), 0.35 + Math.random() * 0.4, i ? FIRE : GOLD.getHex());
  }

  function hide() { for (const m of [ring, funnel, ...winds]) m.visible = false; wind = 0; }

  // Once per rendered frame.
  function update(dt, world, camera) {
    clock += dt;
    drawPools(dt, camera);
    drawRockets(dt);
    const m = world.motif, p = world.player;
    ring.position.set(p.pos.x, 0.05, p.pos.z);
    if (!m || m.id !== 'fury-fugue') { hide(); return; }
    const f = m.data && m.data.finish, at = f ? f.at : p.pos;
    // In the ending the ring stays where it was, and goes out little by little.
    const left = f ? Math.max(0, 1 - f.t / 1.2) : 1;
    ringMat.opacity = RING_OPACITY * left;
    ring.position.set(at.x, 0.05, at.z);
    ring.visible = left > 0;
    if (f) { drawWind(f, dt, p); drawFire(f); } else { funnel.visible = false; for (const w of winds) w.visible = false; }
  }

  function reset() {
    hide();
    for (const x of cuts) x.mesh.visible = false;
    for (const k of rockets) k.wait = -1;
    clock = 0; lastCut = null;
  }

  return { handle, update, reset };
}
