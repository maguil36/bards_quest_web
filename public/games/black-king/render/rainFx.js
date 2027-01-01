// rainFx.js: the rain out of her clouds (STORM.rain in data/visuals.js; the look is in render/rainLook.js, the clouds are
// stormFx.js's). Every drop leaves the underside of one cloud and falls straight down the world. Sizes as in real rain: many
// fine drops and a few big ones, and the bigger the faster. It falls by its weight against the air, so a streak grows longer
// on its way down. Where it lands a splash the size of a thumbnail comes up. The finest drops are a curtain from the cloud to
// the floor: it falls out of the cloud when the rain begins, the last of it falls away when it ends, and when the cloud moves
// it hangs behind.
// Interface: createRain(scene) gives { update(dt, world, clouds, { rate, share, flash, feetY, cam }), clear(), alive() }.
// clouds: arrays on, x, y, z, rad (radius), w (how much of it is there), age, life, nx (a number of its own). rate: 0 to 1, how hard it rains. share: how
// much of the storm is in the picture. flash: how bright lightning lights the drops. Nothing is allocated per frame.
import * as THREE from '../vendor/three.module.js';
import { STORM } from '../data/visuals.js';
import { groundAt } from '../sim/ground.js';
import { rainMaterial, curtainMaterial, waterUniforms, pictureOf } from './rainLook.js';

const RA = STORM.rain, G = 9.8, TAU = Math.PI * 2, FALL = 1.6;   // FALL: m, from a cloud to the floor on average
const LIFE = (Math.sqrt(RA.start * RA.start + 2 * G * FALL) - RA.start) / G;   // s a drop falls
const CURTAIN_FALL = 5.5, LEAN = 1.1;   // m/s the curtain falls; m its foot hangs behind at most
const M = new THREE.Matrix4(), ID = new THREE.Quaternion(), SC = new THREE.Vector3(), PV = new THREE.Vector3();

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// How fast a drop `d` mm wide falls in the end, m/s (Atlas and others, 1973).
const fastest = (d) => 9.65 - 10.3 * Math.exp(-0.6 * d);

