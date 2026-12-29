// clipStore.js: the compiled form of each clip, kept once for every animator. Pure, no DOM and no three, so the clip
// worker (anims/clipWorker.js) can use the same functions. A clip is compiled on the worker when it can be, else on first use.
import { compileClip } from './clipMath.js';
import { POSED_BONES } from '../anims/bones.js';

const compiled = new WeakMap();   // clip object -> compiled data (clipMath.js compileClip)

// The compiled data of a clip, compiled now if nothing has stored it yet.
export function compiledOf(clip) {
  let c = compiled.get(clip);
  if (!c) { c = compileClip(clip, POSED_BONES); compiled.set(clip, c); }
  return c;
}

// Keeps compiled data that came from elsewhere (the worker), unless the clip already has some.
export function storeCompiled(clip, c) {
  if (!compiled.has(clip)) compiled.set(clip, c);
}

// Every clip the worker compiles, by key: a plain clip is its name, a pair is `name/attacker` and `name/victim`.
export function clipEntries(CLIPS) {
  const out = new Map();
  for (const [name, c] of Object.entries(CLIPS)) {
    if ('attacker' in c && 'victim' in c) { out.set(`${name}/attacker`, c.attacker); out.set(`${name}/victim`, c.victim); }
    else out.set(name, c);
  }
  return out;
}

// Compiles the clips with these keys. Returns [{ key, data }].
export function compileEntries(entries, keys) {
  return keys.map((key) => ({ key, data: compileClip(entries.get(key), POSED_BONES) }));
}

// The keys in worker order: the clips whose names start with each of `first` in turn (clip order within one prefix), then the rest.
export function orderKeys(entries, first) {
  const out = [], taken = new Set();
  for (const prefix of first) {
    for (const key of entries.keys()) {
      if (!taken.has(key) && key.split('/')[0].startsWith(prefix)) { taken.add(key); out.push(key); }
    }
  }
  for (const key of entries.keys()) if (!taken.has(key)) out.push(key);
  return out;
}

// Compiles every clip on a second thread, the clips whose names start with one of `first` before the rest, and stores what
// comes back. The worker stops when all have come. If it fails, the clips compile on first use, as compiledOf does.
export function startClipWorker(CLIPS, first) {
  const entries = clipEntries(CLIPS);
  const keys = orderKeys(entries, first);
  if (!keys.length) return;
  let worker;
  try { worker = new Worker(new URL('../anims/clipWorker.js', import.meta.url), { type: 'module' }); }
  catch (err) { console.warn('[black-king] clip worker not started:', err.message); return; }
  let left = keys.length;
  worker.onmessage = (e) => {
    for (const { key, data } of e.data) storeCompiled(entries.get(key), data);
    left -= e.data.length;
    if (left <= 0) worker.terminate();
  };
  worker.onerror = () => { console.warn('[black-king] clip worker failed; clips compile on first use'); worker.terminate(); };
  worker.postMessage(keys);
}
