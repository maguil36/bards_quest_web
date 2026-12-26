// actors.js: visuals for Alexis and every enemy id. Positions interpolate between sim steps, orientation follows
// up and facing with quaternions, clips come from state and events, and finished visuals go back into a pool.
// Characters use the rig (models/<name>.glb or the stick figure) when render/rig.js exists, else a capsule.
import * as THREE from '../vendor/three.module.js';
import { toonMaterial, outlineMaterial, blobShadowTexture } from './toon.js';
import { orientQuat } from './trails.js';
import { PLAYER_COLOR, COLORS, CLIP_NAMES, ENEMY_CLIPS } from '../data/visuals.js';
import { ENEMIES } from '../data/enemies.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';

const INTERRUPTED = new Set(['flinch', 'launched', 'stagger', 'broken']);

const EYE_CLEAR = 0.9; // m from the camera to an enemy's surface before it is hidden
const INK = new THREE.Color(COLORS.inkOutline);
const PURPLE = new THREE.Color(COLORS.brokenOutline);
const RED = new THREE.Color(COLORS.antagonized);
const GOLD = new THREE.Color(COLORS.invincible);
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpC = new THREE.Color();
const shadowGeo = new THREE.PlaneGeometry(1, 1);
let shadowMat = null;
const OUTLINE = 0.022;

function getShadowMat() {
  if (!shadowMat) shadowMat = new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 });
  return shadowMat;
}

