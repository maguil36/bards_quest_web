// main.js: start-up, the fixed-step loop, listener order and the window.BlackKing debug surface.
// Optional modules (ui, audio, input, rig, animator, anims) load with a guarded import. A missing one falls back to a
// no-op, and the page logs one warning that lists them.
import { createWorld, step, emptyInput, DT } from './sim/world.js';
import { createScene } from './render/scene.js';
import { createCamera } from './render/camera.js';
import { createSkaia } from './render/skaia.js';
import { addLights } from './render/toon.js';
import { createActors } from './render/actors.js';
import { createEffects } from './render/effects.js';
import { createTrails } from './render/trails.js';
import { warmClips } from './anims/choreo.js';
import { createTempestFx } from './render/tempestFx.js';
import { createRitardandoFx } from './render/ritardandoFx.js';
import { createFugueFx } from './render/fugueFx.js';
import { createVibratoFx } from './render/vibratoFx.js';
import { createCrescendoFx } from './render/crescendoFx.js';
import { createStuckArrows } from './render/stuckArrows.js';
import { abortMotif } from './sim/motifs/index.js';
import { FRAYMOTIFS } from './data/fraymotifs.js';
import { BUDGET } from './data/visuals.js';

// The enemy spawner is loaded lazily, so the page still starts while the sim's enemy module is incomplete.
let enemySim = null;
import('./sim/enemies/index.js').then((m) => { enemySim = m; }, (err) => console.warn('[black-king] sim/enemies not loaded:', err.message));

const OPTIONAL = [
  ['input', './input/input.js'],
  ['hud', './ui/hud.js'],
  ['deckWindow', './ui/deckWindow.js'],
  ['chargeRing', './ui/chargeRing.js'],
  ['overkill', './ui/overkill.js'],
  ['crosshair', './ui/crosshair.js'],
  ['debug', './ui/debug.js'],
  ['audio', './audio/audio.js'],
  ['rig', './render/rig.js'],
  ['animator', './render/animator.js'],
  ['anims', './anims/index.js']
];

// Pause presses this close to a lost pointer lock are the same Esc press arriving late, so they are ignored.
const LOCK_PRESS_WINDOW_MS = 400;

async function loadOptional() {
  const mods = {};
  const missing = [];
  for (const [name, path] of OPTIONAL) {
    try {
      mods[name] = await import(path);
    } catch (err) {
      missing.push(`${name} (${err && err.message ? err.message : err})`);
      mods[name] = null;
    }
  }
  if (missing.length) console.warn(`[black-king] optional modules not loaded, using fallbacks: ${missing.join('; ')}`);
  return mods;
}

