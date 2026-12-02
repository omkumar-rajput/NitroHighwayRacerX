import * as THREE from 'three';

import { createRenderPipeline } from './src/core/renderer.js';
import { createLightingSystem, ENVIRONMENT_MODES } from './src/core/lighting.js';
import { SoundEngine } from './src/core/audio.js';
import { getRoadFrame } from './src/core/roadSpline.js';
import { MultiplayerClient } from './src/core/multiplayer.js';
import {
  CAR_ROSTER,
  getCarById,
  ROAD_CLAMP_X,
  GRASS_WARN_X,
  TRAFFIC_CORRIDORS,
  BASE_SPEED_KMH_UNIT,
} from './src/config/cars.js';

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
scene.fog = new THREE.FogExp2(0x6fa8dc, 0.00054);

const camera = new THREE.PerspectiveCamera(
  72,
  window.innerWidth / window.innerHeight,
  0.1,
  4500
);
camera.position.set(0, 3.9, 10.8);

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
// DOM ELEMENTS
// ======================
const hudUI = document.getElementById('hud');
const speedometerUI = document.getElementById('speedometer');
const controlsHintUI = document.getElementById('controlsHint');
const speedUI = document.getElementById('speed');
const distanceUI = document.getElementById('distance');
const scoreUI = document.getElementById('score');
const bestScoreUI = document.getElementById('bestScore');
const fpsUI = document.getElementById('fps');
const needle = document.getElementById('needle');
const speedValueUI = document.getElementById('speedValue');
const gearBadgeUI = document.getElementById('gearBadge');
const carMiniLabelUI = document.getElementById('carMiniLabel');
const nitroBarUI = document.getElementById('nitroBar');
const timeBadgeUI = document.getElementById('timeBadge');
const camBadgeUI = document.getElementById('camBadge');
const soundBadgeUI = document.getElementById('soundBadge');
const speedVignetteUI = document.getElementById('speedVignette');
const stuntBannerUI = document.getElementById('stuntBanner');
const countdownUI = document.getElementById('countdownOverlay');
const warningUI = document.getElementById('warning');
const pauseOverlayUI = document.getElementById('pauseOverlay');
const gameOverUI = document.getElementById('gameOver');
const gameOverTitleUI = document.getElementById('gameOverTitle');
const finalStatsUI = document.getElementById('finalStats');
const restartHintUI = document.getElementById('restartHint');
const restartRaceBtn = document.getElementById('restartRaceBtn');
const backToGarageBtn = document.getElementById('backToGarageBtn');
const pauseGarageBtn = document.getElementById('pauseGarageBtn');

// Lobby & Garage Elements
const lobbyOverlayUI = document.getElementById('lobbyOverlay');
const tabSoloBtn = document.getElementById('tabSolo');
const tabMultiBtn = document.getElementById('tabMulti');
const soloPanelUI = document.getElementById('soloPanel');
const multiPanelUI = document.getElementById('multiPanel');
const carListUI = document.getElementById('carList');
const specCarNameUI = document.getElementById('specCarName');
const specCarClassUI = document.getElementById('specCarClass');
const specBoostMaxUI = document.getElementById('specBoostMax');
const specTaglineUI = document.getElementById('specTagline');
const barTopSpeedUI = document.getElementById('barTopSpeed');
const barBoostSpeedUI = document.getElementById('barBoostSpeed');
const barAccelUI = document.getElementById('barAccel');
const barHandlingUI = document.getElementById('barHandling');
const valTopSpeedUI = document.getElementById('valTopSpeed');
const valBoostSpeedUI = document.getElementById('valBoostSpeed');
const valAccelUI = document.getElementById('valAccel');
const valHandlingUI = document.getElementById('valHandling');
const startSoloBtn = document.getElementById('startSoloBtn');

// Multiplayer UI
const mpNameInput = document.getElementById('mpNameInput');
const mpDistanceSelect = document.getElementById('mpDistanceSelect');
const mpHostBtn = document.getElementById('mpHostBtn');
const mpHostCodeWrap = document.getElementById('mpHostCodeWrap');
const mpHostCodeUI = document.getElementById('mpHostCode');
const mpCopyLinkBtn = document.getElementById('mpCopyLinkBtn');
const mpJoinInput = document.getElementById('mpJoinInput');
const mpJoinBtn = document.getElementById('mpJoinBtn');
const mpStatusUI = document.getElementById('mpStatus');
const startMultiBtn = document.getElementById('startMultiBtn');

// Versus HUD
const versusHudUI = document.getElementById('versusHud');
const vsYourNameUI = document.getElementById('vsYourName');
const vsYourDistUI = document.getElementById('vsYourDist');
const vsRivalNameUI = document.getElementById('vsRivalName');
const vsRivalDistUI = document.getElementById('vsRivalDist');
const vsGapUI = document.getElementById('vsGap');
const vsTargetUI = document.getElementById('vsTarget');
const vsMarkerYouUI = document.getElementById('vsMarkerYou');
const vsMarkerRivalUI = document.getElementById('vsMarkerRival');
const rivalTagUI = document.getElementById('rivalTag');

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

let selectedCar = CAR_ROSTER[3]; // default Nitro X-GT, selectable among all 5 in lobby

const playerCar = createPlayerSupercarAsset(null, carbonPBR, glowTexture, selectedCar, false);
const {
  carGroup,
  bodySuspGroup,
  roofGroup,
  steeringWheelGroup,
  spinWheels,
  frontSteerPivots,
  tailLightMat,
  headSpotLights,
} = playerCar;
carGroup.rotation.order = 'YXZ';
scene.add(carGroup);

// Rival car for 1v1 Multiplayer Mode
const rivalCar = createPlayerSupercarAsset(null, carbonPBR, glowTexture, CAR_ROSTER[0], true);
rivalCar.carGroup.rotation.order = 'YXZ';
rivalCar.carGroup.visible = false;
scene.add(rivalCar.carGroup);

// ======================
// ANTI-AFK RANDOMIZED 3D TRAFFIC FLEET (SOLO ONLY)
// ======================
const trafficCars = [];

function isSafeSpawn(candidateX, candidateZ) {
  if (rampAsset.isBlockedForTrafficSpawn(candidateX, candidateZ)) {
    return false;
  }
  let nearbyInSlice = 0;
  for (const other of trafficCars) {
    const dz = Math.abs(other.userData.z - candidateZ);
    if (dz < 36 && Math.abs(other.userData.laneX - candidateX) < 3.8) {
      return false;
    }
    if (dz < 48) {
      nearbyInSlice++;
    }
  }
  return nearbyInSlice < 4;
}

function pickRandomRoadX(biasNearPlayer = false, playerLaneX = 0) {
  if (biasNearPlayer) {
    const jitter = (Math.random() - 0.5) * 1.4;
    return Math.max(-15.5, Math.min(15.5, playerLaneX + jitter));
  }
  const base = TRAFFIC_CORRIDORS[Math.floor(Math.random() * TRAFFIC_CORRIDORS.length)];
  const jitter = (Math.random() - 0.5) * 1.2;
  return Math.max(-15.5, Math.min(15.5, base + jitter));
}

