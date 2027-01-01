// actors.js: visuals for Alexis and every enemy id. Positions interpolate between sim steps, orientation follows
// up and facing with quaternions, clips come from state and events, and finished visuals go back into a pool.
// Alexis and the pawns use models/<name>.glb when there is one, else the stick figure; a capsule stands in while it loads.
import { keepOffFloor } from './floorGuard.js';
import * as THREE from '../vendor/three.module.js';
import { toonMaterial, outlineMaterial, blobShadowTexture } from './toon.js';
import { orientQuat } from './trails.js';
import { PLAYER_COLOR, COLORS, CLIP_NAMES, ENEMY_CLIPS, FIGURES } from '../data/visuals.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { HAND } from '../data/weapons.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { dress } from './foeDress.js';
import { createPoser, bladeEnd, BLADE_REST } from './poser.js';
import { createWeaponSwap } from './weaponSwap.js';
import { detailFor, figureDistance, setView, touches } from './figureView.js';
import { drape } from './hills.js';
import { groundAt } from '../sim/ground.js';

const tetherAt = new THREE.Vector3();
const DOWN_TIME = 0.7;   // s on the floor and getting up after a launch
const DISARMED_CLIPS = { stare: 'pawn_empty', run: 'pawn_fetch', pick: 'pawn_pickUp' };
const INTERRUPTED = new Set(['confused', 'flinch', 'launched', 'stagger', 'broken', 'dazed', 'enraged', 'towed', 'disarmed']);

// Enemies in the hands of a Fury Fugue ending: looking on, thrown about, lying in the heap, or cut and not yet aware of it.
const FUGUE_POSES = { stare: 'pawn_idle', flail: 'pawn_launched2', down: 'pawn_towed', cut: 'pawn_flinch2' };
const EYE_CLEAR = 0.9, FILM_CLEAR = 1.7; // m from the camera to an enemy's surface before it is hidden; in a film (cinema.js)
const INK = new THREE.Color(COLORS.inkOutline);
const PURPLE = new THREE.Color(COLORS.brokenOutline), PALE = new THREE.Color(COLORS.brokenPale);
const RED = new THREE.Color(COLORS.antagonized);
const CUT_MARK = new THREE.Color(COLORS.cutMark), WHITE = new THREE.Color(0xffffff);
const GOLD = new THREE.Color(COLORS.invincible);
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const FLAT_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const tmpC = new THREE.Color();
const shadowGeo = new THREE.PlaneGeometry(1, 1, 5, 5);   // parts enough to lie on a slope
let shadowMat = null;
const OUTLINE = 0.022;
const SHADOW_CAP = 64;   // blob shadows drawn per frame (one instanced mesh)
const tmpM = new THREE.Vector3();

function getShadowMat() {
  if (!shadowMat) {
    shadowMat = drape(new THREE.MeshBasicMaterial({
      map: blobShadowTexture(), transparent: true, depthWrite: false, opacity: 0.55,
    }));
  }
  return shadowMat;
}

