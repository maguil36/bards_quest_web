// epic.js: the big pictures the fraymotifs share. Each is a small pool, hidden while nothing uses it, and nothing is
// allocated per frame. The other effects reach it as `shared.epic`:
//   veil(hex, alpha, time, { rise, fall })  the world goes dark behind the effects, which stay bright on it
//   flash(hex, alpha, time)                 one flash over everything
//   lines(hex, alpha, time, at)             the speed lines of a comic, running to a point of the world (or the middle)
//   pillar(pos, hex, wide, high, time)      a beam of light out of the floor
//   shell(pos, hex, radius, time)           a bubble that runs out
//   bolt(from, to, hex, wide, time, core, tie)  lightning. core: the colour of its middle, white if left out. tie(from, to): called
//                                           each frame while it is on, writes where its two ends are now (null: they stay)
//   arc(pos, hex, size, time, roll)         the crescent of a lash or a blade
//   beam(from, to, hex, wide, time, hold)   a straight line of light. hold: s until it starts to thin
//   boom(pos, dir, hex, radius, time)       a ring that runs out round a direction, as at the sound barrier
//   wave(pos, hex, radius, time)            a ring of light that runs out over the floor, up and down the hills
//   spikes(pos, radius, n, high)            the floor breaks up in splinters
// With prefers-reduced-motion there are no flashes or speed lines.
import * as THREE from '../vendor/three.module.js';
import { HILL_GLSL, hillUniforms } from './hills.js';

const VEIL_ORDER = 4.5;   // over the board, the sky and the bodies, under every effect (5 and up)
const PILLARS = 6, SHELLS = 12, BOLTS = 18, ARCS = 18, BEAMS = 26, BOOMS = 5, WAVES = 8, SPIKES = 64;
const JOINTS = 13, STRANDS = 3, BOLT_JITTER = 0.05;   // points of a strand, strands of a bolt, s between two shapes of it
const SPIKE_NEAR = [2.6, 7];   // m from the camera: a splinter nearer than the first is not there, and up to the second it is lower
const SPIKE_IN = 0.09, SPIKE_STAY = 0.75, SPIKE_OUT = 0.45;

const SCREEN = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LIT = `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vUv = uv; gl_Position = projectionMatrix * mv; }`;
const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const END = '\n#include <colorspace_fragment>\n}';

const wild = (n) => (Math.random() - 0.5) * 2 * n;
const outward = (k) => 1 - (1 - k) ** 3;