function resetTrafficPosition(car, minDist, maxDist, playerLaneX = 0, forceNearPlayer = false) {
  const targetPlayer = forceNearPlayer || Math.random() < 0.4;
  let chosenX = pickRandomRoadX(targetPlayer, playerLaneX);
  let chosenZ = -minDist - Math.random() * (maxDist - minDist);

  for (let attempt = 0; attempt < 22; attempt++) {
    const x = pickRandomRoadX((forceNearPlayer && attempt < 8) || (attempt < 5 && targetPlayer), playerLaneX);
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

for (let i = 0; i < 28; i++) {
  const t = createTrafficVehicle(null);
  const forceTargetX = i === 0 ? 0 : i === 2 ? -9.0 : i === 4 ? 9.0 : i === 6 ? -4.5 : i === 7 ? 4.5 : 0;
  const force = i === 0 || i === 2 || i === 4 || i === 6 || i === 7;
  resetTrafficPosition(t, 260 + i * 95, 330 + i * 98, forceTargetX, force);
  scene.add(t);
  trafficCars.push(t);
}

// ======================
// ZERO-GC PARTICLE & DRIFT SKIDMARK POOLS
// ======================
const PARTICLE_POOL_SIZE = 180;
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
// ENVIRONMENT & CAMERA MODES (BROAD SIGHTLINES + JUMP VISION)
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
  { name: '📷 CHASE', mode: 'chase', height: 3.9, dist: 10.8, lookAhead: 56, baseFov: 72 },
  { name: '📷 FAR CHASE', mode: 'chase', height: 5.4, dist: 14.8, lookAhead: 62, baseFov: 76 },
  { name: '📷 DRIVER', mode: 'cockpit', baseFov: 78 },
  { name: '📷 BONNET', mode: 'bonnet', baseFov: 86 },
];
let camViewIdx = 0;

const _cockpitCamPos = new THREE.Vector3();
const _cockpitCamLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();

// ======================
// GAME & MULTIPLAYER STATE
// ======================
let gamePhase = 'lobby'; // 'lobby' | 'countdown' | 'racing' | 'paused' | 'gameover'
let isMultiplayer = false;
let sprintGoalKm = 10;
let trackSeed = 421337;
let lobbyTab = 'solo';

let roadDistance = 0;
let playerLaneX = 0;
let playerRelY = 0;
let playerVelY = 0;
let airTime = 0;
let lastRamp = null;
let airPitch = 0;
let boostPadTimer = 0;
let wreckRecoveryTimer = 0;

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
let grassTimer = 0;
let lastTime = performance.now();
let fpsSmooth = 60;
let currentSteerAngle = 0;
let showcaseAngle = 0.55;
let countdownTimer = 0;
let raceStartTimestamp = 0;

// Rival state synced via WebRTC
const rivalState = {
  name: 'RIVAL',
  carId: CAR_ROSTER[0].id,
  roadDistance: 0,
  targetRoadDistance: 0,
  laneX: 3.5,
  targetLaneX: 3.5,
  relY: 0,
  targetRelY: 0,
  speedKMH: 0,
  driftAngle: 0,
  steer: 0,
  nitro: false,
  braking: false,
  airPitch: 0,
  finished: false,
  dnf: false,
  finishTime: 0,
};

const WORLD_SPEED_MULT = 4.2;
const TRAFFIC_SPEED_MULT = 2.5;
const GRAVITY = 26.0;
const cruiseSpeed = 0.34;
const autoAcceleration = 0.0022;
const turboAcceleration = 0.0085;
const nitroAcceleration = 0.0185;
const brakingForce = 0.032;

const keys = {};

// ======================
// CAR GARAGE UI LOGIC
// ======================
function hexToCss(hexNum) {
  return '#' + hexNum.toString(16).padStart(6, '0');
}

function selectCar(carId, notifyPeer = true) {
  selectedCar = getCarById(carId);
  playerCar.applyCarConfig(selectedCar);
  carMiniLabelUI.innerText = selectedCar.name;

  specCarNameUI.innerText = selectedCar.name;
  specCarClassUI.innerText = selectedCar.className;
  specBoostMaxUI.innerText = selectedCar.boostMaxKMH;
  specTaglineUI.innerText = selectedCar.tagline;

  barTopSpeedUI.style.width = `${(selectedCar.topSpeedKMH / 450) * 100}%`;
  barBoostSpeedUI.style.width = `${(selectedCar.boostMaxKMH / 450) * 100}%`;
  barAccelUI.style.width = `${Math.min(100, selectedCar.accelRate * 68)}%`;
  barHandlingUI.style.width = `${Math.min(100, selectedCar.handling * 82)}%`;

  valTopSpeedUI.innerText = selectedCar.topSpeedKMH;
  valBoostSpeedUI.innerText = selectedCar.boostMaxKMH;
  valAccelUI.innerText = Math.round(selectedCar.accelRate * 68);
  valHandlingUI.innerText = Math.round(selectedCar.handling * 82);

  for (const el of carListUI.querySelectorAll('.car-card')) {
    el.classList.toggle('selected', el.dataset.carId === selectedCar.id);
  }

  if (notifyPeer && mpClient.connected) {
    mpClient.send({ type: 'carChange', carId: selectedCar.id, name: getLocalName() });
  }
}

function renderCarRoster() {
  carListUI.innerHTML = '';
  CAR_ROSTER.forEach((car, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'car-card';
    card.dataset.carId = car.id;
    card.innerHTML = `
      <div class="car-swatch" style="background: linear-gradient(90deg, ${hexToCss(car.paintHex)}, ${hexToCss(car.accentHex)});"></div>
      <div class="car-card-name">${idx + 1}. ${car.name}</div>
      <div class="car-card-class">${car.className}</div>
      <div class="car-card-speed">⚡ ${car.boostMaxKMH} km/h</div>
    `;
    card.addEventListener('click', () => {
      handleFirstInteraction();
      sound.playUIClick();
      selectCar(car.id);
    });
    carListUI.appendChild(card);
  });
}

function getLocalName() {
  return (mpNameInput.value || 'Racer').trim().slice(0, 14) || 'Racer';
}

function setLobbyTab(tab) {
  lobbyTab = tab;
  tabSoloBtn.classList.toggle('active', tab === 'solo');
  tabMultiBtn.classList.toggle('active', tab === 'multi');
  soloPanelUI.style.display = tab === 'solo' ? 'block' : 'none';
  multiPanelUI.style.display = tab === 'multi' ? 'block' : 'none';
}

tabSoloBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  setLobbyTab('solo');
});

tabMultiBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  setLobbyTab('multi');
});

