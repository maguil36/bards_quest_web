// stormFx.js: her Rage as a storm, in three steps (STORM in data/visuals.js). Once her damage factor passes STORM.clouds.from
// (x1.03, rageFactor in sim/rage.js) small clouds come out of her body, grow, drift out and up round her and come apart (the
// look is in render/stormLook.js). From STORM.rain.from (x2.03) it rains out of those clouds, straight down. From
// STORM.bolts.from (x3.03) lightning strikes her out of her clouds: a bolt starts in one cloud and ends on her side, and
// both ends go with their owners while it is there (epic.js draws it, with its tie). Only the cloud that fired is lit.
// The clouds go along with her and fall back a little when she runs (STORM.clouds.follow); the rain falls where it leaves
// them. Nothing of the storm is drawn with the camera too close (she aims) and nothing is drawn without Rage. With
// prefers-reduced-motion there are half the clouds, a third of the rain, and no lightning.
// Interface: createStormFx(scene, shared) gives { update(dt, world, camera, at, bones), reset(), alive() }. `at`: where her feet
// are drawn (else her place in the sim). bones: her drawn bones, which lightning strikes (else a height up her side). Typed arrays hold the state and scratch objects are reused: nothing is allocated per frame.
import * as THREE from '../vendor/three.module.js';
import { TUNING } from '../data/tuning.js';
import { STORM, SKY } from '../data/visuals.js';
import { rageFactor } from '../sim/rage.js';
import { cloudMaterial } from './stormLook.js';
import { createRain } from './rainFx.js';

const CL = STORM.clouds, BO = STORM.bolts;
const TAU = Math.PI * 2;
const CLOUD_LIFE = (CL.life[0] + CL.life[1]) / 2;
const JUMP2 = 6 * 6;                     // she moved more than 6 m between two frames: a respawn, the storm is dropped
const FLASH_DECAY = 9;                   // 1/s: how fast a bolt's light fades from the cloud it lit
const STRUCK = ['head', 'chest', 'chest', 'hips', 'upperArm.L', 'upperArm.R'];   // where on her, one by chance
const BOLT_A = new THREE.Vector3(), BOLT_B = new THREE.Vector3(), HIT = new THREE.Vector3();
const M = new THREE.Matrix4(), ID = new THREE.Quaternion(), SC = new THREE.Vector3(), PV = new THREE.Vector3();
const PICK = new Int32Array(CL.count), SX = new Float64Array(CL.count), SY = new Float64Array(CL.count), SZ = new Float64Array(CL.count);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ramp = (d, from) => clamp01((d - from[0]) / (from[1] - from[0]));   // 0 at from[0], 1 at from[1]
const countOn = (on) => { let n = 0; for (let i = 0; i < on.length; i++) if (on[i]) n++; return n; };
const nearLens = (dx, dy, dz) => smooth(STORM.near[0], STORM.near[1], Math.sqrt(dx * dx + dy * dy + dz * dz));