// rig: the module render/rig.js. animator: createAnimator. clips: anims/index.js CLIPS.
export function createActors({ scene, rig: rigApi, animator: makeAnimator, clips }) {
  const live = new Map(); // 'player' or enemy id -> visual
  const pool = new Map(); // pool key -> [visual]
  let stamp = 0;
  let worldTime = 0, axeOut = false;   // axeOut: she threw it (render/axeFx.js draws it)
  let line;   // in blade mode the angle of the line she cuts along, else undefined
  let enemyTimeScale = 1, here = {};   // here: the world of the last step, for the height of the floor
  let frames = 0;   // render frames so far
  let phaseCount = 0;   // 0 or 1 for each new visual: far figures are posed on alternate frames, odd and even mixed
  const frustum = new THREE.Frustum();
  const counts = { inView: 0, posed: 0, levels: [0, 0, 0] };   // stats(): counted in the last render
  const shadows = new THREE.InstancedMesh(shadowGeo, getShadowMat(), SHADOW_CAP);
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  shadows.count = 0;
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(shadows);
  const poser = createPoser(clips);
  const swap = createWeaponSwap({ clips });

  function addOutline(vis, mesh) {
    const om = outlineMaterial(COLORS.inkOutline, OUTLINE);
    let o;
    if (mesh.isSkinnedMesh) {
      o = new THREE.SkinnedMesh(mesh.geometry, om);
      o.boundingSphere = mesh.boundingSphere;
      o.bind(mesh.skeleton, mesh.bindMatrix);
    } else {
      o = new THREE.Mesh(mesh.geometry, om);
    }
    o.frustumCulled = false;
    o.userData.outline = true;
    mesh.add(o);
    vis.outlineMats.push(om);
  }

  function addCapsule(vis) {
    const h = vis.height, r = vis.radius;
    const geo = new THREE.CapsuleGeometry(r, Math.max(0.01, h - 2 * r), 4, 8);
    const mat = toonMaterial(vis.color, { owned: true });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = h / 2;
    vis.root.add(body);
    vis.body = body;
    vis.mats.push(mat);
    addOutline(vis, body);
  }

  function buildVisual(kind, type) {
    const root = new THREE.Group();
    scene.add(root);
    const isPlayer = kind === 'player';
    const def = isPlayer ? null : ENEMIES[type];
    const vis = {
      key: isPlayer ? 'player' : `enemy:${type}`, kind, type, root, body: null, rig: null, animator: null,
      outlineMats: [], mats: [], color: isPlayer ? PLAYER_COLOR : (ENEMY_LOOK[type]?.color ?? 0xffffff),
      height: isPlayer ? 1.7 : (def ? def.height : 1.6), radius: isPlayer ? 0.4 : (def ? def.radius : 0.4),
      quat: new THREE.Quaternion(), snap: true, dying: 0, state: '', stateT: 0,
      roll: 0, downUntil: 0, fallDead: null, overrideName: null, overrideUntil: 0,
      clip: null, token: 0, prevPos: new THREE.Vector3(), curPos: new THREE.Vector3(),
      curUp: new THREE.Vector3(0, 1, 0), curFacing: new THREE.Vector3(0, 0, 1), ent: null,
      stamp: 0, lastRed: -1, lastGold: 0, wasBroken: false, wasMarked: false,
      still: 0, fidget: null, fidgetAt: 0, fidgetEnd: 0, stillWith: null, draining: false,
      cutHold: false, cutPending: false,
      overUntil: 0, chargeAt: 0, swat: 0,  // upper-body layer: when its reaction ends, seconds into the charge, which hand swats next
      swap: null, putAway: [],            // weapon swap (render/weaponSwap.js)
      lod: 0, phase: phaseCount++ & 1, seen: true, exact: false, far: false   // detail, posing (see render)
    };
    // The blob shadow is drawn with the others (render, end): this object only holds its place, turn and size.
    const shadow = new THREE.Object3D();
    shadow.quaternion.copy(FLAT_Q);
    shadow.position.y = 0.02;
    shadow.scale.setScalar(vis.radius * 4.5);
    shadow.userData.shadow = true;
    root.add(shadow);
    vis.shadow = shadow;
    addCapsule(vis);
    loadRig(vis);
    return vis;
  }

  // Swaps the capsule for the rig when it is there. A load that comes too late (the visual was pooled) is ignored.
  function loadRig(vis) {
    const token = ++vis.token;
    const model = vis.kind === 'player' ? 'alexis' : vis.type === 'pawn' ? 'pawn' : null;
    const look = { color: vis.color, height: vis.height, build: ENEMY_LOOK[vis.type]?.build };
    Promise.resolve(model ? rigApi.loadCharacter(model) : rigApi.createStickFigure(look))
      .then((rig) => { if (vis.token === token) attachRig(vis, rig); })
      .catch((err) => console.warn('[black-king] rig load failed for', vis.key, err));
  }

  function attachRig(vis, rig) {
    const obj = rig.root;
    rig.setColor(vis.color);
    if (vis.body) {
      vis.root.remove(vis.body);
      vis.body.traverse((o) => { if (o.material && o.material.dispose) o.material.dispose(); });
      vis.body = null;
      vis.mats = [];
      vis.outlineMats = [];
    }
    const meshes = [];
    obj.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const c = m.material && m.material.color ? m.material.color.getHex() : vis.color;
      const mat = toonMaterial(c, { owned: true });
      m.material = mat;
      vis.mats.push(mat);
      addOutline(vis, m);
    }
    // The animator reads the rest pose in world space, so make it before the rig joins the turned actor root.
    vis.animator = makeAnimator(rig);
    vis.root.add(obj);
    vis.body = obj;
    vis.rig = rig;
    vis.clip = null;
    rig.setDetail(vis.lod);
  }

  function spawnVisual(kind, type, ent) {
    const key = kind === 'player' ? 'player' : `enemy:${type}`;
    const list = pool.get(key);
    let vis = list && list.length ? list.pop() : null;
    if (vis) {
      scene.add(vis.root);
      vis.root.visible = true;
      vis.dying = 0;
      vis.overrideName = null;
      vis.snap = true;
      vis.clip = null;
      vis.lastRed = -1;
      vis.wasBroken = false;
      vis.wasMarked = false;
      for (const m of vis.outlineMats) m.color.setHex(COLORS.inkOutline);   // the last one may have died broken
      vis.cutHold = false;
      vis.cutPending = false;
      vis.thrown = false;
      vis.overUntil = 0;
      vis.chargeAt = 0;
      vis.state = '';
      vis.downUntil = 0;
      vis.fallDead = null;
      vis.stillWith = null;   // the wait for a fidget starts over (poser.js stand)
      vis.bladeCut = null;
      vis.root.scale.setScalar(1);
      vis.squash = 0;
      applyDetail(vis, 0);
      if (vis.animator) vis.animator.reset();
    } else {
      vis = buildVisual(kind, type);
    }
    vis.ent = ent;
    vis.prevPos.copy(ent.pos);
    vis.curPos.copy(ent.pos);
    vis.curUp.copy(ent.up);
    if (ent.facing) vis.curFacing.copy(ent.facing);
    live.set(kind === 'player' ? 'player' : ent.id, vis);
    return vis;
  }

  // The body's level of detail (render/figureView.js). A figure without a rig yet keeps it for later.
  function applyDetail(vis, level) {
    if (vis.rig && level !== vis.lod) vis.rig.setDetail(level);
    vis.lod = level;
  }

  // A figure that is posed whether or not the camera sees it: the player, and an enemy in a state with its own picture
  // (an Abuse, a tow, a tether, a cut or dying body, a fuse or a dropped weapon).
  function mustPose(vis, ent) {
    if (vis.kind === 'player') return true;
    const p = live.get('player')?.ent;
    return ent.state === 'abused' || ent.state === 'towed' || vis.cutHold || vis.cutPending || vis.dying > 0 || !!ent.fuse || !!ent.dropped
      || (!!p && (p.tetherId === ent.id || (!!p.tow && p.tow.id === ent.id)));
  }

  function release(vis) {
    swap.drop(vis);
    scene.remove(vis.root);
    vis.root.visible = false;
    vis.cutHold = false;
    vis.cutPending = false;
    vis.ent = null;
    live.delete(vis.kind === 'player' ? 'player' : vis.id);
    let list = pool.get(vis.key);
    if (!list) { list = []; pool.set(vis.key, list); }
    list.push(vis);
  }

  function setOverride(vis, name, duration, phases) {
    const clip = clips[name];
    if (!clip || !vis.animator) { vis.overrideName = null; return; }
    vis.overrideName = name;
    vis.bladeCut = null;   // a cut that was still waiting gives way
    vis.overrideUntil = worldTime + Math.max(0.05, duration || clip.duration || 0.3);
    vis.clip = name;
    vis.overUntil = 0;
    vis.animator.stopOver(0.05);
    vis.animator.legYaw = 0;
    vis.animator.play(clip, { duration: duration || undefined, phases, fade: phases ? Math.min(0.08, phases[0] * 0.5) : 0.08 });
  }

  function clearOverride(vis) { vis.overrideName = null; }

  // Blade mode: the cut that is waiting. The stance goes on where it ends.
  function startCut(vis) {
    setOverride(vis, vis.bladeCut, 0.3);
    vis.bladeAt = vis.bladeFrom + 180;
  }

  function playPair(vis, pair, duration) {
    if (!pair || !vis.animator) return;
    vis.clip = '__pair';
    vis.overrideName = '__pair';
    vis.overrideUntil = worldTime + Math.max(0.05, duration || 0.5);
    vis.overUntil = 0;
    vis.animator.stopOver(0);
    vis.animator.legYaw = 0;
    vis.animator.play(pair, { duration: duration || undefined, fade: 0.05 });
  }

  // An enemy attack: wind-up, blow and recovery lengths come from the move's own numbers.
  function playAttack(vis, look, e) {
    const id = e.attack || e.spell;
    const step = vis.ent.ai?.step || 0;
    const a = look?.attacks?.[step > 0 ? `${id}${step + 1}` : id];
    if (!a) { setOverride(vis, oneOf((look?.clips?.windup || ENEMY_CLIPS.windup).clip, 0), e.duration); return; }
    if (a.contact) { setOverride(vis, a.clip, e.duration / a.contact); return; }
    // The damage lands as the wind-up ends (or `late` seconds into the strike), so the blow starts a moment before.
    const windup = e.duration + (a.late || 0), lead = Math.min(0.16, windup * 0.28);
    setOverride(vis, a.clip, windup + a.rest, [windup - lead, lead + 0.03, a.rest]);
  }

  function handleEvent(e, world) {
    const player = live.get('player');
    switch (e.type) {
      // Pressed flat by a blow from above (data/weapons: squash). Hit-stop holds it there.
      case 'hit': {
        const at = world.player.attack, vis = live.get(e.enemyId);
        if (vis && e.amount > 0 && at?.def.squash && at.weapon === e.weapon) {
          vis.squash = at.def.squash;
          vis.squashT = 0;
        }
        break;
      }
      case 'swing': {
        // Damage and hit-stop land on the first active step, so the blade must be through its arc by then:
        // the clip's contact part plays over the last quarter of the start-up.
        const at = world.player.attack;
        // A `paced` move acts out its whole active part (three turns, three blows), so that part keeps its own length.
        const lead = at && !at.def.paced ? at.startup * 0.28 : 0;
        if (player) setOverride(player, e.clip, e.duration, !at ? undefined
          : at.def.paced ? [at.startup, at.active, at.recovery]
          : [at.startup - lead, lead + 0.02, at.active + at.recovery - 0.02]);
        break;
      }
      case 'abuseStart': {
        const pair = clips[e.clip];
        if (player && pair) playPair(player, pair.attacker, e.duration);
        const vic = live.get(e.enemyId);
        if (vic && pair) playPair(vic, pair.victim, e.duration);
        break;
      }
      // Mashed: the middle of the clip again. Its first and last pose are the same, so this is a jump nobody sees.
      case 'abuseLoop':
        for (const vis of [player, live.get(e.enemyId)]) {
          if (vis && vis.overrideName === '__pair') { vis.animator.jump(e.time); vis.overrideUntil += e.back; }
        }
        break;
      // Not mashed: a jump ahead, to its last blow.
      case 'abuseSkip':
        for (const vis of [player, live.get(e.enemyId)]) {
          if (vis && vis.overrideName === '__pair') { vis.animator.jump(e.time); vis.overrideUntil -= e.cut; }
        }
        break;
      case 'abuseEnd': { const vic = live.get(e.enemyId); if (vic) clearOverride(vic); break; }
      case 'windup': {
        const vis = live.get(e.enemyId);
        if (vis) playAttack(vis, ENEMY_LOOK[vis.type], e);
        break;
      }
      case 'playerHurt':
        if (player && !player.ent.ninja && !e.stands) setOverride(player, poser.pick(player.ent.weapon, 'hurt'), 0.35);
        break;
      case 'parry':
        if (player && world.player.state !== 'abuse') {
          const name = poser.own(player.ent.weapon, 'parry');
          setOverride(player, name, clips[name].duration);
        }
        break;
      case 'deflect': if (player) (e.mode === 'run' ? react(player, 'runDeflect', 0.34) : swat(player)); break;
      case 'blocked': {
        if (player) block(player);
        const vis = live.get(e.enemyId);   // a small one's weapon bounces off the guard
        if (vis && ENEMIES[vis.type]?.squad) setOverride(vis, ENEMY_CLIPS.flinch.clip[0], 0.36);
        break;
      }
      // An ending of Fury Fugue: a loop goes on until the next clip takes over.
      case 'fugueClip':
        if (player) { setOverride(player, e.clip, e.loop ? undefined : e.duration); if (player.overrideName) player.overrideUntil = e.loop ? Infinity : worldTime + e.duration + 0.1; }
        break;
      case 'motifEnd': if (player && player.overrideUntil === Infinity) clearOverride(player); break;
      case 'cardTaken': case 'cardFetched': case 'cardStored': if (player) react(player, 'cardTake', 0.42); break;
      case 'cardThrown': if (player) react(player, 'cardThrow', 0.44); break;
      case 'cardEaten': if (player) react(player, 'cardEat', 0.7); break;
      case 'taunt': if (player) setOverride(player, e.clip, e.duration); break;
      case 'tauntEnd': if (player && !e.done && /_taunt_/.test(player.overrideName || '')) clearOverride(player); break;
      // A dodge shows at once, even out of a swing whose clip is still playing. ('dodge' only counts it, later.)
      case 'dodgeStart': if (player) setOverride(player, poser.dodgeClip(player.ent), TUNING.dodge.time); break;
      case 'land':
        if (player && e.speed > 6 && world.player.state === 'free' && !world.player.ninja && !player.swap
          && horizSpeed(player.ent) < 3) {
          setOverride(player, poser.pick(player.ent.weapon, 'land'), 0.25);
        }
        break;
      case 'enemyDied': { const vis = live.get(e.enemyId); if (vis && !vis.dying && !vis.cutHold) startDying(vis); break; }
      case 'weaponSwap':
        // Free to do it: the end of a swing or a landing gives way, so the whole swap is seen.
        if (player && world.player.state === 'free' && !world.player.taunt) clearOverride(player);
        if (player) swap.start(player, e.from, e.to);
        break;
      case 'cut': {
        // A final cut (the blast's) does nothing here: her pose is held by slashBlast.
        if (!player || e.final) break;
        const k = Math.round(bladeEnd(player.bladeAt ?? BLADE_REST, e.angle) / 45);
        player.bladeCut = `annihilate_cut_${((k % 8) + 8) % 8}`;
        player.bladeFrom = k * 45;
        // Her axe is somewhere else, and she is not in the middle of a cut: it goes there first (poser.js wind).
        if (line === undefined || player.overrideName || Math.abs(player.bladeAt - player.bladeFrom) < 25) startCut(player);
        break;
      }
      // The blast of the last slash: she holds her pose while it runs out over the board.
      case 'slashBlast': if (player) player.overrideUntil = worldTime + 3; break;
      // Its first quarter is the draw, so the strike falls on the cut.
      case 'slashDraw': if (player) setOverride(player, 'axe_lastSlash', e.duration * 4); break;
      default: break;
    }
  }

  // Plays one of her weapon's reactions: on the upper body while she moves, else on all of her.
  function react(vis, name, seconds) {
    const full = poser.own(vis.ent.weapon, name);
    if (!full || !vis.animator || (vis.overrideName && vis.ent.state === 'attack')) return;
    if (poser.react(vis, vis.ent, full, seconds, worldTime)) setOverride(vis, full, seconds);
  }

  // A blow on the guard: her weapon's two blocks take turns, on all of her unless she was walking behind the guard already
  // (the blow itself pushes her back, which is no walk).
  function block(vis) {
    vis.block ^= 1;
    const name = poser.own(vis.ent.weapon, vis.block ? 'block' : 'block2');
    if (!name || !vis.animator || (vis.overrideName && vis.ent.state === 'attack')) return;
    if (clips[vis.clip]?.speed) {
      react(vis, vis.block ? 'block' : 'block2', clips[name].duration);
    } else {
      setOverride(vis, name, clips[name].duration);
    }
  }

  // Knocks a shot aside. With two blades the hands take turns.
  function swat(vis) {
    vis.swat ^= 1;
    react(vis, vis.swat && poser.own(vis.ent.weapon, 'deflect2') ? 'deflect2' : 'deflect', 0.34);
  }

  // Where an enemy's body is, which during an Abuse can be far from its place in the sim. Null when it has no visual.
  const bodyOut = new THREE.Vector3();
  function bodyPos(id) {
    const vis = live.get(id), hips = vis && vis.rig && vis.rig.bones && vis.rig.bones.hips;
    return hips ? hips.getWorldPosition(bodyOut) : null;
  }

  // An Abuse has its own ending, often far from her: the body stays as the clip left it for a moment, then goes in the ink.
  const isPaired = (vis) => vis.overrideName === '__pair';
  const DEATH_LIE = 0.35, DEATH_FADE = 0.3;   // s: how long a body lies there after its death clip, and how long it takes to go
  function startDying(vis) {
    vis.thrown = isPaired(vis);
    if (vis.ent.popped) { vis.root.visible = false; vis.dying = 0.01; vis.thrown = true; return; }   // burst: nothing is left of it
    if (vis.thrown) { vis.dying = 0.12; return; }
    vis.overrideName = null;
    vis.clip = null;
    const player = vis.kind === 'player', names = player ? CLIP_NAMES.dead : (ENEMY_LOOK[vis.type]?.clips?.dead || ENEMY_CLIPS.dead).clip;
    const death = clips[oneOf(names, Math.random())];
    vis.dying = (death ? death.duration : 0.4) + DEATH_LIE + DEATH_FADE;
    if (!vis.animator || !death) return;
    vis.animator.speed = 1;
    vis.animator.legYaw = 0;
    vis.fallDead = null;
    // Killed in the air: it goes on tumbling, and the death clip picks up where the body is on the floor.
    if (!player && !vis.ent.grounded && Array.isArray(names)) {
      vis.fallDead = death;
      vis.dying = 9;
      vis.animator.play(clips[oneOf(ENEMY_CLIPS.launched.clip, Math.random())], { fade: 0.08 });
    } else {
      vis.animator.play(death, { fade: 0.05 });
    }
  }

  // Called once after every sim step, with that step's events.
  function step(world, events) {
    stamp++;
    worldTime = world.time;
    line = world.motif?.data?.blade?.angle;
    axeOut = !!(world.axe || world.motif?.data?.finish?.fly);
    enemyTimeScale = world.enemyTimeScale;
    here = world;

    // Player.
    let pv = live.get('player');
    if (!pv) pv = spawnVisual('player', 'alexis', world.player);
    syncEntity(pv, world.player);
    pv.stamp = stamp;

    // Enemies.
    for (const en of world.enemies) {
      let vis = live.get(en.id);
      // The sim keeps a dead enemy a little longer than its visual lasts. Do not bring it back.
      if (!vis && en.state === 'dead') continue;
      if (!vis) vis = spawnVisual('enemy', en.type, en);
      syncEntity(vis, en);
      vis.stamp = stamp;
      if (en.state === 'dead' && !vis.dying && !vis.cutHold) startDying(vis);
    }

    // Events after the sync, so a new visual exists when its first event arrives.
    for (const e of events) handleEvent(e, world);

    // Enemies that left the world release at once, unless they are dying.
    for (const [key, vis] of [...live]) {
      if (key !== 'player' && vis.stamp !== stamp && !vis.dying && !vis.cutPending) release(vis);
    }
  }

  function syncEntity(vis, ent) {
    vis.id = vis.kind === 'player' ? 'player' : ent.id;
    vis.ent = ent;
    vis.prevPos.copy(vis.curPos);
    vis.curPos.copy(ent.pos);
    vis.curUp.copy(ent.up);
    if (ent.facing) vis.curFacing.copy(ent.facing);
  }

  const oneOf = (names, roll) => (Array.isArray(names) ? names[Math.floor(roll * names.length)] : names);
  function clipFor(vis) {
    const ent = vis.ent;
    if (!ent) return CLIP_NAMES.idle;
    const look = ENEMY_LOOK[ent.type] || {};
    if (ent.state === 'act' && ent.ai?.act) return ent.ai.act.clip;
    if (ent.state === 'towed' && ent.carried) return ent.carried;
    if (ent.state === 'abused' && ent.pose) return FUGUE_POSES[ent.pose];
    if (ent.state === 'dazed' && ent.fuse) return 'pawn_holds';
    if (ent.state === 'disarmed' && ent.dropped) return DISARMED_CLIPS[ent.dropped.phase];
    const own = (ent.ai?.shieldBroken && look.brokenClips) || look.clips;
    const entry = (own && own[ent.state]) || ENEMY_CLIPS[ent.state] || ENEMY_CLIPS.idle;
    // A state that starts again (another hit during a flinch) draws a different clip, so every hit shows.
    if (vis.state !== ent.state) vis.roll = Math.random();
    else if (ent.stateTime < vis.stateT) vis.roll = (vis.roll + 0.34 + Math.random() * 0.32) % 1;
    vis.state = ent.state;
    vis.stateT = ent.stateTime;
    // Back on the floor after a launch: it gets up in its own time, also when the sim already has it walking.
    if (ent.state === 'launched') {
      if (ent.grounded && ent.ai?.airborne) { if (vis.downUntil <= worldTime) vis.downUntil = worldTime + DOWN_TIME; return entry.landed; }
      vis.downUntil = 0;
    } else if (vis.downUntil > worldTime && !INTERRUPTED.has(ent.state)) return ENEMY_CLIPS.launched.landed;
    const mood = !ent.antagonized && entry.moods && entry.moods[ent.mood];
    if (mood) return horizSpeed(ent) <= 0.5 ? oneOf(mood[0], vis.roll) : mood[1];
    if (!entry.move || horizSpeed(ent) <= 0.5) return oneOf(entry.clip, vis.roll);
    return (ent.antagonized && entry.enraged) || entry.move;
  }

  // Where the end of her whip is held: a small one by the ankle, a big one round the chest (sim/tow.js).
  function tetherOf(p) {
    if (p.tetherAt) return tetherAt.copy(p.tetherAt);
    if (p.tetherId != null) return (p.staged && bodyPos(p.tetherId)) || live.get(p.tetherId)?.root.position || null;
    const v = p.tow ? live.get(p.tow.id) : null;
    if (!v) return null;
    const b = v.rig?.bones?.[p.tow.anchor ? 'chest' : 'foot.L'];
    return b ? b.getWorldPosition(tetherAt) : v.root.position;
  }

  // Grabbed, disarmed, on the whip, or watching her with both hands busy: no weapon in its hand.
  const unarmed = (ent) => ent.state === 'abused' || !!ent.fuse || !!ent.dropped || ent.state === 'towed'
    || (ent.state === 'act' && ent.ai?.act?.name === 'watch');

  // Enemy legs follow the ground: step rate from speed, hips turned toward where it is really going.
  function walkLegs(vis, ent, clip, dt) {
    const A = vis.animator;
    if (!clip || !clip.speed) { A.speed = 1; A.legYaw = 0; return; }
    const f = ent.facing, vx = ent.vel.x, vz = ent.vel.z, v = Math.sqrt(vx * vx + vz * vz);
    let a = v > 0.3 ? Math.atan2(vx * f.z - vz * f.x, vx * f.x + vz * f.z) : 0, back = 1;
    if (Math.abs(a) > 1.7) { a -= Math.sign(a) * Math.PI; back = -1; }
    A.speed = back * Math.max(0.5, Math.min(1.8, v / clip.speed));
    A.legYaw += (Math.max(-1.35, Math.min(1.35, a)) - A.legYaw) * Math.min(1, dt * 10);
  }

  function dotUp(ent) { return ent.vel.x * ent.up.x + ent.vel.y * ent.up.y + ent.vel.z * ent.up.z; }
  function horizSpeed(ent) {
    const d = dotUp(ent);
    const x = ent.vel.x - ent.up.x * d, y = ent.vel.y - ent.up.y * d, z = ent.vel.z - ent.up.z * d;
    return Math.sqrt(x * x + y * y + z * z);
  }

  function updateTints(vis, ent, now) {
    const isPlayer = vis.kind === 'player';
    let red = 0, gold = 0;
    if (isPlayer) {
      if (ent.invincible) gold = 0.3 + 0.15 * Math.sin(now * 6);
    } else if (ent.antagonized) {
      red = 0.45;
    }
    const broken = !isPlayer && (ent.broken || ent.state === 'broken' || (!!here?.player.rageMode && ent.hp > 0));   // in Rage Mode she may Abuse anybody
    if (red !== vis.lastRed || gold > 0 || vis.lastGold !== 0) {
      for (const m of vis.mats) {
        if (red > 0) { m.emissive.copy(RED); m.emissiveIntensity = red; }
        else if (gold > 0) { m.emissive.copy(GOLD); m.emissiveIntensity = gold; }
        else { m.emissiveIntensity = 0; }
      }
      vis.lastRed = red;
      vis.lastGold = gold;
    }
    // A marked enemy (a cut in reach) pulses hot pink, over its purple. When the mark goes, the outline comes back.
    const marked = !isPlayer && !!cutIds && cutIds.has(vis.id);
    if (marked) {
      tmpC.copy(CUT_MARK).lerp(WHITE, 0.15 + 0.15 * Math.sin(now * 14));
      for (const om of vis.outlineMats) om.color.copy(tmpC);
      vis.wasMarked = true;
    } else if (broken || vis.wasBroken || vis.wasMarked) {
      // It fights on, so the outline never goes back to ink: it pulses between purple and a pale
      // one. A bishop is purple itself: pale only.
      if (broken) tmpC.copy(PURPLE).lerp(PALE, (ent.type === 'bishop' ? 0.75 : 0.25) + 0.25 * Math.sin(now * 8));
      else tmpC.copy(INK);
      for (const om of vis.outlineMats) om.color.copy(tmpC);
      vis.wasBroken = broken;
      vis.wasMarked = false;
    }
  }

  // Once per render frame. alpha is the fraction of the way to the next sim step.
  // animDt is 0 during hit-stop and pause, so poses freeze with the sim. camera: what is in view (null: all of it).
  // A figure out of view is not posed. A far one is posed on alternate frames only, and its clocks still run every frame.
  function render(alpha, dt, now = performance.now() / 1000, animDt = dt, camera = null) {
    frames++;
    const view = camera ? setView(frustum, camera) : null;
    const eye = camera ? camera.position : null;
    counts.inView = 0; counts.posed = 0; counts.levels.fill(0);
    for (const vis of live.values()) {
      const mid = tmpM.lerpVectors(vis.prevPos, vis.curPos, alpha).addScaledVector(vis.curUp, vis.height * 0.55);
      const dist = eye ? figureDistance(mid.distanceTo(eye), vis.height) : 0;
      vis.exact = mustPose(vis, vis.ent);   // an Abuse can throw the body far from its place in the sim, so these always count as seen
      vis.seen = !view || vis.exact || touches(frustum, mid, vis.height);
      vis.far = dist > FIGURES.half;
      if (vis.kind === 'enemy') {
        applyDetail(vis, detailFor(dist, vis.lod));
        if (vis.seen) counts.levels[vis.lod]++;
      }
      if (vis.seen) counts.inView++;
      draw(vis, alpha, dt, now, animDt);
      // An enemy with the camera inside it would fill the view, so it is not drawn. Out of view, it is not drawn either.
      if (view && vis.kind === 'enemy' && !vis.cutHold) vis.root.visible = vis.seen && mid.distanceTo(eye) > (here?.motif?.film ? FILM_CLEAR : EYE_CLEAR) + vis.radius;
    }
    // Dying visuals stay in `live` until they finish.
    for (const vis of [...live.values()]) {
      if (vis.dying > 0) {
        vis.dying -= animDt;
        if (vis.fallDead && (vis.ent.grounded || vis.dying < 6)) {
          vis.animator.play(vis.fallDead, { fade: 0.06 });
          vis.animator.seek(vis.fallDead.duration * 0.45, true);
          vis.dying = vis.fallDead.duration * 0.55 + DEATH_LIE + DEATH_FADE;
          vis.fallDead = null;
        }
        if (!vis.thrown) vis.root.scale.setScalar(Math.max(0.001, Math.min(1, vis.dying / DEATH_FADE)));
        if (vis.dying <= 0) release(vis);
      }
    }
    // The blob shadows: one instanced draw, for the figures whose roots are visible.
    let n = 0;
    for (const vis of live.values()) {
      if (!vis.root.visible || n === SHADOW_CAP) continue;
      vis.shadow.updateWorldMatrix(true, false);
      shadows.setMatrixAt(n++, vis.shadow.matrixWorld);
    }
    shadows.count = n;
    shadows.instanceMatrix.needsUpdate = true;
  }

  // Zero gravity: her whole body turns slowly about its middle. It straightens for an attack or
  // a taunt, and when gravity is back.
  function tumble(vis, ent, dt) {
    const want = ent.drifting ? (ent.state === 'attack' || ent.taunt ? 0.15 : 1) : 0;
    const w = vis.tumble = (vis.tumble || 0) + (want - (vis.tumble || 0)) * (1 - Math.exp(-dt * (want < 0.5 ? 14 : 4)));
    if (vis.rig) vis.rig.floating = !!ent.drifting;
    vis.shadow.quaternion.copy(FLAT_Q);
    if (w < 0.01) { vis.tumbleAt = 0; return; }
    const t = vis.tumbleAt = (vis.tumbleAt || 0) + dt;
    tmpE.set(w * (-0.2 + 0.34 * Math.sin(t * 1.1)), w * 0.3 * Math.sin(t * 0.6), w * 0.55 * Math.sin(t * 0.85));
    tmpQ.setFromEuler(tmpE);
    tmpV.set(0, 0.95, 0).applyQuaternion(vis.root.quaternion);
    vis.root.position.add(tmpV);
    vis.root.quaternion.multiply(tmpQ);
    tmpV.set(0, 0.95, 0).applyQuaternion(vis.root.quaternion);
    vis.root.position.sub(tmpV);
    // The shadow hangs on the body, so the same turn is taken back out of it.
    tmpQ.invert();
    vis.shadow.position.set(0, vis.shadow.position.y - 0.95, 0).applyQuaternion(tmpQ);
    vis.shadow.position.y += 0.95;
    vis.shadow.quaternion.premultiply(tmpQ);
  }

  // Flat, then too tall, then right again.
  function squash(vis, dt) {
    if (!vis.squash) return;
    vis.squashT += dt;
    const k = vis.squashT > 0.7 ? 0 : vis.squash * Math.exp(-5 * vis.squashT) * Math.cos(20 * vis.squashT);
    vis.root.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);
    if (!k) vis.squash = 0;
  }

  function draw(vis, alpha, dt, now, animDt) {
    const ent = vis.ent;
    if (!ent || vis.cutHold) return;
    tmpV.lerpVectors(vis.prevPos, vis.curPos, alpha);
    vis.root.position.copy(tmpV);
    if (orientQuat(tmpQ, vis.curUp, vis.curFacing)) {
      if (vis.snap) { vis.quat.copy(tmpQ); vis.snap = false; }
      else vis.quat.slerp(tmpQ, 1 - Math.exp(-dt * 25));
    }
    vis.root.quaternion.copy(vis.quat);
    // The shadow stays on the floor below anyone in the air, and shrinks with height, so height can be read. Its own
    // height is that of the flat board: the material lifts it onto the hills.
    const upright = ent.up.y > 0.9, floor = upright ? groundAt(here, tmpV.x, tmpV.z) : 0;
    if (vis.shadow) {
      vis.shadow.position.set(0, 0.025 - (upright ? vis.root.position.y : 0), 0);
      vis.shadow.scale.setScalar(vis.radius * 4.5 * Math.max(0.35, 1 - Math.max(0, upright ? vis.root.position.y - floor : 0) / 24));
    }
    if (vis.kind === 'player') tumble(vis, ent, animDt); else squash(vis, animDt);
    if (vis.overrideName && worldTime >= vis.overrideUntil) vis.overrideName = null;
    // An attack that was interrupted stops animating at once.
    if (vis.kind === 'enemy' && vis.overrideName !== '__pair' && INTERRUPTED.has(ent.state)) vis.overrideName = null;
    if (vis.overUntil && worldTime >= vis.overUntil) vis.overUntil = 0;
    // A landing gives way as soon as she moves. A taunt does not: she may still be sliding to a halt, or drifting.
    if (vis.kind === 'player' && vis.overrideName && ent.state === 'free' && !ent.taunt && horizSpeed(ent) > 1.5) vis.overrideName = null;
    if (vis.kind === 'player' && vis.overrideName && ent.state === 'attack' && ent.attack?.charging) vis.overrideName = null;
    const held = vis.kind === 'player' ? swap.update(vis, ent, animDt) : null;
    if (vis.kind === 'player' && vis.bladeCut && vis.dying <= 0 && (line === undefined || Math.abs(vis.bladeAt - vis.bladeFrom) < 10)) startCut(vis);
    if (vis.kind === 'player' && !vis.overrideName && vis.dying <= 0 && vis.animator && ent.weapon) poser.pose(vis, ent, animDt, line);
    else if (vis.dying <= 0 && !vis.overrideName) {
      const name = clipFor(vis);
      if (vis.clip !== name) {
        vis.clip = name;
        const clip = clips[name];
        if (clip && vis.animator) {
          vis.animator.play(clip, { fade: ent.state === 'flinch' || ent.state === 'launched' ? 0.05 : 0.12 });
          if (clip.loop && vis.kind === 'enemy') vis.animator.seek(Math.random() * clip.duration, true);   // a crowd out of step
        }
      }
      if (vis.animator) walkLegs(vis, ent, clips[name], animDt);
    }
    // Not standing about: the wait starts over (a swap is posed above, and rests after it).
    if (vis.kind === 'player' && (vis.overrideName || vis.dying > 0 || vis.swap)) poser.rest(vis);
    // Nothing to draw in her hand when she fights without a weapon, or in the moment after the axe has left it (render/axeFx.js).
    if (vis.rig && vis.rig.setWeapon) {
      vis.rig.setWeapon(vis.kind === 'player' ? (held === HAND || (held === 'axe' && axeOut) ? null : held)
        : unarmed(ent) ? null : ENEMY_LOOK[vis.type]?.weapon || null);
    }
    if (vis.kind === 'enemy') dress(vis, ent.quirk, ent.state === 'act' ? ent.ai?.act?.clip : null);
    if (vis.rig && vis.rig.setOffhand) {
      vis.rig.setOffhand(vis.kind === 'enemy' && !ent.ai?.shieldBroken ? ENEMY_LOOK[vis.type]?.offhand || null : null);
    }
    if (vis.animator && vis.animator.update) {
      // A slam from high up (attack.falling): she holds the blow until she is down.
      const falling = vis.kind === 'player' && ent.attack?.falling;
      if (falling) vis.overrideUntil = worldTime + ent.attack.recovery;
      const poseDt = falling ? 0 : vis.kind === 'enemy' && ent.state !== 'abused' ? animDt * enemyTimeScale : animDt;
      // Not posed: the clocks still run (update with pose false), and the rig waits for the next posed frame.
      const pose = vis.exact || (vis.seen && (!vis.far || ((frames + vis.phase) & 1) === 0));
      if (pose) counts.posed++;
      vis.animator.update(poseDt, pose);
      // No rocket on the tube once it has been fired.
      if (vis.rig.setLoaded) vis.rig.setLoaded(!(vis.kind === 'player' && ent.attack && ent.attack.shot));
      if (pose) {
        keepOffFloor(vis.rig, vis.curUp, vis.overrideName === '__pair' ? null
          : ent.grounded ? vis.root.position.dot(vis.curUp)
          : vis.curUp.y > 0.9 ? floor : null);
        // Her whip is tied to the enemy she swings (Vengeful Vibrato).
        if (vis.kind === 'player') vis.rig.tether = tetherOf(ent);
        vis.rig.floor = floor;
        if (vis.rig.update) vis.rig.update(poseDt, vis.animator); // the whip's rope, the ball's chain
      }
    }
    updateTints(vis, ent, now);
  }

  // Enemy ids that a cut can reach now (a Set), or null. They get the cut outline.
  let cutIds = null;
  function mark(ids) { cutIds = ids || null; }

  // Cut bodies. 'hold': frozen in place, still shown. 'hide': out of sight, no death animation. 'die': the normal
  // death, for a body that cannot be cut. Returns false when the enemy has no visual.
  function markCut(id, mode) {
    const vis = live.get(id);
    if (!vis) return false;
    if (mode === 'hold') {
      vis.cutHold = true;
      vis.cutPending = true;
      vis.overrideName = null;
      vis.clip = null;
    } else if (mode === 'hide') {
      vis.root.visible = false;
      vis.cutPending = false;
    } else if (mode === 'die') {
      vis.cutHold = false;
      vis.cutPending = false;
      vis.root.visible = true;
      if (!vis.dying) startDying(vis);
    }
    return true;
  }

  return {
    step,
    render,
    markCut,
    mark,
    stats() {
      return {
        visuals: live.size, pooled: [...pool.values()].reduce((n, l) => n + l.length, 0),
        inView: counts.inView, posed: counts.posed, levels: [...counts.levels],
      };
    },
    reset() {
      for (const vis of [...live.values()]) release(vis);
    },
    bodyPos,
    visual(id) { return live.get(id) || null; }
  };
}
