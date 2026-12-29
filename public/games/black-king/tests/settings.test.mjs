// Settings: the saved volumes (music, sound effects) and bindings, and the volume previews in the audio (a fake audio element,
// a fake AudioContext and fake timers).
import { test, eq, ok, near } from './kit.mjs';
import { loadSettings, saveSettings, SETTINGS_KEY, DEFAULT_VOLUME } from '../ui/settings.js';
import { createAudio } from '../audio/audio.js';
import { rebind, rebindPad, resetBindings, savedBindings, loadBindings, keysOf, padOf, isDefault } from '../input/bindings.js';

// A storage that keeps what it is given. broken: every call throws.
function memStorage(initial = null, broken = false) {
  const data = { [SETTINGS_KEY]: initial };
  return {
    getItem(k) { if (broken) throw new Error('no storage'); return data[k] ?? null; },
    setItem(k, v) { if (broken) throw new Error('full'); data[k] = v; },
    data
  };
}
const loadJson = (obj) => loadSettings(memStorage(JSON.stringify(obj)));

test('the settings key is the one the game uses', () => { eq(SETTINGS_KEY, 'mspa:black-king:settings'); });
test('missing data gives the defaults: music and sound effects 1, no bindings', () => {
  const s = loadSettings(memStorage(null));
  eq(DEFAULT_VOLUME, 1);
  eq(s.music, 1); eq(s.sfx, 1);
  eq(JSON.stringify(s.bindings), '{}');
});
test('bad JSON, or JSON that is not an object, gives the defaults', () => {
  for (const bad of ['{not json', '5', 'null', '"text"', '[1,2]']) {
    const s = loadSettings(memStorage(bad));
    eq(s.music, 1, `music for ${bad}`);
    eq(s.sfx, 1, `sfx for ${bad}`);
    eq(JSON.stringify(s.bindings), '{}', `bindings for ${bad}`);
  }
});
test('an old save with only volume gives that volume to both sliders', () => {
  const s = loadJson({ volume: 0.25 });
  eq(s.music, 0.25); eq(s.sfx, 0.25);
});
test('a save with one of the two missing takes the old volume for that one', () => {
  const a = loadJson({ music: 0.3, volume: 0.8 });
  eq(a.music, 0.3); eq(a.sfx, 0.8);
  const b = loadJson({ sfx: 0.2, volume: 0.8 });
  eq(b.music, 0.8); eq(b.sfx, 0.2);
});
test('the volumes are clamped to 0..1, and one that is not a number is the default', () => {
  const big = loadJson({ music: 3, sfx: -1 });
  eq(big.music, 1); eq(big.sfx, 0);
  const junk = loadJson({ music: 'loud', sfx: null });
  eq(junk.music, 1); eq(junk.sfx, 1);
  const oldJunk = loadJson({ volume: 'loud' });
  eq(oldJunk.music, 1); eq(oldJunk.sfx, 1);
});
test('a storage that throws gives the defaults on load, and a refused save returns false', () => {
  const s = loadSettings(memStorage(null, true));
  eq(s.music, 1); eq(s.sfx, 1);
  eq(saveSettings(memStorage(null, true), { music: 0.5, sfx: 0.5, bindings: {} }), false);
});
test('save then load gives the same two volumes, and the bindings load back into the game', () => {
  resetBindings();
  try {
    rebind('jump', 0, 'KeyQ');
    rebindPad('abuse', 3);
    const storage = memStorage();
    ok(saveSettings(storage, { music: 0.4, sfx: 0.7, bindings: savedBindings() }), 'saved');
    resetBindings();
    const back = loadSettings(storage);
    eq(back.music, 0.4); eq(back.sfx, 0.7);
    loadBindings(back.bindings);
    eq(keysOf('jump').join(), 'KeyQ');
    eq(padOf('abuse'), 3);
  } finally {
    resetBindings();
  }
  ok(isDefault(), 'back to the table after the test');
});

