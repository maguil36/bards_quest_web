// battleSpriteAnim.js: frame-by-frame attack animations for the battle sprites (a weapon swing, a raise or stance, an item's pose).
// Frames: battle_sprites/anim/<id>/<animKey>_<n>.png, n from 0. Manifest: battle_sprites/anim/manifest.json:
//   { "<id>": { "<animKey>": { "frames": N, "ms": [...], "strike": <index> } } }
// Player ids use 'attack' (the main weapon) or 'rpg' (Alexis's RPG); enemy ids use the item id of the move (its itemId).
// With no manifest entry, playSpriteAnim calls onStrike at once and resolves. A frame that fails to load does the same, so a
// missing animation never holds the battle up. Pressing a key (or clicking) during a playback runs the rest FAST_SPEED times
// faster, like the intro's speed-up (battleAnimations.js INTRO_FAST_SPEED).

const ANIM_ROOT = '/games/switch/images/battleUI/battle_sprites/anim';
const FAST_SPEED = 3.5;
const DEFAULT_MS = 40;
const LOAD_TIMEOUT_MS = 2000;

let manifest = null;              // the parsed manifest, once fetched ({} when it is missing)
let manifestPromise = null;
const loadedUrls = new Set();     // frame urls that have loaded
const loadingUrls = new Map();    // frame url -> Promise<boolean>
const playing = new WeakMap();    // sprite img -> { idle, stop } for the playback on it

// Fetches the manifest once and caches it. A missing or broken manifest is {}.
export function loadAnimManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch(`${ANIM_ROOT}/manifest.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((json) => {
        manifest = json && typeof json === 'object' && !Array.isArray(json) ? json : {};
        return manifest;
      });
  }
  return manifestPromise;
}

export const animFrameUrl = (id, animKey, n) => `${ANIM_ROOT}/${id}/${animKey}_${n}.png`;

// The manifest entry for one animation, or null (also null before the manifest has loaded).
export function getAnimEntry(id, animKey) {
  const entry = manifest && manifest[id] && manifest[id][animKey];
  return entry && entry.frames > 0 ? entry : null;
}

function frameUrls(id, animKey, entry) {
  return Array.from({ length: entry.frames }, (_, n) => animFrameUrl(id, animKey, n));
}

function loadFrame(url) {
  if (loadedUrls.has(url)) return Promise.resolve(true);
  if (!loadingUrls.has(url)) {
    loadingUrls.set(url, new Promise((resolve) => {
      const img = new Image();
      const finish = (ok) => {
        clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        if (ok) loadedUrls.add(url);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), LOAD_TIMEOUT_MS);
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = url;
    }));
  }
  return loadingUrls.get(url);
}

// Loads every frame of an entry; resolves true when all of them are there.
function ensureEntry(id, animKey, entry) {
  return Promise.all(frameUrls(id, animKey, entry).map(loadFrame)).then((oks) => oks.every(Boolean));
}

// Loads the frames of the battlers in a fight (their ids). Resolves when the loads are done; a failed load is just skipped later.
export function preloadAnims(ids) {
  return loadAnimManifest().then(() => {
    const jobs = [];
    [...new Set((ids || []).filter(Boolean))].forEach((id) => {
      Object.keys((manifest && manifest[id]) || {}).forEach((animKey) => {
        const entry = getAnimEntry(id, animKey);
        if (entry) jobs.push(ensureEntry(id, animKey, entry));
      });
    });
    return Promise.all(jobs).then(() => undefined);
  });
}

// True when this animation can play at once (the manifest has it and every frame is loaded). Attack code asks this so it never waits.
export function isSpriteAnimReady(id, animKey) {
  const entry = getAnimEntry(id, animKey);
  return !!entry && frameUrls(id, animKey, entry).every((u) => loadedUrls.has(u));
}

// Plays the animation on an <img>: swaps its src frame by frame (ms per frame), calls onStrike when the strike frame shows,
// restores the idle src at the end and resolves. speed scales the timing (2 is twice as fast).
export function playSpriteAnim(imgEl, id, animKey, { onStrike, speed = 1 } = {}) {
  let pendingStrike = onStrike || null;
  const strike = () => {
    const fn = pendingStrike;
    pendingStrike = null;
    if (!fn) return;
    try { fn(); } catch (err) { console.error('[SPRITE ANIM] onStrike failed', err); }
  };
  const skip = () => { strike(); return Promise.resolve(); };
  return loadAnimManifest().then(() => {
    const entry = getAnimEntry(id, animKey);
    if (!entry || !imgEl) return skip();
    return ensureEntry(id, animKey, entry).then((ok) => (ok ? runFrames(imgEl, id, animKey, entry, speed, strike) : skip()));
  });
}

function runFrames(imgEl, id, animKey, entry, speed, strike) {
  return new Promise((resolve) => {
    const ms = Array.from({ length: entry.frames }, (_, i) => (Number(entry.ms && entry.ms[i]) > 0 ? Number(entry.ms[i]) : DEFAULT_MS));
    const starts = [0];
    ms.forEach((d) => starts.push(starts[starts.length - 1] + d));
    const total = starts[starts.length - 1];
    const strikeIdx = Math.min(Math.max(0, Number(entry.strike) || 0), entry.frames - 1);
    const urls = frameUrls(id, animKey, entry);
    const frameAt = (t) => {
      let i = 0;
      while (i < entry.frames - 1 && t >= starts[i + 1]) i++;
      return i;
    };

    // A playback still running on this sprite is cut off: its strike fires, it restores nothing, and this one keeps the idle picture.
    const prev = playing.get(imgEl);
    const idle = prev ? prev.idle : imgEl.src;
    if (prev) prev.stop();

    let rate = speed;
    let virtual = 0;
    let last = performance.now();
    const startedAt = last;
    let shown = -1;
    let timer = null;
    let done = false;
    const advance = () => {
      const now = performance.now();
      virtual += (now - last) * rate;
      last = now;
    };
    const detach = () => {
      clearTimeout(timer);
      timer = null;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onKey);
    };
    const finish = () => {
      if (done) return;
      done = true;
      detach();
      strike();
      if (playing.get(imgEl) === ctl) {
        playing.delete(imgEl);
        imgEl.src = idle;
      }
      resolve();
    };
    const stop = () => {
      if (done) return;
      done = true;
      detach();
      strike();
      resolve();
    };
    const tick = () => {
      clearTimeout(timer);
      timer = null;
      if (done) return;
      advance();
      const i = frameAt(virtual);
      if (i !== shown) {
        shown = i;
        imgEl.src = urls[i];
      }
      if (virtual >= starts[strikeIdx]) strike();
      if (virtual >= total) { finish(); return; }
      const next = i + 1 < entry.frames ? starts[i + 1] : total;
      timer = setTimeout(tick, Math.max(0, (next - virtual) / rate));
    };
    // A fresh key press or click (not auto-repeat, not one from before the playback) speeds the rest up.
    const onKey = (e) => {
      if (done || e.repeat) return;
      if (e.timeStamp && e.timeStamp < startedAt) return;
      advance();
      rate = speed * FAST_SPEED;
      tick();
    };
    const ctl = { idle, stop };
    playing.set(imgEl, ctl);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onKey);
    tick();
  });
}
