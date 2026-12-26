// foeFx.js: marks and effects of the whip's holds, the counter, and the squad's leaders. Weapons that were taken away fly
// and then stand in the floor until their owner has fetched them. `shared` is the pool set of effects.js.
import * as THREE from '../vendor/three.module.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { ENEMIES } from '../data/enemies.js';
import { weaponParts } from './rig.js';
import { toonMaterial } from './toon.js';
import { WEAPON_VISUALS } from '../data/visuals.js';

const GOLD = 0xffd23f, WHITE = 0xffffff, RED = 0xff4a3d, DUST = 0xd9c9ae, PALE = 0xc9e8ff;
const MAX = 8;   // weapons lying about at once

// Four corner brackets: whom the whip would take hold of.
function markerGeometry() {
  const s = new THREE.Shape(), a = 1, t = 0.16, l = 0.5;
  s.moveTo(a, a); s.lineTo(a - l, a); s.lineTo(a - l, a - t); s.lineTo(a - t, a - t); s.lineTo(a - t, a - l); s.lineTo(a, a - l); s.closePath();
  const one = new THREE.ShapeGeometry(s), pos = [];
  const p = one.toNonIndexed().attributes.position;
  for (let k = 0; k < 4; k++) {
    const c = Math.round(Math.cos((k * Math.PI) / 2)), n = Math.round(Math.sin((k * Math.PI) / 2));
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i) * c - p.getY(i) * n, p.getX(i) * n + p.getY(i) * c, 0);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

export function createFoeFx(scene, shared) {
  const mat = Object.assign(toonMaterial(0xffffff, { owned: true }), { vertexColors: true });
  const geos = {}, down = new Map();   // enemy id -> { mesh, stuck }
  const marker = new THREE.Mesh(markerGeometry(), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthTest: false, side: THREE.DoubleSide }));
  marker.visible = false; marker.renderOrder = 9; marker.frustumCulled = false;
  scene.add(marker);
  let clock = 0, scrape = 0;
  const foe = (id, world) => world.enemies.find((e) => e.id === id) || null;
  const mid = (e, k = 0.55) => { const h = (e.height || 1.6) * k; return { x: e.pos.x + e.up.x * h, y: e.pos.y + e.up.y * h, z: e.pos.z + e.up.z * h }; };
  const burst = (at, n, speed, hex, life = 0.35) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, s = speed * (0.6 + Math.random() * 0.6);
      shared.spark(at.x, at.y, at.z, Math.cos(a) * s, 1 + Math.random() * speed * 0.5, Math.sin(a) * s, life, hex);
    }
  };

  function weaponDown(e) {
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
    if (!d.stuck) {
      d.stuck = clock || 1e-3;
      shared.ring({ x: w.pos.x, y: 0.1, z: w.pos.z }, WHITE, 0.7, 0.2);
      for (let i = 0; i < 6; i++) shared.dust(w.pos.x, 0.1, w.pos.z, (Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 3, 0.4, DUST);
    }
    // Point down in the floor, still humming from the landing.
    const t = clock - d.stuck;
    m.position.y = 0.62;
    m.rotation.set(0, 0, -Math.PI / 2 + 0.16 + Math.sin(t * 38) * 0.22 * Math.exp(-t * 4));
  }

  return {
    handle(e, world) {
      const en = foe(e.enemyId, world), p = world.player;
      switch (e.type) {
        // The answer to a blow: a hard flash in the weapon's colour where she stands.
        case 'counter': {
          const at = { x: p.pos.x + p.up.x, y: p.pos.y + p.up.y, z: p.pos.z + p.up.z }, hex = (WEAPON_VISUALS[e.weapon] || {}).color || GOLD;
          shared.ring(at, hex, 1.7, 0.25); shared.ring(at, WHITE, 1.1, 0.16);
          shared.star(at, hex, 0.7, { time: 0.12 });
          break;
        }
        case 'disarm': shared.star(e.pos, GOLD, 0.9, { time: 0.2 }); shared.ring(e.pos, WHITE, 0.8, 0.2); burst(e.pos, 10, 5, GOLD); break;
        case 'rearm': if (en) burst(mid(en, 0.8), 5, 2, WHITE, 0.25); break;
        case 'tow': if (e.on && en) { shared.ring(mid(en), WHITE, 0.9, 0.2); burst(mid(en), 8, 4, PALE); } break;
        case 'sling': if (en) {
          const at = mid(en);
          shared.shock(at, WHITE, 2.2, 0.3); shared.star(at, WHITE, 1.1, { time: 0.18 });
          for (let i = 0; i < 12; i++) shared.spark(at.x, at.y, at.z, -e.dir.x * 6 + (Math.random() - 0.5) * 5, -e.dir.y * 6 + Math.random() * 3, -e.dir.z * 6 + (Math.random() - 0.5) * 5, 0.4, PALE);
          break;
        } break;
        case 'order': if (en) { const at = mid(en, 1.1); shared.ring(at, GOLD, 1.4, 0.35); shared.ring(at, RED, 2.2, 0.45); } break;
        // The leader is gone, and everybody saw it: a slow ring that runs out over the squad.
        case 'leaderDied': { const at = { x: e.pos.x, y: e.pos.y + 0.15, z: e.pos.z }; shared.shock(at, GOLD, 9, 0.8); shared.shock(at, WHITE, 5, 0.5); burst({ ...at, y: at.y + 1 }, 18, 8, GOLD, 0.7); break; }
        default: break;
      }
    },
    update(dt, world, cam) {
      clock += dt;
      const p = world.player, hook = p.hookId != null ? foe(p.hookId, world) : null;
      marker.visible = !!hook && !!cam;
      if (marker.visible) {
        const at = mid(hook, 0.5), s = (hook.height || 1.6) * (0.5 + 0.03 * Math.sin(clock * 9));
        marker.position.set(at.x, at.y, at.z); marker.quaternion.copy(cam.quaternion); marker.scale.setScalar(s);
      }
      const t = p.tow ? foe(p.tow.id, world) : null;
      if (t && !p.tow.anchor && t.grounded && Math.hypot(t.vel.x, t.vel.z) > 2) {
        scrape += dt;
        while (scrape > 0.03) { scrape -= 0.03; shared.dust(t.pos.x + (Math.random() - 0.5) * 0.6, t.pos.y + 0.1, t.pos.z + (Math.random() - 0.5) * 0.6, -t.vel.x * 0.15, 0.8 + Math.random(), -t.vel.z * 0.15, 0.5, DUST); }
      } else scrape = 0;
      for (const e of world.enemies) if (e.dropped && e.state !== 'dead') weaponDown(e);
      for (const [id, d] of down) { const e = foe(id, world); if (!e || !e.dropped || e.state === 'dead') { scene.remove(d.mesh); down.delete(id); } }
    },
    reset() { for (const d of down.values()) scene.remove(d.mesh); down.clear(); marker.visible = false; }
  };
}
