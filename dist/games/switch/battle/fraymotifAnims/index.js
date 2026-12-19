// index.js: Fraymotif animation registry and entry points: playFraymotifAnimation, syncFraymotifAuras, stopFraymotifFx.

import { PAL, NAME_LEAD_MS, buildInfo, runAnimation, syncAuras, stopFraymotifFx, prog, ease, rng } from './shared.js';
import { OPAL_ANIMS, OPAL_AURAS } from './opal.js';
import { ALEXIS_ANIMS, ALEXIS_AURAS } from './alexis.js';
import { TYSON_ANIMS, TYSON_AURAS } from './tyson.js';
import { NICHOLAS_ANIMS, NICHOLAS_AURAS } from './nicholas.js';
import { AUSTINE_ANIMS, AUSTINE_AURAS } from './austine.js';
import { CHLOE_ANIMS, CHLOE_AURAS } from './chloe.js';
import { ISABELA_ANIMS, ISABELA_AURAS } from './isabela.js';

// Generic fallback for a Fraymotif without its own animation: aspect-coloured rings and rays on the target, one
// strike per real hit (with its own number or MISS), then any self change or stat arrows.
const generic = {
  get duration() { return this._d || 1200; },
  still: 500,
  setup(s) {
    const n = Math.max(1, s.hits.length);
    const sc = s.scratch;
    sc.onEnemy = s.info.hasDamage || s.info.result.statTarget === 'enemy';
    sc.strikeAt = Array.from({ length: n }, (_, i) => 420 + i * 230);
    generic._d = 420 + n * 230 + 450;
    s.hits.forEach((h, i) => s.at(sc.strikeAt[i], () => {
      s.land({ hit: i });
      if (h.hit) s.shake(h.crit ? 9 : 5);
    }));
    s.at(sc.strikeAt[n - 1] + 150, () => s.land({ all: true }));
  },
  draw(g, t, s) {
    const sc = s.scratch;
    const side = sc.onEnemy ? s.enemy : s.player;
    const col = s.color && s.color !== '#000000' ? s.color : PAL.lav;
    const grow = ease.out(prog(t, 0, 380));
    const fade = 1 - prog(t, s.hits.length * 230 + 500, s.hits.length * 230 + 840);
    g.dither(0, 0, g.w, g.h, PAL.void, 0.45 * ease.out(prog(t, 0, 250)) * fade);
    g.ring(side.x, side.y, 8 + grow * 26, col, 0.9 * fade, (8 + grow * 26) * 0.8, 2);
    g.ring(side.x, side.y, 4 + grow * 14, PAL.white, 0.8 * fade, (4 + grow * 14) * 0.8);
    sc.strikeAt.forEach((at, i) => {
      const k = prog(t, at, at + 260);
      if (k <= 0 || k >= 1) return;
      const r = rng(7 + i), hit = s.hits[i] ? s.hits[i].hit : true;
      for (let j = 0; j < 10; j++) {
        const a = (j / 10) * 6.283 + r() * 0.4, d = ease.out(k) * (14 + r() * 16);
        if (hit) g.line(side.x + Math.cos(a) * 4, side.y + Math.sin(a) * 4, side.x + Math.cos(a) * d, side.y + Math.sin(a) * d * 0.8, j % 2 ? PAL.white : col, 1 - k);
      }
      if (hit) g.star(side.x, side.y, 3, PAL.white, 1 - k);
    });
  }
};

// One entry per Fraymotif id (35). Characters not yet built use the generic fallback.
export const FRAYMOTIF_ANIMATIONS = { ...OPAL_ANIMS, ...ALEXIS_ANIMS, ...TYSON_ANIMS, ...NICHOLAS_ANIMS, ...AUSTINE_ANIMS, ...CHLOE_ANIMS, ...ISABELA_ANIMS };
// Persistent auras for multi-turn effects: { id, side, active(battler), draw(g, t, box, view) }.
export const FRAYMOTIF_AURAS = [...OPAL_AURAS, ...ALEXIS_AURAS, ...TYSON_AURAS, ...NICHOLAS_AURAS, ...AUSTINE_AURAS, ...CHLOE_AURAS, ...ISABELA_AURAS];

export function hasCustomAnimation(fraymotifId) {
  return !!FRAYMOTIF_ANIMATIONS[fraymotifId];
}

// args: { characterId, fraymotifId, name, result, player, enemy, before? }. Resolves { cancelled } when done.
export function playFraymotifAnimation(ui, args) {
  const info = buildInfo(ui, args);
  const anim = FRAYMOTIF_ANIMATIONS[args.fraymotifId] || generic;
  return runAnimation(ui, info, anim, NAME_LEAD_MS);
}

export function syncFraymotifAuras(ui) {
  syncAuras(ui, FRAYMOTIF_AURAS);
}

export { stopFraymotifFx };
