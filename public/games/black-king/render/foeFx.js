// foeFx.js: marks and effects of the whip's holds, the counter, and the squad's leaders. Weapons that were taken away fly
// and then stand in the floor until their owner has fetched them. `shared` is the pool set of effects.js.
import * as THREE from '../vendor/three.module.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { ENEMIES } from '../data/enemies.js';
import { weaponParts } from './rig.js';
import { toonMaterial } from './toon.js';
import { HATS } from './hudPoints.js';
import { WEAPON_VISUALS } from '../data/visuals.js';
import { findEnemy } from '../sim/common.js';
import { hasStatus } from '../sim/statusEffects.js';
import { groundAt } from '../sim/ground.js';

const GOLD = 0xffd23f, WHITE = 0xffffff, RED = 0xff4a3d, DUST = 0xd9c9ae, PALE = 0xc9e8ff;
const MAX = 8;   // weapons lying about at once

// Four corner brackets: whom the whip would take hold of.
function markerGeometry() {
  const s = new THREE.Shape(), a = 1, t = 0.16, l = 0.5;
  s.moveTo(a, a);
  s.lineTo(a - l, a);
  s.lineTo(a - l, a - t);
  s.lineTo(a - t, a - t);
  s.lineTo(a - t, a - l);
  s.lineTo(a, a - l);
  s.closePath();
  const one = new THREE.ShapeGeometry(s), pos = [];
  const p = one.toNonIndexed().attributes.position;
  for (let k = 0; k < 4; k++) {
    const c = Math.round(Math.cos((k * Math.PI) / 2)), n = Math.round(Math.sin((k * Math.PI) / 2));
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i) * c - p.getY(i) * n, p.getX(i) * n + p.getY(i) * c, 0);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

// What the axe has done to an enemy (sim/feller.js), over its head: a boot, a sword and a shield, lit while that wound lasts and
// blinking in its last two seconds. All three at once and it is felled.
const MARKS = 12;   // wounded enemies shown at once
const VIAL = 0.05;  // of the picture's height: the health vial over the head, with some air
const MARK_SHAPES = {
  legs: [[-0.5, 1], [0.1, 1], [0.1, -0.2], [0.8, -0.45], [0.8, -1], [-0.5, -1]],
  arms: [[0, 1.15], [0.22, 0.8], [0.22, -0.3], [0.62, -0.3], [0.62, -0.55], [0.16, -0.55], [0.16, -1.1], [-0.16, -1.1], [-0.16, -0.55], [-0.62, -0.55], [-0.62, -0.3], [-0.22, -0.3], [-0.22, 0.8]],
  armor: [[-0.8, 0.95], [0.1, 0.95], [-0.12, 0.3], [0.16, 0], [0, -1.05], [-0.62, -0.5], [-0.8, 0.1]]   // the half that is left
};
function markMesh(points) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const m = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(s),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true }),
    MARKS * 2
  );
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 9;
  m.visible = false;   // drawn only while an enemy wears this mark
  return m;
}

