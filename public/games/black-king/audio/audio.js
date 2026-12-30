// audio.js: sound effects through WebAudio, music through an <audio> element (streamed, not decoded). Files:
// sfx/<name>.mp3 or .wav, music/<name>.mp3 or .wav. mp3 is tried first, then wav. A missing file never throws. The
// event-to-sound table is EVENT_SFX below: change sounds there, nowhere else.

const MAX_VOICES = 16;
const PITCH_SPREAD = 0.04; // each sound plays up to 4% higher or lower
export const DEFAULT_MOTIF_SECONDS = 30; // used until a track's real length is known

// Every sound effect name the table can produce. make-dummies.mjs writes one file for each.
const SFX_NAMES = [
  'swing-light', 'swing-heavy', 'hit-light', 'hit-heavy', 'parry', 'block', 'abuse', 'jump', 'land', 'swap',
  'hurt', 'scared', 'rally', 'windup', 'explosion', 'shot', 'heal', 'wave-start', 'wave-clear'
];

// Heavy moves are named H*, E* (enders), AS (air slam) and LA (launcher).
const HEAVY_MOVE = /^(H|E|AS|LA)/;

// Synthesized cues: no files. Each note is [fromHz, toHz, seconds, wave, gain, delaySeconds].
const SYNTH = {
  beat: [[1800, 1800, 0.035, 'square', 0.12]],
  tell: [[1500, 2200, 0.09, 'triangle', 0.13]],
  chargeStart: [[260, 520, 0.22, 'sine', 0.12]],
  chargeReady: [[880, 880, 0.12, 'triangle', 0.14]],
  chargeFull: [[880, 880, 0.1, 'triangle', 0.16], [1320, 1320, 0.2, 'triangle', 0.16, 0.09]],
  combo: [[523, 523, 0.12, 'triangle', 0.14], [659, 659, 0.12, 'triangle', 0.14, 0.07], [784, 784, 0.22, 'triangle', 0.14, 0.14]],
  link: [[660, 660, 0.14, 'sine', 0.16], [990, 990, 0.24, 'sine', 0.16, 0.08]],
  anger: [[200, 110, 0.3, 'sawtooth', 0.09]],
  ninja: [[420, 900, 0.16, 'sine', 0.08]],
  soft: [[520, 300, 0.22, 'sine', 0.1]],
  guardBreak: [[900, 120, 0.3, 'square', 0.1], [320, 70, 0.4, 'sawtooth', 0.12, 0.04]],
  flow: [[1040, 1040, 0.05, 'triangle', 0.07], [1560, 1560, 0.08, 'triangle', 0.06, 0.04]],
  locked: [[1400, 900, 0.03, 'square', 0.08], [700, 500, 0.04, 'square', 0.06, 0.05]],
  pickup: [[880, 1320, 0.09, 'triangle', 0.1]],
  confused: [[620, 380, 0.16, 'sine', 0.12], [380, 660, 0.16, 'sine', 0.12, 0.16], [660, 330, 0.24, 'sine', 0.12, 0.32]],
  wound: [[210, 90, 0.12, 'square', 0.12], [1700, 700, 0.05, 'triangle', 0.08]],
  felled: [[160, 38, 0.6, 'sawtooth', 0.16], [520, 90, 0.22, 'square', 0.08]],
  // The big endings, the board and its statues.
  coil: [[300, 1500, 0.5, 'sawtooth', 0.06], [90, 140, 0.6, 'square', 0.06, 0.1]],
  pop: [[120, 32, 0.7, 'sawtooth', 0.22], [1800, 120, 0.25, 'square', 0.12], [900, 2400, 0.3, 'triangle', 0.1, 0.05]],
  crumble: [[150, 45, 0.5, 'square', 0.14], [240, 60, 0.3, 'sawtooth', 0.1, 0.08], [110, 38, 0.45, 'square', 0.1, 0.2]],
  grind: [[46, 62, 1.6, 'sawtooth', 0.1], [70, 52, 1.8, 'square', 0.04, 0.15]],
  pad: [[330, 1320, 0.3, 'triangle', 0.16], [660, 1980, 0.35, 'sine', 0.12, 0.05]],
  draw: [[1200, 3200, 0.5, 'triangle', 0.05], [80, 50, 0.7, 'sine', 0.16]],
  card: [[1700, 900, 0.05, 'triangle', 0.08]],
  fetch: [[660, 990, 0.07, 'square', 0.05], [990, 1320, 0.09, 'square', 0.05, 0.06]],
  flick: [[2600, 700, 0.1, 'triangle', 0.12]],
  jam: [[220, 60, 0.35, 'sawtooth', 0.16], [1400, 300, 0.3, 'square', 0.06, 0.04], [2400, 500, 0.4, 'triangle', 0.1, 0.1]],
  sever: [[3200, 500, 0.12, 'triangle', 0.16], [1600, 1650, 1.2, 'sine', 0.05, 0.05]],
  order: [[1175, 1175, 0.08, 'square', 0.05], [1568, 1568, 0.2, 'square', 0.05, 0.1]]
};

