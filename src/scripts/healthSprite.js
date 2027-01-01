// healthSprite.js: the life aspect's sprite, the game's health vial.
// Exports render(container, config, pov), called by leftSprite.js for a { type: 'healthbar' } config.

// The life sprite: the game's HEALTH VIAL (public/games/switch/battle/battleVial.js, styles in public/styles.css),
// scaled to 0.44x inside the 72x72 box. The rod and gel positions use the same math as battleVial.js.
export function render(container, config, pov) {
  const maxHp = config.maxHealth > 0 ? config.maxHealth : 1;
  const frac = Math.max(0, Math.min(1, config.currentHealth / maxHp));
  const gel = /^#[0-9a-f]{3,8}$/i.test(config.color || '') ? config.color : '#f10bd2';
  const rodX = (frac > 0 ? 10 + 148 * frac : 0) - 2 - 156;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const numbers = config.showNumbers !== false
    ? `<div style="position: absolute; left: 0; right: 0; top: 3px; text-align: center; font: bold 10px/12px monospace; color: ${gel};">${esc(`${config.currentHealth}/${config.maxHealth}`)}</div>`
    : '';
  const name = config.name
    ? `<div style="position: absolute; left: 0; right: 0; bottom: 1px; text-align: center; font: bold 9px/11px sans-serif; color: ${gel}; white-space: nowrap; overflow: hidden;">${esc(config.name)}</div>`
    : '';

  container.innerHTML = `
        <div style="position: relative; width: 72px; height: 72px;">
          ${numbers}
          <div class="hp-vial vial-hero" role="img" aria-label="Health vial" style="--vial-gel: ${gel}; position: absolute; left: 50%; top: 50%; margin: -22px 0 0 -80px; transform: scale(0.44); transform-origin: 50% 50%;">
            <div class="vial-capsule"></div>
            <div class="hp-track vial-track"></div>
            <div class="vial-rodclip"><div class="vial-rod" style="transform: translateX(${rodX}px);"></div></div>
            <div class="vial-rodclip vial-rodclip-out"><div class="vial-rod vial-rod-out" style="transform: translateX(${rodX}px);"></div></div>
            <div class="hp-current vial-gel" style="width: ${148 * frac}px;"></div>
          </div>
          ${name}
        </div>
      `;
}
