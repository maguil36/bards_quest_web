// cinema.js: the camera of the big endings (Fury Fugue's last blow, Raucous Ritardando's last slash). While one plays it
// takes the picture from the game's camera (render/camera.js), shows it in a few shots, and hands it back at the end. The
// ending is a plan made in advance (world.motif.data.finish: kind, t, dur, at, fwd, pile, marks), so each shot knows how
// long it has. With prefers-reduced-motion the game's own camera stays.
//
// A shot is [from, to, (f, u, w) => [px, py, pz, lx, ly, lz, fov, roll]], u from 0 to 1 over the shot: where the camera
// is, what it looks at, the lens and a tilt in radians. Between two shots there is a cut. When something stands in the way
// (a statue, a hill, somebody at the lens) the whole shot is taken from further round, and a statue still in the way is
// left out of the picture for that shot (`hidden`).
import * as THREE from '../vendor/three.module.js';
import { TUNING } from '../data/tuning.js';
import { groundAt } from '../sim/ground.js';
import { standing, statueHit } from '../sim/field.js';

const IN = 0.18, OUT = 0.5;   // s from the game's camera to the first shot, and back
const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];   // rad: how far round a shot may be moved
const mix = (a, b, u) => a + (b - a) * u;
const ease = (u) => u * u * (3 - 2 * u);
const rush = (u) => 1 - Math.pow(1 - u, 4);   // fast, then slower and slower

// A point `f` m ahead of base, `s` m to her left and `h` m up.
const pt = (base, d, f, s, h) => [base.x + d.x * f + d.z * s, base.y + h, base.z + d.z * f - d.x * s];
const turned = (d, a) => ({ x: d.x * Math.cos(a) - d.z * Math.sin(a), z: d.x * Math.sin(a) + d.z * Math.cos(a) });
const between = (a, b, u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) });
const toward = (a, b, other) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l > 0.05 ? { x: x / l, z: z / l } : other; };

