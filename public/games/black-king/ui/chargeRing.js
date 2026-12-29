// chargeRing.js: a ring under the crosshair while she charges an attack (p.attack.charging, p.attack.charge 0..1). It
// fills as the charge builds, and a tick shows at full. An aimed shot has the crosshair's own ring (ui/crosshair.js), so this
// stays off then. Reads the world, never changes it.
import { WEAPONS } from '../data/weapons.js';

const R = 16;
const CIRC = 2 * Math.PI * R;

export function createChargeRing(parent, doc = globalThis.document) {
  if (!parent || !doc) return null;
  const root = doc.createElement('div');
  root.className = 'bk-charge';
  root.innerHTML = `<svg viewBox="0 0 40 40">
    <circle class="bk-charge-bg" cx="20" cy="20" r="${R}"/>
    <circle class="bk-charge-ring" cx="20" cy="20" r="${R}" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}"/>
    <path class="bk-charge-mark" d="M13 20.5 L18 25.5 L27 14.5"/></svg>`;
  parent.append(root);
  const ring = root.querySelector('.bk-charge-ring');
  let lastFrac = -1, on = false, ready = false;

  return {
    // Call once per rendered frame.
    update(world) {
      const p = world.player;
      const a = p.attack;
      const aimed = !!(a && a.aiming && WEAPONS[p.weapon] && WEAPONS[p.weapon].ranged);
      const show = !!(a && a.charging) && !aimed && p.state !== 'dead';
      if (show !== on) { on = show; root.classList.toggle('on', show); }
      if (!show) { lastFrac = -1; ready = false; return; }
      const frac = Math.max(0, Math.min(1, Number(a.charge) || 0));
      if (frac !== lastFrac) {
        ring.setAttribute('stroke-dashoffset', String(CIRC * (1 - frac)));
        lastFrac = frac;
      }
      const isReady = frac >= 1;
      if (isReady !== ready) { ready = isReady; root.classList.toggle('bk-ready', isReady); }
    },
    get visible() { return on; },
    dispose() { root.remove(); }
  };
}
