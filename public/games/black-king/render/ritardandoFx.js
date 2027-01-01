// ritardandoFx.js: Raucous Ritardando's look and its cutting. In blade mode the cut plane shows as a thin purple line with a
// faint quad, and each cut leaves a flash line. A pushed-out stick (b.aim) makes the line and quad heavier. Each frame the
// enemies this line would kill are marked (actors.mark). A killed body is baked and cut along the plane (render/slicer.js)
// into parts (render/pieces.js), and its pieces fly apart. Every later cut cuts again the pieces in its reach (a recut).
// The last slash: a purple blast of air runs out over the board from her blade (blastReach, in the sim), and each body
// it reaches is cut and thrown on the push of the blast. Draw calls: three (line, quad, flashes) and the blast. Slicing
// runs under a per-frame budget.
import * as THREE from '../vendor/three.module.js';
import { toonMaterial, outlineMaterial } from './toon.js';
import { slicePose, bakeWhole, createSliceDebris, LIFE, FADE } from './slicer.js';
import {
  clusters, pieceOf, geometryOf, partOf, splitPart, outwardInto, middleOf, MIN_RADIUS, OUTLINE_RADIUS
} from './pieces.js';
import { planeFor, crossesPlane, inCutReach, inSlash, cutsUp, blastReach } from '../sim/motifs/raucous-ritardando.js';
import { RITARDANDO as R } from '../data/fraymotifs.js';
import { TUNING } from '../data/tuning.js';
import { groundAt } from '../sim/ground.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { PLAYER_COLOR } from '../data/visuals.js';

const DEG = Math.PI / 180;
const CONE_COS = Math.cos(R.cutCone * DEG);
const PLANE_HALF = R.cutRange;    // m the plane's line and quad reach each side of her chest: as far as a cut does
const FAR = 120;                  // m: past the last corner of the board (the finale's line has no end)
const PURPLE = 0x9a3dff;          // the light of every cut
const LILAC = 0xb56cff;           // the light where a body is reached by the blast
const PALE = 0xe6ccff;            // the sparks of the blast
const DUST = 0xd8d0c4;            // the dust the blast whirls up
const PLANE_LINE = PURPLE;
const LINE_THICK = 0.035;         // m
const PIECE_MIN_SPEED = 0.25;     // pieces fall in slow motion with the enemies, but never slower than this
const BLADE_MIN_SPEED = 0.08;     // while the blade is out the pieces hang there, so she can cut them again and again
const PIECE_OUTLINE = 0.02;       // m
const PLANE_QUAD_OPACITY = 0.06;   // faint: the world stays grey behind it
const FLASH_LIFE = 0.25;          // s a cut's flash line lasts
const FLASH_LEN = 10;             // m
const FLASH_COLOUR = new THREE.Color(PURPLE);
const MAX_FLASHES = 40;
const CAP_COLOUR = 0x7a2be0;      // the cut face: flat purple, so the cut reads at once on pale bodies
const SLICE_BUDGET_MS = 3;        // ms of slicing per frame, so no frame is held up by a cut
const MAX_CUT_BODIES = 24;        // bodies cut by one cut; the rest take the normal death
const PIECE_PUSH = 2.2;           // m/s each half is pushed away from the plane
const PIECE_UP = 1.2;             // m/s extra upward speed for each half
const PIECE_SIDE = 0.8;           // m/s a piece is pushed out of its body, in the plane of the cut
const RECUT_MIN_RADIUS = 0.07;    // m: smaller pieces are not cut again
const BLAST_SEGS = 72;            // segments across the blast's arc
const BLAST_STREAK_CELLS = 90;    // cells across the arc where the streaks of air may be