// ======================
// MULTIPLAYER P2P HANDLERS
// ======================
const mpClient = new MultiplayerClient({
  onRoomReady(code) {
    mpHostCodeUI.innerText = code;
    mpHostCodeWrap.style.display = 'flex';
    mpStatusUI.innerText = `Room ${code} live! Share code or link with your friend.`;
    startMultiBtn.disabled = true;
    startMultiBtn.innerText = '🏁 WAITING FOR RIVAL...';
  },
  onStatus(msg) {
    mpStatusUI.innerText = msg;
  },
  onConnected() {
    mpStatusUI.innerText = 'Connected! Syncing cars with rival...';
    if (mpClient.role === 'host') {
      startMultiBtn.disabled = false;
      startMultiBtn.innerText = '🏁 START 1V1 RACE';
    } else {
      startMultiBtn.disabled = true;
      startMultiBtn.innerText = '⏳ HOST WILL START RACE...';
    }
  },
  onRivalHello(msg) {
    rivalState.name = msg.name || 'RIVAL';
    rivalState.carId = msg.carId || CAR_ROSTER[0].id;
    rivalCar.applyCarConfig(getCarById(rivalState.carId));
    mpStatusUI.innerText = `Connected with ${rivalState.name} (${getCarById(rivalState.carId).name})!`;
  },
  onRivalCarChange(msg) {
    rivalState.name = msg.name || rivalState.name;
    rivalState.carId = msg.carId || rivalState.carId;
    rivalCar.applyCarConfig(getCarById(rivalState.carId));
    mpStatusUI.innerText = `${rivalState.name} switched to ${getCarById(rivalState.carId).name}`;
  },
  onRaceStart(msg) {
    rivalState.name = msg.hostName || rivalState.name;
    rivalState.carId = msg.hostCarId || rivalState.carId;
    rivalCar.applyCarConfig(getCarById(rivalState.carId));
    startRace({
      multiplayer: true,
      seed: msg.seed,
      sprintKm: msg.sprintKm,
      withCountdown: true,
    });
  },
  onRivalState(msg) {
    rivalState.targetRoadDistance = msg.d ?? rivalState.targetRoadDistance;
    rivalState.targetLaneX = msg.lx ?? rivalState.targetLaneX;
    rivalState.targetRelY = msg.y ?? 0;
    rivalState.speedKMH = msg.s ?? 0;
    rivalState.driftAngle = msg.da ?? 0;
    rivalState.steer = msg.st ?? 0;
    rivalState.nitro = !!msg.n;
    rivalState.braking = !!msg.br;
    rivalState.airPitch = msg.p ?? 0;

    if (msg.fin && !rivalState.finished) {
      rivalState.finished = true;
      rivalState.finishTime = msg.ft || 0;
      if (gamePhase === 'racing') {
        finishRace('🥈 RIVAL CROSSED FIRST!', `${rivalState.name} finished ${sprintGoalKm} km in ${rivalState.finishTime.toFixed(1)}s`);
      }
    }
    if (msg.dnf && !rivalState.dnf) {
      rivalState.dnf = true;
      if (gamePhase === 'racing') {
        finishRace('🏆 VICTORY! RIVAL CRASHED!', `You defeated ${rivalState.name} in ${selectedCar.name}!`);
      }
    }
  },
  onRematch() {
    if (mpClient.role === 'host') {
      launchHostedMultiplayerRace();
    } else {
      showStuntBanner('🔄 HOST TRIGGERING REMATCH...', 1.5);
    }
  },
  onDisconnected(msg) {
    mpStatusUI.innerText = msg;
    startMultiBtn.disabled = true;
    startMultiBtn.innerText = '🏁 WAITING FOR RIVAL...';
    if (gamePhase === 'racing' || gamePhase === 'countdown') {
      showStuntBanner('⚠ RIVAL DISCONNECTED', 2.5);
    }
  },
  onError(msg) {
    mpStatusUI.innerText = `⚠ ${msg}`;
  },
});

mpHostBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  mpClient.hostRoom({ name: getLocalName(), carId: selectedCar.id });
});

mpCopyLinkBtn.addEventListener('click', async () => {
  const url = `${window.location.origin}${window.location.pathname}?room=${mpClient.roomCode}`;
  try {
    await navigator.clipboard.writeText(url);
    mpCopyLinkBtn.innerText = 'Copied!';
    setTimeout(() => {
      mpCopyLinkBtn.innerText = 'Copy Link';
    }, 1500);
  } catch {
    mpStatusUI.innerText = `Share link: ${url}`;
  }
});

mpJoinBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  mpClient.joinRoom(mpJoinInput.value, { name: getLocalName(), carId: selectedCar.id });
});

function launchHostedMultiplayerRace() {
  const seed = Math.floor(Math.random() * 900000) + 100000;
  const sprintKm = Number(mpDistanceSelect.value) || 0;
  mpClient.send({
    type: 'start',
    seed,
    sprintKm,
    hostName: getLocalName(),
    hostCarId: selectedCar.id,
  });
  startRace({ multiplayer: true, seed, sprintKm, withCountdown: true });
}

startMultiBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  if (mpClient.role === 'host' && mpClient.connected) {
    launchHostedMultiplayerRace();
  }
});

startSoloBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  startRace({
    multiplayer: false,
    seed: Math.floor(Math.random() * 900000) + 100000,
    sprintKm: 0,
    withCountdown: false,
  });
});

// Check URL query parameter `?room=CODE` for one-click friend invites
const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) {
  setLobbyTab('multi');
  mpJoinInput.value = urlRoom.toUpperCase();
  mpStatusUI.innerText = `Invite room "${mpJoinInput.value}" detected! Pick your car & click Connect.`;
}

renderCarRoster();
selectCar(selectedCar.id, false);

