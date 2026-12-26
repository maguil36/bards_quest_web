// preview.js: plays any clip or abuse pair on the stick figures. Opens with ?clip=name&t=0.5 for a fixed pose.
import * as THREE from '../vendor/three.module.js';
import { createStickFigure, exportRig, setWeapon } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { CLIPS, GROUPS, isPair } from '../anims/index.js';
import { WEAPONS } from '../data/weapons.js';

const params = new URLSearchParams(location.search);
const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
view.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d2432);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3328, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(3, 6, 4);
scene.add(sun);
const grid = new THREE.GridHelper(6, 12, 0x5a6780, 0x34405a);
scene.add(grid);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 100);
const orbit = { yaw: 0.6, pitch: 0.18, dist: 4.6, target: new THREE.Vector3(0, 0.95, 0) };
function placeCamera() {
  const { yaw, pitch, dist, target } = orbit;
  camera.position.set(target.x + dist * Math.cos(pitch) * Math.sin(yaw), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch) * Math.cos(yaw));
  camera.lookAt(target);
}
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: orbit.yaw, pitch: orbit.pitch }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => {
  if (!drag) return;
  orbit.yaw = drag.yaw - (e.clientX - drag.x) * 0.01;
  orbit.pitch = Math.max(-0.4, Math.min(1.2, drag.pitch + (e.clientY - drag.y) * 0.005));
});
renderer.domElement.addEventListener('wheel', (e) => { orbit.dist = Math.max(1.5, Math.min(12, orbit.dist * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });

// Two figures: Alexis (weapons) and a pawn (1.5 m, sword).
const alexis = createStickFigure({ color: 0xe9d8c0 });
const pawn = createStickFigure({ color: 0xc9a27e, height: 1.5 });
scene.add(alexis.root, pawn.root);
const pawnSword = () => setWeapon(pawn, 'pawnSword');
pawnSword();
const aAnim = createAnimator(alexis);
const pAnim = createAnimator(pawn);

const state = { name: '', isPairClip: false, playing: false, loop: false, speed: 1, scrubbing: false };
const clipSel = document.getElementById('clip');
for (const [g, names] of Object.entries(GROUPS)) {
  const og = document.createElement('optgroup');
  og.label = g;
  for (const n of names) { const o = document.createElement('option'); o.value = n; o.textContent = n; og.appendChild(o); }
  clipSel.appendChild(og);
}

function weaponFor(name) {
  if (name.startsWith('whip_')) return 'whip';
  if (name.startsWith('axe_') || name.startsWith('abuse_axe')) return 'axe';
  if (name.startsWith('abuse_whip')) return 'whip';
  return document.getElementById('weapon').value;
}

function setClip(name, { t = null } = {}) {
  const clip = CLIPS[name];
  if (!clip) return false;
  state.name = name;
  state.isPairClip = isPair(clip);
  const w = weaponFor(name);
  setWeapon(alexis, w || null);
  if (state.isPairClip) {
    aAnim.play(clip.attacker, { name, loop: false, fade: 0 });
    pAnim.play(clip.victim, { name, loop: false, fade: 0 });
    pawn.root.position.set(clip.offset[0], clip.offset[1], clip.offset[2]);
    state.loop = false;
  } else {
    pawn.root.position.set(0, 0, 0);
    aAnim.play(clip, { name, loop: state.loop, fade: 0 });
    pAnim.stop();
    pawnSword();
    pawn.root.position.set(1.6, 0, 0.0);
    pAnim.play(CLIPS.pawn_idle, { loop: true, fade: 0.1 });
  }
  state.playing = t === null;
  clipSel.value = name;
  if (t !== null) { seekAll(t); }
  return true;
}

function seekAll(t) {
  const d = (anim) => (anim.current ? anim.duration : 0);
  const clip = CLIPS[state.name];
  const dur = state.isPairClip ? clip.duration : clip.duration;
  aAnim.seek(t * dur); pAnim.seek(t * dur);
  aAnim.update(0); pAnim.update(0);
  void d;
  document.getElementById('scrub').value = String(Math.round(t * 1000));
}

function frameLoop(last) {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - last);
  if (state.playing && !state.scrubbing) {
    aAnim.speed = state.speed; pAnim.speed = state.speed;
    aAnim.update(dt);
    pAnim.update(dt);
  } else {
    aAnim.update(0); pAnim.update(0);
  }
  alexis.update(dt, aAnim);
  pawn.update(dt, pAnim);
  if (state.name) {
    const clip = CLIPS[state.name];
    const dur = clip.duration;
    const el = aAnim.elapsed;
    const t = Math.min(1, el / dur);
    if (!state.scrubbing) document.getElementById('scrub').value = String(Math.round(t * 1000));
    document.getElementById('info').textContent = `${state.name}  t=${t.toFixed(3)}  ${el.toFixed(2)} / ${dur.toFixed(2)} s  ${aAnim.done ? 'done' : ''}`;
  }
  placeCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(() => frameLoop(now));
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

clipSel.addEventListener('change', () => setClip(clipSel.value));
document.getElementById('weapon').addEventListener('change', () => setClip(state.name || clipSel.value));
document.getElementById('play').addEventListener('click', () => { state.playing = true; if (!state.name) setClip(clipSel.value); if (aAnim.done) setClip(state.name); });
document.getElementById('pause').addEventListener('click', () => { state.playing = false; });
document.getElementById('loop').addEventListener('change', (e) => { state.loop = e.target.checked; if (state.name) setClip(state.name); });
document.getElementById('speed').addEventListener('input', (e) => { state.speed = parseFloat(e.target.value); });
const scrub = document.getElementById('scrub');
scrub.addEventListener('pointerdown', () => { state.scrubbing = true; state.playing = false; });
scrub.addEventListener('pointerup', () => { state.scrubbing = false; });
scrub.addEventListener('input', (e) => { if (state.name) seekAll(parseInt(e.target.value, 10) / 1000); });
document.getElementById('export').addEventListener('click', () => exportRig('stick'));
addEventListener('keydown', (e) => {
  const i = Array.from(clipSel.options).findIndex((o) => o.value === state.name);
  if (e.key === 'ArrowRight' && i >= 0) setClip(clipSel.options[Math.min(clipSel.options.length - 1, i + 1)].value);
  if (e.key === 'ArrowLeft' && i > 0) setClip(clipSel.options[i - 1].value);
  if (e.key === ' ') state.playing = !state.playing;
});

// Hooks for tests and screenshots.
window.preview = {
  names: () => Object.keys(CLIPS),
  setClip: (name, t) => setClip(name, { t: t === undefined ? null : t }),
  seek: (t) => { state.playing = false; if (state.name) seekAll(t); },
  setWeapon: (id) => { document.getElementById('weapon').value = id; setClip(state.name || clipSel.value); },
  setCamera: (yaw, pitch, dist, ty) => { orbit.yaw = yaw; orbit.pitch = pitch; orbit.dist = dist; orbit.target.y = ty ?? orbit.target.y; },
  weapons: Object.keys(WEAPONS),
  rigs: { alexis, pawn },
  ready: true,
};

const initial = params.get('clip') || 'idle';
clipSel.value = initial;
if (params.get('clip')) {
  const t = params.has('t') ? parseFloat(params.get('t')) : null;
  setClip(initial, { t });
} else {
  setClip(initial);
}
resize();
requestAnimationFrame(() => frameLoop(performance.now() / 1000));
