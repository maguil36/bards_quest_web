// fieldFx.js: what stands on the board (data/field.js, sim/field.js): the marble chess pieces, which crack, fall into
// blocks and rise again some waves later, and the launch pads, gold spirographs with a shaft of light. Also the dust and
// rumble of a hill on the move. The hills themselves are part of the floor (render/skaia/arena.js, hills.js).
// `shared`: the pools of effects.js.
import * as THREE from '../vendor/three.module.js';
import { HILLS, HILL_TIME, PADS, STATUES } from '../data/field.js';
import { COLORS } from '../data/visuals.js';
import { toonMaterial, outlineMaterial, blobShadowTexture } from './toon.js';
import { pieceGeometry } from './skaia/islands.js';
import { emblemTexture } from './skaia/arena.js';
import { drape } from './hills.js';
import { groundAt } from '../sim/ground.js';
import { asScenery } from './worldFx.js';

const RISE = 1.6;             // s a statue takes to come up out of the floor
const BLOCKS = 13, KEEP = 5;  // blocks a broken one falls into, and how many of them stay lying there
const GRAVITY = 22, FADE_AT = 3.2, FADE = 0.8;
const DUST = 0xd8d0c4, GOLD = 0xffd23f, WHITE = 0xffffff;
const wild = (n) => (Math.random() - 0.5) * 2 * n;

