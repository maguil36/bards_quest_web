// battleStatFx.js: the stat raise / lower effect on a battle sprite, drawn in the strife flash's own way (25 fps stepped frames, flat
// colour, black outlines, no easing). Up is blue, down is purple, the same colours as the stat chips (css/switch-battle-fx.css):
//   - the sprite's outline flickers in that colour and the sprite hops up (raise) or squashes down (lower), 3 stepped frames;
//   - its silhouette flashes the colour twice;
//   - a stream of chevrons, cut to the silhouette, runs up (raise) or down (lower), faster for a bigger change.
// The "ATK ▲▲" label that names the stat is the chip float (battleUIEffects.js fxAfterRender), shown when the new stages land.
// Styles and keyframes: css/switch-battle-statfx.css. Every value that depends on the sprite is set with CSSOM (the CSP forbids
// style attributes).

export const STAT_FX_MS = 960;   // 24 frames of 40 ms

const reducedMotion = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// `sprite` is the element holding the battler's <img> (.player-sprite / .enemy-sprite). `changes` is { stat: stages } (only the
// sign and size are used). `done` runs when the effect has played (at once if there is nothing to draw).
export function playStatFx(sprite, changes, done) {
  const img = sprite && sprite.querySelector('img');
  const values = Object.values(changes || {}).map(Number).filter((n) => Number.isFinite(n) && n !== 0);
  if (!img || !values.length) { if (done) done(); return; }

  // Raised and lowered stats in one action: both streams play together; the sprite takes the direction of the larger change.
  const ups = values.filter((n) => n > 0), downs = values.filter((n) => n < 0);
  const size = (list) => Math.min(3, Math.max(0, ...list.map(Math.abs)));
  const lead = size(ups) >= size(downs) ? 'up' : 'down';

  clearStatFx(sprite);
  sprite.classList.add('stat-fx-host');
  const layers = [];
  for (const [dir, list] of [['up', ups], ['down', downs]]) {
    if (!list.length) continue;
    const fx = document.createElement('div');
    fx.className = `stat-fx stat-fx-${dir} stat-fx-x${size(list)}${dir === lead ? ' stat-fx-lead' : ''}`;
    // Cut to the sprite's silhouette: the overlay is the sprite box, the image fills it.
    const mask = `url("${img.currentSrc || img.src}")`;
    fx.style.maskImage = mask;
    fx.style.webkitMaskImage = mask;
    fx.innerHTML = '<div class="stat-fx-tint"></div><div class="stat-fx-chev"></div>';
    sprite.appendChild(fx);
    layers.push(fx);
  }
  img.classList.add(`stat-fx-img-${lead}`);

  const ms = reducedMotion() ? 400 : STAT_FX_MS;
  sprite._statFx = { layers, img, done, timer: setTimeout(() => clearStatFx(sprite), ms) };
}

// Takes an effect off at once (its end, or a new effect on the same sprite) and runs its `done`, so a battle step waiting on it
// always goes on.
export function clearStatFx(sprite) {
  const st = sprite && sprite._statFx;
  if (!st) return;
  sprite._statFx = null;
  clearTimeout(st.timer);
  st.layers.forEach((el) => el.remove());
  st.img.classList.remove('stat-fx-img-up', 'stat-fx-img-down');
  sprite.classList.remove('stat-fx-host');
  if (st.done) st.done();
}
