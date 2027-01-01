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
import { COUNTER } from '../data/fraymotifs.js';
import { groundAt } from '../sim/ground.js';
import { standing, statueHit } from '../sim/field.js';
import { lerp, ease } from './fxParts.js';

const IN = 0.18, OUT = 0.5;   // s from the game's camera to the first shot, and back
const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];   // rad: how far round a shot may be moved
const rush = (u) => 1 - Math.pow(1 - u, 4);   // fast, then slower and slower

// A point `f` m ahead of base, `s` m to her left and `h` m up.
const pt = (base, d, f, s, h) => [base.x + d.x * f + d.z * s, base.y + h, base.z + d.z * f - d.x * s];
const turned = (d, a) => ({ x: d.x * Math.cos(a) - d.z * Math.sin(a), z: d.x * Math.sin(a) + d.z * Math.cos(a) });
const between = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) });
const toward = (a, b, other) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l > 0.05 ? { x: x / l, z: z / l } : other; };

const SHOTS = {
  whip(f) {
    const { swing, slam, rip, storm, hush, crack, burst, turn } = f.marks, c = f.at, P = f.pile, G = f.sky, way = f.way, near = lerp(storm, hush, 0.5);
    const mid = between(c, G, 0.5), back = { x: -way.x, z: -way.z };
    return [
      [0, swing, (g, u) => [...pt(c, f.fwd, -3 + u, 1.7, 1.3), ...pt(c, f.fwd, 4, 0, 1), 58, -0.05]],
      [swing, slam, (g, u) => [...pt(c, turned(f.fwd, 2.6 + u * 1.5), 10.5, 0, 6.8 - u * 2), ...pt(c, f.fwd, 0, 0, 1), 58, 0]],
      [slam, rip, (g, u) => [...pt(P, way, 1.6, 5.2, 0.55), ...pt(P, way, -0.6, 0, lerp(3.4, 1, rush(u))), 64, 0.08]],
      // From the floor beside the heap: the lash comes under it, and the view goes up after them.
      [rip, storm, (g, u) => { const k = ease(Math.max(0, Math.min(1, (u - 0.36) * 2))); return [...pt(P, way, -0.6, lerp(5.6, 7, k), lerp(0.5, 0.4, k)), ...pt(P, way, lerp(-1.6, -0.6, k), 0, lerp(0.9, 6.4, k)), lerp(56, 72, k), -0.07, 0.05 * k * (1 - u)]; }],
      // Behind her, low, with the storm over her head. Then up into the middle of it.
      [storm, near, (g, u) => [...pt(c, way, lerp(-3.2, -2.6, u), 1.6, 0.5), ...pt(between(c, G, 0.62), way, 0, 0, 1), 72, lerp(0.1, -0.04, u), 0.03]],
      [near, hush, (g, u) => [...pt(G, turned(way, 1.1 + u * 1.5), lerp(6.4, 4.9, u), 0, lerp(-0.6, 1.8, u)), G.x, G.y + 0.9, G.z, lerp(64, 50, u), 0.12 * Math.sin(u * 7), 0.04 + 0.07 * u]],
      // Everything holds its breath: past her and the long line of the whip behind her, up at them.
      [hush, crack, (g, u) => [...pt(c, way, lerp(-5.4, -4.6, ease(u)), lerp(2.4, 2, u), 0.55), ...pt(between(c, G, 0.45), way, 0, 0.4, 0.9), lerp(60, 50, ease(u)), 0.05, 0.004]],
      // The whole line of it from the side, and then the blast throws the view back.
      [crack, turn, (g, u) => { const k = rush(Math.max(0, (u - (burst - crack) / (turn - crack)) * 1.15)); return [...pt(mid, turned(way, 0.25), lerp(0.4, 0, k), lerp(9.6, 13, k), lerp(-1.8, -2.4, k)), ...pt(mid, way, lerp(0.4, 0.9, k), 0, lerp(1.7, 2.4, k)), lerp(64, 72, k), -0.06 * (1 - k), 0.16 * k * (1 - k)]; }],
      // Her face, and what is left of them coming down behind her.
      [turn, f.dur, (g, u) => [...pt(c, back, lerp(3.6, 2.9, ease(u)), 0.75, 0.5), ...pt(c, back, 0, -0.35, 1.45), lerp(58, 52, u), -0.04]]
    ];
  },
  polearm(f) {
    const { up, fling, land } = f.marks, c = f.at;
    return [
      [0, up, (g, u) => [...pt(c, f.fwd, lerp(3.4, 5.2, u), 1.2, 0.4), ...pt(c, f.fwd, 0, 0, lerp(1.2, 2.2, u)), 56, -0.06]],
      [up, fling, (g, u) => [...pt(c, turned(f.fwd, 0.3 - ease(u) * 3), lerp(9.4, 10, u), 0, lerp(0.8, 5.6, ease(u))), ...pt(c, f.fwd, 0, 0, 2), lerp(62, 54, u), 0.06]],
      [fling, land, (g, u) => [...pt(c, f.fwd, -0.8, 0, lerp(11, 15.5, rush(u))), ...pt(c, f.fwd, 0, 0, 1), 60, 0.5 + u * 0.35]],
      [land, f.dur, (g, u) => [...pt(c, f.fwd, lerp(3.8, 4.4, u), 1.3, 0.55), ...pt(c, f.fwd, 0, 0, 1), 48, 0]]
    ];
  },
  dualKnife(f) {
    const { go, flip } = f.marks, c = f.at, m = f.mid, out = toward(m, f.stand, f.fwd), side = toward(c, m, f.fwd);
    return [
      [0, go, (g, u) => [...pt(c, f.fwd, 2.7 - u * 0.5, 0.8, 0.75), ...pt(c, f.fwd, 0, 0, 0.95), 44, 0.06]],
      // From the side, close to the floor, and the view runs after her.
      [go, flip, (g, u, w) => { const at = between(m, w.player.pos, 0.6); return [...pt(at, turned(side, 1.57 + u * 0.7), 7.6, 0, 2.2), at.x, at.y + 0.9, at.z, 54, Math.sin(u * 9) * 0.05]; }],
      // She in front, her back to all of them, and they behind her.
      [flip, f.dur, (g, u) => [...pt(f.stand, out, lerp(3.6, 2.7, ease(Math.min(1, u * 1.6))), 1.05, 0.62), ...pt(f.stand, out, -1.4, -0.25, 1), lerp(56, 47, ease(Math.min(1, u * 1.6))), 0]]
    ];
  },
  ballAndChain(f) {
    const { spin, lap2, smash } = f.marks, c = f.at, way = toward(c, f.pile, f.fwd);
    return [
      [0, spin, (g, u) => [...pt(c, f.fwd, -2.6, 2.2, 0.5 + u * 0.4), ...pt(c, f.fwd, 0.8, 0, 1.1), 58, 0.08]],
      [spin, lap2, (g, u) => [...pt(c, turned(f.fwd, 2.4 + u * 0.9), lerp(7, 9, u), 0, lerp(2.2, 5, u)), ...pt(c, f.fwd, 0, 0, 0.9), 58, 0]],
      [lap2, smash, (g, u) => [...pt(c, turned(f.fwd, 3.3 + u * 0.9), lerp(9, 13.5, u), 0, lerp(5, 8.4, u)), ...pt(c, f.fwd, 0, 0, 0.6), 60, 0]],
      [smash, f.dur, (g, u) => [...pt(f.pile, way, 3.4 + u * 0.8, 1.7, 0.45), ...pt(c, way, 1, 0, lerp(2.8, 1.1, rush(Math.min(1, u * 2.4)))), 62, -0.05]]
    ];
  },
  axe(f) {
    const t = f.marks, c = f.at;
    return [
      [0, t.throw, (g, u) => [...pt(c, f.fwd, 3.4 - u * 0.6, -1.5, 0.9), ...pt(c, f.fwd, 0, 0, 1.35), 50, -0.05]],
      // On the axe's own tail.
      [t.throw, t.home, (g, u, w, st) => [st.tail.x, st.tail.y, st.tail.z, st.nose.x, st.nose.y, st.nose.z, 74, st.bank]],
      // Her face. It comes home behind her, and she does not look round.
      [t.home, f.dur, (g, u, w) => { const d = w.player.facing; return [...pt(c, d, lerp(3.3, 2.5, ease(u)), 0.7, 1.15), ...pt(c, d, 0, -0.1, 1.4), 46, 0]; }]
    ];
  },
  slash(f) {
    const { cut, fall } = f.marks, c = f.at, back = toward(f.first, c, turned(f.fwd, Math.PI));
    return [
      // Past the last one she cut, to her: the axe at her shoulder, everything else standing still.
      [0, cut, (g, u) => [...pt(f.first, back, lerp(-1.9, -1.5, u), lerp(1.15, 0.95, u), lerp(1.15, 1.25, u)), ...pt(between(f.first, c, 0.55), back, 0, -0.1, 1.1), lerp(58, 44, u), 0.07]],
      // Behind her and up, pulling back quickly at first, as the blast runs out over the board: she and the way ahead stay in it.
      [cut, fall, (g, u) => { const k = rush(Math.min(1, u * 1.8)); return [...pt(c, turned(f.fwd, -0.3 + 0.3 * u), lerp(-3.2, -9.5, k), 0, lerp(1.5, 5.6, k)), ...pt(c, f.fwd, lerp(3, 9, k), 0, lerp(1, 0.4, k)), lerp(76, 62, k), 0]; }],
      // Low beside her and the lowered axe, past her, while they come apart in front of her (the blast has reached them).
      [fall, f.dur, (g, u) => { const k = rush(u); return [...pt(c, f.fwd, lerp(-1.7, -4.2, k), lerp(1.1, 1.7, k), lerp(0.55, 1.1, k)), ...pt(c, f.fwd, lerp(5, 9, k), lerp(0.2, 0, k), lerp(1.3, 1, k)), lerp(66, 56, k), -0.08 * (1 - k)]; }]
    ];
  },
  // f.fwd is the way he flies (sim/motifs/vibratoCounter.js); f.from is the way they met. Each shot is at least 0.25 s.
  vibrato(f) {
    const { hum, strike, hit, crash } = f.marks, c = f.at, mid = between(c, f.foe, 0.5), wayOf = f.fwd;
    const fly = hit + COUNTER.slowFor, half = fly + COUNTER.flight * 0.42;
    return [
      // The two of them from the side, close: the blow and her weapon, and nothing moves. They stand where they met.
      [0, hum, (g, u) => [...pt(mid, turned(f.from, 1.45), lerp(4.1, 3.5, rush(u)), 0, 1.05), ...pt(mid, f.from, 0, 0, 1.1), lerp(44, 34, rush(u)), 0.1, 0.05 * (1 - u) ** 2]],
      // Out, round and up over their heads, as it takes hold of everybody: a little closer, so the stones fill the picture.
      [hum, strike, (g, u) => { const k = rush(Math.min(1, u * 0.8)); return [...pt(c, turned(wayOf, 1.45 + 1.5 * ease(u)), lerp(3.8, 7.5, ease(u)), 0, lerp(0.8, 4, k)), ...pt(c, wayOf, 0.6, 0, 1), lerp(54, 60, u), 0.04, 0.05 * u * u]; }],
      // Low in front of her: the turn, and the blow comes at the lens.
      [strike, fly, (g, u) => [...pt(c, turned(wayOf, 0.5), lerp(4.4, 3.8, u), 0, 0.5), ...pt(c, wayOf, 0.3, 0, 1), 58, -0.08, 0.02]],
      // Behind her, low, looking after him as he goes off over the floor.
      [fly, half, (g, u) => [...pt(c, wayOf, lerp(-2.6, -3.6, u), 1.1, 1.0), ...pt(f.end || c, wayOf, 0, 0, -0.3), lerp(74, 52, u), 0, 0.06 * (1 - u)]],
      // With him, from just behind him and to the side, as he flies. Computed from his place, not the lagging camera.
      [half, crash - 0.02, () => [...pt(f.end || c, wayOf, -2.9, 1.3, 1.1), ...pt(f.end || c, wayOf, 2, 0, 0.5), 78, 0.12, 0.03]],
      // At the wall, from inside the board, a little above the floor there, looking at the crash.
      [crash - 0.02, crash + 0.95, (g, u, w) => { const k = Math.min(1, Math.max(0, u)), n = f.normal, cr = f.crashAt, base = { x: cr.x, y: groundAt(w, cr.x, cr.z), z: cr.z }; return [...pt(base, n, 11, 5, 2.2), ...pt(cr, n, 0, 0, -1 - k * 1.5), lerp(58, 50, rush(k)), 0, 0.12 * (1 - k) ** 2]; }],
      // Her, from low in front, as it is over.
      [crash + 0.95, f.dur, (g, u) => [...pt(c, wayOf, lerp(3.6, 2.9, ease(u)), 0.8, 0.5), ...pt(c, wayOf, 0, -0.2, 1.3), lerp(52, 46, u), 0]]
    ];
  },
  rage(f) {
    const { burst, down } = f.marks, c = f.at, low = burst * 0.55;
    const her = (w) => w.player.pos;
    return [
      // Her face, folded over whatever is coming.
      [0, low, (g, u, w) => [...pt(her(w), f.fwd, lerp(1.75, 1.35, u), 0.55, 0.62), ...pt(her(w), f.fwd, 0.15, 0, 1), lerp(48, 38, u), 0.12, 0.004 + 0.012 * u]],
      // Round her, closing in, as it all runs together and she leaves the floor.
      [low, burst, (g, u, w) => [...pt(her(w), turned(f.fwd, 1.1 + u * 1.3), lerp(6.2, 3.4, ease(u)), 0, lerp(0.5, 0.2, u)), ...pt(her(w), f.fwd, 0, 0, 0.95), lerp(56, 44, u), -0.06, 0.01 + 0.03 * u]],
      // Out: thrown back with everybody else, and she hangs against the sky.
      [burst, down, (g, u, w) => { const k = rush(Math.min(1, u * 1.15)); return [...pt(c, turned(f.fwd, 0.22 - 0.2 * u), lerp(2.2, 9, k), 0, lerp(1.1, 0.7, k)), ...pt(her(w), f.fwd, 0, 0, lerp(1.2, 0.75, k)), lerp(84, 54, k), 0.05 * (1 - k), 0.09 * (1 - k)]; }],
      // Down on one knee in front of the lens, and up.
      [down, f.dur, (g, u, w) => [...pt(c, turned(f.fwd, -0.35), lerp(3.9, 3.1, ease(u)), 0.5, 0.5), ...pt(her(w), f.fwd, 0, 0, lerp(0.7, 1.05, ease(u))), lerp(56, 48, u), -0.05, 0.03 * Math.max(0, 1 - Math.abs(u - 0.4) * 6)]]
    ];
  }
};

