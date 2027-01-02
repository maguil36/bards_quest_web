// main.js: start-up, the fixed-step loop, the order the listeners get each step's events in, pause and reset, and
// window.BlackKing for the debug panel (ui/debug.js), the tools and browser tests.
import { createWorld, step, DT } from './sim/world.js';
import { swapWeapon } from './sim/combat.js';
import { betweenSteps } from './sim/common.js';
import { onWeapon, refuse } from './sim/hands.js';
import { forgetPress, deckAction } from './sim/sylladex.js';
import { startingGrist } from '../switch/map/mapGrist.js';
import { spawnEnemy } from './sim/enemies/index.js';
import { SCENARIOS } from './sim/scenarios.js';
import { abortMotif } from './sim/motifs/index.js';
import { FRAYMOTIFS } from './data/fraymotifs.js';
import { BUDGET } from './data/visuals.js';
import { CLIPS } from './anims/index.js';
import { createScene } from './render/scene.js';
import { warmUp } from './render/warmUp.js';
import { createCamera } from './render/camera.js';
import { createCinema } from './render/cinema.js';
import { createSkaia } from './render/skaia.js';
import { addLights } from './render/toon.js';
import * as rig from './render/rig.js';
import { createAnimator } from './render/animator.js';
import { createActors } from './render/actors.js';
import { createEffects } from './render/effects.js';
import { createTrails } from './render/trails.js';
import { createStuckArrows } from './render/stuckArrows.js';
import { createTempestFx } from './render/tempestFx.js';
import { createRitardandoFx } from './render/ritardandoFx.js';
import { createEpic } from './render/epic.js';
import { createMotifFx } from './render/motifFx.js';
import { createWorldFx } from './render/worldFx.js';
import { createFugueFx } from './render/fugueFx.js';
import { createFieldFx } from './render/fieldFx.js';
import { createCardFx } from './render/cardFx.js';
import { createGristFx } from './render/gristFx.js';
import { syncHills } from './render/hills.js';
import { createVibratoFx } from './render/vibratoFx.js';
import { createCrescendoFx } from './render/crescendoFx.js';
import { createRageFx } from './render/rageFx.js';
import { createStormFx } from './render/stormFx.js';
import { createHudPoints } from './render/hudPoints.js';
import { startClipWorker } from './render/clipStore.js';
import { createPace } from './render/pace.js';
import { createInput } from './input/input.js';
import { fill, label, loadBindings, onBindings } from './input/bindings.js';
import { createAudio } from './audio/audio.js';
import { createHud } from './ui/hud.js';
import { createOverkill } from './ui/overkill.js';
import { createChargeRing } from './ui/chargeRing.js';
import { createCrosshair } from './ui/crosshair.js';
import { createMenu } from './ui/menu.js';
import { createPageStrife, startWeapon } from './ui/pageStrife.js';
import { createPageSprites } from './ui/pageSprites.js';
import { createQuestLog } from './ui/questLog.js';
import { loadSettings } from './ui/settings.js';
import { loadSwitch } from './ui/switchPages.js';
import { fullscreen } from '../shared/fullscreen.js';

// The menu page of a pressed page key: its view (ui/menu.js), else undefined.
const PAGE_KEYS = { deck: 'window', quests: 'quests', controls: 'controls' };
const pageOf = (pressed) => PAGE_KEYS[Object.keys(PAGE_KEYS).find((name) => pressed[name])];

// A pause press this soon after a lost pointer lock is the same Esc press arriving late, so it is ignored.
const LATE_ESC_MS = 400;
const RIG_WAIT_MS = 3000;   // the longest the first picture waits for Alexis's model

const byId = (id) => document.getElementById(id);

