import * as THREE from 'three';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * AAA racing menu camera rig:
 * - 4 s skippable intro fly-through (brand wall -> car hero shot)
 * - Smooth eased transitions between Hub / Garage / Trophies / Leaderboard / Settings
 * - Interactive drag-to-orbit & scroll-to-zoom in Garage view + detail camera presets
 * - Mouse parallax & subtle dutch-angle roll (disabled when Reduce Motion is enabled)
 * - Car-switch bounce & START RACE garage-door push transition
 */
export function createLobbyCameraRig(camera) {
  const currentPos = new THREE.Vector3(0, 3.2, 9.8);
  const currentLook = new THREE.Vector3(-0.3, 1.0, 0);
  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  let currentFov = 50;
  let targetFov = 50;
  let currentRoll = 0;
  let targetRoll = 0;

  let activeScreen = 'hub';
  let garagePreset = 'hero'; // 'hero' | 'wheel' | 'front' | 'rear' | 'interior'
  let reduceMotion = false;

  // 4s skippable intro cinematic
  let introActive = true;
  let introTimer = 0;
  const INTRO_DURATION = 3.8;

  // Interactive orbit state (Garage view)
  let orbitYaw = 0.62;
  let orbitPitch = 0.16;
  let orbitDist = 7.4;
  let isDragging = false;
  let lastPtrX = 0;
  let lastPtrY = 0;

  // Subtle mouse parallax
  let mouseNX = 0;
  let mouseNY = 0;

  // Car switch bounce impulse
  let switchPulse = 0;

  // START RACE launch transition
  let launchActive = false;
  let launchTimer = 0;
  const LAUNCH_DURATION = 0.95;
  let onLaunchComplete = null;

  function onPointerMove(e) {
    mouseNX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    mouseNY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    if (isDragging && activeScreen === 'garage') {
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      orbitYaw -= dx * 0.0085;
      orbitPitch = Math.max(0.05, Math.min(0.62, orbitPitch + dy * 0.006));
      garagePreset = 'hero';
    }
  }

  function onPointerDown(e) {
    if (introActive) {
      skipIntro();
      return;
    }
    if (e.target && e.target.closest && e.target.closest('button, input, select, .modal-card, .dock-panel')) {
      return;
    }
    if (activeScreen === 'garage') {
      isDragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    }
  }

  function onPointerUp() {
    isDragging = false;
  }

  function onWheel(e) {
    if (activeScreen !== 'garage') return;
    if (e.target && e.target.closest && e.target.closest('#screenGarage')) return;
    orbitDist = Math.max(4.4, Math.min(11.8, orbitDist + e.deltaY * 0.0045));
  }

  function attachInput(domEl = window) {
    domEl.addEventListener('pointermove', onPointerMove, { passive: true });
    domEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    domEl.addEventListener('pointerup', onPointerUp, { passive: true });
    domEl.addEventListener('wheel', onWheel, { passive: true });
  }

  function skipIntro() {
    introActive = false;
    introTimer = INTRO_DURATION;
  }

  function setScreen(screenId) {
    activeScreen = screenId || 'hub';
    if (activeScreen !== 'garage') {
      isDragging = false;
    }
  }

  function setGaragePreset(presetId) {
    garagePreset = presetId || 'hero';
  }

  function setReduceMotion(flag) {
    reduceMotion = Boolean(flag);
    if (reduceMotion) {
      skipIntro();
      currentRoll = 0;
      targetRoll = 0;
    }
  }

  function triggerCarSwitch() {
    if (!reduceMotion) switchPulse = 1.0;
  }

  function triggerLaunch(callback) {
    if (launchActive) return;
    launchActive = true;
    launchTimer = 0;
    onLaunchComplete = callback || null;
  }
