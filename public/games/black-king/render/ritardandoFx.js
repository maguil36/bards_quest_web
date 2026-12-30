// ritardandoFx.js: Raucous Ritardando's look and its cutting. In blade mode the cut plane shows as a thin line with a
// faint quad, the screen gets a cool dark wash, and each cut leaves a flash line. A pushed-out stick (b.aim) makes the
// line and quad heavier, so it reads as armed. Each frame the enemies this line would kill are marked (actors.mark).
// A killed body is baked, cut along the plane (render/slicer.js), held for the freeze, then its two halves fall.
// Draw calls: three (line, quad, flashes). Pieces are merged per body, so each body is two meshes. Slicing runs under a
// per-frame budget.
import * as THREE from '../vendor/three.module.js';
import { toonMaterial, outlineMaterial } from './toon.js';
import { slicePose, bakeWhole, createSliceDebris } from './slicer.js';
import { planeFor, crossesPlane, inCutReach, cutsUp } from '../sim/motifs/raucous-ritardando.js';
import { RITARDANDO as R } from '../data/fraymotifs.js';
import { groundAt } from '../sim/ground.js';

const PLANE_HALF = R.cutRange;    // m the plane's line and quad reach each side of her chest: as far as a cut does
const PLANE_LINE = 0xff4fd8;      // hot pink: reads on the gold floor, the blue sky and the dark wash
const LINE_THICK = 0.035;         // m
const PIECE_MIN_SPEED = 0.25;     // pieces fall in slow motion with the enemies, but never slower than this
const PIECE_OUTLINE = 0.02;       // m
const PLANE_QUAD_OPACITY = 0.12;
const FLASH_LIFE = 0.25;          // s a cut's flash line lasts
const FLASH_LEN = 10;             // m
const FLASH_COLOUR = new THREE.Color(0xff4fd8);
const WHITE_HOT = new THREE.Color(0xffffff);
const MAX_FLASHES = 40;
const CAP_COLOUR = 0xff3fb4;      // the cut face: flat hot pink, so the cut reads at once on pale bodies
const SLICE_BUDGET_MS = 3;        // ms of slicing per frame, so no frame is held up by a cut
const MAX_CUT_BODIES = 24;        // bodies cut by one cut; the rest take the normal death
const LINE_LEN = 3.4;             // m: the line the final slash leaves in a body
const LINES_FROM = 0.22, LINES_TO = 0.7;   // the lines appear one after another over this part of the freeze
const PIECE_PUSH = 2.2;           // m/s each half is pushed away from the plane
const PIECE_UP = 1.2;             // m/s extra upward speed for each half
const WASH_COLOUR = 'rgba(24, 10, 70, 0.34)';

const now = () => (globalThis.performance ? performance.now() : Date.now());
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

// The bodies a cut can slice: the rig's meshes, not the outlines or the shadow. A rigidly skinned body (one bone per
// primitive, as the stick figure is) is split by bone first. Each part is then closed on its own, while the whole
// posed body is open at its joints, so cutting the whole would leave every joint without a cap.
function bodyMeshes(root) {
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.outline || o.userData.shadow || !o.geometry || !o.geometry.attributes.position) return;
    for (const part of rigidParts(o)) out.push(part);
  });
  return out;
}

// Temporary skinned parts, one per bone, for a rigid body. Each part is posed with the original body's bind and
// matrix, so baking it gives the same positions as the body. Returns [mesh] when there is nothing to split.
function rigidParts(mesh) {
  const g = mesh.geometry;
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  if (!mesh.isSkinnedMesh || !si || !sw || g.index) return [mesh];
  const pos = g.attributes.position;
  const byBone = new Map();
  for (let t = 0; t + 2 < pos.count; t += 3) {
    const b = si.getX(t);
    let list = byBone.get(b);
    if (!list) { list = []; byBone.set(b, list); }
    list.push(t);
  }
  const parts = [];
  for (const [, tris] of byBone) {
    const n = tris.length * 3;
    const P = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let k = 0; k < tris.length; k++) {
      for (let c = 0; c < 3; c++) {
        const src = tris[k] + c, dst = k * 3 + c;
        P[dst * 3] = pos.getX(src); P[dst * 3 + 1] = pos.getY(src); P[dst * 3 + 2] = pos.getZ(src);
        for (let j = 0; j < 4; j++) { I[dst * 4 + j] = si.getComponent(src, j); W[dst * 4 + j] = sw.getComponent(src, j); }
      }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    pg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4));
    pg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
    const part = new THREE.SkinnedMesh(pg, mesh.material);
    part.bind(mesh.skeleton, mesh.bindMatrix);
    part.matrix.copy(mesh.matrixWorld);
    part.matrixAutoUpdate = false;
    part.userData.part = true;
    parts.push(part);
  }
  return parts;
}

