import * as THREE from 'three';

import { createRenderPipeline } from './src/core/renderer.js';
import { createLightingSystem, ENVIRONMENT_MODES } from './src/core/lighting.js';
import { SoundEngine } from './src/core/audio.js';
import { getRoadFrame } from './src/core/roadSpline.js';

import {
  createAsphaltPBR,
  createTerrainPBR,
  createCarbonFiberPBR,
  createConcretePBR,
  createBarkPBR,
  createCloudTexture,
  createGlowTexture,
} from './src/textures/pbrGenerator.js';

import { createTerrainAsset } from './src/assets/terrainAsset.js';
import { createRoadAsset } from './src/assets/roadAsset.js';
import { createGuardrailAsset } from './src/assets/guardrailAsset.js';
import { createStreetlightAsset } from './src/assets/streetlightAsset.js';
import { createTreeAsset } from './src/assets/treeAsset.js';
import { createSkyCloudAsset } from './src/assets/skyCloudAsset.js';
import { createWeatherAsset } from './src/assets/weatherAsset.js';
import { createBirdAsset } from './src/assets/birdAsset.js';
import { createScenicSkyAsset } from './src/assets/scenicSkyAsset.js';
import { createHelicopterAsset } from './src/assets/helicopterAsset.js';
import { createRoadsidePropsAsset } from './src/assets/roadsidePropsAsset.js';
import { createRampAsset } from './src/assets/rampAsset.js';
import { createPlayerSupercarAsset } from './src/assets/playerSupercarAsset.js';
import { createTrafficVehicle } from './src/assets/trafficAssets.js';

// ======================
// SCENE, CAMERA & RENDER PIPELINE
// ======================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x6fa8dc, 0.00058);

const camera = new THREE.PerspectiveCamera(
  68,
  window.innerWidth / window.innerHeight,
  0.1,
  4500
);
camera.position.set(0, 3.4, 10.2);

const {
  renderer,
  bloomPass,
  renderFrame,
  toggleBloom,
  resize,
} = createRenderPipeline(scene, camera);

const lighting = createLightingSystem(scene, renderer);
const sound = new SoundEngine(camera);

// ======================
// HUD ELEMENTS
// ======================
const speedUI = document.getElementById('speed');
const distanceUI = document.getElementById('distance');
const scoreUI = document.getElementById('score');
const bestScoreUI = document.getElementById('bestScore');
const fpsUI = document.getElementById('fps');
const needle = document.getElementById('needle');
const speedValueUI = document.getElementById('speedValue');
const gearBadgeUI = document.getElementById('gearBadge');
const nitroBarUI = document.getElementById('nitroBar');
const timeBadgeUI = document.getElementById('timeBadge');
const camBadgeUI = document.getElementById('camBadge');
const soundBadgeUI = document.getElementById('soundBadge');
const speedVignetteUI = document.getElementById('speedVignette');
const stuntBannerUI = document.getElementById('stuntBanner');
const warningUI = document.getElementById('warning');
const pauseOverlayUI = document.getElementById('pauseOverlay');
const gameOverUI = document.getElementById('gameOver');
const finalStatsUI = document.getElementById('finalStats');

let bestScore = Number(localStorage.getItem('highScore')) || 0;
bestScoreUI.innerText = 'Best : ' + bestScore;

let stuntBannerTimer = 0;
function showStuntBanner(text, duration = 1.6) {
  stuntBannerUI.innerText = text;
  stuntBannerUI.style.display = 'block';
  stuntBannerTimer = duration;
}

// ======================
// HIGH-RES PBR TEXTURES & DEDICATED ASSETS
// ======================
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const asphaltPBR = createAsphaltPBR(maxAniso);
const terrainPBR = createTerrainPBR(maxAniso);
const carbonPBR = createCarbonFiberPBR(maxAniso);
const concretePBR = createConcretePBR(maxAniso);
const barkPBR = createBarkPBR(maxAniso);
const cloudTexture = createCloudTexture();
const glowTexture = createGlowTexture();

const terrainAsset = createTerrainAsset(scene, terrainPBR);
const roadAsset = createRoadAsset(scene, asphaltPBR, concretePBR);
const guardrailAsset = createGuardrailAsset(scene);
const streetlightAsset = createStreetlightAsset(scene, concretePBR);
const treeAsset = createTreeAsset(scene, barkPBR);
const skyCloudAsset = createSkyCloudAsset(scene, cloudTexture);
const weatherAsset = createWeatherAsset(scene);
const birdAsset = createBirdAsset(scene);
const scenicSkyAsset = createScenicSkyAsset(scene);
const helicopterAsset = createHelicopterAsset(scene, null);
const roadsidePropsAsset = createRoadsidePropsAsset(scene);
const rampAsset = createRampAsset(scene);