// The blast's shape is made in the vertex shader from its reach (uR) and cone (uCone). Attribute aAt = (across 0..1,
// side 0..1, kind): kind 0 is the line, 1 the same line standing up (seen from every side), 2 the streaks of air behind it.
const BLAST_VERT = `attribute vec3 aAt;
uniform float uR;
uniform float uCone;
varying float vAcross;
varying float vSide;
varying float vKind;
void main() {
  float a = mix(-uCone, uCone, aAt.x);
  float thick = 0.6 + 0.035 * uR;
  float r = uR, z = 0.0;
  if (aAt.z < 0.5) r = uR - aAt.y * thick;
  else if (aAt.z < 1.5) z = (aAt.y - 0.5) * 2.0 * (0.20 + 0.012 * uR);
  else r = mix(uR - thick, uR * 0.3, aAt.y);
  vAcross = aAt.x; vSide = aAt.y; vKind = aAt.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(r * cos(a), r * sin(a), z, 1.0);
}`;
// Hard edges only: the line is white at its front and purple behind, the streaks are three steps of lilac.
const BLAST_FRAG = `uniform float uA;
uniform vec3 uWhite;
uniform vec3 uPurple;
uniform vec3 uStreak;
varying float vAcross;
varying float vSide;
varying float vKind;
float hash1(float c) { return fract(sin(c * 12.9898) * 43758.5453); }
void main() {
  if (abs(vAcross - 0.5) * 2.0 > 0.98) discard;
  if (vKind < 1.5) {
    bool lit = vKind < 0.5 ? vSide < 0.3 : abs(vSide - 0.5) < 0.15;
    gl_FragColor = vec4(lit ? uWhite : uPurple, uA);
  } else {
    float cell = floor(vAcross * ${BLAST_STREAK_CELLS}.0);
    float f = vAcross * ${BLAST_STREAK_CELLS}.0 - cell;
    if (f < 0.2 || f > 0.8) discard;
    if (hash1(cell) <= 0.45 || vSide >= 0.25 + 0.75 * hash1(cell + 7.0)) discard;
    float a = uA * (vSide < 0.3 ? 0.85 : vSide < 0.6 ? 0.55 : 0.28);
    gl_FragColor = vec4(uStreak, a);
  }
  #include <colorspace_fragment>
}`;

const now = () => (globalThis.performance ? performance.now() : Date.now());
const wild = (n) => (Math.random() - 0.5) * 2 * n;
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

// Centre of a geometry's vertices.
function centroid(g) {
  const p = g.attributes.position.array;
  let x = 0, y = 0, z = 0;
  const n = p.length / 3;
  for (let i = 0; i < p.length; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; }
  return n ? { x: x / n, y: y / n, z: z / n } : { x: 0, y: 0, z: 0 };
}