// Event type -> sound name (or a function of the event). The one place sounds are chosen.
const EVENT_SFX = {
  swing: (e) => (e.heavy != null ? e.heavy : HEAVY_MOVE.test(e.move || '')) ? 'swing-heavy' : 'swing-light',
  // A shielded blow that the shield takes sounds like a blocked blow (the same sound for dull and wear).
  hit: (e) => (e.shielded && (e.shield === 'dull' || e.shield === 'wear') ? 'block' : e.heavy ? 'hit-heavy' : 'hit-light'),
  parry: () => 'parry',
  blocked: () => 'block',
  abuseStart: () => 'abuse',
  abuseHit: (e) => (e.boom ? 'explosion' : 'hit-heavy'),
  jump: () => 'jump',
  land: () => 'land',
  weaponSwap: () => 'swap',
  playerHurt: () => 'hurt',
  scared: () => 'scared',
  rally: () => 'rally',
  windup: () => 'windup',
  explosion: () => 'explosion',
  shot: (e) => (e.shotType === 'card' ? null : 'shot'),
  heal: () => 'heal',
  waveStart: () => 'wave-start',
  waveClear: () => 'wave-clear',
  beat: () => 'beat',
  tell: () => 'tell',
  chargeStart: () => 'chargeStart',
  chargeReady: () => 'chargeReady',
  chargeFull: () => 'chargeFull',
  combo: () => 'combo',
  link: () => 'link',
  deflect: () => 'parry',
  antagonized: () => 'anger',
  ninja: (e) => (e.on ? 'ninja' : null),
  rise: () => 'jump',
  fallCancel: () => 'soft',
  guardBreak: () => 'guardBreak',
  flow: (e) => (e.clean ? 'flow' : null),
  locked: () => 'locked',
  // A dodge starts (the renderer plays the dodge on it); noRage: a press that cannot pay for Annihilate.
  dodgeStart: () => 'ninja',
  noRage: () => 'locked',
  arrowPickup: () => 'pickup',
  confused: () => 'confused',
  wound: () => 'wound',
  felled: () => 'felled',
  order: () => 'order',
  // The axe: thrown, stuck, on the floor, back in her hand; the quake, the clean cut, and a shield taken off a blocker (the shield breaking sound).
  axeThrow: () => 'swing-heavy',
  axeStuck: () => 'hit-heavy',
  axeDown: () => 'land',
  axeTaken: () => 'pickup',
  quake: () => 'felled',
  cleanCut: () => 'wound',
  shieldBroken: () => 'guardBreak',
  shieldTaken: () => 'guardBreak',
  // The endings of Fury Fugue and Raucous Ritardando.
  fugueHit: () => 'hit-heavy',
  fugueCoil: () => 'coil',
  fuguePop: () => 'pop',
  fugueFling: () => 'swing-heavy',
  fugueFall: () => 'felled',
  fugueSmash: () => 'explosion',
  fugueCatch: () => 'parry',
  slashDraw: () => 'draw',
  slashFall: () => 'felled',
  cut: (e) => (e.final ? 'sever' : null),
  // The board.
  hillMove: () => 'grind',
  padJump: () => 'pad',
  statueHit: () => 'block',
  statueBreak: () => 'crumble',
  statueBack: () => 'grind',
  // Her sylladex.
  cardLand: () => 'card',
  cardTaken: () => 'pickup',
  cardFetched: () => 'fetch',
  cardStored: () => 'fetch',
  cardThrown: () => 'flick',
  cardRefused: () => 'locked',
  sylladexFull: () => 'locked',
  sylladexJam: () => 'jam',
  cardsLoose: () => 'flick'
};

