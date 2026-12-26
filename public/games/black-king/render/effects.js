// effects.js: pooled sparks, dust, rings, burst spheres, projectile meshes and optional damage numbers.
// Particles live in one Points object per kind, so each kind costs one draw call.
import * as THREE from '../vendor/three.module.js';
import { EFFECTS, WEAPON_VISUALS, COLORS } from '../data/visuals.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES } from '../data/enemies.js';
import { orientQuat } from './trails.js';

const PURPLE = 0xb35cff, GOLD = 0xffd34d, RED = 0xff4a4a, GREEN = 0x7dff9a, CYAN = 0x7de8ff, WHITE = 0xffffff;

let dotTex = null;
// A round dot with a soft rim, shared by every particle set.
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.7, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

function particleSet(capacity, { additive, size, gravity, drag }) {
  const pos = new Float32Array(capacity * 3);
  const col = new Float32Array(capacity * 4); // rgb and alpha
  const base = new Float32Array(capacity * 3);
  const vel = new Float32Array(capacity * 3);
  const life = new Float32Array(capacity);
  const maxLife = new Float32Array(capacity);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const mat = new THREE.PointsMaterial({
    size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let next = 0;
  const color = new THREE.Color();
  // Spawn one particle; the colour is `hex`.
  function emit(x, y, z, vx, vy, vz, t, hex) {
    const i = next;
    next = (next + 1) % capacity;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    color.setHex(hex);
    base[i * 3] = color.r; base[i * 3 + 1] = color.g; base[i * 3 + 2] = color.b;
    life[i] = t; maxLife[i] = t;
  }
  function update(dt) {
    let any = false;
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0) continue;
      any = true;
      life[i] -= dt;
      const k = Math.max(0, life[i] / maxLife[i]);
      vel[i * 3 + 1] -= gravity * dt;
      const d = Math.exp(-drag * dt);
      vel[i * 3] *= d; vel[i * 3 + 2] *= d;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      col[i * 4] = base[i * 3]; col[i * 4 + 1] = base[i * 3 + 1]; col[i * 4 + 2] = base[i * 3 + 2]; col[i * 4 + 3] = k;
      if (life[i] <= 0) { pos[i * 3 + 1] = -1e4; col[i * 4 + 3] = 0; }
    }
    if (any) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }
  }
  function reset() {
    life.fill(0);
    for (let i = 0; i < capacity; i++) { pos[i * 3 + 1] = -1e4; col[i * 4 + 3] = 0; }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }
  return { points, emit, update, reset };
}

function burstAt(list, x, y, z, hex, radius) {
  list.push({ x, y, z, hex, radius, t: 0.45, total: 0.45 });
}

