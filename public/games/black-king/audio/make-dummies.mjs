// make-dummies.mjs: writes placeholder audio (quiet, mono, 11025 Hz, 16-bit WAV) at the final file names.
// Run: node public/games/black-king/audio/make-dummies.mjs. No dependencies. Replace any file with an .mp3 of the same name.
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const RATE = 11025;
const here = fileURLToPath(new URL('.', import.meta.url));
const MUSIC_DIR = join(here, 'music');
const SFX_DIR = join(here, 'sfx');
const MUSIC_PEAK = 0.22;
const SFX_PEAK = 0.4;

// Fraymotif tracks are 30 s. The battle loop is shorter to keep the total under 8 MB.
const TRACKS = [
  { name: 'fury-fugue', bpm: 150, scale: [57, 59, 60, 62, 64, 65, 67, 69], wave: 'square', seconds: 30, feel: 'driving' },
  { name: 'tempest-tonic', bpm: 120, scale: [60, 62, 64, 66, 68, 70, 72], wave: 'saw', seconds: 30, feel: 'whole-tone' },
  { name: 'vengeful-vibrato', bpm: 84, scale: [48, 51, 55, 58, 60, 63, 67], wave: 'sine', seconds: 30, feel: 'vibrato' },
  { name: 'raucous-ritardando', bpm: 132, scale: [50, 53, 55, 57, 60, 62, 65], wave: 'triangle', seconds: 30, feel: 'slowing' },
  { name: 'discordant-crescendo', bpm: 100, scale: [53, 54, 58, 59, 63, 64, 68], wave: 'square', seconds: 30, feel: 'crescendo' },
  { name: 'battle', bpm: 140, scale: [45, 48, 50, 52, 55, 57, 60], wave: 'saw', seconds: 12, feel: 'pulse' }
];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Deterministic noise, so the files are the same every run.
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; };
}

function osc(wave, phase) {
  const f = phase - Math.floor(phase);
  switch (wave) {
    case 'square': return f < 0.5 ? 1 : -1;
    case 'saw': return 2 * f - 1;
    case 'triangle': return 4 * Math.abs(f - 0.5) - 1;
    default: return Math.sin(2 * Math.PI * f);
  }
}

// A music track. The melody walks the scale; each feel changes how it moves. The loop fades at both ends.
function makeMusic(t) {
  const n = Math.round(t.seconds * RATE);
  const out = new Float32Array(n);
  const rnd = lcg(t.name.length * 7919 + t.bpm);
  const beat = 60 / t.bpm;
  let when = 0, idx = 0;
  const notes = [];
  while (when < t.seconds) {
    const step = Math.floor(Math.abs(rnd()) * 3) - 1;
    idx = Math.max(0, Math.min(t.scale.length * 2 - 1, idx + step + (rnd() > 0.7 ? 2 : 0)));
    const m = t.scale[idx % t.scale.length] + (idx >= t.scale.length ? 12 : 0);
    let dur = beat / 2;
    if (t.feel === 'slowing') dur = beat / 2 * (1 + 1.5 * (when / t.seconds));
    if (t.feel === 'vibrato') dur = beat * 2;
    notes.push({ at: when, dur, midi: m });
    when += dur;
  }
  for (const nt of notes) {
    const start = Math.floor(nt.at * RATE);
    const len2 = Math.floor(nt.dur * RATE);
    const f = mtof(nt.midi);
    for (let i = 0; i < len2 && start + i < n; i++) {
      const tt = i / RATE;
      const env = Math.min(1, i / (0.01 * RATE)) * Math.exp(-tt * 3 / nt.dur);
      const vib = t.feel === 'vibrato' ? 1 + 0.02 * Math.sin(2 * Math.PI * 5 * tt) : 1;
      out[start + i] += osc(t.wave, (f * vib) * tt) * env;
    }
  }
  // Pulse and noise layers so each track has its own shape.
  for (let i = 0; i < n; i++) {
    const tt = i / RATE;
    const beatPos = (tt / beat) % 1;
    if (t.feel === 'pulse' || t.feel === 'driving') out[i] += (beatPos < 0.05 ? 0.6 * Math.exp(-beatPos * 80) * Math.sin(2 * Math.PI * 60 * tt) : 0);
    if (t.feel === 'whole-tone' && (i % Math.floor(RATE * beat)) < 50) out[i] += 0.2 * rnd();
    if (t.feel === 'crescendo') out[i] *= 0.3 + 0.7 * (tt / t.seconds);
  }
  // Fades at both ends so the loop joins cleanly, then level to the peak.
  const fade = Math.floor(0.05 * RATE);
  for (let i = 0; i < fade; i++) { out[i] *= i / fade; out[n - 1 - i] *= i / fade; }
  return normalise(out, MUSIC_PEAK);
}