const SHOTS = {
  whip(f) {
    const { swing, slam, coil, squeeze, pop } = f.marks, c = f.at, way = toward(c, f.pile, f.fwd), mid = between(c, f.pile, 0.5);
    const far = 2.6 + 0.8 * Math.hypot(f.pile.x - c.x, f.pile.z - c.z);   // m aside that has both her and the pile in the picture
    return [
      [0, swing, (g, u) => [...pt(c, f.fwd, -3 + u, 1.7, 1.3), ...pt(c, f.fwd, 4, 0, 1), 58, -0.05]],
      [swing, slam, (g, u) => [...pt(c, turned(f.fwd, 2.6 + u * 1.5), 10.5, 0, 6.8 - u * 2), ...pt(c, f.fwd, 0, 0, 1), 58, 0]],
      [slam, coil, (g, u) => [...pt(f.pile, way, 1.6, 5.2, 0.55), ...pt(f.pile, way, -0.6, 0, mix(3.4, 1, rush(u))), 64, 0.08]],
      [coil, squeeze, (g, u) => [...pt(f.pile, turned(way, 1.9 + ease(u) * 1.1), 5.4, 0, 2.6 - u), ...pt(mid, way, 0, 0, 1.2), 52, 0]],
      [squeeze, pop, (g, u) => [...pt(mid, way, 0, mix(far + 1, far, ease(u)), 1.2), ...pt(mid, way, 0, 0, 1), mix(56, 46, u), 0.1 * u, 0.012 + 0.05 * u * u]],
      [pop, f.dur, (g, u) => [...pt(mid, way, mix(0, -1.5, u), mix(far, far + 4, rush(u)), mix(1.4, 3.6, rush(u))), ...pt(mid, way, 0, 0, mix(1, 2, u)), mix(46, 56, rush(u)), 0]]
    ];
  },
  polearm(f) {
    const { up, fling, land } = f.marks, c = f.at;
    return [
      [0, up, (g, u) => [...pt(c, f.fwd, mix(3.4, 5.2, u), 1.2, 0.4), ...pt(c, f.fwd, 0, 0, mix(1.2, 2.2, u)), 56, -0.06]],
      [up, fling, (g, u) => [...pt(c, turned(f.fwd, 0.3 - ease(u) * 3), mix(9.4, 10, u), 0, mix(0.8, 5.6, ease(u))), ...pt(c, f.fwd, 0, 0, 2), mix(62, 54, u), 0.06]],
      [fling, land, (g, u) => [...pt(c, f.fwd, -0.8, 0, mix(11, 15.5, rush(u))), ...pt(c, f.fwd, 0, 0, 1), 60, 0.5 + u * 0.35]],
      [land, f.dur, (g, u) => [...pt(c, f.fwd, mix(3.8, 4.4, u), 1.3, 0.55), ...pt(c, f.fwd, 0, 0, 1), 48, 0]]
    ];
  },
  dualKnife(f) {
    const { go, flip } = f.marks, c = f.at, m = f.mid, out = toward(m, f.stand, f.fwd), side = toward(c, m, f.fwd);
    return [
      [0, go, (g, u) => [...pt(c, f.fwd, 2.7 - u * 0.5, 0.8, 0.75), ...pt(c, f.fwd, 0, 0, 0.95), 44, 0.06]],
      // From the side, close to the floor, and the view runs after her.
      [go, flip, (g, u, w) => { const at = between(m, w.player.pos, 0.6); return [...pt(at, turned(side, 1.57 + u * 0.7), 7.6, 0, 2.2), at.x, at.y + 0.9, at.z, 54, Math.sin(u * 9) * 0.05]; }],
      // She in front, her back to all of them, and they behind her.
      [flip, f.dur, (g, u) => [...pt(f.stand, out, mix(3.6, 2.7, ease(Math.min(1, u * 1.6))), 1.05, 0.62), ...pt(f.stand, out, -1.4, -0.25, 1), mix(56, 47, ease(Math.min(1, u * 1.6))), 0]]
    ];
  },
  ballAndChain(f) {
    const { spin, lap2, smash } = f.marks, c = f.at, way = toward(c, f.pile, f.fwd);
    return [
      [0, spin, (g, u) => [...pt(c, f.fwd, -2.6, 2.2, 0.5 + u * 0.4), ...pt(c, f.fwd, 0.8, 0, 1.1), 58, 0.08]],
      [spin, lap2, (g, u) => [...pt(c, turned(f.fwd, 2.4 + u * 0.9), mix(7, 9, u), 0, mix(2.2, 5, u)), ...pt(c, f.fwd, 0, 0, 0.9), 58, 0]],
      [lap2, smash, (g, u) => [...pt(c, turned(f.fwd, 3.3 + u * 0.9), mix(9, 13.5, u), 0, mix(5, 8.4, u)), ...pt(c, f.fwd, 0, 0, 0.6), 60, 0]],
      [smash, f.dur, (g, u) => [...pt(f.pile, way, 3.4 + u * 0.8, 1.7, 0.45), ...pt(c, way, 1, 0, mix(2.8, 1.1, rush(Math.min(1, u * 2.4)))), 62, -0.05]]
    ];
  },
  axe(f) {
    const t = f.marks, c = f.at;
    return [
      [0, t.throw, (g, u) => [...pt(c, f.fwd, 3.4 - u * 0.6, -1.5, 0.9), ...pt(c, f.fwd, 0, 0, 1.35), 50, -0.05]],
      // On the axe's own tail.
      [t.throw, t.home, (g, u, w, st) => [st.tail.x, st.tail.y, st.tail.z, st.nose.x, st.nose.y, st.nose.z, 74, st.bank]],
      // Her face. It comes home behind her, and she does not look round.
      [t.home, f.dur, (g, u, w) => { const d = w.player.facing; return [...pt(c, d, mix(3.3, 2.5, ease(u)), 0.7, 1.15), ...pt(c, d, 0, -0.1, 1.4), 46, 0]; }]
    ];
  },
  slash(f) {
    const { cut, fall } = f.marks, c = f.at;
    return [
      // The axe at her shoulder, everything else standing still.
      [0, cut, (g, u) => [...pt(c, f.fwd, mix(2.5, 1.9, u), -1.2, mix(0.7, 0.95, u)), ...pt(c, f.fwd, 0, 0, 1.35), mix(46, 36, u), 0.09]],
      // Out and up, all at once: the whole field, and a line through everybody on it.
      [cut, fall, (g, u) => { const k = rush(Math.min(1, u * 1.6)); return [...pt(c, turned(f.fwd, -0.3 + 0.3 * u), mix(-3.4, -11.5, k), 0, mix(1.7, 7, k)), ...pt(c, f.fwd, mix(2, 2.5, k), 0, 0.7), mix(72, 58, k), 0]; }],
      // Her face, low, and out again, slowly, while they come apart behind her and on both sides.
      [fall, f.dur, (g, u) => { const k = rush(u); return [...pt(c, turned(f.fwd, 0.35 - 0.3 * u), mix(3, 9.5, k), 0, mix(0.6, 2.2, k)), ...pt(c, f.fwd, mix(0, -1, k), 0, mix(1.3, 0.9, k)), mix(50, 58, k), 0.07 * (1 - k)]; }]
    ];
  }
};

