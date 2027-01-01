// guardFx.js: the small comic beats of the fight. Glints, charge sparks, link stars, guard and deflect flashes,
// anger marks, speed lines, glide streaks and dazed stars. Sparks, smoke, stars and rings are the pools of
// effects.js (passed in as `shared`). This module adds five draw calls of its own, one per shape.
import * as THREE from '../vendor/three.module.js';
import { scatter } from './effectShapes.js';
import { WEAPON_VISUALS } from '../data/visuals.js';
import { ENEMIES } from '../data/enemies.js';
import { rushes } from '../sim/ninja.js';
import { findEnemy } from '../sim/common.js';

const GOLD = 0xffd34d, WHITE = 0xffffff, RED = 0xff4a4a, INK = 0x1a1224, PALE = 0xcfefff;
const tmpM = new THREE.Matrix4();
const tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

// Flat star with `points` tips, sharp when inner is small. Facing +Z.
function starGeometry(points, inner) {
  const pos = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2, b = a + Math.PI / points, r = i % 2 ? inner : 1, q = i % 2 ? 1 : inner;
    pos.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * q, Math.sin(b) * q, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
// Guard shield: flat top, pointed foot.
function shieldGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.55); s.lineTo(0.5, 0.55); s.lineTo(0.5, 0.05);
  s.quadraticCurveTo(0.5, -0.45, 0, -0.7);
  s.quadraticCurveTo(-0.5, -0.45, -0.5, 0.05); s.closePath();
  return new THREE.ShapeGeometry(s);
}
// Comic anger mark: four rounded lobes.
function angerGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2 + 0.3;
    const r = 0.42 + 0.3 * Math.pow(Math.abs(Math.cos(2 * a)), 4);
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(s);
}

