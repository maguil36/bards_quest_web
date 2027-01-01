// loading.test.mjs: the clip store and the clip worker's batch, the ball track of every clip, the audio that waits for open(),
// the motif lengths, and the pace (resolution, and when the picture is drawn).
import { test, eq, ok, near } from './kit.mjs';
import { CLIPS, isPair } from '../anims/index.js';
import { POSED_BONES } from '../anims/bones.js';
import { compiledOf, storeCompiled, clipEntries, compileEntries, orderKeys } from '../render/clipStore.js';
import { sampleCompiled } from '../render/clipMath.js';
import { readBallTrack, createStickFigure } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { createAudio, DEFAULT_MOTIF_SECONDS } from '../audio/audio.js';
import { createPace } from '../render/pace.js';
import { BUDGET } from '../data/visuals.js';

const NB = POSED_BONES.length;
const plain = () => Object.values(CLIPS).flatMap((c) => (isPair(c) ? [c.attacker, c.victim] : [c]));

test('a clip is compiled once: every animator gets the same compiled data', () => {
  const clip = CLIPS.idle;
  eq(compiledOf(clip), compiledOf(clip), 'same object back');
  const a = createAnimator(createStickFigure({})), b = createAnimator(createStickFigure({}));
  a.play(clip); b.play(clip);
  ok(a.compiled === b.compiled, 'two animators share the compiled clip');
  ok(a.compiled === compiledOf(clip), 'and it is the store\'s');
});

test('storeCompiled keeps what is there and only fills a clip with none', () => {
  const clip = { duration: 1, loop: false, keys: [{ t: 0, pose: {} }, { t: 1, pose: {} }] };
  const first = compiledOf(clip);
  storeCompiled(clip, { other: true });
  ok(compiledOf(clip) === first, 'an existing entry is kept');
  const fresh = { duration: 1, loop: false, keys: [] };
  storeCompiled(fresh, { other: true });
  eq(compiledOf(fresh).other, true, 'an empty clip takes the stored data');
});

test('the worker batch gives the same numbers as the store for 30 clips', () => {
  const entries = clipEntries(CLIPS);
  const keys = orderKeys(entries, ['whip_', 'pawn_']).slice(0, 30);
  eq(keys.length, 30, 'thirty keys');
  const batch = compileEntries(entries, keys);
  const q1 = new Float64Array(NB * 4), h1 = new Float64Array(3), q2 = new Float64Array(NB * 4), h2 = new Float64Array(3);
  batch.forEach(({ key, data }, i) => {
    eq(data.n, compiledOf(entries.get(key)).n, `${key} key count`);
    for (const t of [0, 0.3, 0.5, 0.9, 1]) {
      sampleCompiled(data, t, NB, q1, h1);
      sampleCompiled(compiledOf(entries.get(keys[i])), t, NB, q2, h2);
      for (let k = 0; k < NB * 4; k++) near(q1[k], q2[k], 1e-5, `${key} t${t} quat`);
      for (let k = 0; k < 3; k++) near(h1[k], h2[k], 1e-5, `${key} t${t} hips`);
    }
  });
});

test('the worker takes her clips first, then the pawns, then the rest', () => {
  const entries = clipEntries(CLIPS);
  const keys = orderKeys(entries, ['whip_idle', 'whip_run', 'whip_walk', 'whip_jump', 'whip_L', 'whip_H', 'whip_E', 'pawn_']);
  eq(keys.length, entries.size, 'every key once');
  eq(new Set(keys).size, keys.length, 'no key twice');
  ok(keys[0].startsWith('whip_idle'), 'her idle first');
  const hers = keys.map((k, i) => (/^whip_(idle|run|walk|jump|L|H|E)/.test(k) ? i : -1)).filter((i) => i >= 0);
  const pawns = keys.map((k, i) => (k.startsWith('pawn_') ? i : -1)).filter((i) => i >= 0);
  ok(Math.max(...hers) < Math.min(...pawns), 'her clips before the pawns');
  const restAt = keys.findIndex((k) => !/^(whip_(idle|run|walk|jump|L|H|E)|pawn_)/.test(k));
  ok(restAt > Math.max(...pawns), 'the pawns before the rest');
});

