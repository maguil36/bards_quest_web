// toon.js: cel materials (3-step ramp and rim light), inverted-hull ink outlines, blob shadows and the scene lights.
// Outlines are a BackSide copy pushed out along the normal in the vertex shader, so they also work on skinned meshes.
import * as THREE from '../vendor/three.module.js';
import { COLORS, SKY } from '../data/visuals.js';

let ramp = null;
let blobTex = null;
const toonCache = new Map();

// The 3-step ramp every toon material shares. Nothing disposes it.
export function rampTexture() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1);
    ramp.minFilter = THREE.NearestFilter;
    ramp.magFilter = THREE.NearestFilter;
    ramp.generateMipmaps = false;
    ramp.needsUpdate = true;
  }
  return ramp;
}

// Shared material for static pieces (cached by colour). Owned materials come from toonMaterial(color, { owned: true }).
export function toonMaterial(color, { owned = false, emissive = 0x000000, emissiveIntensity = 0 } = {}) {
  const key = `${color}|${emissive}|${emissiveIntensity}`;
  if (!owned && toonCache.has(key)) return toonCache.get(key);
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: rampTexture(), emissive, emissiveIntensity });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rimAmt = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
       outgoingLight += vec3(0.42, 0.38, 0.3) * pow(rimAmt, 3.0) * 0.55;
       #include <opaque_fragment>`
    );
  };
  if (!owned) toonCache.set(key, mat);
  return mat;
}

// Ink outline: a BackSide copy grown along the normal by `thickness` (object units).
export function outlineMaterial(color = COLORS.inkOutline, thickness = 0.02) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  mat.userData.thickness = { value: thickness };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uThickness = mat.userData.thickness;
    // The basic shader already defines objectNormal (and skins it) when skinning or envmap is on. Otherwise define it here.
    // The hull is pushed out after skinning, so it follows the pose.
    shader.vertexShader = 'uniform float uThickness;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#if !defined( USE_SKINNING ) && !defined( USE_ENVMAP )
	vec3 objectNormal = vec3( normal );
#endif
	transformed += normalize( objectNormal ) * uThickness;
	#include <project_vertex>`
    );
  };
  return mat;
}

// Radial blob shadow texture, shared.
export function blobShadowTexture() {
  if (!blobTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(20,16,30,0.75)');
    grad.addColorStop(0.6, 'rgba(20,16,30,0.3)');
    grad.addColorStop(1, 'rgba(20,16,30,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
    blobTex.colorSpace = THREE.SRGBColorSpace;
  }
  return blobTex;
}

// One directional light, one hemisphere light.
export function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xdcecff, 0xc9b38a, 1.35);
  const sun = new THREE.DirectionalLight(COLORS.sun, 2.1);
  sun.position.set(...SKY.sunDir).multiplyScalar(60);
  scene.add(hemi, sun);
}
