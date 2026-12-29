// effects.js: hit stars and slashes, rings, ink splats, comic explosions, projectile shapes, smoke, sparks and dust,
// plus the optional damage numbers and the hitbox overlay. Particles live in one Points object per kind, and every
// star, slash, ring and ink splat lives in an InstancedMesh, so each kind costs one draw call.
import { createFireballs } from './fireball.js';
import * as THREE from '../vendor/three.module.js';
import { EFFECTS, WEAPON_VISUALS, COLORS, PROJECTILE_VISUALS, SPELL_COLORS, STATUS_VISUALS } from '../data/visuals.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES } from '../data/enemies.js';
import { orientQuat } from './trails.js';
import { createGuardFx } from './guardFx.js';
import { createFoeFx } from './foeFx.js';
import { createAxeFx } from './axeFx.js';
import { wallFocus } from './skaia.js';

const PURPLE = 0xb35cff, GOLD = 0xffd34d, RED = 0xff4a4a, GREEN = 0x7dff9a, CYAN = 0x7de8ff, WHITE = 0xffffff;
const INK_PURPLE = 0x2b0f40;
const Z = new THREE.Vector3(0, 0, 1);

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

// Points set with a fixed capacity: emit() takes the next slot, update() moves and fades every live particle.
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

// Merge simple pieces (any index state) into one non-indexed geometry with position and normal only.
function mergeSimple(list) {
  const parts = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  const total = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nrm.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return out;
}