export function createFoeFx(scene, shared) {
  const mat = Object.assign(toonMaterial(0xffffff, { owned: true }), { vertexColors: true });
  const geos = {}, down = new Map();   // enemy id -> { mesh, stuck }
  const marker = new THREE.Mesh(
    markerGeometry(),
    new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true })
  );
  marker.visible = false; marker.renderOrder = 9; marker.frustumCulled = false;
  scene.add(marker);
  const marks = Object.entries(MARK_SHAPES).map(([kind, points]) => ({ kind, mesh: markMesh(points) })), M = new THREE.Matrix4(), P = new THREE.Vector3(), Z = new THREE.Vector3(),
    right = new THREE.Vector3(), tint = new THREE.Color();
  const fresh = new Map();   // enemy id + kind -> clock of its last wound
  scene.add(...marks.map((m) => m.mesh));
  let clock = 0, scrape = 0;
  const mid = (e, k = 0.55) => {
    const h = (e.height || 1.6) * k;
    return { x: e.pos.x + e.up.x * h, y: e.pos.y + e.up.y * h, z: e.pos.z + e.up.z * h };
  };
  const burst = (at, n, speed, hex, life = 0.35) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, s = speed * (0.6 + Math.random() * 0.6);
      shared.spark(at.x, at.y, at.z, Math.cos(a) * s, 1 + Math.random() * speed * 0.5, Math.sin(a) * s, life, hex);
    }
  };

  // Two instances per mark, the dark one behind.
  function drawMarks(world, cam) {
    let n = 0;
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    for (const e of world.enemies) {
      if (e.state === 'dead' || n >= MARKS || !marks.some((m) => hasStatus(e, m.kind))) continue;
      // Over its hat and over the health vial, which has the same height in pixels at any distance (ui/vials.js).
      const h = e.height || 1.6, size = h * 0.075, at = mid(e, 1.01), view = 2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(P.set(at.x, at.y, at.z));
      const over = (HATS[e.type] ?? HATS.other) + VIAL * view + size * 1.5;
      at.x += e.up.x * over; at.y += e.up.y * over; at.z += e.up.z * over;
      marks.forEach(({ kind, mesh }, i) => {
        const st = (e.status || []).find((x) => x.id === kind), left = st ? st.left : 0;
        const on = st && (left > 2 || Math.sin(clock * 14) > -0.2);
        const pop = Math.max(0, 1 - (clock - (fresh.get(e.id + kind) ?? -9)) * 4), g = size * (st ? 1 + pop * 1.4 : 0.8);
        P.set(at.x, at.y, at.z).addScaledVector(right, (i - 1) * size * 2.2);
        mesh.setMatrixAt(n * 2, M.compose(P, cam.quaternion, Z.setScalar(g * 1.35))); mesh.setColorAt(n * 2, tint.setHex(0x1a1420));
        mesh.setMatrixAt(n * 2 + 1, M.compose(P, cam.quaternion, Z.setScalar(g))); mesh.setColorAt(n * 2 + 1, tint.setHex(on ? 0xff8a2a : 0x5a5266));
      });
      n++;
    }
    for (const { mesh } of marks) {
      mesh.count = n * 2;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    }
  }

  function weaponDown(e, world) {
    let d = down.get(e.id);
    if (!d) {
      if (down.size >= MAX) return;
      const id = ENEMY_LOOK[e.type]?.weapon || 'pawnSword';
      geos[id] = geos[id] || weaponParts(id);
      d = { mesh: new THREE.Mesh(geos[id], mat), stuck: 0 };
      d.mesh.scale.setScalar((ENEMIES[e.type]?.height || 1.6) / 1.7);
      d.mesh.rotation.order = 'YZX';
      scene.add(d.mesh);
      down.set(e.id, d);
    }
    const w = e.dropped, m = d.mesh;
    m.position.set(w.pos.x, w.pos.y, w.pos.z);
    if (!w.landed) { m.rotation.set(0, 0, w.spin); return; }
    const floor = groundAt(world, w.pos.x, w.pos.z);
    if (!d.stuck) {
      d.stuck = clock || 1e-3;
      shared.ring({ x: w.pos.x, y: floor + 0.1, z: w.pos.z }, WHITE, 0.7, 0.2);
      for (let i = 0; i < 6; i++) {
        shared.dust(w.pos.x, floor + 0.1, w.pos.z, (Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 3, 0.4, DUST);
      }
    }
    // Point down in the floor, still humming from the landing.
    const t = clock - d.stuck;
    m.position.y = floor + 0.62;
    m.rotation.set(0, 0, -Math.PI / 2 + 0.16 + Math.sin(t * 38) * 0.22 * Math.exp(-t * 4));
  }

  return {
    handle(e, world) {
      const en = findEnemy(world, e.enemyId), p = world.player;
      switch (e.type) {
        // The answer to a blow: a hard flash in the weapon's colour where she stands.
        case 'counter': {
          const at = { x: p.pos.x + p.up.x, y: p.pos.y + p.up.y, z: p.pos.z + p.up.z };
          const hex = (WEAPON_VISUALS[e.weapon] || {}).color || GOLD;
          shared.ring(at, hex, 1.7, 0.25); shared.ring(at, WHITE, 1.1, 0.16);
          shared.star(at, hex, 0.7, { time: 0.12 });
          break;
        }
        case 'disarm':
          shared.star(e.pos, GOLD, 0.9, { time: 0.2 });
          shared.ring(e.pos, WHITE, 0.8, 0.2);
          burst(e.pos, 10, 5, GOLD);
          break;
        case 'rearm': if (en) burst(mid(en, 0.8), 5, 2, WHITE, 0.25); break;
        case 'tow': if (e.on && en) { shared.ring(mid(en), WHITE, 0.9, 0.2); burst(mid(en), 8, 4, PALE); } break;
        case 'sling':
          if (en) {
            const at = mid(en);
            shared.shock(at, WHITE, 2.2, 0.3);
            shared.star(at, WHITE, 1.1, { time: 0.18 });
            for (let i = 0; i < 12; i++) {
              shared.spark(at.x, at.y, at.z, -e.dir.x * 6 + (Math.random() - 0.5) * 5, -e.dir.y * 6 + Math.random() * 3,
                -e.dir.z * 6 + (Math.random() - 0.5) * 5, 0.4, PALE);
            }
            break;
          }
          break;
        case 'wound':
          if (en) {
            fresh.set(en.id + e.kind, clock);
            const at = mid(en, 0.6);
            shared.star(at, 0xff8a2a, 0.8, { time: 0.16 });
            burst(at, 7, 5, 0xffb066, 0.3);
          }
          break;
        case 'felled':
          if (en) {
            const low = { x: en.pos.x, y: en.pos.y + 0.12, z: en.pos.z }, k = e.big ? 1.8 : 1;
            shared.star(mid(en, 0.6), WHITE, 1.5 * k, { time: 0.22 });
            shared.shock(low, 0xff8a2a, 4 * k, 0.45);
            shared.shock(low, WHITE, 2.4 * k, 0.3);
            burst(mid(en, 0.4), 14, 7, DUST);
          }
          break;
        case 'confused': if (en) shared.ring(mid(en, 1), 0x8fe3ff, 1, 0.3); break;
        case 'order': if (en) { const at = mid(en, 1.1); shared.ring(at, GOLD, 1.4, 0.35); shared.ring(at, RED, 2.2, 0.45); } break;
        // The leader is gone, and everybody saw it: a slow ring that runs out over the squad.
        case 'leaderDied': {
          const at = { x: e.pos.x, y: e.pos.y + 0.15, z: e.pos.z };
          shared.shock(at, GOLD, 9, 0.8);
          shared.shock(at, WHITE, 5, 0.5);
          burst({ ...at, y: at.y + 1 }, 18, 8, GOLD, 0.7);
          break;
        }
        default: break;
      }
    },
    update(dt, world, cam) {
      clock += dt;
      const p = world.player, hook = p.hookId != null ? findEnemy(world, p.hookId) : null;
      marker.visible = !!hook && !!cam;
      if (marker.visible) {
        const at = mid(hook, 0.5), s = (hook.height || 1.6) * (0.5 + 0.03 * Math.sin(clock * 9));
        marker.position.set(at.x, at.y, at.z); marker.quaternion.copy(cam.quaternion); marker.scale.setScalar(s);
      }
      if (cam) drawMarks(world, cam);
      const t = p.tow ? findEnemy(world, p.tow.id) : null;
      if (t && !p.tow.anchor && t.grounded && Math.hypot(t.vel.x, t.vel.z) > 2) {
        scrape += dt;
        while (scrape > 0.03) {
          scrape -= 0.03;
          shared.dust(t.pos.x + (Math.random() - 0.5) * 0.6, t.pos.y + 0.1, t.pos.z + (Math.random() - 0.5) * 0.6,
            -t.vel.x * 0.15, 0.8 + Math.random(), -t.vel.z * 0.15, 0.5, DUST);
        }
      } else scrape = 0;
      for (const e of world.enemies) if (e.dropped && e.state !== 'dead') weaponDown(e, world);
      for (const [id, d] of down) {
        const e = findEnemy(world, id);
        if (!e || !e.dropped || e.state === 'dead') {
          scene.remove(d.mesh);
          down.delete(id);
        }
      }
    },
    reset() {
      for (const d of down.values()) scene.remove(d.mesh);
      down.clear(); fresh.clear();
      for (const { mesh } of marks) { mesh.count = 0; mesh.visible = false; }
      marker.visible = false;
    }
  };
}