export function createActors({ scene, rig: rigApi = null, animator: makeAnimator = null, clips = {} }) {
  const live = new Map(); // 'player' or enemy id -> visual
  const pool = new Map(); // pool key -> [visual]
  let stamp = 0;
  let worldTime = 0;
  let enemyTimeScale = 1;

  function addOutline(vis, mesh) {
    const om = outlineMaterial(COLORS.inkOutline, OUTLINE);
    let o;
    if (mesh.isSkinnedMesh) {
      o = new THREE.SkinnedMesh(mesh.geometry, om);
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
      quat: new THREE.Quaternion(), snap: true, dying: 0, overrideName: null, overrideUntil: 0,
      clip: null, token: 0, prevPos: new THREE.Vector3(), curPos: new THREE.Vector3(),
      curUp: new THREE.Vector3(0, 1, 0), curFacing: new THREE.Vector3(0, 0, 1), ent: null, stamp: 0, lastRed: -1, lastGold: 0, wasBroken: false,
      cutHold: false, cutPending: false
    };
    const shadow = new THREE.Mesh(shadowGeo, getShadowMat());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    shadow.scale.setScalar(vis.radius * 4.5);
    shadow.renderOrder = 1;
    shadow.userData.shadow = true;
    root.add(shadow);
    vis.shadow = shadow;
    addCapsule(vis);
    loadRig(vis);
    return vis;
  }

  // Swap the capsule for the rig when it loads. Stale loads (the visual was pooled) are ignored.
  function loadRig(vis) {
    if (!rigApi) return;
    const token = ++vis.token;
    let p = null;
    try {
      if (vis.kind === 'player') p = rigApi.loadCharacter && rigApi.loadCharacter('alexis');
      else if (vis.type === 'pawn' && rigApi.loadCharacter) p = rigApi.loadCharacter('pawn');
      else if (rigApi.createStickFigure) p = rigApi.createStickFigure({ color: vis.color, scale: 1, height: vis.height, build: ENEMY_LOOK[vis.type]?.build });
    } catch (err) {
      console.warn('[black-king] rig failed for', vis.key, err);
      return;
    }
    if (!p) return;
    Promise.resolve(p).then((rig) => {
      if (vis.token !== token || !rig) return;
      attachRig(vis, rig);
    }).catch((err) => console.warn('[black-king] rig load failed for', vis.key, err));
  }

  function attachRig(vis, rig) {
    const obj = rig.root || rig;
    if (!obj || !obj.isObject3D) return;
    if (rig.setColor) rig.setColor(vis.color);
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
    vis.animator = makeAnimator ? makeAnimator(rig) : null;
    vis.root.add(obj);
    vis.body = obj;
    vis.rig = rig;
    vis.clip = null;
  }

  function spawnVisual(kind, type, ent) {
    const key = kind === 'player' ? 'player' : `enemy:${type}`;
    const list = pool.get(key);
    let vis = list && list.length ? list.pop() : null;
    if (vis) {
      vis.root.visible = true;
      vis.dying = 0;
      vis.overrideName = null;
      vis.snap = true;
      vis.clip = null;
      vis.lastRed = -1;
      vis.wasBroken = false;
      for (const m of vis.outlineMats) m.color.setHex(COLORS.inkOutline);   // the last one may have died broken
      vis.cutHold = false;
      vis.cutPending = false;
      vis.root.scale.setScalar(1);
      if (vis.animator && vis.animator.reset) vis.animator.reset();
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

  function release(vis) {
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
    vis.overrideUntil = worldTime + Math.max(0.05, duration || clip.duration || 0.3);
    vis.clip = name;
    vis.animator.play(clip, { duration: duration || undefined, phases, fade: phases ? Math.min(0.08, phases[0] * 0.5) : 0.08 });
  }

  function clearOverride(vis) { vis.overrideName = null; }

  function playPair(vis, pair, duration) {
    if (!pair || !vis.animator) return;
    vis.clip = '__pair';
    vis.overrideName = '__pair';
    vis.overrideUntil = worldTime + Math.max(0.05, duration || 0.5);
    vis.animator.play(pair, { duration: duration || undefined, fade: 0.05 });
  }

  function handleEvent(e, world) {
    const player = live.get('player');
    switch (e.type) {
      case 'swing': {
        // Damage and hit-stop land on the first active step, so the blade must be through its arc by then:
        // the clip's contact part plays over the last quarter of the start-up.
        const at = world.player.attack;
        const lead = at ? at.startup * 0.28 : 0;
        if (player) setOverride(player, e.clip, e.duration, at ? [at.startup - lead, lead + 0.02, at.active + at.recovery - 0.02] : undefined);
        break;
      }
      case 'abuseStart': {
        const pair = clips[e.clip];
        if (player && pair) playPair(player, pair.attacker, e.duration);
        const vic = live.get(e.enemyId);
        if (vic && pair) playPair(vic, pair.victim, e.duration);
        break;
      }
      case 'abuseEnd': { const vic = live.get(e.enemyId); if (vic) clearOverride(vic); break; }
      case 'windup': {
        const vis = live.get(e.enemyId);
        if (!vis) break;
        const look = ENEMY_LOOK[vis.type];
        const whole = look?.attacks?.[e.attack || e.spell];
        if (whole) setOverride(vis, whole.clip, e.duration / whole.contact);
        else setOverride(vis, (look?.clips?.windup || ENEMY_CLIPS.windup).clip, e.duration);
        break;
      }
      case 'playerHurt': if (player) setOverride(player, CLIP_NAMES.hurt, 0.35); break;
      case 'jump': if (player && e.air) setOverride(player, CLIP_NAMES.airJump, 0.35); break;
      case 'parry': if (player && world.player.state !== 'abuse') setOverride(player, CLIP_NAMES.parry, 0.3); break;
      case 'antagonized': if (player && world.player.state === 'free') setOverride(player, CLIP_NAMES.taunt, 0.5); break;
      case 'dodge': if (player) setOverride(player, CLIP_NAMES.dodge, 0.35); break;
      case 'land': if (player && e.speed > 6) setOverride(player, CLIP_NAMES.land, 0.25); break;
      case 'enemyDied': { const vis = live.get(e.enemyId); if (vis && !vis.dying && !vis.cutHold) startDying(vis); break; }
      case 'cut': {
        if (!player) break;
        if (e.final) setOverride(player, 'annihilate_slash', 0.9);
        else setOverride(player, 'annihilate_cut', 0.3);
        break;
      }
      default: break;
    }
  }

  function startDying(vis) {
    vis.dying = 0.9;
    vis.overrideName = null;
    vis.clip = null;
    const death = clips[vis.kind === 'player' ? CLIP_NAMES.dead : (ENEMY_LOOK[vis.type]?.clips?.dead || ENEMY_CLIPS.dead).clip];
    if (vis.animator && death) vis.animator.play(death, { duration: 0.6, fade: 0.05 });
  }

  // Called once after every sim step, with that step's events.
  function step(world, events) {
    stamp++;
    worldTime = world.time;
    enemyTimeScale = world.enemyTimeScale;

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

  function clipFor(vis) {
    const ent = vis.ent;
    if (!ent) return CLIP_NAMES.idle;
    if (vis.kind === 'player') {
      switch (ent.state) {
        case 'dead': return CLIP_NAMES.dead;
        case 'hurt': return CLIP_NAMES.hurt;
        case 'block': return CLIP_NAMES.block;
        case 'dodge': return CLIP_NAMES.dodge;
        case 'attack':
          if (ent.attack?.aiming && clips[`${ent.weapon}_aim`]) return `${ent.weapon}_aim`;
          // Blade mode (Raucous Ritardando) holds the attack state with no attack.
          if (!ent.attack) return 'annihilate_stance';
          return CLIP_NAMES.idle;
        case 'abuse': return CLIP_NAMES.idle;
        default: break;
      }
      if (ent.flying) return horizSpeed(ent) > 6 ? 'fly_fast' : horizSpeed(ent) > 0.6 ? 'fly_move' : 'fly_idle';
      if (!ent.grounded) return dotUp(ent) > 0 ? CLIP_NAMES.jump : CLIP_NAMES.fall;
      return horizSpeed(ent) > 0.6 ? CLIP_NAMES.run : CLIP_NAMES.idle;
    }
    const look = ENEMY_LOOK[ent.type] || {};
    const own = (ent.ai?.shieldBroken && look.brokenClips) || look.clips;
    const entry = (own && own[ent.state]) || ENEMY_CLIPS[ent.state] || ENEMY_CLIPS.idle;
    if (!entry.move || horizSpeed(ent) <= 0.5) return entry.clip;
    return (ent.antagonized && entry.enraged) || entry.move;
  }

  function dotUp(ent) { return ent.vel.x * ent.up.x + ent.vel.y * ent.up.y + ent.vel.z * ent.up.z; }
  function horizSpeed(ent) {
    const d = dotUp(ent);
    const x = ent.vel.x - ent.up.x * d, y = ent.vel.y - ent.up.y * d, z = ent.vel.z - ent.up.z * d;
    return Math.hypot(x, y, z);
  }

  function updateTints(vis, ent, now) {
    const isPlayer = vis.kind === 'player';
    let red = 0, gold = 0;
    if (isPlayer) {
      if (ent.invincible) gold = 0.3 + 0.15 * Math.sin(now * 6);
    } else if (ent.antagonized) {
      red = 0.45;
    }
    const broken = !isPlayer && (ent.broken || ent.state === 'broken');
    if (red !== vis.lastRed || gold > 0 || vis.lastGold !== 0) {
      for (const m of vis.mats) {
        if (red > 0) { m.emissive.copy(RED); m.emissiveIntensity = red; }
        else if (gold > 0) { m.emissive.copy(GOLD); m.emissiveIntensity = gold; }
        else { m.emissiveIntensity = 0; }
      }
      vis.lastRed = red;
      vis.lastGold = gold;
    }
    if (broken || vis.wasBroken) {
      const k = broken ? 0.5 + 0.5 * Math.sin(now * 8) : 0;
      tmpC.copy(INK).lerp(PURPLE, k);
      for (const om of vis.outlineMats) om.color.copy(tmpC);
      vis.wasBroken = broken;
    }
  }

  // Once per render frame. alpha is the fraction of the way to the next sim step.
  // animDt is 0 during hit-stop and pause, so poses freeze with the sim.
  function render(alpha, dt, now = performance.now() / 1000, animDt = dt, eye = null) {
    for (const vis of live.values()) {
      draw(vis, alpha, dt, now, animDt);
      // An enemy with the camera inside it would fill the view, so it is not drawn.
      if (eye && vis.kind === 'enemy' && !vis.cutHold) {
        tmpV.copy(vis.root.position).addScaledVector(vis.curUp, vis.height * 0.55);
        vis.root.visible = tmpV.distanceTo(eye) > EYE_CLEAR + vis.radius;
      }
    }
    // Dying visuals stay in `live` until they finish.
    for (const vis of [...live.values()]) {
      if (vis.dying > 0) {
        vis.dying -= animDt;
        const k = Math.max(0.001, vis.dying / 0.9);
        vis.root.scale.setScalar(k);
        if (vis.dying <= 0) release(vis);
      }
    }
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
    // The shadow stays on the floor below anyone in the air, and shrinks with height, so height can be read.
    if (vis.shadow) {
      const above = ent.up.y > 0.9 ? Math.max(0, vis.root.position.y) : 0;
      vis.shadow.position.y = 0.02 - above;
      vis.shadow.scale.setScalar(vis.radius * 4.5 * Math.max(0.35, 1 - above / 24));
    }
    if (vis.overrideName && worldTime >= vis.overrideUntil) vis.overrideName = null;
    // An attack that was interrupted stops animating at once.
    if (vis.kind === 'enemy' && vis.overrideName !== '__pair' && INTERRUPTED.has(ent.state)) vis.overrideName = null;
    if (vis.dying <= 0 && !vis.overrideName) {
      const name = clipFor(vis);
      if (vis.clip !== name) {
        vis.clip = name;
        const clip = clips[name];
        if (clip && vis.animator) vis.animator.play(clip, { fade: 0.12 });
      }
    }
    if (vis.rig && vis.rig.setWeapon) vis.rig.setWeapon(vis.kind === 'player' ? ent.weapon : ent.state === 'abused' ? null : ENEMY_LOOK[vis.type]?.weapon || null);   // a grabbed enemy drops its weapon
    if (vis.rig && vis.rig.setOffhand) vis.rig.setOffhand(vis.kind === 'enemy' && !ent.ai?.shieldBroken ? ENEMY_LOOK[vis.type]?.offhand || null : null);
    if (vis.animator && vis.animator.update) {
      const poseDt = vis.kind === 'enemy' && ent.state !== 'abused' ? animDt * enemyTimeScale : animDt;
      vis.animator.update(poseDt);
      // Her whip is tied to the enemy she swings (Vengeful Vibrato).
      if (vis.kind === 'player') vis.rig.tether = ent.tetherId != null ? live.get(ent.tetherId)?.root.position || null : null;
      if (vis.rig.update) vis.rig.update(poseDt, vis.animator); // the whip's rope, the ball's chain
    }
    updateTints(vis, ent, now);
  }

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
    stats() { return { visuals: live.size, pooled: [...pool.values()].reduce((n, l) => n + l.length, 0) }; },
    reset() {
      for (const vis of [...live.values()]) release(vis);
    },
    visual(id) { return live.get(id) || null; }
  };
}
