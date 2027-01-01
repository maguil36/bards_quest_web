// motifFx.js: what every fraymotif has in common, in its own colours (MOTIF_LOOK in data/visuals.js). It opens with a pillar
// of light, a bubble, waves over the board and its name slamming in. In the finale the edges of the picture burn, and when
// the last deed is done they go out. It adds no draw call of its own: the pictures are epic.js's, and what a fraymotif does
// to the whole world is render/worldFx.js. `shared`: the pools of effects.js, with `epic` (epic.js).
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { MOTIF_LOOK } from '../data/visuals.js';

export function createMotifFx(scene, shared) {
  const epic = shared.epic;
  let burning = false;   // the edges are lit

  // The name and the burning edges, over the picture and under the HUD's panels.
  let title = null, edge = null;
  if (typeof document !== 'undefined' && document.body) {
    title = document.createElement('div'); title.className = 'bk-motif-title'; title.setAttribute('aria-hidden', 'true');
    edge = document.createElement('div'); edge.className = 'bk-motif-edge'; edge.setAttribute('aria-hidden', 'true');
    // Before the HUD, so its panels stay readable over them.
    const hud = document.getElementById('hud');
    if (hud) hud.before(edge, title); else document.body.append(edge, title);
  }
  const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
  function paint(el, look) { el.style.setProperty('--main', css(look.main)); el.style.setProperty('--hot', css(look.hot)); el.style.setProperty('--dark', css(look.dark)); }
  function play(el) { el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on'); }

  function say(id, look) {
    if (!title) return;
    title.replaceChildren();
    for (const word of FRAYMOTIFS[id].name.toUpperCase().split(' ')) { const s = document.createElement('span'); s.textContent = word; title.append(s); }
    paint(title, look);
    play(title);
  }

  const spread = (n, p, speed, rise, life, hex, emit) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, v = speed * (0.6 + 0.8 * Math.random()); emit(p.x + Math.cos(a) * 0.5, p.y + 0.15, p.z + Math.sin(a) * 0.5, Math.cos(a) * v, rise * (0.4 + Math.random()), Math.sin(a) * v, life * (0.7 + 0.6 * Math.random()), hex); }
  };

  function open(id, p) {
    const look = MOTIF_LOOK[id], chest = { x: p.x, y: p.y + 1, z: p.z };
    epic.veil(look.dark, 0.55, 0.85, { rise: 0.04, fall: 0.6 });
    epic.flash(look.hot, 0.55, 0.3);
    epic.lines(0xffffff, 0.75, 0.7, chest);
    epic.pillar(p, look.main, 2.5, 60, 0.75);   // gone soon: the fight goes on behind it
    epic.pillar(p, look.hot, 0.9, 60, 0.5);
    epic.shell(chest, look.main, 9, 0.7);
    epic.spikes(p, 3.4, 18, 1.5);
    shared.star(chest, 0xffffff, 4.5, { time: 0.3 });
    shared.star(chest, look.main, 3, { time: 0.45 });
    epic.wave(p, 0xffffff, 10, 0.5); epic.wave(p, look.main, 18, 0.9);
    spread(44, p, 9, 9, 0.8, look.main, shared.spark); spread(26, p, 5, 13, 1, look.hot, shared.spark); spread(26, p, 9, 1.4, 0.8, 0xd8d0c4, shared.dust);
    say(id, look);
  }

  // The finale: the big picture of the last deed, and the edges of the picture burn.
  function arm(id, p) {
    const look = MOTIF_LOOK[id];
    epic.pillar(p, look.hot, 1.7, 60, 0.6);
    epic.shell({ x: p.x, y: p.y + 1, z: p.z }, look.hot, 5, 0.5);
    epic.lines(look.hot, 0.6, 0.5, { x: p.x, y: p.y + 1, z: p.z });
    epic.wave(p, look.hot, 12, 0.6);
    spread(30, p, 5, 11, 0.8, look.hot, shared.spark);
    if (edge) { paint(edge, look); edge.classList.add('is-on'); burning = true; }
  }

  function over() { if (burning) edge.classList.remove('is-on'); burning = false; }

  return {
    handle(events, world) {
      for (const e of events) {
        if (e.type === 'motifStart') open(e.id, world.player.pos);
        else if (e.type === 'motifArmed') arm(e.id, world.player.pos);
        else if (e.type === 'motifEnding' || e.type === 'motifEnd') { over(); if (world.motif?.film && e.type === 'motifEnding') epic.clearView(); }
      }
    },
    // More time (Extend) can take the edges out of their finale again, and says nothing: they go out then.
    update(dt, world) {
      const m = world.motif;
      if (burning && !(m && m.armed)) over();
    },
    reset() {
      over();
      if (title) title.classList.remove('is-on');
    }
  };
}