function showError(message) {
  const el = document.getElementById('error');
  el.textContent = message;
  el.hidden = false;
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const sceneName = params.get('scene') || 'demo';
  const seed = Number(params.get('seed')) || 1;
  const debug = params.get('debug') === '1';
  const numbers = params.get('numbers') === '1';

  const mods = await loadOptional();
  const canvas = document.getElementById('view');
  const view = createScene(canvas);
  addLights(view.scene);
  const skaia = createSkaia(view.scene);
  const camera = createCamera(view.camera);
  const effects = createEffects(view.scene, view.camera, { numbers, domLayer: document.getElementById('fx-layer') });
  const trails = createTrails(view.scene);
  const tempestFx = createTempestFx(view.scene);
  const ritardando = createRitardandoFx(view.scene, view.camera);
  const fugueFx = createFugueFx(view.scene);
  const vibratoFx = createVibratoFx(view.scene);
  const stuckArrows = createStuckArrows(view.scene);
  const actors = createActors({
    scene: view.scene,
    rig: mods.rig,
    animator: mods.animator && mods.animator.createAnimator ? mods.animator.createAnimator : null,
    clips: (mods.anims && mods.anims.CLIPS) || {}
  });
  trails.attach(actors);
  const toWarm = Object.values((mods.anims && mods.anims.CLIPS) || {}).flatMap((c) => (c.attacker ? [c.attacker, c.victim] : [c]));
  const crescendoFx = createCrescendoFx(view.scene);
  const input = mods.input && mods.input.createInput ? mods.input.createInput(canvas) : null;
  const hud = mods.hud && mods.hud.createHud ? mods.hud.createHud(document.getElementById('hud')) : null;
  const crosshair = mods.crosshair && mods.crosshair.createCrosshair ? mods.crosshair.createCrosshair() : null;
  const audio = mods.audio && mods.audio.createAudio ? mods.audio.createAudio() : null;
  const hudRoot = document.getElementById('hud');
  const deckWin = mods.deckWindow && mods.deckWindow.createDeckWindow ? mods.deckWindow.createDeckWindow(hudRoot, { onClose: (byClick) => closeDeck(byClick) }) : null;
  const overkill = mods.overkill && mods.overkill.createOverkill ? mods.overkill.createOverkill(hudRoot) : null;
  const chargeRing = mods.chargeRing && mods.chargeRing.createChargeRing ? mods.chargeRing.createChargeRing(hudRoot) : null;

  // Countdown length of each fraymotif: the track's length, read from the audio module.
  function motifLengths() {
    const out = {};
    for (const id of Object.keys(FRAYMOTIFS)) out[id] = audio ? audio.motifDuration(id) : undefined;
    return out;
  }

  let world = createWorld({ seed, scenario: sceneName, motifDurations: motifLengths() });
  let acc = 0;
  let speed = 1;
  let paused = false;
  let pausedByHidden = false;
  let lockLostAt = -Infinity;
  let wasLocked = false;
  let victoryShown = false;
  let deckOpen = false;   // the I window: the game is frozen while it shows, and no pause overlay
  let motifActive = false;
  let audioStarted = false;
  let lastDevice = null;
  const debugFlags = { hitboxes: false };

  const pauseBtn = document.getElementById('pause-btn');
  const startBtn = document.getElementById('start-btn');

  function setPaused(flag) {
    paused = !!flag;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    if (hud) hud.setPaused(paused);
    if (!paused) { last = performance.now(); startBtn.hidden = true; }
    if (audio && audio.setPaused) audio.setPaused(paused);
  }

  // The I window: opens during play, closes on I, Esc or Back, or on a click (which also takes the pointer back).
  const frozen = () => paused || deckOpen;
  function openDeck() {
    if (!deckWin || paused || deckOpen || victoryShown) return;
    deckOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    deckWin.open(world.player.weapon, !!(input && input.usingGamepad));
    if (audio && audio.setPaused) audio.setPaused(true);
  }
  function closeDeck(byClick) {
    if (!deckOpen) return;
    deckOpen = false;
    deckWin.close();
    if (audio && audio.setPaused) audio.setPaused(paused);
    last = performance.now();
    if (byClick && input) input.requestLock();
  }
  // While the window is open, only its keys count: weapon steps and numbers pick (never swap), I and Esc close.
  function deckPress(pressed) {
    if (pressed.deck || pressed.pause) { closeDeck(false); return; }
    if (pressed.weaponNext) deckWin.press('weaponNext');
    if (pressed.weaponPrev) deckWin.press('weaponPrev');
    for (let i = 1; i <= 7; i++) if (pressed[`weapon${i}`]) deckWin.press(`weapon${i}`);
  }

  // Pause press: pause during play, resume when paused (except a late press from a lost pointer lock).
  function onPausePress() {
    if (!paused) { setPaused(true); return; }
    if (performance.now() - lockLostAt < LOCK_PRESS_WINDOW_MS) return;
    setPaused(false);
  }

  // Music: the battle loop plays unless a fraymotif track is playing.
  function resumeMusic() {
    if (audio && !motifActive) audio.playMusic('battle');
  }

  function projectPoint(pos) {
    const v = projVec.set(pos.x, pos.y, pos.z);
    let best = null, bestD = 1.5 * 1.5;
    for (const e of world.enemies) {
      const d = (e.pos.x - pos.x) ** 2 + (e.pos.y - pos.y) ** 2 + (e.pos.z - pos.z) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) v.addScaledVector(best.up, 1.1); else v.y += 1.1;
    v.project(view.camera);
    const { width: w, height: h } = view.size;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: v.z < 1 && Math.abs(v.x) <= 1.2 && Math.abs(v.y) <= 1.2 };
  }
  const projVec = new (view.camera.position.constructor)();

  // One sim step: sample input, step, then every listener gets this step's events before the next step clears them.
  function simStep() {
    const sampled = input ? input.sample(camera.forward()) : null;
    const inp = sampled || emptyInput();
    inp.moveLook = camera.heading(world.player.up);   // the stick follows the view as it will be once it has rolled over
    if (inp.pressed && inp.pressed.deck) { openDeck(); return; }
    if (inp.pressed && inp.pressed.pause) { onPausePress(); return; }
    // Track lengths are read while no motif runs, so each countdown is fixed when it starts.
    if (audio && !world.motif) Object.assign(world.motifDurations, motifLengths());
    step(world, inp);
    const events = world.events;
    // An Abuse throws the body about, so its hits and its end show where the body is, not where the sim keeps it.
    for (const e of events) {
      if (e.type === 'beat') e.pos = trails.tip(world);   // the glint sits on her weapon
      if (e.type !== 'abuseHit' && !(e.type === 'enemyDied' && e.abused)) continue;
      const at = actors.bodyPos(e.enemyId);
      if (at) e.pos = { x: at.x, y: at.y - 0.8, z: at.z };
    }
    effects.handle(events, world);
    trails.handle(events, world);
    camera.handle(events);
    ritardando.handle(events, world, actors);   // before the actors, so a cut body is held before its death starts
    actors.step(world, events);
    if (audio) audio.handle(events, world);
    if (hud) hud.update(world, events, DT);
    if (crosshair) crosshair.handle(events);
    if (overkill) overkill.handle(events, world);
    for (const e of events) {
      if (e.type === 'motifStart') motifActive = true;
      if (e.type === 'motifEnd') { motifActive = false; resumeMusic(); }
      if (e.type === 'gameWon' && !victoryShown) {
        victoryShown = true;
        document.getElementById('victory').hidden = false;
        if (document.pointerLockElement) document.exitPointerLock();
      }
    }
  }

  // Paused: sample once per frame so the pause (or controller Start) button still works. Every other press is discarded.
  function pausedPoll() {
    const sampled = input ? input.sample(camera.forward()) : null;
    if (!sampled || !sampled.pressed) return;
    if (deckOpen) { deckPress(sampled.pressed); return; }
    if (sampled.pressed.pause) onPausePress();
  }

  // Adaptive resolution: frame interval over the last samples, with cooldowns for hysteresis.
  const samples = new Float32Array(BUDGET.sampleFrames);
  let sampleCount = 0;
  let sampleHead = 0;
  let cooldown = 0;
  let fpsFrames = 0;
  let fpsStart = performance.now();
  let fps = 0;
  let frameMs = 0;
  let last = performance.now();

  function adapt(ms, dt) {
    samples[sampleHead] = ms;
    sampleHead = (sampleHead + 1) % samples.length;
    if (sampleCount < samples.length) sampleCount++;
    cooldown -= dt;
    if (sampleCount < samples.length || cooldown > 0) return;
    let sum = 0;
    for (let i = 0; i < sampleCount; i++) sum += samples[i];
    const avg = sum / sampleCount;
    if (avg > BUDGET.slowFrameMs && view.scale > BUDGET.scaleMin + 1e-4) {
      view.setScale(view.scale - BUDGET.scaleStep);
      cooldown = BUDGET.downCooldown;
    } else if (avg < BUDGET.fastFrameMs && view.scale < BUDGET.scaleMax - 1e-4) {
      view.setScale(view.scale + BUDGET.scaleStep);
      cooldown = BUDGET.upCooldown;
      sampleCount = 0;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    const ms = now - last;
    last = now;
    frameMs = ms;
    fpsFrames++;
    if (now - fpsStart >= 1000) { fps = Math.round((fpsFrames * 1000) / (now - fpsStart)); fpsFrames = 0; fpsStart = now; }
    adapt(ms, realDt);

    if (toWarm.length) warmClips(toWarm, 2, () => performance.now());   // a few clips a frame, so no move hitches later
    // Camera look once per rendered frame. Ignored while paused.
    const look = input ? input.lookDelta() : null;
    if (look && !frozen()) camera.rotate(look.x, look.y);

    if (frozen()) {
      pausedPoll();
    } else {
      acc += realDt * speed;
      let n = 0;
      while (acc >= DT && n < BUDGET.maxSteps && !frozen()) { simStep(); acc -= DT; n++; }
      if (n === BUDGET.maxSteps) acc = 0;
    }
    if (hud && input && input.usingGamepad !== lastDevice) {
      lastDevice = input.usingGamepad;
      hud.setDevice(lastDevice);
      if (deckWin) deckWin.setDevice(lastDevice);
    }
    const alpha = frozen() ? 1 : Math.min(1, acc / DT);
    camera.setBody(world.player.abuse ? actors.bodyPos(world.player.abuse.enemyId) : null);
    camera.update(world, realDt, alpha);
    if (crosshair) crosshair.update(world, realDt);
    if (chargeRing) chargeRing.update(world);
    if (overkill) overkill.update(realDt, world);
    if (deckOpen) deckWin.setHeld(world.player.weapon);
    skaia.update(realDt, view.camera.position);
    const animDt = frozen() || world.hitstop > 0 ? 0 : realDt * speed * world.timeScale;
    actors.render(alpha, realDt, now / 1000, animDt, view.camera.position);
    effects.update(realDt, world, view.camera, { w: view.size.width, h: view.size.height }, debugFlags.hitboxes);
    stuckArrows.update(world);
    trails.update(realDt, world);
    tempestFx.update(realDt, world, actors);
    ritardando.update(animDt, world, view.camera, actors);
    fugueFx.update(realDt, world, view.camera);
    vibratoFx.update(realDt, world);
    crescendoFx.update(realDt, world, actors);
    view.render();
  }

  function restart(name = sceneName) {
    // The old world's motif ends first, so its finish runs. The music then goes back to the battle loop.
    const wasMotif = motifActive;
    if (world.motif) abortMotif(world);
    motifActive = false;
    if (wasMotif && audio) { audio.stopMotif(); resumeMusic(); }
    if (deckOpen) { deckOpen = false; deckWin.close(); }
    world = createWorld({ seed, scenario: name, motifDurations: motifLengths() });
    acc = 0;
    victoryShown = false;
    document.getElementById('victory').hidden = true;
    actors.reset();
    if (overkill) overkill.reset();
    effects.reset();
    stuckArrows.reset();
    trails.reset();
    tempestFx.reset();
    ritardando.reset();
    fugueFx.reset();
    vibratoFx.reset();
    crescendoFx.reset();
    camera.reset();
    if (hud) hud.reset();
    return world;
  }

  const game = {
    get world() { return world; },
    get paused() { return paused; },
    set paused(v) { setPaused(!!v); },
    debugFlags,
    step(n = 1) { for (let i = 0; i < n; i++) simStep(); return world; },
    stepOnce() { simStep(); return world; },
    pause() { setPaused(true); },
    resume() { setPaused(false); },
    restart(name) { return restart(name || sceneName); },
    setScene(name) { return restart(name || sceneName); },
    setSpeed(x) { speed = Math.max(0, Number(x) || 1); return speed; },
    spawn(type) {
      const p = world.player;
      const f = p.facing;
      const pos = { x: p.pos.x + f.x * 6, y: p.pos.y, z: p.pos.z + f.z * 6 };
      if (!enemySim || !enemySim.spawnEnemy) { console.warn('[black-king] spawn: sim/enemies has no spawnEnemy yet'); return null; }
      return enemySim.spawnEnemy(world, type, pos);
    },
    renderStats() {
      const info = view.renderer.info.render;
      return { calls: info.calls, triangles: info.triangles };
    },
    stats() {
      const info = view.renderer.info.render;
      return {
        fps, frameMs: Math.round(frameMs * 10) / 10,
        drawCalls: info.calls, triangles: info.triangles,
        resolutionScale: Math.round(view.scale * 100) / 100,
        pixelRatio: view.renderer.getPixelRatio(), size: view.size,
        visuals: actors.stats(), cut: ritardando.stats(), paused, speed,
        missingModules: Object.keys(mods).filter((k) => !mods[k])
      };
    },
    view, camera, actors, effects
  };
  window.BlackKing = game;

  // Controls.
  pauseBtn.addEventListener('click', () => setPaused(!paused));
  canvas.addEventListener('click', () => { if (input) input.requestLock(); });
  document.getElementById('fullscreen-btn').addEventListener('click', () => {
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    if (input) input.requestLock();
  });
  document.getElementById('victory-btn').addEventListener('click', () => {
    if (window.parent && window.parent !== window) window.parent.postMessage('gameComplete', window.location.origin);
  });
  // Esc with the pointer locked releases the lock and sends no keydown: pause on the lost lock during play.
  document.addEventListener('pointerlockchange', () => {
    const locked = input ? input.pointerLocked() : false;
    if (wasLocked && !locked && !paused && !deckOpen && !victoryShown) {
      lockLostAt = performance.now();
      setPaused(true);
    }
    wasLocked = locked;
  });
  // In the comic page the game is a small frame: a click beside it gives the page the keyboard, and the game gets no keys at
  // all. Pause then, so she is not beaten up while the keys go nowhere. A click on the pause screen goes on.
  const embedded = window.parent !== window && !params.get('scene');
  if (embedded) window.addEventListener('blur', () => {
    if (!paused && !deckOpen && !victoryShown && !(input && input.usingGamepad)) setPaused(true);
  });
  // Resuming by a click also takes the mouse back, which Esc cannot do.
  if (hud) hud.onPauseClick(() => { setPaused(false); if (input) input.requestLock(); });
  // First gesture: preload sounds and start the battle music.
  const firstGesture = () => {
    if (audioStarted) return;
    audioStarted = true;
    if (audio) { audio.preload(); resumeMusic(); }
  };
  window.addEventListener('pointerdown', firstGesture);
  window.addEventListener('keydown', firstGesture);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!paused) { pausedByHidden = true; setPaused(true); } }
    else if (paused && pausedByHidden) { pausedByHidden = false; setPaused(false); }
  });
  window.addEventListener('resize', () => view.resize(window.innerWidth, window.innerHeight));
  view.resize(window.innerWidth, window.innerHeight);
  if (hud) { hud.setProjector(projectPoint); hud.update(world, [], 0); }   // filled in before the first step too
  // Inside the comic page the fight waits for a click, so nothing hits her while the reader is still reading.
  if (embedded) {
    paused = true;
    if (audio && audio.setPaused) audio.setPaused(true);
    startBtn.hidden = false;
    startBtn.addEventListener('click', () => { setPaused(false); if (input) input.requestLock(); });
  }
  if (debug && mods.debug && mods.debug.createDebug) mods.debug.createDebug(game);
  if (debug && !(mods.debug && mods.debug.createDebug)) console.warn('[black-king] debug panel module is missing');

  requestAnimationFrame((t) => { last = t; frame(t); });
}

boot().catch((err) => {
  console.error('[black-king] failed to start', err);
  showError(`Fight the Black King failed to start.\n\n${err && err.stack ? err.stack : err}`);
});
