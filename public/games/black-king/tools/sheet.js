// sheet.js: a contact sheet for checking animations. ?clips=whip_L1,whip_L2 (or ?weapon=whip) &yaw=0.9 &cols=0.1,0.35,...
// One row per clip, one cell per moment, played in order so ropes and chains move as in the game.
import * as THREE from '../vendor/three.module.js';
import { createStickFigure, setWeapon } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { CLIPS, isPair } from '../anims/index.js';
import { ENEMY_LOOK } from '../data/enemyLook.js';
import { dress } from '../render/foeDress.js';
// Which costume a quirk clip is filmed in.
const DRESS = { showoff: 'showoff', lazy: 'lazy', hothead: 'hothead', dancer: 'dancer', polite: 'polite', clumsy: 'clumsy', watchClap: 'showoff', watchPopcorn: 'lazy', watchEyes: 'dancer', watchHeart: 'polite', watchHead: 'clumsy', gloat: 'showoff', trip: 'clumsy', order: 'royal' };
const q = new URLSearchParams(location.search);
const IDS = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe'];
const names = q.get('clips') ? q.get('clips').split(',') : Object.keys(CLIPS).filter((n) => q.get('suffix') ? IDS.some((i) => n.startsWith(i + '_')) && q.get('suffix').split(',').some((x) => n.endsWith('_' + x)) : n.startsWith(q.get('weapon') + '_') || n.startsWith(`abuse_${q.get('weapon')}_`) && q.get('abuse'));
const cols = (q.get('cols') || '0.02,0.16,0.3,0.4,0.45,0.5,0.56,0.66,0.8,0.95').split(',').map(Number);
const W = Number(q.get('w') || 150), H = Number(q.get('h') || 150), yaw = Number(q.get('yaw') || 0.9), dist = Number(q.get('dist') || 5.2), pitch = Number(q.get('pitch') || 0.12), cz = Number(q.get('cz') || 0), look = Number(q.get('cy') || 1.05);
const canvas = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const FOLD = Number(q.get('fold') || cols.length), ROWS = Math.ceil(cols.length / FOLD);   // &fold=10: a long clip goes on in the next row
R.setSize(W * FOLD, H * names.length * ROWS, false);
R.setScissorTest(true);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe8edf5);
scene.add(new THREE.HemisphereLight(0xffffff, 0x99907f, 2)); const s = new THREE.DirectionalLight(0xffffff, 1.6); s.position.set(3, 6, 4); scene.add(s);
scene.add(new THREE.GridHelper(8, 8, 0x8899bb, 0xc5cede));
const cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 100);
const label = document.createElement('div'); document.body.append(label);
names.forEach((n, row) => {
  const c = CLIPS[n]; if (!c) { console.error('no clip', n); return; }
  const id = IDS.find((i) => n.startsWith(i + '_') || n.startsWith(`abuse_${i}_`)) || q.get('hold') || null;
  const enemy = Object.keys(ENEMY_LOOK).find((k) => n.startsWith(k.replace('Pawn', '') + '_')) || (n.startsWith('quirk_rook') ? 'rook' : n.startsWith('quirk_bishop') ? 'bishop' : /^(pawn|quirk)/.test(n) ? 'pawn' : null);
  const A = createStickFigure(enemy ? { color: ENEMY_LOOK[enemy].color, height: { rook: 2.8, bishop: 2.5 }[enemy] || 1.6, build: ENEMY_LOOK[enemy].build } : { color: 0x3a4270 });
  setWeapon(A, enemy ? (/watch|empty|fetch|towed|pickUp/.test(n) ? null : ENEMY_LOOK[enemy].weapon) : id); scene.add(A.root);
  if (n.startsWith('quirk_')) dress({ rig: A, height: 1.6 }, DRESS[n.slice(6)], n);
  const an = createAnimator(A); let B = null, bn = null;
  if (isPair(c)) { B = createStickFigure({ color: ENEMY_LOOK.pawn.color, height: 1.6 }); scene.add(B.root); bn = createAnimator(B); B.root.rotation.y = Math.PI; B.root.position.set(0, 0, 1.1); bn.play(c.victim, { fade: 0 }); }
  an.play(isPair(c) ? c.attacker : c, { fade: 0, loop: false });
  const dur = c.duration; let t = 0; const step = 1 / 90;
  A.update(0.3, an);
  cols.forEach((at, i) => {
    while (t < at * dur - 1e-6) { const d = Math.min(step, at * dur - t); an.update(d); A.update(d, an); if (bn) { bn.update(d); B.update(d, bn); } t += d; }
    const cy = look; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, cz + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, cy, cz || 0.1);
    const x = (i % FOLD) * W, y = (names.length * ROWS - 1 - row * ROWS - Math.floor(i / FOLD)) * H; R.setViewport(x, y, W, H); R.setScissor(x, y, W - 1, H - 1); R.render(scene, cam);
  });
  scene.remove(A.root); if (B) scene.remove(B.root);
  const d = document.createElement('div'); d.textContent = n; d.style.cssText = `position:absolute;left:4px;top:${row * ROWS * H + 2}px;font-weight:bold`; document.body.append(d);
});
// &wrap=1: the rows flow down the window and then on to the next block, so many short clips fit one screen.
if (q.get('wrap')) {
  const per = Math.floor(innerHeight / H), bw = W * cols.length + 8, o = document.createElement('canvas');
  o.width = innerWidth; o.height = innerHeight; o.style.cssText = 'position:fixed;inset:0;background:#fff'; const g = o.getContext('2d'); g.font = 'bold 12px sans-serif';
  names.forEach((n, i) => { const x = Math.floor(i / per) * bw, y = (i % per) * H; g.drawImage(canvas, 0, i * H, bw - 8, H, x, y, bw - 8, H); g.fillText(n, x + 3, y + 11); });
  document.body.append(o);
}
window.sheetReady = true;
