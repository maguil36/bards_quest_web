// battleBossCutin.js: the boss phase cut-in (docs/game-switch-battle-enemies.md, "Bosses"), in the style of battleVsScreen.js:
// a hard white flash, a dark band with the boss's name, the phase name in big type and the boss's one line. About 1.2 s on a
// virtual clock; a fresh key press or a click runs the rest at 3.5x. DOM only, with no style attributes: the moving values
// are set through CSSOM each frame. Styles are in css/switch-battle-boss.css.

const CUT_MS = 1200;
const FAST_SPEED = 3.5;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Plays one cut-in. `bossId` picks the accent colour (css class). Returns { cancel() }; onDone runs when it ends.
export function playBossPhaseCutIn({ bossId, bossName, phaseName, line, onDone }) {
  const root = el('div', `boss-cutin boss-cutin-${bossId}`);
  const flash = el('div', 'boss-cutin-flash');
  const band = el('div', 'boss-cutin-band');
  const name = el('div', 'boss-cutin-name', bossName.toUpperCase());
  const phase = el('div', 'boss-cutin-phase', phaseName);
  const quote = el('div', 'boss-cutin-line', `"${line}"`);
  band.append(name, phase, quote);
  root.append(flash, band);
  document.body.appendChild(root);

  // The frame at virtual time t (ms).
  const draw = (t) => {
    flash.style.opacity = (t < 70 ? 1 : Math.max(0, 1 - (t - 70) / 90)).toFixed(3);
    band.style.transform = `scaleX(${easeOutCubic(clamp01(t / 200)).toFixed(3)})`;
    const nameP = clamp01((t - 120) / 140);
    name.style.opacity = nameP.toFixed(3);
    name.style.transform = `translateX(${((1 - nameP) * -60).toFixed(1)}px)`;
    const phaseP = clamp01((t - 180) / 120);
    phase.style.opacity = clamp01((t - 180) / 60).toFixed(3);
    phase.style.transform = `scale(${(1 + 0.6 * (1 - easeOutCubic(phaseP))).toFixed(3)})`;
    quote.style.opacity = clamp01((t - 420) / 180).toFixed(3);
    root.style.opacity = (t > 1000 ? Math.max(0, 1 - (t - 1000) / 200) : 1).toFixed(3);
  };

  let speed = 1;
  let vt = 0;
  let last = performance.now();
  const startedAt = last;
  let raf = 0;
  let stopped = false;

  // A fresh key press or a click speeds the rest up. Auto-repeat and events from before the cut-in don't count.
  const onKey = (e) => {
    if (e.repeat) return;
    if (e.timeStamp && e.timeStamp < startedAt) return;
    speed = FAST_SPEED;
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onKey);
  const removeListeners = () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onKey);
  };

  const frame = (now) => {
    if (stopped) return;
    const real = Math.min(64, now - last);
    last = now;
    vt += real * speed;
    draw(Math.min(vt, CUT_MS));
    if (vt >= CUT_MS) {
      stopped = true;
      removeListeners();
      root.remove();
      if (onDone) onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  draw(0);
  raf = requestAnimationFrame(frame);

  return {
    cancel() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      removeListeners();
      root.remove();
    }
  };
}
