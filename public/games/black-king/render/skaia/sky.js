// sky.js: the gradient dome (azure zenith, cyan middle, cream horizon), a soft sun glow and slow painted wisps,
// and the faint spirograph gate turning high above. The group follows the camera's ground position only,
// so the horizon and the heights of the clouds stay put.
import * as THREE from '../../vendor/three.module.js';
import { COLORS, SKY } from '../../data/visuals.js';
import { canvasTexture, GLSL_NOISE } from './layout.js';
import { asScenery } from '../worldFx.js';

const SUN_DIR = new THREE.Vector3(...SKY.sunDir).normalize();

const DOME_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const DOME_FRAG = `
uniform vec3 uZen, uTop, uHor, uBot, uSun, uSunC;
uniform float uTime;
varying vec3 vDir;
${GLSL_NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h >= 0.0 ? mix(uHor, uTop, smoothstep(0.0, 0.45, h)) : mix(uHor, uBot, smoothstep(0.0, -0.25, h));
  col = mix(col, uZen, smoothstep(0.5, 1.0, h) * 0.9);
  // Painted wisps: two octaves of value noise on a seam-free projection of the direction.
  vec2 p = vec2(d.x * 2.2 + d.z * 1.3, d.y * 3.4 + d.z * 0.6);
  float n = skNoise(p * 1.6 + vec2(uTime * 0.02, 0.0)) * 0.66 + skNoise(p * 3.9 - vec2(uTime * 0.035, 0.0)) * 0.34;
  float wisp = smoothstep(0.52, 0.86, n) * smoothstep(-0.05, 0.25, h) * (1.0 - smoothstep(0.7, 1.0, h));
  col = mix(col, vec3(1.0, 0.985, 0.95), wisp * 0.32);
  // Sun glow: a broad haze, a warm halo, a small bright core.
  float s = max(dot(d, uSun), 0.0);
  col += uSunC * (pow(s, 6.0) * 0.22 + pow(s, 40.0) * 0.35 + pow(s, 400.0) * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// Spirograph art for the gate: a few hypotrochoids and rings, gold lines on transparent.
function gateTexture() {
  return canvasTexture(512, (g, s) => {
    const c = s / 2;
    g.strokeStyle = COLORS.spiro;
    g.lineWidth = 2;
    const curves = [[7, 3, 5, 0.35], [5, 2, 4, 0.5], [9, 4, 7, 0.22]];
    for (const [R, r, d, a] of curves) {
      g.globalAlpha = a;
      g.beginPath();
      const k = (R - r) / r;
      for (let i = 0; i <= 720; i++) {
        const t = (i / 720) * Math.PI * 2 * r;
        const x = (R - r) * Math.cos(t) + d * Math.cos(k * t);
        const y = (R - r) * Math.sin(t) - d * Math.sin(k * t);
        const px = c + x * (c * 0.085), py = c + y * (c * 0.085);
        if (i) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 0.5;
    for (const rr of [0.96, 0.9, 0.5]) {
      g.beginPath();
      g.arc(c, c, c * rr, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

export function createSky(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const R = 380;
  const uniforms = {
    uZen: { value: new THREE.Color(SKY.zenith) }, uTop: { value: new THREE.Color(SKY.top) },
    uHor: { value: new THREE.Color(SKY.horizon) }, uBot: { value: new THREE.Color(SKY.bottom) },
    uSun: { value: SUN_DIR.clone() }, uSunC: { value: new THREE.Color(COLORS.sun) }, uTime: { value: 0 }
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.ShaderMaterial({
    uniforms, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false
  }));
  // Drawn after the opaque land and scenery, where nothing is in front of it (the depth test covers those pixels).
  dome.renderOrder = 1;
  dome.frustumCulled = false;
  asScenery(dome);
  group.add(dome);

  // The gate: a flat disc of spirograph lines high above, turning very slowly.
  const gateTex = gateTexture();
  gateTex.wrapS = gateTex.wrapT = THREE.ClampToEdgeWrapping;
  const gate = new THREE.Mesh(new THREE.CircleGeometry(SKY.gateRadius, 64), new THREE.MeshBasicMaterial({
    map: gateTex, transparent: true, opacity: SKY.gateOpacity, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true
  }));
  gate.rotation.x = -Math.PI / 2;
  gate.position.y = SKY.gateHeight;
  gate.renderOrder = -6;
  gate.frustumCulled = false;
  group.add(gate);

  return {
    group,
    // Called each frame with the camera position and the frame time.
    update(dt, camPos) {
      if (camPos) group.position.set(camPos.x, 0, camPos.z);
      uniforms.uTime.value += dt;
      gate.rotation.z += SKY.gateSpin * dt * 60;
    }
  };
}