// ======================
// RACE LIFECYCLE FUNCTIONS
// ======================
function startRace({ multiplayer, seed, sprintKm, withCountdown }) {
  isMultiplayer = !!multiplayer;
  sprintGoalKm = sprintKm || 0;
  trackSeed = seed;

  rampAsset.resetWithSeed(trackSeed);

  roadDistance = 0;
  playerLaneX = isMultiplayer ? (mpClient.role === 'host' ? -3.5 : 3.5) : 0;
  playerRelY = 0;
  playerVelY = 0;
  airTime = 0;
  lastRamp = null;
  airPitch = 0;
  boostPadTimer = 0;
  wreckRecoveryTimer = 0;
  suspOffsetY = 0;
  suspVelY = 0;
  driftAngle = 0;
  lateralVel = 0;
  driftPoints = 0;
  isDrifting = false;
  speed = withCountdown ? 0 : 0.14;
  distance = 0;
  score = 0;
  nitroFuel = 100;
  grassTimer = 0;
  currentSteerAngle = 0;
  for (const k of Object.keys(keys)) keys[k] = false;

  // Clear active particles & skidmarks
  for (const p of particlePool) {
    p.active = false;
    p.sprite.visible = false;
  }
  for (const s of skidPool) {
    s.active = false;
    s.mesh.visible = false;
  }

  // Toggle Traffic Cars vs Rival Car cleanly
  for (let i = 0; i < trafficCars.length; i++) {
    const t = trafficCars[i];
    t.visible = !isMultiplayer;
    if (!isMultiplayer) {
      const forceTargetX = i === 0 ? 0 : i === 2 ? -9.0 : i === 4 ? 9.0 : i === 6 ? -4.5 : i === 7 ? 4.5 : 0;
      const force = i === 0 || i === 2 || i === 4 || i === 6 || i === 7;
      resetTrafficPosition(t, 260 + i * 95, 330 + i * 98, forceTargetX, force);
    }
  }

  rivalCar.carGroup.visible = isMultiplayer;
  rivalTagUI.style.display = 'none';
  if (isMultiplayer) {
    rivalState.roadDistance = 0;
    rivalState.targetRoadDistance = 0;
    rivalState.laneX = mpClient.role === 'host' ? 3.5 : -3.5;
    rivalState.targetLaneX = rivalState.laneX;
    rivalState.relY = 0;
    rivalState.targetRelY = 0;
    rivalState.finished = false;
    rivalState.dnf = false;
    rivalState.finishTime = 0;

    versusHudUI.style.display = 'block';
    vsYourNameUI.innerText = getLocalName();
    vsRivalNameUI.innerText = rivalState.name;
    vsTargetUI.innerText = sprintGoalKm > 0 ? `1v1 · ${sprintGoalKm} KM SPRINT · NO BOTS` : '1v1 · ENDLESS DUEL · NO BOTS';
  } else {
    versusHudUI.style.display = 'none';
  }

  lobbyOverlayUI.style.display = 'none';
  gameOverUI.style.display = 'none';
  pauseOverlayUI.style.display = 'none';
  warningUI.style.display = 'none';

  hudUI.style.display = 'block';
  speedometerUI.style.display = 'block';
  controlsHintUI.style.display = 'block';

  // Position chase camera behind the car immediately
  const f0 = getRoadFrame(0, 0);
  carGroup.position.set(f0.x + playerLaneX, f0.y, 0);
  carGroup.rotation.set(f0.pitch, f0.yaw, -f0.bank);
  camera.position.set(f0.x + playerLaneX, f0.y + 3.9, 10.8);
  camera.lookAt(f0.x + playerLaneX, f0.y + 1.2, -56);

  if (withCountdown) {
    gamePhase = 'countdown';
    countdownTimer = performance.now() + 3200;
    countdownUI.style.display = 'block';
    countdownUI.innerText = '3';
  } else {
    gamePhase = 'racing';
    raceStartTimestamp = performance.now();
    countdownUI.style.display = 'none';
    showStuntBanner(`🏎 ${selectedCar.name.toUpperCase()} · MAX ${selectedCar.boostMaxKMH} KM/H`, 1.8);
  }
}

function finishRace(title, subtitle) {
  gamePhase = 'gameover';
  gameOverTitleUI.innerText = title;
  finalStatsUI.innerText = subtitle;
  gameOverUI.style.display = 'block';
  warningUI.style.display = 'none';
  rivalTagUI.style.display = 'none';

  if (isMultiplayer) {
    restartRaceBtn.innerText = mpClient.role === 'host' ? 'Rematch (1v1)' : 'Request Rematch';
    restartHintUI.innerText = mpClient.role === 'host' ? 'Press ENTER for Rematch' : 'Waiting or click Back to Garage';
  } else {
    restartRaceBtn.innerText = 'Race Again';
    restartHintUI.innerText = 'Press ENTER To Race Again';
  }
}

function returnToGarage() {
  gamePhase = 'lobby';
  speed = 0;
  playerRelY = 0;
  playerVelY = 0;
  boostPadTimer = 0;
  roadDistance = 0;
  playerLaneX = 0;

  hudUI.style.display = 'none';
  versusHudUI.style.display = 'none';
  rivalTagUI.style.display = 'none';
  speedometerUI.style.display = 'none';
  controlsHintUI.style.display = 'none';
  gameOverUI.style.display = 'none';
  pauseOverlayUI.style.display = 'none';
  warningUI.style.display = 'none';
  countdownUI.style.display = 'none';
  stuntBannerUI.style.display = 'none';
  speedVignetteUI.style.opacity = '0';

  rivalCar.carGroup.visible = false;
  roofGroup.visible = true;
  lobbyOverlayUI.style.display = 'block';
}

restartRaceBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  if (isMultiplayer) {
    if (mpClient.role === 'host') {
      launchHostedMultiplayerRace();
    } else {
      mpClient.send({ type: 'rematch' });
      showStuntBanner('🔄 REMATCH REQUEST SENT!', 1.5);
    }
  } else {
    startRace({
      multiplayer: false,
      seed: Math.floor(Math.random() * 900000) + 100000,
      sprintKm: 0,
      withCountdown: false,
    });
  }
});

backToGarageBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  returnToGarage();
});

pauseGarageBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  returnToGarage();
});

// ======================
// INPUT LISTENERS
// ======================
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

  // Quick number keys 1-5 select cars in Garage Lobby
  if (gamePhase === 'lobby' && document.activeElement?.tagName !== 'INPUT') {
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < CAR_ROSTER.length) {
      sound.playUIClick();
      selectCar(CAR_ROSTER[idx].id);
    }
  }

  if (e.key === 'q' || e.key === 'Q') {
    if (gamePhase === 'racing' && !isMultiplayer) {
      gamePhase = 'paused';
      pauseOverlayUI.style.display = 'block';
      sound.playUIClick();
    } else if (gamePhase === 'paused') {
      gamePhase = 'racing';
      pauseOverlayUI.style.display = 'none';
      sound.playUIClick();
    }
  }

  if (e.key === 'h' || e.key === 'H') {
    if (gamePhase === 'racing') sound.playHorn();
  }

  if (e.key === 't' || e.key === 'T') {
    if (document.activeElement?.tagName === 'INPUT') return;
    envModeIdx = (envModeIdx + 1) % ENVIRONMENT_MODES.length;
    setEnvironmentMode(envModeIdx);
    sound.playUIClick();
  }

  if (e.key === 'c' || e.key === 'C') {
    if (document.activeElement?.tagName === 'INPUT') return;
    camViewIdx = (camViewIdx + 1) % CAMERA_VIEWS.length;
    camBadgeUI.innerText = CAMERA_VIEWS[camViewIdx].name;
    sound.playUIClick();
  }

  if (e.key === 'm' || e.key === 'M') {
    if (document.activeElement?.tagName === 'INPUT') return;
    const muted = sound.toggleMute();
    soundBadgeUI.innerText = muted ? '🔇 MUTED' : '🔊 AUDIO ON';
  }

  if (e.key === 'b' || e.key === 'B') {
    if (document.activeElement?.tagName === 'INPUT') return;
    const on = toggleBloom();
    sound.playUIClick();
    showStuntBanner(on ? '✨ POST-FX BLOOM ON' : '⚡ 120Hz DIRECT RENDER', 1.2);
  }

  if (gamePhase === 'gameover' && e.key === 'Enter') {
    restartRaceBtn.click();
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  keys[e.key] = false;
});

