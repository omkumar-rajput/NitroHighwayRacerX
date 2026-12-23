import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GRAPHICS_PRESETS, detectRecommendedQuality } from '../config/graphics.js';
import {
  createQualityGovernor,
  buildGovernorLadder,
  GOVERNOR_MODES,
} from './qualityGovernor.js';

// Preset tiers ordered best → worst: the governor's shedding direction.
const GOVERNOR_TIER_ORDER = ['ULTRA_4K', 'EXTREME', 'ULTRA', 'HIGH', 'MEDIUM', 'LOW'];
const QUALITY_MODE_KEY = 'nitrox_quality_mode';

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
    uShadowTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uHighlightTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uVignette: { value: 0.14 },
    uAberration: { value: 0.0 },
    uSharpness: { value: 0.24 },
    uGrain: { value: 0.014 },
    uTime: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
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
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uVignette;
    uniform float uAberration;
    uniform float uSharpness;
    uniform float uGrain;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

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

      // Natural saturation & split-tone LUT color grading (shadows vs highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col *= mix(uShadowTint, uHighlightTint, smoothstep(0.08, 0.82, luma));
      col.r *= 1.0 + uWarmth;
      col.b *= 1.0 - uWarmth * 0.7;

      // Filmic S-curve contrast around mid-grey without clipping highlights
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Lightweight CAS-style unsharp mask (keeps dynamic resolution looking razor-sharp!)
      if (uSharpness > 0.001 && blurAmt < 0.01) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
        vec3 avg = (n + s + e + w) * 0.25;
        vec3 edge = col - avg;
        float mx = max(max(col.r, col.g), col.b);
        float adaptive = clamp(1.0 - abs(mx - 0.5), 0.35, 1.0);
        col = max(vec3(0.0), col + edge * (uSharpness * adaptive));
      }

      // Very light organic film grain (eliminates sky banding in gradients)
      if (uGrain > 0.0005) {
        float g = (hash12(gl_FragCoord.xy + fract(uTime) * 127.0) - 0.5) * uGrain;
        col = max(vec3(0.0), col + g);
      }

      // Gentle optical vignette
      float vig = 1.0 - smoothstep(0.45, 1.08, dist) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createRenderPipeline(scene, camera, options = {}) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);

  const initialQualityId = detectRecommendedQuality(renderer);
  let activePreset = GRAPHICS_PRESETS[initialQualityId];

  const rtWidth = Math.max(1, window.innerWidth);
  const rtHeight = Math.max(1, window.innerHeight);
  // Stage 1 thermal fix: disable expensive HalfFloat MSAA (samples: 0); use lightweight SMAA on ULTRA/EXTREME only
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    samples: 0,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(rtWidth * 0.5)), Math.max(1, Math.floor(rtHeight * 0.5))),
    0.15,
    0.4,
    1.28
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const colorGradePass = new ShaderPass(CinematicShader);
  composer.addPass(colorGradePass);

  const smaaPass = new SMAAPass(rtWidth, rtHeight);
  smaaPass.enabled = false;
  composer.addPass(smaaPass);

  let bloomUserEnabled = true;
  let adaptiveScale = 1.0;
  let lastPr = -1;
  let avgFrameMs = 16.6;

  // Load-shedding governor (src/core/qualityGovernor.js). AUTO is the
  // default mode; a player who picks a preset themselves switches the
  // governor to MANUAL, where it may only shed pixel ratio inside their
  // preset — never the preset itself.
  let qualityMode =
    localStorage.getItem(QUALITY_MODE_KEY) === GOVERNOR_MODES.MANUAL
      ? GOVERNOR_MODES.MANUAL
      : GOVERNOR_MODES.AUTO;
  let governor = null;

  function resetGovernor(startPreset, userSelected) {
    if (userSelected) {
      qualityMode = GOVERNOR_MODES.MANUAL;
      localStorage.setItem(QUALITY_MODE_KEY, qualityMode);
    }
    governor = createQualityGovernor({
      ladder: buildGovernorLadder(GOVERNOR_TIER_ORDER, GRAPHICS_PRESETS, startPreset.id, qualityMode),
      targetFps: startPreset.targetFps || 60,
      mode: qualityMode,
    });
  }

  function syncPixelRatio() {
    const targetPr = Math.min(window.devicePixelRatio || 1, activePreset.maxPixelRatio) * adaptiveScale;
    const clampedPr = Math.max(activePreset.minAdaptiveRatio || 0.85, Math.min(activePreset.maxPixelRatio, targetPr));
    if (Math.abs(clampedPr - lastPr) < 0.04) return;
    lastPr = clampedPr;
    renderer.setPixelRatio(clampedPr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(clampedPr);
    composer.setSize(window.innerWidth, window.innerHeight);
    bloomPass.setSize(
      Math.max(1, Math.floor(window.innerWidth * clampedPr * 0.5)),
      Math.max(1, Math.floor(window.innerHeight * clampedPr * 0.5))
    );
    if (smaaPass.enabled) {
      smaaPass.setSize(Math.floor(window.innerWidth * clampedPr), Math.floor(window.innerHeight * clampedPr));
    }
  }

  function applyQualityPreset(presetId, opts = {}) {
    const { persist = true, userSelected = false, fromGovernor = false } = opts;
    const preset = GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.HIGH;
    activePreset = preset;
    adaptiveScale = 1.0;
    lastPr = -1;
    // Governor-driven tier changes are transient load-shedding, not a
    // player choice: they must not overwrite the saved preset.
    if (persist) localStorage.setItem('nitrox_quality', preset.id);

    renderTarget.samples = preset.msaaSamples ?? (preset.useSMAA ? 0 : 4);
    renderer.shadowMap.enabled = preset.shadowsEnabled;

    bloomPass.enabled = preset.useBloom && bloomUserEnabled;
    colorGradePass.enabled = preset.useColorGrade;
    smaaPass.enabled = Boolean(preset.useSMAA);

    syncPixelRatio();
    if (!fromGovernor) resetGovernor(preset, userSelected);
    return preset;
  }

  applyQualityPreset(initialQualityId);

  function setDynamicEffects({
    speedRatio = 0,
    nitro = 0,
    warmth = 0.02,
    bloomBase = null,
    contrast = 1.04,
    saturation = 1.04,
    shadowTint = [1.0, 1.0, 1.0],
    highlightTint = [1.0, 1.0, 1.0],
  }) {
    if (bloomBase !== null) {
      bloomPass.strength = bloomBase * activePreset.bloomStrengthScale;
    }
    bloomPass.enabled = activePreset.useComposer && activePreset.useBloom && bloomUserEnabled;

    if (activePreset.useColorGrade) {
      const highSpeed = Math.max(0, (speedRatio - 0.42) / 0.58);
      const isNitro = Boolean(nitro);
      colorGradePass.uniforms.uVelocityBlur.value =
        (highSpeed * 0.78 + (isNitro ? 0.45 : 0)) * activePreset.motionBlurStrength;
      colorGradePass.uniforms.uAberration.value = isNitro ? 0.58 : highSpeed * 0.16;
      colorGradePass.uniforms.uWarmth.value = warmth;
      colorGradePass.uniforms.uContrast.value = contrast;
      colorGradePass.uniforms.uSaturation.value = saturation;
      colorGradePass.uniforms.uShadowTint.value.set(shadowTint[0], shadowTint[1], shadowTint[2]);
      colorGradePass.uniforms.uHighlightTint.value.set(highlightTint[0], highlightTint[1], highlightTint[2]);
      colorGradePass.uniforms.uSharpness.value = adaptiveScale < 0.92 ? 0.34 : 0.22;
      colorGradePass.uniforms.uTime.value = performance.now() * 0.001;
      colorGradePass.uniforms.uResolution.value.set(
        window.innerWidth * Math.max(0.5, lastPr),
        window.innerHeight * Math.max(0.5, lastPr)
      );
    }
  }

  function reportFrameTime(dtSec) {
    if (!dtSec || dtSec > 0.25) return;
    const ms = dtSec * 1000;
    avgFrameMs = avgFrameMs * 0.94 + ms * 0.06;
    if (!governor) return;
    // The governor replaces the old ad-hoc EMA nudge: sustained overload
    // sheds ladder rungs (pixel ratio first, preset tiers in AUTO only),
    // proven headroom restores them — with hysteresis, never flapping.
    const ev = governor.observe(ms, ms);
    if (!ev) return;
    if (ev.presetId !== activePreset.id) {
      applyQualityPreset(ev.presetId, { persist: false, fromGovernor: true });
      options.onGovernorPreset?.(activePreset, governor.getState());
    }
    adaptiveScale = ev.prScale;
    syncPixelRatio();
  }

  function getQualityGovernorState() {
    return governor ? governor.getState() : null;
  }

  let lastSceneCalls = 0;
  let lastSceneTriangles = 0;
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (rend, writeBuf, readBuf, deltaTime, maskActive) => {
    origRenderPass(rend, writeBuf, readBuf, deltaTime, maskActive);
    lastSceneCalls = rend.info.render.calls;
    lastSceneTriangles = rend.info.render.triangles;
  };

  function renderFrame() {
    if (activePreset.useComposer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
      lastSceneCalls = renderer.info.render.calls;
      lastSceneTriangles = renderer.info.render.triangles;
    }
  }

  function getRendererStats() {
    const heapMB = performance?.memory
      ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1)
      : null;
    return {
      frameMs: +avgFrameMs.toFixed(1),
      calls: lastSceneCalls,
      triangles: lastSceneTriangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      heapMB,
      governor: getQualityGovernorState(),
    };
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
    lastPr = -1;
    syncPixelRatio();
  }

  function disposeSceneResources(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        for (const k of Object.keys(m)) {
          if (m[k]?.isTexture) m[k].dispose();
        }
        m.dispose?.();
      }
    });
  }

  return {
    renderer,
    composer,
    bloomPass,
    applyQualityPreset,
    getActivePreset,
    getAdaptiveScale: () => adaptiveScale,
    getQualityGovernorState,
    setDynamicEffects,
    reportFrameTime,
    renderFrame,
    getRendererStats,
    disposeSceneResources,
    toggleBloom,
    resize,
  };
}
