// worldFx.js: what a fraymotif does to the whole world while it plays (WORLD_LOOK in data/visuals.js). One full-screen
// mesh copies the picture drawn so far and paints it again: everything becomes a shade of the look's low, mid and high,
// or grey with a tint. The scenery marks its pixels in the stencil buffer (asScenery), so the look can paint the scenery
// at full strength and the characters and effects at the look's `bodies` share: a second full-screen mesh does the rest.
// Both are drawn under the effects of epic.js (order 4.4 and 4.41, under their 4.5), so those keep their own colours.
// A look fades in and out over WORLD_FADE; a blade of the look (Raucous Ritardando's, out while she cuts) moves the grey
// and the tint toward its own values. Nothing is allocated per frame. Tempest Tonic has no look here: its rain is
// render/tempestFx.js.
import * as THREE from '../vendor/three.module.js';
import { WORLD_LOOK, WORLD_FADE } from '../data/visuals.js';

export const SCENERY = 1;   // the stencil value of the scenery's pixels

// Scenery is drawn after every body (order 0): where a body is in front, the depth test fails and the pixel stays unmarked.
export function asScenery(mesh) {
  for (const m of [].concat(mesh.material)) {
    m.stencilWrite = true;
    m.stencilRef = SCENERY;
    m.stencilFunc = THREE.AlwaysStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp;
  }
  mesh.renderOrder = Math.max(mesh.renderOrder, 0.5);
  return mesh;
}

const ONE = [1, 1, 1], NONE = [0, 0, 0];
const VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
// The copy is read with texelFetch: screen pixels, no filtering. The colours of WORLD_LOOK are screen colours, so there is no
// colour space conversion here.
const FRAG = `uniform sampler2D tWorld; uniform float uRamp, uMute; uniform vec3 uLow, uMid, uHigh, uTint;
void main() {
  ivec2 p = clamp(ivec2(gl_FragCoord.xy), ivec2(0), textureSize(tWorld, 0) - 1);
  vec3 c = texelFetch(tWorld, p, 0).rgb;
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  vec3 g = mix(c, l < 0.5 ? mix(uLow, uMid, l * 2.0) : mix(uMid, uHigh, l * 2.0 - 1.0), uRamp);
  g = mix(g, vec3(l * 0.86 + 0.06), uMute) * uTint;
  gl_FragColor = vec4(g, 1.0);
}`;

const lerp = (a, b, t) => a + (b - a) * t;

export function createWorldFx(scene) {
  const size = new THREE.Vector2();
  const picture = { value: null };   // the copy of the picture, shared by both meshes
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uniforms = () => ({
    tWorld: picture, uRamp: { value: 0 }, uMute: { value: 0 },
    uLow: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() },
    uTint: { value: new THREE.Vector3(1, 1, 1) }
  });
  const uniS = uniforms(), uniB = uniforms();   // the scenery's and the bodies' share of the look
  const materialFor = (uni) => new THREE.ShaderMaterial({
    uniforms: uni, vertexShader: VERT, fragmentShader: FRAG,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending
  });
  // Stencil: the look paints the scenery when the bodies take less than all of it, and the bodies when they take some.
  const matS = materialFor(uniS), matB = materialFor(uniB);
  for (const m of [matS, matB]) {
    m.stencilWrite = true;
    m.stencilRef = SCENERY;
    m.stencilWriteMask = 0;
    m.stencilZPass = m.stencilZFail = m.stencilFail = THREE.KeepStencilOp;
  }
  matS.stencilFunc = THREE.EqualStencilFunc;
  matB.stencilFunc = THREE.NotEqualStencilFunc;

  const mesh = new THREE.Mesh(geometry, matS);
  mesh.name = 'worldLook';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4.4;   // under epic.js's VEIL_ORDER (4.5): every effect above it keeps its colours
  mesh.visible = false;
  scene.add(mesh);

  const bodyMesh = new THREE.Mesh(geometry, matB);
  bodyMesh.name = 'worldBodies';
  bodyMesh.frustumCulled = false;
  bodyMesh.renderOrder = 4.41;   // after worldLook: it paints the pixels that one left alone
  bodyMesh.visible = false;
  scene.add(bodyMesh);

  // The copy of the picture: made before the mesh is drawn, at the drawing buffer's size. Warm-up draws it once with no
  // picture yet, so the texture exists from its first draw.
  let tex = null;
  mesh.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(size);
    if (!tex || tex.image.width !== size.x || tex.image.height !== size.y) {
      if (tex) tex.dispose();
      tex = new THREE.FramebufferTexture(size.x, size.y);
      tex.minFilter = tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      picture.value = tex;
    }
    if (renderer.getRenderTarget() !== null) return;   // only the screen is copied
    renderer.copyFramebufferToTexture(tex);
  };

  let cur = null;   // the look in use; kept while it fades out
  let k = 0;        // its strength: 0 none, 1 whole
  let b = 0;        // the blade's strength: 0 the look's own grey and tint, 1 the blade's

  // The look's colours into a uniform set. They change only when a new look starts.
  function setLook(uni, look) {
    const put = (vec, rgb) => vec.set(...(rgb || NONE));
    put(uni.uLow.value, look.low); put(uni.uMid.value, look.mid); put(uni.uHigh.value, look.high);
  }

  // The grey and the tint of the look at strength s (the blade's share is b).
  function paint(uni, s) {
    const L = cur, bl = L.blade;
    const mute = lerp(L.mute || 0, bl && bl.mute !== undefined ? bl.mute : L.mute || 0, b);
    const tint = L.tint || ONE, bladeTint = bl && bl.tint ? bl.tint : tint;
    uni.uRamp.value = s * (L.ramp || 0);
    uni.uMute.value = s * mute;
    for (let c = 0; c < 3; c++) uni.uTint.value.setComponent(c, 1 + (lerp(tint[c], bladeTint[c], b) - 1) * s);
  }

  return {
    // The look of the motif running (WORLD_LOOK by its id; none: undefined). A new look takes over at once, from the strength
    // the old one had reached.
    update(dt, world) {
      const m = world.motif, want = m ? WORLD_LOOK[m.id] : undefined;
      if (want) {
        if (want !== cur) { cur = want; setLook(uniS, want); setLook(uniB, want); }
        k = Math.min(1, k + dt / WORLD_FADE.rise);
      } else k = Math.max(0, k - dt / WORLD_FADE.fall);
      // The blade: the look's second grey and tint, while she has the blade out.
      const bladeOn = !!(want && want.blade && (m.data?.blade || m.film));
      b += ((bladeOn ? 1 : 0) - b) * (1 - Math.exp(-dt * 8));
      mesh.visible = k > 0;
      if (!mesh.visible) { bodyMesh.visible = false; return; }
      const s = k * k * (3 - 2 * k), bodies = cur.bodies === undefined ? 1 : cur.bodies;
      matS.stencilWrite = bodies < 1;
      paint(uniS, s);
      bodyMesh.visible = bodies > 0 && bodies < 1;
      if (bodyMesh.visible) paint(uniB, s * bodies);
    },
    reset() {
      k = 0; b = 0;
      mesh.visible = false;
      bodyMesh.visible = false;
    },
    on() { return mesh.visible; }
  };
}