export const filmOf = (world) => (world.motif && world.motif.film && world.motif.data.finish) || null;

export function createCinema(threeCamera) {
  const cam = threeCamera, still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), z = new THREE.Vector3();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const from = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60 };
  const last = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60 };
  // tail and nose: where the camera is behind the axe, and what it looks at in front of it.
  const chase = { tail: new THREE.Vector3(), nose: new THREE.Vector3(), way: new THREE.Vector3(), prev: new THREE.Vector3(), bank: 0, on: false };
  const hidden = new Set(), eye = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };
  let film = null, shots = null, index = -1, inT = 0, outT = 0, clock = 0, round = 0;

  // Where a shot's camera is, `a` round what it looks at, inside the walls and over the floor. Returns how far it was moved.
  function stand(world, s, a, out) {
    const c = Math.cos(a), n = Math.sin(a), dx = s[0] - s[3], dz = s[2] - s[5], h = TUNING.arena.half - 0.7;
    const x = s[3] + dx * c - dz * n, z0 = s[5] + dx * n + dz * c;
    out.x = Math.max(-h, Math.min(h, x)); out.z = Math.max(-h, Math.min(h, z0));
    out.y = Math.max(groundAt(world, out.x, out.z) + 0.35, Math.min(TUNING.arena.wallHeight - 0.8, s[1]));
    return Math.hypot(out.x - x, out.z - z0);
  }

  // What is wrong with a view from `eye` to `to`: 0 for nothing.
  function trouble(world, f) {
    let bad = statueHit(world, eye, to, 0.5) ? 1 : 0;
    for (const u of [0.25, 0.5, 0.75]) {
      const x = mix(eye.x, to.x, u), y = mix(eye.y, to.y, u), z1 = mix(eye.z, to.z, u);
      if (groundAt(world, x, z1) > y) { bad += 1; break; }
    }
    for (const e of world.enemies) {
      if (e.state !== 'dead' && Math.hypot(e.pos.x - eye.x, e.pos.z - eye.z) < e.radius + e.height * 0.9 && eye.y < e.pos.y + e.height + 0.5) { bad += 1; break; }
    }
    for (const b of f.bodies || []) if (Math.hypot(b.x - eye.x, b.z - eye.z) < 2.4 && eye.y < b.y + 3) { bad += 1; break; }
    return bad;
  }

  // The nearest place round the shot from which all of it can be seen, looked at in three moments.
  function wayRound(world, f, at) {
    let best = 0, least = Infinity;
    for (const a of ROUND) {
      let cost = Math.abs(a) * 0.12;
      for (const u of [0.05, 0.5, 0.95]) {
        const s = at(f, u, world, chase), moved = stand(world, s, a, eye);
        to.x = s[3]; to.y = s[4]; to.z = s[5];
        cost += trouble(world, f) + (moved > 1 ? 0.6 : 0);
      }
      if (cost < least) { least = cost; best = a; }
      if (cost === 0) break;
    }
    return best;
  }

  function follow(f, dt) {
    if (!f.end) return;
    if (!chase.on) { chase.on = true; chase.prev.copy(f.end); chase.way.set(f.fwd.x, 0, f.fwd.z); chase.tail.copy(f.end).addScaledVector(chase.way, -3); }
    z.set(f.end.x, f.end.y, f.end.z).sub(chase.prev);
    chase.prev.copy(f.end);
    if (z.length() > 0.02) {
      z.normalize();
      const side = chase.way.x * z.z - chase.way.z * z.x;
      chase.way.lerp(z, 1 - Math.exp(-dt * 7)).normalize();
      chase.bank += (Math.max(-0.5, Math.min(0.5, side * 1.4)) - chase.bank) * (1 - Math.exp(-dt * 6));
    }
    chase.tail.lerp(z.set(f.end.x, f.end.y + 1, f.end.z).addScaledVector(chase.way, -3.6), 1 - Math.exp(-dt * 14));
    chase.nose.set(f.end.x, f.end.y, f.end.z).addScaledVector(chase.way, 2);
  }

  function place(world, f, dt) {
    follow(f, dt);
    let i = shots.findIndex(([, to]) => f.t < to);
    if (i < 0) i = shots.length - 1;
    const [t0, t1, at] = shots[i];
    if (i !== index) {
      index = i;
      hidden.clear();
      round = f.kind === 'axe' && i === 1 ? 0 : wayRound(world, f, at);   // on the axe's tail there is no other place
    }
    const s = at(f, Math.max(0, Math.min(1, (f.t - t0) / (t1 - t0 || 1))), world, chase);
    stand(world, s, round, pos);
    look.set(s[3], s[4], s[5]);
    for (const st of standing(world)) {
      if (!hidden.has(st.id) && (Math.hypot(st.x - pos.x, st.z - pos.z) < st.r + 1 || statueHit(world, pos, look, 0.4)?.statue === st)) hidden.add(st.id);
    }
    if (s[8]) { pos.x += Math.sin(clock * 61) * s[8]; pos.y += Math.sin(clock * 73) * s[8]; }
    z.subVectors(look, pos).normalize();
    // Straight down there is no "up" on the screen: her front is the top of it.
    if (Math.abs(z.y) > 0.98) up.set(f.fwd.x, 0, f.fwd.z); else up.set(0, 1, 0);
    q.setFromRotationMatrix(m.lookAt(pos, look, up));
    if (s[7]) q.multiply(tilt.setFromAxisAngle(Z, s[7]));
    return s[6];
  }

  function show(on) { if (typeof document !== 'undefined') document.documentElement.classList.toggle('bk-film', on); }

  return {
    // After camera.update: changes what it set. dt: real seconds.
    update(world, dt) {
      const f = still ? null : filmOf(world);
      clock += dt;
      if (f && f !== film) {
        film = f; shots = SHOTS[f.kind](f); index = -1; inT = 0; chase.on = false;
        from.pos.copy(cam.position); from.q.copy(cam.quaternion); from.fov = cam.fov;
        show(true);
      } else if (!f && film) { film = null; hidden.clear(); outT = OUT; show(false); }
      if (f) {
        const fov = place(world, f, dt);
        inT = Math.min(IN, inT + dt);
        const k = ease(inT / IN);
        last.pos.lerpVectors(from.pos, pos, k); last.q.slerpQuaternions(from.q, q, k); last.fov = mix(from.fov, fov, k);
        cam.position.copy(last.pos); cam.quaternion.copy(last.q);
        if (cam.fov !== last.fov) { cam.fov = last.fov; cam.updateProjectionMatrix(); }
        cam.updateMatrixWorld();
      } else if (outT > 0) {
        outT = Math.max(0, outT - dt);
        const k = ease(outT / OUT);
        const fov = cam.fov;
        cam.position.lerp(last.pos, k); cam.quaternion.slerp(last.q, k);
        cam.fov = mix(fov, last.fov, k); cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
      }
    },
    get on() { return !!film; },
    get shot() { return index; },
    hidden,   // ids of the statues left out of the picture
    reset() { film = null; hidden.clear(); outT = 0; show(false); }
  };
}