export function createEffects(scene, camera, { numbers = false, domLayer = null } = {}) {
  const sparks = particleSet(EFFECTS.sparkCapacity, { additive: false, size: 0.2, gravity: 9, drag: 1.5 });
  const dust = particleSet(EFFECTS.dustCapacity, { additive: false, size: 0.55, gravity: -0.6, drag: 2.2 });
  scene.add(sparks.points, dust.points);

  // Rings: flat discs that face the camera and grow.
  const ringGeo = new THREE.RingGeometry(0.4, 0.5, 28);
  const rings = [];
  for (let i = 0; i < EFFECTS.ringPool; i++) {
    const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mesh.visible = false;
    scene.add(mesh);
    rings.push({ mesh, t: 0, total: 0.3, max: 1, active: false });
  }
  function ring(pos, hex, size, time) {
    let r = rings.find((s) => !s.active) || rings[0];
    r.active = true; r.t = 0; r.total = time; r.max = size;
    r.mesh.position.set(pos.x, pos.y, pos.z);
    r.mesh.material.color.setHex(hex);
    r.mesh.visible = true;
  }

  // Burst spheres for explosions.
  const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
  const bursts = [];
  for (let i = 0; i < EFFECTS.burstPool; i++) {
    const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.visible = false;
    scene.add(mesh);
    bursts.push({ mesh, t: 0, total: 0.5, radius: 1, active: false });
  }
  function burst(pos, hex, radius) {
    let b = bursts.find((s) => !s.active) || bursts[0];
    b.active = true; b.t = 0; b.total = 0.5; b.radius = radius;
    b.mesh.position.set(pos.x, pos.y, pos.z);
    b.mesh.material.color.setHex(hex);
    b.mesh.visible = true;
  }

  // Projectiles: one mesh per live projectile object, shared material per type.
  const projGeo = new THREE.SphereGeometry(0.25, 8, 6);
  const projMats = new Map();
  const projMeshes = new Map();
  const projFree = [];
  let stamp = 0;
  function projMat(type) {
    if (!projMats.has(type)) {
      const hex = type === 'rocket' ? 0xff8a3d : type === 'spell' ? 0xb35cff : 0xf2f2f2;
      projMats.set(type, new THREE.MeshBasicMaterial({ color: hex }));
    }
    return projMats.get(type);
  }
  function syncProjectiles(world) {
    stamp++;
    for (const p of world.projectiles || []) {
      let m = projMeshes.get(p);
      if (!m) {
        m = projFree.pop() || new THREE.Mesh(projGeo, null);
        m.material = projMat(p.type || 'bolt');
        m.visible = true;
        scene.add(m);
        projMeshes.set(p, m);
      }
      m.position.set(p.pos.x, p.pos.y, p.pos.z);
      m.userData.stamp = stamp;
    }
    for (const [p, m] of projMeshes) {
      if (m.userData.stamp !== stamp) {
        scene.remove(m);
        m.visible = false;
        projMeshes.delete(p);
        projFree.push(m);
      }
    }
  }

  // Damage numbers, off unless requested (?numbers=1).
  const dmgPool = [];
  if (numbers && domLayer) {
    for (let i = 0; i < EFFECTS.damageNumberPool; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      el.hidden = true;
      domLayer.appendChild(el);
      dmgPool.push({ el, t: 0, pos: { x: 0, y: 0, z: 0 }, active: false });
    }
  }
  const proj = new THREE.Vector3();
  function damageNumber(pos, amount) {
    if (!dmgPool.length) return;
    const s = dmgPool.find((d) => !d.active) || dmgPool[0];
    s.active = true; s.t = 0;
    s.pos.x = pos.x; s.pos.y = pos.y + 0.5; s.pos.z = pos.z;
    s.el.textContent = String(Math.round(amount));
    s.el.hidden = false;
  }

  const playerPos = (world) => world.player.pos;
  function at(e, world) {
    if (e.pos) return e.pos;
    if (e.enemyId != null) {
      const en = world.enemies.find((x) => x.id === e.enemyId);
      if (en) return en.pos;
    }
    return playerPos(world);
  }

  // Chest height above an event's position, along her up (events carry the feet position).
  function chest(e, world) {
    const p = at(e, world), up = world.player.up;
    return { x: p.x + up.x * 0.95, y: p.y + up.y * 0.95, z: p.z + up.z * 0.95 };
  }

  // Debug hitboxes: the current attack's reach and arc, and every actor's radius. One LineSegments, updated in place.
  const HB_MAX = 2048;
  const hbPos = new Float32Array(HB_MAX * 3);
  const hbGeo = new THREE.BufferGeometry();
  hbGeo.setAttribute('position', new THREE.BufferAttribute(hbPos, 3));
  hbGeo.setDrawRange(0, 0);
  const hbLines = new THREE.LineSegments(hbGeo, new THREE.LineBasicMaterial({ color: 0x7de8ff, depthTest: false, transparent: true, opacity: 0.9 }));
  hbLines.frustumCulled = false;
  hbLines.renderOrder = 20;
  hbLines.visible = false;
  scene.add(hbLines);
  const hbQ = new THREE.Quaternion();
  const hbV = new THREE.Vector3();
  let hbN = 0;
  function hbSegment(ax, ay, az, bx, by, bz) {
    if (hbN + 2 > HB_MAX) return;
    hbPos.set([ax, ay, az, bx, by, bz], hbN * 3);
    hbN += 2;
  }
  // Circle in the plane of `up` around `c`, radius r.
  function hbCircle(c, up, r) {
    const q = orientQuat(hbQ, up, { x: 0, y: 0, z: 1 }) ? hbQ : null;
    if (!q) return;
    let px = null, py = null, pz = null;
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      hbV.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(q).add({ x: c.x, y: c.y, z: c.z });
      if (px !== null) hbSegment(px, py, pz, hbV.x, hbV.y, hbV.z);
      px = hbV.x; py = hbV.y; pz = hbV.z;
    }
  }
  function drawHitboxes(world) {
    hbN = 0;
    const p = world.player;
    if (p.attack) {
      const w = WEAPONS[p.attack.weapon || p.weapon];
      const m = w && w.moves && w.moves[p.attack.key];
      if (m) {
        const q = orientQuat(hbQ, p.up, p.facing) ? hbQ : null;
        if (q) {
          const half = (m.arc || 90) * Math.PI / 360;
          const steps = 10;
          let last = null;
          for (let i = 0; i <= steps; i++) {
            const a = -half + (2 * half * i) / steps;
            hbV.set(Math.sin(a) * m.reach, 0.9, Math.cos(a) * m.reach).applyQuaternion(q).add({ x: p.pos.x, y: p.pos.y, z: p.pos.z });
            if (last) hbSegment(last.x, last.y, last.z, hbV.x, hbV.y, hbV.z);
            last = { x: hbV.x, y: hbV.y, z: hbV.z };
          }
          hbSegment(p.pos.x, p.pos.y + 0.9, p.pos.z, last.x, last.y, last.z);
        }
      }
    }
    hbCircle(p.pos, p.up, p.radius || 0.4);
    for (const e of world.enemies) {
      if (e.hp > 0) hbCircle(e.pos, e.up, (ENEMIES[e.type] && ENEMIES[e.type].radius) || 0.4);
    }
    hbGeo.setDrawRange(0, hbN);
    hbGeo.attributes.position.needsUpdate = true;
  }

  return {
    handle(events, world) {
      for (const e of events) {
        switch (e.type) {
          case 'hit': {
            const pos = chest(e, world);
            const hex = (WEAPON_VISUALS[e.weapon] || {}).color || WHITE;
            const n = e.heavy ? 14 : 8;
            for (let i = 0; i < n; i++) {
              sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 7, Math.random() * 6, (Math.random() - 0.5) * 7, 0.25 + Math.random() * 0.2, hex);
            }
            if (e.heavy) ring(pos, hex, 1.4, 0.22);
            if (numbers && e.amount) damageNumber(pos, e.amount);
            break;
          }
          case 'blocked': {
            const pos = e.pos || playerPos(world);
            for (let i = 0; i < 6; i++) sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4, 0.2, COLORS.edgeGlow);
            break;
          }
          case 'parry': {
            const pos = chest(e, world);
            ring(pos, GOLD, 2.2, 0.28);
            for (let i = 0; i < 18; i++) sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, 0.35, GOLD);
            break;
          }
          case 'enemyDied': {
            const pos = e.pos || playerPos(world);
            for (let i = 0; i < 10; i++) dust.emit(pos.x, pos.y + 0.5, pos.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.7, 0xd8d0c4);
            if (e.abused) for (let i = 0; i < 20; i++) sparks.emit(pos.x, pos.y + 0.8, pos.z, (Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8, 0.4, PURPLE);
            break;
          }
          case 'enemyBroken': ring(at(e, world), PURPLE, 1.2, 0.3); break;
          case 'antagonized': ring(at(e, world), RED, 1.6, 0.35); break;
          case 'playerHurt': {
            const p = playerPos(world);
            for (let i = 0; i < 8; i++) sparks.emit(p.x, p.y + 1, p.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.3, RED);
            break;
          }
          case 'land': {
            if (e.speed > 4) {
              const p = playerPos(world);
              for (let i = 0; i < 8; i++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 4, Math.random() * 1.2, (Math.random() - 0.5) * 4, 0.5, 0xe8dcc0);
            }
            break;
          }
          case 'jump': {
            if (!e.air) { const p = playerPos(world); for (let i = 0; i < 4; i++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3, 0.4, 0xe8dcc0); }
            break;
          }
          case 'dodge': { const p = playerPos(world); for (let i = 0; i < 6; i++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 5, 0.8, (Math.random() - 0.5) * 5, 0.5, 0xe8dcc0); break; }
          case 'abuseHit': {
            const pos = e.pos || playerPos(world);
            for (let i = 0; i < 22; i++) sparks.emit(pos.x, pos.y + 0.8, pos.z, (Math.random() - 0.5) * 9, Math.random() * 8, (Math.random() - 0.5) * 9, 0.45, PURPLE);
            ring(pos, PURPLE, 2.5, 0.35);
            break;
          }
          case 'explosion': {
            const pos = e.pos || playerPos(world);
            burst(pos, 0xffa040, e.radius || 4);
            for (let i = 0; i < 30; i++) sparks.emit(pos.x, pos.y + 0.5, pos.z, (Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14, 0.6, 0xffa040);
            for (let i = 0; i < 16; i++) dust.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.8, 0x9a8f80);
            break;
          }
          case 'heal': ring(playerPos(world), GREEN, 2, 0.4); break;
          case 'fallCancel': ring(playerPos(world), CYAN, 1.2, 0.25); break;
          case 'rageFull': case 'anthemFull': ring(playerPos(world), GOLD, 3, 0.5); break;
          case 'motifStart': ring(playerPos(world), GOLD, 5, 0.8); break;
          case 'motifEnd': ring(playerPos(world), WHITE, 4, 0.5); break;
          default: break;
        }
      }
    },
    update(dt, world, camRef = camera, view = { w: 1, h: 1 }, hitboxes = false) {
      sparks.update(dt);
      dust.update(dt);
      for (const r of rings) {
        if (!r.active) continue;
        r.t += dt;
        const k = r.t / r.total;
        if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
        r.mesh.scale.setScalar(0.3 + k * r.max);
        r.mesh.material.opacity = 1 - k;
        r.mesh.quaternion.copy(camRef.quaternion);
      }
      for (const b of bursts) {
        if (!b.active) continue;
        b.t += dt;
        const k = b.t / b.total;
        if (k >= 1) { b.active = false; b.mesh.visible = false; continue; }
        b.mesh.scale.setScalar(0.2 + k * b.radius);
        b.mesh.material.opacity = 0.5 * (1 - k);
      }
      for (const d of dmgPool) {
        if (!d.active) continue;
        d.t += dt;
        if (d.t >= 0.9) { d.active = false; d.el.hidden = true; continue; }
        proj.set(d.pos.x, d.pos.y + d.t * 1.2, d.pos.z).project(camRef);
        d.el.style.transform = `translate(${((proj.x + 1) / 2) * view.w}px, ${((1 - proj.y) / 2) * view.h}px)`;
        d.el.style.opacity = String(1 - d.t / 0.9);
      }
      if (world) syncProjectiles(world);
      if (world && hitboxes) { hbLines.visible = true; drawHitboxes(world); }
      else hbLines.visible = false;
    },
    burst,
    damageNumber,
    reset() {
      sparks.reset(); dust.reset();
      for (const r of rings) { r.active = false; r.mesh.visible = false; }
      for (const b of bursts) { b.active = false; b.mesh.visible = false; }
      for (const d of dmgPool) { d.active = false; d.el.hidden = true; }
    }
  };
}
