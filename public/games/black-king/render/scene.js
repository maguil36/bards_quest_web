// scene.js: renderer, scene, camera and the resolution scale. No post-processing.
import * as THREE from '../vendor/three.module.js';
import { CAMERA, COLORS, BUDGET } from '../data/visuals.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(COLORS.skyHorizon, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(COLORS.fog, 150, 330);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, CAMERA.near, CAMERA.far);

  const state = { width: 1, height: 1, scale: 1, basePixelRatio: Math.min(window.devicePixelRatio || 1, 1.5) };

  function applySize() {
    const pr = state.basePixelRatio * state.scale;
    renderer.setPixelRatio(pr);
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / Math.max(1, state.height);
    camera.updateProjectionMatrix();
  }

  function resize(width, height) {
    state.width = Math.max(1, Math.floor(width));
    state.height = Math.max(1, Math.floor(height));
    applySize();
  }

  // Resolution scale in [BUDGET.scaleMin, BUDGET.scaleMax]. Applied through the pixel ratio.
  function setScale(s) {
    const clamped = Math.min(BUDGET.scaleMax, Math.max(BUDGET.scaleMin, s));
    if (Math.abs(clamped - state.scale) < 1e-4) return;
    state.scale = clamped;
    applySize();
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    renderer, scene, camera, canvas,
    resize, setScale, render,
    get scale() { return state.scale; },
    get size() { return { width: state.width, height: state.height }; }
  };
}
