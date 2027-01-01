// vibratoFx.js: Vengeful Vibrato's look. The heavy air before a storm: a violet shell round her while the fraymotif runs (hidden
// in the film); 150 stones of broken rock that hang in the air all round her, trembling, and jump at each block, higher and
// wilder as she takes more (charge). In the last counter (sim/motifs/vibratoCounter.js) they run into her weapon, spin round
// it, and the blow sends them off after him; he hits the wall, and the glass of it cracks (one mesh, shown for a few seconds).
// Each block throws a little light and sparks; the hum darkens the picture. Violet and dark, normal blending, since the floor is
// bright. Nothing is allocated per frame. It all hides when the motif is not Vengeful Vibrato; reset() clears it on restart.
// `shared`: the pools of effects.js (star, spark, dust) and the big ones of epic.js as `epic`. camera (optional, as in tests) keeps
// stones out of the lens.
import * as THREE from '../vendor/three.module.js';
import { COUNTER } from '../data/fraymotifs.js';
import { groundAt } from '../sim/ground.js';

const TAU = Math.PI * 2;
const SHELL_RADIUS = 1.0;        // m
const SHELL_CENTRE_Y = 0.9;      // m above her feet
const STONES = 150, BOX = 40;    // stones, and the box (m) they are wrapped in round her (x and z)
const STONE_NEAR = 1.7;          // m: none of them is nearer to her than this
const STONE_SEE = [2.5, 1.2];    // m: nearer the camera than the first they shrink, and vanish at the second
const RISE = 0.9, FALL = 0.5;    // s: rising out of the floor at the start, dropping back in at the end
const CHARGE_RATE = 3;           // per s: how fast the stones follow the progress
const HOLD_SPIN = 14;            // rad/s: the stones' spin round her weapon at the most
const WEAPON_FWD = 0.6, WEAPON_UP = 1.2;   // m: her weapon, in front of her and up
const BLOW_LIFE = 1.4;           // s a stone flies after the blow
const GRAVITY = 5;               // m/s^2 for the stones after the blow
const TRENCH = [2.5, 5, 8, 12, 17];        // m along the way from the blow: spikes as he passes them
const CRACK_SHOOT = 0.12, CRACK_HOLD = 1.6, CRACK_GONE = 2.4;   // s
const VIOLET = 0x8a3cff, WHITE = 0xffffff, DUST = 0xd8d0c4, BOLT = 0x9a3dff, VEIL = 0x1a0c02;
const STONE_COLOURS = [0xf1ede3, 0x23242e, 0x8a3df0];   // 45% white, 40% black, 15% violet
const SHELL_RGB = [0.29, 0.06, 0.56];
const Z = new THREE.Vector3(0, 0, 1);
const POS = new THREE.Vector3(), SCALE = new THREE.Vector3(), EULER = new THREE.Euler(), QUAT = new THREE.Quaternion(), MAT = new THREE.Matrix4();

const HUM_SPIKES = [[0.25, 1.4, 0.6], [0.55, 2.2, 0.9], [0.85, 3.2, 1.3]];   // in the hum: [when, its share; radius, m; height, m]
const P = { x: 0, y: 0, z: 0 }, A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };   // scratch: her weapon's place, the ends of a bolt
const put = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; };

const mix = (a, b, u) => a + (b - a) * u;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (u) => u * u * (3 - 2 * u);
const wild = (n) => (Math.random() - 0.5) * 2 * n;

