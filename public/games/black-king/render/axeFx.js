// axeFx.js: the axe's throw and the feller's marks. The thrown axe in flight (its hand is empty meanwhile),
// the toss and catch rings, the quake rings on the floor, the clean cut's slash, and a shield flying off a blocker.
// `shared` is the pool set of effects.js, as foeFx.js takes it.
import * as THREE from '../vendor/three.module.js';
import { weaponParts } from './rig.js';
import { toonMaterial } from './toon.js';

const GOLD = 0xffd23f, WHITE = 0xffffff, ORANGE = 0xff8a2a, DUST = 0xd9c9ae;
const AXE_SCALE = 1.25;
const QUAKES = 3, SLASHES = 3, SHIELDS = 4;        // at once
const SHIELD_SPEED = 9, SHIELD_UP = 6, GRAVITY = 14, SHIELD_SHRINK = 0.7, SHIELD_LIFE = 1.2;
const FLOOR_Y = 0.06;

const ringGeo = new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2);
const slashGeo = new THREE.PlaneGeometry(1, 0.05);
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({
  color, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra
});

export function createAxeFx(scene, shared) {
  const mat = Object.assign(toonMaterial(0xffffff, { owned: true }), { vertexColors: true });   // foeFx's material
  const axeGeo = weaponParts('axe').clone().translate(-0.6, 0, 0), shieldGeo = weaponParts('shield');
  const H = new THREE.Matrix4(), Q = new THREE.Quaternion(), Ax = new THREE.Vector3(), Ay = new THREE.Vector3(), Az = new THREE.Vector3();
  const Zaxis = new THREE.Vector3(0, 0, 1), tmpQ = new THREE.Quaternion();
  let clock = 0, trail = 0;

  // The thrown axe: one mesh, shown while attack.toss is set.
  const axe = new THREE.Mesh(axeGeo, mat);
  axe.scale.setScalar(AXE_SCALE); axe.visible = false; axe.frustumCulled = false;
  scene.add(axe);

  // Quake rings: white inside, orange outside, grown and faded over 0.45 s.
  const quakes = [];
  for (let i = 0; i < QUAKES; i++) {
    const outer = new THREE.Mesh(ringGeo, basic(ORANGE)), inner = new THREE.Mesh(ringGeo, basic(WHITE));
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

  function spawnQuake(pos, radius) {
    const q = free(quakes);
    q.active = true; q.t = 0; q.radius = radius;
    q.outer.position.set(pos.x, FLOOR_Y, pos.z); q.inner.position.set(pos.x, FLOOR_Y, pos.z);
    q.outer.visible = q.inner.visible = true;
    // Dust all round the ring's edge.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = radius * (0.7 + Math.random() * 0.3);
      shared.dust(pos.x + Math.cos(a) * r, 0.1, pos.z + Math.sin(a) * r,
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

  // The axe in flight: its shaft (local X) in the upright plane of the flight, turning end over end about the level axis
  // square to it (local Z), head first.
  function placeAxe(t) {
    Az.set(-t.dir.z, 0, t.dir.x);
    if (Az.lengthSq() < 1e-6) Az.set(1, 0, 0);
    Az.normalize();
    Ax.copy(t.dir).normalize();
    Ay.crossVectors(Az, Ax).normalize();
    Q.setFromRotationMatrix(H.makeBasis(Ax, Ay, Az));
    axe.quaternion.copy(Q.multiply(tmpQ.setFromAxisAngle(Zaxis, -(t.spin || 0))));
    axe.position.set(t.pos.x, t.pos.y, t.pos.z);
  }

  return {
    handle(e) {
      switch (e.type) {
        case 'toss': shared.ring(e.pos, GOLD, 0.8, 0.2); break;
        case 'tossCatch': shared.star(e.pos, GOLD, 0.6, { time: 0.15 }); break;
        case 'quake': spawnQuake(e.pos, e.radius || 3); break;
        case 'cleanCut': spawnSlash(e.pos); shared.star(e.pos, GOLD, 0.9, { time: 0.18 }); break;
        case 'shieldTaken': spawnShield(e.pos, e.dir || { x: 0, z: 1 }); break;
        default: break;
      }
    },
    update(dt, world, cam) {
      clock += dt;
      const t = world.player.attack && world.player.attack.toss;
      axe.visible = !!t;
      if (t) {
        placeAxe(t);
        trail += dt;
        while (trail > 0.035) {
          trail -= 0.035;
          shared.spark(t.pos.x, t.pos.y, t.pos.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, 0.3, GOLD);
        }
      } else trail = 0;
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
      axe.visible = false; trail = 0;
      for (const q of quakes) { q.active = false; q.outer.visible = q.inner.visible = false; }
      for (const s of slashes) { s.active = false; s.m.visible = false; }
      for (const s of shields) { s.active = false; s.m.visible = false; }
    }
  };
}