test('readBallTrack reads the same track for every clip as before, at nine times', () => {
  // The old rule: a clip's `balls`, else its keys.
  const before = (clip, t, out) => {
    const keys = clip && (clip.balls || clip.keys);
    if (!keys) return false;
    let a = null, b = null;
    for (const k of keys) { if (!k.ball) continue; if (k.t <= t) a = k; if (k.t >= t && !b) b = k; }
    if (!a || !b) return false;
    const span = b.t - a.t, f = span > 1e-9 ? (t - a.t) / span : 0;
    out.x = a.ball[0] + (b.ball[0] - a.ball[0]) * f; out.y = a.ball[1] + (b.ball[1] - a.ball[1]) * f; out.z = a.ball[2] + (b.ball[2] - a.ball[2]) * f;
    return true;
  };
  let tracks = 0;
  for (const clip of plain()) {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, o1 = {}, o2 = {};
      const got = readBallTrack(clip, t, o1), want = before(clip, t, o2);
      eq(got, want, `${clip.name || 'clip'} at ${t}: active`);
      if (want) { tracks++; near(o1.x, o2.x, 1e-12); near(o1.y, o2.y, 1e-12); near(o1.z, o2.z, 1e-12); }
    }
  }
  ok(tracks > 0, 'some clips carry a ball track');
});
test('asking for a ball track never builds the poses of a clip', () => {
  const lazy = plain().filter((c) => Object.getOwnPropertyDescriptor(c, 'keys').get);
  ok(lazy.length > 500, `${lazy.length} clips are worked out on first use`);
  ok(lazy.every((c) => 'balls' in c), 'each says whether it has a track');
  const clip = { duration: 1, balls: null, get keys() { throw new Error('built on the main thread'); } };
  ok(!readBallTrack(clip, 0.5, {}), 'no track, and the keys were not touched');
});

