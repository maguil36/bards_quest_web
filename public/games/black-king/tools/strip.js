import { spawnProjectile } from '../sim/projectiles.js';
// strip.js: films the running game into a grid of small frames, for checking moves the way the player sees them.
// In the page: const { strip } = await import('./tools/strip.js'); await strip({ scene, keys, from, to, n, zoom });
// keys: [[seconds, 'down' | 'up' | 'tap', code]]: a KeyboardEvent code, or 'Mouse0' / 'Mouse2'. Times are game seconds.
const press = (code, down) => {
  if (code.startsWith('Mouse')) {
    const b = Number(code[5]);
    document.getElementById('view').dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: b, buttons: down ? 1 << b : 0, bubbles: true }));
  } else window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
};
export async function strip({ scene, keys = [], from = 0, to = 2, n = 20, zoom = 2, cols = 5, setup, speed = 1, cx = 0.5, cy = 0.5, shots = 0, height = innerHeight }) {
  const game = window.BlackKing, src = document.getElementById('view');
  document.getElementById('strip')?.remove();
  if (scene) game.restart(scene);
  if (setup) setup(game.world);
  game.setSpeed(speed);
  if (game.paused) game.resume();
  const rows = Math.ceil(n / cols), out = document.createElement('canvas');
  out.id = 'strip'; out.width = innerWidth; out.height = height;
  out.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111';
  const g = out.getContext('2d'), w = out.width / cols, h = out.height / rows;
  const todo = keys.map((k) => [...k]).sort((a, b) => a[0] - b[0]), log = [];
  let shot = 0, nextShot = 0.3;
  await new Promise((done) => {
    const tick = () => {
      const t = game.world.time;
      // shots: a bullet flies at her from 12 m ahead every `shots` seconds.
      if (shots && t >= nextShot) {
        nextShot = t + shots;
        const p = game.world.player, f = p.facing, k = 12 + (p.ninja ? 6 : 0);
        spawnProjectile(game.world, { owner: 'enemy', pos: { x: p.pos.x + f.x * k, y: 1.2, z: p.pos.z + f.z * k }, vel: { x: -f.x * 22, y: 0, z: -f.z * 22 }, radius: 0.2, damage: 5, life: 3, type: 'bullet' });
      }
      while (todo.length && todo[0][0] <= t) {
        const [, how, code] = todo.shift();
        if (how !== 'up') press(code, true);
        if (how === 'up') press(code, false);
        if (how === 'tap') todo.unshift([t + 0.04, 'up', code]), todo.sort((a, b) => a[0] - b[0]);
      }
      if (shot < n && t >= from + ((to - from) * shot) / Math.max(1, n - 1)) {
        game.view.render();   // the canvas is empty again when this runs before the game's own frame
        const sh = src.height / zoom, sw = (sh * w) / h;
        g.drawImage(src, src.width * cx - sw / 2, src.height * cy - sh / 2, sw, sh, (shot % cols) * w, Math.floor(shot / cols) * h, w - 2, h - 2);
        g.fillStyle = '#fff'; g.font = '12px monospace';
        const p = game.world.player, a = game.actors.visual('player')?.animator;
        g.fillText(`${t.toFixed(2)} ${p.state}${p.attack ? ' ' + p.attack.key : ''}`, (shot % cols) * w + 5, Math.floor(shot / cols) * h + 13);
        log.push([+t.toFixed(2), p.state, game.actors.visual('player')?.clip || '', a && a.overClip ? 'over' : '']);
        shot++;
      }
      if (shot >= n || t > to + 4) { done(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (const [, , code] of keys) press(code, false);
  game.pause();
  document.body.append(out);
  return log;
}

// Films several runs and shows one row for each. runs: a list of strip() options; common: options they share.
export async function strips(runs, common = {}) {
  const all = document.createElement('canvas'), H = Math.floor(innerHeight / runs.length), g = all.getContext('2d'), logs = [];
  all.width = innerWidth; all.height = innerHeight;
  all.style.cssText = 'position:fixed;inset:0;z-index:99999';
  for (let i = 0; i < runs.length; i++) {
    const o = { n: 10, ...common, ...runs[i] };
    logs.push(await strip({ ...o, cols: o.n, height: H }));
    const one = document.getElementById('strip');
    g.drawImage(one, 0, i * H);
    one.remove();
  }
  all.id = 'strip';
  document.body.append(all);
  return logs.map((r) => [...new Set(r.map((x) => x[2] + (x[3] ? '+' : '')))].join(' '));
}