// Short sound effects: each is a few oscillators or noise with an envelope.
function makeSfx(name) {
  const rnd = lcg(name.length * 104729 + name.charCodeAt(0));
  const spec = SFX[name];
  const n = Math.round(spec.seconds * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / RATE;
    const k = tt / spec.seconds;
    const env = Math.min(1, i / (0.004 * RATE)) * Math.pow(1 - k, spec.decay || 2);
    const f = spec.from + (spec.to - spec.from) * k;
    let v = osc(spec.wave || 'sine', f * tt);
    if (spec.noise) v = v * (1 - spec.noise) + rnd() * spec.noise;
    out[i] = v * env;
  }
  return normalise(out, SFX_PEAK);
}

const SFX = {
  'swing-light': { seconds: 0.16, from: 900, to: 300, noise: 0.8, decay: 2 },
  'swing-heavy': { seconds: 0.3, from: 300, to: 120, noise: 0.7, decay: 1.5 },
  'hit-light': { seconds: 0.12, from: 260, to: 120, noise: 0.4, decay: 3 },
  'hit-heavy': { seconds: 0.22, from: 160, to: 60, noise: 0.5, decay: 2 },
  parry: { seconds: 0.3, from: 1800, to: 1400, wave: 'triangle', decay: 2.5 },
  block: { seconds: 0.18, from: 700, to: 500, wave: 'square', noise: 0.5, decay: 3 },
  abuse: { seconds: 0.6, from: 220, to: 980, wave: 'saw', decay: 1 },
  jump: { seconds: 0.2, from: 330, to: 660, wave: 'triangle', decay: 2 },
  land: { seconds: 0.14, from: 120, to: 60, noise: 0.5, decay: 3 },
  swap: { seconds: 0.07, from: 1200, to: 1200, wave: 'square', decay: 3 },
  hurt: { seconds: 0.25, from: 480, to: 200, wave: 'saw', decay: 1.5 },
  scared: { seconds: 0.4, from: 600, to: 380, wave: 'triangle', noise: 0.1, decay: 1.2 },
  rally: { seconds: 0.5, from: 392, to: 523, wave: 'square', decay: 1 },
  windup: { seconds: 0.5, from: 200, to: 700, wave: 'triangle', decay: 1 },
  explosion: { seconds: 0.8, from: 90, to: 40, noise: 0.9, decay: 1.2 },
  shot: { seconds: 0.2, from: 1400, to: 300, wave: 'square', decay: 2 },
  heal: { seconds: 0.4, from: 523, to: 1046, wave: 'sine', decay: 1.5 },
  'wave-start': { seconds: 0.6, from: 330, to: 440, wave: 'square', decay: 1 },
  'wave-clear': { seconds: 0.8, from: 523, to: 784, wave: 'triangle', decay: 1.2 }
};

function normalise(samples, peak) {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  const k = max ? peak / max : 1;
  for (let i = 0; i < samples.length; i++) samples[i] *= k;
  return samples;
}

// 16-bit mono PCM WAV.
function toWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

function main() {
  for (const dir of [MUSIC_DIR, SFX_DIR]) {
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir)) if (f.endsWith('.wav')) rmSync(join(dir, f));
  }
  let total = 0;
  for (const t of TRACKS) {
    const file = join(MUSIC_DIR, `${t.name}.wav`);
    const buf = toWav(makeMusic(t));
    writeFileSync(file, buf);
    total += buf.length;
  }
  for (const name of Object.keys(SFX)) {
    const file = join(SFX_DIR, `${name}.wav`);
    const buf = toWav(makeSfx(name));
    writeFileSync(file, buf);
    total += buf.length;
  }
  console.log(`wrote ${TRACKS.length} music and ${Object.keys(SFX).length} sfx, ${(total / 1048576).toFixed(2)} MB`);
}

main();