// The blast's mesh: 3 strips of 72 segments, each vertex carrying aAt (see BLAST_VERT). The positions are a dummy.
function blastGeometry() {
  const cols = BLAST_SEGS + 1, strips = 3, per = cols * 2;
  const at = new Float32Array(strips * per * 3), index = [];
  for (let k = 0; k < strips; k++) {
    const base = k * per;
    for (let i = 0; i < cols; i++) {
      for (let s = 0; s < 2; s++) {
        const v = (base + i * 2 + s) * 3;
        at[v] = i / BLAST_SEGS; at[v + 1] = s; at[v + 2] = k;
      }
    }
    for (let i = 0; i < BLAST_SEGS; i++) {
      const a = base + i * 2, b = a + 2;   // a: (i, 0), a + 1: (i, 1), b: (i + 1, 0), b + 1: (i + 1, 1)
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(strips * per * 3), 3));
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

export function createRitardandoFx(scene, camera = null, shared = null) {
  const epic = shared && shared.epic;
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
    color: PLANE_LINE, transparent: true, opacity: PLANE_QUAD_OPACITY, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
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
  const flashList = [];   // { t, slot, origin, dir }
  let nextSlot = 0;

  // The blast of the last slash: a purple line that leaves her blade and runs out over the board, in the plane of the cut,
  // with the air it drives before it. Its reach comes from the sim (blastReach) at blastT s after the event.
  const blastU = {
    uR: { value: 0 }, uCone: { value: R.cutCone * DEG }, uA: { value: 1 },
    uWhite: { value: new THREE.Color(0xffffff) }, uPurple: { value: new THREE.Color(PURPLE) }, uStreak: { value: new THREE.Color(LILAC) }
  };
  const blast = new THREE.Mesh(blastGeometry(), new THREE.ShaderMaterial({
    uniforms: blastU, vertexShader: BLAST_VERT, fragmentShader: BLAST_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false
  }));
  blast.renderOrder = 9;
  blast.frustumCulled = false;
  blast.visible = false;
  scene.add(blast);
  const blastBasis = new THREE.Matrix4();
  const blastLook = new THREE.Vector3(), blastAcross = new THREE.Vector3(), blastNormal = new THREE.Vector3();
  const blastFrom = { x: 0, y: 0, z: 0 };
  let blastOn = false, blastT = 0;

  const aimNormal = new THREE.Vector3(), aimTilt = new THREE.Vector3(), aimLook = new THREE.Vector3();   // scratch, for the plane

  // The enemies the line would kill now: one Set, refilled each frame, handed to actors.mark.
  const markIds = new Set();
  let marking = false;
  let lastActors = null;
  let armedLook = null;   // true while the line is drawn heavy (b.aim), null before the first frame

  const debris = createSliceDebris(scene);
  const sideMats = new Map();
  const capMat = new THREE.MeshBasicMaterial({ color: CAP_COLOUR, side: THREE.DoubleSide });
  const pieceOutline = outlineMaterial(undefined, PIECE_OUTLINE);
  const jobs = [];          // bodies being cut: { id, vis, origin, normal, freeze, t, meshes, next, front, back, ... }
  const recutQueue = [];    // cuts that come after the bodies were cut: each cuts the pieces in reach when it starts
  let seqNo = 0;            // queue order: a recut waits only for the jobs queued before it
  const stats = { lastFrameSliceMs: 0, maxFrameSliceMs: 0, cutBodies: 0, failedBodies: 0, lastCutMs: 0, recuts: 0 };
  let floorWorld = null;
  const floorAt = (x, z) => groundAt(floorWorld, x, z);
  const outward = { x: 0, y: 0, z: 0 };

  const sideMat = (vis) => {
    let m = sideMats.get(vis.color);
    if (!m) { m = toonMaterial(vis.color, { owned: true }); sideMats.set(vis.color, m); }
    return m;
  };
  // Hidden stand-ins, so the cap, the outline and a side of every body colour are built before the first slice (warmUp
  // draws them once). The pieces only get these materials when a body is cut.
  const standGeo = new THREE.PlaneGeometry(1, 1);
  const colours = new Set([PLAYER_COLOR, ...Object.values(ENEMY_LOOK).map((l) => l.color ?? 0xffffff)]);
  for (const m of [capMat, pieceOutline, ...[...colours].map((color) => sideMat({ color }))]) {
    const stand = new THREE.Mesh(standGeo, m);
    stand.visible = false;
    scene.add(stand);
  }

  // long: m, thick: times the usual. A line of the flashes lasts FLASH_LIFE and thins out.
  function setFlash(flash, origin, dirVec, life, long = FLASH_LEN) {
    if (life <= 0) { flashes.setMatrixAt(flash.slot, NONE); return; }
    const thick = LINE_THICK * 2.5 * life;
    fm.compose(fp.set(origin.x, origin.y, origin.z), fq.setFromUnitVectors(X, dirVec), fs.set(long, thick, thick));
    flashes.setMatrixAt(flash.slot, fm);
  }

  // The blast starts: the line goes out from her blade, with a flash and the sparks it throws ahead of her.
  function startBlast(e) {
    if (!e.look || !e.normal) return;
    blastLook.set(e.look.x, e.look.y, e.look.z);
    blastNormal.set(e.normal.x, e.normal.y, e.normal.z);
    blastAcross.crossVectors(blastNormal, blastLook);
    blastBasis.makeBasis(blastLook, blastAcross, blastNormal);
    blast.quaternion.setFromRotationMatrix(blastBasis);
    blast.position.set(e.origin.x, e.origin.y, e.origin.z);
    blastFrom.x = e.origin.x; blastFrom.y = e.origin.y; blastFrom.z = e.origin.z;
    blastT = 0;
    blastOn = true;
    blast.visible = true;
    blastU.uR.value = 0;
    blastU.uA.value = 1;
    if (epic) epic.lines(0xffffff, 0.6, 0.35, e.origin);
    if (shared) {
      shared.star(e.origin, 0xffffff, 3.4, { time: 0.2 });
      for (let i = 0; i < 24; i++) {
        const sp = 8 + Math.random() * 10;
        shared.spark(e.origin.x, e.origin.y, e.origin.z, blastLook.x * sp + wild(2), 1 + wild(2), blastLook.z * sp + wild(2),
          0.4 + Math.random() * 0.4, i % 3 ? PURPLE : 0xffffff);
      }
    }
  }

  // Each frame while the blast runs: its reach, its fade, and the dust it whirls up on the board.
  function updateBlast(dt, world) {
    if (!blastOn) return;
    blastT += dt;
    const fly = R.slashFly;
    if (blastT >= fly) { blastOn = false; blast.visible = false; return; }
    const reach = blastReach(blastT);
    blastU.uR.value = reach;
    blastU.uA.value = blastT < 0.8 * fly ? 1 : (fly - blastT) / (0.2 * fly);
    if (!shared || reach >= 60) return;
    for (let i = 0; i < 9; i++) {
      const a = wild(R.cutCone * DEG), ca = Math.cos(a), sa = Math.sin(a);
      const dx = blastLook.x * ca + blastAcross.x * sa, dz = blastLook.z * ca + blastAcross.z * sa;
      const px = blastFrom.x + dx * reach, pz = blastFrom.z + dz * reach;
      if (Math.abs(px) >= TUNING.arena.half || Math.abs(pz) >= TUNING.arena.half) continue;
      const l = Math.sqrt(dx * dx + dz * dz) || 1;
      shared.dust(px, groundAt(world, px, pz) + 0.1, pz, dx / l * 5, 2, dz / l * 5, 0.6, DUST);
    }
  }

  // Each event: a flash line along the plane's trace, a recut of the pieces in reach, and the killed bodies to cut.
  function handle(events, world, actors) {
    for (const e of events) {
      if (e.type === 'slashDraw' && epic) epic.veil(0x14021a, 0.4, e.duration, { rise: 0.5, fall: 0.05 });
      if (e.type === 'slashBlast') { startBlast(e); continue; }
      if (e.type !== 'cut') continue;
      if (e.final) { finalCut(e, world, actors); continue; }
      const freeze = e.hold || 0;   // the last one of a finale stands there until the blast comes
      const cam = camera ? camera.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 0, -1);
      const dir = new THREE.Vector3().crossVectors(new THREE.Vector3(e.normal.x, e.normal.y, e.normal.z), cam);
      if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0);
      dir.normalize();
      // Not when the film begins: its first shot is so close that the long line would run through the lens.
      if (!freeze) {
        flashList.push({ t: 0, slot: nextSlot, origin: { x: e.origin.x, y: e.origin.y, z: e.origin.z }, dir });
        nextSlot = (nextSlot + 1) % MAX_FLASHES;
      }
      // Queued before the bodies of this cut: it cuts what is already there, not what this cut is about to kill.
      recutQueue.push({ origin: { ...e.origin }, normal: { ...e.normal }, look: { ...(e.look || { x: 0, y: 0, z: -1 }) }, seq: ++seqNo, todo: null, cur: 0 });
      let count = 0;
      for (const id of e.killed || []) {
        if (count >= MAX_CUT_BODIES) break;   // the rest take the normal death
        const vis = actors.visual(id);
        if (!vis) continue;
        count++;
        actors.markCut(id, 'hold');
        jobs.push({
          id, vis, origin: e.origin, normal: e.normal, freeze, t: 0, seq: ++seqNo, push: null,
          meshes: bodyMeshes(vis.root), next: 0, front: [], back: [], sliced: false, spawned: false, failed: false
        });
      }
      stats.cutBodies += count;
    }
  }

  // The final slash, body by body as the blast reaches them. Each one it reaches gets a flash of light and sparks along the
  // blast; a killed one is cut at once and thrown on the push of the blast.
  function finalCut(e, world, actors) {
    const look = e.look || { x: 0, y: 0, z: -1 }, killed = new Set(e.killed || []);
    let count = 0;
    for (const id of e.enemyIds || []) {
      const plane = (e.planes && e.planes[id]) || e;
      if (shared) {
        shared.star(plane.origin, LILAC, 1.8, { time: 0.2 });
        for (let i = 0; i < 14; i++) {
          const sp = 6 + Math.random() * 6;
          shared.spark(plane.origin.x, plane.origin.y, plane.origin.z, look.x * sp + wild(1.5), wild(1.5), look.z * sp + wild(1.5),
            0.4 + Math.random() * 0.4, i % 2 ? PALE : PURPLE);
        }
      }
      if (!killed.has(id) || count >= MAX_CUT_BODIES) continue;
      const vis = actors.visual(id);
      if (!vis) continue;
      count++;
      actors.markCut(id, 'hold');
      jobs.push({
        id, vis, origin: plane.origin, normal: plane.normal, freeze: 0, t: 0, seq: ++seqNo,
        push: { x: look.x * 7, y: look.y * 7 + 2.5, z: look.z * 7 },
        meshes: bodyMeshes(vis.root), next: 0, front: [], back: [], sliced: false, spawned: false, failed: false
      });
    }
    stats.cutBodies += count;
  }

  // Slices one body mesh and sorts its parts to a side (or the whole mesh). Returns false if the mesh cannot be cut.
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
      (side >= 0 ? job.front : job.back).push(partOf(g));
      return true;
    }
    if (!res.closed) { res.front.dispose(); res.back.dispose(); return false; }
    job.front.push(partOf(res.front));
    job.back.push(partOf(res.back));
    return true;
  }

  function failJob(job, actors) {
    job.front = []; job.back = [];
    job.failed = true;
    actors.markCut(job.id, 'die');
    stats.failedBodies++;
  }

  // One piece's mesh: its geometry, its materials, and the outline when it is big enough.
  function pieceMesh(piece, mat, quat, pos) {
    const g = geometryOf(piece.parts);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.copy(pos);
    if (quat) mesh.quaternion.copy(quat);
    if (piece.radius > OUTLINE_RADIUS) mesh.add(new THREE.Mesh(g, pieceOutline));
    return mesh;
  }

  // Spawns the pieces of a body: each side's clusters, thrown apart across the cut, out of the body, and on the blast's push.
  function spawnJob(job, actors) {
    const mat = [sideMat(job.vis), capMat];
    const mid = middleOf([...job.front, ...job.back]) || job.origin;
    const n = job.normal, push = job.push || { x: 0, y: 0, z: 0 };
    const meshes = [], more = [], vels = [];
    for (const [side, sgn] of [[job.front, 1], [job.back, -1]]) {
      for (const cl of clusters(side)) {
        const piece = pieceOf(cl);
        if (!piece || piece.radius < MIN_RADIUS) continue;
        meshes.push(pieceMesh(piece, mat, null, new THREE.Vector3(piece.c.x, piece.c.y, piece.c.z)));
        more.push({ parts: piece.parts, radius: piece.radius, seq: job.seq });
        outwardInto(outward, piece.c, mid, n, PIECE_SIDE);
        vels.push({
          x: n.x * sgn * PIECE_PUSH + outward.x + push.x,
          y: n.y * sgn * PIECE_PUSH + PIECE_UP + outward.y + push.y,
          z: n.z * sgn * PIECE_PUSH + outward.z + push.z
        });
      }
    }
    debris.spawn(meshes, vels, more);
    actors.markCut(job.id, 'hide');
    job.spawned = true;
  }

  // The pieces a recut takes: in reach of the cut's centre, near its plane, not crumbs, and not about to fade.
  function piecesInReach(r) {
    const out = [], o = r.origin, n = r.normal, L = r.look, reach = R.cutRange + 1;
    for (const e of debris.list()) {
      // Only the pieces of cuts queued before this one: the bodies of its own cut are not cut by it.
      if (!e.parts || e.seq >= r.seq || e.radius < RECUT_MIN_RADIUS || e.t > LIFE - FADE) continue;
      const c = e.mesh.position;
      const dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > reach) continue;
      if (d > 1 && dx * L.x + dy * L.y + dz * L.z < CONE_COS * d) continue;
      if (Math.abs(dx * n.x + dy * n.y + dz * n.z) >= e.radius) continue;
      out.push({ e, mesh: e.mesh, started: false, cur: 0 });
    }
    return out;
  }

  // Cuts the pieces of a recut, a part at a time while the frame has time. True when every piece is done.
  function runRecut(r, start) {
    while (r.cur < r.todo.length) {
      const it = r.todo[r.cur];
      if (it.e.mesh !== it.mesh) { r.cur++; continue; }   // retired meanwhile: skipped
      if (!it.started) {
        // The plane in the piece's own space, from the pose it has now (scale is 1).
        const mesh = it.e.mesh;
        it.started = true;
        it.pi = 0;
        it.front = [];
        it.back = [];
        it.q = mesh.quaternion.clone();
        it.pos = mesh.position.clone();
        const nl = new THREE.Vector3(r.normal.x, r.normal.y, r.normal.z).applyQuaternion(it.q.clone().invert());
        const d = r.normal.x * (r.origin.x - mesh.position.x) + r.normal.y * (r.origin.y - mesh.position.y)
          + r.normal.z * (r.origin.z - mesh.position.z);
        it.n = { x: nl.x, y: nl.y, z: nl.z };
        it.d = d;
      }
      const parts = it.e.parts;
      while (it.pi < parts.length) {
        if (now() - start >= SLICE_BUDGET_MS) return false;
        splitPart(parts[it.pi++], it.n, it.d, it.front, it.back);
      }
      replacePiece(r, it);
      r.cur++;
    }
    return true;
  }

  // The piece cut into its new pieces, each side's clusters. A side that ends up empty leaves the piece as it was.
  function replacePiece(r, it) {
    const side = (list, sgn) => {
      const out = [];
      for (const cl of clusters(list)) {
        const piece = pieceOf(cl);
        if (piece && piece.radius >= MIN_RADIUS) out.push({ piece, sgn });
      }
      return out;
    };
    const fronts = side(it.front, 1), backs = side(it.back, -1);
    if (!fronts.length || !backs.length) return;
    const old = it.e, mat = old.mesh.material, q = it.q, pos = it.pos, v = old.vel, n = r.normal;
    debris.drop(old);   // the old piece goes first: the pool may hand its entry out again below
    const meshes = [], more = [], vels = [];
    for (const { piece, sgn } of [...fronts, ...backs]) {
      const at = new THREE.Vector3(piece.c.x, piece.c.y, piece.c.z).applyQuaternion(q).add(pos);
      meshes.push(pieceMesh(piece, mat, q, at));
      more.push({ parts: piece.parts, radius: piece.radius, seq: r.seq });
      vels.push({
        x: v.x * 0.6 + n.x * sgn * PIECE_PUSH * 0.8,
        y: v.y * 0.6 + n.y * sgn * PIECE_PUSH * 0.8 + 0.5,
        z: v.z * 0.6 + n.z * sgn * PIECE_PUSH * 0.8
      });
    }
    debris.spawn(meshes, vels, more);
    stats.recuts++;
  }

  // Slices as many bodies as the budget allows, spawns the ones whose freeze is over, then runs the recuts in order.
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
    // A recut starts when no job queued before it is still waiting to be sliced (one with no freeze); then it takes the
    // pieces in reach as they are at that moment.
    while (recutQueue.length && now() - start < SLICE_BUDGET_MS) {
      const r = recutQueue[0];
      if (!r.todo) {
        if (jobs.some((j) => j.seq < r.seq && !j.freeze)) break;
        r.todo = piecesInReach(r);
      }
      if (!runRecut(r, start)) break;
      recutQueue.shift();
    }
    stats.lastFrameSliceMs = now() - start;
    stats.maxFrameSliceMs = Math.max(stats.maxFrameSliceMs, stats.lastFrameSliceMs);
  }

  // Once per rendered frame, after the actors. dt is the frozen-aware frame time (0 in hit-stop and pause).
  function update(dt, world, cam, actors) {
    if (actors) lastActors = actors;
    floorWorld = world;
    const m = world.motif;
    const b = m && m.id === 'raucous-ritardando' && m.data ? m.data.blade : null;
    if (b) {
      const p = planeFor(world.player, b.look, b.angle);
      aimNormal.set(p.normal.x, p.normal.y, p.normal.z);
      aimTilt.crossVectors(aimNormal, aimLook.set(b.look.x, b.look.y, b.look.z)).normalize();
      planeQuad.position.set(p.origin.x, p.origin.y, p.origin.z);
      planeQuad.quaternion.setFromUnitVectors(Z, aimNormal);
      planeQuad.visible = true;
      planeLine.position.set(p.origin.x, p.origin.y, p.origin.z);
      planeLine.quaternion.setFromUnitVectors(X, aimTilt);
      planeLine.visible = true;
      // A pushed-out stick (aim) draws the line twice as thick and the quad a bit stronger: armed.
      const armed = !!b.aim;
      if (armed !== armedLook) {
        armedLook = armed;
        const k = armed ? 2 : 1;
        planeLine.scale.set(PLANE_HALF * 2, LINE_THICK * k, LINE_THICK * k);
        quadMat.opacity = PLANE_QUAD_OPACITY * (armed ? 1.6 : 1);
      }
      // In the finale the line has no end, and it is drawn that way.
      const long = m.armed ? FAR / PLANE_HALF : 1;
      planeQuad.scale.set(long, long, 1);
      planeLine.scale.x = PLANE_HALF * 2 * long;
      // What this line would kill now: marked for the actors to glow. In the finale that is everybody on it, if one is near.
      markIds.clear();
      for (const e of world.enemies || []) {
        if (e.state === 'dead' || !(e.hp > 0)) continue;
        if (inCutReach(world.player, e, p.look) && crossesPlane(e, p) && cutsUp(e)) markIds.add(e.id);
      }
      if (m.armed && markIds.size) {
        for (const e of world.enemies) if (e.state !== 'dead' && e.hp > 0 && inSlash(world.player, e, p) && (cutsUp(e) || e.hp <= R.slashBossDamage)) markIds.add(e.id);
      }
      marking = true;
      actors?.mark?.(markIds);
    } else {
      planeQuad.visible = false;
      planeLine.visible = false;
      if (marking) { marking = false; lastActors?.mark?.(null); }
    }

    updateBlast(dt, world);
    // Flashes fade and go.
    let live = 0;
    for (let i = flashList.length - 1; i >= 0; i--) {
      const f = flashList[i];
      f.t += dt;
      if (f.t >= FLASH_LIFE) { setFlash(f, f.origin, f.dir, 0); flashList.splice(i, 1); continue; }
      setFlash(f, f.origin, f.dir, 1 - f.t / FLASH_LIFE);
      live++;
    }
    flashes.visible = live > 0;
    if (flashes.visible) flashes.instanceMatrix.needsUpdate = true;

    if (actors && (jobs.length || recutQueue.length)) runJobs(dt, actors);
    // The last slash runs with the enemies' clock stopped: its pieces fall on the world's own. While the blade is out they
    // hang at a slower least speed, so she can cut them again. dt is the frame's own time, so the fresh pieces move at once.
    const pace = m && m.film ? world.timeScale : world.enemyTimeScale ?? 1;
    const least = b ? BLADE_MIN_SPEED : PIECE_MIN_SPEED;
    debris.update(dt * Math.max(least, Math.min(1, pace)), floorAt, dt);
  }

  // Back to the start: no plane, no flashes, no pieces, no pending cuts, no blast. Restart calls it with actors.reset().
  function reset() {
    planeQuad.visible = false;
    planeLine.visible = false;
    if (marking) { marking = false; lastActors?.mark?.(null); }
    markIds.clear();
    armedLook = null;
    flashes.visible = false;
    flashList.length = 0;
    for (let i = 0; i < MAX_FLASHES; i++) flashes.setMatrixAt(i, NONE);
    flashes.instanceMatrix.needsUpdate = true;
    nextSlot = 0;
    jobs.length = 0;
    recutQueue.length = 0;
    debris.clear();
    blastOn = false;
    blast.visible = false;
    blastT = 0;
  }

  return {
    handle,
    update,
    reset,
    // The meshes of the pieces now flying (read only; the tests use it).
    pieces: () => debris.list().map((e) => e.mesh),
    stats() {
      return {
        pieces: debris.count, jobs: jobs.length, cutBodies: stats.cutBodies, failedBodies: stats.failedBodies,
        recuts: stats.recuts,
        lastFrameSliceMs: Math.round(stats.lastFrameSliceMs * 100) / 100,
        maxFrameSliceMs: Math.round(stats.maxFrameSliceMs * 100) / 100,
        lastCutMs: Math.round(stats.lastCutMs * 100) / 100
      };
    }
  };
}