const {
  carGroup,
  bodySuspGroup,
  roofGroup,
  steeringWheelGroup,
  spinWheels,
  frontSteerPivots,
  tailLightMat,
  headSpotLights,
} = createPlayerSupercarAsset(null, carbonPBR, glowTexture);
carGroup.rotation.order = 'YXZ';
scene.add(carGroup);

// ======================
// ANTI-AFK RANDOMIZED 3D TRAFFIC FLEET
// ======================
const LATERAL_CORRIDORS = [-11.3, -10.0, -7.0, -3.7, 0.0, 3.7, 7.0, 10.0, 11.3];
const trafficCars = [];

function isSafeSpawn(candidateX, candidateZ) {
  let nearbyInSlice = 0;
  for (const other of trafficCars) {
    const dz = Math.abs(other.userData.z - candidateZ);
    if (dz < 36 && Math.abs(other.userData.laneX - candidateX) < 3.6) {
      return false;
    }
    if (dz < 48) {
      nearbyInSlice++;
    }
  }
  return nearbyInSlice < 3;
}

function pickRandomRoadX(biasNearPlayer = false, playerLaneX = 0) {
  if (biasNearPlayer) {
    const jitter = (Math.random() - 0.5) * 1.4;
    return Math.max(-11.5, Math.min(11.5, playerLaneX + jitter));
  }
  const base = LATERAL_CORRIDORS[Math.floor(Math.random() * LATERAL_CORRIDORS.length)];
  const jitter = (Math.random() - 0.5) * 1.1;
  return Math.max(-11.5, Math.min(11.5, base + jitter));
}

function resetTrafficPosition(car, minDist, maxDist, playerLaneX = 0, forceNearPlayer = false) {
  const targetPlayer = forceNearPlayer || Math.random() < 0.45;
  let chosenX = pickRandomRoadX(targetPlayer, playerLaneX);
  let chosenZ = -minDist - Math.random() * (maxDist - minDist);

  for (let attempt = 0; attempt < 16; attempt++) {
    const x = pickRandomRoadX((forceNearPlayer && attempt < 10) || (attempt < 5 && targetPlayer), playerLaneX);
    const z = -minDist - Math.random() * (maxDist - minDist);
    if (isSafeSpawn(x, z)) {
      chosenX = x;
      chosenZ = z;
      break;
    }
  }

  car.rotation.order = 'YXZ';
  car.userData.laneX = chosenX;
  car.userData.z = chosenZ;
  car.userData.targetX = chosenX;
  car.userData.laneTimer = targetPlayer ? 99 : 1.8 + Math.random() * 3.5;
  car.userData.canWeave = !targetPlayer && car.userData.type !== 'truck' && Math.random() < 0.45;
  car.userData.passed = false;
  car.userData.honked = false;
  car.userData.speed =
    car.userData.type === 'truck'
      ? 0.24 + Math.random() * 0.1
      : 0.28 + Math.random() * 0.22;
}

for (let i = 0; i < 26; i++) {
  const t = createTrafficVehicle(null);
  const forceTargetX = i === 0 ? 0 : i === 2 ? -7.0 : i === 4 ? 7.0 : i === 6 ? -3.5 : i === 7 ? 3.5 : 0;
  const force = i === 0 || i === 2 || i === 4 || i === 6 || i === 7;
  resetTrafficPosition(t, 260 + i * 98, 330 + i * 102, forceTargetX, force);
  scene.add(t);
  trafficCars.push(t);
}

// ======================
// ZERO-GC PARTICLE & DRIFT SKIDMARK POOLS
// ======================
const PARTICLE_POOL_SIZE = 160;
const particlePool = [];

for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.visible = false;
  scene.add(sprite);
  particlePool.push({
    sprite,
    active: false,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    baseOpacity: 0.75,
  });
}

let poolCursor = 0;
function spawnParticle(x, y, z, color, vx, vy, vz, life, scale, additive = false, baseOpacity = 0.75) {
  const p = particlePool[poolCursor];
  poolCursor = (poolCursor + 1) % PARTICLE_POOL_SIZE;

  p.active = true;
  p.vx = vx;
  p.vy = vy;
  p.vz = vz;
  p.life = life;
  p.maxLife = life;
  p.baseOpacity = baseOpacity;

  p.sprite.position.set(x, y, z);
  p.sprite.scale.set(scale, scale, 1);
  p.sprite.material.color.setHex(color);
  p.sprite.material.opacity = baseOpacity;
  p.sprite.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  p.sprite.visible = true;
}

