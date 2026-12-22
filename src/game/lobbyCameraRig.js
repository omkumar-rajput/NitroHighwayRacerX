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
  let garagePreset = 'hero'; // 'hero' | 'wheel' | 'front' | 'rear' | 'interior' | 'high'
  let reduceMotion = false;
  let carFitRadius = 9.0; // updated per-car for 8-12% safe padding across all 5 cars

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

  function isLaunching() {
    return launchActive;
  }

  function getLaunchProgress() {
    return launchActive ? Math.min(1, launchTimer / LAUNCH_DURATION) : 0;
  }

  function resetLaunch() {
    launchActive = false;
    launchTimer = 0;
    onLaunchComplete = null;
  }

  function update(dt, elapsedSec, { centerX = 0, groundY = 0, remoteCount = 0 } = {}) {
    if (switchPulse > 0) switchPulse = Math.max(0, switchPulse - dt * 2.8);

    // 1. START RACE cinematic push through the rolling garage door
    if (launchActive) {
      launchTimer += dt;
      const p = Math.min(1, launchTimer / LAUNCH_DURATION);
      const e = easeInOutCubic(p);
      targetPos.set(centerX + 0.35, groundY + 1.55 + e * 0.4, 7.6 + e * 9.5);
      targetLook.set(centerX + 0.2, groundY + 1.15, -2.0 + e * 22.0);
      targetFov = 50 + e * 26;
      targetRoll = 0;
      currentPos.lerp(targetPos, Math.min(1, dt * 8));
      currentLook.lerp(targetLook, Math.min(1, dt * 8));
      currentFov += (targetFov - currentFov) * Math.min(1, dt * 7);
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
      camera.position.copy(currentPos);
      camera.lookAt(currentLook);
      if (p >= 1 && onLaunchComplete) {
        const cb = onLaunchComplete;
        resetLaunch();
        cb();
      }
      return;
    }

    // 2. 4s skippable intro fly-through (brand wall -> turntable hero 3/4)
    if (introActive) {
      introTimer += dt;
      const p = Math.min(1, introTimer / INTRO_DURATION);
      const e = easeInOutCubic(p);
      currentPos.set(
        centerX + THREE.MathUtils.lerp(-5.8, 5.4, e),
        groundY + THREE.MathUtils.lerp(6.4, 2.35, e),
        THREE.MathUtils.lerp(-6.2, 8.8, e)
      );
      currentLook.set(
        centerX + THREE.MathUtils.lerp(-1.6, -0.35, e),
        groundY + THREE.MathUtils.lerp(5.2, 1.05, e),
        THREE.MathUtils.lerp(-14.5, -0.4, e)
      );
      camera.fov = THREE.MathUtils.lerp(58, 48, e);
      camera.updateProjectionMatrix();
      camera.position.copy(currentPos);
      camera.lookAt(currentLook);
      if (p >= 1) introActive = false;
      return;
    }

    const parX = reduceMotion ? 0 : mouseNX * 0.42;
    const parY = reduceMotion ? 0 : -mouseNY * 0.18;
    const breath = reduceMotion ? 0 : Math.sin(elapsedSec * 0.55) * 0.24;
    const switchKick = switchPulse * 0.55;

    if (activeScreen === 'garage') {
      if (garagePreset === 'wheel') {
        targetPos.set(centerX + 3.4, groundY + 0.72, 2.2);
        targetLook.set(centerX + 0.7, groundY + 0.48, 0.9);
        targetFov = 38;
        targetRoll = reduceMotion ? 0 : 0.04;
      } else if (garagePreset === 'front') {
        targetPos.set(centerX + 0.4, groundY + 1.25, -6.2);
        targetLook.set(centerX + 0.35, groundY + 0.75, 0);
        targetFov = 42;
        targetRoll = 0;
      } else if (garagePreset === 'rear') {
        targetPos.set(centerX + 0.55, groundY + 1.38, 6.4);
        targetLook.set(centerX + 0.35, groundY + 0.78, 0);
        targetFov = 44;
        targetRoll = 0;
      } else if (garagePreset === 'interior') {
        targetPos.set(centerX - 0.1, groundY + 1.28, 0.25);
        targetLook.set(centerX + 0.35, groundY + 0.95, -2.5);
        targetFov = 58;
        targetRoll = 0;
      } else {
        const dist = orbitDist + switchKick;
        targetPos.set(
          centerX + 0.2 + Math.sin(orbitYaw) * Math.cos(orbitPitch) * dist,
          groundY + 0.95 + Math.sin(orbitPitch) * dist,
          Math.cos(orbitYaw) * Math.cos(orbitPitch) * dist
        );
        targetLook.set(centerX + 0.25, groundY + 0.85, 0);
        targetFov = 44;
        targetRoll = reduceMotion ? 0 : -0.045;
      }
    } else if (activeScreen === 'trophies') {
      targetPos.set(centerX - 11.4 + parX * 0.4, groundY + 2.35 + parY * 0.4, -4.2 + breath);
      targetLook.set(centerX - 18.0, groundY + 2.05, -4.2);
      targetFov = 44;
      targetRoll = 0;
    } else if (activeScreen === 'leaderboard') {
      targetPos.set(centerX + 5.6 + parX * 0.4, groundY + 5.3 + parY * 0.35, -7.2 + breath * 0.5);
      targetLook.set(centerX + 5.9, groundY + 5.7, -14.6);
      targetFov = 42;
      targetRoll = 0;
    } else if (activeScreen === 'settings') {
      targetPos.set(centerX - 10.6 + parX * 0.35, groundY + 2.15 + parY * 0.25, -7.8 + breath * 0.4);
      targetLook.set(centerX - 14.2, groundY + 1.45, -12.6);
      targetFov = 44;
      targetRoll = 0;
    } else {
      // PLAY / HUB hero 3/4 shot framing car, driver, turntable & glowing brand wall!
      const extraDist = Math.min(3.8, remoteCount * 1.6);
      const driftAngle = reduceMotion ? 0 : Math.sin(elapsedSec * 0.22) * 0.16;
      const baseAngle = 0.56 + driftAngle;
      const rad = 8.9 + extraDist + switchKick;
      targetPos.set(
        centerX + 0.2 + Math.sin(baseAngle) * rad + parX,
        groundY + 2.38 + parY + Math.min(0.8, remoteCount * 0.2),
        Math.cos(baseAngle) * rad
      );
      targetLook.set(centerX - 0.55, groundY + 1.38, -2.4);
      targetFov = 48;
      targetRoll = 0;
    }

    const lerpRate = Math.min(1, dt * 4.2);
    currentPos.lerp(targetPos, lerpRate);
    currentLook.lerp(targetLook, lerpRate);
    currentFov += (targetFov - currentFov) * lerpRate;
    currentRoll += (targetRoll - currentRoll) * lerpRate;

    camera.fov = currentFov;
    camera.updateProjectionMatrix();
    camera.position.copy(currentPos);
    camera.lookAt(currentLook);
    if (Math.abs(currentRoll) > 0.0005) {
      camera.rotation.z += currentRoll;
    }
  }

  return {
    attachInput,
    skipIntro,
    setScreen,
    setGaragePreset,
    setReduceMotion,
    triggerCarSwitch,
    triggerLaunch,
    isLaunching,
    getLaunchProgress,
    resetLaunch,
    update,
  };
}
