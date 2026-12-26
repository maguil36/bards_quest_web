// tempestFx.js: Tempest Tonic's look. Rain and wind streaks around her while the motif runs, and three afterimages
// on each dodge. The streaks are one LineSegments (one draw call) and the afterimages are a pool of three planes.
// Nothing is allocated per frame. It all hides as soon as the motif ends, and reset() clears it on restart.
import * as THREE from '../vendor/three.module.js';

const STREAKS = 90;          // rain streaks
const BOX = 14;              // m: the streaks fill a square this wide around her
const HEIGHT = 12;           // m: the streaks fill this much height above the floor
const FALL = 16;             // m/s the rain falls
const WIND = 4;              // m/s the wind pushes the rain sideways
const LENGTH = 0.9;          // m: a streak's length
const ENDING_FALL = 0.03;    // in the ending the drops hang almost still, so the fall is scaled down to this
const GHOSTS = 3;            // afterimages in the pool
const GHOST_LIFE = 0.35;     // s an afterimage lasts
const GHOST_GAP = 0.1;       // s between afterimages while she dodges
const COLOUR = 0xbfe6ff;

// Keeps v within span/2 of centre c, wrapping around.
function wrap(v, c, span) {
  const half = span / 2;
  const d = (((v - c + half) % span) + span) % span - half;
  return c + d;
}

export function createTempestFx(scene) {
  // Rain: each streak is a head (x, y, z) and a tail above it along the wind. Positions are world space.
  const sx = new Float32Array(STREAKS), sy = new Float32Array(STREAKS), sz = new Float32Array(STREAKS);
  for (let i = 0; i < STREAKS; i++) {
    sx[i] = (Math.random() - 0.5) * 2 * BOX;
    sy[i] = Math.random() * HEIGHT;
    sz[i] = (Math.random() - 0.5) * 2 * BOX;
  }
  const verts = new Float32Array(STREAKS * 2 * 3);
  const rainGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(verts, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', posAttr);
  const rainMat = new THREE.LineBasicMaterial({ color: COLOUR, transparent: true, opacity: 0.4, depthWrite: false, fog: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  // The tail sits up-wind, so a streak leans the way the rain goes.
  const norm = LENGTH / Math.hypot(WIND, FALL);
  const tailX = -WIND * norm, tailY = FALL * norm;

  // Afterimages: planes that face the camera, fading from the dodge start.
  const ghostGeo = new THREE.PlaneGeometry(0.9, 1.9).translate(0, 0.95, 0);
  const ghosts = [];
  for (let i = 0; i < GHOSTS; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(ghostGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 7;
    scene.add(mesh);
    ghosts.push({ mesh, mat, age: 0, active: false });
  }
  let nextGhost = 0;
  let ghostClock = 0;

  function hideGhosts() {
    for (const g of ghosts) { g.active = false; g.mesh.visible = false; }
    ghostClock = 0;
  }

  function spawnGhost(pos) {
    const g = ghosts[nextGhost];
    nextGhost = (nextGhost + 1) % GHOSTS;
    g.active = true;
    g.age = 0;
    g.mesh.position.set(pos.x, pos.y, pos.z);
    g.mesh.visible = true;
  }

  function updateRain(dt, p, ending) {
    const fall = ending ? ENDING_FALL : 1;
    const dy = FALL * fall * dt, dx = WIND * fall * dt;
    for (let i = 0; i < STREAKS; i++) {
      sy[i] -= dy;
      sx[i] += dx;
      sy[i] = ((sy[i] % HEIGHT) + HEIGHT) % HEIGHT;
      sx[i] = wrap(sx[i], p.x, BOX * 2);
      sz[i] = wrap(sz[i], p.z, BOX * 2);
      const k = i * 6;
      verts[k] = sx[i]; verts[k + 1] = sy[i]; verts[k + 2] = sz[i];
      verts[k + 3] = sx[i] + tailX; verts[k + 4] = sy[i] + tailY; verts[k + 5] = sz[i];
    }
    posAttr.needsUpdate = true;
  }

  function updateGhosts(dt) {
    for (const g of ghosts) {
      if (!g.active) continue;
      g.age += dt;
      if (g.age >= GHOST_LIFE) { g.active = false; g.mesh.visible = false; continue; }
      g.mat.opacity = 0.5 * (1 - g.age / GHOST_LIFE);
    }
  }

  // Called once per rendered frame. Shows the effect only while Tempest Tonic runs.
  function update(dt, world, camera) {
    const m = world.motif;
    const on = !!m && m.id === 'tempest-tonic';
    if (!on) {
      if (rain.visible) rain.visible = false;
      hideGhosts();
      return;
    }
    const p = world.player;
    const ending = !!m.ending;
    rain.visible = true;
    rainMat.opacity = ending ? 0.85 : 0.4;
    updateRain(dt, p.pos, ending);
    // She leaves an afterimage every GHOST_GAP while she dodges.
    if (p.state === 'dodge') {
      ghostClock -= dt;
      if (ghostClock <= 0) { spawnGhost(p.pos); ghostClock = GHOST_GAP; }
    } else {
      ghostClock = 0;
    }
    updateGhosts(dt);
    for (const g of ghosts) if (g.active) g.mesh.quaternion.copy(camera.quaternion);
  }

  function reset() {
    rain.visible = false;
    hideGhosts();
    nextGhost = 0;
  }

  return { update, reset };
}
