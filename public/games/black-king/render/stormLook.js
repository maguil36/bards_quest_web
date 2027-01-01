// stormLook.js: how the clouds of her storm look (render/stormFx.js moves them; the rain is in rainLook.js). A cloud is a small volume, lit
// the way games light the clouds of a sky: a ray walks through it in steps, and
//   Beer's law            exp(-depth): what light is left after that much cloud, toward the eye and toward the sun
//   Henyey-Greenstein     clouds scatter light mostly forward, so a cloud against the sun has a bright rim
//   the powder term       1 - exp(-2 depth): thin edges that face the sun are darker than what lies under them
//   eroded noise          billows cut the ball into a cloud, finer ones eat its edges, and as it goes it comes apart
// after "The Real-time Volumetric Cloudscapes of Horizon Zero Dawn" (Guerrilla Games, SIGGRAPH 2015). The noise is one small
// tiling 3D texture, made once. Each cloud is one quad that faces the camera, and the ray only walks the ball inside it.
import * as THREE from '../vendor/three.module.js';
import { STORM } from '../data/visuals.js';

const LOOK = STORM.look;

// ---------- the noise ----------
// Tiling Worley noise: 1 at a cell's point, 0 far from it. n cells a side.
function worley(n, rand) {
  const pts = new Float32Array(n * n * n * 3);
  for (let i = 0; i < pts.length; i++) pts[i] = rand();
  return (x, y, z) => {
    const px = x * n, py = y * n, pz = z * n, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let best = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, gz = cz + k;
      const o = ((((gz + n) % n) * n + ((gy + n) % n)) * n + ((gx + n) % n)) * 3;
      const dx = gx + pts[o] - px, dy = gy + pts[o + 1] - py, dz = gz + pts[o + 2] - pz, d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
}

// Red: the billows. Green: the finer noise that eats the edges.
function cloudNoise() {
  const N = LOOK.noise, data = new Uint8Array(N * N * N * 2);
  let s = 7;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const a = worley(3, rand), b = worley(6, rand), c = worley(11, rand);
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) {
    const u = x / N, v = y / N, w = z / N, A = a(u, v, w), B = b(u, v, w), C = c(u, v, w);
    data[o] = 255 * (A * 0.6 + B * 0.28 + C * 0.12);
    data[o + 1] = 255 * (B * 0.6 + C * 0.4);
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

// ---------- the clouds ----------
// An instance's matrix gives its middle and its radius; aCloud: where it reads the noise (x, y), how far it has come apart
// (z, 0 to 1) and how much of it is there (w, 0 to 1); aLit: how bright a bolt lights it (0 to 1).
const CLOUD_VERT = `attribute vec4 aCloud; attribute float aLit;
varying vec3 vRay; varying vec3 vEye; varying vec4 vCloud; varying float vLit;
void main() {
  vec3 mid = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float size = length(instanceMatrix[0].xyz);
  vec3 away = cameraPosition - mid;
  float d = length(away);
  vec3 n = away / d, side = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), n)), top = cross(n, side);
  float wide = d / sqrt(max(d * d - size * size, 0.1 * d * d));   // near the eye a ball covers more than its own circle
  vec3 at = mid + (side * position.x + top * position.y) * size * wide;
  vEye = away / size;
  vRay = (at - cameraPosition) / size;
  vCloud = aCloud;
  vLit = aLit;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

const CLOUD_FRAG = `precision highp sampler3D;
uniform sampler3D tNoise; uniform vec3 uSun, uLight, uSky, uFloor, uBolt; uniform float uTime;
varying vec3 vRay; varying vec3 vEye; varying vec4 vCloud; varying float vLit;
const int STEPS = ${LOOK.steps};

// How thick the cloud is at p (its middle 0, its edge 1).
float cloud(vec3 p, bool fine) {
  vec3 q = p; q.y = q.y < 0.0 ? q.y * 1.5 : q.y * 1.08;   // flatter underneath
  float round = 1.0 - dot(q, q);
  if (round <= 0.0) return 0.0;
  vec3 at = p * ${LOOK.billow.toFixed(3)} + vec3(vCloud.x, vCloud.y - uTime * 0.035, vCloud.x * 1.7 + uTime * 0.02);
  float have = pow(round, 0.7) * (1.0 - 0.6 * vCloud.z);
  float d = clamp((texture(tNoise, at).r - (1.0 - have)) / max(have, 0.001), 0.0, 1.0) * have;
  if (fine && d > 0.0) {
    float eat = (1.0 - texture(tNoise, at * 2.7 + uTime * 0.03).g) * (${LOOK.ragged.toFixed(2)} + 0.25 * vCloud.z);
    d = clamp((d - eat * (1.0 - d)) / (1.0 - eat), 0.0, 1.0);
  }
  return d;
}

float hg(float mu, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5); }

void main() {
  vec3 way = normalize(vRay);
  float b = dot(vEye, way), h = b * b - dot(vEye, vEye) + 1.0;
  if (h <= 0.0) discard;
  h = sqrt(h);
  float t = max(-b - h, 0.0), len = (-b + h - t) / float(STEPS);
  // Each pixel starts a little further along, so the steps do not show as bands.
  t += len * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float mu = dot(way, uSun), phase = mix(hg(mu, 0.62), hg(mu, -0.18), 0.55);
  float through = 1.0;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++, t += len) {
    vec3 p = vEye + way * t;
    float d = cloud(p, true);
    if (d <= 0.003) continue;
    float toSun = (cloud(p + uSun * 0.12, true) * 0.16 + cloud(p + uSun * 0.3, false) * 0.24 + cloud(p + uSun * 0.62, false) * 0.36) * ${LOOK.dense.toFixed(2)};
    float beer = max(exp(-toSun), 0.35 * exp(-0.25 * toSun));           // light that has bounced about goes further
    float open = exp(-cloud(p + vec3(0.0, 0.34, 0.0), false) * 3.5);     // how much of the sky it sees
    float powder = mix(1.0 - exp(-2.0 * (toSun + d * 2.0)), 1.0, 0.35 + 0.35 * mu);
    vec3 light = uLight * beer * powder * phase + mix(uFloor, uSky, open);
    light += uBolt * vLit * exp(-2.5 * dot(p, p));                       // a bolt lights it from inside
    float left = exp(-d * ${LOOK.dense.toFixed(2)} * len);
    sum += through * light * (1.0 - left);
    through *= left;
    if (through < 0.03) { through = 0.0; break; }
  }
  float a = 1.0 - through;
  if (a < 0.004) discard;
  gl_FragColor = vec4(sum / a, a * vCloud.w);
  #include <colorspace_fragment>
}`;

// The sun stands higher for them than for the board, so their undersides are dark from wherever they are seen.
export function cloudMaterial(sunDir) {
  const C = (h) => new THREE.Color(h);
  return new THREE.ShaderMaterial({
    uniforms: {
      tNoise: { value: cloudNoise() }, uSun: { value: new THREE.Vector3(sunDir[0] * LOOK.slant, 1, sunDir[2] * LOOK.slant).normalize() }, uTime: { value: 0 },
      uLight: { value: C(LOOK.light).multiplyScalar(LOOK.bright) }, uSky: { value: C(LOOK.sky) }, uFloor: { value: C(LOOK.under) }, uBolt: { value: C(LOOK.bolt) }
    },
    vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false
  });
}
