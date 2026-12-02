import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GRAPHICS_PRESETS, detectRecommendedQuality } from '../config/graphics.js';

/**
 * Custom AAA Post-Processing Shader:
 * - Subtle Forza/UE5 Filmic S-Curve contrast & natural shadow depth
 * - Peripheral high-speed radial velocity blur (center corridor stays razor-sharp)
 * - Subtle Nitro micro-chromatic edge pulse & natural lens vignette
 */
const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVelocityBlur: { value: 0.0 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.04 },
    uWarmth: { value: 0.02 },
    uVignette: { value: 0.14 },
    uAberration: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVelocityBlur;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    uniform float uVignette;
    uniform float uAberration;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5, 0.46);
      vec2 dir = vUv - center;
      float dist = length(dir);

      vec3 col;
      // Peripheral radial speed blur (zero blur inside central road corridor dist < 0.24)
      float edgeMask = smoothstep(0.24, 0.78, dist);
      float blurAmt = uVelocityBlur * edgeMask;

      if (blurAmt > 0.0005) {
        vec2 stepVec = dir * (blurAmt * 0.028);
        vec3 acc = texture2D(tDiffuse, vUv).rgb * 0.34;
        acc += texture2D(tDiffuse, vUv - stepVec * 0.5).rgb * 0.24;
        acc += texture2D(tDiffuse, vUv - stepVec).rgb * 0.18;
        acc += texture2D(tDiffuse, vUv - stepVec * 1.5).rgb * 0.14;
        acc += texture2D(tDiffuse, vUv - stepVec * 2.0).rgb * 0.10;
        col = acc;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Subtle chromatic fringing on extreme Nitro velocity
      if (uAberration > 0.0005) {
        vec2 abOffset = dir * (uAberration * edgeMask * 0.006);
        col.r = mix(col.r, texture2D(tDiffuse, vUv + abOffset).r, 0.65);
        col.b = mix(col.b, texture2D(tDiffuse, vUv - abOffset).b, 0.65);
      }

      // Natural saturation & split-tone warmth
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col.r *= 1.0 + uWarmth;
      col.b *= 1.0 - uWarmth * 0.7;

      // Filmic S-curve contrast around mid-grey without clipping highlights
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Gentle optical vignette
      float vig = 1.0 - smoothstep(0.45, 1.08, dist) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createRenderPipeline(scene, camera) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);

  const initialQualityId = detectRecommendedQuality(renderer);
  let activePreset = GRAPHICS_PRESETS[initialQualityId];

  const rtWidth = Math.max(1, window.innerWidth);
  const rtHeight = Math.max(1, window.innerHeight);
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    samples: 2,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(rtWidth, rtHeight),
    0.16,
    0.42,
    1.25
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const colorGradePass = new ShaderPass(CinematicShader);
  composer.addPass(colorGradePass);

  const smaaPass = new SMAAPass(rtWidth, rtHeight);
  composer.addPass(smaaPass);

  let bloomUserEnabled = true;

  function applyQualityPreset(presetId) {
    const preset = GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.HIGH;
    activePreset = preset;
    localStorage.setItem('nitrox_quality', preset.id);

    const pr = Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = preset.shadowsEnabled;

    composer.setPixelRatio(pr);
    composer.setSize(window.innerWidth, window.innerHeight);
    smaaPass.setSize(Math.floor(window.innerWidth * pr), Math.floor(window.innerHeight * pr));

    bloomPass.enabled = preset.useBloom && bloomUserEnabled;
    colorGradePass.enabled = preset.useColorGrade;
    smaaPass.enabled = preset.useSMAA;

    return preset;
  }

  applyQualityPreset(initialQualityId);

  function setDynamicEffects({ speedRatio = 0, nitro = 0, warmth = 0.02, bloomBase = null }) {
    if (bloomBase !== null) {
      bloomPass.strength = bloomBase * activePreset.bloomStrengthScale;
    }
    bloomPass.enabled = activePreset.useComposer && activePreset.useBloom && bloomUserEnabled;

    if (activePreset.useColorGrade) {
      const highSpeed = Math.max(0, (speedRatio - 0.52) / 0.48);
      const isNitro = Boolean(nitro);
      colorGradePass.uniforms.uVelocityBlur.value =
        (highSpeed * 0.72 + (isNitro ? 0.32 : 0)) * activePreset.motionBlurStrength;
      colorGradePass.uniforms.uAberration.value = isNitro ? 0.65 : highSpeed * 0.18;
      colorGradePass.uniforms.uWarmth.value = warmth;
    }
  }

  function renderFrame() {
    if (activePreset.useComposer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function toggleBloom() {
    bloomUserEnabled = !bloomUserEnabled;
    bloomPass.enabled = activePreset.useComposer && activePreset.useBloom && bloomUserEnabled;
    return bloomUserEnabled;
  }

  function getActivePreset() {
    return activePreset;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    const pr = Math.min(window.devicePixelRatio || 1, activePreset.maxPixelRatio);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(pr);
    composer.setSize(window.innerWidth, window.innerHeight);
    smaaPass.setSize(Math.floor(window.innerWidth * pr), Math.floor(window.innerHeight * pr));
  }

  return {
    renderer,
    composer,
    bloomPass,
    applyQualityPreset,
    getActivePreset,
    setDynamicEffects,
    renderFrame,
    toggleBloom,
    resize,
  };
}