// The audio's fake parts. A <audio> element: plays and pauses, keeps a time. Timers are kept and run by hand.
function fakeAudioWorld() {
  const timers = [];
  let nextId = 1;
  const win = {
    addEventListener() {},
    removeEventListener() {},
    setTimeout(fn, ms) { const id = nextId++; timers.push({ id, fn, ms }); return id; },
    clearTimeout(id) { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); }
  };
  const els = [];
  const makeAudio = () => {
    const el = {
      src: '', currentTime: 0, volume: 1, loop: false, preload: '', paused: true, plays: 0,
      play() { this.plays++; this.paused = false; return undefined; },
      pause() { this.paused = true; },
      addEventListener() {}
    };
    els.push(el);
    return el;
  };
  const runTimers = () => { for (const t of timers.splice(0)) t.fn(); };
  return { win, makeAudio, timers, els, runTimers };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const waitMs = (ms) => { const t = Date.now(); while (Date.now() - t < ms); };

// A fake AudioContext and fetch, put on globalThis for the test and taken off after it. made collects the contexts.
async function withFakeContext(fn, { fileOk = true } = {}) {
  const saved = { AC: globalThis.AudioContext, fetch: globalThis.fetch };
  const made = [];
  class FakeCtx {
    constructor() {
      this.state = 'running'; this.destination = {}; this.currentTime = 0;
      this.gains = []; this.sources = []; this.resumes = 0; this.suspends = 0;
      made.push(this);
    }
    createGain() { const g = { gain: { value: 1 }, connect() {} }; this.gains.push(g); return g; }
    createBufferSource() {
      const s = { buffer: null, playbackRate: { value: 1 }, connect() {}, started: false, stopped: false, onended: null,
        start() { this.started = true; }, stop() { this.stopped = true; } };
      this.sources.push(s);
      return s;
    }
    decodeAudioData() { return Promise.resolve({ duration: 1 }); }
    resume() { this.state = 'running'; this.resumes++; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; this.suspends++; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  globalThis.AudioContext = FakeCtx;
  globalThis.fetch = async () => (fileOk ? { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } : { ok: false });
  try { await fn(made); } finally {
    if (saved.AC === undefined) delete globalThis.AudioContext; else globalThis.AudioContext = saved.AC;
    globalThis.fetch = saved.fetch;
  }
}
const started = (ctx) => ctx.sources.filter((s) => s.started).length;

test('the music and sound effects volumes are independent and clamped to 0..1', () => {
  const w = fakeAudioWorld();
  const audio = createAudio(w.win, w.makeAudio);
  eq(audio.musicVolume, 1, 'music starts at 1');
  eq(audio.sfxVolume, 1, 'sound effects start at 1');
  audio.playMusic('battle');
  const el = w.els[0];
  near(el.volume, 0.5, 0.001, 'battle is 0.5 of the music volume');
  audio.setSfxVolume(0.2);
  near(el.volume, 0.5, 0.001, 'the sound effects volume leaves the music alone');
  audio.setMusicVolume(0.4);
  near(el.volume, 0.2, 0.001, 'music 0.4 times the battle level');
  eq(audio.sfxVolume, 0.2, 'sound effects kept');
  audio.setMusicVolume(2); audio.setSfxVolume(-1);
  eq(audio.musicVolume, 1); eq(audio.sfxVolume, 0);
});
test('the sound effects gain follows its volume once the context exists', async () => {
  await withFakeContext(async (made) => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setSfxVolume(0.3);
    audio.previewSfx();          // not paused: plays a sound, and creates the context
    eq(made.length, 1, 'one context');
    near(made[0].gains[0].gain.value, 0.3, 0.001, 'the gain');
    audio.setSfxVolume(0.6);
    near(made[0].gains[0].gain.value, 0.6, 0.001, 'live');
  });
});
test('a preview with no music element does nothing and does not throw', () => {
  const w = fakeAudioWorld();
  const audio = createAudio(w.win, () => null);
  audio.setPaused(true);
  audio.previewMusic();
  eq(w.timers.length, 0, 'no timer');
});
test('a music preview plays the paused music, and 0.9 s after the last call it pauses and puts the time back', () => {
  const w = fakeAudioWorld();
  const audio = createAudio(w.win, w.makeAudio);
  audio.setPaused(true);
  audio.playMusic('battle');
  const el = w.els[0];
  el.currentTime = 12;
  audio.previewMusic();
  eq(el.plays, 1, 'it plays');
  el.currentTime = 13;           // the track ran on while it played
  audio.previewMusic();          // a second call only moves the timer on
  eq(w.timers.length, 1, 'one timer');
  eq(w.timers[0].ms, 900, '0.9 s');
  w.runTimers();
  ok(el.paused, 'paused again');
  eq(el.currentTime, 12, 'back to where it was at the first call');
});
test('resume during a music preview ends it cleanly: the time goes back, then the music plays on', () => {
  const w = fakeAudioWorld();
  const audio = createAudio(w.win, w.makeAudio);
  audio.setPaused(true);
  audio.playMusic('battle');
  const el = w.els[0];
  el.currentTime = 30;
  audio.previewMusic();
  el.currentTime = 31;
  audio.setPaused(false);
  eq(el.currentTime, 30, 'time back');
  ok(!el.paused, 'playing on');
  eq(el.plays, 2, 'the resume played it again');
  w.runTimers();
  eq(el.currentTime, 30, 'the timer that is gone does nothing');
});

test('a sound preview while paused: resumes, plays once inside 140 ms, suspends 600 ms after the last call', async () => {
  await withFakeContext(async (made) => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setPaused(true);
    audio.playMusic('battle');
    const el = w.els[0];
    audio.previewSfx();
    eq(made.length, 1, 'the context is made');
    const ctx = made[0];
    eq(ctx.resumes, 1, 'resumed for the sound');
    await tick();
    eq(started(ctx), 1, 'one sound');
    audio.previewSfx();          // inside 140 ms: no second sound
    await tick();
    eq(started(ctx), 1, 'still one');
    eq(el.plays, 0, 'the music is not played by a sound preview');
    const hold = w.timers.filter((t) => t.ms === 600);
    eq(hold.length, 1, 'one 600 ms timer');
    eq(ctx.state, 'running', 'running until the hold ends');
    w.runTimers();
    eq(ctx.state, 'suspended', 'suspended 600 ms after the last call');
  });
});
test('a sound preview stops the sounds the pause left held, and a later one is a new sound', async () => {
  await withFakeContext(async (made) => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setPaused(true);
    audio.previewSfx();
    await tick();
    const ctx = made[0];
    const first = ctx.sources[0];
    waitMs(150);
    audio.previewSfx();
    eq(first.stopped, true, 'the held sound stopped');
    await tick();
    eq(started(ctx), 2, 'a new one plays');
  });
});
test('setPaused(false) after a sound preview: no late suspend, and the context stays running', async () => {
  await withFakeContext(async (made) => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setPaused(true);
    audio.previewSfx();
    await tick();
    const ctx = made[0];
    audio.setPaused(false);
    eq(w.timers.filter((t) => t.ms === 600).length, 0, 'the hold timer is gone');
    w.runTimers();
    eq(ctx.state, 'running', 'no suspend after the resume');
  });
});
test('a sound whose buffer arrives after the game went on is not played', async () => {
  await withFakeContext(async (made) => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setPaused(true);
    audio.previewSfx();
    audio.setPaused(false);
    await tick();
    eq(made.length, 1, 'one context');
    eq(started(made[0]), 0, 'nothing played');
  });
});
test('a sound preview with no context, or a missing file, does nothing and does not throw', async () => {
  const w = fakeAudioWorld();
  const none = createAudio(w.win, w.makeAudio);
  none.setPaused(true);
  none.previewSfx();                      // no AudioContext here
  eq(w.timers.length, 0, 'no timer without a context');
  await withFakeContext(async (made) => {
    const v = fakeAudioWorld();
    const audio = createAudio(v.win, v.makeAudio);
    audio.setPaused(true);
    audio.previewSfx();
    await tick();
    eq(started(made[0]), 0, 'the missing file plays nothing');
  }, { fileOk: false });
});
test('dispose clears the sound preview timer', async () => {
  await withFakeContext(async () => {
    const w = fakeAudioWorld();
    const audio = createAudio(w.win, w.makeAudio);
    audio.setPaused(true);
    audio.previewSfx();
    eq(w.timers.filter((t) => t.ms === 600).length, 1, 'set');
    audio.dispose();
    eq(w.timers.filter((t) => t.ms === 600).length, 0, 'cleared');
  });
});
