// audio.js: sound effects through WebAudio, music through an <audio> element (streamed, not decoded).
// Files: sfx/<name>.mp3 or .wav, music/<name>.mp3 or .wav. mp3 is tried first, then wav. A missing file never throws.
// The event-to-sound table is EVENT_SFX below: change sounds there, nowhere else.

export const MAX_VOICES = 16;
export const PITCH_SPREAD = 0.04; // each sound plays up to 4% higher or lower
export const DEFAULT_MOTIF_SECONDS = 30; // used until a track's real length is known

// Every sound effect name the table can produce. make-dummies.mjs writes one file for each.
export const SFX_NAMES = [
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
  tooEarly: [[240, 190, 0.1, 'square', 0.06]],
  flow: [[1040, 1040, 0.05, 'triangle', 0.07], [1560, 1560, 0.08, 'triangle', 0.06, 0.04]],
  dry: [[1400, 900, 0.03, 'square', 0.08], [700, 500, 0.04, 'square', 0.06, 0.05]],
  pickup: [[880, 1320, 0.09, 'triangle', 0.1]],
  confused: [[620, 380, 0.16, 'sine', 0.12], [380, 660, 0.16, 'sine', 0.12, 0.16], [660, 330, 0.24, 'sine', 0.12, 0.32]],
  notch: [[210, 90, 0.12, 'square', 0.12], [1700, 700, 0.05, 'triangle', 0.08]],
  felled: [[160, 38, 0.6, 'sawtooth', 0.16], [520, 90, 0.22, 'square', 0.08]],
  order: [[1175, 1175, 0.08, 'square', 0.05], [1568, 1568, 0.2, 'square', 0.05, 0.1]]
};

// Event type -> sound name (or a function of the event). The one place sounds are chosen.
export const EVENT_SFX = {
  swing: (e) => (e.heavy != null ? e.heavy : HEAVY_MOVE.test(e.move || '')) ? 'swing-heavy' : 'swing-light',
  hit: (e) => (e.heavy ? 'hit-heavy' : 'hit-light'),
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
  shot: () => 'shot',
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
  tooEarly: () => 'tooEarly',
  flow: (e) => (e.clean ? 'flow' : null),
  dry: () => 'dry',
  arrowPickup: () => 'pickup',
  confused: () => 'confused',
  notch: () => 'notch',
  felled: () => 'felled',
  order: () => 'order'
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

const trySources = (base, name) => [`${base}${name}.mp3`, `${base}${name}.wav`];

export function createAudio(win = globalThis.window, makeAudio = (src) => new globalThis.Audio(src)) {
  let ctx = null, master = null, sfxGain = null;
  let volume = 1;
  const buffers = new Map(); // sfx name -> Promise<AudioBuffer | null>
  const voices = []; // playing sources, oldest first
  const durations = new Map(); // music name -> seconds
  let music = null; // <audio> element
  let musicName = null;
  let unlocked = false;
  let paused = false; // while paused nothing sounds; music asked for in a pause starts on resume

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
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 1;
      sfxGain.connect(master);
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
    if (!unlocked && !ensureContext()) return;
    const c = ensureContext();
    if (!c || paused || c.state === 'suspended') return;   // a suspended context would play them all at once later
    if (SYNTH[name]) { playSynth(c, sfxGain, name); return; }
    loadBuffer(name).then((buf) => {
      if (!buf || c.state === 'closed') return;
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
    });
  }

  // Plays the sound for each event that has one. world is accepted for future use (positions, mixing).
  function handle(events = [], world) {
    for (const e of events) {
      if (e.type === 'motifStart') { playMotif(e.id); continue; }
      if (e.type === 'motifEnd') { stopMotif(); continue; }
      const pick = EVENT_SFX[e.type];
      if (!pick) continue;
      const name = typeof pick === 'function' ? pick(e) : pick;
      if (name) playSfx(name);
    }
    void world;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master) master.gain.value = volume;
    if (music) music.volume = volume;
  }

  // Music: an <audio> element. Tries mp3, then wav, if the first fails to load.
  function playMusic(name, { loop = true } = {}) {
    stopMusic();
    musicName = name;
    const el = makeAudio(`${musicUrl()}${name}.mp3`);
    if (!el || typeof el.addEventListener !== 'function') return null; // no audio element here (Node)
    el.loop = loop;
    el.volume = volume;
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

  function stopMotif() { stopMusic(); }

  // Length of a fraymotif track in seconds. Starts a metadata-only load the first time.
  function motifDuration(id) {
    const name = MOTIF_MUSIC[id] || id;
    if (durations.has(name)) return durations.get(name);
    if (!durations.has(`probe:${name}`)) {
      durations.set(`probe:${name}`, true);
      const probe = makeAudio(`${musicUrl()}${name}.mp3`);
      if (!probe || typeof probe.addEventListener !== 'function') return DEFAULT_MOTIF_SECONDS;
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', () => { if (isFinite(probe.duration)) durations.set(name, probe.duration); });
      probe.addEventListener('error', () => {
        probe.src = `${musicUrl()}${name}.wav`;
        probe.addEventListener('loadedmetadata', () => { if (isFinite(probe.duration)) durations.set(name, probe.duration); });
      });
    }
    return DEFAULT_MOTIF_SECONDS;
  }

  return {
    handle,
    setVolume,
    playMotif,
    stopMotif,
    motifDuration,
    playMusic,
    stopMusic,
    playSfx,
    // Starts loading every sound now, so the first hit is not late.
    // Holds all sound while the game is paused.
    setPaused(on) {
      paused = !!on;
      if (ctx && ctx.state !== 'closed') (on ? ctx.suspend() : ctx.resume()).catch(() => {});
      if (music) { if (on) music.pause(); else Promise.resolve(music.play()).catch(() => {}); }
    },
    preload() { for (const n of SFX_NAMES) loadBuffer(n); },
    get unlocked() { return unlocked; },
    get voices() { return voices.length; },
    dispose() {
      stopMusic();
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
