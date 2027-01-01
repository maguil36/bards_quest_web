// rainLook.js: how the rain of her storm looks (render/rainFx.js moves it). What makes rain look like rain, after Garg and
// Nayar ("Photometric model of a rain drop", 2004), Rousseau, Jolivet and Ghazanfarpour ("GPU Rainfall", 2009) and Tatarchuk
// ("Artist-directable real-time rain rendering in city environments", SIGGRAPH 2006):
//   a drop is a lens        it shows its surroundings upside down, from 165 degrees round. So it is not the colour of what is
//                           behind it: it is light before dark and darker before light. The picture drawn so far is copied,
//                           and each drop is filled from it, bent as water bends light
//   it is seen as a streak  as long as it falls while the eye holds a picture, so what it shows is smeared along it
//   it trembles             a falling drop swells and shrinks, which leaves beads of light along the streak
//   milk                    real rain is almost invisible. Films add milk to the water; here a streak before something dark is
//                           mixed to white, and one before something light is made a little darker
//   it hits the floor       a ring that runs out, and a few tiny drops that hop up
//   the fine drops          most drops are too small to follow. They are seen together, as a curtain under the cloud
// Two materials: rainMaterial (streaks and splashes, told apart by aDrop.x) and curtainMaterial. Both are filled from one copy.
import * as THREE from '../vendor/three.module.js';
import { STORM } from '../data/visuals.js';

const LOOK = STORM.look;

// An instance's matrix. A streak: its middle, its way (y, half its length) and half its width (x). A splash: its place on the
// floor and its size (x). aDrop: x: -1 a streak, 0 to 1 how far a splash has come. y: how much of it is there. z: a number of its own.
const VERT = `attribute vec3 aDrop;
uniform vec2 uSize;
varying vec2 vAt; varying vec3 vDrop; varying float vTilt;
void main() {
  vec3 mid = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, eye = cameraPosition - mid, at;
  float wide = length(instanceMatrix[0].xyz), d = length(eye);
  vAt = position.xy; vDrop = aDrop; vTilt = 1.0;
  if (aDrop.x < 0.0) {
    vec3 along = instanceMatrix[1].xyz;
    float least = 1.3 * d / (projectionMatrix[1][1] * uSize.y);   // 0.65 pixels: a thinner one is drawn this wide and fainter
    vDrop.y *= sqrt(min(1.0, wide / least));
    at = mid + normalize(cross(along, eye)) * max(wide, least) * position.x + along * position.y;
  } else {
    vec3 side = normalize(vec3(eye.z, 0.0, -eye.x));
    vTilt = max(0.12, eye.y / d);
    at = mid + side * wide * position.x + cross(eye / d, side) * wide * position.y + eye / d * wide * 1.5;   // in front of the floor it lies on
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

const WATER = `uniform sampler2D tPicture; uniform vec2 uSize; uniform vec3 uMilk, uGleam; uniform float uLens, uFlash;

float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

// What water shows at n (the middle of the drop 0, its rim 1). A ray is turned by 2 (asin r - asin(r / 1.33)) on its way through.
vec3 seen(vec2 n) {
  float r = clamp(length(n), 0.001, 0.98), turn = 2.0 * (asin(r) - asin(r * 0.752)) * uLens;
  vec2 at = gl_FragCoord.xy / uSize - n / r * turn * vec2(uSize.y / uSize.x, 1.0);
  return texture2D(tPicture, 1.0 - abs(1.0 - mod(at, 2.0))).rgb;   // off the picture: mirrored back into it
}

