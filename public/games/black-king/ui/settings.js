// settings.js: the player's settings (music and sound effects volume, key bindings), kept in storage (localStorage in
// the browser). Bad or missing data gives the defaults. Storage may throw (private mode, full disk): then nothing is
// kept. The bindings are the plain object from savedBindings() (input/bindings.js); the caller passes it to
// loadBindings(). Saves from before the two sliders have one `volume`: it stands in for whichever of the two is
// missing.
export const SETTINGS_KEY = 'mspa:black-king:settings';
export const DEFAULT_VOLUME = 1;

const clampVolume = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : DEFAULT_VOLUME);
const pickVolume = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? clampVolume(v) : fallback);

// Returns { music, sfx, bindings }. bindings is {} when nothing valid was saved.
export function loadSettings(storage) {
  let data = null;
  try {
    data = JSON.parse(storage.getItem(SETTINGS_KEY));
  } catch {
    data = null;
  }
  if (!data || typeof data !== 'object') return { music: DEFAULT_VOLUME, sfx: DEFAULT_VOLUME, bindings: {} };
  const bindings = data.bindings && typeof data.bindings === 'object' ? data.bindings : {};
  const old = pickVolume(data.volume, DEFAULT_VOLUME);
  return { music: pickVolume(data.music, old), sfx: pickVolume(data.sfx, old), bindings };
}

// Writes { music, sfx, bindings }. Returns false when storage refused.
export function saveSettings(storage, settings) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify({
      music: clampVolume(settings && settings.music),
      sfx: clampVolume(settings && settings.sfx),
      bindings: (settings && settings.bindings) || {}
    }));
    return true;
  } catch {
    return false;
  }
}