// Six-point star and a long four-point slash, both flat in XY and facing +Z.
// A comic impact star: sharp points of uneven length.
function starGeometry(points = 8, inner = 0.34) {
  const pos = [], n = points * 2;
  const at = (i) => { const k = i % n, a = (k / n) * Math.PI * 2, r = k % 2 ? inner : 0.72 + 0.28 * ((k * 5) % 7) / 6; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  for (let i = 0; i < n; i++) pos.push(0, 0, 0, ...at(i), ...at(i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function slashGeometry() {
  // Long thin diamond with a little bow: reads as a cut, not a dot.
  const pos = [-1, 0, 0, 0, 0.12, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, -0.12, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function ringGeometry() {
  return new THREE.RingGeometry(0.42, 0.5, 28);
}
// Ink splat: an irregular blob with a few spikes.
function splatGeometry() {
  // A drop of ink: rounded lobes of uneven length, and a few loose drops round it.
  const pos = [], n = 56, r = (i) => { const a = ((i % n) / n) * Math.PI * 2; return 0.5 + 0.34 * Math.pow(Math.abs(Math.sin(a * 3.5 + 0.5 * Math.sin(a * 2))), 2.2) * (0.75 + 0.25 * Math.sin(a * 2 + 1)); };
  const fan = (x, y, m, rad) => {
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2, b = ((i + 1) / m) * Math.PI * 2;
      pos.push(x, y, 0, x + Math.cos(a) * rad(i), y + Math.sin(a) * rad(i), 0, x + Math.cos(b) * rad(i + 1), y + Math.sin(b) * rad(i + 1), 0);
    }
  };
  fan(0, 0, n, r);
  for (const [x, y, s] of [[1.02, 0.3, 0.09], [-0.62, 0.86, 0.12], [-0.9, -0.42, 0.07], [0.3, -1.0, 0.1], [0.62, 0.92, 0.06]]) fan(x, y, 10, () => s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// A pool of instanced flat shapes. Every slot is always in the draw (inactive slots are scaled to zero).
// Slots are spawned with a colour; the colour and size fade over the life.
function instancedPool(geo, { capacity, additive, face = true }) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const slots = [];
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < capacity; i++) {
    mesh.setMatrixAt(i, hidden);
    mesh.setColorAt(i, white);
    slots.push({ active: false, t: 0, total: 0.3, pos: new THREE.Vector3(), size: 1, spin: 0, spinRate: 0, base: new THREE.Color(1, 1, 1), grow: 0.5 });
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  const tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpR = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpColor = new THREE.Color();
  let cursor = 0;
  return {
    mesh,
    spawn(pos, hex, size, time, { spin = 0, spinRate = 0, grow = 0.5 } = {}) {
      let idx = -1;
      for (let k = 0; k < capacity; k++) {
        const j = (cursor + k) % capacity;
        if (!slots[j].active) { idx = j; break; }
      }
      if (idx < 0) idx = cursor; // all busy: take the next one
      cursor = (idx + 1) % capacity;
      const s = slots[idx];
      s.active = true; s.t = 0; s.total = time; s.size = size;
      s.pos.set(pos.x, pos.y, pos.z);
      s.spin = spin; s.spinRate = spinRate; s.grow = grow;
      s.base.setHex(hex);
      mesh.setColorAt(idx, s.base);
      mesh.instanceColor.needsUpdate = true;
    },
    update(dt, camQuat) {
      let touched = false;
      for (let i = 0; i < capacity; i++) {
        const s = slots[i];
        if (!s.active) continue;
        s.t += dt;
        const k = s.t / s.total;
        if (k >= 1) {
          s.active = false;
          mesh.setMatrixAt(i, hidden);
          touched = true;
          continue;
        }
        // Pop out quickly, then shrink and fade (the fade is colour, since additive cannot take alpha per instance).
        const pop = Math.min(1, k / s.grow);
        const scale = s.size * (0.3 + 0.7 * Math.sin(pop * Math.PI * 0.5)) * (1 - 0.35 * k * k);
        tmpS.set(scale, scale, scale);
        tmpP.copy(s.pos);
        if (face && camQuat) tmpQ.copy(camQuat); else tmpQ.identity();
        tmpR.setFromAxisAngle(Z, s.spin + s.spinRate * s.t);
        tmpQ.multiply(tmpR);
        tmpM.compose(tmpP, tmpQ, tmpS);
        mesh.setMatrixAt(i, tmpM);
        const fade = additive ? 1 - k : 1;
        tmpColor.copy(s.base).multiplyScalar(fade);
        mesh.setColorAt(i, tmpColor);
        touched = true;
      }
      if (touched) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    reset() {
      for (let i = 0; i < capacity; i++) { slots[i].active = false; mesh.setMatrixAt(i, hidden); }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Projectile shapes, one instanced pool per type. The shape points along the velocity (+Z).
function projectileGeometry(type) {
  switch (type) {
    case 'arrow': return mergeSimple([
      new THREE.CylinderGeometry(0.03, 0.03, 1.1, 4).rotateX(Math.PI / 2),
      new THREE.ConeGeometry(0.09, 0.26, 4).rotateX(Math.PI / 2).translate(0, 0, 0.66),
      new THREE.BoxGeometry(0.16, 0.02, 0.1).translate(0, 0, -0.5)
    ]);
    case 'rocket': return mergeSimple([
      new THREE.CapsuleGeometry(0.11, 0.5, 3, 8).rotateX(Math.PI / 2),
      new THREE.ConeGeometry(0.11, 0.24, 8).rotateX(Math.PI / 2).translate(0, 0, 0.6),
      new THREE.BoxGeometry(0.02, 0.2, 0.14).translate(0, 0, -0.34),
      new THREE.BoxGeometry(0.2, 0.02, 0.14).translate(0, 0, -0.34)
    ]);
    case 'blaster': return new THREE.SphereGeometry(0.12, 8, 6).scale(1, 1, 3.2);
    case 'spell': return new THREE.IcosahedronGeometry(0.22, 1);
    case 'hex': return new THREE.TorusGeometry(0.28, 0.09, 6, 6);
    default: return new THREE.SphereGeometry(0.2, 8, 6);
  }
}

const PROJ_TYPES = ['arrow', 'rocket', 'blaster', 'spell', 'hex', 'shot'];
// Additive light washes out to white on the pale floor, so the hex orb keeps its own colour.
const ADDITIVE_PROJ = { blaster: true, spell: true };

export function createEffects(scene, camera, { numbers = false, domLayer = null } = {}) {
  const sparks = particleSet(EFFECTS.sparkCapacity, { additive: false, size: 0.2, gravity: 9, drag: 1.5 });
  const dust = particleSet(EFFECTS.dustCapacity, { additive: false, size: 0.55, gravity: -0.6, drag: 2.2 });
  const smoke = particleSet(EFFECTS.smokeCapacity, { additive: false, size: 0.9, gravity: -0.4, drag: 1.8 });
  scene.add(sparks.points, dust.points, smoke.points);

  // Stars and slashes: the hit shapes. Rings: shockwaves and auras. Ink: abuse splats.
  const stars = instancedPool(starGeometry(), { capacity: EFFECTS.starPool, additive: true });
  const slashes = instancedPool(slashGeometry(), { capacity: EFFECTS.starPool / 2, additive: true });
  const rings = instancedPool(ringGeometry(), { capacity: EFFECTS.ringPool, additive: true });
  const ink = instancedPool(splatGeometry(), { capacity: EFFECTS.inkPool, additive: false });
  scene.add(stars.mesh, slashes.mesh, rings.mesh, ink.mesh);

  // Shock rings: flat thick gold rings on the floor that grow to the event's radius (the rook's slam).
  const shockGeo = new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2);
  const shocks = [];
  for (let i = 0; i < 2; i++) {
    const mesh = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: 0xd63a1e, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.visible = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    shocks.push({ mesh, t: 0, total: 0.25, radius: 2.5, active: false });
  }
  function shockRing(pos, radius) {
    const s = shocks.find((x) => !x.active) || shocks[0];
    s.active = true; s.t = 0; s.radius = radius;
    s.mesh.position.set(pos.x, pos.y + 0.06, pos.z);
    s.mesh.visible = true;
  }

  const fireballs = createFireballs(scene, EFFECTS.burstPool);
  const burst = (pos, radius) => fireballs.spawn(pos, radius);

  // Projectiles: an instanced pool per shape.
  const projPools = {};
  for (const type of PROJ_TYPES) {
    const vis = PROJECTILE_VISUALS[type] || PROJECTILE_VISUALS.shot;
    const mat = new THREE.MeshBasicMaterial({ color: vis.color, blending: ADDITIVE_PROJ[type] ? THREE.AdditiveBlending : THREE.NormalBlending, transparent: !!ADDITIVE_PROJ[type], depthWrite: !ADDITIVE_PROJ[type] });
    const mesh = new THREE.InstancedMesh(projectileGeometry(type), mat, EFFECTS.projCapacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    scene.add(mesh);
    projPools[type] = { mesh, n: 0 };
  }
  const rocketAcc = new WeakMap();
  const projQ = new THREE.Quaternion(), projSpin = new THREE.Quaternion(), projM = new THREE.Matrix4(), projS = new THREE.Vector3(1, 1, 1), projP = new THREE.Vector3(), projDir = new THREE.Vector3();
  function syncProjectiles(world, dt, now) {
    for (const type of PROJ_TYPES) projPools[type].n = 0;
    for (const p of world.projectiles || []) {
      const type = PROJ_TYPES.includes(p.type) ? p.type : 'shot';
      const pool = projPools[type];
      if (pool.n >= EFFECTS.projCapacity) continue;
      projP.set(p.pos.x, p.pos.y, p.pos.z);
      projDir.set(p.vel.x, p.vel.y, p.vel.z);
      if (projDir.lengthSq() > 1e-6) projQ.setFromUnitVectors(Z, projDir.normalize());
      else projQ.identity();
      if (type === 'hex') { projSpin.setFromAxisAngle(Z, now * 6 + p.id); projQ.multiply(projSpin); }
      projM.compose(projP, projQ, projS);
      pool.mesh.setMatrixAt(pool.n, projM);
      pool.n++;
      if (type === 'rocket') {
        // Smoke trail: one puff every 35 ms behind each rocket.
        const acc = (rocketAcc.get(p) || 0) + dt;
        if (acc > 0.035) {
          smoke.emit(p.pos.x, p.pos.y, p.pos.z, (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6, 0.9, COLORS.smoke);
          rocketAcc.set(p, 0);
        } else rocketAcc.set(p, acc);
      }
    }
    // A rocket with the fuse lit, in someone's hands (sim/carry.js): it smokes. A rook or a bishop has it standing at its feet.
    for (const e of world.enemies) {
      if (!e.fuse) continue;
      const own = e.state === 'dazed', r = e.radius + 0.25, x = e.pos.x + e.facing.x * r, y = e.pos.y + (own ? 1 : 0.3), z = e.pos.z + e.facing.z * r, pool = projPools.rocket;
      if (!own && pool.n < EFFECTS.projCapacity) pool.mesh.setMatrixAt(pool.n++, projM.compose(projP.set(x, y + 0.2, z), projQ.setFromUnitVectors(Z, projDir.set(0, 1, 0)), projS));
      const acc = (rocketAcc.get(e) || 0) + dt, on = acc > 0.05;
      rocketAcc.set(e, on ? 0 : acc);
      if (on) smoke.emit(x, y, z, (Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8, 0.5, COLORS.smoke);
    }
    for (const type of PROJ_TYPES) {
      const pool = projPools[type];
      pool.mesh.count = pool.n;
      pool.mesh.visible = pool.n > 0;
      if (pool.n) pool.mesh.instanceMatrix.needsUpdate = true;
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
  // Actor by id: 'player' or an enemy id. Falls back to her.
  function actorPos(id, world) {
    if (id === 'player' || id == null) return playerPos(world);
    const en = world.enemies.find((x) => x.id === id);
    return en ? en.pos : playerPos(world);
  }

  // Chest height above an event's position, along her up (events carry the feet position).
  function chest(e, world) {
    const p = at(e, world), up = world.player.up;
    return { x: p.x + up.x * 0.95, y: p.y + up.y * 0.95, z: p.z + up.z * 0.95 };
  }

  // Shapes in one place, so each event reads as a short recipe.
  function starBurst(pos, hex, size, { time = 0.32, spin = true } = {}) {
    stars.spawn(pos, hex, size, time, { spin: Math.random() * 6, spinRate: spin ? (Math.random() < 0.5 ? 5 : -5) : 0, grow: 0.25 });
  }
  function slashBurst(pos, hex, size, time = 0.28) {
    slashes.spawn(pos, hex, size, time, { spin: Math.random() * Math.PI, spinRate: 0, grow: 0.2 });
    slashes.spawn(pos, hex, size * 0.7, time, { spin: Math.random() * Math.PI + Math.PI / 2, spinRate: 0, grow: 0.2 });
  }
  function ring(pos, hex, size, time) {
    rings.spawn(pos, hex, size, time, { grow: 0.6 });
  }
  function inkSplat(pos, hex, size) {
    for (let i = 0; i < 2; i++) {
      // Beside the body, not on it, so the victim stays in view. Small and brief: it hangs in the air like spilled ink.
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 0.5;
      const p = { x: pos.x + Math.cos(a) * r, y: Math.max(0.25, pos.y - 0.5 + Math.random() * 0.7), z: pos.z + Math.sin(a) * r };
      ink.spawn(p, hex, size * (0.7 + Math.random() * 0.5), 0.3, { spin: Math.random() * 6, grow: 0.15 });
    }
  }
  // Comic beats (render/guardFx.js) share the sparks, smoke and star pools above.
  const pools = {
    spark: (x, y, z, vx, vy, vz, t, hex) => sparks.emit(x, y, z, vx, vy, vz, t, hex),
    puff: (x, y, z, vx, vy, vz, t, hex) => smoke.emit(x, y, z, vx, vy, vz, t, hex),
    dust: (x, y, z, vx, vy, vz, t, hex) => dust.emit(x, y, z, vx, vy, vz, t, hex),
    star: starBurst, ring, shock: shockRing
  };
  const guard = createGuardFx(scene, pools), foes = createFoeFx(scene, pools), axe = createAxeFx(scene, pools);
  const camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), hitDir = new THREE.Vector3();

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

  // Status auras: each active status puts sparks on its actor every 0.12 s (up for good, down for bad).
  const auras = new Map();
  let clock = 0;

  return {
    handle(events, world) {
      // A combo on the same step makes the hits in it finishers.
      const combo = events.some((e) => e.type === 'combo');
      for (const e of events) {
        switch (e.type) {
          case 'hit': {
            // A blow that met an enemy's shield: a flash on the shield's side, no body burst and no number.
            if (e.shielded) {
              const at = chest(e, world), her = e.from || playerPos(world);
              at.y += 0.35;   // over her shoulder, or her own body hides it
              const from = { x: at.x + (her.x - at.x) * 0.3, y: at.y, z: at.z + (her.z - at.z) * 0.3 };
              if (e.shield === 'dull') {
                guard.shieldAt(at, from, 0x8a8496, 0.8);
                for (let i = 0; i < 4; i++) sparks.emit(from.x, from.y, from.z, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.25, 0x8a8496);
              } else if (e.shield === 'wear') guard.shieldAt(at, from, 0xc9e8ff, 0.95);
              else guard.shieldAt(at, from, WHITE, 1.15);
              break;
            }
            // Sparks and the slash fly along the swing: from her to the enemy.
            const pos = chest(e, world);
            const hex = (WEAPON_VISUALS[e.weapon] || {}).color || WHITE;
            const level = combo ? 2 : e.heavy ? 1 : 0; // light, heavy, finisher
            const n = [8, 14, 22][level], spd = [4.5, 6.5, 8.5][level];
            const from = playerPos(world), foe = at(e, world);
            hitDir.set(foe.x - from.x, 0, foe.z - from.z);
            if (hitDir.lengthSq() < 1e-6) hitDir.set(world.player.facing.x, 0, world.player.facing.z);
            hitDir.normalize();
            camRight.set(camera.matrixWorld.elements[0], camera.matrixWorld.elements[1], camera.matrixWorld.elements[2]);
            camUp.set(camera.matrixWorld.elements[4], camera.matrixWorld.elements[5], camera.matrixWorld.elements[6]);
            const spin = Math.atan2(hitDir.dot(camUp), hitDir.dot(camRight));
            for (let i = 0; i < n; i++) {
              const k = spd * (0.4 + Math.random() * 0.8);
              sparks.emit(pos.x, pos.y, pos.z, hitDir.x * k + (Math.random() - 0.5) * 2, 1 + Math.random() * 4, hitDir.z * k + (Math.random() - 0.5) * 2, 0.25 + Math.random() * 0.2, hex);
            }
            starBurst(pos, hex, [0.5, 0.85, 1.2][level], { time: [0.16, 0.2, 0.24][level] });   // small and quick: it marks the blow, it must not hide it
            const size = [0.9, 1.6, 2.1][level];
            slashes.spawn(pos, hex, size, 0.28, { spin, spinRate: 0, grow: 0.2 });
            slashes.spawn(pos, hex, size * 0.7, 0.28, { spin: spin + Math.PI / 2, spinRate: 0, grow: 0.2 });
            if (level >= 1) ring(pos, hex, level === 2 ? 2.0 : 1.4, 0.22);
            if (level === 2) { ring(pos, GOLD, 2.6, 0.3); starBurst(pos, WHITE, 0.8, { time: 0.18 }); }
            if (e.weapon === 'whip') starBurst(pos, WHITE, 0.6, { time: 0.12 }); // the crack at the lash's end
            if (numbers && e.amount) damageNumber(pos, e.amount);
            break;
          }
          case 'blocked': {
            // A heavier, flat spark and a shield flash on the side it came from.
            const pos = e.pos || playerPos(world);
            for (let i = 0; i < 10; i++) sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.22, COLORS.edgeGlow);
            starBurst(pos, 0xfff3c0, 1.0, { time: 0.2 });
            guard.handle(e, world);
            break;
          }
          case 'parry': {
            // A crisp flash: white-gold slash and star, one ring, a few sparks.
            const pos = chest(e, world);
            slashBurst(pos, 0xfffbe0, 2.4, 0.2);
            starBurst(pos, GOLD, 1.8, { time: 0.24 });
            ring(pos, GOLD, 2.2, 0.28);
            for (let i = 0; i < 18; i++) sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, 0.35, GOLD);
            guard.handle(e, world);
            break;
          }
          case 'enemyDied': {
            const pos = e.pos || playerPos(world);
            for (let i = 0; i < 10; i++) dust.emit(pos.x, pos.y + 0.5, pos.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.7, 0xd8d0c4);
            if (e.abused) {
              for (let i = 0; i < 20; i++) sparks.emit(pos.x, pos.y + 0.8, pos.z, (Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8, 0.4, PURPLE);
              inkSplat({ x: pos.x, y: pos.y + 0.8, z: pos.z }, INK_PURPLE, 0.4);
            }
            break;
          }
          case 'enemyBroken': ring(at(e, world), PURPLE, 1.2, 0.3); break;
          case 'antagonized': guard.handle(e, world); break;
          case 'playerHurt': {
            const p = playerPos(world);
            for (let i = 0; i < 8; i++) sparks.emit(p.x, p.y + 1, p.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.3, RED);
            starBurst({ x: p.x, y: p.y + 1, z: p.z }, RED, 0.8, { time: 0.25 });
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
            const p = playerPos(world);
            if (!e.air) { for (let i = 0; i < 4; i++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3, 0.4, 0xe8dcc0); }
            else ring({ x: p.x, y: p.y + 0.05, z: p.z }, 0xf4fbff, 0.7, 0.22);
            break;
          }
          case 'dodge': { const p = playerPos(world); for (let i = 0; i < 6; i++) dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 5, 0.8, (Math.random() - 0.5) * 5, 0.5, 0xe8dcc0); break; }
          case 'abuseHit': {
            // Purple: a star, a slash, ink splashes, sparks and a ring. No blood.
            const pos = e.pos || playerPos(world);
            const c = { x: pos.x, y: pos.y + 0.8, z: pos.z };
            for (let i = 0; i < 22; i++) sparks.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 9, Math.random() * 8, (Math.random() - 0.5) * 9, 0.45, PURPLE);
            if (e.boom) {
              burst(c, 1.5);
              for (let i = 0; i < 10; i++) smoke.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.9, 0x5a5060);
              break;
            }
            starBurst(c, PURPLE, 0.8, { time: 0.18 });
            slashBurst(c, 0xe0a8ff, 1.7, 0.22);
            inkSplat(c, INK_PURPLE, 0.36);
            ring(pos, PURPLE, 2.5, 0.35);
            break;
          }
          case 'explosion': {
            // Dark core to orange to yellow, with smoke and a spray of sparks.
            const pos = e.pos || playerPos(world);
            burst(pos, (e.radius || 4) * 0.62);
            for (let i = 0; i < 30; i++) sparks.emit(pos.x, pos.y + 0.5, pos.z, (Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14, 0.6, 0xffa040);
            for (let i = 0; i < 16; i++) dust.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.8, 0x9a8f80);
            for (let i = 0; i < 8; i++) smoke.emit(pos.x, pos.y + 0.6, pos.z, (Math.random() - 0.5) * 5, 1 + Math.random() * 2, (Math.random() - 0.5) * 5, 1.1, 0x4a4040);
            starBurst(pos, 0xffffff, (e.radius || 4) * 0.7, { time: 0.12 });
            break;
          }
          case 'weakspot': {
            const pos = e.pos || playerPos(world);
            starBurst(pos, 0xfff6c8, 1.6, { time: 0.36 });
            slashBurst(pos, GOLD, 1.8, 0.24);
            ring(pos, GOLD, 1.6, 0.3);
            for (let i = 0; i < 10; i++) sparks.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.3, GOLD);
            break;
          }
          case 'shieldBroken': {
            // Glass-like shards of light, a white ring and dust.
            const pos = e.pos || playerPos(world);
            starBurst(pos, 0xffffff, 2.6, { time: 0.4 });
            ring(pos, 0xe8f8ff, 3.2, 0.42);
            for (let i = 0; i < 26; i++) sparks.emit(pos.x, pos.y + 1, pos.z, (Math.random() - 0.5) * 10, Math.random() * 7, (Math.random() - 0.5) * 10, 0.5, 0xd8f0ff);
            for (let i = 0; i < 10; i++) dust.emit(pos.x, pos.y + 1, pos.z, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4, 0.6, 0xf2f6ff);
            break;
          }
          case 'cast': {
            // A spell glyph ring at the caster's chest, sparks in the spell's colour.
            const pos = actorPos(e.enemyId, world);
            const hex = SPELL_COLORS[e.spell] ?? SPELL_COLORS.default;
            const c = { x: pos.x, y: pos.y + 1.1, z: pos.z };
            ring(c, hex, 1.8, 0.35);
            starBurst(c, hex, 0.9, { time: 0.3 });
            for (let i = 0; i < 8; i++) sparks.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.45, hex);
            break;
          }
          case 'status': {
            const key = `${e.actorId}|${e.id}`;
            if (e.on) {
              const vis = STATUS_VISUALS[e.id] || STATUS_VISUALS.default;
              auras.set(key, { actorId: e.actorId, id: e.id, color: vis.color, good: vis.good, timer: 0 });
            } else {
              auras.delete(key);
            }
            break;
          }
          case 'shot': {
            const pos = e.pos || playerPos(world);
            const vis = PROJECTILE_VISUALS[e.shotType] || PROJECTILE_VISUALS.shot;
            starBurst(pos, vis.color, 0.55, { time: 0.18 });
            break;
          }
          case 'shock': {
            // The rook's slam: a fast gold ring on the floor, a dust burst and a few sparks.
            const pos = e.pos || at(e, world);
            shockRing(pos, e.radius || 2.5);
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * Math.PI * 2, sp = 3 + Math.random() * 2;
              dust.emit(pos.x, pos.y + 0.2, pos.z, Math.cos(a) * sp, 0.6 + Math.random(), Math.sin(a) * sp, 0.6, 0xd8c8a8);
            }
            for (let i = 0; i < 8; i++) sparks.emit(pos.x, pos.y + 0.3, pos.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.35, GOLD);
            break;
          }
          case 'heal': ring(playerPos(world), GREEN, 2, 0.4); break;
          case 'fallCancel': ring(playerPos(world), CYAN, 1.2, 0.25); break;
          case 'rageFull': case 'anthemFull': ring(playerPos(world), GOLD, 3, 0.5); break;
          case 'motifStart': ring(playerPos(world), GOLD, 5, 0.8); break;
          case 'motifEnd': ring(playerPos(world), WHITE, 4, 0.5); break;
          default: guard.handle(e, world); foes.handle(e, world); axe.handle(e, world); break;
        }
      }
    },
    update(dt, world, camRef = camera, view = { w: 1, h: 1 }, hitboxes = false) {
      clock += dt;
      if (world) wallFocus.copy(world.player.pos);
      sparks.update(dt);
      dust.update(dt);
      smoke.update(dt);
      stars.update(dt, camRef.quaternion);
      slashes.update(dt, camRef.quaternion);
      rings.update(dt, camRef.quaternion);
      ink.update(dt, camRef.quaternion);
      for (const s of shocks) {
        if (!s.active) continue;
        s.t += dt;
        const k = s.t / s.total;
        if (k >= 1) { s.active = false; s.mesh.visible = false; continue; }
        s.mesh.scale.setScalar(s.radius * (0.25 + 0.75 * k));
        s.mesh.material.opacity = 1 - k * k;
      }
      fireballs.update(dt);
      for (const d of dmgPool) {
        if (!d.active) continue;
        d.t += dt;
        if (d.t >= 0.9) { d.active = false; d.el.hidden = true; continue; }
        proj.set(d.pos.x, d.pos.y + d.t * 1.2, d.pos.z).project(camRef);
        d.el.style.transform = `translate(${((proj.x + 1) / 2) * view.w}px, ${((1 - proj.y) / 2) * view.h}px)`;
        d.el.style.opacity = String(1 - d.t / 0.9);
      }
      if (world) {
        syncProjectiles(world, dt, clock);
        // Auras: drop finished ones (their actor is gone) and sparkle the rest.
        for (const a of auras.values()) {
          a.timer -= dt;
          if (a.timer > 0) continue;
          a.timer = 0.12;
          const p = actorPos(a.actorId, world);
          const up = a.good ? 1 : -1;
          const hex = a.color;
          const x = p.x + (Math.random() - 0.5) * 0.8, y = p.y + 0.3 + Math.random() * 1.4, z = p.z + (Math.random() - 0.5) * 0.8;
          sparks.emit(x, y, z, 0, up * (0.8 + Math.random() * 0.8), 0, 0.5, hex);
        }
      }
      if (world) { guard.update(dt, world, camRef); foes.update(dt, world, camRef); axe.update(dt, world, camRef); }
      if (world && hitboxes) { hbLines.visible = true; drawHitboxes(world); }
      else hbLines.visible = false;
    },
    burst,
    damageNumber,
    reset() {
      sparks.reset(); dust.reset(); smoke.reset();
      stars.reset(); slashes.reset(); rings.reset(); ink.reset();
      fireballs.reset();
      for (const s of shocks) { s.active = false; s.mesh.visible = false; }
      for (const d of dmgPool) { d.active = false; d.el.hidden = true; }
      for (const type of PROJ_TYPES) { projPools[type].mesh.visible = false; projPools[type].n = 0; }
      auras.clear();
      guard.reset();
      foes.reset();
      axe.reset();
    }
  };
}