function checkTrafficCollision(pLaneX, pRelY, traffic) {
  if (pRelY > 2.2) return false;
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
  const carMaxSpeed = selectedCar.topSpeedKMH / BASE_SPEED_KMH_UNIT;
  const carBoostMaxSpeed = selectedCar.boostMaxKMH / BASE_SPEED_KMH_UNIT;

  // ======================
  // GARAGE SHOWCASE CAMERA (PRE-GAME)
  // ======================
  if (gamePhase === 'lobby') {
    showcaseAngle += dt * 0.42;
    const f0 = getRoadFrame(0, 0);
    carGroup.position.set(f0.x, f0.y, 0);
    carGroup.rotation.set(f0.pitch, f0.yaw, -f0.bank);
    roofGroup.visible = true;

    for (const w of spinWheels) {
      w.rotation.x -= dt * 2.4;
    }

    // Showcase car sits cleanly in upper viewport completely above the lobby drawer
    const camR = 7.6;
    camera.fov += (54 - camera.fov) * 0.1 * step;
    camera.updateProjectionMatrix();
    camera.position.set(
      f0.x + Math.sin(showcaseAngle) * camR,
      f0.y + 2.75,
      Math.cos(showcaseAngle) * camR
    );
    camera.lookAt(f0.x, f0.y - 0.72, 0);

    terrainAsset.update(0);
    roadAsset.update(0, 0, 0, sound);
    guardrailAsset.update(0, 0);
    streetlightAsset.update(0, 0, 0, sound, envModeIdx >= 1);
    treeAsset.update(0, 0, 0, 0, sound);
    skyCloudAsset.update(0.05, step);
    birdAsset.update(0, 0, dt, step, envModeIdx >= 1, 0, sound);
    scenicSkyAsset.update(0, 0, dt, 0.08, step);
    helicopterAsset.update(0, 0, dt, step, envModeIdx >= 1, 0, sound);
    roadsidePropsAsset.update(0, 0, selectedCar.boostMaxKMH);
    rampAsset.update(0, 0, dt);

    for (const t of trafficCars) t.visible = false;
    sound.update({
      speed: 0,
      maxSpeed: carMaxSpeed,
      nitro: false,
      braking: false,
      steering: false,
      onGrass: false,
      isRain: envMode.isRain,
      airborne: false,
      driftIntensity: 0,
      paused: true,
      gameOver: false,
    });
    lighting.updateShadowTarget(carGroup.position.x);
    renderFrame();
    return;
  }

  // ======================
  // COUNTDOWN (MULTIPLAYER 1v1 SYNCED START)
  // ======================
  if (gamePhase === 'countdown') {
    const remSec = (countdownTimer - performance.now()) / 1000;
    const sec = Math.ceil(remSec);
    if (sec >= 1) {
      countdownUI.innerText = String(sec);
    } else {
      countdownUI.innerText = 'GO!';
    }
    if (remSec <= -0.35) {
      countdownUI.style.display = 'none';
      gamePhase = 'racing';
      raceStartTimestamp = performance.now();
      showStuntBanner(`🏁 1V1 GO! ${selectedCar.name.toUpperCase()}`, 1.4);
    }

    const f0 = getRoadFrame(roadDistance, 0);
    carGroup.position.set(f0.x + playerLaneX, f0.y - playerLaneX * f0.bank, 0);
    carGroup.rotation.set(f0.pitch, f0.yaw, -f0.bank);
    const fr = getRoadFrame(roadDistance, 0);
    rivalCar.carGroup.position.set(fr.x + rivalState.laneX, fr.y - rivalState.laneX * fr.bank, 0);
    rivalCar.carGroup.rotation.set(fr.pitch, fr.yaw, -fr.bank);

    camera.position.set(f0.x + playerLaneX, f0.y + 3.9, 10.8);
    camera.lookAt(f0.x + playerLaneX, f0.y + 1.2, -56);

    terrainAsset.update(roadDistance);
    roadAsset.update(roadDistance, 0, 0, sound);
    guardrailAsset.update(roadDistance, 0);
    streetlightAsset.update(roadDistance, 0, 0, sound, envModeIdx >= 1);
    treeAsset.update(roadDistance, 0, 0, playerLaneX, sound);
    rampAsset.update(roadDistance, 0, dt);

    lighting.updateShadowTarget(carGroup.position.x);
    renderFrame();
    return;
  }

  if (gamePhase === 'paused') {
    sound.update({
      speed,
      maxSpeed: carMaxSpeed,
      nitro: false,
      braking: false,
      steering: false,
      onGrass: false,
      isRain: envMode.isRain,
      airborne: false,
      driftIntensity: 0,
      paused: true,
      gameOver: false,
    });
    renderFrame();
    return;
  }

  if (gamePhase === 'gameover') {
    sound.update({
      speed: 0,
      maxSpeed: carMaxSpeed,
      nitro: false,
      braking: false,
      steering: false,
      onGrass: false,
      isRain: false,
      airborne: false,
      driftIntensity: 0,
      paused: false,
      gameOver: true,
    });
    if (!isMultiplayer && score > bestScore) {
      bestScore = Math.floor(score);
      bestScoreUI.innerText = 'Best : ' + bestScore;
      localStorage.setItem('highScore', bestScore);
    }
    renderFrame();
    return;
  }

  // ======================
  // RACING INPUT, ACCEL, NITRO & BOOST PAD SURGE
  // ======================
  const accelPressed = keys['ArrowUp'] || keys['w'] || keys['W'];
  const brakePressed = keys['ArrowDown'] || keys['s'] || keys['S'];
  const nitroPressed = keys['Space'] && nitroFuel > 1 && speed > 0.1;
  const shiftPressed = keys['ShiftLeft'] || keys['ShiftRight'];

  const leftPressed = keys['ArrowLeft'] || keys['a'] || keys['A'];
  const rightPressed = keys['ArrowRight'] || keys['d'] || keys['D'];
  const steerInput = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
  const steering = steerInput !== 0;

  if (boostPadTimer > 0) boostPadTimer = Math.max(0, boostPadTimer - dt);
  if (wreckRecoveryTimer > 0) wreckRecoveryTimer = Math.max(0, wreckRecoveryTimer - dt);

  const boostPadActive = boostPadTimer > 0;

  if (nitroPressed) {
    speed += nitroAcceleration * selectedCar.nitroAccelMult * step;
    nitroFuel = Math.max(0, nitroFuel - 23 * dt);
  } else if (boostPadActive) {
    speed += nitroAcceleration * selectedCar.accelRate * 1.15 * step;
  } else {
    if (accelPressed) {
      speed += turboAcceleration * selectedCar.accelRate * step;
    } else if (speed < cruiseSpeed) {
      speed += autoAcceleration * selectedCar.accelRate * step;
    } else if (speed > carMaxSpeed) {
      speed -= 0.0055 * step; // gentle coast-down from boost pad surge back to natural car top speed
    } else if (speed > cruiseSpeed) {
      speed -= 0.0022 * step;
    }
  }

  if (brakePressed && !steering) {
    speed -= brakingForce * step;
  } else if (brakePressed && steering) {
    speed -= brakingForce * 0.25 * step;
  }

  const currentCap = nitroPressed || boostPadActive ? carBoostMaxSpeed : carMaxSpeed;
  speed = Math.max(0, Math.min(currentCap, speed));
  nitroBarUI.style.width = `${nitroFuel}%`;

  tailLightMat.emissiveIntensity = brakePressed ? 5.6 : 1.7;

  // ======================
  // RAMP, SPEED BOOST PAD, NITRO CYLINDER, HAZARD & 3D JUMP PHYSICS
  // ======================
  const rampEval = rampAsset.evaluatePlayerInteraction(playerLaneX, playerRelY);
  const roadGroundY = rampEval.groundHeight;
  let airborne = playerRelY > roadGroundY + 0.09 || playerVelY > 0.1;

  if (rampEval.boostTriggered) {
    // SPEED ONLY — Boost Pad surges velocity cleanly WITHOUT modifying nitroFuel!
    boostPadTimer = 2.2;
    speed = Math.min(carBoostMaxSpeed, Math.max(speed + 0.36, carBoostMaxSpeed * 0.94));
    score += 600;
    sound.playBoostPad();
    showStuntBanner('⚡ SPEED BOOST PAD! +600', 1.4);
  }

  if (rampEval.nitroPickup) {
    // Floating animated N2O cylinders are what refill the Nitro tank!
    nitroFuel = Math.min(100, nitroFuel + 50);
    score += 350;
    sound.playNitroPickup();
    showStuntBanner('🔋 N₂O CYLINDER COLLECTED! +50% NITRO', 1.4);
    const fn = getRoadFrame(roadDistance, 0);
    for (let k = 0; k < 14; k++) {
      spawnParticle(
        fn.x + playerLaneX + (Math.random() - 0.5) * 2.0,
        fn.y + playerRelY + 1.1 + (Math.random() - 0.5) * 0.8,
        -0.5,
        k % 2 === 0 ? 0x22d3ee : 0xf97316,
        (Math.random() - 0.5) * 0.18,
        0.04 + Math.random() * 0.12,
        (Math.random() - 0.5) * 0.18,
        0.35,
        1.1,
        true,
        0.95
      );
    }
  }

  if (rampEval.hazardHit && wreckRecoveryTimer <= 0) {
    sound.playCrash();
    if (isMultiplayer && sprintGoalKm > 0) {
      // Sprint mode penalty keep 1v1 competitive rather than aborting match
      wreckRecoveryTimer = 1.6;
      speed = Math.min(speed, 0.16);
      driftAngle = 0.65;
      showStuntBanner('💥 BARRICADE IMPACT! RECOVERING...', 1.5);
    } else {
      if (isMultiplayer) {
        mpClient.send({ type: 'state', dnf: true, d: roadDistance, lx: playerLaneX, y: playerRelY, s: 0 });
        finishRace('💥 CRASHED! RIVAL WINS', `Final Distance: ${distance.toFixed(2)} km`);
      } else {
        finishRace('GAME OVER', `Score: ${Math.floor(score)}  |  Best: ${Math.max(bestScore, Math.floor(score))}`);
      }
      return;
    }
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
        showStuntBanner(`🚀 AIR TIME ${airTime.toFixed(1)}s! +${airBonus}`, 1.7);
      }
      airTime = 0;
      lastRamp = null;
    }
  } else {
    if (rampEval.onRamp) {
      playerRelY = rampEval.groundHeight;
      lastRamp = rampEval.onRamp;

      if (!rampEval.frontOnRamp && rampEval.rearOnRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        playerVelY = (isMega ? 20.5 : 12.2) * Math.max(0.48, Math.min(1.15, speed));
        airborne = true;
        airTime = 0.02;
        sound.playRampLaunch(isMega);
        showStuntBanner(isMega ? '🔥 MEGA RAMP LAUNCH!' : '⚡ LAUNCH JUMP!', 1.5);
        lastRamp = null;
      }
    } else {
      if (lastRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        playerVelY = (isMega ? 20.5 : 12.2) * Math.max(0.48, Math.min(1.15, speed));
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

  suspVelY += (-suspOffsetY * 95 - suspVelY * 14) * dt;
  suspOffsetY += suspVelY * dt;

  // ======================
  // DRIFTING & COUNTER-STEER PHYSICS
  // ======================
  const wantDrift = !airborne && speed > 0.26 && (shiftPressed || (brakePressed && steering));
  if (wantDrift && steering) {
    isDrifting = true;
    const targetSlip = -steerInput * 0.44;
    driftAngle += (targetSlip - driftAngle) * 0.14 * step;
    lateralVel += steerInput * (0.045 + speed * 0.025) * selectedCar.handling * step;
    lateralVel = Math.max(-0.5, Math.min(0.5, lateralVel));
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

  const gripSteer = steerInput * (0.25 + speed * 0.12) * selectedCar.handling * step;
  playerLaneX += isDrifting ? lateralVel * step + gripSteer * 0.55 : gripSteer;

  const driftIntensity = Math.min(1, Math.abs(driftAngle) / 0.44);
  if (isDrifting && driftIntensity > 0.25 && !airborne) {
    const mult = (1 + driftIntensity * 2).toFixed(1);
    driftPoints += speed * driftIntensity * 420 * dt;
    showStuntBanner(`🔥 DRIFTING +${Math.floor(driftPoints)} (x${mult})`, 0.25);
  }

  const targetWheelSteer = isDrifting ? -steerInput * 0.18 + driftAngle * 0.65 : -steerInput * 0.28;
  currentSteerAngle += (targetWheelSteer - currentSteerAngle) * 0.22 * step;
  for (const pivot of frontSteerPivots) {
    pivot.rotation.y = currentSteerAngle;
  }
  steeringWheelGroup.rotation.z = currentSteerAngle * 2.8;

  // Road clamping across wide 38m highway & shoulder penalty
  playerLaneX = Math.max(-ROAD_CLAMP_X, Math.min(ROAD_CLAMP_X, playerLaneX));
  const onGrass = !airborne && Math.abs(playerLaneX) > GRASS_WARN_X;
  if (onGrass) {
    grassTimer += dt;
    speed *= Math.pow(0.975, step);
    warningUI.style.display = 'block';
    if (grassTimer >= 2.2) {
      sound.playCrash();
      if (isMultiplayer && sprintGoalKm > 0) {
        grassTimer = 0;
        playerLaneX = Math.sign(playerLaneX) * 10;
        speed = Math.min(speed, 0.18);
        showStuntBanner('⚠ OFF-ROAD PENALTY!', 1.4);
      } else if (isMultiplayer) {
        mpClient.send({ type: 'state', dnf: true, d: roadDistance, lx: playerLaneX, y: playerRelY, s: 0 });
        finishRace('💥 OFF-ROAD DNF! RIVAL WINS', `Final Distance: ${distance.toFixed(2)} km`);
        return;
      } else {
        finishRace('GAME OVER', `Score: ${Math.floor(score)}  |  Best: ${Math.max(bestScore, Math.floor(score))}`);
        return;
      }
    }
  } else {
    grassTimer = 0;
    warningUI.style.display = 'none';
  }

  const worldAdvance = speed * WORLD_SPEED_MULT * step;
  roadDistance += worldAdvance;

  const f0 = getRoadFrame(roadDistance, 0);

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

  const targetSuspPitch = (nitroPressed || boostPadActive ? -0.035 : 0) + (brakePressed && !isDrifting ? 0.045 : 0);
  const targetSuspRoll = -steerInput * 0.08 - driftAngle * 0.16;
  bodySuspGroup.position.y = suspOffsetY;
  bodySuspGroup.rotation.x += (targetSuspPitch - bodySuspGroup.rotation.x) * 0.2 * step;
  bodySuspGroup.rotation.z += (targetSuspRoll - bodySuspGroup.rotation.z) * 0.2 * step;

  if (!airborne) {
    for (const w of spinWheels) {
      w.rotation.x -= worldAdvance / 0.46;
    }
  }

  // Skidmarks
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

  // Nitro / Boost Pad exhaust flames
  if (nitroPressed || boostPadActive) {
    for (const ex of [-0.74, 0.74]) {
      spawnParticle(
        carGroup.position.x + ex + (Math.random() - 0.5) * 0.06,
        carGroup.position.y + 0.4 + (Math.random() - 0.5) * 0.04,
        3.32,
        boostPadActive && !nitroPressed ? 0x00f5ff : Math.random() < 0.65 ? 0x38bdf8 : 0xfb923c,
        (Math.random() - 0.5) * 0.02,
        0.008,
        0.14 + speed * 0.16,
        0.11,
        0.82,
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
  // 3D CAMERA FOLLOW (HIGH JUMP LANDING VISION + DRIVER & BONNET)
  // ======================
  const camCfg = CAMERA_VIEWS[camViewIdx];
  const targetFov = camCfg.baseFov + (speed / carBoostMaxSpeed) * 16 + (nitroPressed || boostPadActive ? 4 : 0) + (airborne ? 5 : 0);
  camera.fov += (targetFov - camera.fov) * 0.08 * step;
  camera.updateProjectionMatrix();

  const shake = (nitroPressed || boostPadActive ? 0.035 : 0) + (onGrass ? 0.08 : 0) + (isDrifting ? 0.018 : 0);
  const shakeX = shake ? (Math.random() - 0.5) * shake : 0;
  const shakeY = shake ? (Math.random() - 0.5) * shake : 0;

  roofGroup.visible = camCfg.mode !== 'cockpit';

  // Pitch slightly downward during jumps so driver sees oncoming traffic & landing corridor cleanly
  const airLookDip = Math.min(9.5, playerRelY * 1.15);

  if (camCfg.mode === 'cockpit') {
    carGroup.updateMatrixWorld(true);
    _cockpitCamPos.set(-0.42 + shakeX * 0.25, 1.48 + shakeY * 0.25, -0.02);
    _cockpitCamLook.set(-0.42, 1.2 - airLookDip, -36);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else if (camCfg.mode === 'bonnet') {
    carGroup.updateMatrixWorld(true);
    _cockpitCamPos.set(shakeX * 0.25, 1.36 + shakeY * 0.25, -1.24);
    _cockpitCamLook.set(0, 0.96 - airLookDip, -40);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else {
    // When jumping high off a ramp, elevate & pull chase camera up above the roof
    // and look down onto the highway ahead so landing around traffic is 100% visible!
    const airCamLift = Math.min(5.2, playerRelY * 0.65);
    const airPullBack = Math.min(4.8, playerRelY * 0.45);
    const camDist = camCfg.dist + airPullBack - (nitroPressed || boostPadActive ? 0.85 : 0);

    const desiredCamX = f0.x + playerLaneX - Math.sin(f0.yaw) * camDist;
    const desiredCamY = f0.y + playerRelY + camCfg.height + airCamLift - Math.sin(f0.pitch) * camDist * 0.6;
    const desiredCamZ = Math.cos(f0.yaw) * camDist;

    camera.position.x += (desiredCamX - camera.position.x) * 0.16 * step + shakeX;
    camera.position.y += (desiredCamY - camera.position.y) * 0.22 * step + shakeY;
    camera.position.z = desiredCamZ;

    const fLook = getRoadFrame(roadDistance, -camCfg.lookAhead);
    camera.lookAt(
      fLook.x + playerLaneX * 0.55,
      fLook.y + 1.05 + playerRelY * 0.14,
      -camCfg.lookAhead
    );
  }

  speedVignetteUI.style.opacity = nitroPressed || boostPadActive ? '0.68' : (speed / carBoostMaxSpeed > 0.78 ? '0.28' : '0');

  if (stuntBannerTimer > 0) {
    stuntBannerTimer -= dt;
    if (stuntBannerTimer <= 0) {
      stuntBannerUI.style.display = 'none';
    }
  }

  // ======================
  // UPDATE ALL 3D WORLD ASSETS ON SPLINE
  // ======================
  const speedRatio = speed / carMaxSpeed;
  const isDarkOrRain = envModeIdx >= 1;
  const speedKMH = Math.floor(speed * BASE_SPEED_KMH_UNIT);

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
  // BOT TRAFFIC UPDATE (SOLO ONLY, ZERO RAMP CLIPPING!)
  // ======================
  if (!isMultiplayer) {
    const blinkPhase = Math.sin(now * 0.015) > 0;
    for (const traffic of trafficCars) {
      const trafficAdvance = traffic.userData.speed * TRAFFIC_SPEED_MULT * step;
      traffic.userData.z += worldAdvance - trafficAdvance;

      for (const w of traffic.userData.wheels) {
        w.rotation.x -= trafficAdvance / 0.45;
      }

      let shiftingDir = 0;
      const avoid = rampAsset.getClearLaneForTraffic(traffic.userData.laneX, traffic.userData.z);
      if (avoid) {
        traffic.userData.targetX = avoid.escapeX;
        const xDiff = avoid.escapeX - traffic.userData.laneX;
        if (Math.abs(xDiff) > 0.05) {
          shiftingDir = Math.sign(xDiff);
          const dodgeSpeed = avoid.inOverlapZone ? 0.65 * step : 0.26 * step;
          traffic.userData.laneX += shiftingDir * Math.min(Math.abs(xDiff), dodgeSpeed);
        }
      } else if (traffic.userData.canWeave && traffic.userData.z < -95 && traffic.userData.z > -1650) {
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
          traffic.userData.laneX += shiftingDir * Math.min(Math.abs(xDiff), 0.055 * step);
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
      const pan = Math.max(-1, Math.min(1, dx / 18));

      if (!traffic.userData.honked && Math.abs(dx) < 3.4 && dz < -6 && dz > -34 && speed > traffic.userData.speed * 0.65) {
        traffic.userData.honked = true;
        sound.playTrafficHorn(pan);
      }

      if (!traffic.userData.passed && dz > 2 && dz < 18 && Math.abs(dx) < 18) {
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
        finishRace('GAME OVER', `Score: ${Math.floor(score)}  |  Best: ${Math.max(bestScore, Math.floor(score))}`);
        return;
      }
    }
  } else {
    // ======================
    // MULTIPLAYER 1v1 SYNC & RIVAL CAR RENDERING
    // ======================
    // Dead-reckon & smooth rival roadDistance
    const rivalWorldAdvance = (rivalState.speedKMH / BASE_SPEED_KMH_UNIT) * WORLD_SPEED_MULT * dt * 60;
    rivalState.roadDistance += (rivalState.targetRoadDistance - rivalState.roadDistance) * 0.25 + rivalWorldAdvance * 0.45;
    rivalState.laneX += (rivalState.targetLaneX - rivalState.laneX) * 0.24 * step;
    rivalState.relY += (rivalState.targetRelY - rivalState.relY) * 0.24 * step;

    const rivalRelZ = roadDistance - rivalState.roadDistance; // negative when rival is ahead
    const inRenderRange = rivalRelZ < 120 && rivalRelZ > -2600;
    rivalCar.carGroup.visible = inRenderRange;

    if (inRenderRange) {
      const fr = getRoadFrame(roadDistance, rivalRelZ);
      rivalCar.carGroup.position.set(
        fr.x + rivalState.laneX,
        fr.y - rivalState.laneX * fr.bank + rivalState.relY,
        rivalRelZ
      );
      rivalCar.carGroup.rotation.y = fr.yaw + rivalState.driftAngle;
      rivalCar.carGroup.rotation.x = fr.pitch + rivalState.airPitch;
      rivalCar.carGroup.rotation.z = -fr.bank;
      rivalCar.tailLightMat.emissiveIntensity = rivalState.braking ? 5.6 : 1.7;

      for (const w of rivalCar.spinWheels) {
        w.rotation.x -= (rivalState.speedKMH / BASE_SPEED_KMH_UNIT) * WORLD_SPEED_MULT * step / 0.46;
      }
      if (rivalState.nitro) {
        for (const ex of [-0.74, 0.74]) {
          spawnParticle(
            rivalCar.carGroup.position.x + ex,
            rivalCar.carGroup.position.y + 0.4,
            rivalRelZ + 3.2,
            0xf97316,
            (Math.random() - 0.5) * 0.02,
            0.01,
            0.16,
            0.1,
            0.72,
            true,
            0.8
          );
        }
      }

      // Soft side-by-side / bumper-to-bumper competitive rub!
      if (Math.abs(rivalRelZ) < 6.0 && Math.abs(playerLaneX - rivalState.laneX) < 2.55 && Math.abs(playerRelY - rivalState.relY) < 1.8) {
        const pushDir = playerLaneX >= rivalState.laneX ? 1 : -1;
        playerLaneX = Math.max(-ROAD_CLAMP_X, Math.min(ROAD_CLAMP_X, playerLaneX + pushDir * 0.42 * step));
        sound.playLandingThud(0.45);
      }

      // Project floating rival nameplate if in front of camera
      _projVec.set(
        rivalCar.carGroup.position.x,
        rivalCar.carGroup.position.y + 2.35,
        rivalCar.carGroup.position.z
      );
      _projVec.project(camera);
      if (_projVec.z > 0 && _projVec.z < 1 && Math.abs(_projVec.x) < 0.96 && Math.abs(_projVec.y) < 0.96) {
        const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
        rivalTagUI.style.left = `${sx}px`;
        rivalTagUI.style.top = `${sy}px`;
        rivalTagUI.innerText = `${rivalState.name} · ${Math.round(rivalState.speedKMH)} km/h`;
        rivalTagUI.style.display = 'block';
      } else {
        rivalTagUI.style.display = 'none';
      }
    } else {
      rivalTagUI.style.display = 'none';
    }

    // Update 1v1 Versus HUD
    const yourKm = distance;
    const rivalKm = (rivalState.roadDistance / WORLD_SPEED_MULT) * 0.0042;
    vsYourDistUI.innerText = `${yourKm.toFixed(2)} km`;
    vsRivalDistUI.innerText = `${rivalKm.toFixed(2)} km`;

    const gapMeters = Math.round((yourKm - rivalKm) * 1000);
    if (gapMeters > 3) {
      vsGapUI.innerText = `+${gapMeters}m AHEAD`;
      vsGapUI.style.color = '#38bdf8';
    } else if (gapMeters < -3) {
      vsGapUI.innerText = `${Math.abs(gapMeters)}m BEHIND`;
      vsGapUI.style.color = '#fb923c';
    } else {
      vsGapUI.innerText = 'NECK & NECK';
      vsGapUI.style.color = '#f8fafc';
    }

    if (sprintGoalKm > 0) {
      vsMarkerYouUI.style.left = `${Math.min(100, (yourKm / sprintGoalKm) * 100)}%`;
      vsMarkerRivalUI.style.left = `${Math.min(100, (rivalKm / sprintGoalKm) * 100)}%`;

      if (yourKm >= sprintGoalKm) {
        const finishTime = (performance.now() - raceStartTimestamp) / 1000;
        mpClient.send({
          type: 'state',
          fin: true,
          ft: finishTime,
          d: roadDistance,
          lx: playerLaneX,
          y: playerRelY,
          s: speedKMH,
        });
        finishRace('🏆 VICTORY!', `You won the ${sprintGoalKm} km 1v1 Sprint in ${finishTime.toFixed(1)}s!`);
        return;
      }
    } else {
      const leadOffset = Math.max(-40, Math.min(40, (yourKm - rivalKm) * 120));
      vsMarkerYouUI.style.left = `${50 + leadOffset}%`;
      vsMarkerRivalUI.style.left = `${50 - leadOffset}%`;
    }

    mpClient.sendRaceState(now, {
      d: roadDistance,
      lx: playerLaneX,
      y: playerRelY,
      s: speedKMH,
      da: driftAngle,
      st: currentSteerAngle,
      n: nitroPressed || boostPadActive,
      br: brakePressed,
      p: airPitch,
    });
  }

  sound.update({
    speed,
    maxSpeed: carMaxSpeed,
    nitro: nitroPressed || boostPadActive,
    braking: brakePressed,
    steering,
    onGrass,
    isRain: envMode.isRain,
    airborne,
    driftIntensity: isDrifting ? driftIntensity : 0,
    paused: false,
    gameOver: false,
  });

  // Update Distance, Score, Gear & Speedometer (needle scales cleanly up to selectedCar.boostMaxKMH!)
  distance += speed * 0.0042 * step;
  score += speed * (nitroPressed || boostPadActive ? 12 : 6.5) * step;
  if (!isMultiplayer && score > bestScore) {
    bestScore = Math.floor(score);
    bestScoreUI.innerText = 'Best : ' + bestScore;
  }

  const gear =
    speedKMH < 45
      ? '1'
      : speedKMH < 95
        ? '2'
        : speedKMH < 155
          ? '3'
          : speedKMH < 225
            ? '4'
            : speedKMH < 295
              ? '5'
              : nitroPressed || boostPadActive
                ? 'B+'
                : '6';

  speedUI.innerText = `Speed : ${speedKMH} km/h`;
  speedValueUI.innerText = speedKMH;
  gearBadgeUI.innerText = gear;
  distanceUI.innerText = `Distance : ${distance.toFixed(1)} km`;
  scoreUI.innerText = `Score : ${Math.floor(score)}`;

  const angle = -120 + (speedKMH / selectedCar.boostMaxKMH) * 240;
  needle.style.transform = `translateX(-50%) rotate(${Math.min(120, angle)}deg)`;

  lighting.updateShadowTarget(carGroup.position.x);

  renderFrame();
}

window.addEventListener('resize', resize);

animate();