// A fake AudioContext and fetch that count what is made. Put on globalThis for the test only.
async function withFakeAudio(fn) {
  const saved = { AC: globalThis.AudioContext, fetch: globalThis.fetch };
  const made = [];
  class FakeCtx {
    constructor() { this.state = 'suspended'; this.destination = {}; this.currentTime = 0; made.push(this); }
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    createBufferSource() { return { buffer: null, playbackRate: { value: 1 }, connect() {}, start() {}, stop() {} }; }
    decodeAudioData() { return Promise.resolve({ duration: 1 }); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  globalThis.AudioContext = FakeCtx;
  globalThis.fetch = async () => ({ ok: false });
  try { await fn(made); } finally {
    if (saved.AC === undefined) delete globalThis.AudioContext; else globalThis.AudioContext = saved.AC;
    globalThis.fetch = saved.fetch;
  }
}
// A window that keeps its listeners, so a test can send a gesture.
function fakeWin() {
  const listeners = {};
  return {
    listeners,
    addEventListener(t, fn) { (listeners[t] ||= []).push(fn); },
    removeEventListener(t, fn) { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
    setTimeout: (fn) => { fn(); return 0; }, clearTimeout() {}
  };
}
// Fake <audio> elements: each keeps its listeners, so a test can say when metadata has come.
function fakeElements() {
  const els = [];
  const make = (src) => {
    const el = { src, duration: NaN, preload: '', volume: 1, loop: false, currentTime: 0, listeners: {},
      play() { return undefined; }, pause() {},
      addEventListener(t, fn) { (el.listeners[t] ||= []).push(fn); } };
    els.push(el);
    return el;
  };
  return { els, make };
}

test('no audio context before open() or a gesture, and a sound asked for before then makes none', () => withFakeAudio(async (made) => {
  const win = fakeWin();
  const audio = createAudio(win, fakeElements().make);
  eq(made.length, 0, 'nothing made at creation');
  audio.playSfx('hit-light');
  audio.handle([{ type: 'hit', heavy: false }], null);
  eq(made.length, 0, 'a sound before any gesture makes no context');
  audio.open();
  eq(made.length, 1, 'open() makes the one context');
  eq(made[0].state, 'suspended', 'and it waits for a gesture');
  audio.open();
  eq(made.length, 1, 'a second open() adds no context');
}));

test('a gesture unlocks sound and makes the context, and open() reads the track lengths', () => withFakeAudio(async (made) => {
  const win = fakeWin();
  const fakes = fakeElements();
  const audio = createAudio(win, fakes.make);
  for (const fn of win.listeners.pointerdown || []) fn();
  eq(made.length, 1, 'the gesture makes the context');
  const before = fakes.els.length;
  audio.open();
  eq(fakes.els.length - before, 5, 'open() probes the five fraymotif tracks');
  eq(audio.motifDuration('fury-fugue'), DEFAULT_MOTIF_SECONDS, 'the default until the metadata comes');
  const probe = fakes.els.find((el) => el.src.endsWith('fury-fugue.mp3'));
  for (const fn of probe.listeners.loadedmetadata || []) { probe.duration = 42; fn(); }
  eq(audio.motifDuration('fury-fugue'), 42, 'the real length once it is read');
}));

test('motifDuration only reads: it makes no audio element', () => withFakeAudio(async () => {
  const fakes = fakeElements();
  const audio = createAudio(fakeWin(), fakes.make);
  audio.motifDuration('tempest-tonic');
  audio.motifDuration('vengeful-vibrato');
  eq(fakes.els.length, 0, 'no element made');
}));

// Frames of one kind on a fresh pace, from scale `scale`. Returns the scale after them.
const frames = (p, scale, interval, busy, count) => {
  let s = scale;
  for (let i = 0; i < count; i++) s = p.sample(interval, busy, interval / 1000, s);
  return s;
};

test('the pace: slow frames with an idle processor go down, a busy one holds, steady fast frames go up', () => {
  near(frames(createPace(BUDGET), 1, 25, 5, 45), 0.9, 1e-9, 'slow frames, idle processor: the resolution drops one step');
  near(frames(createPace(BUDGET), 1, 25, 22, 45), 1, 1e-9, 'slow frames the processor is busy for: it stays');
  near(frames(createPace(BUDGET), 0.9, 12, 3, 45), 1, 1e-9, 'fast frames: it goes up');
  near(frames(createPace(BUDGET), 1, 12, 3, 45), 1, 1e-9, 'at the top it stays');
});

test('the pace: nothing changes until a full window of frames has come after the last change', () => {
  const p = createPace(BUDGET);
  let s = frames(p, 1, 25, 5, 45);
  near(s, 0.9, 1e-9, 'first step down');
  s = frames(p, s, 25, 5, 44);
  near(s, 0.9, 1e-9, 'the window starts empty: 44 more slow frames change nothing');
  s = frames(p, s, 25, 5, 1);
  near(s, 0.8, 1e-9, 'the 45th does');
});

test('the pace: one 600 ms frame among good ones changes nothing', () => {
  const window = (from) => {
    let s = from;
    const p = createPace(BUDGET);
    for (let i = 0; i < 45; i++) s = p.sample(i === 20 ? 600 : 16.7, 3, i === 20 ? 0.6 : 0.0167, s);
    return s;
  };
  near(window(1), 1, 1e-9, 'a hiccup does not lower it');
  near(window(0.8), 0.9, 1e-9, 'and does not keep it from going up');
});

test('the pace: frames faster than about 120 a second are not chased', () => {
  const p = createPace(BUDGET);
  let s = 1;
  for (let i = 0; i < 300; i++) s = p.sample(i % 2 ? 8.4 : 4.2, 2, 0.006, s);
  near(s, 1, 1e-9, 'a 240 Hz screen that gets 120 to 240 keeps its sharpness');
});

test('the pace: a steady 33 ms frame with an idle processor goes down', () => {
  near(frames(createPace(BUDGET), 1, 33, 5, 45), 0.9, 1e-9, 'slow');
});

test('the pace: a mix of 8.3 and 16.7 ms frames goes down, and never below 0.75', () => {
  const p = createPace(BUDGET);
  let s = 1, low = 1;
  for (let i = 0; i < 300; i++) {
    s = p.sample(i % 2 ? 16.7 : 8.3, 3, (i % 2 ? 16.7 : 8.3) / 1000, s);
    low = Math.min(low, s);
  }
  near(s, 0.75, 1e-9, 'the fast screen floor');
  near(low, 0.75, 1e-9, 'it went down and never under the floor');
});

test('the pace: steady 8.3 ms frames go up from the floor', () => {
  let s = frames(createPace(BUDGET), 0.5, 8.3, 0, 45);
  near(s, 0.6, 1e-9, 'first step up');
  const p = createPace(BUDGET);
  s = frames(p, 0.5, 8.3, 0, 1500);
  near(s, 1, 1e-9, 'and on to the top');
});

test('the pace: steady 16.7 ms frames are not slow', () => {
  near(frames(createPace(BUDGET), 1, 16.7, 3, 135), 1, 1e-9, 'at the top they change nothing');
});

test('the pace: busy frames never lower it', () => {
  near(frames(createPace(BUDGET), 1, 33, 30, 135), 1, 1e-9, 'the processor is the slow part');
});

test('the pace: a step up taken back within 10 s doubles the wait before the next one', () => {
  const p = createPace(BUDGET);
  const changes = [];
  let t = 0, s = 0.5;
  const run = (interval, busy, seconds) => {
    const end = t + seconds;
    while (t < end) {
      const next = p.sample(interval, busy, interval / 1000, s);
      if (next !== s) changes.push({ at: t, from: s, to: next });
      s = next; t += interval / 1000;
    }
  };
  run(8.3, 0, 2);     // the window fills and the first step up comes
  run(33, 5, 2.5);    // slow and idle: the step up is taken back, well inside 10 s
  run(8.3, 0, 15);    // fast again: the next step up
  const ups = changes.filter((c) => c.to > c.from), downs = changes.filter((c) => c.to < c.from);
  eq(downs.length, 1, 'one step down');
  ok(ups.length >= 2, 'a step up, then another');
  const gap = ups[1].at - downs[0].at;
  ok(gap >= 4.8 && gap <= 5.4, `the wait after the regretted step is doubled to 5 s, got ${gap.toFixed(2)}`);
});

test('the pace: paused draws at most 30 times a second, and the first frame after a change is drawn', () => {
  const p = createPace(BUDGET);
  ok(p.draws({ paused: false, visible: true, now: 0 }), 'the first frame is drawn');
  eq(p.draws({ paused: true, visible: true, now: 10 }), false, 'paused, 10 ms later: not yet');
  eq(p.draws({ paused: true, visible: true, now: 40 }), true, 'paused, 40 ms later: drawn');
  eq(p.draws({ paused: true, visible: true, now: 50 }), false, 'and not again at once');
  p.changed();
  eq(p.draws({ paused: true, visible: true, now: 55 }), true, 'a change draws at once while paused (a resize)');
  eq(p.draws({ paused: false, visible: true, now: 56 }), true, 'running draws every frame');
});

test('the pace: paused, a 60 Hz screen draws every second frame and a 120 Hz one every fourth', () => {
  for (const [hz, every] of [[60, 2], [120, 4]]) {
    const p = createPace(BUDGET);
    let drawn = 0;
    for (let i = 0; i < hz; i++) if (p.draws({ paused: true, visible: true, now: (i * 1000) / hz + (i % 3) * 0.1 })) drawn++;
    eq(drawn, hz / every, `${hz} Hz`);
  }
});

test('the pace: nothing is drawn while the picture is not visible, and the first visible frame after a change is drawn', () => {
  const p = createPace(BUDGET);
  eq(p.draws({ paused: false, visible: false, now: 0 }), false, 'not visible: no draw');
  eq(p.draws({ paused: false, visible: false, now: 16 }), false, 'still none');
  ok(p.draws({ paused: false, visible: true, now: 32 }), 'visible again: drawn');
  p.changed();
  eq(p.draws({ paused: true, visible: false, now: 40 }), false, 'a change while hidden waits');
  ok(p.draws({ paused: true, visible: true, now: 48 }), 'and is drawn when visible');
});
