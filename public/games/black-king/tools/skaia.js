// skaia.js: shows only the Skaia set (no sim, no HUD). An orbiting camera by default. window.SkaiaTest.pose(x, y, z, yaw, pitch)
// places the camera by hand; window.SkaiaTest.info() returns the draw calls and triangles of the last frame.
import { createScene } from '../render/scene.js';
import { createSkaia } from '../render/skaia.js';
import { addLights } from '../render/toon.js';

const params = new URLSearchParams(location.search);
const view = createScene(document.getElementById('view'));
addLights(view.scene);
const skaia = await createSkaia(view.scene);
const cam = view.camera;

function size() { view.resize(innerWidth, innerHeight); }
addEventListener('resize', size);
size();

let orbit = params.get('orbit') !== '0';
let pose = null;
let t = 0;
let last = performance.now();
const target = [0, 0, 0];

window.SkaiaTest = {
  pose(x, y, z, yaw, pitch) {
    orbit = false;
    pose = { x, y, z, yaw, pitch };
  },
  orbit(on) { orbit = !!on; pose = null; },
  info() {
    const i = view.renderer.info.render;
    return { calls: i.calls, triangles: i.triangles };
  }
};

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  if (pose) {
    const { x, y, z, yaw, pitch } = pose;
    cam.position.set(x, y, z);
    cam.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch));
  } else if (orbit) {
    const a = t * 0.06;
    cam.position.set(Math.cos(a) * 30, 6, Math.sin(a) * 30);
    cam.lookAt(target[0], 6, target[2]);
  }
  skaia.update(dt, cam.position);
  skaia.prepare(view.renderer, cam);
  view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