// Pre-allocated tire skidmarks left on asphalt during drifts & hard braking
const SKID_POOL_SIZE = 180;
const skidGeo = new THREE.PlaneGeometry(0.38, 2.8);
skidGeo.rotateX(-Math.PI / 2);
const skidMat = new THREE.MeshBasicMaterial({
  color: 0x09090b,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
const skidPool = [];
for (let i = 0; i < SKID_POOL_SIZE; i++) {
  const mesh = new THREE.Mesh(skidGeo, skidMat);
  mesh.visible = false;
  mesh.rotation.order = 'YXZ';
  scene.add(mesh);
  skidPool.push({ mesh, active: false, laneX: 0, z: 0, yaw: 0 });
}
let skidCursor = 0;
let skidCooldown = 0;

function spawnSkidMark(laneX, z, yaw) {
  const s = skidPool[skidCursor];
  skidCursor = (skidCursor + 1) % SKID_POOL_SIZE;
  s.active = true;
  s.laneX = laneX;
  s.z = z;
  s.yaw = yaw;
  s.mesh.visible = true;
}

// ======================
// ENVIRONMENT & CAMERA MODES
// ======================
let envModeIdx = 0;
function setEnvironmentMode(idx) {
  const mode = ENVIRONMENT_MODES[idx];
  lighting.applyMode(
    mode,
    bloomPass,
    roadAsset.roadMat,
    streetlightAsset.lampBulbMat,
    skyCloudAsset.cloudMat,
    headSpotLights
  );
  timeBadgeUI.innerText = mode.name;
}
setEnvironmentMode(0);

const CAMERA_VIEWS = [
  { name: '📷 CHASE', mode: 'chase', height: 3.35, dist: 10.2, lookAhead: 48, baseFov: 68 },
  { name: '📷 FAR CHASE', mode: 'chase', height: 4.8, dist: 14.2, lookAhead: 52, baseFov: 72 },
  { name: '📷 DRIVER', mode: 'cockpit', baseFov: 76 },
  { name: '📷 BONNET', mode: 'bonnet', baseFov: 84 },
];
let camViewIdx = 0;

const _cockpitCamPos = new THREE.Vector3();
const _cockpitCamLook = new THREE.Vector3();

// ======================
// GAME STATE, DRIFT & 3D JUMP PHYSICS
// ======================
let roadDistance = 0;
let playerLaneX = 0;
let playerRelY = 0;
let playerVelY = 0;
let airTime = 0;
let lastRamp = null;
let airPitch = 0;

let suspOffsetY = 0;
let suspVelY = 0;

let driftAngle = 0;
let lateralVel = 0;
let driftPoints = 0;
let isDrifting = false;

let speed = 0;
let distance = 0;
let score = 0;
let nitroFuel = 100;
let gameOver = false;
let paused = false;
let grassTimer = 0;
let frameCount = 0;
let lastTime = performance.now();
let fpsSmooth = 60;
let currentSteerAngle = 0;

const WORLD_SPEED_MULT = 4.2;
const TRAFFIC_SPEED_MULT = 2.5;
const GRAVITY = 26.0;
const maxSpeed = 0.78;
const nitroMaxSpeed = 1.0;
const cruiseSpeed = 0.36;
const autoAcceleration = 0.0022;
const turboAcceleration = 0.0085;
const nitroAcceleration = 0.018;
const brakingForce = 0.032;

const keys = {};

function handleFirstInteraction() {
  if (!sound.started) {
    sound.unlock();
    soundBadgeUI.innerText = sound.muted ? '🔇 MUTED' : '🔊 AUDIO ON';
  }
}

window.addEventListener('pointerdown', handleFirstInteraction);
window.addEventListener('touchstart', handleFirstInteraction);

document.addEventListener('keydown', (e) => {
  handleFirstInteraction();
  keys[e.code] = true;
  keys[e.key] = true;

  if (e.key === 'q' || e.key === 'Q') {
    if (!gameOver) {
      paused = !paused;
      pauseOverlayUI.style.display = paused ? 'block' : 'none';
      sound.playUIClick();
    }
  }

  if (e.key === 'h' || e.key === 'H') {
    if (!paused && !gameOver) sound.playHorn();
  }

  if (e.key === 't' || e.key === 'T') {
    envModeIdx = (envModeIdx + 1) % ENVIRONMENT_MODES.length;
    setEnvironmentMode(envModeIdx);
    sound.playUIClick();
  }

  if (e.key === 'c' || e.key === 'C') {
    camViewIdx = (camViewIdx + 1) % CAMERA_VIEWS.length;
    camBadgeUI.innerText = CAMERA_VIEWS[camViewIdx].name;
    sound.playUIClick();
  }

  if (e.key === 'm' || e.key === 'M') {
    const muted = sound.toggleMute();
    soundBadgeUI.innerText = muted ? '🔇 MUTED' : '🔊 AUDIO ON';
  }

  if (e.key === 'b' || e.key === 'B') {
    const on = toggleBloom();
    sound.playUIClick();
    showStuntBanner(on ? '✨ POST-FX BLOOM ON' : '⚡ 120Hz DIRECT RENDER', 1.2);
  }

  if (gameOver && e.key === 'Enter') {
    location.reload();
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  keys[e.key] = false;
});

function checkTrafficCollision(pLaneX, pRelY, traffic) {
  // Fly right over cars when soaring high off a ramp!
  if (pRelY > 2.15) return false;
  const dx = Math.abs(pLaneX - traffic.userData.laneX);
  const dz = Math.abs(0 - traffic.userData.z);
  const hitWidth = traffic.userData.type === 'truck' ? 2.75 : 2.52;
  return dx < hitWidth && dz < 2.85 + traffic.userData.halfZ;
}

// ======================
// MAIN ANIMATION LOOP
// ======================
function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const step = dt * 60;

  const instantFps = dt > 0 ? 1 / dt : 60;
  fpsSmooth = fpsSmooth * 0.9 + instantFps * 0.1;
  fpsUI.innerText = 'FPS : ' + Math.round(fpsSmooth);

  const envMode = ENVIRONMENT_MODES[envModeIdx];

  if (paused) {
    sound.update({
      speed,
      maxSpeed,
      nitro: false,
      braking: false,
      steering: false,
      onGrass: false,
      isRain: envMode.isRain,
      airborne: false,
      driftIntensity: 0,
      paused: true,
      gameOver,
    });
    renderFrame();
    return;
  }

  if (gameOver) {
    sound.update({
      speed: 0,
      maxSpeed,
      nitro: false,
      braking: false,
      steering: false,
      onGrass: false,
      isRain: false,
      airborne: false,
      driftIntensity: 0,
      paused,
      gameOver: true,
    });
    if (score > bestScore) {
      bestScore = Math.floor(score);
      bestScoreUI.innerText = 'Best : ' + bestScore;
      localStorage.setItem('highScore', bestScore);
    }
    finalStatsUI.innerText = `Score: ${Math.floor(score)}  |  Best: ${bestScore}`;
    gameOverUI.style.display = 'block';
    renderFrame();
    return;
  }

  // Acceleration, Braking & Nitro (Space = Nitro, Shift = Drift)
  const accelPressed = keys['ArrowUp'] || keys['w'] || keys['W'];
  const brakePressed = keys['ArrowDown'] || keys['s'] || keys['S'];
  const nitroPressed = keys['Space'] && nitroFuel > 1 && speed > 0.12;
  const shiftPressed = keys['ShiftLeft'] || keys['ShiftRight'];

  const leftPressed = keys['ArrowLeft'] || keys['a'] || keys['A'];
  const rightPressed = keys['ArrowRight'] || keys['d'] || keys['D'];
  const steerInput = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
  const steering = steerInput !== 0;

  if (nitroPressed) {
    speed += nitroAcceleration * step;
    nitroFuel = Math.max(0, nitroFuel - 24 * dt);
  } else {
    nitroFuel = Math.min(100, nitroFuel + 8.5 * dt);
    if (accelPressed) {
      speed += turboAcceleration * step;
    } else if (speed < cruiseSpeed) {
      speed += autoAcceleration * step;
    } else if (speed > cruiseSpeed) {
      speed -= 0.0025 * step;
    }
  }

  if (brakePressed && !steering) {
    speed -= brakingForce * step;
  } else if (brakePressed && steering) {
    speed -= brakingForce * 0.25 * step; // power-slide slows slightly
  }

  const currentCap = nitroPressed ? nitroMaxSpeed : maxSpeed;
  speed = Math.max(0, Math.min(currentCap, speed));
  nitroBarUI.style.width = `${nitroFuel}%`;

  tailLightMat.emissiveIntensity = brakePressed ? 5.6 : 1.7;

  // ======================
  // RAMP / BOOST / HAZARD & 3D JUMP PHYSICS
  // ======================
  const rampEval = rampAsset.evaluatePlayerInteraction(playerLaneX, playerRelY);
  const roadGroundY = rampEval.groundHeight;
  let airborne = playerRelY > roadGroundY + 0.09 || playerVelY > 0.1;

  if (rampEval.boostTriggered) {
    speed = Math.min(nitroMaxSpeed, speed + 0.3);
    nitroFuel = Math.min(100, nitroFuel + 45);
    score += 600;
    sound.playBoostPad();
    showStuntBanner('⚡ TURBO BOOST PAD! +600', 1.4);
  }

  if (rampEval.hazardHit) {
    sound.playCrash();
    gameOver = true;
  }

  if (airborne) {
    playerVelY -= GRAVITY * dt;
    playerRelY += playerVelY * dt;
    airTime += dt;

    if (playerRelY <= roadGroundY) {
      const impact = Math.abs(playerVelY);
      playerRelY = roadGroundY;
      playerVelY = 0;
      airborne = false;

      if (impact > 2.5) {
        suspVelY = -Math.min(1.6, impact * 0.11);
        sound.playLandingThud(Math.min(1.2, impact / 15));
        // Landing tire spark burst
        const fLand = getRoadFrame(roadDistance, 0);
        for (let k = 0; k < 10; k++) {
          spawnParticle(
            fLand.x + playerLaneX + (Math.random() - 0.5) * 2.2,
            fLand.y + playerRelY + 0.2,
            1.5,
            0xfbbf24,
            (Math.random() - 0.5) * 0.12,
            0.05 + Math.random() * 0.08,
            0.08,
            0.25,
            0.65,
            true,
            0.9
          );
        }
      }
      if (airTime > 0.35) {
        const airBonus = Math.floor(airTime * 1400);
        score += airBonus;
        nitroFuel = Math.min(100, nitroFuel + airTime * 22);
        showStuntBanner(`🚀 AIR TIME ${airTime.toFixed(1)}s! +${airBonus}`, 1.7);
      }
      airTime = 0;
      lastRamp = null;
    }
  } else {
    if (rampEval.onRamp) {
      // Smoothly ride up the 2-axle ramp surface
      playerRelY = rampEval.groundHeight;
      lastRamp = rampEval.onRamp;

      // Launch right as the front wheels clear the launch lip while climbing!
      if (!rampEval.frontOnRamp && rampEval.rearOnRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        playerVelY = (isMega ? 20.5 : 12.2) * Math.max(0.48, speed);
        airborne = true;
        airTime = 0.02;
        sound.playRampLaunch(isMega);
        showStuntBanner(isMega ? '🔥 MEGA RAMP LAUNCH!' : '⚡ LAUNCH JUMP!', 1.5);
        lastRamp = null;
      }
    } else {
      if (lastRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        playerVelY = (isMega ? 20.5 : 12.2) * Math.max(0.48, speed);
        airborne = true;
        airTime = 0.02;
        sound.playRampLaunch(isMega);
        showStuntBanner(isMega ? '🔥 MEGA RAMP LAUNCH!' : '⚡ LAUNCH JUMP!', 1.5);
      } else {
        playerRelY = 0;
      }
      lastRamp = null;
      if (!airborne) playerVelY = 0;
    }
  }

  // Spring suspension bounce
  suspVelY += (-suspOffsetY * 95 - suspVelY * 14) * dt;
  suspOffsetY += suspVelY * dt;

  // ======================
  // DRIFTING & COUNTER-STEER PHYSICS
  // ======================
  const wantDrift = !airborne && speed > 0.26 && (shiftPressed || (brakePressed && steering));
  if (wantDrift && steering) {
    isDrifting = true;
    const targetSlip = -steerInput * 0.44; // tail swings opposite turn direction
    driftAngle += (targetSlip - driftAngle) * 0.14 * step;
    lateralVel += steerInput * (0.042 + speed * 0.025) * step;
    lateralVel = Math.max(-0.46, Math.min(0.46, lateralVel));
  } else {
    driftAngle *= Math.pow(0.86, step);
    lateralVel *= Math.pow(0.78, step);
    if (isDrifting && Math.abs(driftAngle) < 0.09) {
      isDrifting = false;
      if (driftPoints >= 60) {
        const banked = Math.floor(driftPoints);
        score += banked;
        showStuntBanner(`🔥 DRIFT BANKED +${banked}!`, 1.5);
      }
      driftPoints = 0;
    }
  }

  const gripSteer = steerInput * (0.24 + speed * 0.12) * step;
  playerLaneX += (isDrifting ? lateralVel * step + gripSteer * 0.55 : gripSteer);

  const driftIntensity = Math.min(1, Math.abs(driftAngle) / 0.44);
  if (isDrifting && driftIntensity > 0.25 && !airborne) {
    const mult = (1 + driftIntensity * 2).toFixed(1);
    driftPoints += speed * driftIntensity * 420 * dt;
    nitroFuel = Math.min(100, nitroFuel + 16 * dt);
    showStuntBanner(`🔥 DRIFTING +${Math.floor(driftPoints)} (x${mult})`, 0.25);
  }

  // Physical front wheel steer (subtle counter-steer during drift!)
  const targetWheelSteer = isDrifting ? -steerInput * 0.18 + driftAngle * 0.65 : -steerInput * 0.28;
  currentSteerAngle += (targetWheelSteer - currentSteerAngle) * 0.22 * step;
  for (const pivot of frontSteerPivots) {
    pivot.rotation.y = currentSteerAngle;
  }
  steeringWheelGroup.rotation.z = currentSteerAngle * 2.8;

  // Road clamping & off-road grass penalty
  playerLaneX = Math.max(-13.6, Math.min(13.6, playerLaneX));
  const onGrass = !airborne && Math.abs(playerLaneX) > 12.2;
  if (onGrass) {
    grassTimer += dt;
    speed *= Math.pow(0.975, step);
    warningUI.style.display = 'block';
    if (grassTimer >= 2.2) {
      sound.playCrash();
      gameOver = true;
    }
  } else {
    grassTimer = 0;
    warningUI.style.display = 'none';
  }

  // Advance along 3D highway spline
  const worldAdvance = speed * WORLD_SPEED_MULT * step;
  roadDistance += worldAdvance;

  const f0 = getRoadFrame(roadDistance, 0);

  // Align car to 3D road frame + ramp/air pitch + drift yaw + suspension roll/pitch
  carGroup.position.set(
    f0.x + playerLaneX,
    f0.y - playerLaneX * f0.bank + playerRelY,
    0
  );

  const targetPitch = airborne
    ? Math.max(-0.35, Math.min(0.45, playerVelY * 0.025))
    : rampEval.onRamp
      ? f0.pitch + rampEval.rampSlope
      : f0.pitch;
  airPitch += (targetPitch - airPitch) * (airborne ? 0.16 : 0.3) * step;

  carGroup.rotation.y = f0.yaw + driftAngle;
  carGroup.rotation.x = airPitch;
  carGroup.rotation.z = -f0.bank;

  // Suspension body articulation (nitro squat, brake dive, turn roll, landing bounce)
  const targetSuspPitch = (nitroPressed ? -0.032 : 0) + (brakePressed && !isDrifting ? 0.045 : 0);
  const targetSuspRoll = -steerInput * 0.08 - driftAngle * 0.16;
  bodySuspGroup.position.y = suspOffsetY;
  bodySuspGroup.rotation.x += (targetSuspPitch - bodySuspGroup.rotation.x) * 0.2 * step;
  bodySuspGroup.rotation.z += (targetSuspRoll - bodySuspGroup.rotation.z) * 0.2 * step;

  // Spin wheels
  if (!airborne) {
    for (const w of spinWheels) {
      w.rotation.x -= worldAdvance / 0.46;
    }
  }

  // Drift Tire Skidmarks pinned to 3D highway surface
  skidCooldown -= dt;
  if (!airborne && !onGrass && ((isDrifting && driftIntensity > 0.25) || (brakePressed && speed > 0.3)) && skidCooldown <= 0) {
    skidCooldown = 0.035;
    const cosD = Math.cos(driftAngle);
    const sinD = Math.sin(driftAngle);
    for (const rx of [-1.32, 1.32]) {
      const worldRearX = playerLaneX + rx * cosD + 1.9 * sinD;
      const worldRearZ = 1.9 * cosD - rx * sinD;
      spawnSkidMark(worldRearX, worldRearZ, f0.yaw + driftAngle);
    }
  }

  for (const s of skidPool) {
    if (!s.active) continue;
    s.z += worldAdvance;
    if (s.z > 65) {
      s.active = false;
      s.mesh.visible = false;
      continue;
    }
    const fs = getRoadFrame(roadDistance, s.z);
    s.mesh.position.set(fs.x + s.laneX, fs.y + 0.03 - s.laneX * fs.bank, s.z);
    s.mesh.rotation.set(fs.pitch, s.yaw, -fs.bank);
  }

  // Nitro flames, drift tire smoke & wet rain spray
  if (nitroPressed) {
    for (const ex of [-0.74, 0.74]) {
      spawnParticle(
        carGroup.position.x + ex + (Math.random() - 0.5) * 0.06,
        carGroup.position.y + 0.4 + (Math.random() - 0.5) * 0.04,
        3.32,
        Math.random() < 0.65 ? 0x38bdf8 : 0xfb923c,
        (Math.random() - 0.5) * 0.02,
        0.008,
        0.14 + speed * 0.16,
        0.11,
        0.78,
        true,
        0.85
      );
    }
  }

  const emittingSmoke = !airborne && ((isDrifting && driftIntensity > 0.22) || (brakePressed && speed > 0.25) || (onGrass && speed > 0.15) || (envMode.isRain && speed > 0.25));
  if (emittingSmoke) {
    const pColor = onGrass ? 0x6b705c : envMode.isRain ? 0xcbd5e1 : 0xe2e8f0;
    const pOp = isDrifting ? 0.42 : envMode.isRain ? 0.22 : 0.32;
    for (const wx of [-1.34, 1.34]) {
      if (Math.random() < (isDrifting ? 0.85 : 0.5)) {
        spawnParticle(
          carGroup.position.x + wx,
          carGroup.position.y + 0.22,
          2.05,
          pColor,
          (Math.random() - 0.5) * 0.06,
          0.035 + Math.random() * 0.03,
          0.14,
          isDrifting ? 0.36 : 0.24,
          isDrifting ? 1.8 : 1.25,
          false,
          pOp
        );
      }
    }
  }

  for (const p of particlePool) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      p.sprite.visible = false;
      continue;
    }
    p.sprite.position.x += p.vx * step;
    p.sprite.position.y += p.vy * step;
    p.sprite.position.z += p.vz * step;
    p.sprite.material.opacity = (p.life / p.maxLife) * p.baseOpacity;
    p.sprite.scale.multiplyScalar(1 + 0.025 * step);
  }

  // ======================
  // 3D CAMERA FOLLOW (ZERO-CLIPPING DRIVER & BONNET + CHASE MODES)
  // ======================
  const camCfg = CAMERA_VIEWS[camViewIdx];
  const targetFov = camCfg.baseFov + (speed / nitroMaxSpeed) * 18 + (nitroPressed ? 5 : 0) + (airborne ? 3 : 0);
  camera.fov += (targetFov - camera.fov) * 0.08 * step;
  camera.updateProjectionMatrix();

  const shake = (nitroPressed ? 0.035 : 0) + (onGrass ? 0.08 : 0) + (isDrifting ? 0.018 : 0);
  const shakeX = shake ? (Math.random() - 0.5) * shake : 0;
  const shakeY = shake ? (Math.random() - 0.5) * shake : 0;

  // Hide roof only in Driver view so upward pitch on ramps never clips the roof underside
  roofGroup.visible = camCfg.mode !== 'cockpit';

  if (camCfg.mode === 'cockpit') {
    carGroup.updateMatrixWorld(true);
    _cockpitCamPos.set(-0.42 + shakeX * 0.25, 1.48 + shakeY * 0.25, -0.02);
    _cockpitCamLook.set(-0.42, 1.24, -36);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else if (camCfg.mode === 'bonnet') {
    carGroup.updateMatrixWorld(true);
    _cockpitCamPos.set(shakeX * 0.25, 1.36 + shakeY * 0.25, -1.24);
    _cockpitCamLook.set(0, 1.02, -40);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else {
    const camDist = camCfg.dist - (nitroPressed ? 0.85 : 0);
    const desiredCamX = f0.x + playerLaneX - Math.sin(f0.yaw) * camDist;
    const desiredCamY = f0.y + playerRelY * 0.72 + camCfg.height - Math.sin(f0.pitch) * camDist * 0.6;
    const desiredCamZ = Math.cos(f0.yaw) * camDist;

    camera.position.x += (desiredCamX - camera.position.x) * 0.16 * step + shakeX;
    camera.position.y += (desiredCamY - camera.position.y) * 0.22 * step + shakeY;
    camera.position.z = desiredCamZ;

    const fLook = getRoadFrame(roadDistance, -camCfg.lookAhead);
    camera.lookAt(
      fLook.x + playerLaneX * 0.5,
      fLook.y + 1.2 + playerRelY * 0.4,
      -camCfg.lookAhead
    );
  }

  speedVignetteUI.style.opacity = nitroPressed ? '0.65' : (speed / nitroMaxSpeed > 0.78 ? '0.28' : '0');

  if (stuntBannerTimer > 0) {
    stuntBannerTimer -= dt;
    if (stuntBannerTimer <= 0) {
      stuntBannerUI.style.display = 'none';
    }
  }

  // ======================
  // UPDATE ALL 3D ASSETS ON SPLINE
  // ======================
  const speedRatio = speed / maxSpeed;
  const isDarkOrRain = envModeIdx >= 1;
  const speedKMH = Math.floor(speed * 345);

  terrainAsset.update(roadDistance);
  roadAsset.update(roadDistance, worldAdvance, speedRatio, sound);
  guardrailAsset.update(roadDistance, worldAdvance);
  streetlightAsset.update(roadDistance, worldAdvance, speedRatio, sound, isDarkOrRain);
  treeAsset.update(roadDistance, worldAdvance, speedRatio, playerLaneX, sound);
  skyCloudAsset.update(speed * 0.3, step);
  weatherAsset.update(envMode.isRain, carGroup.position.x, speed * 0.25, step);
  birdAsset.update(roadDistance, worldAdvance, dt, step, isDarkOrRain, playerLaneX, sound);
  scenicSkyAsset.update(roadDistance, worldAdvance, dt, speed, step);
  helicopterAsset.update(roadDistance, worldAdvance, dt, step, isDarkOrRain, playerLaneX, sound);
  roadsidePropsAsset.update(roadDistance, worldAdvance, speedKMH);
  rampAsset.update(roadDistance, worldAdvance, dt);

  // ======================
  // TRAFFIC UPDATE ON 3D SPLINE + BLINKERS + COLLISION
  // ======================
  const blinkPhase = Math.sin(now * 0.015) > 0;
  for (const traffic of trafficCars) {
    const trafficAdvance = traffic.userData.speed * TRAFFIC_SPEED_MULT * step;
    traffic.userData.z += worldAdvance - trafficAdvance;

    for (const w of traffic.userData.wheels) {
      w.rotation.x -= trafficAdvance / 0.45;
    }

    let shiftingDir = 0;
    const clearX = rampAsset.getClearLaneForTraffic(traffic.userData.laneX, traffic.userData.z);
    if (clearX !== null) {
      traffic.userData.targetX = clearX;
      const xDiff = traffic.userData.targetX - traffic.userData.laneX;
      if (Math.abs(xDiff) > 0.06) {
        shiftingDir = Math.sign(xDiff);
        traffic.userData.laneX += shiftingDir * Math.min(Math.abs(xDiff), 0.14 * step);
      }
    } else if (traffic.userData.canWeave && traffic.userData.z < -85 && traffic.userData.z > -1600) {
      traffic.userData.laneTimer -= dt;
      if (traffic.userData.laneTimer <= 0) {
        traffic.userData.laneTimer = 2.0 + Math.random() * 3.0;
        const nextX = pickRandomRoadX(Math.random() < 0.35, playerLaneX);
        if (isSafeSpawn(nextX, traffic.userData.z)) {
          traffic.userData.targetX = nextX;
        }
      }
      const xDiff = traffic.userData.targetX - traffic.userData.laneX;
      if (Math.abs(xDiff) > 0.06) {
        shiftingDir = Math.sign(xDiff);
        const shift = shiftingDir * Math.min(Math.abs(xDiff), 0.055 * step);
        traffic.userData.laneX += shift;
      }
    }

    if (traffic.userData.leftSignal && traffic.userData.rightSignal) {
      traffic.userData.leftSignal.visible = shiftingDir < 0 && blinkPhase;
      traffic.userData.rightSignal.visible = shiftingDir > 0 && blinkPhase;
    }

    const ft = getRoadFrame(roadDistance, traffic.userData.z);
    traffic.position.set(
      ft.x + traffic.userData.laneX,
      ft.y - traffic.userData.laneX * ft.bank,
      traffic.userData.z
    );
    traffic.rotation.set(ft.pitch, ft.yaw - shiftingDir * 0.08, -ft.bank);

    const dx = traffic.userData.laneX - playerLaneX;
    const dz = traffic.userData.z;
    const pan = Math.max(-1, Math.min(1, dx / 14));

    if (!traffic.userData.honked && Math.abs(dx) < 3.4 && dz < -6 && dz > -32 && speed > traffic.userData.speed * 0.65) {
      traffic.userData.honked = true;
      sound.playTrafficHorn(pan);
    }

    if (!traffic.userData.passed && dz > 2 && dz < 18 && Math.abs(dx) < 16) {
      traffic.userData.passed = true;
      const rel = Math.min(1.2, Math.abs(worldAdvance - trafficAdvance) * 0.5);
      sound.playTrafficPassBy(pan, Math.max(0.35, rel));
    }

    if (traffic.userData.z > 90) {
      resetTrafficPosition(traffic, 2100, 3000, playerLaneX);
    } else if (traffic.userData.z < -3150) {
      resetTrafficPosition(traffic, 1500, 2600, playerLaneX);
    }

    if (checkTrafficCollision(playerLaneX, playerRelY, traffic)) {
      sound.playCrash();
      gameOver = true;
    }
  }

  sound.update({
    speed,
    maxSpeed,
    nitro: nitroPressed,
    braking: brakePressed,
    steering,
    onGrass,
    isRain: envMode.isRain,
    airborne,
    driftIntensity: isDrifting ? driftIntensity : 0,
    paused,
    gameOver,
  });

  // Update Distance, Score, Gear & Speedometer
  distance += speed * 0.025 * step;
  score += speed * (nitroPressed ? 12 : 6.5) * step;
  if (score > bestScore) {
    bestScore = Math.floor(score);
    bestScoreUI.innerText = 'Best : ' + bestScore;
  }

  const gear = speedKMH < 40 ? '1' : speedKMH < 85 ? '2' : speedKMH < 135 ? '3' : speedKMH < 190 ? '4' : speedKMH < 245 ? '5' : nitroPressed ? 'N6' : '6';
  speedUI.innerText = `Speed : ${speedKMH} km/h`;
  speedValueUI.innerText = speedKMH;
  gearBadgeUI.innerText = gear;
  distanceUI.innerText = `Distance : ${distance.toFixed(1)} km`;
  scoreUI.innerText = `Score : ${Math.floor(score)}`;

  const angle = -120 + (speed / nitroMaxSpeed) * 240;
  needle.style.transform = `translateX(-50%) rotate(${angle}deg)`;

  lighting.updateShadowTarget(carGroup.position.x);

  renderFrame();
}

window.addEventListener('resize', resize);

animate();