export function createStormFx(scene, shared) {
  const epic = shared && shared.epic;
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The clouds: one instanced plane each. aCloud: where it reads the noise (x, y), how far it has come apart (z) and how much
  // of it is there (w).
  const cloudAttr = new THREE.InstancedBufferAttribute(new Float32Array(CL.count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const cloudGeo = new THREE.PlaneGeometry(2, 2);
  cloudGeo.setAttribute('aCloud', cloudAttr);
  // aLit: how bright the bolt that lit each cloud still is (1 when it fires, then fading).
  const litAttr = new THREE.InstancedBufferAttribute(new Float32Array(CL.count), 1).setUsage(THREE.DynamicDrawUsage);
  cloudGeo.setAttribute('aLit', litAttr);
  const cloudMat = cloudMaterial(SKY.sunDir);
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, CL.count);
  clouds.name = 'rageClouds';
  clouds.renderOrder = 4.45;
  clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  clouds.frustumCulled = false; clouds.count = 0; clouds.visible = false;
  scene.add(clouds);
  const rain = createRain(scene);

  // State, one slot per cloud. on: 1 while it lives. gen: counts the clouds the slot has had, so a bolt knows its cloud is gone.
  // lit: how bright the bolt that struck from it still is.
  const C = { on: new Uint8Array(CL.count), gen: new Uint32Array(CL.count) };
  for (const n of ['age', 'life', 'size', 'spd', 'rise', 'spin', 'x', 'y', 'z', 'ox', 'oy', 'oz', 'ax', 'ay', 'az', 'nx', 'ny', 'rad', 'zz', 'w', 'dist', 'lit']) C[n] = new Float64Array(CL.count);
  const cOn = C.on, order = new Int8Array(CL.count);

  // The bolts in the air. Each one has a slot with its own tie (epic.js calls it every frame while the bolt is on): the start
  // stays at its cloud's middle plus what it was at the strike, and the end at the bone it struck (or her feet) plus what it was.
  // A slot whose cloud is gone keeps its start where it was last. on: false after a reset, when the bolt stays where it is. Enough of them for the bolts in the air at the smallest gap.
  let nextSlot = 0;
  const slots = Array.from({ length: Math.max(6, Math.ceil(BO.life / Math.min(BO.gap[0], BO.gap[1]) * 2)) }, () => {
    const s = { cloud: -1, gen: 0, on: false, bone: null, rel: new Float64Array(3), tgt: new Float64Array(3), tie: null };
    s.tie = (from, to) => tieBolt(s, from, to);
    return s;
  });

  // Set each frame: her up (u), two directions across it (s, f), her feet, how far the clouds go along with her, her middle (1 m up) and the camera.
  let ux = 0, uy = 1, uz = 0, sx = 1, sy = 0, sz = 0, fx = 0, fy = 0, fz = 1;
  let feetX = 0, feetY = 0, feetZ = 0, goX = 0, goY = 0, goZ = 0;
  let midX = 0, midY = 0, midZ = 0, camX = 0, camY = 0, camZ = 0, kx = 0, ky = 0, kz = 1, camDist = 1;
  let turned = Math.random() * TAU;   // where round her the last cloud came out: the next comes out about 140 degrees on, so they spread
  let body = null;   // her drawn bones this frame
  let nextCloud = 0, nextBolt = 0, have = false, lastX = 0, lastY = 0, lastZ = 0;

  // Up, and two directions across it: s from the X or the Y axis, whichever is less close to up; f = up x s.
  function setUp(up) {
    const l = Math.sqrt(up.x * up.x + up.y * up.y + up.z * up.z) || 1;
    ux = up.x / l; uy = up.y / l; uz = up.z / l;
    if (Math.abs(ux) < 0.9) { sx = 0; sy = uz; sz = -uy; } else { sx = -uz; sy = 0; sz = ux; }
    const sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
    sx /= sl; sy /= sl; sz /= sl;
    fx = uy * sz - uz * sy; fy = uz * sx - ux * sz; fz = ux * sy - uy * sx;
  }

  // A cloud comes out of her body: from a point inside it, across up, at a height up its side. c: the strength (0 to 1).
  function bornCloud(c) {
    const i = cOn.indexOf(0);
    if (i < 0) return false;
    cOn[i] = 1;
    C.gen[i]++;
    C.lit[i] = 0;
    const a = turned += 2.4 + 0.5 * (Math.random() - 0.5), ca = Math.cos(a), sa = Math.sin(a);
    const ox = sx * ca + fx * sa, oy = sy * ca + fy * sa, oz = sz * ca + fz * sa;
    const h = lerp(CL.at[0], CL.at[1], Math.random());
    C.x[i] = feetX + ux * h + ox * CL.radius; C.y[i] = feetY + uy * h + oy * CL.radius; C.z[i] = feetZ + uz * h + oz * CL.radius;
    C.ox[i] = ox; C.oy[i] = oy; C.oz[i] = oz;
    C.ax[i] = ux; C.ay[i] = uy; C.az[i] = uz;
    C.nx[i] = Math.random(); C.ny[i] = Math.random();
    C.age[i] = 0;
    C.life[i] = lerp(CL.life[0], CL.life[1], Math.random());
    C.size[i] = lerp(CL.size[0], CL.size[1], Math.random()) * (0.7 + 0.3 * c);   // a little smaller at little Rage
    C.spd[i] = lerp(CL.out[0], CL.out[1], Math.random());
    C.rise[i] = lerp(CL.rise[0], CL.rise[1], Math.random());
    C.spin[i] = CL.swirl * (2 * Math.random() - 1);
    return true;
  }

  // A cloud comes out of her body, drifts out and up, and comes apart; the clouds are packed farthest first (a see-through
  // one is drawn over the ones behind it). share: how much of the storm is in the picture.
  function moveClouds(dt, share) {
    let n = 0;
    for (let i = 0; i < CL.count; i++) {
      if (!cOn[i]) continue;
      C.age[i] += dt;
      const u = C.age[i] / C.life[i];
      if (u >= 1) { cOn[i] = 0; continue; }
      C.lit[i] *= Math.exp(-dt * FLASH_DECAY);
      const ax = C.ax[i], ay = C.ay[i], az = C.az[i];
      // The outward way turns round up. A turn about up keeps it across up, and it stays unit length.
      const spin = C.spin[i] * dt, cs = Math.cos(spin), sn = Math.sin(spin);
      const ox0 = C.ox[i], oy0 = C.oy[i], oz0 = C.oz[i];
      const wx = ay * oz0 - az * oy0, wy = az * ox0 - ax * oz0, wz = ax * oy0 - ay * ox0;
      const ox = ox0 * cs + wx * sn, oy = oy0 * cs + wy * sn, oz = oz0 * cs + wz * sn;
      C.ox[i] = ox; C.oy[i] = oy; C.oz[i] = oz;
      // Drifts out and up, and goes most of the way along with her.
      const sp = C.spd[i], rs = C.rise[i];
      C.x[i] += (ox * sp + ax * rs) * dt + goX;
      C.y[i] += (oy * sp + ay * rs) * dt + goY;
      C.z[i] += (oz * sp + az * rs) * dt + goZ;
      const x = C.x[i], y = C.y[i], z = C.z[i];
      // Size: starts small in her body and grows as it goes out. Its look: it comes apart, and it is there in and out.
      C.rad[i] = C.size[i] * (0.35 + 0.65 * smooth(0, 0.4, u));
      C.zz[i] = smooth(0.6, 1, u);
      let w = smooth(0, 0.12, u) * (1 - smooth(0.8, 1, u));
      // Fainter near the lens, with the camera near her, and thinner where it is between her and the camera.
      const dcx = x - camX, dcy = y - camY, dcz = z - camZ;
      w *= nearLens(dcx, dcy, dcz) * share;
      const ex = x - midX, ey = y - midY, ez = z - midZ, el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
      const s = clamp01((ex * kx + ey * ky + ez * kz) / el);
      w *= 1 - STORM.front * s;
      if (s > 0) {
        // Its distance from the line from the camera to her: the cross product of (cloud - camera) and (her - camera).
        const px = dcy * (midZ - camZ) - dcz * (midY - camY), py = dcz * (midX - camX) - dcx * (midZ - camZ), pz = dcx * (midY - camY) - dcy * (midX - camX);
        if (Math.sqrt(px * px + py * py + pz * pz) / camDist < 0.45) w *= 0.5;
      }
      C.w[i] = clamp01(w);
      C.dist[i] = dcx * dcx + dcy * dcy + dcz * dcz;
      order[n++] = i;
    }
    // Insertion sort, farthest from the camera first.
    for (let k = 1; k < n; k++) {
      const s = order[k], ds = C.dist[s];
      let j = k - 1;
      while (j >= 0 && C.dist[order[j]] < ds) { order[j + 1] = order[j]; j--; }
      order[j + 1] = s;
    }
    const ca = cloudAttr.array;
    for (let k = 0; k < n; k++) {
      const i = order[k];
      PV.set(C.x[i], C.y[i], C.z[i]);
      SC.set(C.rad[i], C.rad[i], C.rad[i]);
      M.compose(PV, ID, SC);
      clouds.setMatrixAt(k, M);
      ca[k * 4] = C.nx[i]; ca[k * 4 + 1] = C.ny[i]; ca[k * 4 + 2] = C.zz[i]; ca[k * 4 + 3] = C.w[i];
    }
    return n;
  }

  // Where cloud i would strike her: 0.08 m out from HIT (the middle of what is struck) toward the cloud, across up, with up to
  // 0.05 m more at random. Written into SX, SY, SZ at i.
  function strikePoint(i) {
    const vx = C.x[i] - feetX, vy = C.y[i] - feetY, vz = C.z[i] - feetZ, vu = vx * ux + vy * uy + vz * uz;
    let ax = vx - ux * vu, ay = vy - uy * vu, az = vz - uz * vu, al = Math.sqrt(ax * ax + ay * ay + az * az);
    if (al < 1e-6) { ax = sx; ay = sy; az = sz; al = 1; }   // the cloud is right over her: any way across
    ax /= al; ay /= al; az /= al;
    const bx = uy * az - uz * ay, by = uz * ax - ux * az, bz = ux * ay - uy * ax;   // across up, at right angles to a
    const r = 0.05 * Math.sqrt(Math.random()), th = Math.random() * TAU, ca = 0.08 + r * Math.cos(th), cb = r * Math.sin(th);
    const lift = (Math.random() * 2 - 1) * 0.05;
    SX[i] = HIT.x + ux * lift + ax * ca + bx * cb;
    SY[i] = HIT.y + uy * lift + ay * ca + by * cb;
    SZ[i] = HIT.z + uz * lift + az * ca + bz * cb;
  }

  // A bolt's ends: the start where its cloud is (as it was at the strike), the end on her. A slot whose cloud is gone keeps its start.
  function tieBolt(s, from, to) {
    if (!s.on) return;
    if (s.bone) s.bone.getWorldPosition(to); else to.set(feetX, feetY, feetZ);
    to.x += s.tgt[0]; to.y += s.tgt[1]; to.z += s.tgt[2];
    const i = s.cloud;
    if (i >= 0 && cOn[i] && C.gen[i] === s.gen) from.set(C.x[i] + s.rel[0], C.y[i] + s.rel[1], C.z[i] + s.rel[2]);
  }

  // One bolt from a living cloud to her, the strength b (0 to 1). The cloud must be 0.12 to 0.85 of its life, weigh over 0.25,
  // and have its middle at least BO.least from the point it strikes. Returns false when none does.
  function fireBolt(b) {
    const bone = body && body[STRUCK[Math.floor(Math.random() * STRUCK.length)]] || null;
    const h = bone ? 0 : lerp(BO.at[0], BO.at[1], Math.random());
    if (bone) bone.getWorldPosition(HIT); else HIT.set(feetX + ux * h, feetY + uy * h, feetZ + uz * h);
    let n = 0;
    for (let i = 0; i < CL.count; i++) {
      if (!cOn[i] || C.w[i] <= 0.25) continue;
      const share = C.age[i] / C.life[i];
      if (share < 0.12 || share > 0.85) continue;
      strikePoint(i);
      const dx = C.x[i] - SX[i], dy = C.y[i] - SY[i], dz = C.z[i] - SZ[i];
      if (dx * dx + dy * dy + dz * dz < BO.least * BO.least) continue;
      PICK[n++] = i;
    }
    if (n === 0) return false;
    const i = PICK[Math.floor(Math.random() * n)], s = slots[nextSlot];
    nextSlot = (nextSlot + 1) % slots.length;
    s.cloud = i; s.gen = C.gen[i]; s.bone = bone; s.on = true;
    // The start: 0.4 of the cloud's radius from its middle toward the point, and up to 0.25 of its radius more at random.
    const ex = SX[i] - C.x[i], ey = SY[i] - C.y[i], ez = SZ[i] - C.z[i], el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1, rad = C.rad[i];
    let qx, qy, qz;
    do { qx = 2 * Math.random() - 1; qy = 2 * Math.random() - 1; qz = 2 * Math.random() - 1; } while (qx * qx + qy * qy + qz * qz > 1);
    const sr = 0.4 * rad / el, jr = 0.25 * rad;
    s.rel[0] = ex * sr + qx * jr; s.rel[1] = ey * sr + qy * jr; s.rel[2] = ez * sr + qz * jr;
    s.tgt[0] = SX[i] - (bone ? HIT.x : feetX); s.tgt[1] = SY[i] - (bone ? HIT.y : feetY); s.tgt[2] = SZ[i] - (bone ? HIT.z : feetZ);
    C.lit[i] = 1;
    s.tie(BOLT_A, BOLT_B);
    epic.bolt(BOLT_A, BOLT_B, BO.hex, lerp(BO.wide[0], BO.wide[1], b), BO.life, 0xffffff, s.tie);
    return true;
  }

  // Lightning from `from` onward. Not with the camera too close, nor while she is staged, in Rage Mode or dead. If no cloud can
  // strike yet, it tries again after 0.1 s.
  function bolts(dt, p, d, share) {
    const b = ramp(d, BO.from);
    if (!epic || still || b <= 0 || share <= 0 || p.staged || p.rageMode || p.state === 'dead') return;
    nextBolt -= dt;
    if (nextBolt > 0) return;
    nextBolt = lerp(BO.gap[0], BO.gap[1], b) * (0.6 + 0.8 * Math.random());
    const m = lerp(BO.many[0], BO.many[1], b), whole = Math.floor(m);
    const n = whole + (Math.random() < m - whole ? 1 : 0);   // 1.6 is one or two, by chance
    for (let j = 0; j < n; j++) {
      if (!fireBolt(b)) { if (j === 0) nextBolt = 0.1; break; }
    }
  }

  function clear() {
    cOn.fill(0);
    C.lit.fill(0);
    clouds.count = 0; clouds.visible = false;
    rain.clear();
    for (const s of slots) { s.on = false; s.bone = null; }
    nextBolt = 0; nextCloud = 0;
  }

  // One frame. Paused or in a hit-stop (dt 0): nothing moves and nothing is born.
  function update(dt, world, camera, at, bones) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    const p = world.player;
    const P = at || p.pos;
    body = bones || null;
    if (have && (P.x - lastX) ** 2 + (P.y - lastY) ** 2 + (P.z - lastZ) ** 2 > JUMP2) reset();
    const go = have ? CL.follow : 0;
    goX = (P.x - lastX) * go; goY = (P.y - lastY) * go; goZ = (P.z - lastZ) * go;
    have = true; lastX = P.x; lastY = P.y; lastZ = P.z;
    feetX = P.x; feetY = P.y; feetZ = P.z;
    setUp(p.up);
    midX = feetX + ux; midY = feetY + uy; midZ = feetZ + uz;
    const cam = camera.position;
    camX = cam.x; camY = cam.y; camZ = cam.z;
    const cdx = camX - midX, cdy = camY - midY, cdz = camZ - midZ;
    camDist = Math.sqrt(cdx * cdx + cdy * cdy + cdz * cdz) || 1;
    kx = cdx / camDist; ky = cdy / camDist; kz = cdz / camDist;
    const share = smooth(STORM.close[0], STORM.close[1], camDist);   // none nearer than close[0], all of it from close[1]

    // The strength: the damage factor. Dead, or with no Rage, it is 1: nothing.
    const dead = p.state === 'dead';
    const d = dead || !(p.rage > 0) ? 1 : rageFactor(p, TUNING.rage.damageMax);
    // Fewer clouds and rain where they would hide something: a quarter in blade mode (what she cuts), half in a film, and
    // all of it in any other motif.
    const m = world.motif, thin = !m ? 1 : m.data && m.data.blade ? 0.25 : m.film ? 0.5 : 1;

    const c = ramp(d, CL.from);
    const cTarget = c > 0 ? Math.ceil(CL.count * c * (still ? 0.5 : 1) * thin) : 0;
    // One after another, so they are never all at the same age: the next comes when it is time and there are too few.
    let aliveC = 0;
    for (let i = 0; i < CL.count; i++) {
      if (cOn[i] && C.age[i] + dt >= C.life[i]) cOn[i] = 0;
      aliveC += cOn[i];
    }
    nextCloud -= dt;
    if (aliveC < cTarget && nextCloud <= 0 && bornCloud(c)) nextCloud = 0.8 * CLOUD_LIFE / cTarget;

    const nC = moveClouds(dt, share);
    bolts(dt, p, d, share);   // a cloud that fires is lit to 1 before it is packed below
    let flash = 0;            // the brightest light of all the clouds: what the rain is lit by
    for (let k = 0; k < nC; k++) { const l = C.lit[order[k]]; litAttr.array[k] = l; flash = Math.max(flash, l); }
    rain.update(dt, world, C, { rate: ramp(d, STORM.rain.from) * (still ? 1 / 3 : 1) * thin, share, flash: still ? 0 : flash, feetY, cam });

    clouds.count = nC;
    clouds.visible = share > 0 && nC > 0;
    if (nC) { clouds.instanceMatrix.needsUpdate = true; cloudAttr.needsUpdate = true; litAttr.needsUpdate = true; }
    const cu = cloudMat.uniforms;
    cu.uTime.value = (cu.uTime.value + dt) % 2000;   // every drift of the noise (stormLook.js) is back at its start then
  }

  function reset() {
    clear();
    have = false;
  }

  function alive() {
    return countOn(cOn) + rain.alive();
  }

  return { update, reset, alive };
}
