// grist.js: the Grist page, the Switch game's grist torrent (map/mapGristTorrent.js) for Alexis. Transfers cannot
// start here: switchPages.js answers every one "Not in this fight", and the cache is the Switch game's view of it.
import { withSwitch, hostEl } from '../switchPages.js';
import { el } from '../../../shared/dom.js';

export function draw(ctx) {
  return withSwitch(ctx, ({ gristEl, gs }) => {
    // Her grist is the fight's: the page shows what she holds now (the comic's grist comes in at the start, see main.js).
    if (ctx.world && ctx.world.grist) Object.assign(gs.grist.alexis, ctx.world.grist.held);
    const wrap = el('div', 'stats-grist');
    wrap.append(gristEl(gs));
    // The Switch game's hint tells how to take another player's grist. Here nobody else has any, and the window's own line
    // (ui/pageData.js) says where hers comes from.
    for (const hint of wrap.querySelectorAll('.gt-msg.is-hint, .gt-none')) hint.textContent = '';
    return hostEl(wrap);
  });
}