// A block of broken marble: a box with its corners knocked about.
function blockGeometry() {
  const g = new THREE.BoxGeometry(1, 0.8, 0.9), p = g.attributes.position, moved = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i)}|${p.getY(i)}|${p.getZ(i)}`;
    if (!moved.has(key)) { const n = moved.size; moved.set(key, [Math.sin(n * 7.1) * 0.16, Math.sin(n * 3.7 + 1) * 0.14, Math.sin(n * 5.3 + 2) * 0.16]); }
    const d = moved.get(key);
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}

export function createFieldFx(scene, shared) {
  // ---------- statues ----------
  const stone = toonMaterial(0xffffff, { owned: true });
  stone.vertexColors = true;
  const ink = outlineMaterial(COLORS.inkOutline, 0.035);
  const shade = drape(new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false, opacity: 0.6 }));
  const sheet = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2);
  const statues = STATUES.at.map((s, i) => {
    const kind = STATUES.kinds[s.kind], geo = pieceGeometry(s.kind, s.dark, kind.h);
    const root = new THREE.Group(), body = asScenery(new THREE.Mesh(geo, stone));
    body.add(asScenery(new THREE.Mesh(geo, ink)));
    root.add(body);
    root.position.set(s.x, 0, s.z);
    root.rotation.y = Math.atan2(-s.x, -s.z);   // they face the middle, and a knight shows it its side
    const shadow = new THREE.Mesh(sheet, shade);
    shadow.position.set(s.x, 0.03, s.z);
    shadow.scale.setScalar(kind.r * 4);
    shadow.renderOrder = 1;
    scene.add(root, shadow);
    return { ...s, ...kind, id: i, root, body, shadow, up: 1, shake: 0 };
  });

  // Blocks: one instanced mesh for all of them, BLOCKS places for each statue.
  const blocks = new THREE.InstancedMesh(blockGeometry(), toonMaterial(0xffffff, { owned: true }), statues.length * BLOCKS);
  blocks.frustumCulled = false;
  blocks.count = blocks.instanceMatrix.count;
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
  const bits = [], tone = new THREE.Color();
  for (const s of statues) {
    for (let k = 0; k < BLOCKS; k++) {
      const i = bits.length;
      bits.push({ s, k, on: false, t: 0, still: false, size: 0.3 + 0.55 * ((k * 0.37) % 1), pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), spin: new THREE.Vector3() });
      blocks.setMatrixAt(i, NONE);
      blocks.setColorAt(i, tone.set(s.dark ? COLORS.statueBlack : COLORS.statueWhite).multiplyScalar(0.85 + 0.3 * ((k * 0.61) % 1)));
    }
  }
  asScenery(blocks);
  scene.add(blocks);

  function shatter(s, e) {
    const d = e.dir || { x: wild(1), z: wild(1) }, y = e.pos.y;
    for (const b of bits) {
      if (b.s !== s) continue;
      const u = b.k / BLOCKS;
      b.on = true; b.still = false; b.t = 0;
      b.pos.set(s.x + wild(s.r * 0.6), y + 0.3 + u * s.h * 0.9, s.z + wild(s.r * 0.6));
      const kick = 2.5 + 5 * u;   // the top goes furthest
      b.vel.set(d.x * kick + wild(2.4), 2 + Math.random() * 4, d.z * kick + wild(2.4));
      b.rot.set(wild(3), wild(3), wild(3));
      b.spin.set(wild(7), wild(5), wild(7));
    }
    for (let i = 0; i < 34; i++) shared.dust(s.x + wild(s.r), y + Math.random() * s.h * 0.8, s.z + wild(s.r), wild(5), 1 + Math.random() * 3, wild(5), 1.1, DUST);
    shared.star({ x: s.x, y: y + s.h * 0.45, z: s.z }, WHITE, 2.2, { time: 0.18 });
  }

  function moveBlocks(dt, world) {
    let dirty = false;
    bits.forEach((b, i) => {
      if (!b.on) return;
      const stays = b.k < KEEP;
      if (b.still && stays) return;
      dirty = true;
      b.t += dt;
      if (!stays && b.t > FADE_AT + FADE) { b.on = false; blocks.setMatrixAt(i, NONE); return; }
      if (!b.still) {
        b.vel.y -= GRAVITY * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.rot.addScaledVector(b.spin, dt);
        const floor = groundAt(world, b.pos.x, b.pos.z) + b.size * 0.32;
        if (b.pos.y < floor) {
          b.pos.y = floor;
          if (b.vel.y < -3) { b.vel.set(b.vel.x * 0.5, -b.vel.y * 0.28, b.vel.z * 0.5); b.spin.multiplyScalar(0.5); }
          else { b.still = true; b.rot.x = Math.round(b.rot.x / (Math.PI / 2)) * (Math.PI / 2); b.rot.z = Math.round(b.rot.z / (Math.PI / 2)) * (Math.PI / 2); }
        }
      }
      const left = stays ? 1 : Math.min(1, Math.max(0, (FADE_AT + FADE - b.t) / FADE));
      blocks.setMatrixAt(i, M.compose(b.pos, Q.setFromEuler(E.set(b.rot.x, b.rot.y, b.rot.z)), S.setScalar(b.size * left)));
    });
    if (dirty) blocks.instanceMatrix.needsUpdate = true;
  }

  function clearBlocks(s = null) {
    bits.forEach((b, i) => { if (!s || b.s === s) { b.on = false; blocks.setMatrixAt(i, NONE); } });
    blocks.instanceMatrix.needsUpdate = true;
  }

  // hidden: ids of statues that stand in the way of a film (render/cinema.js).
  function moveStatues(dt, world, hidden) {
    for (const s of statues) {
      const now = world.field && world.field.statues[s.id], there = !!now && now.brokenAt === null;
      s.root.visible = s.shadow.visible = there;
      if (!there) { s.up = 0; continue; }
      if (hidden && hidden.has(s.id)) s.root.visible = s.shadow.visible = false;
      s.up = Math.min(1, s.up + dt / RISE);
      s.shake = Math.max(0, s.shake - dt * 3);
      const k = 1 - (1 - s.up) ** 3;
      s.root.position.y = groundAt(world, s.x, s.z) - (1 - k) * (s.h + 0.3);
      s.shadow.scale.setScalar(s.r * 4 * k);
      // A blow leaves it rocking, more the closer it is to breaking.
      const hurt = 1 - now.hp / STATUES.hp, a = Math.sin(clock * 46) * s.shake * (0.02 + 0.03 * hurt);
      s.body.rotation.set(a, 0, a * 0.7 + (s.up < 1 ? Math.sin(clock * 50) * 0.01 : 0.05 * hurt * Math.sin(s.id * 2 + 1)));
      if (s.up < 1 && Math.random() < 0.5) ringDust(world, s, s.r * 1.2);
    }
  }

  function ringDust(world, at, r) {
    const a = Math.random() * Math.PI * 2, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
    shared.dust(x, groundAt(world, x, z) + 0.1, z, Math.cos(a) * 1.5, 0.8 + Math.random(), Math.sin(a) * 1.5, 0.8, DUST);
  }

  // ---------- launch pads ----------
  const emblem = emblemTexture(256, 5);
  const plate = drape(new THREE.MeshBasicMaterial({ color: 0x3a1c66, transparent: true, opacity: 0.92, depthWrite: false }));
  const disc = new THREE.RingGeometry(0.01, 1, 40, 4).rotateX(-Math.PI / 2);
  const shaftGeo = new THREE.CylinderGeometry(0.92, 0.92, 1, 28, 1, true).translate(0, 0.5, 0);
  const pads = PADS.at.map(({ x, z }) => {
    const base = new THREE.Mesh(disc, plate);
    const sign = new THREE.Mesh(sheet, drape(new THREE.MeshBasicMaterial({ map: emblem, color: 0xffe07a, transparent: true, depthWrite: false })));
    // Light that thins out as it goes up. Seen from both sides, and on the white squares as well as the black.
    const shaft = new THREE.Mesh(shaftGeo, new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 1 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(COLORS.spiro) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOn, uTime; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          float up = pow(1.0 - vUv.y, 1.8), rise = 0.6 + 0.4 * sin(vUv.y * 16.0 - uTime * 7.0);
          gl_FragColor = vec4(uColor, up * rise * 0.55 * uOn);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
    }));
    for (const [m, order] of [[base, 2], [sign, 3], [shaft, 5]]) { m.renderOrder = order; scene.add(m); }
    base.position.set(x, 0.035, z); sign.position.set(x, 0.05, z); shaft.position.set(x, 0, z);
    base.scale.setScalar(PADS.radius);
    return { x, z, base, sign, shaft, push: 0 };
  });

  function movePads(dt, world) {
    pads.forEach((pad, i) => {
      const s = world.field && world.field.pads[i];
      for (const m of [pad.base, pad.sign, pad.shaft]) m.visible = !!s;
      if (!s) return;
      const ready = world.time >= s.readyAt ? 1 : 0;
      pad.push = Math.max(0, pad.push - dt * 1.6);
      pad.sign.rotation.y += dt * (0.7 + pad.push * 14);
      pad.sign.scale.setScalar(PADS.radius * 2 * (1 + 0.04 * Math.sin(clock * 3 + i) + pad.push * 0.5));
      pad.sign.material.opacity = 0.5 + 0.5 * ready;
      const u = pad.shaft.material.uniforms;
      u.uTime.value = clock;
      u.uOn.value += ((ready ? 1 : 0.25) + pad.push * 1.2 - u.uOn.value) * Math.min(1, dt * 10);
      pad.shaft.position.y = groundAt(world, pad.x, pad.z);
      pad.shaft.scale.set(PADS.radius, 2.6 + pad.push * 6, PADS.radius);
    });
  }

  let clock = 0;
  return {
    handle(events, world) {
      for (const e of events) {
        if (e.type === 'statueBreak') shatter(statues[e.id], e);
        else if (e.type === 'statueHit') {
          const s = statues[e.id];
          s.shake = 1;
          for (let i = 0; i < 7; i++) shared.dust(s.x + wild(s.r), e.pos.y + 0.6 + Math.random() * s.h * 0.5, s.z + wild(s.r), wild(3), 1, wild(3), 0.6, DUST);
        } else if (e.type === 'statueBack') { statues[e.id].up = 0; clearBlocks(statues[e.id]); }
        else if (e.type === 'padJump') {
          const pad = pads.reduce((a, b) => (Math.hypot(a.x - e.pos.x, a.z - e.pos.z) <= Math.hypot(b.x - e.pos.x, b.z - e.pos.z) ? a : b));
          pad.push = 1;
          shared.star({ x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z }, GOLD, 2, { time: 0.22 });
          for (let i = 0; i < 22; i++) shared.spark(e.pos.x + wild(1), e.pos.y + 0.2, e.pos.z + wild(1), wild(1.5), 5 + Math.random() * 9, wild(1.5), 0.6, GOLD);
        }
      }
    },
    // Once per rendered frame.
    update(dt, world, hidden) {
      clock += dt;
      moveStatues(dt, world, hidden);
      moveBlocks(dt, world);
      movePads(dt, world);
      // A hill on the move grinds along its whole foot.
      if (world.field && dt > 0) {
        world.field.hills.forEach((h, i) => {
          if (h.now === h.to) return;
          const near = Math.sin(Math.PI * Math.min(1, Math.abs(h.to - h.now) * (HILL_TIME / 1.5)));
          for (let n = 0; n < 2; n++) if (Math.random() < 0.35 + near * 0.6) ringDust(world, HILLS[i], HILLS[i].foot * (0.55 + 0.45 * Math.random()));
        });
      }
    },
    reset() { clearBlocks(); for (const s of statues) { s.up = 1; s.shake = 0; } for (const p of pads) p.push = 0; }
  };
}
