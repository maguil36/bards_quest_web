// props.js: the rocket on the tube, and things that appear on a character for part of a clip: rope or chain wound round it,
// arrows stuck in it, the rocket it was handed. A clip lists them as `prop: { id, from, to }` or an array of those
// (normalized times).
import * as THREE from '../vendor/three.module.js';

const lam = (color) => new THREE.MeshLambertMaterial({ color });
const cyl = (r0, r1, h, color, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), lam(color));

// Turns round the upper arms and body, so the bone they follow is the spine.
function coil(color, radius, turns) {
  const g = new THREE.Group(), geo = new THREE.TorusGeometry(0.255, radius, 5, 18), mat = lam(color);
  for (let i = 0; i < turns; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = -0.1 + i * 0.09;
    m.rotation.set(Math.PI / 2 + (i % 2 ? 0.12 : -0.1), (i % 3) * 0.08 - 0.08, 0);
    g.add(m);
  }
  return g;
}
function arrow(x, y, z, rx, ry) {
  const g = new THREE.Group();
  const shaft = cyl(0.012, 0.012, 0.62, 0x9a6b3f, 5);
  const vane = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.008), lam(0xd23b3b));
  shaft.position.y = 0.26; vane.position.y = 0.5;
  const v2 = vane.clone(); v2.rotation.y = Math.PI / 2;
  g.add(shaft, vane, v2);
  g.position.set(x, y, z); g.rotation.set(rx, ry, 0);
  return g;
}
const MAKE = {
  rope: () => ['spine', coil(0x3a2a22, 0.022, 5)],
  chain: () => ['spine', coil(0x9aa0aa, 0.036, 4)],
  arrow1: () => ['chest', arrow(0.05, 0.1, 0.1, 1.2, 0.3)],
  arrow2: () => ['spine', arrow(-0.06, 0.06, 0.1, 1.5, -0.4)],
  arrow3: () => ['hips', arrow(0.05, -0.02, -0.1, -1.7, 0.2)],
  // in at one ear, out at the other
  arrowHead: () => {
    const g = arrow(0.3, 0.12, 0, 0, 0);
    g.rotation.set(0, 0, 1.57);
    return ['head', g];
  },
  bootL: () => ['foot.L', arrow(0, 0, 0.02, 0.12, 0)],   // through the boot into the floor
  bootR: () => ['foot.R', arrow(0, 0, 0.02, 0.12, 0)],
  ropeLegs: () => {
    const g = new THREE.Group();
    const geo = new THREE.TorusGeometry(0.13, 0.022, 5, 14);
    const mat = lam(0x3a2a22);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0.08, -0.1 - i * 0.07, 0);
      m.rotation.x = Math.PI / 2 + (i % 2 ? 0.1 : -0.1);
      m.scale.set(1.5, 1, 1);
      g.add(m);
    }
    return ['shin.L', g];
  },
  // the rocket, held upright in front of it
  shell: () => {
    const g = new THREE.Group();
    const body = cyl(0.085, 0.085, 0.42, 0x5b6350);
    const nose = cyl(0.001, 0.13, 0.26, 0xd23b3b, 9);
    const fuse = cyl(0.012, 0.012, 0.12, 0xf5c542, 5);
    nose.position.y = 0.32; fuse.position.y = -0.27;
    g.add(body, nose, fuse); g.position.set(0, 0.1, 0.4);
    return ['chest', g];
  },
};

// Shows the props the clip asks for at time t and hides the rest. Meshes are made on first use.
export function updateProps(rig, anim) {
  const clip = anim && anim.current, want = clip && clip.prop, have = rig.props;
  if (rig.warhead) rig.warhead.visible = rig.loaded !== false && !(clip && clip.empty !== undefined && anim.t >= clip.empty);
  if (!want && !have) return;
  const t = anim ? anim.t : 0, list = want ? (Array.isArray(want) ? want : [want]) : [];
  const made = have || (rig.props = {});
  for (const id in made) made[id].visible = false;
  for (const p of list) {
    if (t < p.from || t > p.to) continue;
    if (!made[p.id]) {
      const [bone, mesh] = MAKE[p.id]();
      mesh.traverse((o) => { o.frustumCulled = false; });
      (rig.bones[bone] || rig.root).add(mesh);
      made[p.id] = mesh;
    }
    made[p.id].visible = true;
  }
}
