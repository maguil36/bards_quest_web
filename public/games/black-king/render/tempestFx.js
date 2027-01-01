// tempestFx.js: Tempest Tonic's look, and the blue afterimages her dodges leave in the motif. Rain and wind
// streaks around her while the motif runs, and afterimages behind her also when she only runs. Lightning: it opens the
// storm, strikes whoever she slips past, and in the finale it walks round her. In the ending time stops: a bubble runs out
// from her, the drops hang in the air, and bolts jump off her. The streaks are one LineSegments (one draw call) and the
// afterimages are a pool of copies of her pose. Nothing is allocated per frame. The rain hides as soon as the motif ends,
// the afterimages fade, and reset() clears it on restart. `shared`: the pools of effects.js, with `epic` (epic.js).
import * as THREE from '../vendor/three.module.js';

const STREAKS = 170;         // rain streaks
const BOX = 14;              // m: the streaks fill a square this wide around her
const HEIGHT = 12;           // m: the streaks fill this much height above the floor
const FALL = 16;             // m/s the rain falls
const WIND = 4;              // m/s the wind pushes the rain sideways
const LENGTH = 0.9;          // m: a streak's length
const ENDING_FALL = 0.03;    // in the ending the drops hang almost still, so the fall is scaled down to this
const GHOSTS = 6;            // afterimages in the pool
const GHOST_LIFE = 0.42;     // s an afterimage lasts
const GHOST_GAP = 0.07;      // s between afterimages while she dodges
const GHOST_RUN = 0.16;      // the same while she only runs
const STORM = 0x7db8ff, WHITE = 0xffffff, NIGHT = 0x06122e;
const STRIKE_GAP = [0.55, 0.3];   // s between two bolts round her in the finale, and off her in the ending
const COLOUR = 0xbfe6ff;
const GHOST_COLOUR = 0x2f5bff;   // strong blue: it reads on the pale floor

// Keeps v within span/2 of centre c, wrapping around.
function wrap(v, c, span) {
  const half = span / 2;
  const d = (((v - c + half) % span) + span) % span - half;
  return c + d;
}

