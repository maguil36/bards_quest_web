// axeFx.js: the thrown axe (world.axe: in the air, in somebody, or in the floor, where a ring shows the way to it), the quake
// rings on the floor, the clean cut's slash, and a shield flying off a blocker.
// `shared` is the pool set of effects.js, as foeFx.js takes it.
import * as THREE from '../vendor/three.module.js';
import { weaponParts } from './rig.js';
import { toonMaterial } from './toon.js';
import { drape } from './hills.js';
import { groundAt } from '../sim/ground.js';

const GOLD = 0xffd23f, WHITE = 0xffffff, ORANGE = 0xff8a2a, DUST = 0xd9c9ae;
const AXE_SCALE = 1.25;
const QUAKES = 3, SLASHES = 3, SHIELDS = 4;        // at once
const SHIELD_SPEED = 9, SHIELD_UP = 6, GRAVITY = 14, SHIELD_SHRINK = 0.7, SHIELD_LIFE = 1.2;
const FLOOR_Y = 0.06;
const SUNK = 0.42, DEEPER = 0.2;                   // m its middle stays out of a body, and how much less after Nail It
const HANDLE_UP = 0.5;                             // rad its handle points up out of a body
const CALL = 0.9;                                  // s between two glints of an axe in someone

const ringGeo = new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2);
const haloGeo = [[0.8, 1.06], [0.85, 1]].map(([a, b]) => new THREE.RingGeometry(a, b, 40).rotateX(-Math.PI / 2));
const slashGeo = new THREE.PlaneGeometry(1, 0.05);
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({
  color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...extra
});

