// vibratoFx.js: Vengeful Vibrato's look. A violet shell around her for the whole motif, rim-lit (fresnel) and clear in
// the middle; a ripple on each block (one ring, seen from the front); and, in the special, a ribbon on the victim's body
// that traces its swing: from 0.4 m to 1.4 m above its feet along her up, tapering and fading over the last 0.35 s.
// Three meshes, so three draw calls at most. Violet and dark, normal blending, since the floor is bright. Pooled: nothing
// is allocated per frame. It all hides when the motif is not Vengeful Vibrato; reset() clears it on restart.
import * as THREE from '../vendor/three.module.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';

const F = FRAYMOTIFS['vengeful-vibrato'];
const SETTLE = 0.3;          // s, the same settle as the sim's swing
const TAU = Math.PI * 2;
const SHELL_RADIUS = 1.0;    // m
const SHELL_CENTRE_Y = 0.9;  // m above her feet
const TRAIL_SAMPLES = 16;    // points along the trail
const TRAIL_SPAN = 0.35;     // s of swing the trail covers, from the victim's position back
const BODY_LOW = 0.4;        // m above the victim's feet, bottom of the ribbon
const BODY_HIGH = 1.4;       // m above the victim's feet, top at the head of the trail
const BODY_TAIL = 0.8;       // m, the top at the tail (tapered)
const RIPPLE_LIFE = 0.35;    // s
const RIPPLE_COLOUR = 0x8a3cff;
const TRAIL_RGB = [0.55, 0.22, 1.0];
const SHELL_RGB = [0.29, 0.06, 0.56];

export function createVibratoFx(scene) {
  // Shell: a sphere round her. Fresnel: the rim is lit, the middle is about 0.12 opacity, so she stays clear.
  const shellMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(SHELL_RGB[0], SHELL_RGB[1], SHELL_RGB[2]) }, uOpacity: { value: 1 } },
    vertexShader: [
      'varying vec3 vN;',
      'varying vec3 vV;',
      'void main() {',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  vN = normalize(normalMatrix * normal);',
      '  vV = normalize(-mv.xyz);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'uniform float uOpacity;',
      'varying vec3 vN;',
      'varying vec3 vV;',
      'void main() {',
      '  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);',
      '  gl_FragColor = vec4(uColor, (0.12 + 0.75 * f) * uOpacity);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(SHELL_RADIUS, 24, 16), shellMat);
  shell.renderOrder = 5;
  shell.visible = false;
  scene.add(shell);

  // Ripple: one ring, moved to the block point and grown for RIPPLE_LIFE.
  const rippleMat = new THREE.MeshBasicMaterial({
    color: RIPPLE_COLOUR, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.36, 40), rippleMat);
  ripple.renderOrder = 7;
  ripple.visible = false;
  scene.add(ripple);

  // Trail: a ribbon of TRAIL_SAMPLES samples, two vertices each (bottom and top of the body band), with vertex alpha.
  const trailPos = new Float32Array(TRAIL_SAMPLES * 2 * 3);
  const trailCol = new Float32Array(TRAIL_SAMPLES * 2 * 4);
  const trailIdx = [];
  for (let i = 0; i < TRAIL_SAMPLES - 1; i++) {
    const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    trailIdx.push(b0, t0, b1, t0, t1, b1);
  }
  const trailGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(trailPos, 3);
  const colAttr = new THREE.BufferAttribute(trailCol, 4);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', posAttr);
  trailGeo.setAttribute('color', colAttr);
  trailGeo.setIndex(trailIdx);
  const trailMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.frustumCulled = false;
  trail.renderOrder = 6;
  trail.visible = false;
  scene.add(trail);

  let clock = 0;
  let lastProgress = 0;
  let rippleAge = -1;

  function hide() {
    shell.visible = false;
    ripple.visible = false;
    trail.visible = false;
    rippleAge = -1;
  }

  // The victim's feet at `elapsed` s into the swing, by the sim's rule (sim/motifs/vengeful-vibrato.js), into out[0..2].
  function feetAt(d, p, elapsed, out) {
    const k = Math.min(1, elapsed / SETTLE);
    const r = d.d0 + (F.radius - d.d0) * k;
    const a = d.theta0 + TAU * (Math.min(elapsed, F.swingTime) / F.swingTime);
    const c = r * Math.cos(a), s = r * Math.sin(a);
    out[0] = p.pos.x + d.h * p.up.x + d.f.x * c + d.b.x * s;
    out[1] = p.pos.y + d.h * p.up.y + d.f.y * c + d.b.y * s;
    out[2] = p.pos.z + d.h * p.up.z + d.f.z * c + d.b.z * s;
  }

  // Rebuilds the trail: the last TRAIL_SPAN s of the victim's body, head (now) to tail.
  const feet = [0, 0, 0];
  function writeTrail(d, p, elapsed) {
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const u = i / (TRAIL_SAMPLES - 1);
      feetAt(d, p, Math.max(0, elapsed - u * TRAIL_SPAN), feet);
      const top = BODY_HIGH + (BODY_TAIL - BODY_HIGH) * u;   // tapers toward the tail
      const alpha = 0.75 * (1 - u);
      for (let e = 0; e < 2; e++) {
        const h = e === 0 ? BODY_LOW : top;
        const o = (i * 2 + e) * 3;
        trailPos[o] = feet[0] + p.up.x * h;
        trailPos[o + 1] = feet[1] + p.up.y * h;
        trailPos[o + 2] = feet[2] + p.up.z * h;
        const c = (i * 2 + e) * 4;
        trailCol[c] = TRAIL_RGB[0]; trailCol[c + 1] = TRAIL_RGB[1]; trailCol[c + 2] = TRAIL_RGB[2];
        trailCol[c + 3] = e === 0 ? alpha * 0.6 : alpha;
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  // Called once per rendered frame. Shows the effect only while Vengeful Vibrato runs.
  function update(dt, world) {
    const m = world.motif;
    if (!m || m.id !== 'vengeful-vibrato') { hide(); lastProgress = 0; return; }
    clock += dt;
    const p = world.player;

    // A ripple at each block: the progress grew since the last frame.
    if (m.progress > lastProgress && !m.ending) {
      rippleAge = 0;
      const f = p.facing;
      const rx = p.pos.x + f.x * 0.7, ry = p.pos.y + 1.0, rz = p.pos.z + f.z * 0.7;
      ripple.position.set(rx, ry, rz);
      ripple.lookAt(rx + f.x, ry + f.y, rz + f.z);
    }
    lastProgress = m.progress;
    if (rippleAge >= 0) {
      rippleAge += dt;
      if (rippleAge >= RIPPLE_LIFE) { rippleAge = -1; ripple.visible = false; }
      else {
        const k = rippleAge / RIPPLE_LIFE;
        ripple.visible = true;
        ripple.scale.setScalar(1 + 3 * k);
        rippleMat.opacity = 0.9 * (1 - k);
      }
    }

    // The shell: she stays inside it, and it shimmers.
    shell.visible = true;
    shell.position.set(p.pos.x, p.pos.y + SHELL_CENTRE_Y, p.pos.z);
    shell.scale.setScalar(1 + 0.04 * Math.sin(clock * 9));
    shellMat.uniforms.uOpacity.value = 1;

    // The special's trail: on the victim's body, while it swings.
    const d = m.data;
    if (m.ending && d && d.f && d.victimId != null) {
      writeTrail(d, p, m.endingDuration - m.endingTime);
      trail.visible = true;
    } else {
      trail.visible = false;
    }
  }

  function reset() {
    hide();
    clock = 0;
    lastProgress = 0;
  }

  return { update, reset };
}