export function createEpic(scene) {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = (mesh, order) => { mesh.renderOrder = order; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  const shader = (vertexShader, body, extra = {}, more = {}) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uA: { value: 1 }, uK: { value: 0 }, ...extra },
    vertexShader, fragmentShader: `uniform vec3 uColor; uniform float uA; uniform float uK;\n${body}${END}`, transparent: true, depthWrite: false, ...more
  });
  // A pool of meshes of one shape, each with its own clock. draw(item, k) once a frame, k from 0 to 1 over its life.
  function pool(n, geo, mat, order, draw) {
    const items = Array.from({ length: n }, () => ({ mesh: add(new THREE.Mesh(geo, mat()), order), t: 0, time: 1 }));
    let next = 0;
    return {
      take(hex, time) {
        const it = items.find((x) => !x.mesh.visible) || items[next = (next + 1) % n];
        it.t = 0; it.time = time;
        it.mesh.material.uniforms.uColor.value.set(hex);
        it.mesh.material.uniforms.uA.value = 0;   // it is set before the first picture
        it.mesh.visible = true;
        return it;
      },
      update(dt) {
        for (const it of items) {
          if (!it.mesh.visible) continue;
          it.t += dt;
          if (it.t >= it.time) { it.mesh.visible = false; continue; }
          draw(it, it.t / it.time, it.mesh.material.uniforms);
        }
      },
      clear() { for (const it of items) it.mesh.visible = false; }
    };
  }

  // ---------- over the whole picture ----------
  const quad = new THREE.PlaneGeometry(2, 2), onTop = { depthTest: false };
  const veilMesh = add(new THREE.Mesh(quad, shader(SCREEN, 'varying vec2 vP; void main() { gl_FragColor = vec4(uColor, uA * (0.86 + 0.14 * dot(vP, vP)));', {}, onTop)), VEIL_ORDER);
  const flashMesh = add(new THREE.Mesh(quad, shader(SCREEN, 'varying vec2 vP; void main() { gl_FragColor = vec4(uColor, uA);', {}, onTop)), 40);
  const linesMesh = add(new THREE.Mesh(quad, shader(SCREEN, `varying vec2 vP; uniform vec2 uAt; uniform float uWide;
float some(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  vec2 d = (vP - uAt) * vec2(uWide, 1.0);
  float r = length(d), a = (atan(d.y, d.x) / 6.2831853 + 0.5) * 110.0, id = floor(a);
  float own = some(id + uK), from = 0.55 + 0.75 * some(id * 1.7 + uK * 3.0);
  float wide = step(0.5, own) * own * smoothstep(from, from + 0.9, r);
  gl_FragColor = vec4(uColor, uA * (1.0 - smoothstep(wide * 0.7, wide + 0.001, abs(fract(a) - 0.5) * 2.0)) * step(0.001, wide));`,
  { uAt: { value: new THREE.Vector2() }, uWide: { value: 1.78 } }, onTop)), 30);
  const veil = { t: 0, time: 0, alpha: 0, rise: 0.1, fall: 0.3 }, flash = { t: 0, time: 0, alpha: 0 }, lines = { t: 0, time: 0, alpha: 0, at: null };
  const seen = new THREE.Vector3();
  let clock = 0, view = null;   // view: the camera of the last picture

  function drawScreen(dt, camera) {
    if (veilMesh.visible) {
      veil.t += dt;
      const left = veil.time - veil.t;
      if (left <= 0) veilMesh.visible = false;
      else veilMesh.material.uniforms.uA.value = veil.alpha * Math.min(1, veil.t / veil.rise, left / veil.fall);
    }
    if (flashMesh.visible) {
      flash.t += dt;
      const k = flash.t / flash.time;
      if (k >= 1) flashMesh.visible = false; else flashMesh.material.uniforms.uA.value = flash.alpha * (1 - k) ** 2;
    }
    if (linesMesh.visible) {
      lines.t += dt;
      const k = lines.t / lines.time, u = linesMesh.material.uniforms;
      if (k >= 1) { linesMesh.visible = false; return; }
      u.uA.value = lines.alpha * Math.min(1, (1 - k) * 2.5);
      u.uK.value = Math.floor(clock * 16) % 97;   // drawn anew 16 times a second, as by hand
      u.uAt.value.set(0, 0);
      if (camera) {
        u.uWide.value = camera.aspect || 1.78;
        if (lines.at) { seen.set(lines.at.x, lines.at.y, lines.at.z).project(camera); if (seen.z < 1) u.uAt.value.set(Math.max(-0.8, Math.min(0.8, seen.x)), Math.max(-0.8, Math.min(0.8, seen.y))); }
      }
    }
  }

  // ---------- light in the world ----------
  // A beam of light, solid in its middle and soft at its edge, that opens at once and thins out.
  const pillars = pool(PILLARS, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), () => shader(LIT, `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() { float f = abs(dot(normalize(vN), normalize(vec3(vV.x, vV.y * 0.2, vV.z)))); gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.72, 0.98, f)), uA * smoothstep(0.05, 0.8, f) * (1.0 - vUv.y * 0.85));`), 6,
  (it, k, u) => {
    const w = it.wide * outward(Math.min(1, k * 7)) * (1 - k) ** 1.2;
    it.mesh.scale.set(w, it.high, w);
    u.uA.value = 0.85 * (1 - k * k);
  });
  const shells = pool(SHELLS, new THREE.SphereGeometry(1, 32, 20), () => shader(LIT, `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(uColor, vec3(1.0), pow(f, 9.0)), uA * (0.05 + 0.95 * pow(f, 2.6)));`), 7,
  (it, k, u) => { it.mesh.scale.setScalar(0.2 + it.radius * outward(k)); u.uA.value = 0.9 * (1 - k * k); });
  // The crescent runs along its own curve, white at the edge that cuts.
  const crescent = new THREE.PlaneGeometry(1, 1, 28, 1);
  {
    const at = crescent.attributes.position, uv = crescent.attributes.uv;
    for (let i = 0; i < at.count; i++) {
      const u = uv.getX(i), r = 1 - (1 - uv.getY(i)) * 0.3 * Math.sin(Math.PI * u) ** 0.8, a = (u - 0.5) * 2.5;
      at.setXYZ(i, Math.cos(a) * r - 0.72, Math.sin(a) * r, 0);
    }
  }
  const twoSided = { side: THREE.DoubleSide, forceSinglePass: true };
  const arcs = pool(ARCS, crescent, () => shader(FLAT, `varying vec2 vUv;
void main() { float on = smoothstep(uK * 1.5 - 0.5, uK * 1.5, vUv.x + 0.02) * step(vUv.x, uK * 3.2); gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.45, 0.9, vUv.y)), uA * on * (0.35 + 0.65 * vUv.y));`, {}, twoSided), 9,
  (it, k, u) => { it.mesh.scale.setScalar(it.size * (0.9 + 0.25 * k)); u.uK.value = k; u.uA.value = 1 - k * k * k; });
  const side = new THREE.Vector3(), toEye = new THREE.Vector3(), turn = new THREE.Matrix4();
  const beams = pool(BEAMS, new THREE.PlaneGeometry(1, 1), () => shader(FLAT, `varying vec2 vUv;
void main() { float f = 1.0 - abs(vUv.y - 0.5) * 2.0, tip = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x); gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.45, 0.75, f)), uA * tip * smoothstep(0.0, 0.5, f));`, {}, twoSided), 9,
  (it, k, u) => {
    const thin = it.t < it.hold ? 1 : 1 - (it.t - it.hold) / (it.time - it.hold);
    it.mesh.scale.set(it.long * Math.min(1, it.t / 0.05 + 0.2), it.wide * thin, 1);
    // Its long side along the line, its face toward the camera, also after a cut to another shot.
    side.crossVectors(toEye.copy(view.position).sub(it.mesh.position), it.dir).normalize();
    it.mesh.quaternion.setFromRotationMatrix(turn.makeBasis(it.dir, side, toEye.crossVectors(it.dir, side)));
    u.uA.value = 1;
  });
  const booms = pool(BOOMS, new THREE.RingGeometry(0.62, 1, 72, 1), () => shader(`varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    'varying float vR; void main() { float f = (vR - 0.62) / 0.38; gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.7, 0.95, f)), uA * f * f * smoothstep(1.0, 0.93, f));', {}, twoSided), 8,
  (it, k, u) => { it.mesh.scale.setScalar(0.3 + it.radius * outward(k)); u.uA.value = 1 - k * k; });
  const waves = pool(WAVES, new THREE.RingGeometry(0.7, 1, 80, 3).rotateX(-Math.PI / 2), () => shader(`${HILL_GLSL}
varying float vR; void main() { vR = length(position.xz); vec4 at = modelMatrix * vec4(position, 1.0); at.y += groundAt(at.xz).x; gl_Position = projectionMatrix * viewMatrix * at; }`,
  'varying float vR; void main() { float f = (vR - 0.7) / 0.3; gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.75, 0.92, f)), uA * f * smoothstep(1.0, 0.95, f));', hillUniforms), 5,
  (it, k, u) => { const s = 0.4 + it.radius * outward(k); it.mesh.scale.set(s, 1, s); u.uA.value = 1 - k * k; });

  // ---------- lightning: every bolt in one mesh, two ribbons (the glow and the core) for each strand ----------
  const BOLT_VERTS = STRANDS * JOINTS * 4, boltPos = new Float32Array(BOLTS * BOLT_VERTS * 3), boltCol = new Float32Array(BOLTS * BOLT_VERTS * 4), boltIdx = [];
  for (let s = 0; s < BOLTS * STRANDS * 2; s++) for (let j = 0; j < JOINTS - 1; j++) { const o = (s * JOINTS + j) * 2; boltIdx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const boltGeo = new THREE.BufferGeometry();
  const boltPosAt = new THREE.BufferAttribute(boltPos, 3).setUsage(THREE.DynamicDrawUsage), boltColAt = new THREE.BufferAttribute(boltCol, 4).setUsage(THREE.DynamicDrawUsage);
  boltGeo.setAttribute('position', boltPosAt); boltGeo.setAttribute('color', boltColAt); boltGeo.setIndex(boltIdx);
  const boltMesh = add(new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })), 9);
  const bolts = Array.from({ length: BOLTS }, () => ({
    on: false, t: 0, time: 0, next: 0, wide: 0.1, tie: null, from: new THREE.Vector3(), to: new THREE.Vector3(), color: new THREE.Color(), core: new THREE.Color(),
    path: new Float32Array(STRANDS * JOINTS * 3), start: new Int32Array(STRANDS)
  }));
  const along = new THREE.Vector3(), eye = new THREE.Vector3(), across = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3();

  // A crooked line from one end to the other, kept as offsets: a main joint is off the straight line from one end to the other,
  // a side joint off the main joint it leaves from (start[s]). drawBolts adds where the ends are. The side strands leave it on
  // the way and end in the air.
  function bend(b) {
    const P = b.path, long = b.from.distanceTo(b.to);
    for (let s = 0; s < STRANDS; s++) {
      const start = s ? 2 + Math.floor(Math.random() * (JOINTS - 6)) : 0, x = wild(0.35) * long, y = -Math.random() * 0.3 * long, z = wild(0.35) * long;
      b.start[s] = start;
      for (let j = 0; j < JOINTS; j++) {
        const k = j / (JOINTS - 1), q = (s * JOINTS + j) * 3, off = s ? long * 0.03 * Math.min(1, j) : long * 0.055 * Math.sin(Math.PI * k) ** 0.5;
        if (s) { P[q] = x * k + wild(off); P[q + 1] = y * k + wild(off); P[q + 2] = z * k + wild(off); }
        else { P[q] = wild(off); P[q + 1] = wild(off); P[q + 2] = wild(off); }
      }
    }
  }

  // Where joint j of strand s is now, into out: a main joint is on the line from `from` to `to` plus its offset; a side joint is
  // on the main joint it leaves from plus its own offset.
  function joint(b, s, j, out) {
    const P = b.path, m = s ? b.start[s] : j, k = m / (JOINTS - 1), q = (s * JOINTS + j) * 3;
    out.set(b.from.x + (b.to.x - b.from.x) * k + P[m * 3], b.from.y + (b.to.y - b.from.y) * k + P[m * 3 + 1], b.from.z + (b.to.z - b.from.z) * k + P[m * 3 + 2]);
    if (s) { out.x += P[q]; out.y += P[q + 1]; out.z += P[q + 2]; }
  }

  function drawBolts(dt, camera) {
    if (!boltMesh.visible) return;
    let any = false;
    bolts.forEach((b, n) => {
      if (b.on) {
        b.t += dt;
        if (b.t >= b.time) b.on = false;
        else {
          if (b.tie) b.tie(b.from, b.to);   // its ends where they are now, before the shape is drawn
          if (b.t >= b.next) { b.next = b.t + BOLT_JITTER; bend(b); }
        }
      }
      any ||= b.on;
      const left = b.on ? (1 - b.t / b.time) ** 0.6 : 0;
      for (let s = 0; s < STRANDS; s++) {
        for (let j = 0; j < JOINTS; j++) {
          joint(b, s, j, a0);
          joint(b, s, Math.min(JOINTS - 1, j + 1), along);
          joint(b, s, Math.max(0, j - 1), a1);
          along.sub(a1);
          across.crossVectors(along, eye.copy(camera.position).sub(a0)).normalize();
          const w = b.wide * left * (s ? 0.45 * (1 - j / JOINTS) : 1);
          for (let layer = 0; layer < 2; layer++) {   // the glow, then the core on it
            const half = w * (layer ? 0.35 : 1.5), v = ((n * STRANDS * 2 + s * 2 + layer) * JOINTS + j) * 2;
            for (let e = 0; e < 2; e++) {
              const p = (v + e) * 3, c = (v + e) * 4, d = e ? half : -half;
              boltPos[p] = a0.x + across.x * d; boltPos[p + 1] = a0.y + across.y * d; boltPos[p + 2] = a0.z + across.z * d;
              const col = layer ? b.core : b.color;
              boltCol[c] = col.r; boltCol[c + 1] = col.g; boltCol[c + 2] = col.b; boltCol[c + 3] = b.on ? (layer ? 1 : 0.45) : 0;
            }
          }
        }
      }
    });
    boltPosAt.needsUpdate = boltColAt.needsUpdate = true;
    boltMesh.visible = any;
  }

  // ---------- splinters of the floor ----------
  const spikeMesh = add(new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 4).translate(0, 0.42, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), SPIKES), 0);
  const spikes = Array.from({ length: SPIKES }, () => ({ t: -1, late: 0, wide: 1, high: 1, x: 0, y: 0, z: 0, q: new THREE.Quaternion() }));
  const m4 = new THREE.Matrix4(), at3 = new THREE.Vector3(), size3 = new THREE.Vector3(), tint = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  let nextSpike = 0;
  spikes.forEach((_, i) => spikeMesh.setColorAt(i, tint.set(i % 2 ? 0xf2ecdc : 0x2b2340)));

  function drawSpikes(dt) {
    if (!spikeMesh.visible) return;
    let any = false;
    spikes.forEach((s, i) => {
      if (s.t >= 0) { s.t += dt; if (s.t > s.late + SPIKE_IN + SPIKE_STAY + SPIKE_OUT) s.t = -1; }
      const on = s.t >= 0, t = s.t - s.late;
      any ||= on;
      const grown = !on || t <= 0 ? 0 : t < SPIKE_IN ? t / SPIKE_IN : 1 - Math.max(0, (t - SPIKE_IN - SPIKE_STAY) / SPIKE_OUT) ** 2;
      const eyeX = view ? s.x - view.position.x : 99, eyeZ = view ? s.z - view.position.z : 99;
      const clear = Math.max(0, Math.min(1, (Math.sqrt(eyeX * eyeX + eyeZ * eyeZ) - SPIKE_NEAR[0]) / (SPIKE_NEAR[1] - SPIKE_NEAR[0])));
      const up = grown * clear;
      m4.compose(at3.set(s.x, s.y - (1 - up) * 0.3, s.z), s.q, size3.set(s.wide * Math.min(1, up * 2), s.high * up, s.wide * Math.min(1, up * 2)));
      spikeMesh.setMatrixAt(i, m4);
    });
    spikeMesh.instanceMatrix.needsUpdate = true;
    spikeMesh.visible = any;
  }

  const dirTo = new THREE.Vector3(), FRONT = new THREE.Vector3(0, 0, 1);

  return {
    veil(hex, alpha, time, { rise = 0.08, fall = 0.35 } = {}) {
      veilMesh.material.uniforms.uColor.value.set(hex); veilMesh.material.uniforms.uA.value = 0;
      Object.assign(veil, { t: 0, time, alpha, rise, fall });
      veilMesh.visible = true;
    },
    flash(hex, alpha, time) {
      if (still) return;
      flashMesh.material.uniforms.uColor.value.set(hex); flashMesh.material.uniforms.uA.value = 0;
      Object.assign(flash, { t: 0, time, alpha });
      flashMesh.visible = true;
    },
    lines(hex, alpha, time, at = null) {
      if (still) return;
      linesMesh.material.uniforms.uColor.value.set(hex); linesMesh.material.uniforms.uA.value = 0;
      Object.assign(lines, { t: 0, time, alpha, at });
      linesMesh.visible = true;
    },
    pillar(pos, hex, wide, high, time) { const it = pillars.take(hex, time); it.wide = wide; it.high = high; it.mesh.position.set(pos.x, pos.y - 0.2, pos.z); },
    shell(pos, hex, radius, time) { const it = shells.take(hex, time); it.radius = radius; it.mesh.position.set(pos.x, pos.y, pos.z); it.mesh.scale.setScalar(0.2); },
    arc(pos, hex, size, time, roll = wild(Math.PI)) {
      const it = arcs.take(hex, time);
      it.size = size;
      it.mesh.position.set(pos.x, pos.y, pos.z);
      if (view) it.mesh.quaternion.copy(view.quaternion);
      it.mesh.rotateZ(roll); it.mesh.rotateX(wild(0.5)); it.mesh.rotateY(wild(0.5));
    },
    beam(from, to, hex, wide, time, hold = 0) {
      const it = beams.take(hex, time);
      (it.dir ||= new THREE.Vector3()).set(to.x - from.x, to.y - from.y, to.z - from.z);
      it.long = it.dir.length() || 0.01; it.wide = wide; it.hold = hold;
      it.dir.normalize();
      it.mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    },
    boom(pos, dir, hex, radius, time) { const it = booms.take(hex, time); it.radius = radius; it.mesh.position.set(pos.x, pos.y, pos.z); it.mesh.quaternion.setFromUnitVectors(FRONT, dirTo.set(dir.x, dir.y, dir.z).normalize()); it.mesh.scale.setScalar(0.3); },
    wave(pos, hex, radius, time) { const it = waves.take(hex, time); it.radius = radius; it.mesh.position.set(pos.x, 0.07, pos.z); it.mesh.scale.setScalar(0.4); },
    bolt(from, to, hex, wide = 0.12, time = 0.35, core = 0xffffff, tie = null) {
      const b = bolts.find((x) => !x.on) || bolts[0];
      b.on = true; b.t = 0; b.next = 0; b.time = time; b.wide = wide; b.color.set(hex); b.core.set(core); b.tie = tie;
      b.from.set(from.x, from.y, from.z); b.to.set(to.x, to.y, to.z);
      bend(b);
      boltMesh.visible = true;
    },
    // From the middle outward, leaning away from it. The nearer the middle the lower, so they stand round it like a crown.
    spikes(pos, radius, n, high) {
      for (let i = 0; i < n; i++) {
        const s = spikes[nextSpike = (nextSpike + 1) % SPIKES], a = (i / n) * Math.PI * 2 + wild(0.25), k = 0.45 + 0.55 * Math.random();
        s.t = 0; s.late = k * 0.09; s.wide = (0.3 + 0.35 * Math.random()) * (0.6 + 0.35 * high); s.high = high * (0.4 + 0.5 * Math.random()) * k;
        s.x = pos.x + Math.cos(a) * radius * k; s.y = pos.y - 0.1; s.z = pos.z + Math.sin(a) * radius * k;
        s.q.setFromUnitVectors(UP, dirTo.set(Math.cos(a) * 0.55 * k, 1, Math.sin(a) * 0.55 * k).normalize());
      }
      spikeMesh.visible = true;
    },
    // A film begins: nothing of the fight stays in front of its lens.
    clearView() { pillars.clear(); shells.clear(); linesMesh.visible = flashMesh.visible = false; },
    update(dt, camera) {
      clock += dt;
      view = camera;
      drawScreen(dt, camera);
      pillars.update(dt); shells.update(dt); arcs.update(dt); beams.update(dt); booms.update(dt); waves.update(dt);
      drawBolts(dt, camera);
      drawSpikes(dt);
    },
    reset() {
      for (const p of [pillars, shells, arcs, beams, booms, waves]) p.clear();
      for (const m of [veilMesh, flashMesh, linesMesh, boltMesh, spikeMesh]) m.visible = false;
      for (const b of bolts) b.on = false;
      for (const s of spikes) s.t = -1;
    }
  };
}