// A seeded random: the same stones and cracks every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A broken stone: a dodecahedron with each corner pushed out or in (the same corner the same), flat-shaded.
function rubbleGeometry(rnd) {
  let g = new THREE.DodecahedronGeometry(1, 0);
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position, seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let s = seen.get(key);
    if (s === undefined) { s = 0.75 + rnd() * 0.45; seen.set(key, s); }
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// The cracks of a broken pane: 13 main cracks from the middle outward (zigzag ribbons, thick at the middle), a side crack or
// two on most, and three broken rings of short straight pieces between neighbouring cracks. Built once, in the plane z = 0.
function crackGeometry(rnd) {
  const P = [], I = [];
  const quad = (ax, ay, bx, by, cx, cy, dx, dy) => {
    const o = P.length / 3;
    P.push(ax, ay, 0, bx, by, 0, cx, cy, 0, dx, dy, 0);
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  };
  const ribbon = (pts, w0, w1) => {
    for (let j = 0; j < pts.length - 1; j++) {
      const [ax, ay] = pts[j], [bx, by] = pts[j + 1];
      const dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
      const wa = mix(w0, w1, j / (pts.length - 1)) / 2, wb = mix(w0, w1, (j + 1) / (pts.length - 1)) / 2;
      quad(ax + nx * wa, ay + ny * wa, ax - nx * wa, ay - ny * wa, bx + nx * wb, by + ny * wb, bx - nx * wb, by - ny * wb);
    }
  };
  const dirOf = (a) => [Math.cos(a), Math.sin(a)];
  const cracks = [];
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * TAU + (rnd() - 0.5) * 0.25, [dx, dy] = dirOf(a), px = -dy, py = dx;
    const J = 5 + Math.floor(rnd() * 3), L = 3 + rnd() * 4.5, pts = [];
    for (let j = 0; j < J; j++) {
      const s = (L * j) / (J - 1), side = j === 0 ? 0 : (j % 2 ? 1 : -1) * (0.05 + rnd() * 0.12);
      pts.push([dx * s + px * side, dy * s + py * side]);
    }
    ribbon(pts, 0.14, 0.02);
    const sides = 1 + Math.floor(rnd() * 2);
    for (let q = 0; q < sides; q++) {
      const j = 1 + Math.floor(rnd() * (J - 2)), [ox, oy] = pts[j];
      const b = a + (q ? -0.6 : 0.6) + (rnd() - 0.5) * 0.3, sl = L * 0.4 * (0.6 + rnd() * 0.4), [sx, sy] = dirOf(b);
      ribbon([[ox, oy], [ox + sx * sl * 0.5, oy + sy * sl * 0.5], [ox + sx * sl, oy + sy * sl]], 0.06, 0.01);
    }
    cracks.push({ a, len: L });
  }
  for (const R of [1.1, 2.4, 4.2]) {
    for (let k = 0; k < cracks.length; k++) {
      const c1 = cracks[k], c2 = cracks[(k + 1) % cracks.length];
      if (c1.len < R || c2.len < R) continue;
      const [x1, y1] = dirOf(c1.a), [x2, y2] = dirOf(c2.a);
      ribbon([[x1 * R, y1 * R], [x2 * R, y2 * R]], 0.06, 0.06);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  return g;
}

export function createVibratoFx(scene, shared) {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = seeded(7);

  // Shell: a sphere round her. Fresnel: the rim is lit, the middle is about 0.12 opacity, so she stays clear.
  const shellMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(SHELL_RGB[0], SHELL_RGB[1], SHELL_RGB[2]) } },
    vertexShader: [
      'varying vec3 vN;',
      'varying vec3 vV;',
      'void main() {',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  vN = normalize(normalMatrix * normal);',
      '  vV = normalize(-mv.xyz);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'varying vec3 vN;',
      'varying vec3 vV;',
      'void main() {',
      '  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);',
      '  gl_FragColor = vec4(uColor, 0.12 + 0.75 * f);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(SHELL_RADIUS, 24, 16), shellMat);
  shell.renderOrder = 5;
  shell.visible = false;
  scene.add(shell);

  // The stones: one instanced mesh, opaque. Each keeps its own place, size, turn and phase.
  const rubble = new THREE.InstancedMesh(rubbleGeometry(rnd), new THREE.MeshLambertMaterial({ flatShading: true, color: WHITE }), STONES);
  rubble.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rubble.frustumCulled = false;
  rubble.name = 'vibratoRubble';
  rubble.visible = false;
  scene.add(rubble);
  const stones = [];
  for (let i = 0; i < STONES; i++) {
    const r = i / STONES;
    stones.push({
      x: 0, z: 0, gy: 0, h: 0.05 + rnd() * 0.95, phase: rnd() * TAU, turn: rnd() * TAU, rate: 0.4 + rnd() * 1.2,
      size: rnd() < 0.1 ? 0.2 + rnd() * 0.22 : 0.05 + rnd() * 0.15,
      rd: rnd() * 0.4, fd: rnd() * 0.2,
      ja: 0, jt: -1, theta: rnd() * TAU, rho: 0.4 + rnd() * 0.9, oy: (rnd() - 0.5) * 0.6,
      sd: 0, spin: 0, hx: 0, hy: 0, hz: 0, cx: 0, cy: 0, cz: 0,
      flying: false, flyT: 0, vx: 0, vy: 0, vz: 0
    });
    rubble.setColorAt(i, new THREE.Color(STONE_COLOURS[r < 0.45 ? 0 : r < 0.85 ? 1 : 2]));
  }
  if (rubble.instanceColor) rubble.instanceColor.needsUpdate = true;

  // The cracks of the wall she broke (render: at the crash), shown for CRACK_GONE s.
  const cracks = new THREE.Mesh(crackGeometry(rnd), new THREE.MeshBasicMaterial({
    color: WHITE, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false
  }));
  cracks.name = 'vibratoCracks';
  cracks.renderOrder = 8;
  cracks.visible = false;
  scene.add(cracks);

  let stage = 'off';        // 'off' | 'on' (the stones rise and hang) | 'end' (they drop back in)
  let riseT = 0, fadeT = 0;
  let clock = 0, frame = 0, lastProgress = 0, charge = 0, crackT = -1;
  let film = null, humDone = false, spikesDone = [false, false, false], lightT = 0, flightLightT = 0, trench = null;

  // Each stone to a new place in the box round her, and down to the floor under it.
  function scatter(world, p) {
    for (const st of stones) {
      st.x = p.pos.x + (rnd() * 2 - 1) * BOX / 2;
      st.z = p.pos.z + (rnd() * 2 - 1) * BOX / 2;
      st.gy = groundAt(world, st.x, st.z);
      st.jt = -1; st.flying = false; st.spin = 0;
    }
  }

  // A new film: the hum starts again from the stones where they hang.
  function startFilm(f) {
    if (!f) return;
    humDone = false; spikesDone = [false, false, false]; lightT = 0; flightLightT = 0; trench = null;
    for (const st of stones) st.flying = false;
  }

  // Each block: a little light and sparks in front of her, and a splinter of the floor at her feet.
  function blockFx(p) {
    const f = p.facing;
    const x = p.pos.x + f.x * 0.8, y = p.pos.y + 1, z = p.pos.z + f.z * 0.8;
    shared.star({ x, y, z }, 0xe6ccff, 1.3, { time: 0.16 });
    for (let i = 0; i < 12; i++) shared.spark(x, y, z, f.x * (6 + Math.random() * 6) + wild(2), wild(3), f.z * (6 + Math.random() * 6) + wild(2), 0.3 + Math.random() * 0.2, i % 2 ? WHITE : VIOLET);
    shared.epic.spikes({ x: p.pos.x + f.x * 1.2, y: p.pos.y, z: p.pos.z + f.z * 1.2 }, 0.9, 5, 0.8);
  }

  // The stones jump at a block: each by its own amount, more the nearer she is.
  function jolt(p) {
    for (const st of stones) {
      const d = Math.sqrt((st.cx - p.pos.x) ** 2 + (st.cz - p.pos.z) ** 2);
      st.ja = 0.35 * (0.4 + 0.6 * Math.random()) * Math.max(0.2, 1 - d / 24);
      st.jt = clock;
    }
  }

  // The stones run into her weapon's side: the blow sends them all off after him.
  function launch(way) {
    for (const st of stones) {
      st.flying = true; st.flyT = 0;
      const a = Math.random() * TAU, v = 22 + Math.random() * 36;
      st.vx = way.x * v + Math.cos(a) * 3;
      st.vz = way.z * v + Math.sin(a) * 3;
      st.vy = Math.random() * 5;
    }
  }

  // The strikes of the film, drawn once each.
  function handle(events) {
    const epic = shared.epic;
    for (const e of events) {
      if (e.type === 'vibratoCatch') {
        shared.star(e.pos, WHITE, 2.4, { time: 0.3 });
        shared.star(e.pos, VIOLET, 1.6, { time: 0.45 });
        epic.lines(WHITE, 0.8, 0.45, e.pos);
        for (let i = 0; i < 26; i++) shared.spark(e.pos.x, e.pos.y, e.pos.z, wild(7), Math.random() * 6, wild(7), 0.4 + Math.random() * 0.3, i % 2 ? WHITE : 0xffd24a);
      } else if (e.type === 'vibratoHum') {
        // The air goes dark while everything runs in: until the blow.
        epic.veil(VEIL, 0.45, COUNTER.hum + COUNTER.strike, { rise: 0.5, fall: 0.05 });
      } else if (e.type === 'vibratoBurst') {
        const at = { x: e.foe.x, y: e.foe.y + 1, z: e.foe.z }, way = e.way;
        shared.star(at, WHITE, 6, { time: 0.22 });
        shared.star(at, VIOLET, 4.2, { time: 0.38 });
        epic.flash(WHITE, 0.7, 0.3);
        epic.lines(WHITE, 0.9, 0.6, at);
        // Sparks thrown mostly along the way he goes, and dust.
        for (let i = 0; i < 60; i++) {
          const a = Math.random() * TAU, v = 5 + Math.random() * 11, along = v * (1.2 + Math.random() * 0.8);
          shared.spark(at.x, at.y, at.z, way.x * along + Math.cos(a) * v * 0.4, wild(3) + 4, way.z * along + Math.sin(a) * v * 0.4, 0.5 + Math.random() * 0.4, i % 3 ? VIOLET : WHITE);
          if (i % 2) shared.dust(e.pos.x + Math.cos(a), e.pos.y + 0.15, e.pos.z + Math.sin(a), Math.cos(a) * v * 1.2, 1 + Math.random(), Math.sin(a) * v * 1.2, 0.8, DUST);
        }
        // The trench: spikes along the way, as he passes each of TRENCH.
        trench = { x: e.foe.x, z: e.foe.z, wx: way.x, wz: way.z, done: [false, false, false, false, false] };
        // Five bolts from her weapon after him.
        const weapon = { x: e.pos.x + way.x * WEAPON_FWD, y: e.pos.y + WEAPON_UP, z: e.pos.z + way.z * WEAPON_FWD };
        for (let i = 0; i < 5; i++) {
          const to = { x: at.x + way.x * (6 + i * 4) + wild(1), y: at.y + wild(1), z: at.z + way.z * (6 + i * 4) + wild(1) };
          epic.bolt(weapon, to, BOLT, 0.14, 0.35);
        }
        launch(way);
      } else if (e.type === 'vibratoCrash') {
        const pos = e.pos, n = e.normal;
        epic.flash(WHITE, 0.8, 0.3);
        epic.lines(WHITE, 0.8, 0.5, pos);
        shared.star(pos, WHITE, 7, { time: 0.3 });
        shared.star(pos, VIOLET, 5, { time: 0.45 });
        for (let i = 0; i < 70; i++) {
          const v = 4 + Math.random() * 8;
          shared.spark(pos.x, pos.y, pos.z, n.x * v + wild(4), Math.random() * 5, n.z * v + wild(4), 0.4 + Math.random() * 0.4, i % 3 ? WHITE : VIOLET);
        }
        for (let i = 0; i < 40; i++) {
          const v = 4 + Math.random() * 8;
          shared.dust(pos.x, pos.y, pos.z, n.x * v + wild(3), Math.random() * 3, n.z * v + wild(3), 0.9, DUST);
        }
        // Seven bolts along the wall, each 5 to 10 m long.
        for (let i = 0; i < 7; i++) {
          const sign = i % 2 ? 1 : -1, len = 5 + Math.random() * 5;
          const to = { x: pos.x + n.z * sign * len, y: pos.y + wild(1.5), z: pos.z - n.x * sign * len };
          epic.bolt({ x: pos.x, y: pos.y, z: pos.z }, to, BOLT, 0.12, 0.5);
        }
        cracks.position.set(pos.x + n.x * 0.05, pos.y + n.y * 0.05, pos.z + n.z * 0.05);
        cracks.quaternion.setFromUnitVectors(Z, POS.set(n.x, n.y, n.z));
        crackT = 0;
      }
    }
  }

  // Called once per rendered frame. Shows the effect only while Vengeful Vibrato runs, and the cracks whenever they are up.
  function update(dt, world, camera) {
    clock += dt; frame++;
    const m = world.motif, p = world.player;
    const on = !!m && m.id === 'vengeful-vibrato';
    const f = on && m.film ? m.data.finish : null;
    if (f !== film) { film = f; startFilm(f); }

    // The cracks, shot out, standing, and fading. They may outlive the film.
    if (crackT >= 0) {
      crackT += dt;
      if (crackT >= CRACK_GONE) { crackT = -1; cracks.visible = false; }
      else {
        cracks.visible = true;
        cracks.scale.setScalar(0.2 + 0.8 * ease(clamp01(crackT / CRACK_SHOOT)));
        cracks.material.opacity = crackT < CRACK_HOLD ? 1 : 1 - (crackT - CRACK_HOLD) / (CRACK_GONE - CRACK_HOLD);
      }
    }

    if (on) {
      if (stage !== 'on') { if (stage === 'off') scatter(world, p); stage = 'on'; riseT = 0; }
      riseT += dt;
      charge += (clamp01(m.progress / m.goal) - charge) * Math.min(1, CHARGE_RATE * dt);
      if (m.progress > lastProgress && !m.ending) { jolt(p); blockFx(p); }
      lastProgress = m.progress;
      shell.visible = !f;   // out of the way of the film
      shell.position.set(p.pos.x, p.pos.y + SHELL_CENTRE_Y, p.pos.z);
      shell.scale.setScalar(1 + 0.04 * Math.sin(clock * 9));
    } else {
      if (stage === 'on') { stage = 'end'; fadeT = 0; }
      if (stage === 'end') { fadeT += dt; if (fadeT > FALL + 0.2) { stage = 'off'; charge = 0; } }
      lastProgress = 0;
      shell.visible = false;
    }

    rubble.visible = stage !== 'off';
    if (f) fightFx(f, p, world, dt);
    if (stage === 'off') return;

    // The stones: where each hangs, moves and is seen from.
    const px = p.pos.x, pz = p.pos.z, refresh = frame % 10;
    let humT = 0, H = 1;
    if (f) {
      H = Math.max(1e-6, f.marks.strike - f.marks.hum); humT = f.t - f.marks.hum;
      put(P, px + f.way.x * WEAPON_FWD, p.pos.y + WEAPON_UP, pz + f.way.z * WEAPON_FWD);
      if (!humDone && f.t >= f.marks.hum) {
        // The hum starts: they hang where they are, and run in, the nearest first.
        humDone = true;
        let far = 1e-6;
        for (const st of stones) far = Math.max(far, Math.sqrt((st.cx - px) ** 2 + (st.cz - pz) ** 2));
        for (const st of stones) {
          st.hx = st.cx; st.hy = st.cy; st.hz = st.cz;
          st.sd = 0.35 * (Math.sqrt((st.cx - px) ** 2 + (st.cz - pz) ** 2) / far);
        }
      }
    }
    const humming = !!f && f.t >= f.marks.hum && f.t < f.marks.hit;

    for (let i = 0; i < STONES; i++) {
      const st = stones[i];
      const e = ease(stage === 'on' ? clamp01((riseT - st.rd) / RISE) : clamp01(1 - (fadeT - st.fd) / FALL));
      // Wrapped round her in x and z, and the floor read again when it moved, and a tenth of them every frame.
      const dx = st.x - px, dz = st.z - pz;
      let moved = false;
      if (dx > BOX / 2) { st.x -= BOX; moved = true; } else if (dx < -BOX / 2) { st.x += BOX; moved = true; }
      if (dz > BOX / 2) { st.z -= BOX; moved = true; } else if (dz < -BOX / 2) { st.z += BOX; moved = true; }
      if (moved || i % 10 === refresh) st.gy = groundAt(world, st.x, st.z);

      let x, y, z, s;
      if (st.flying) {
        st.flyT += dt;
        st.vy -= GRAVITY * dt;
        st.cx += st.vx * dt; st.cy += st.vy * dt; st.cz += st.vz * dt;
        x = st.cx; y = st.cy; z = st.cz;
        s = st.flyT < BLOW_LIFE ? st.size : 0;
      } else if (humming) {
        // Running in, and spinning round her weapon, faster and faster.
        const u = humT <= st.sd ? 0 : clamp01((humT - st.sd) / (0.92 * H - st.sd));
        // The spin is the integral of its rate (it speeds up to HOLD_SPIN over the hum): the same at any frame rate.
        st.spin = HOLD_SPIN * (humT < H ? (humT * humT) / (2 * H) : H / 2 + (humT - H));
        const a = st.theta + st.spin, k = ease(u);
        x = mix(st.hx, P.x + Math.cos(a) * st.rho, k);
        y = mix(st.hy, P.y + st.oy, k);
        z = mix(st.hz, P.z + Math.sin(a) * st.rho, k);
        s = st.size * (1 - 0.4 * k);
      } else {
        const e2 = e;
        x = st.x; z = st.z;
        y = st.gy + (0.25 + st.h * (1.4 + 3.2 * charge)) * e2 - 1.2 * (1 - e2);
        if (st.jt >= 0 && clock - st.jt < 0.4) { const j = 1 - (clock - st.jt) / 0.4; y += st.ja * j * j; }
        if (!still) {
          const amp = (0.008 + 0.03 * charge) * e2;
          x += amp * Math.sin(clock * (31 + st.phase * 17) + st.phase * 40);
          y += amp * Math.sin(clock * (27 + st.phase * 13) + st.phase * 31);
          z += amp * Math.sin(clock * (35 + st.phase * 19) + st.phase * 23);
        }
        s = st.size * e2;
      }
      if (!st.flying) {
        // None within STONE_NEAR of her.
        const hx = x - px, hz = z - pz, d = Math.sqrt(hx * hx + hz * hz);
        if (d < STONE_NEAR) {
          if (d > 1e-6) { const k = STONE_NEAR / d; x = px + hx * k; z = pz + hz * k; } else { x = px + STONE_NEAR; }
        }
      }
      // Seen from the lens: shrinks near it, and gone when it is in the line between it and her chest.
      if (camera) {
        const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
        const dc = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2);
        if (dc < STONE_SEE[0]) s *= clamp01((dc - STONE_SEE[1]) / (STONE_SEE[0] - STONE_SEE[1]));
        const sx = px - cx, sy = p.pos.y + 1 - cy, sz = pz - cz, l2 = sx * sx + sy * sy + sz * sz || 1;
        const t = clamp01(((x - cx) * sx + (y - cy) * sy + (z - cz) * sz) / l2);
        const ex = x - (cx + sx * t), ey = y - (cy + sy * t), ez = z - (cz + sz * t);
        if (Math.sqrt(ex * ex + ey * ey + ez * ez) < 0.6) s = 0;
      }
      st.cx = x; st.cy = y; st.cz = z;
      POS.set(x, y, z);
      EULER.set(clock * st.rate * 0.7 + st.phase, st.turn + clock * st.rate, 0);
      QUAT.setFromEuler(EULER);
      SCALE.setScalar(Math.max(0, s));
      MAT.compose(POS, QUAT, SCALE);
      rubble.setMatrixAt(i, MAT);
    }
    rubble.instanceMatrix.needsUpdate = true;
  }

  // In the film: the hum's bolts and spikes, and the flight behind him (sparks, bolts, the trench).
  function fightFx(f, p, world, dt) {
    const epic = shared.epic;
    const { hum, strike, hit, crash } = f.marks;
    if (f.t >= hum && f.t < strike) {
      const frac = clamp01((f.t - hum) / (strike - hum));
      if (!still) {
        lightT -= dt;
        if (lightT <= 0) {
          lightT = mix(0.09, 0.035, frac);
          const st = stones[Math.floor(Math.random() * STONES)];
          put(A, st.cx, st.cy, st.cz);
          put(B, p.pos.x + f.way.x * WEAPON_FWD + wild(0.3), p.pos.y + WEAPON_UP + wild(0.3), p.pos.z + f.way.z * WEAPON_FWD + wild(0.3));
          if (!st.flying) epic.bolt(A, B, BOLT, 0.05, 0.16);
        }
      }
      for (let k = 0; k < HUM_SPIKES.length; k++) {
        const [share, radius, high] = HUM_SPIKES[k];
        if (spikesDone[k] || frac < share) continue;
        spikesDone[k] = true;
        epic.spikes(p.pos, radius, 8, high);
      }
    }
    if (f.t > hit && f.t < crash && f.end) {
      const end = f.end, way = f.way;
      for (let i = 0; i < 3; i++) shared.spark(end.x, end.y, end.z, wild(4), wild(3) + 1, wild(4), 0.3 + Math.random() * 0.2, i % 2 ? WHITE : VIOLET);
      for (let i = 0; i < 2; i++) shared.dust(end.x, end.y, end.z, wild(2), Math.random(), wild(2), 0.7, DUST);
      const floor = groundAt(world, end.x, end.z);
      if (end.y - floor < 3) shared.dust(end.x, floor, end.z, wild(3), 1, wild(3), 0.8, DUST);
      if (!still) {
        flightLightT -= dt;
        if (flightLightT <= 0) {
          flightLightT = 0.06;
          const back = 3 + Math.random() * 3;
          put(B, end.x - way.x * back + wild(1.2), end.y + wild(1.2), end.z - way.z * back + wild(1.2));
          epic.bolt(end, B, BOLT, 0.08, 0.2);
        }
      }
      if (trench) {
        const along = (end.x - trench.x) * trench.wx + (end.z - trench.z) * trench.wz;
        for (let k = 0; k < TRENCH.length; k++) {
          if (trench.done[k] || along < TRENCH[k]) continue;
          trench.done[k] = true;
          const x = trench.x + trench.wx * TRENCH[k], z = trench.z + trench.wz * TRENCH[k];
          epic.spikes({ x, y: groundAt(world, x, z), z }, 1.2, 8, mix(2.4, 1.2, k / 4));
        }
      }
    }
  }

  function reset() {
    stage = 'off';
    film = null; humDone = false; trench = null;
    riseT = 0; fadeT = 0; clock = 0; frame = 0; lastProgress = 0; charge = 0; crackT = -1;
    rubble.visible = false;
    cracks.visible = false;
    shell.visible = false;
    for (const st of stones) { st.flying = false; st.jt = -1; st.spin = 0; }
  }

  return { handle, update, reset };
}