export function createTempestFx(scene, shared) {
  const epic = shared && shared.epic;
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

  // Afterimages: her own body, held in the pose it had. Each ghost shares her geometry and has its own copy of the
  // bone matrices, which never updates by itself.
  const ghosts = [];
  for (let i = 0; i < GHOSTS; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: GHOST_COLOUR, transparent: true, opacity: 0, depthWrite: false, fog: false });
    ghosts.push({ mesh: null, src: null, mat, age: 0, active: false });
  }
  let nextGhost = 0;
  let ghostClock = 0, strikeClock = 0;

  function hideGhosts() {
    for (const g of ghosts) { g.active = false; if (g.mesh) g.mesh.visible = false; }
    ghostClock = 0;
  }

  // Her skinned body: the first skinned mesh under her visual that is not an outline.
  function bodyOf(actors) {
    const vis = actors && actors.visual ? actors.visual('player') : null;
    let body = null;
    if (vis) vis.root.traverse((o) => { if (!body && o.isSkinnedMesh && !o.userData.outline && o.skeleton) body = o; });
    return body;
  }

  function spawnGhost(actors) {
    const src = bodyOf(actors);
    if (!src || !src.skeleton.boneTexture) return;   // not drawn yet
    const g = ghosts[nextGhost];
    nextGhost = (nextGhost + 1) % GHOSTS;
    if (g.src !== src) {
      if (g.mesh) { scene.remove(g.mesh); g.mesh.skeleton.dispose(); }
      const skeleton = new THREE.Skeleton(src.skeleton.bones, src.skeleton.boneInverses);
      skeleton.computeBoneTexture();
      skeleton.update = () => {};
      g.mesh = new THREE.SkinnedMesh(src.geometry, g.mat);
      g.mesh.bind(skeleton, src.bindMatrix);
      g.mesh.matrixAutoUpdate = false;
      g.mesh.frustumCulled = false;
      g.mesh.renderOrder = 7;
      scene.add(g.mesh);
      g.src = src;
    }
    g.mesh.skeleton.boneMatrices.set(src.skeleton.boneMatrices);
    g.mesh.skeleton.boneTexture.needsUpdate = true;
    g.mesh.matrix.copy(src.matrixWorld);
    g.mesh.matrixWorldNeedsUpdate = true;
    g.active = true;
    g.age = 0;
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
      g.mat.opacity = 0.55 * (1 - g.age / GHOST_LIFE);
    }
  }

  const around = (p, r) => { const a = Math.random() * Math.PI * 2; return { x: p.x + Math.cos(a) * r, y: p.y, z: p.z + Math.sin(a) * r }; };
  // A bolt out of the sky, and what it does to the floor.
  function strike(at, wide = 0.2, time = 0.4) {
    epic.bolt({ x: at.x + (Math.random() - 0.5) * 7, y: at.y + 24, z: at.z + (Math.random() - 0.5) * 7 }, at, STORM, wide, time);
    epic.wave(at, STORM, 4, 0.4);
    shared.star({ x: at.x, y: at.y + 0.3, z: at.z }, WHITE, 1.8, { time: 0.18 });
    for (let i = 0; i < 12; i++) shared.spark(at.x, at.y + 0.2, at.z, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.5, i % 2 ? STORM : WHITE);
  }

  function handle(events, world) {
    const p = world.player.pos;
    for (const e of events) {
      if (e.type === 'motifStart' && e.id === 'tempest-tonic') for (let i = 0; i < 5; i++) strike(around(p, 3 + i * 0.8), 0.24, 0.35 + i * 0.09);
      if (!world.motif || world.motif.id !== 'tempest-tonic') continue;
      if (e.type === 'dodge') {
        const foe = world.enemies.find((x) => x.id === e.enemyId || x.id === e.sourceId);
        strike(foe && foe.state !== 'dead' ? foe.pos : around(p, 2.5));
        epic.shell({ x: p.x, y: p.y + 1, z: p.z }, STORM, 2.4, 0.35);
        epic.lines(WHITE, 0.45, 0.3, { x: p.x, y: p.y + 1, z: p.z });
      } else if (e.type === 'motifEnding') {
        const chest = { x: p.x, y: p.y + 1, z: p.z };
        epic.veil(NIGHT, 0.6, 1.6, { rise: 0.05, fall: 1.1 });
        epic.shell(chest, WHITE, 26, 1.1); epic.shell(chest, STORM, 14, 0.8);
        epic.wave(p, WHITE, 18, 0.7); epic.wave(p, STORM, 32, 1.2);
        epic.pillar(p, STORM, 2.2, 60, 1);
        epic.lines(STORM, 0.8, 0.8, chest);
        for (let i = 0; i < 6; i++) strike(around(p, 4 + i * 1.3), 0.3, 0.45 + i * 0.12);
      }
    }
  }

  // Called once per rendered frame. Afterimages belong to the motif: outside it none are made, and those still there when
  // it ends fade.
  function update(dt, world, actors) {
    const m = world.motif;
    const on = !!m && m.id === 'tempest-tonic';
    if (!on) {
      if (rain.visible) rain.visible = false;
      ghostClock = 0;
      updateGhosts(dt);
      return;
    }
    const p = world.player;
    const ending = !!m.ending;
    rain.visible = true;
    rainMat.opacity = ending ? 0.85 : 0.4;
    updateRain(dt, p.pos, ending);
    // She leaves afterimages: thick while she dodges and all through the ending, thinner when she only runs.
    const quick = p.state === 'dodge' || ending, moving = quick || p.vel.x * p.vel.x + p.vel.z * p.vel.z > 9;
    ghostClock = moving ? ghostClock - dt : 0;
    if (moving && ghostClock <= 0) { spawnGhost(actors); ghostClock = quick ? GHOST_GAP : GHOST_RUN; }
    // Lightning by itself: round her in the finale, off her body in the ending.
    if (epic && (m.armed || ending)) {
      strikeClock -= dt;
      if (strikeClock <= 0) {
        strikeClock = STRIKE_GAP[ending ? 1 : 0] * (0.6 + 0.8 * Math.random());
        if (ending) epic.bolt({ x: p.pos.x, y: p.pos.y + 1.2, z: p.pos.z }, { ...around(p.pos, 2.2), y: p.pos.y + Math.random() * 2.4 }, STORM, 0.07, 0.22);
        else strike(around(p.pos, 4 + Math.random() * 5));
      }
    }
    updateGhosts(dt);
  }

  function reset() {
    rain.visible = false;
    hideGhosts();
    nextGhost = 0;
    strikeClock = 0;
  }

  return { handle, update, reset };
}
