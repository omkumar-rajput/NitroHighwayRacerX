import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * 120Hz-optimized WebGLRenderer pipeline:
 * - Renders directly via native ACESFilmic WebGLRenderer by default for buttery 120 FPS
 * - Optional post-processing Bloom toggle (`B` key) via EffectComposer
 * - Uses PMREM HDR sky environment map (zero 6-face CubeCamera frame spikes)
 */
export function createRenderPipeline(scene, camera) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26,
    0.5,
    0.88
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  let bloomEnabled = false;

  function renderFrame() {
    if (bloomEnabled) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function toggleBloom() {
    bloomEnabled = !bloomEnabled;
    return bloomEnabled;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    renderer,
    composer,
    bloomPass,
    renderFrame,
    toggleBloom,
    resize,
  };
}
