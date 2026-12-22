/**
 * Stage 1 — Turntable Rotation & Auto-Showcase Controller.
 * - Play view: slow idle rotation (6 deg/s)
 * - Garage view: showcase rotation (default 14 deg/s, slider 0-60 deg/s)
 * - Pause/Play, direction toggle (CW/CCW), and one-shot ease-in-out "360 Spin"
 * - Drag-to-spin inertia + friction; smoothly resumes auto-rotation after 2.5 s idle
 * - Keyboard A/D or ArrowLeft/ArrowRight rotate, Space pause/resume
 * - Optional Auto Showcase: cycles cinematic camera angles after 20 s idle in Garage
 */
export const DEG2RAD = Math.PI / 180;
export const PLAY_IDLE_DEG_S = 6;
export const GARAGE_DEFAULT_DEG_S = 14;
export const RESUME_IDLE_SEC = 2.5;
export const AUTO_SHOWCASE_IDLE_SEC = 20.0;
export const AUTO_SHOWCASE_ANGLES = ['hero', 'front', 'wheel', 'rear', 'high'];

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createLobbyTurntable() {
  let angle = 0.52; // pleasing 3/4 initial hero angle
  let velocity = 0; // manual inertia velocity (rad/s)
  let garageSpeedDeg = GARAGE_DEFAULT_DEG_S;
  let direction = 1; // 1 = CCW, -1 = CW
  let paused = false;

  let idleSinceInput = 10;
  let blendFactor = 1; // 0 = paused/manual, 1 = full auto speed

  // One-shot "360 Spin" revolution
  let spin360Active = false;
  let spin360Timer = 0;
  let spin360StartAngle = 0;
  const SPIN360_DURATION = 2.4;

  // Auto Showcase cycling
  let autoShowcaseEnabled = false;
  let showcaseIdleSec = 0;
  let showcaseCycleTimer = 0;
  let showcaseAngleIdx = 0;
  let onAutoShowcaseAngle = null;

  // Drag-to-spin state
  let dragging = false;

  function markInteraction() {
    idleSinceInput = 0;
    showcaseIdleSec = 0;
  }

  function startDrag() {
    dragging = true;
    spin360Active = false;
    velocity = 0;
    blendFactor = 0;
    markInteraction();
  }

  function dragByDeltaX(dx) {
    if (!dragging) return;
    const dAngle = dx * 0.0085;
    angle += dAngle;
    velocity = Math.max(-4.0, Math.min(4.0, dAngle * 42));
    markInteraction();
  }

  function endDrag() {
    dragging = false;
  }

  function nudge(deltaRad) {
    spin360Active = false;
    angle += deltaRad;
    velocity = Math.max(-3.0, Math.min(3.0, deltaRad * 14));
    blendFactor = 0;
    markInteraction();
  }

  function setPaused(flag) {
    paused = Boolean(flag);
    if (paused) blendFactor = 0;
    markInteraction();
  }

  function togglePaused() {
    setPaused(!paused);
    return paused;
  }

  function setSpeedDeg(deg) {
    garageSpeedDeg = Math.max(0, Math.min(60, Number(deg) || 0));
    markInteraction();
  }

  function toggleDirection() {
    direction = direction === 1 ? -1 : 1;
    markInteraction();
    return direction;
  }

  function trigger360Spin() {
    if (spin360Active) return;
    spin360Active = true;
    spin360Timer = 0;
    spin360StartAngle = angle;
    velocity = 0;
    markInteraction();
  }

  function setAutoShowcase(enabled, callback) {
    autoShowcaseEnabled = Boolean(enabled);
    if (callback) onAutoShowcaseAngle = callback;
    if (!autoShowcaseEnabled) {
      showcaseIdleSec = 0;
      showcaseCycleTimer = 0;
    }
  }

  function update(dt, screen = 'hub', reduceMotion = false) {
    idleSinceInput += dt;
    showcaseIdleSec += dt;

    // 1. One-shot smooth 360° revolution
    if (spin360Active) {
      spin360Timer += dt;
      const p = Math.min(1, spin360Timer / SPIN360_DURATION);
      angle = spin360StartAngle + direction * Math.PI * 2 * easeInOutCubic(p);
      if (p >= 1) spin360Active = false;
      return angle;
    }

    // 2. Manual inertia decay while/after dragging
    if (!dragging && Math.abs(velocity) > 0.0008) {
      angle += velocity * dt;
      velocity *= Math.exp(-dt * 4.2);
    }

    // 3. Auto-rotation resumes smoothly after 2.5 s of no input (never jerks)
    const targetDeg = screen === 'garage' ? garageSpeedDeg : PLAY_IDLE_DEG_S;
    const canAuto = !paused && !dragging && !reduceMotion && idleSinceInput >= RESUME_IDLE_SEC;
    if (canAuto) {
      blendFactor = Math.min(1, blendFactor + dt * 1.15);
    } else if (paused || dragging) {
      blendFactor = Math.max(0, blendFactor - dt * 5.0);
    } else {
      blendFactor = Math.max(0, blendFactor - dt * 3.0);
    }

    if (blendFactor > 0.001 && targetDeg > 0) {
      angle += targetDeg * DEG2RAD * direction * blendFactor * dt;
    }

    // 4. Optional Auto Showcase camera angle cycling after 20 s idle in Garage
    if (
      screen === 'garage' &&
      !reduceMotion &&
      (autoShowcaseEnabled || showcaseIdleSec >= AUTO_SHOWCASE_IDLE_SEC) &&
      typeof onAutoShowcaseAngle === 'function'
    ) {
      showcaseCycleTimer += dt;
      if (showcaseCycleTimer >= 6.5) {
        showcaseCycleTimer = 0;
        showcaseAngleIdx = (showcaseAngleIdx + 1) % AUTO_SHOWCASE_ANGLES.length;
        onAutoShowcaseAngle(AUTO_SHOWCASE_ANGLES[showcaseAngleIdx]);
      }
    }

    return angle;
  }

  return {
    startDrag,
    dragByDeltaX,
    endDrag,
    nudge,
    setPaused,
    togglePaused,
    isPaused: () => paused,
    setSpeedDeg,
    getSpeedDeg: () => garageSpeedDeg,
    toggleDirection,
    getDirection: () => direction,
    trigger360Spin,
    setAutoShowcase,
    isAutoShowcase: () => autoShowcaseEnabled,
    isUserRotating: () => dragging || Math.abs(velocity) > 0.06,
    getAngle: () => angle,
    markInteraction,
    update,
  };
}