export function createAxeFx(scene, shared) {
  const mat = Object.assign(toonMaterial(0xffffff, { owned: true }), { vertexColors: true });   // foeFx's material
  const axeGeo = weaponParts('axe').clone().translate(-0.6, 0, 0), shieldGeo = weaponParts('shield');
  const H = new THREE.Matrix4(), Q = new THREE.Quaternion(), Ax = new THREE.Vector3(), Ay = new THREE.Vector3(), Az = new THREE.Vector3();
  const Zaxis = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0.12, -1, 0.05), tmpQ = new THREE.Quaternion();
  const GRIP = new THREE.Vector3();
  let clock = 0, trail = 0, call = 0, still = 0, nailed = false;

  const axe = new THREE.Mesh(axeGeo, mat);
  axe.scale.setScalar(AXE_SCALE); axe.visible = false; axe.frustumCulled = false;
  scene.add(axe);

  // The ring round it on the floor: gold on dark, breathing, there as long as the axe lies there.
  const halo = [basic(0x1a1420, { opacity: 0.55 }), basic(GOLD)].map((m, i) => {
    const r = new THREE.Mesh(haloGeo[i], m);
    r.visible = false; r.renderOrder = 6 + i;
    scene.add(r);
    return r;
  });

  // Quake rings: white inside, orange outside, grown and faded over 0.45 s.
  const quakes = [];
  for (let i = 0; i < QUAKES; i++) {
    const outer = new THREE.Mesh(ringGeo, drape(basic(ORANGE))), inner = new THREE.Mesh(ringGeo, drape(basic(WHITE)));
    outer.visible = inner.visible = false; outer.renderOrder = inner.renderOrder = 6;
    scene.add(outer, inner);
    quakes.push({ outer, inner, t: 0, radius: 2, active: false });
  }

  // The clean cut: a thin white slash across the enemy, quick.
  const slashes = [];
  for (let i = 0; i < SLASHES; i++) {
    const m = new THREE.Mesh(slashGeo, basic(WHITE, { blending: THREE.AdditiveBlending }));
    m.visible = false; m.renderOrder = 9; m.frustumCulled = false;
    scene.add(m);
    slashes.push({ m, t: 0, roll: 0, pos: null, active: false });
  }

  // Shields flying off blockers: reused, the oldest goes first when all are out.
  const shields = [];
  for (let i = 0; i < SHIELDS; i++) {
    const m = new THREE.Mesh(shieldGeo, mat);
    m.visible = false; m.frustumCulled = false;
    scene.add(m);
    shields.push({ m, t: 0, vel: new THREE.Vector3(), bounced: false, active: false });
  }

  const free = (list) => list.find((x) => !x.active) || list.reduce((a, b) => (a.t >= b.t ? a : b));

  function spawnQuake(pos, radius, world) {
    const q = free(quakes);
    q.active = true; q.t = 0; q.radius = radius;
    const y = groundAt(world, pos.x, pos.z) + FLOOR_Y;   // the rings are draped: they start from the flat board
    q.outer.position.set(pos.x, FLOOR_Y, pos.z); q.inner.position.set(pos.x, FLOOR_Y, pos.z);
    q.outer.visible = q.inner.visible = true;
    // Dust all round the ring's edge.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = radius * (0.7 + Math.random() * 0.3);
      shared.dust(pos.x + Math.cos(a) * r, y + 0.05, pos.z + Math.sin(a) * r,
        Math.cos(a) * 2.5, 1 + Math.random(), Math.sin(a) * 2.5, 0.5, DUST);
    }
  }

  function spawnSlash(pos) {
    const s = free(slashes);
    s.active = true; s.t = 0;
    s.roll = Math.random() * Math.PI;
    s.pos = { ...pos };
    s.m.visible = true;
  }

  function spawnShield(pos, dir) {
    const s = free(shields);
    const l = Math.hypot(dir.x, dir.z) || 1;
    s.active = true; s.t = 0; s.bounced = false;
    s.vel.set((dir.x / l) * SHIELD_SPEED, SHIELD_UP, (dir.z / l) * SHIELD_SPEED);
    s.m.position.set(pos.x, pos.y, pos.z);
    s.m.scale.setScalar(1);
    s.m.visible = true;
  }

  // Its shaft (local X, head first) lies along `dir`, turned by `angle` about the level axis square to it (local Z).
  function placeAxe(pos, dir, angle) {
    Az.set(-dir.z, 0, dir.x);
    if (Az.lengthSq() < 1e-6) Az.set(1, 0, 0);
    Az.normalize();
    Ax.copy(dir).normalize();
    Ay.crossVectors(Az, Ax).normalize();
    Q.setFromRotationMatrix(H.makeBasis(Ax, Ay, Az));
    axe.quaternion.copy(Q.multiply(tmpQ.setFromAxisAngle(Zaxis, angle)));
    axe.position.set(pos.x, pos.y, pos.z);
  }

  // The hum of a blade that has just stopped.
  const hum = () => Math.sin(still * 40) * 0.16 * Math.exp(-still * 6);

  function drawAxe(x, dt, floor) {
    axe.visible = true;
    for (const r of halo) r.visible = false;
    if (!!x.nailed !== nailed) { nailed = !!x.nailed; if (nailed) still = 0; }   // Nail It: it hums again
    still = x.state === 'stuck' || x.state === 'floor' ? still + dt : 0;
    if (x.state === 'stuck') {
      placeAxe(x.pos, x.dir, -HANDLE_UP + hum());
      axe.position.addScaledVector(Ax, -SUNK + (x.nailed ? DEEPER : 0));
      axe.position.y += SUNK * Math.sin(HANDLE_UP);
      call -= dt;   // a glint at the end of the handle
      if (call <= 0) {
        call = CALL;
        GRIP.set(-0.6, 0, 0).applyMatrix4(axe.matrix.compose(axe.position, axe.quaternion, axe.scale));
        for (let i = 0; i < 6; i++) shared.spark(GRIP.x, GRIP.y, GRIP.z, Math.cos(i) * 1.2, 0.6 + Math.sin(i * 2) * 0.8, Math.sin(i) * 1.2, 0.35, GOLD);
      }
      return;
    }
    if (x.state === 'floor') {   // head down in the floor, handle up
      placeAxe({ x: x.pos.x, y: floor + 0.62, z: x.pos.z }, DOWN, 0.24 + hum());
      for (const r of halo) { r.visible = true; r.position.set(x.pos.x, floor + FLOOR_Y, x.pos.z); r.scale.setScalar(1 + Math.sin(clock * 5) * 0.12); }
      return;
    }
    placeAxe(x.pos, x.dir, -(x.spin || 0) - (x.fall || 0) * 0.8);
    if (x.state !== 'fly') return;
    trail += dt;
    while (trail > 0.035) {
      trail -= 0.035;
      shared.spark(x.pos.x, x.pos.y, x.pos.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, 0.3, GOLD);
    }
  }

  return {
    handle(e, world) {
      switch (e.type) {
        case 'axeThrow': shared.ring(e.pos, GOLD, 0.8, 0.2); break;
        case 'axeStuck': shared.star(e.pos, WHITE, 1, { time: 0.2 }); shared.ring(e.pos, ORANGE, 1.2, 0.25); break;
        case 'axeDown':
          call = 0;
          for (let i = 0; i < 8; i++) shared.dust(e.pos.x, e.pos.y + 0.1, e.pos.z, (Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 3, 0.4, DUST);
          break;
        case 'axeTaken': shared.star(e.pos, GOLD, 0.8, { time: 0.18 }); shared.ring(e.pos, GOLD, 1, 0.25); break;
        case 'quake': spawnQuake(e.pos, e.radius || 3, world); break;
        case 'cleanCut': spawnSlash(e.pos); shared.star(e.pos, GOLD, 0.9, { time: 0.18 }); break;
        case 'shieldTaken': spawnShield(e.pos, e.dir || { x: 0, z: 1 }); break;
        default: break;
      }
    },
    update(dt, world, cam) {
      clock += dt;
      const flying = world.axe || world.motif?.data?.finish?.fly;   // hers, or an ending's (sim/motifs/fugueEndings.js)
      if (flying) drawAxe(flying, dt, groundAt(world, flying.pos.x, flying.pos.z));
      else { axe.visible = halo[0].visible = halo[1].visible = false; trail = still = 0; }
      for (const q of quakes) {
        if (!q.active) continue;
        q.t += dt;
        const k = q.t / 0.45;
        if (k >= 1) { q.active = false; q.outer.visible = q.inner.visible = false; continue; }
        q.outer.scale.setScalar(q.radius * (0.3 + 0.7 * k));
        q.inner.scale.setScalar(q.radius * 0.5 * (0.3 + 0.7 * k));
        q.outer.material.opacity = 1 - k; q.inner.material.opacity = 1 - k;
      }
      for (const s of slashes) {
        if (!s.active) continue;
        s.t += dt;
        if (s.t >= 0.18) { s.active = false; s.m.visible = false; continue; }
        s.m.position.set(s.pos.x, s.pos.y, s.pos.z);
        s.m.scale.set(1.6, 1, 1);
        if (cam) s.m.quaternion.copy(cam.quaternion).multiply(tmpQ.setFromAxisAngle(Zaxis, s.roll));
      }
      for (const s of shields) {
        if (!s.active) continue;
        s.t += dt;
        if (s.t >= SHIELD_LIFE) { s.active = false; s.m.visible = false; continue; }
        s.vel.y -= GRAVITY * dt;
        s.m.position.addScaledVector(s.vel, dt);
        if (s.m.position.y <= 0.15 && s.vel.y < 0) {
          if (!s.bounced) {
            s.bounced = true;
            s.vel.y = -s.vel.y * 0.4;
            s.vel.x *= 0.6;
            s.vel.z *= 0.6;
          } else {
            s.vel.y = 0;
            s.m.position.y = 0.15;
          }
        }
        s.m.rotation.set(0, s.t * 9, 0);
        const shrink = s.t > SHIELD_SHRINK ? Math.max(0, 1 - (s.t - SHIELD_SHRINK) / (SHIELD_LIFE - SHIELD_SHRINK)) : 1;
        s.m.scale.setScalar(Math.max(0.001, shrink));
      }
    },
    reset() {
      axe.visible = false; trail = still = call = 0;
      for (const q of quakes) { q.active = false; q.outer.visible = q.inner.visible = false; }
      for (const s of slashes) { s.active = false; s.m.visible = false; }
      for (const s of shields) { s.active = false; s.m.visible = false; }
    }
  };
}