// The colour of water made easier to see: lighter before the dark, darker before the light.
vec3 milky(vec3 col) {
  float light = dot(texture2D(tPicture, gl_FragCoord.xy / uSize).rgb, vec3(0.333)), k = smoothstep(0.45, 0.85, light);
  return mix(mix(col, uMilk, ${LOOK.milk.toFixed(2)}), col * ${LOOK.shade.toFixed(2)}, k);
}
`;

const FRAG = `${WATER}
varying vec2 vAt; varying vec3 vDrop; varying float vTilt;
void main() {
  vec3 col; float a;
  if (vDrop.x < 0.0) {
    float y = vAt.y * 0.5 + 0.5, beat = 6.2832 * (y * (5.0 + 3.0 * vDrop.z) + vDrop.z * 7.0);
    float x = vAt.x / (0.88 + 0.12 * sin(beat));
    if (abs(x) >= 1.0) discard;
    col = 0.25 * (seen(vec2(x, 0.72)) + seen(vec2(x, 0.3)) + seen(vec2(x, -0.3)) + seen(vec2(x, -0.72)));
    float rim = 1.0 - sqrt(1.0 - x * x);
    col = milky(col) + uGleam * (0.55 * rim * rim + 0.4 * exp(-22.0 * (x + 0.35) * (x + 0.35)) * (0.55 + 0.45 * sin(beat)));
    a = (1.0 - x * x * x * x) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.35, y) * (0.8 + 0.2 * sin(beat));
  } else {
    float p = vDrop.x, fade = (1.0 - p) * (1.0 - p);
    vec2 floorAt = vec2(vAt.x, vAt.y / vTilt);
    float ring = length(floorAt), wide = 0.16 + 0.1 * p;
    a = 0.7 * smoothstep(wide, 0.0, abs(ring - (0.15 + 0.75 * sqrt(p)))) * fade;
    for (int i = 0; i < 4; i++) {                                     // the drops that hop up
      float h = hash(vDrop.z * 17.0 + float(i)), turn = 6.2832 * (float(i) + h) / 4.0, out1 = (0.35 + 0.4 * h) * p;
      vec2 at = vec2(cos(turn) * out1, sin(turn) * out1 * vTilt + (1.6 + 1.4 * h) * p * (1.0 - p) * sqrt(1.0 - vTilt * vTilt));
      a = max(a, smoothstep(0.11, 0.04, length(vAt - at)) * (1.0 - p));
    }
    col = milky(seen(vec2(0.0, 0.6))) + uGleam * 0.1;
  }
  a *= vDrop.y * ${LOOK.water.toFixed(2)};
  if (a < 0.01) discard;
  gl_FragColor = vec4(col + uGleam * uFlash * 0.5, a);   // the picture is in the screen's own colours already, and so are these
}`;

// The curtain. An instance's matrix: its middle, its way (y, half its length) and half its width (x). aCurtain: how much of it
// is there, a number of its own, and how long and how wide it is in m. Three layers of fine streaks fall in it.
const CURTAIN_VERT = `attribute vec4 aCurtain;
varying vec2 vAt; varying vec4 vIs;
void main() {
  vec3 mid = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, along = instanceMatrix[1].xyz;
  vAt = position.xy; vIs = aCurtain;
  vec3 at = mid + normalize(cross(along, cameraPosition - mid)) * length(instanceMatrix[0].xyz) * position.x + along * position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const CURTAIN_FRAG = `${WATER}
uniform float uTime;
varying vec2 vAt; varying vec4 vIs;
void main() {
  float x = vAt.x * vIs.w * 0.5, y = vAt.y * vIs.z * 0.5, sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i), wide = 0.011 + 0.005 * f, every = 0.3 + 0.14 * f;
    float u = x / wide + f * 0.37, col = floor(u), h = hash(col * 1.7 + f * 37.0 + vIs.y * 91.0);
    float v = y / every + uTime * (4.6 + 1.8 * h) / every + h * 13.0, k = hash(floor(v) * 7.1 + col * 3.3);
    float fx = abs(fract(u) - 0.5) * 2.0, fy = fract(v);
    sum += step(k, 0.5) * (0.4 + 0.6 * k) * smoothstep(0.9, 0.2, fx) * smoothstep(0.0, 0.1, fy) * smoothstep(0.75, 0.3, fy);
  }
  float side = 1.0 - vAt.x * vAt.x, a = min(1.0, sum) * side * smoothstep(1.0, 0.8, vAt.y) * vIs.x * ${LOOK.curtain.toFixed(2)};
  if (a < 0.01) discard;
  vec3 col = milky(0.5 * (seen(vec2(0.35, 0.6)) + seen(vec2(-0.35, -0.6))));
  gl_FragColor = vec4(col + uGleam * uFlash * 0.4, a);
}`;

const shown = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);   // as it is on the screen, not turned into light

// The uniforms both materials share.
export const waterUniforms = () => ({
  tPicture: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uLens: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 },
  uMilk: { value: shown(LOOK.rain) }, uGleam: { value: shown(LOOK.gleam) }
});
const water = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false });
export const rainMaterial = (uniforms) => water(uniforms, VERT, FRAG);
export const curtainMaterial = (uniforms) => water(uniforms, CURTAIN_VERT, CURTAIN_FRAG);

// Copies the picture as it is when the first of the rain's meshes is drawn, once in each render and again at a new size.
export function pictureOf(uniforms) {
  let tex = null, last = -1;
  return {
    copy(renderer, scene, camera) {
      const now = renderer.info.render.frame;   // three counts its renders
      if (now === last) return;
      const size = uniforms.uSize.value;
      renderer.getDrawingBufferSize(size);
      uniforms.uLens.value = camera.projectionMatrix.elements[5] / 2;   // a turn in radians to a share of the picture's height
      if (!tex || tex.image.width !== size.x || tex.image.height !== size.y) {
        if (tex) tex.dispose();
        tex = new THREE.FramebufferTexture(size.x, size.y);
        tex.minFilter = tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        uniforms.tPicture.value = tex;
      }
      if (renderer.getRenderTarget() !== null) return;   // only the screen is copied
      renderer.copyFramebufferToTexture(tex);
      last = now;
    }
  };
}