// Flat shapes that always face the camera. Each spawn takes a free slot; `size` pops out, then shrinks.
function facingPool(geo, capacity) {
  const mat = new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;   // nothing shows until a spawn
  const slots = [];
  for (let i = 0; i < capacity; i++) {
    mesh.setMatrixAt(i, hidden);
    mesh.setColorAt(i, new THREE.Color(WHITE));
    slots.push({ active: false, t: 0, total: 0.2, pos: new THREE.Vector3(), size: 1, grow: 0.3 });
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  let cursor = 0;
  const color = new THREE.Color();
  return {
    mesh,
    spawn(pos, hex, size, time, grow = 0.3) {
      let idx = cursor;
      for (let k = 0; k < capacity; k++) { const j = (cursor + k) % capacity; if (!slots[j].active) { idx = j; break; } }
      cursor = (idx + 1) % capacity;
      const s = slots[idx];
      s.active = true; s.t = 0; s.total = time;
      mesh.visible = true;
      s.size = size; s.grow = grow;
      s.pos.set(pos.x, pos.y, pos.z);
      color.setHex(hex);
      mesh.setColorAt(idx, color);
      mesh.instanceColor.needsUpdate = true;
    },
    update(dt, camQuat) {
      let touched = false, live = 0;
      for (let i = 0; i < capacity; i++) {
        const s = slots[i];
        if (!s.active) continue;
        s.t += dt;
        const k = s.t / s.total;
        touched = true;
        if (k >= 1) { s.active = false; mesh.setMatrixAt(i, hidden); continue; }
        live++;
        const pop = Math.min(1, k / s.grow);
        const sc = s.size * (0.35 + 0.65 * Math.sin(pop * Math.PI * 0.5)) * (1 - 0.4 * k * k);
        tmpS.set(sc, sc, sc);
        tmpP.copy(s.pos);
        tmpQ.copy(camQuat);
        mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
      }
      if (touched) mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = live > 0;
    },
    reset() {
      for (let i = 0; i < capacity; i++) {
        slots[i].active = false;
        mesh.setMatrixAt(i, hidden);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = false;
    }
  };
}

// Speed streaks: tapered quads that drift and fade in two steps. One mesh, one draw call.
function streakPool(capacity) {
  const pos = new Float32Array(capacity * 4 * 3), col = new Float32Array(capacity * 4 * 4), idx = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const b = i * 4;
    idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3), ca = new THREE.BufferAttribute(col, 4);
  pa.setUsage(THREE.DynamicDrawUsage); ca.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('color', ca); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.visible = false;   // nothing shows until a spawn
  let wasLive = false;
  const slots = [];
  for (let i = 0; i < capacity; i++) {
    slots.push({
      on: false, t: 0, total: 0.2,
      a: new THREE.Vector3(), b: new THREE.Vector3(), v: new THREE.Vector3(),
      width: 0.1, r: 1, g: 1, bl: 1
    });
  }
  let cursor = 0;
  const side = new THREE.Vector3(), dir = new THREE.Vector3(), toCam = new THREE.Vector3(), tmpColor = new THREE.Color();
  const hideSlot = (i) => {
    for (let c = 0; c < 4; c++) col[(i * 4 + c) * 4 + 3] = 0;
  };
  for (let i = 0; i < capacity; i++) hideSlot(i);
  return {
    mesh,
    spawn(a, b, hex, time, width, vel = null) {
      const i = cursor;
      cursor = (cursor + 1) % capacity;
      const s = slots[i];
      s.on = true; s.t = 0; s.total = time;
      mesh.visible = true;
      s.width = width;
      s.a.set(a.x, a.y, a.z); s.b.set(b.x, b.y, b.z);
      if (vel) s.v.set(vel.x, vel.y, vel.z); else s.v.set(0, 0, 0);
      tmpColor.setHex(hex);
      s.r = tmpColor.r; s.g = tmpColor.g; s.bl = tmpColor.b;
    },
    update(dt, cam) {
      let live = 0;
      for (let i = 0; i < capacity; i++) {
        const s = slots[i];
        if (!s.on) continue;
        s.t += dt;
        if (s.t >= s.total) { s.on = false; hideSlot(i); continue; }
        live++;
        s.a.addScaledVector(s.v, dt); s.b.addScaledVector(s.v, dt);
        const k = s.t / s.total;
        // Two steps: solid, then a lighter band.
        const alpha = k < 0.5 ? 0.9 : 0.4;
        dir.subVectors(s.b, s.a);
        if (dir.lengthSq() < 1e-9) { hideSlot(i); continue; }
        dir.normalize();
        toCam.subVectors(cam, s.a).normalize();
        side.crossVectors(dir, toCam);
        if (side.lengthSq() < 1e-9) side.set(0, 1, 0); else side.normalize();
        const wTail = s.width * 0.15, wHead = s.width * (1 - 0.5 * k);
        const v = i * 4 * 3, c = i * 4 * 4;
        // tail (a) thin, head (b) wide
        pos[v] = s.a.x - side.x * wTail; pos[v + 1] = s.a.y - side.y * wTail; pos[v + 2] = s.a.z - side.z * wTail;
        pos[v + 3] = s.a.x + side.x * wTail; pos[v + 4] = s.a.y + side.y * wTail; pos[v + 5] = s.a.z + side.z * wTail;
        pos[v + 6] = s.b.x - side.x * wHead; pos[v + 7] = s.b.y - side.y * wHead; pos[v + 8] = s.b.z - side.z * wHead;
        pos[v + 9] = s.b.x + side.x * wHead; pos[v + 10] = s.b.y + side.y * wHead; pos[v + 11] = s.b.z + side.z * wHead;
        for (let q = 0; q < 4; q++) {
          col[c + q * 4] = s.r; col[c + q * 4 + 1] = s.g; col[c + q * 4 + 2] = s.bl;
          col[c + q * 4 + 3] = q < 2 ? alpha * 0.3 : alpha; // tail faint, head solid
        }
      }
      // Nothing to upload while no streak is on; one more upload after the last one is hidden clears it.
      if (live || wasLive) { pa.needsUpdate = true; ca.needsUpdate = true; }
      wasLive = live > 0;
      mesh.visible = live > 0;
    },
    reset() {
      for (let i = 0; i < capacity; i++) { slots[i].on = false; hideSlot(i); }
      ca.needsUpdate = true; mesh.visible = false; wasLive = false;
    }
  };
}

export function createGuardFx(scene, shared) {
  const glint = facingPool(starGeometry(4, 0.1), 8);
  const shield = facingPool(shieldGeometry(), 8);
  const anger = facingPool(angerGeometry(), 8);
  const streaks = streakPool(48);
  // Dazed stars: one instanced mesh, three stars per dazed enemy, positioned every frame.
  const orbitMesh = new THREE.InstancedMesh(
    starGeometry(5, 0.42),
    new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),
    12
  );
  orbitMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  orbitMesh.frustumCulled = false;
  orbitMesh.renderOrder = 8;
  orbitMesh.visible = false;   // drawn only while a dazed enemy has stars round its head
  const orbitColor = new THREE.Color(GOLD);
  for (let i = 0; i < 12; i++) { orbitMesh.setMatrixAt(i, hidden); orbitMesh.setColorAt(i, orbitColor); }
  orbitMesh.instanceMatrix.needsUpdate = true;
  orbitMesh.instanceColor.needsUpdate = true;
  scene.add(glint.mesh, shield.mesh, anger.mesh, streaks.mesh, orbitMesh);

  const pools = [glint, shield, anger];
  let clock = 0, streakAcc = 0, glideAcc = 0, driftAcc = 0, chargeAcc = 0;

  function chestOf(p, up, h = 0.95) { return { x: p.x + up.x * h, y: p.y + up.y * h, z: p.z + up.z * h }; }
  // A point at the blade's tip, from her position and facing. Good enough for a glint.
  function tipOf(world, weapon) {
    const p = world.player;
    const reach = ((WEAPON_VISUALS[weapon] || WEAPON_VISUALS.axe).radius) * 0.6;
    return {
      x: p.pos.x + p.up.x * 0.95 + p.facing.x * reach,
      y: p.pos.y + p.up.y * 0.95 + p.facing.y * reach,
      z: p.pos.z + p.up.z * 0.95 + p.facing.z * reach
    };
  }
  function handArea(world) {
    const p = world.player;
    return {
      x: p.pos.x + p.up.x * 1.0 + p.facing.x * 0.4,
      y: p.pos.y + p.up.y * 1.0 + p.facing.y * 0.4,
      z: p.pos.z + p.up.z * 1.0 + p.facing.z * 0.4
    };
  }
  function randomSide(out) {
    const a = Math.random() * Math.PI * 2;
    out.x = Math.cos(a); out.y = 0.15 + Math.random() * 0.25; out.z = Math.sin(a);
    return out;
  }

  // Shield flash on the side a blow came from. `from` is the hit point, `at` the place she stands.
  function shieldAt(at, from, hex, size) {
    const d = { x: from.x - at.x, y: from.y - at.y, z: from.z - at.z };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    const sp = { x: at.x + (d.x / l) * 0.6, y: at.y + (d.y / l) * 0.6, z: at.z + (d.z / l) * 0.6 };
    shield.spawn(sp, INK, size * 1.12, 0.22, 0.2);
    shield.spawn(sp, hex, size, 0.2, 0.2);
  }

  const dirTmp = { x: 0, y: 0, z: 0 };
  return {
    // Shield flash for guard and parry. `at` is her chest, `from` the blow's point.
    shieldAt,
    handle(e, world) {
      const p = world.player;
      switch (e.type) {
        case 'tell': {   // tap the guard now
          const en = findEnemy(world, e.enemyId);
          if (!en) break;
          const g = chestOf(en.pos, en.up, (en.height || 1.6) * 1.2);
          glint.spawn(g, RED, 1.5, 0.34, 0.2); glint.spawn(g, WHITE, 0.7, 0.34, 0.2);
          break;
        }
        case 'counter': shield.reset(); break;   // the shield makes way for the blow
        case 'beat': {
          // Now is the moment to go on with a pause combo: a twinkle on the end of her weapon.
          const g = e.pos || tipOf(world, e.weapon);
          glint.spawn(g, (WEAPON_VISUALS[e.weapon] || {}).color || GOLD, 1.0, 0.24, 0.15);
          glint.spawn(g, WHITE, 0.65, 0.24, 0.15);
          break;
        }
        case 'chargeStart': {
          if (p.attack && p.attack.aiming) break;
          const h = handArea(world);
          shared.ring(h, PALE, 0.8, 0.22);
          break;
        }
        case 'chargeReady': {
          if (p.attack && p.attack.aiming) break;   // the ring round the crosshair says it; a flash here would fill the view
          const h = handArea(world);
          shared.star(h, GOLD, 0.6, { time: 0.18 });
          shared.ring(h, GOLD, 1.0, 0.25);
          break;
        }
        case 'chargeFull': {
          const h = handArea(world);
          if (p.attack && p.attack.aiming) {
            scatter(shared.spark, 8, h, 3, [0, 3], 0.25, GOLD);
            break;
          }
          shared.ring(h, GOLD, 1.9, 0.34);
          shared.star(h, WHITE, 0.8, { time: 0.2 });
          scatter(shared.spark, 10, h, 8, [0, 6], 0.35, GOLD);
          break;
        }
        case 'link': {
          const en = findEnemy(world, e.enemyId);
          const c = en ? chestOf(en.pos, en.up, 1.0) : chestOf(p.pos, p.up);
          shared.ring(c, GOLD, 1.6, 0.36);
          shared.star(c, GOLD, 0.9, { time: 0.24 });
          break;
        }
        case 'deflect': {
          // A shot turned aside: bright sparks, and a short streak flying off to a random side.
          // Where the weapon meets the shot, an arm's length in front of her, so the flash never hides the move.
          const c = chestOf(p.pos, p.up), s = e.pos || c, f = p.facing;
          const at = { x: c.x + f.x * 0.95 + (s.x - c.x) * 0.3, y: Math.max(c.y + 0.1, s.y), z: c.z + f.z * 0.95 + (s.z - c.z) * 0.3 };
          for (let i = 0; i < 12; i++) {
            shared.spark(at.x, at.y, at.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, 0.3,
              i % 2 ? WHITE : GOLD);
          }
          shared.star(at, WHITE, 0.5, { time: 0.14 });
          const d = randomSide(dirTmp);
          const tail = { x: at.x, y: at.y, z: at.z };
          const head = { x: at.x + d.x * 0.6, y: at.y + d.y * 0.6, z: at.z + d.z * 0.6 };
          const vel = { x: d.x * 12, y: d.y * 12, z: d.z * 12 };
          streaks.spawn(tail, head, WHITE, 0.3, 0.16, vel);
          break;
        }
        case 'blocked': {
          const at = chestOf(p.pos, p.up);
          const from = e.pos || at;
          shieldAt(at, from, PALE, 0.7);
          break;
        }
        case 'guardBreak': {   // the shield bursts, and the pieces fly
          const at = chestOf(p.pos, p.up);
          shield.spawn(at, INK, 1.5, 0.3, 0.9); shield.spawn(at, RED, 1.35, 0.28, 0.9);
          shared.star(at, WHITE, 1.2, { time: 0.16 });
          for (let i = 0; i < 12; i++) {
            const d = randomSide(dirTmp), v = 4 + Math.random() * 4;
            shared.spark(at.x, at.y, at.z, d.x * v, 2 + Math.random() * 3, d.z * v, 0.5, i % 3 ? RED : WHITE);
          }
          break;
        }
        case 'flow': if (e.clean) glint.spawn(tipOf(world, p.weapon), GOLD, 0.34 + 0.05 * Math.min(6, e.n), 0.16, 0.5); break;
        case 'locked': {   // she reaches for a weapon she has not got
          const at = handArea(world);
          scatter(shared.dust, 4, at, 1.2, [0.6, 0.5], 0.4, 0xa9a4b4);
          break;
        }
        case 'arrowPickup': glint.spawn({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z }, GOLD, 0.4, 0.2, 0.5); break;
        case 'parry': {
          const at = chestOf(p.pos, p.up);
          shieldAt(at, e.pos || at, GOLD, 0.9);
          break;
        }
        case 'antagonized': {
          const en = findEnemy(world, e.enemyId);
          if (!en) break;
          const head = { x: en.pos.x + en.up.x * 1.9, y: en.pos.y + en.up.y * 1.9, z: en.pos.z + en.up.z * 1.9 };
          anger.spawn(head, INK, 0.62, 0.7, 0.2);
          anger.spawn(head, RED, 0.5, 0.7, 0.2);
          for (let i = 0; i < 2; i++) {
            const a = (i / 2) * Math.PI * 2;
            shared.puff(head.x + Math.cos(a) * 0.2, head.y + 0.1, head.z + Math.sin(a) * 0.2,
              Math.cos(a) * 0.4, 1.1 + Math.random() * 0.5, Math.sin(a) * 0.4, 1.0, WHITE);
          }
          break;
        }
        case 'ninja': {
          if (!e.on) break;
          const at = chestOf(p.pos, p.up, 0.5);
          scatter(shared.dust, 12, at, 6, [0, 2], 0.5, 0xe8dcc0);
          shared.ring(at, PALE, 1.1, 0.25);
          break;
        }
        // Zero gravity: a ring round her as it starts. Stopping dead: the ring closes with a hard white star of puffs.
        case 'drift': {
          if (!e.on) break;
          const at = chestOf(p.pos, p.up, 0.9);
          shared.ring(at, e.stop ? WHITE : PALE, e.stop ? 1.9 : 1.2, e.stop ? 0.22 : 0.4);
          if (e.stop) for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            shared.dust(at.x, at.y, at.z, Math.cos(a) * 5, (Math.random() - 0.5) * 2, Math.sin(a) * 5, 0.35, 0xf4efff);
          }
          break;
        }
        default: break;
      }
    },
    update(dt, world, camRef) {
      clock += dt;
      const p = world.player;
      const cam = camRef ? camRef.position : null;
      const q = camRef ? camRef.quaternion : null;
      // Charging: sparks drift in from a ring around the hand, faster as the charge fills.
      if (p.charging && q) {
        chargeAcc += dt;
        const level = Math.min(1, Math.max(0, p.charge || 0));
        const every = 0.11 - 0.07 * level;
        while (chargeAcc >= every) {
          chargeAcc -= every;
          const h = handArea(world);
          const r = 1.0 - 0.2 * level, a = Math.random() * Math.PI * 2;
          const sx = h.x + Math.cos(a) * r, sy = h.y + (Math.random() - 0.5) * r, sz = h.z + Math.sin(a) * r;
          const life = 0.22;
          shared.spark(sx, sy, sz, (h.x - sx) / life, (h.y - sy) / life, (h.z - sz) / life, life, level > 0.7 ? GOLD : PALE);
        }
      } else chargeAcc = 0;
      // A sprint, or a rocket's recoil in zero gravity: speed lines behind her.
      if (rushes(p)) {
        streakAcc += dt;
        while (streakAcc >= 0.03) {
          streakAcc -= 0.03;
          const bx = -p.vel.x, by = -p.vel.y, bz = -p.vel.z;
          const bl = Math.hypot(bx, by, bz) || 1;
          const ox = (Math.random() - 0.5) * 0.9, oy = 0.2 + Math.random() * 1.2, oz = (Math.random() - 0.5) * 0.9;
          const o = { x: p.pos.x + ox, y: p.pos.y + oy, z: p.pos.z + oz };
          const a = { x: o.x + (bx / bl) * 0.3, y: o.y + (by / bl) * 0.3, z: o.z + (bz / bl) * 0.3 };
          const b = {
            x: o.x + (bx / bl) * (1.0 + Math.random()),
            y: o.y + (by / bl) * (1.0 + Math.random()),
            z: o.z + (bz / bl) * (1.0 + Math.random())
          };
          streaks.spawn(a, b, WHITE, 0.2, 0.06);
        }
      } else streakAcc = 0;
      // Gliding: small streaks trailing up from her.
      if (p.gliding) {
        glideAcc += dt;
        while (glideAcc >= 0.05) {
          glideAcc -= 0.05;
          const o = { x: p.pos.x + (Math.random() - 0.5) * 0.8, y: p.pos.y + 0.3, z: p.pos.z + (Math.random() - 0.5) * 0.8 };
          streaks.spawn(o, { x: o.x, y: o.y + 0.6, z: o.z }, PALE, 0.25, 0.05, { x: 0, y: 1.5, z: 0 });
        }
      } else glideAcc = 0;
      // Zero gravity: motes that hang in the air where she passed, and a streak down her path when she is fast.
      if (p.drifting) {
        driftAcc += dt;
        while (driftAcc >= 0.045) {
          driftAcc -= 0.045;
          const o = {
            x: p.pos.x + (Math.random() - 0.5) * 1.3,
            y: p.pos.y + Math.random() * 1.8,
            z: p.pos.z + (Math.random() - 0.5) * 1.3
          };
          shared.spark(o.x, o.y, o.z, (Math.random() - 0.5) * 0.4, 0.25, (Math.random() - 0.5) * 0.4, 0.7, PALE);
          if (Math.hypot(p.vel.x, p.vel.y, p.vel.z) > 9) {
            streaks.spawn(o, { x: o.x - p.vel.x * 0.09, y: o.y - p.vel.y * 0.09, z: o.z - p.vel.z * 0.09 }, PALE, 0.22, 0.05);
          }
        }
      } else driftAcc = 0;
      // Dazed enemies: three stars circling the head.
      let k = 0;
      if (q) {
        for (const en of world.enemies) {
          if ((en.state !== 'dazed' && en.state !== 'confused') || !(en.hp > 0)) continue;
          const h = ((ENEMIES[en.type] && ENEMIES[en.type].height) || 1.8);
          for (let i = 0; i < 3 && k < 12; i++, k++) {
            // Confused: the other way round, wobbling, and blue.
            const lost = en.state === 'confused', big = h / 1.7;
            const a = clock * (lost ? -3.4 : 5) + (i * Math.PI * 2) / 3, r = 0.35 * big;
            tmpP.set(
              en.pos.x + en.up.x * h + Math.cos(a) * r,
              en.pos.y + en.up.y * h + (lost ? 0.16 : 0.08) * Math.sin(a * 2 + i),
              en.pos.z + en.up.z * h + Math.sin(a) * r
            );
            tmpS.setScalar(0.14 * big);
            orbitMesh.setColorAt(k, orbitColor.setHex(lost ? 0x8fe3ff : GOLD));
            orbitMesh.setMatrixAt(k, tmpM.compose(tmpP, tmpQ.copy(q), tmpS));
          }
        }
      }
      for (let i = k; i < 12; i++) orbitMesh.setMatrixAt(i, hidden);
      orbitMesh.instanceMatrix.needsUpdate = true;
      orbitMesh.instanceColor.needsUpdate = true;
      orbitMesh.visible = k > 0;
      if (q) {
        for (const pl of pools) pl.update(dt, q);
        streaks.update(dt, cam || tmpP);
      }
    },
    reset() {
      for (const pl of pools) pl.reset();
      streaks.reset();
      for (let i = 0; i < 12; i++) orbitMesh.setMatrixAt(i, hidden);
      orbitMesh.instanceMatrix.needsUpdate = true;
      orbitMesh.visible = false;
      clock = 0; streakAcc = 0; glideAcc = 0;
      driftAcc = 0; chargeAcc = 0;
    }
  };
}