export function createRain(scene) {
  const MAX = RA.count + RA.splashes;
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.PlaneGeometry(2, 2);
  geo.setAttribute('aDrop', attr);
  const uniforms = waterUniforms(), picture = pictureOf(uniforms);
  const mesh = new THREE.InstancedMesh(geo, rainMaterial(uniforms), MAX);
  mesh.name = 'rageRain';
  mesh.renderOrder = 4.46;   // after the clouds (stormFx.js) and every look of the world (worldFx.js): it shows them
  const CLOUDS = STORM.clouds.count;
  const hang = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const hangGeo = new THREE.PlaneGeometry(2, 2);
  hangGeo.setAttribute('aCurtain', hang);
  const curtain = new THREE.InstancedMesh(hangGeo, curtainMaterial(uniforms), CLOUDS);
  curtain.name = 'rageCurtain';
  curtain.renderOrder = 4.455;
  for (const m of [curtain, mesh]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.visible = false;
    m.onBeforeRender = picture.copy;
    scene.add(m);
  }

  // One slot per drop: where its lead is, where it began, where its floor is, its speed, its speed in the end, its width in mm,
  // a number of its own, and `open`: 1 when there is no floor near, so it fades instead of landing.
  const R = {}, S = {};
  for (const n of ['x', 'y', 'z', 'y0', 'end', 'v', 'top', 'mm', 'own', 'open']) R[n] = new Float64Array(RA.count);
  for (const n of ['x', 'y', 'z', 'age', 'size', 'own']) S[n] = new Float64Array(RA.splashes);
  const rOn = new Uint8Array(RA.count), sOn = new Uint8Array(RA.splashes), ripe = new Int8Array(64);
  // The curtains: where each cloud was a frame ago, how old it was, and how fast it goes over the floor.
  const was = { x: new Float64Array(CLOUDS), z: new Float64Array(CLOUDS), age: new Float64Array(CLOUDS).fill(1e9), vx: new Float64Array(CLOUDS), vz: new Float64Array(CLOUDS) };
  let carry = 0, nextSplash = 0;

  // Out of a ripe cloud (a share of its life from RA.ripe to 0.75, and not faint).
  function born(world, C, feetY) {
    const i = rOn.indexOf(0);
    if (i < 0) return false;
    let k = 0;
    for (let j = 0; j < C.on.length; j++) {
      if (!C.on[j]) continue;
      const u = C.age[j] / C.life[j];
      if (u >= RA.ripe && u <= 0.75 && C.w[j] > 0.3) ripe[k++] = j;
    }
    if (k === 0) return false;
    const j = ripe[(Math.random() * k) | 0], a = Math.random() * TAU, r = RA.under * C.rad[j] * Math.sqrt(Math.random());
    const x = C.x[j] + Math.cos(a) * r, z = C.z[j] + Math.sin(a) * r, floor = groundAt(world, x, z), open = floor < feetY - RA.below;
    rOn[i] = 1;
    R.x[i] = x; R.z[i] = z;
    R.y[i] = R.y0[i] = C.y[j] - 0.3 * C.rad[j];
    R.end[i] = open ? feetY - RA.below : floor;
    R.open[i] = open ? 1 : 0;
    // Each size is rarer than the one below it, evenly (Marshall and Palmer, 1948).
    R.mm[i] = Math.min(RA.mm[2], RA.mm[0] - RA.mm[1] * Math.log(1 - Math.random()));
    R.top[i] = fastest(R.mm[i]);
    R.v[i] = RA.start * (0.7 + 0.6 * Math.random());
    R.own[i] = Math.random();
    return true;
  }

  function splash(i) {
    const k = nextSplash;
    nextSplash = (nextSplash + 1) % RA.splashes;
    sOn[k] = 1;
    S.x[k] = R.x[i]; S.y[k] = R.end[i] + 0.006; S.z[k] = R.z[i];
    S.age[k] = 0; S.size[k] = RA.splash * (0.5 + R.mm[i] / RA.mm[2]); S.own[k] = Math.random();
  }

  function put(n, kind, a, own) {
    M.compose(PV, ID, SC);
    mesh.setMatrixAt(n, M);
    attr.array[n * 3] = kind; attr.array[n * 3 + 1] = a; attr.array[n * 3 + 2] = own;
  }

  function near(x, y, z, cam) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    return smooth(STORM.near[0], STORM.near[1], Math.sqrt(dx * dx + dy * dy + dz * dz));
  }

  const fallen = (s) => (s <= 0 ? 0 : RA.start * s + G / 2 * s * s);   // m a drop has fallen after s

  function hangCurtains(dt, world, C, rate, share, feetY, cam) {
    let n = 0;
    for (let j = 0; j < CLOUDS; j++) {
      if (!C.on[j]) { was.age[j] = 1e9; continue; }
      const x = C.x[j], z = C.z[j], fresh = C.age[j] < was.age[j], keep = Math.exp(-6 * dt);
      const vx = fresh ? 0 : (x - was.x[j]) / dt, vz = fresh ? 0 : (z - was.z[j]) / dt;
      was.vx[j] = fresh ? 0 : vx + (was.vx[j] - vx) * keep; was.vz[j] = fresh ? 0 : vz + (was.vz[j] - vz) * keep;
      was.x[j] = x; was.z[j] = z; was.age[j] = C.age[j];
      const begun = C.age[j] - RA.ripe * C.life[j], over = C.age[j] - 0.75 * C.life[j];
      if (rate <= 0 || begun <= 0) continue;
      const from = C.y[j] - 0.2 * C.rad[j], floor = Math.max(groundAt(world, x, z), feetY - RA.below);
      const high = from - fallen(over), low = Math.max(floor, from - fallen(begun)), half = (high - low) / 2;
      if (half <= 0.02) continue;
      let lx = -was.vx[j] * 2 * half / CURTAIN_FALL, lz = -was.vz[j] * 2 * half / CURTAIN_FALL;
      const l = Math.sqrt(lx * lx + lz * lz), most = l > LEAN ? LEAN / l : 1;
      lx *= most; lz *= most;
      const wide = RA.under * C.rad[j] * 1.15, drop = (from - low) / (from - floor || 1);
      // The matrix: half its width, its way up, and its middle.
      M.set(wide, -lx / 2, 0, x + lx * (drop - half / (from - floor || 1)), 0, half, 0, low + half, 0, -lz / 2, 1, z + lz * (drop - half / (from - floor || 1)), 0, 0, 0, 1);
      curtain.setMatrixAt(n, M);
      const a = hang.array, whole = over > 0 ? 1 : clamp01(C.w[j] * 1.6);
      a[n * 4] = Math.sqrt(rate) * share * whole * near(x, (low + high) / 2, z, cam); a[n * 4 + 1] = C.nx[j]; a[n * 4 + 2] = 2 * half; a[n * 4 + 3] = 2 * wide;
      n++;
    }
    curtain.count = n;
    curtain.visible = share > 0 && n > 0;
    if (n) { curtain.instanceMatrix.needsUpdate = true; hang.needsUpdate = true; }
  }

  return {
    update(dt, world, C, { rate, share, flash, feetY, cam }) {
      uniforms.uTime.value = (uniforms.uTime.value + dt) % 600;
      hangCurtains(dt, world, C, rate, share, feetY, cam);
      // With no ripe cloud nothing piles up for later.
      carry = rate > 0 ? carry + RA.count * rate / LIFE * dt : 0;
      while (carry >= 1 && born(world, C, feetY)) carry -= 1;
      carry = Math.min(carry, 1);

      let n = 0;
      for (let i = 0; i < RA.count; i++) {
        if (!rOn[i]) continue;
        const q = R.v[i] / R.top[i];
        R.v[i] += G * (1 - q * q) * dt;
        R.y[i] -= R.v[i] * dt;
        // The streak: from its lead to where it was RA.blur s ago. It begins at the cloud.
        const low = R.y[i], high = Math.min(R.y0[i], R.y[i] + R.v[i] * RA.blur), half = (high - low) / 2;
        if (R.y[i] <= R.end[i]) { rOn[i] = 0; if (!R.open[i]) splash(i); continue; }
        if (half <= 0) continue;
        let a = smooth(0, 0.2, R.y0[i] - R.y[i]) * share * near(R.x[i], low, R.z[i], cam);
        if (R.open[i]) a *= clamp01(R.y[i] - R.end[i]);
        PV.set(R.x[i], low + half, R.z[i]);
        SC.set(R.mm[i] * 0.0005 * RA.bold, half, 1);
        put(n++, -1, a, R.own[i]);
      }
      for (let k = 0; k < RA.splashes; k++) {
        if (!sOn[k]) continue;
        S.age[k] += dt;
        if (S.age[k] >= RA.splashTime) { sOn[k] = 0; continue; }
        PV.set(S.x[k], S.y[k], S.z[k]);
        SC.set(S.size[k], S.size[k], S.size[k]);
        put(n++, S.age[k] / RA.splashTime, share * near(S.x[k], S.y[k], S.z[k], cam), S.own[k]);
      }

      mesh.count = n;
      mesh.visible = share > 0 && n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; attr.needsUpdate = true; }
      uniforms.uFlash.value = flash < 0.01 ? 0 : flash;
    },
    clear() {
      rOn.fill(0); sOn.fill(0);
      was.age.fill(1e9);
      carry = 0;
      for (const m of [curtain, mesh]) { m.count = 0; m.visible = false; }
      uniforms.uFlash.value = 0;
    },
    // The drops in the air.
    alive() { let n = 0; for (let i = 0; i < rOn.length; i++) n += rOn[i]; return n; }
  };
}
