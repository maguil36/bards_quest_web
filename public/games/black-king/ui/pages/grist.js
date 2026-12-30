// grist.js: the Grist page, the Switch game's grist torrent (map/mapGristTorrent.js) for Alexis. Transfers cannot
// start here: switchPages.js answers every one "Not in this fight", and the cache is the Switch game's view of it.
import { withSwitch, hostEl } from '../switchPages.js';
import { el } from '../../../shared/dom.js';

export function draw(ctx) {
  return withSwitch(ctx, ({ gristEl, gs }) => {
    const wrap = el('div', 'stats-grist');
    wrap.append(gristEl(gs));
    return hostEl(wrap);
  });
}