// One synthesized cue: short oscillator notes with a quick attack and an exponential tail.
function playSynth(c, dest, name) {
  const t0 = c.currentTime + 0.005;
  for (const [f0, f1, dur, wave, gain, delay = 0] of SYNTH[name]) {
    const osc = c.createOscillator(), amp = c.createGain();
    const start = t0 + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

// Motif id -> music file name. Same names as the fraymotif ids.
const MOTIF_MUSIC = {
  'fury-fugue': 'fury-fugue', 'tempest-tonic': 'tempest-tonic', 'vengeful-vibrato': 'vengeful-vibrato',
  'raucous-ritardando': 'raucous-ritardando', 'discordant-crescendo': 'discordant-crescendo'
};

// Level of each music track, 0 to 1. Tracks not listed play at 1. Mastered songs are far louder than the sfx, so they
// sit lower.
const MUSIC_GAIN = { battle: 0.5 };
const musicGain = (name) => MUSIC_GAIN[name] ?? 1;

const trySources = (base, name) => [`${base}${name}.mp3`, `${base}${name}.wav`];
const nowMs = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
const SFX_PREVIEW_MS = 140;   // the least time between two sound previews
const SFX_HOLD_MS = 600;      // a paused sound preview keeps the context running this long after its last call

export function createAudio(win = globalThis.window, makeAudio = (src) => new globalThis.Audio(src)) {
  let ctx = null, sfxGain = null;
  let musicVolume = 1, sfxVolume = 1;
  let sfxLast = -Infinity;  // when the last sound preview started
  let sfxTimer = null;      // suspends the context after a paused sound preview
  let sfxToken = 0;         // a pending sound preview only plays while its token is the newest
  const buffers = new Map(); // sfx name -> Promise<AudioBuffer | null>
  const voices = []; // playing sources, oldest first
  const durations = new Map(); // music name -> seconds
  let music = null; // <audio> element
  let musicName = null;
  let unlocked = false;
  let paused = false; // while paused nothing sounds; music asked for in a pause starts on resume
  let preview = null; // a volume preview in progress: { t0: where the music was, timer }

  // Unlock on the first gesture. Browsers refuse audio before that.
  const unlock = () => {
    if (!win) return;
    ensureContext();
    if (ctx && ctx.state === 'suspended' && !paused) ctx.resume().catch(() => {});
    if (ctx && ctx.state !== 'closed') unlocked = true;
    for (const t of ['pointerdown', 'keydown', 'touchend']) win.removeEventListener(t, unlock);
  };
  if (win && win.addEventListener) {
    for (const t of ['pointerdown', 'keydown', 'touchend']) win.addEventListener(t, unlock);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = (globalThis.AudioContext || globalThis.webkitAudioContext);
    if (!AC) return null;
    try {
      ctx = new AC();
      sfxGain = ctx.createGain();
      sfxGain.gain.value = sfxVolume;
      sfxGain.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  // Loads one file, mp3 first. Resolves to an AudioBuffer, or null when neither file exists.
  async function loadBuffer(name) {
    if (!buffers.has(name)) {
      buffers.set(name, (async () => {
        const c = ensureContext();
        if (!c) return null;
        for (const url of trySources(sfxUrl(), name)) {
          try {
            const res = await fetch(url);
            if (!res.ok) continue;
            return await c.decodeAudioData(await res.arrayBuffer());
          } catch (e) { /* try the next file */ }
        }
        return null;
      })());
    }
    return buffers.get(name);
  }

  function playSfx(name) {
    if (!unlocked) return;   // nothing opens the device before open() and a gesture
    const c = ensureContext();
    if (!c || paused || c.state === 'suspended') return;   // a suspended context would play them all at once later
    if (SYNTH[name]) { playSynth(c, sfxGain, name); return; }
    loadBuffer(name).then((buf) => {
      if (buf && c.state !== 'closed') startVoice(c, buf);
    });
  }

  // Starts one loaded buffer through the sfx gain, stopping the oldest voice when the limit is reached.
  function startVoice(c, buf) {
    if (voices.length >= MAX_VOICES) {
      const old = voices.shift();
      try { old.stop(); } catch (e) { /* already ended */ }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH_SPREAD;
    src.connect(sfxGain);
    src.onended = () => { const i = voices.indexOf(src); if (i >= 0) voices.splice(i, 1); };
    voices.push(src);
    src.start();
  }

  // Plays the sound for each event that has one. world is accepted for future use (positions, mixing).
  function handle(events = [], world) {
    for (const e of events) {
      if (e.type === 'motifStart') { playMotif(e.id); continue; }
      if (e.type === 'motifEnd') { stopMusic(); continue; }
      const pick = EVENT_SFX[e.type];
      if (!pick) continue;
      const name = typeof pick === 'function' ? pick(e) : pick;
      if (name) playSfx(name);
    }
    void world;
  }

  // The two volumes, 0 to 1: music (the <audio> element) and sound effects (the sfx gain). Each one leaves the other alone.
  function setMusicVolume(v) {
    musicVolume = Math.max(0, Math.min(1, v));
    if (music) music.volume = musicVolume * musicGain(musicName);
  }
  function setSfxVolume(v) {
    sfxVolume = Math.max(0, Math.min(1, v));
    if (sfxGain) sfxGain.gain.value = sfxVolume;
  }

  // Music: an <audio> element. Tries mp3, then wav, if the first fails to load.
  function playMusic(name, { loop = true } = {}) {
    stopMusic();
    musicName = name;
    const el = makeAudio(`${musicUrl()}${name}.mp3`);
    if (!el || typeof el.addEventListener !== 'function') return null; // no audio element here (Node)
    el.loop = loop;
    el.volume = musicVolume * musicGain(name);
    el.preload = 'auto';
    let fell = false;
    el.addEventListener('error', () => {
      if (fell || musicName !== name) return;
      fell = true;
      el.src = `${musicUrl()}${name}.wav`;
      if (!paused) tryPlay(el);
    });
    el.addEventListener('loadedmetadata', () => { if (isFinite(el.duration)) durations.set(name, el.duration); });
    music = el;
    if (!paused) tryPlay(el);
    return el;
  }

  function stopMusic() {
    if (music) { try { music.pause(); } catch (e) { /* not loaded */ } music = null; }
    musicName = null;
  }

  function playMotif(id) {
    const name = MOTIF_MUSIC[id] || id;
    return playMusic(name, { loop: false });
  }

  // A preview lets the paused music play for a moment, so a moving volume slider can be heard. 0.9 s after the last
  // call it pauses again and goes back to where it was at the first call (a fraymotif's track must not run ahead of
  // its countdown).
  const timers = () => (win && win.setTimeout ? win : globalThis);
  function endPreview() {
    if (!preview) return;
    const p = preview;
    preview = null;
    timers().clearTimeout(p.timer);
    if (music) {
      try { music.currentTime = p.t0; } catch (e) { /* not loaded */ }
      try { music.pause(); } catch (e) { /* not loaded */ }
    }
  }
  // A sound effect heard while paused (the context is suspended then). Calls come at most every 140 ms; each one
  // stops the sounds still held from the pause, and runs the context for 600 ms after the last call, if the game is
  // still paused.
  function previewSfx() {
    const c = ensureContext();
    if (!c || c.state === 'closed') return;
    if (!paused) {
      if (nowMs() - sfxLast >= SFX_PREVIEW_MS) { sfxLast = nowMs(); playSfx('hit-light'); }
      return;
    }
    if (sfxTimer) timers().clearTimeout(sfxTimer);
    sfxTimer = timers().setTimeout(suspendSfx, SFX_HOLD_MS);
    if (nowMs() - sfxLast < SFX_PREVIEW_MS) return;
    sfxLast = nowMs();
    const token = ++sfxToken;
    for (const v of voices.splice(0)) { try { v.stop(); } catch (e) { /* ended */ } }
    c.resume().catch(() => {});
    loadBuffer('hit-light').then((buf) => {
      // A buffer that arrives after the game went on is not played; nothing suspends then.
      if (!buf || !paused || token !== sfxToken || c.state === 'closed') return;
      startVoice(c, buf);
    });
  }
  function suspendSfx() {
    sfxTimer = null;
    if (paused && ctx && ctx.state !== 'closed') ctx.suspend().catch(() => {});
  }
  // Ends a sound preview at once: its suspend timer goes, and a sound still loading will not play.
  function endSfxPreview() {
    if (sfxTimer) timers().clearTimeout(sfxTimer);
    sfxTimer = null;
    sfxToken++;
  }

  function previewVolume() {
    if (!music || !paused) return;
    if (!preview) {
      preview = { t0: music.currentTime || 0, timer: null };
      tryPlay(music);
    }
    timers().clearTimeout(preview.timer);
    preview.timer = timers().setTimeout(endPreview, 900);
  }

  // Length of a fraymotif track in seconds, once open() has read it. Until then DEFAULT_MOTIF_SECONDS. Makes no element.
  function motifDuration(id) {
    const name = MOTIF_MUSIC[id] || id;
    return durations.has(name) ? durations.get(name) : DEFAULT_MOTIF_SECONDS;
  }

  // Reads the length of each fraymotif track: a metadata-only load of each file, mp3 or else wav.
  function probeMotifs() {
    for (const name of new Set(Object.values(MOTIF_MUSIC))) {
      const probe = makeAudio(`${musicUrl()}${name}.mp3`);
      if (!probe || typeof probe.addEventListener !== 'function') return;
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', () => { if (isFinite(probe.duration)) durations.set(name, probe.duration); });
      probe.addEventListener('error', () => {
        probe.src = `${musicUrl()}${name}.wav`;
        probe.addEventListener('loadedmetadata', () => { if (isFinite(probe.duration)) durations.set(name, probe.duration); });
      });
    }
  }

  return {
    handle,
    motifDuration,
    playMusic,
    playSfx,
    // Holds all sound while the game is paused.
    setPaused(on) {
      paused = !!on;
      endPreview();
      endSfxPreview();
      if (ctx && ctx.state !== 'closed') (on ? ctx.suspend() : ctx.resume()).catch(() => {});
      if (music) { if (on) music.pause(); else Promise.resolve(music.play()).catch(() => {}); }
    },
    // Lets the paused music play for a moment so a volume change can be heard (see previewVolume).
    previewMusic() { previewVolume(); },
    previewSfx,
    setMusicVolume,
    setSfxVolume,
    get musicVolume() { return musicVolume; },
    get sfxVolume() { return sfxVolume; },
    // Opens the sound: the context (suspended until a gesture, as browsers want), then every sound and the track lengths.
    open() {
      ensureContext();
      for (const n of SFX_NAMES) loadBuffer(n);
      probeMotifs();
    },
    get unlocked() { return unlocked; },
    get voices() { return voices.length; },
    dispose() {
      stopMusic();
      endSfxPreview();
      if (preview) { timers().clearTimeout(preview.timer); preview = null; }
      for (const v of voices) { try { v.stop(); } catch (e) { /* ended */ } }
      voices.length = 0;
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    }
  };
}

function tryPlay(el) {
  const p = el.play && el.play();
  if (p && p.catch) p.catch(() => {}); // autoplay refusals and missing files are not errors
}

function sfxUrl() { return new URL('./sfx/', import.meta.url).href; }
function musicUrl() { return new URL('./music/', import.meta.url).href; }