// Joins the halves of many pieces into one geometry: all sides first (group 0), then all cut faces (group 1).
function mergeHalves(geos) {
  const sides = [], caps = [];
  let sideCount = 0, capCount = 0;
  for (const g of geos) {
    const pos = g.attributes.position.array;
    const first = g.groups[0];
    const n = first && first.materialIndex === 0 ? first.count : pos.length / 3;
    sides.push(pos.subarray(0, n * 3));
    caps.push(pos.subarray(n * 3));
    sideCount += n;
    capCount += pos.length / 3 - n;
  }
  const out = new Float32Array((sideCount + capCount) * 3);
  let at = 0;
  for (const s of sides) { out.set(s, at); at += s.length; }
  for (const c of caps) { out.set(c, at); at += c.length; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.computeVertexNormals();
  g.addGroup(0, sideCount, 0);
  g.addGroup(sideCount, capCount, 1);
  return g;
}

// Centre of a geometry's vertices.
function centroid(g) {
  const p = g.attributes.position.array;
  let x = 0, y = 0, z = 0;
  const n = p.length / 3;
  for (let i = 0; i < p.length; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; }
  return n ? { x: x / n, y: y / n, z: z / n } : { x: 0, y: 0, z: 0 };
}

export function createRitardandoFx(scene, camera = null) {
  // Plane: a thin line along the plane's tilt, and a faint quad in the plane.
  // Lines are thin boxes: WebGL draws real lines one pixel wide on every screen.
  const lineGeo = new THREE.BoxGeometry(1, 1, 1);
  const planeLine = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: PLANE_LINE, transparent: true, depthWrite: false }));
  planeLine.scale.set(PLANE_HALF * 2, LINE_THICK, LINE_THICK);
  planeLine.renderOrder = 8;
  planeLine.visible = false;
  planeLine.frustumCulled = false;
  scene.add(planeLine);
  const quadMat = new THREE.MeshBasicMaterial({
    color: PLANE_LINE, transparent: true, opacity: PLANE_QUAD_OPACITY, depthWrite: false, side: THREE.DoubleSide
  });
  const planeQuad = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_HALF * 2, PLANE_HALF * 2), quadMat);
  planeQuad.renderOrder = 7;
  planeQuad.visible = false;
  planeQuad.frustumCulled = false;
  scene.add(planeQuad);

  // Flash lines: one instanced box for every recent cut. They thin out as they fade.
  const flashes = new THREE.InstancedMesh(
    lineGeo,
    new THREE.MeshBasicMaterial({ color: FLASH_COLOUR, transparent: true, depthWrite: false }),
    MAX_FLASHES
  );
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_FLASHES; i++) flashes.setMatrixAt(i, NONE);
  const fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), fs = new THREE.Vector3(), fp = new THREE.Vector3();
  flashes.renderOrder = 9;
  flashes.frustumCulled = false;
  flashes.visible = false;
  scene.add(flashes);
  const flashList = [];   // { t, slot }
  let nextSlot = 0;

  // The final slash's ring of light, flat at her chest: it is out at slashRange in RING_TIME s.
  const disc = {
    t: 0, at: { x: 0, y: 0, z: 0 },
    mesh: new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))
  };
  disc.mesh.visible = false;
  disc.mesh.frustumCulled = false;
  disc.mesh.renderOrder = 9;
  scene.add(disc.mesh);
  const RING_TIME = 0.55;
  function growRing(dt) {
    if (!disc.mesh.visible) return;
    disc.t += dt;
    const k = disc.t / RING_TIME;
    if (k >= 1) { disc.mesh.visible = false; return; }
    disc.mesh.position.set(disc.at.x, disc.at.y, disc.at.z);
    disc.mesh.scale.setScalar(1 + R.slashRange * (1 - (1 - k) ** 3));
    disc.mesh.material.color.lerpColors(WHITE_HOT, FLASH_COLOUR, k);
    disc.mesh.material.opacity = 0.95 * (1 - k * k);
  }

  // The enemies the line would kill now: one Set, refilled each frame, handed to actors.mark.
  const markIds = new Set();
  let marking = false;
  let lastActors = null;
  let armedLook = null;   // true while the line is drawn heavy (b.aim), null before the first frame

  // Screen wash: a DOM layer under the HUD, so it costs no draw call.
  let wash = null;
  let washOn = null;
  if (typeof document !== 'undefined') {
    wash = document.createElement('div');
    wash.className = 'bk-blade-wash';
    wash.style.cssText = `position:fixed;inset:0;pointer-events:none;background:${WASH_COLOUR};opacity:0;transition:opacity 0.2s;`;
    const hud = document.getElementById('hud');
    if (hud && hud.parentNode) hud.parentNode.insertBefore(wash, hud);
    else document.body.appendChild(wash);
  }

  // The final slash itself: one line of light right across the picture (hud.css bk-slit), with the wash behind it for as long
  // as they all stand there cut.
  let slit = null, dark = 0;
  if (wash) {
    slit = document.createElement('div');
    slit.className = 'bk-slit';
    slit.append(document.createElement('i'));
    wash.after(slit);
  }
  function slash(freeze) {
    dark = freeze;
    if (!slit) return;
    slit.style.setProperty('--hold', `${freeze}s`);
    slit.classList.remove('is-on');
    void slit.offsetWidth;   // starts the animation over
    slit.classList.add('is-on');
  }

  const debris = createSliceDebris(scene);
  const sideMats = new Map();
  const capMat = new THREE.MeshBasicMaterial({ color: CAP_COLOUR, side: THREE.DoubleSide });
  const pieceOutline = outlineMaterial(undefined, PIECE_OUTLINE);
  const jobs = [];
  const stats = { lastFrameSliceMs: 0, maxFrameSliceMs: 0, cutBodies: 0, failedBodies: 0, lastCutMs: 0 };

  const sideMat = (vis) => {
    let m = sideMats.get(vis.color);
    if (!m) { m = toonMaterial(vis.color, { owned: true }); sideMats.set(vis.color, m); }
    return m;
  };

  // long: m, thick: times the usual. A line of the final slash is short, and stays until the body falls.
  function setFlash(flash, origin, dirVec, life, long = FLASH_LEN) {
    if (life <= 0) { flashes.setMatrixAt(flash.slot, NONE); return; }
    const thick = LINE_THICK * 2.5 * life;
    fm.compose(fp.set(origin.x, origin.y, origin.z), fq.setFromUnitVectors(X, dirVec), fs.set(long, thick, thick));
    flashes.setMatrixAt(flash.slot, fm);
  }

  // Each cut: a flash line along the plane's trace, and the killed bodies to cut.
  function handle(events, world, actors) {
    for (const e of events) {
      if (e.type !== 'cut') continue;
      const n = e.normal;
      if (e.final) { finalCut(e, world, actors); continue; }
      const cam = camera ? camera.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 0, -1);
      const dir = new THREE.Vector3().crossVectors(new THREE.Vector3(n.x, n.y, n.z), cam);
      if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0);
      dir.normalize();
      const slot = nextSlot;
      nextSlot = (nextSlot + 1) % MAX_FLASHES;
      flashList.push({ t: 0, slot, origin: { x: e.origin.x, y: e.origin.y, z: e.origin.z }, dir });
      const freeze = 0;
      let count = 0;
      for (const id of e.killed || []) {
        if (count >= MAX_CUT_BODIES) break;   // the rest take the normal death
        const vis = actors.visual(id);
        if (!vis) continue;
        count++;
        actors.markCut(id, 'hold');
        jobs.push({
          id, vis, origin: e.origin, normal: e.normal, freeze, t: 0,
          meshes: bodyMeshes(vis.root), next: 0, front: [], back: [], sliced: false, spawned: false, failed: false
        });
      }
      stats.cutBodies += count;
    }
  }

  // The final slash: a ring of light runs out over the field, a line appears in each body, each at a tilt of its own, and
  // they stand there. All of them come apart on the same frame (their freeze is the same).
  function finalCut(e, world, actors) {
    disc.at = { ...e.origin }; disc.t = 0; disc.mesh.visible = true;
    const ids = (e.killed || []).slice(0, MAX_CUT_BODIES), freeze = e.freeze ?? R.slashFreeze;
    slash(freeze);
    ids.forEach((id, i) => {
      const vis = actors.visual(id), plane = e.planes?.[id] || e;
      if (!vis) return;
      actors.markCut(id, 'hold');
      jobs.push({ id, vis, origin: plane.origin, normal: plane.normal, freeze, t: 0, meshes: bodyMeshes(vis.root), next: 0, front: [], back: [], sliced: false, spawned: false, failed: false });
      const n = new THREE.Vector3(plane.normal.x, plane.normal.y, plane.normal.z);
      const eye = new THREE.Vector3(plane.origin.x - e.origin.x, 0, plane.origin.z - e.origin.z).normalize();
      const dir = new THREE.Vector3().crossVectors(n, eye);
      if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      const wait = freeze * (LINES_FROM + (LINES_TO - LINES_FROM) * (ids.length > 1 ? i / (ids.length - 1) : 0));
      flashList.push({ t: -wait, slot: nextSlot, origin: { ...plane.origin }, dir: dir.normalize(), life: freeze - wait, long: LINE_LEN });
      nextSlot = (nextSlot + 1) % MAX_FLASHES;
    });
    stats.cutBodies += ids.length;
  }

  // Slices one body mesh and sorts the halves (or the whole mesh) to a side. Returns false if the mesh cannot be cut.
  function sliceOne(job, mesh) {
    const plane = { point: job.origin, normal: job.normal };
    let res = null;
    try { res = slicePose(mesh, plane); } catch (err) { return false; }
    // A held weapon that does not cut cleanly stays whole; only an open body part makes the cut fail.
    if (res && !res.closed && /^(weapon|offhand)/.test(mesh.name)) { res.front.dispose(); res.back.dispose(); res = null; }
    if (!res) {
      // The plane misses this mesh (or it stays whole), so it goes to the side it is on.
      const g = bakeWhole(mesh);
      const c = centroid(g);   // the part's own place; every part shares the body's matrix, which sits at the feet
      const side = (c.x - job.origin.x) * job.normal.x + (c.y - job.origin.y) * job.normal.y + (c.z - job.origin.z) * job.normal.z;
      (side >= 0 ? job.front : job.back).push(g);
      return true;
    }
    if (!res.closed) { res.front.dispose(); res.back.dispose(); return false; }
    job.front.push(res.front);
    job.back.push(res.back);
    return true;
  }

  function failJob(job, actors) {
    for (const g of job.front) g.dispose();
    for (const g of job.back) g.dispose();
    job.front = []; job.back = [];
    job.failed = true;
    actors.markCut(job.id, 'die');
    stats.failedBodies++;
  }

  // Spawns both halves of a body and throws them.
  function spawnJob(job, actors) {
    const frontGeo = mergeHalves(job.front);
    const backGeo = mergeHalves(job.back);
    for (const g of job.front) g.dispose();
    for (const g of job.back) g.dispose();
    const mat = [sideMat(job.vis), capMat];
    const meshes = [new THREE.Mesh(frontGeo, mat), new THREE.Mesh(backGeo, mat)];
    const vels = [];
    const n = job.normal;
    for (const m of meshes) {
      const g = m.geometry;
      const c = centroid(g);
      // The cut is baked in world space. Centre each piece on itself, so it spins about its own middle.
      g.translate(-c.x, -c.y, -c.z);
      m.position.set(c.x, c.y, c.z);
      m.add(new THREE.Mesh(g, pieceOutline));
      // Straight apart across the cut: the front half along the normal, the back half against it.
      const side = m === meshes[0] ? PIECE_PUSH : -PIECE_PUSH;
      vels.push({ x: n.x * side, y: n.y * side + PIECE_UP, z: n.z * side });
    }
    debris.spawn(meshes, vels);
    actors.markCut(job.id, 'hide');
    job.spawned = true;
  }

  // Slices as many bodies as the budget allows, then spawns the ones whose freeze is over.
  function runJobs(dt, actors) {
    const start = now();
    for (const job of jobs) {
      if (job.failed || job.sliced) continue;
      while (job.next < job.meshes.length) {
        if (now() - start >= SLICE_BUDGET_MS) break;
        const mesh = job.meshes[job.next++];
        if (!sliceOne(job, mesh)) { failJob(job, actors); break; }
      }
      if (!job.failed && job.next >= job.meshes.length) job.sliced = true;
      if (now() - start >= SLICE_BUDGET_MS) break;
    }
    stats.lastFrameSliceMs = now() - start;
    stats.maxFrameSliceMs = Math.max(stats.maxFrameSliceMs, stats.lastFrameSliceMs);
    for (let i = jobs.length - 1; i >= 0; i--) {
      const job = jobs[i];
      if (job.failed) { jobs.splice(i, 1); continue; }
      job.t += dt;
      if (job.sliced && job.t >= job.freeze) {
        const t0 = now();
        spawnJob(job, actors);
        stats.lastCutMs = now() - t0;
        jobs.splice(i, 1);
      }
    }
  }

  // Once per rendered frame, after the actors. dt is the frozen-aware frame time (0 in hit-stop and pause).
  function update(dt, world, cam, actors) {
    if (actors) lastActors = actors;
    const m = world.motif;
    const b = m && m.id === 'raucous-ritardando' && m.data ? m.data.blade : null;
    if (b) {
      const p = planeFor(world.player, b.look, b.angle);
      const q = new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(p.normal.x, p.normal.y, p.normal.z));
      const tilt = new THREE.Vector3().crossVectors(
        new THREE.Vector3(p.normal.x, p.normal.y, p.normal.z),
        new THREE.Vector3(b.look.x, b.look.y, b.look.z)
      ).normalize();
      planeQuad.position.set(p.origin.x, p.origin.y, p.origin.z);
      planeQuad.quaternion.copy(q);
      planeQuad.visible = true;
      planeLine.position.set(p.origin.x, p.origin.y, p.origin.z);
      planeLine.quaternion.setFromUnitVectors(X, tilt);
      planeLine.visible = true;
      // A pushed-out stick (aim) draws the line twice as thick and the quad a bit stronger: armed.
      const armed = !!b.aim;
      if (armed !== armedLook) {
        armedLook = armed;
        const k = armed ? 2 : 1;
        planeLine.scale.set(PLANE_HALF * 2, LINE_THICK * k, LINE_THICK * k);
        quadMat.opacity = PLANE_QUAD_OPACITY * (armed ? 1.6 : 1);
      }
      // What this line would kill now: marked for the actors to glow.
      markIds.clear();
      for (const e of world.enemies || []) {
        if (e.state === 'dead' || !(e.hp > 0)) continue;
        if (inCutReach(world.player, e, p.look) && crossesPlane(e, p) && cutsUp(e)) markIds.add(e.id);
      }
      marking = true;
      actors?.mark?.(markIds);
    } else {
      planeQuad.visible = false;
      planeLine.visible = false;
      if (marking) { marking = false; lastActors?.mark?.(null); }
    }
    dark = Math.max(0, dark - dt);
    const on = !!b || dark > 0;
    if (on !== washOn && wash) { wash.style.opacity = on ? '1' : '0'; washOn = on; }

    growRing(dt);
    // Flashes fade and go.
    let live = 0;
    for (let i = flashList.length - 1; i >= 0; i--) {
      const f = flashList[i];
      f.t += dt;
      if (f.t < 0) continue;   // a line of the final slash, not there yet
      if (f.t >= (f.life ?? FLASH_LIFE)) { setFlash(f, f.origin, f.dir, 0); flashList.splice(i, 1); continue; }
      // It is drawn across in a blink, burns, and thins a little.
      if (f.life) setFlash(f, f.origin, f.dir, 0.9 + 0.9 * Math.max(0, 1 - f.t / 0.2), f.long * Math.min(1, f.t / 0.07));
      else setFlash(f, f.origin, f.dir, 1 - f.t / FLASH_LIFE);
      live++;
    }
    flashes.visible = live > 0;
    if (flashes.visible) flashes.instanceMatrix.needsUpdate = true;

    if (jobs.length && actors) runJobs(dt, actors);
    // The last slash runs with the enemies' clock stopped: its bodies fall on the world's own.
    const pace = m && m.film ? world.timeScale : world.enemyTimeScale ?? 1;
    debris.update(dt * Math.max(PIECE_MIN_SPEED, Math.min(1, pace)), (x, z) => groundAt(world, x, z));
  }

  // Back to the start: no plane, no flashes, no pieces, no pending cuts. Restart calls it with actors.reset().
  function reset() {
    planeQuad.visible = false;
    planeLine.visible = false;
    if (marking) { marking = false; lastActors?.mark?.(null); }
    markIds.clear();
    armedLook = null;
    flashes.visible = false;
    disc.mesh.visible = false;
    flashList.length = 0;
    for (let i = 0; i < MAX_FLASHES; i++) flashes.setMatrixAt(i, NONE);
    flashes.instanceMatrix.needsUpdate = true;
    nextSlot = 0;
    jobs.length = 0;
    debris.clear();
    dark = 0;
    if (wash) { wash.style.opacity = '0'; washOn = false; slit.classList.remove('is-on'); }
  }

  return {
    handle,
    update,
    reset,
    stats() {
      return {
        pieces: debris.count, jobs: jobs.length, cutBodies: stats.cutBodies, failedBodies: stats.failedBodies,
        lastFrameSliceMs: Math.round(stats.lastFrameSliceMs * 100) / 100,
        maxFrameSliceMs: Math.round(stats.maxFrameSliceMs * 100) / 100,
        lastCutMs: Math.round(stats.lastCutMs * 100) / 100
      };
    }
  };
}