async function boot() {
  const params = new URLSearchParams(location.search);
  const sceneMode = Object.hasOwn(SCENARIOS, params.get('scene') || '');   // an unknown name plays the normal game
  const sceneName = sceneMode ? params.get('scene') : 'demo';
  const seed = Number(params.get('seed')) || 1;
  const debugMode = params.get('debug') === '1';
  const embedded = window.parent !== window && !sceneMode;   // in the comic page

  // ---------- the parts ----------
  const canvas = byId('view'), hudRoot = byId('hud'), startBtn = byId('start-btn'), victory = byId('victory');
  const view = createScene(canvas, { checkShaders: debugMode });
  addLights(view.scene);
  const skaia = await createSkaia(view.scene);
  const camera = createCamera(view.camera);
  const cinema = createCinema(view.camera);   // the big endings take the picture over
  const effects = createEffects(view.scene, view.camera, { numbers: params.get('numbers') === '1', domLayer: byId('fx-layer') });
  const trails = createTrails(view.scene);
  const epic = effects.pools.epic = createEpic(view.scene);   // the big pictures the fraymotifs share
  const motifFx = createMotifFx(effects.pools);   // what every fraymotif has: its opening, its finale
  const worldFx = createWorldFx(view.scene);   // what a fraymotif does to the whole world
  const tempestFx = createTempestFx(view.scene, effects.pools);
  const ritardando = createRitardandoFx(view.scene, view.camera, effects.pools);
  const fugueFx = createFugueFx(view.scene, effects.pools);
  const fieldFx = createFieldFx(view.scene, effects.pools);   // statues and launch pads
  const cardFx = createCardFx(view.scene, effects.pools);     // the cards of her sylladex
  const gristFx = createGristFx(view.scene, effects.pools);   // the grist on the board
  const vibratoFx = createVibratoFx(view.scene, effects.pools);
  const stuckArrows = createStuckArrows(view.scene);
  const actors = createActors({ scene: view.scene, rig, animator: createAnimator, clips: CLIPS });
  trails.attach(actors);
  const crescendoFx = createCrescendoFx(view.scene, effects.pools);
  const rageFx = createRageFx(view.scene, effects.pools);     // Rage Mode being unlocked
  const stormFx = createStormFx(view.scene, effects.pools);   // her Rage: clouds, drops and lightning out of her
  const pace = createPace(BUDGET);   // the resolution, and when a picture is drawn

  const input = createInput(canvas);
  const audio = createAudio();
  const settings = loadSettings(localStorage);   // before anything is drawn with the keys
  loadBindings(settings.bindings);
  audio.setMusicVolume(settings.music);
  audio.setSfxVolume(settings.sfx);

  const hud = createHud(hudRoot);
  const pageStrife = createPageStrife({
    getWorld: () => world, swap: swapWeapon, refused: (w, id) => betweenSteps(w, () => refuse(w, id)), paused: () => paused
  });
  const crosshair = createCrosshair();
  const overkill = createOverkill(hudRoot);
  const chargeRing = createChargeRing(hudRoot);
  const quests = createQuestLog(localStorage);   // outlives a reset
  const menu = createMenu(byId('menu'), {
    getWorld: () => world, quests, input, audio, storage: localStorage,
    fullscreen,
    onResume: (byClick) => { setPaused(false); if (byClick) input.requestLock(); },
    // RESET GAME: the new fight runs at once. setPaused(false) ends the menu's input the way a resume does.
    onReset: () => { restart(); setPaused(false); input.requestLock(); }
  });

  // The comic page's sylladex and grist sprites, fed by the fight. A sylladex action on the page redraws the STATS window.
  const pageSprites = createPageSprites({ getWorld: () => world, act: deckAction, onAct: () => menu.redraw() });

  // ---------- the fight ----------
  // Countdown length of each fraymotif: its track's length, as far as the audio module knows it.
  const motifLengths = () => Object.fromEntries(Object.keys(FRAYMOTIFS).map((id) => [id, audio.motifDuration(id)]));

  // Her weapon at the start: the one the page's sprite holds, or at a reset the one she held (`held`). A scene starts with its own.
  function worldOptions(name, held) {
    // Her grist at the start: the comic's (?grist=) and the Switch game's 50 Build, as Opal's cache books them.
    const opts = { seed, scenario: name, motifDurations: motifLengths(), grist: startingGrist().opal, freeDodge: debugMode };
    return sceneMode ? opts : { ...opts, weapon: held || startWeapon(localStorage) };
  }

  let world = createWorld(worldOptions(sceneName));
  let acc = 0;             // s of game time not yet stepped
  let speed = 1;
  let paused = false;
  let won = false;
  let motifActive = false;
  const debugFlags = { hitboxes: false };

  // A new fight at wave 1: everything that outlives a world is cleared, and the battle song starts again.
  function restart(name = sceneName) {
    if (world.motif) abortMotif(world);   // the old world's motif ends first, so its finish runs
    world = createWorld(worldOptions(name, pageStrife.wanted || onWeapon(world.player)));   // a pick on the page still waiting counts
    acc = 0;
    motifActive = false;
    won = false;
    victory.hidden = true;
    for (const part of [
      actors, overkill, crosshair, pageStrife, effects, stuckArrows, trails,
      epic, motifFx, worldFx, tempestFx, ritardando, fugueFx, fieldFx, cardFx, gristFx, vibratoFx, crescendoFx, rageFx, stormFx, camera, cinema, hud
    ]) part.reset();
    resumeMusic();
    return world;
  }

  // One sim step: sample the input, step, then every listener gets this step's events before the next step clears them.
  function simStep() {
    const inp = input.sample(camera.forward());
    inp.moveLook = camera.heading(world.player.up);   // the stick follows the view as it will be once it has rolled over
    const page = pageOf(inp.pressed);
    if (page) {
      if (!won) { setPaused(true, page); releaseLock(); }
      return;
    }
    if (inp.pressed.pause) { onPausePress(); return; }
    // Track lengths are read while no motif runs, so each countdown is fixed when it starts.
    if (!world.motif) Object.assign(world.motifDurations, motifLengths());
    step(world, inp);
    const events = world.events;
    for (const e of events) {
      if (e.type === 'beat') e.pos = trails.tip(world);   // the glint sits on her weapon
      // An Abuse throws the body about, so its hits and its end show where the body is, not where the sim keeps it.
      if (e.type !== 'abuseHit' && !(e.type === 'enemyDied' && e.abused)) continue;
      const at = actors.bodyPos(e.enemyId);
      if (at) e.pos = { x: at.x, y: at.y - 0.8, z: at.z };
    }
    effects.handle(events, world);
    trails.handle(events, world);
    motifFx.handle(events, world);
    tempestFx.handle(events, world);
    fugueFx.handle(events, world);
    vibratoFx.handle(events);
    rageFx.handle(events, world);
    fieldFx.handle(events);
    cardFx.handle(events, world);
    gristFx.handle(events);
    camera.handle(events);
    ritardando.handle(events, world, actors);   // before the actors, so a cut body is held before its death starts
    actors.step(world, events);
    audio.handle(events, world);
    hud.update(world, events, DT);
    crosshair.handle(events);
    overkill.handle(events, world);
    for (const done of quests.handle(events, world)) hud.questStep(done);
    for (const e of events) {
      if (e.type === 'motifStart') motifActive = true;
      if (e.type === 'motifEnd') { motifActive = false; resumeMusic(); }
      if (e.type === 'gameWon' && !won) {
        won = true;
        victory.hidden = false;
        releaseLock();
      }
    }
  }

  // ---------- pause and menu ----------
  let lockLostAt = -Infinity, wasLocked = false;
  let pausedByHidden = false;
  let switchAsked = false;   // the Switch game's pages load the first time the menu opens

  function releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  // The menu is the pause: it opens on pause and on the gear, and with `page` (a menu page's name) on that page.
  function setPaused(flag, page = null) {
    paused = !!flag;
    if (paused) { forgetPress(world); hud.hideRow(); }
    startBtn.hidden = true;
    if (!paused) { last = performance.now(); pace.changed(); menu.close(); }
    else if (!menu.isOpen) {
      if (!switchAsked) { switchAsked = true; loadSwitch().catch(() => {}); }
      if (page) menu.openPage(page); else menu.openSettings();
    }
    input.setUi(paused && menu.isOpen);
    audio.setPaused(paused);
  }

  const lateEsc = () => performance.now() - lockLostAt < LATE_ESC_MS;

  // Pause press: pause during play, resume when paused. On the start screen Esc opens the settings, as its text says, and a
  // controller's Start begins the fight.
  function onPausePress() {
    if (!paused || (!startBtn.hidden && !input.usingGamepad)) setPaused(true);
    else if (!lateEsc()) setPaused(false);
  }

  // Paused: sample once per frame. With the menu open every pressed name goes to it; on the start screen pause and the page keys count.
  function pausedPoll() {
    const { pressed } = input.sample(camera.forward());
    if (!menu.isOpen) {
      if (pressed.pause) onPausePress();
      else if (pageOf(pressed) && !won) setPaused(true, pageOf(pressed));
      return;
    }
    for (const name of Object.keys(pressed)) {
      if (pressed[name] && !(name === 'pause' && lateEsc())) menu.press(name);
    }
  }

  // The start screen's line, in the player's keys.
  function writeStart() {
    const moves = ['forward', 'left', 'back', 'right'].map((id) => label(id));
    const moveText = moves.join(moves.every((s) => s.length === 1) ? '' : ', ');
    startBtn.querySelector('span').textContent = fill(`${moveText} move, mouse look, {light} and {heavy} attack, `
      + '{light} toward an attacker on its red glint parries, {jump} jumps, {abuse} abuses and picks up, {item} uses the sylladex, 1 to 7 weapons. '
      + '{pause}: settings. {deck}: stats and combos. {quests}: quests.');
  }

  // ---------- sound ----------
  let audioOpened = false, gestured = false;

  // The battle loop plays unless a fraymotif's track does.
  function resumeMusic() { if (!motifActive) audio.playMusic('battle'); }

  // The sound opens once: 300 ms after the first picture, or at the first key or click if sooner. Its time is not frame time.
  function openAudio() {
    if (audioOpened) return;
    audioOpened = true;
    audio.open();
    last = performance.now();
  }
  function firstGesture() {
    if (gestured) return;
    gestured = true;
    openAudio();
    resumeMusic();
  }

  // ---------- the loop ----------
  let last = performance.now();
  let visible = true;         // the canvas is in view on the comic page
  let undrawn = 0;            // s since the last picture
  let drawnOnce = false;
  let fpsFrames = 0, fpsStart = last, fps = 0, frameMs = 0, busyMs = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const t0 = performance.now();
    frameMs = now - last;
    const realDt = Math.min(0.1, Math.max(0, frameMs / 1000));
    last = now;
    fpsFrames++;
    if (now - fpsStart >= 1000) { fps = Math.round((fpsFrames * 1000) / (now - fpsStart)); fpsFrames = 0; fpsStart = now; }
    const scale = pace.sample(frameMs, busyMs, realDt, view.scale);
    // Resizing empties the canvas: while paused the next picture may be several frames away, so one is drawn at once.
    if (scale !== view.scale) { view.setScale(scale); pace.changed(); }

    // The devices swap places in blade mode (the mouse draws the blade), so the input needs to know it first.
    input.setBlade(!paused && !!world.motif?.data?.blade);
    const look = input.lookDelta();   // read while paused too, so it does not pile up
    if (!paused) {
      camera.rotate(look.x, look.y);
      acc += realDt * speed;
      let n = 0;
      while (acc >= DT && n < BUDGET.maxSteps && !paused) { simStep(); acc -= DT; n++; }
      if (n === BUDGET.maxSteps) acc = 0;
    } else pausedPoll();

    const alpha = paused ? 1 : Math.min(1, acc / DT);
    const animDt = paused || world.hitstop > 0 ? 0 : realDt * speed * world.timeScale;
    undrawn = Math.min(0.1, undrawn + realDt);
    if (pace.draws({ paused, visible, now })) { paint(alpha, undrawn, now, animDt); undrawn = 0; }
    hud.place(world, realDt);   // after the picture, so the vials follow the drawn bodies; also while paused
    pageStrife.update();        // the page's sprite and the held weapon; also while paused
    pageSprites.update();       // the page's sylladex and grist sprites; also while paused
    busyMs = performance.now() - t0;
  }

  // The picture, from the camera to view.render.
  function paint(alpha, dt, now, animDt) {
    camera.setBody(world.player.abuse ? actors.bodyPos(world.player.abuse.enemyId) : null);
    camera.update(world, dt, alpha);
    cinema.update(world, dt, camera.shake);
    crosshair.update(world, dt);
    chargeRing.update(world);
    overkill.update(dt, world);
    syncHills(world);
    skaia.update(dt, view.camera.position);
    actors.render(alpha, dt, now / 1000, animDt, view.camera);
    effects.update(dt, world, view.camera, { w: view.size.width, h: view.size.height }, debugFlags.hitboxes);
    stuckArrows.update(world);
    trails.update(dt, world);
    epic.update(dt, view.camera);
    motifFx.update(dt, world);
    worldFx.update(dt, world);
    tempestFx.update(dt, world, actors);
    ritardando.update(animDt, world, actors);
    fugueFx.update(dt, world, view.camera);
    fieldFx.update(animDt, world, cinema.hidden);
    cardFx.update(animDt, world, actors.visual('player')?.rig?.bones, view.camera);
    gristFx.update(animDt, world, view.camera);
    vibratoFx.update(dt, world, view.camera);
    crescendoFx.update(dt, world, actors, view.camera);
    rageFx.update(dt, world, view.camera);
    const her = actors.visual('player');
    stormFx.update(animDt, world, view.camera, her?.root.position, her?.rig?.bones);
    skaia.prepare(view.renderer, view.camera);
    view.render();
    if (!drawnOnce) { drawnOnce = true; setTimeout(openAudio, 300); }
  }

  // ---------- listeners ----------
  byId('settings-btn').addEventListener('click', () => setPaused(true));
  canvas.addEventListener('click', () => input.requestLock());
  byId('victory-btn').addEventListener('click', () => {
    if (window.parent !== window) window.parent.postMessage('gameComplete', window.location.origin);
  });
  input.onDeviceChange((pad) => { hud.setDevice(pad); menu.setDevice(pad); });
  writeStart();
  onBindings(writeStart);
  window.addEventListener('pointerdown', firstGesture);
  window.addEventListener('keydown', firstGesture);
  // Esc with the pointer locked releases the lock and sends no keydown: a lock lost during play is a pause.
  document.addEventListener('pointerlockchange', () => {
    const locked = input.pointerLocked();
    if (wasLocked && !locked && !paused && !won) { lockLostAt = performance.now(); setPaused(true); }
    wasLocked = locked;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!paused) { pausedByHidden = true; setPaused(true); } }
    else if (paused && pausedByHidden) { pausedByHidden = false; setPaused(false); }
  });
  function resize() { view.resize(window.innerWidth, window.innerHeight); pace.changed(); }
  window.addEventListener('resize', resize);
  resize();
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);

  const points = createHudPoints(view, actors);
  hud.setProjector((pos) => points.marker(world, pos));
  hud.setHeadProjector((ent, dt) => points.head(world, ent, dt));
  hud.update(world, [], 0);   // filled in before the first step too

  if (embedded) {
    // The fight waits for a click, so nothing hits her while the reader is still reading.
    paused = true;
    audio.setPaused(true);
    startBtn.hidden = false;
    startBtn.addEventListener('click', () => { setPaused(false); input.requestLock(); });
    // The game is a small frame in the page: a click beside it takes the keyboard away. Pause then, so she is not beaten up
    // while the keys go nowhere.
    window.addEventListener('blur', () => { if (!paused && !won && !input.usingGamepad) setPaused(true); });
  }

  // ---------- the debug surface ----------
  window.BlackKing = {
    get world() { return world; },
    get paused() { return paused; },
    set paused(on) { setPaused(on); },
    view, camera, cinema, actors, effects, skaia, quests, debugFlags,
    step(n = 1) { for (let i = 0; i < n; i++) simStep(); return world; },
    pause() { setPaused(true); },
    resume() { setPaused(false); },
    restart,   // restart(scene name)
    setSpeed(x) { speed = Math.max(0, Number(x) || 1); },
    // An enemy of this type, 6 m in front of her.
    spawn(type) {
      const { pos, facing } = world.player;
      return spawnEnemy(world, type, { x: pos.x + facing.x * 6, y: pos.y, z: pos.z + facing.z * 6 });
    },
    stats() {
      const { calls, triangles } = view.renderer.info.render, tenth = (x) => Math.round(x * 10) / 10;
      return {
        fps, frameMs: tenth(frameMs), busyMs: tenth(pace.meanBusy()), drawCalls: calls, triangles,
        resolutionScale: Math.round(view.scale * 100) / 100, pixelRatio: view.renderer.getPixelRatio(), size: view.size,
        visuals: actors.stats(), cut: ritardando.stats(), scenery: skaia.stats()
      };
    }
  };
  if (debugMode) (await import('./ui/debug.js')).createDebug(window.BlackKing);

  // ---------- the first picture ----------
  // Shaders are built before it, once Alexis's rig is on the scene (its model loads over the network).
  actors.step(world, []);
  const asked = performance.now();
  while (!actors.visual('player')?.rig && performance.now() - asked < RIG_WAIT_MS) {
    await new Promise((done) => setTimeout(done, 20));
  }
  // The clips compile on a second thread: her clips for the weapon she holds first, then the pawns', then the rest.
  // It starts after the model has been asked for: its 40 modules would fill the connection and hold up the first picture.
  startClipWorker(CLIPS, [`${world.player.weapon}_`, 'pawn_', 'shield_', 'ranged_']);
  await view.renderer.compileAsync(view.scene, view.camera).catch(() => {});
  warmUp(view.renderer, view.scene, view.camera, { skip: skaia.roots });   // every effect's shader, before the first picture
  requestAnimationFrame((t) => { last = t; frame(t); });
}

boot().catch((err) => {
  console.error('[black-king] failed to start', err);
  const box = byId('error');
  box.textContent = `Fight the Black King failed to start.\n\n${err?.stack || err}`;
  box.hidden = false;
});