const filmOf = (world) => (world.motif && world.motif.film && world.motif.data.finish) || null;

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
      const x = lerp(eye.x, to.x, u), y = lerp(eye.y, to.y, u), z1 = lerp(eye.z, to.z, u);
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
      // On the axe's tail, and behind him on the wall shot, there is no other place round it.
      round = (f.kind === 'axe' && i === 1) || (f.kind === 'vibrato' && i === 4) ? 0 : wayRound(world, f, at);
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
    // shake: what the game's camera still has of the last blow (render/camera.js).
    update(world, dt, shake = 0) {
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
        last.pos.lerpVectors(from.pos, pos, k); last.q.slerpQuaternions(from.q, q, k); last.fov = lerp(from.fov, fov, k);
        cam.position.copy(last.pos); cam.quaternion.copy(last.q);
        if (shake > 0.01) { cam.position.x += Math.sin(clock * 67) * shake * 0.14; cam.position.y += Math.sin(clock * 79) * shake * 0.14; }
        if (cam.fov !== last.fov) { cam.fov = last.fov; cam.updateProjectionMatrix(); }
        cam.updateMatrixWorld();
      } else if (outT > 0) {
        outT = Math.max(0, outT - dt);
        const k = ease(outT / OUT);
        const fov = cam.fov;
        cam.position.lerp(last.pos, k); cam.quaternion.slerp(last.q, k);
        cam.fov = lerp(fov, last.fov, k); cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
      }
    },
    get on() { return !!film; },
    get shot() { return index; },
    hidden,   // ids of the statues left out of the picture
    reset() { film = null; hidden.clear(); outT = 0; show(false); }
  };
}
