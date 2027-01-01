// ribbon.js: a tapering comic ribbon that follows a pair of moving points (a blade's base and tip).
// Samples are kept for `life` seconds of world time, so the ribbon freezes with hit-stop and pause.
// Catmull-Rom subdivision keeps fast swings smooth. Buffers are fixed: nothing is allocated per frame.
import * as THREE from '../vendor/three.module.js';

const MAX_SAMPLES = 24;
const SUB = 3;
const MAX_SECTIONS = (MAX_SAMPLES - 1) * SUB + 1;
const TELEPORT = 4; // metres between two samples: the hand jumped, so the trail restarts
const WHITE = new THREE.Color(1, 1, 1);

// Catmull-Rom between p1 and p2 at u (0..1), one component.
function cr(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

export function createRibbon(scene) {
  const pos = new Float32Array(MAX_SECTIONS * 2 * 3);
  const col = new Float32Array(MAX_SECTIONS * 2 * 4);
  const idx = new Uint16Array((MAX_SECTIONS - 1) * 6);
  const sT = new Float64Array(MAX_SAMPLES);
  const sB = new Float64Array(MAX_SAMPLES * 3);
  const sP = new Float64Array(MAX_SAMPLES * 3);
  const secT = new Float64Array(MAX_SECTIONS);
  const secB = new Float64Array(MAX_SECTIONS * 3);
  const secP = new Float64Array(MAX_SECTIONS * 3);
  let n = 0;
  let lastT = -1;
  let color = new THREE.Color(0xffffff);
  let crackUntil = -1; // whip: the tip flashes white until this world time

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 4);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  scene.add(mesh);

  const tmpC = new THREE.Color();

  function clear() {
    n = 0; lastT = -1;
    mesh.visible = false;
    geo.setDrawRange(0, 0);
  }

  // Adds one sample at world time `t`. Samples closer in time than the last one are skipped.
  function push(t, b, p) {
    if (t <= lastT) return false;
    if (n > 0 && Math.hypot(b.x - sB[(n - 1) * 3], b.y - sB[(n - 1) * 3 + 1], b.z - sB[(n - 1) * 3 + 2]) > TELEPORT) clear();
    if (n === MAX_SAMPLES) {
      sT.copyWithin(0, 1); sB.copyWithin(0, 3); sP.copyWithin(0, 3);
      n--;
    }
    sT[n] = t;
    sB[n * 3] = b.x; sB[n * 3 + 1] = b.y; sB[n * 3 + 2] = b.z;
    sP[n * 3] = p.x; sP[n * 3 + 1] = p.y; sP[n * 3 + 2] = p.z;
    n++;
    lastT = t;
    return true;
  }

  // Drops samples older than `life`, then rebuilds the mesh for world time `now`.
  function draw(now, { life, hex, steps, hot, taper, crack = false }) {
    color.setHex(hex);
    while (n > 0 && sT[0] < now - life) {
      sT.copyWithin(0, 1); sB.copyWithin(0, 3); sP.copyWithin(0, 3);
      n--;
    }
    if (n < 2) { mesh.visible = false; geo.setDrawRange(0, 0); return; }
    // Catmull-Rom sections between samples, plus the newest sample itself.
    let m = 0;
    for (let i = 0; i < n - 1; i++) {
      const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(n - 1, i + 2);
      for (let k = 0; k < SUB; k++) {
        const u = k / SUB;
        for (let c = 0; c < 3; c++) {
          secB[m * 3 + c] = cr(sB[i0 * 3 + c], sB[i * 3 + c], sB[i2 * 3 + c], sB[i3 * 3 + c], u);
          secP[m * 3 + c] = cr(sP[i0 * 3 + c], sP[i * 3 + c], sP[i2 * 3 + c], sP[i3 * 3 + c], u);
        }
        secT[m] = sT[i] + (sT[i2] - sT[i]) * u;
        m++;
      }
    }
    for (let c = 0; c < 3; c++) { secB[m * 3 + c] = sB[(n - 1) * 3 + c]; secP[m * 3 + c] = sP[(n - 1) * 3 + c]; }
    secT[m] = sT[n - 1];
    m++;

    const crackOn = crack && now < crackUntil;
    let v = 0, q = 0;
    for (let j = 0; j < m; j++) {
      const a = Math.min(1, Math.max(0, (now - secT[j]) / life)); // 0 newest, 1 oldest
      // Two-step alpha: solid, then a lighter band, then gone. No blur.
      const alpha = a < 0.4 ? steps[0] : a < 0.7 ? steps[1] : steps[2];
      // Taper: the base edge pulls in toward the tip as the swing ages.
      const pull = taper * Math.pow(a, 1.2);
      for (let c = 0; c < 3; c++) {
        const bc = secB[j * 3 + c], pc = secP[j * 3 + c];
        pos[v * 3 + c] = bc + (pc - bc) * pull;
      }
      // Base vertex: weapon colour. Tip vertex: the leading edge, hot white when new.
      const lead = crackOn ? 1 : hot * Math.pow(1 - a, 3);
      tmpC.copy(color).lerp(WHITE, lead);
      for (let c = 0; c < 3; c++) pos[(v + 1) * 3 + c] = secP[j * 3 + c];
      // The inner edge thins out to nothing, so the swing never walls off what it hits.
      col[v * 4] = color.r * 0.9;
      col[v * 4 + 1] = color.g * 0.9;
      col[v * 4 + 2] = color.b * 0.9;
      col[v * 4 + 3] = alpha * 0.08;
      col[(v + 1) * 4] = tmpC.r;
      col[(v + 1) * 4 + 1] = tmpC.g;
      col[(v + 1) * 4 + 2] = tmpC.b;
      col[(v + 1) * 4 + 3] = alpha;
      if (j < m - 1) {
        const a0 = v, b0 = v + 1, c0 = v + 2, d0 = v + 3;
        idx[q++] = a0; idx[q++] = c0; idx[q++] = b0;
        idx[q++] = b0; idx[q++] = c0; idx[q++] = d0;
      }
      v += 2;
    }
    posAttr.needsUpdate = true; colAttr.needsUpdate = true;
    geo.index.needsUpdate = true;
    geo.setDrawRange(0, q);
    mesh.visible = true;
  }

  return {
    mesh, push, draw, clear,
    flashWhip(until) { crackUntil = until; },
    get count() { return n; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); }
  };
}
