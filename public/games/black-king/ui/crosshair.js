// crosshair.js: the aim reticle. Shown while aiming. A ring shows the bow's charge,
// and a short flash marks a weak-spot hit. Reads the world and its events, never changes them.
import { WEAPONS } from '../data/weapons.js';

const FLASH_TIME = 0.25; // s the weak-spot flash stays up
const RING_R = 14;       // px radius of the charge ring
const CSS = `
.bk-cross{position:fixed;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:5;display:none}
.bk-cross.on{display:block}
.bk-cross svg{position:absolute;left:-20px;top:-20px;width:40px;height:40px;overflow:visible}
.bk-cross .dot{fill:#fff;stroke:#1a1224;stroke-width:1.5}
.bk-cross .tick{stroke:#fff;stroke-width:2;stroke-linecap:round;filter:drop-shadow(0 0 1px #1a1224)}
.bk-cross .ring-bg{fill:none;stroke:rgba(26,18,36,.55);stroke-width:3}
.bk-cross .ring{fill:none;stroke:#ffd34d;stroke-width:3;stroke-linecap:round;transform:rotate(-90deg);transform-origin:20px 20px}
.bk-cross.weak .dot,.bk-cross.weak .tick{stroke:#b35cff;fill:#ffd34d}
.bk-cross.flash svg{animation:bkFlash .25s ease-out}
@keyframes bkFlash{0%{transform:scale(1.8)}100%{transform:scale(1)}}
`;

export function createCrosshair(doc = globalThis.document) {
  if (!doc || !doc.body) return null;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);
  const root = doc.createElement('div');
  root.className = 'bk-cross';
  const circ = 2 * Math.PI * RING_R;
  root.innerHTML = `<svg viewBox="0 0 40 40">
    <circle class="ring-bg" cx="20" cy="20" r="${RING_R}"/>
    <circle class="ring" cx="20" cy="20" r="${RING_R}" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"/>
    <line class="tick" x1="20" y1="11" x2="20" y2="15"/><line class="tick" x1="20" y1="25" x2="20" y2="29"/>
    <line class="tick" x1="11" y1="20" x2="15" y2="20"/><line class="tick" x1="25" y1="20" x2="29" y2="20"/>
    <circle class="dot" cx="20" cy="20" r="1.8"/></svg>`;
  doc.body.appendChild(root);
  const ring = root.querySelector('.ring');
  let flash = 0;
  let lastFrac = -1;

  // How far the held shot is charged. A move without a charge keeps the ring full.
  function fraction(world) {
    const p = world.player;
    if (p.attack && p.attack.aiming) return p.attack.charging ? Math.min(1, p.attack.charge || 0) : 1;
    return 1;
  }

  return {
    // Call once per sim step with that step's events.
    handle(events) {
      for (const e of events) if (e.type === 'weakspot') flash = FLASH_TIME;
    },
    // A new fight: no flash left over, and the ring is drawn again.
    reset() { flash = 0; lastFrac = -1; },
    // Call once per rendered frame.
    update(world, dt) {
      const p = world.player;
      const aiming = !!(p.attack && p.attack.aiming);
      const ranged = !!(WEAPONS[p.weapon] && WEAPONS[p.weapon].ranged);
      const show = aiming && ranged && p.state !== 'dead';   // unaimed, the middle of the view is her own head
      root.classList.toggle('on', show);
      if (!show) { flash = 0; return; }
      const frac = fraction(world);
      if (frac !== lastFrac) {
        ring.setAttribute('stroke-dashoffset', String((2 * Math.PI * RING_R) * (1 - frac)));
        lastFrac = frac;
      }
      root.classList.toggle('weak', flash > 0);
      if (flash > 0) {
        flash = Math.max(0, flash - dt);
        root.classList.toggle('flash', flash > 0 && flash > FLASH_TIME - 0.001);
      } else root.classList.remove('flash');
    },
    get visible() { return root.classList.contains('on'); }
  };
}
