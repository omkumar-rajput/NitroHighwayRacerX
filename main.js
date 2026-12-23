import * as THREE from 'three';

import { createRenderPipeline } from './src/core/renderer.js';
import { registerAssetServiceWorker } from './src/core/assetLoader.js';
import {
  downloadHdPack,
  verifyHdPack,
  deleteHdPack,
  getPackStatus,
  getStorageInfo,
  isHdPackInstalled,
  isHdPreset,
  isHdPackActiveForPreset,
} from './src/cdn/hdPackManager.js';
import { createHdRuntimeLoader } from './src/cdn/hdRuntimeLoader.js';
import { createHdWorldController } from './src/cdn/hdWorldController.js';
import {
  formatAssetProofText,
  getAssetProofSnapshot,
  setAssetProofMode,
  setAssetProofVram,
} from './src/core/assetProof.js';
registerAssetServiceWorker();
import { createLightingSystem, ENVIRONMENT_MODES } from './src/core/lighting.js';
import { GRAPHICS_PRESETS, detectRecommendedQuality } from './src/config/graphics.js';
import { SoundEngine } from './src/core/audio.js';
import {
  getRoadFrame,
  getRoadFrameInto,
  getHighwayBiomeAtDistance,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
  getActiveTrack,
} from './src/core/roadSpline.js';
import { MultiplayerClient, computeStartDelayMs } from './src/core/multiplayer.js';
import { createFixedStepClock, FIXED_STEP_SEC } from './src/core/fixedStep.js';
import { sortStandings } from './src/core/standings.js';
import { createTouchControls } from './src/game/input.js';
import { resolveMenuScreen, modeCardAction } from './src/game/menuNav.js';
import { drawMinimap as drawMinimapRadar } from './src/game/minimap.js';
import {
  launchVelocity,
  gravityScale,
  flightForwardRef,
  flightPitchTarget,
  rampLoadProgress,
  suspensionRebound,
  landingDustCount,
  TAKEOFF_DUST_COUNT,
} from './src/game/rampFeel.js';
import {
  pickRandomRoadX,
  isSafeSpawn as isSafeSpawnInFleet,
  resetTrafficPosition as resetTrafficPositionInFleet,
  checkTrafficCollision,
} from './src/game/traffic.js';
import {
  CAR_ROSTER,
  getCarById,
  ROAD_CLAMP_X,
  GRASS_WARN_X,
  BASE_SPEED_KMH_UNIT,
} from './src/config/cars.js';
import { ENDLESS_HIGHWAY } from './src/config/tracks.js';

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
import { createRiverAsset } from './src/assets/riverAsset.js';
import { createGuardrailAsset } from './src/assets/guardrailAsset.js';
import { createStreetlightAsset } from './src/assets/streetlightAsset.js';
import { createTreeAsset } from './src/assets/treeAsset.js';
import { createSkyCloudAsset } from './src/assets/skyCloudAsset.js';
import { createWeatherAsset } from './src/assets/weatherAsset.js';
import { createBirdAsset } from './src/assets/birdAsset.js';
import { createScenicSkyAsset } from './src/assets/scenicSkyAsset.js';
import { createHelicopterAsset } from './src/assets/helicopterAsset.js';
import { createRoadsidePropsAsset } from './src/assets/roadsidePropsAsset.js';
import { createMountainDecorAsset } from './src/assets/mountainDecorAsset.js';
import { createRampAsset } from './src/assets/rampAsset.js';
import { createRiderAsset } from './src/assets/riderAsset.js';
import { createPlayerSupercarAsset } from './src/assets/playerSupercarAsset.js';
import { createTrafficVehicle } from './src/assets/trafficAssets.js';
import { createLobbyShowroomAsset, LOBBY_THEMES, getSavedLobbyTheme } from './src/assets/lobbyShowroomAsset.js';
import { createLobbyCameraRig } from './src/game/lobbyCameraRig.js';
import { createLobbyTurntable } from './src/game/lobbyTurntable.js';
import { createLobbyAudio } from './src/game/lobbyAudio.js';

// ======================
// SCENE, CAMERA & RENDER PIPELINE
// ======================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x6fa8dc, 0.00056);
// Step 5a: dark-garage menu background (applied per-frame while in the lobby).
const GARAGE_BG_COLOR = new THREE.Color(0x04060a);

const camera = new THREE.PerspectiveCamera(
  72,
  window.innerWidth / window.innerHeight,
  0.35,
  4500
);
camera.position.set(0, 3.9, 10.8);

const {
  renderer,
  bloomPass,
  applyQualityPreset,
  getActivePreset,
  setDynamicEffects,
  reportFrameTime,
  renderFrame,
  getRendererStats,
  getAdaptiveScale,
  toggleBloom,
  resize,
} = createRenderPipeline(scene, camera, {
  // Governor-driven tier change (AUTO mode load-shedding only): keep the
  // lighting/far-plane in sync and mark the badge as auto-adjusted. This
  // never fires for a manual preset choice, and the governor never
  // touches a manual player's preset at all.
  onGovernorPreset: (preset) => {
    lighting.updateQuality(preset);
    lobbyShowroom.updateQuality(preset);
    syncHdTier(preset);
    camera.far = (preset.drawDistance || 2400) + 1200;
    camera.updateProjectionMatrix();
    qualityBadgeUI.innerText = `⚙ ${preset.label} · AUTO`;
    showCoolModeToast(`Cool Mode adjusted quality to ${preset.label} to stay smooth`);
  },
});

function showCoolModeToast(msg, icon = '❄') {
  let el = document.getElementById('coolModeToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'coolModeToast';
    document.body.appendChild(el);
  }
  el.textContent = `${icon} ${msg}`;
  el.style.display = 'block';
  clearTimeout(showCoolModeToast._t);
  showCoolModeToast._t = setTimeout(() => { el.style.display = 'none'; }, 5200);
}

const lighting = createLightingSystem(scene, renderer, camera);
const hdLoader = createHdRuntimeLoader(renderer);
let hdWorld = null; // Wired in Stage 3B/3C

function syncHdTier(preset) {
  const wantHd = isHdPackActiveForPreset(preset.id);
  if (wantHd) {
    lighting.enableCSM(true, preset);
    if (hdWorld) {
      hdWorld.activate(preset).catch((e) => console.warn('[HD World] activate error', e));
    } else {
      hdLoader.activate(preset.id).catch(() => {});
    }
  } else {
    if (hdWorld) hdWorld.deactivate(preset.id);
    else hdLoader.deactivate(preset.id);
    lighting.enableCSM(false, preset);
    setAssetProofMode({ hdActive: false, presetId: preset.id, baseUrl: './assets' });
  }
}
const lobbyShowroom = createLobbyShowroomAsset(scene, renderer);
const lobbyCameraRig = createLobbyCameraRig(camera);
lobbyCameraRig.attachInput(window);
const lobbyTurntable = createLobbyTurntable();
lobbyTurntable.setAutoShowcase(false, (nextAngle) => {
  lobbyCameraRig.setGaragePreset(nextAngle);
  document.querySelectorAll('#garageCamRow .cam-pill-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.camPreset === nextAngle);
  });
});
const lobbyAudio = createLobbyAudio();
const sound = new SoundEngine(camera);

function applyLobbyTheme(themeId) {
  const t = lobbyShowroom.applyTheme(themeId);
  lighting.applyLobbyHdr(t.hdrUrl, themeId === 'day' ? 1.15 : themeId === 'night' ? 1.25 : 1.18);
  document.querySelectorAll('#lobbyThemeSwitch .lobby-theme-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lobbyTheme === t.id);
  });
}

// ======================
// DOM ELEMENTS
// ======================
const hudUI = document.getElementById('hud');
const minimapCardUI = document.getElementById('minimapCard');
const minimapTrackNameUI = document.getElementById('minimapTrackName');
const lapBadgeUI = document.getElementById('lapBadge');
const minimapCanvas = document.getElementById('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');

const speedometerUI = document.getElementById('speedometer');
const controlsHintUI = document.getElementById('controlsHint');
const speedUI = document.getElementById('speed');
const distanceUI = document.getElementById('distance');
const scoreUI = document.getElementById('score');
const bestScoreUI = document.getElementById('bestScore');
const fpsUI = document.getElementById('fps');
const needle = document.getElementById('needle');
const rpmArcEl = document.getElementById('rpmArc');
const nitroArcEl = document.getElementById('nitroArc');
const dialTicksEl = document.getElementById('dialTicks');
const rewardToastStackUI = document.getElementById('rewardToastStack');
const speedValueUI = document.getElementById('speedValue');
const gearBadgeUI = document.getElementById('gearBadge');
const carMiniLabelUI = document.getElementById('carMiniLabel');
const nitroBarUI = document.getElementById('nitroBar');
const timeBadgeUI = document.getElementById('timeBadge');
const camBadgeUI = document.getElementById('camBadge');
const qualityBadgeUI = document.getElementById('qualityBadge');
const qualityBtns = document.querySelectorAll('.quality-btn');
const koBadgeUI = document.getElementById('koBadge');
const soundBadgeUI = document.getElementById('soundBadge');
const fullscreenBadgeUI = document.getElementById('fullscreenBadge');
const speedVignetteUI = document.getElementById('speedVignette');
const crashFlashUI = document.getElementById('crashFlash');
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
const pauseResumeBtn = document.getElementById('pauseResumeBtn');
const pauseGarageBtn = document.getElementById('pauseGarageBtn');
const pauseMobileBtn = document.getElementById('pauseMobileBtn');
const hornMobileBtn = document.getElementById('hornMobileBtn');
const mobileControlsUI = document.getElementById('mobileControls');
const mobileTopHudUI = document.getElementById('mobileTopHud');
const mobilePauseIcon = document.getElementById('mobilePauseIcon');
const mobileSkyIcon = document.getElementById('mobileSkyIcon');
const mobileFsIcon = document.getElementById('mobileFsIcon');
const mobileCamIcon = document.getElementById('mobileCamIcon');
const mobileHornIcon = document.getElementById('mobileHornIcon');
const mobileSoundIcon = document.getElementById('mobileSoundIcon');
const mobileSpeedValUI = document.getElementById('mobileSpeedVal');
const mobileNitroArcUI = document.getElementById('mobileNitroArc');
const mobileMetaLineUI = document.getElementById('mobileMetaLine');
const rotateOverlayUI = document.getElementById('rotateOverlay');
const rotateDismissBtn = document.getElementById('rotateDismissBtn');
const btnSteerLeft = document.getElementById('btnSteerLeft');
const btnSteerRight = document.getElementById('btnSteerRight');
const btnBrake = document.getElementById('btnBrake');
const btnGas = document.getElementById('btnGas');
const btnNitro = document.getElementById('btnNitro');
const btnDrift = document.getElementById('btnDrift');
const btnSlam = document.getElementById('btnSlam');
const podiumSectionUI = document.getElementById('podiumSection');
const winnerSpotlightUI = document.getElementById('winnerSpotlight');
const podiumRowsUI = document.getElementById('podiumRows');
const podiumInspectorUI = document.getElementById('podiumInspector');
const reactBtns = document.querySelectorAll('.react-btn');

// Populate crisp radial SVG ticks around speedometer dial
if (dialTicksEl) {
  let tickMarkup = '';
  for (let i = 0; i <= 24; i++) {
    const deg = -130 + (i / 24) * 260;
    const rad = ((deg - 90) * Math.PI) / 180;
    const major = i % 3 === 0;
    const rOut = 97;
    const rIn = major ? 85 : 91;
    const x1 = (110 + Math.cos(rad) * rIn).toFixed(1);
    const y1 = (110 + Math.sin(rad) * rIn).toFixed(1);
    const x2 = (110 + Math.cos(rad) * rOut).toFixed(1);
    const y2 = (110 + Math.sin(rad) * rOut).toFixed(1);
    const col = i >= 21 ? 'rgba(239,68,68,0.85)' : major ? 'rgba(226,232,240,0.72)' : 'rgba(148,163,184,0.4)';
    tickMarkup += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${major ? 2 : 1.1}" stroke-linecap="round"/>`;
  }
  dialTicksEl.innerHTML = tickMarkup;
}

// Garage & Side Docks
const lobbyOverlayUI = document.getElementById('lobbyOverlay');
// Step 5a — menu screens (hub / garage / trophies / leaderboard / settings)
const menuScreenEls = {
  hub: document.getElementById('screenHub'),
  garage: document.getElementById('screenGarage'),
  trophies: document.getElementById('screenTrophies'),
  leaderboard: document.getElementById('screenLeaderboard'),
  settings: document.getElementById('screenSettings'),
};
const navBtns = document.querySelectorAll('#mainNav .nav-btn');
const modeCardBtns = document.querySelectorAll('#modeCards .mode-card');
const profileNameUI = document.getElementById('profileName');
const profileBestUI = document.getElementById('profileBest');
const profileBestValUI = document.getElementById('profileBestVal');
const profileCarNameUI = document.getElementById('profileCarName');
let currentMenuScreen = 'hub';

function showMenuScreen(target) {
  currentMenuScreen = resolveMenuScreen(currentMenuScreen, target);
  for (const [id, el] of Object.entries(menuScreenEls)) {
    if (el) el.style.display = id === currentMenuScreen ? 'block' : 'none';
  }
  navBtns.forEach((b) => b.classList.toggle('active', b.dataset.screen === currentMenuScreen));
  if (typeof lobbyShowroom !== 'undefined' && lobbyShowroom) {
    lobbyShowroom.setLedWallMode(currentMenuScreen === 'leaderboard' ? 'leaderboard' : 'reel');
  }
  if (typeof lobbyCameraRig !== 'undefined' && lobbyCameraRig) {
    lobbyCameraRig.setScreen(currentMenuScreen);
  }
  if (typeof lobbyAudio !== 'undefined' && lobbyAudio) {
    lobbyAudio.playSwipe();
  }
  if (currentMenuScreen === 'leaderboard') {
    refreshLiveLeaderboardPanel();
  }
  refreshProfileStrip();
}

function refreshProfileStrip() {
  if (profileNameUI) profileNameUI.innerText = getLocalName();
  // Best score is shown only when a real stored value exists — never invented.
  const stored = Number(localStorage.getItem('highScore')) || 0;
  if (profileBestUI && profileBestValUI) {
    profileBestUI.style.display = stored > 0 ? 'inline-flex' : 'none';
    profileBestValUI.innerText = stored;
  }
  if (profileCarNameUI) profileCarNameUI.innerText = selectedCar.name;
  const heroSub = document.getElementById('heroStartSub');
  if (heroSub) heroSub.innerText = `${selectedCar.name} · Endless`;
  const trophyEl = document.getElementById('profileTrophyCount');
  if (trophyEl) {
    const unlocked = Math.min(12, Math.floor(stored / 10000));
    trophyEl.innerText = `${unlocked} / 12`;
  }
  const rankEl = document.getElementById('profileRank');
  const xpFillEl = document.getElementById('profileXpFill');
  if (rankEl && xpFillEl) {
    const lvl = Math.max(1, 1 + Math.floor(stored / 15000));
    const title = lvl >= 10 ? 'LEGEND' : lvl >= 6 ? 'PRO' : lvl >= 3 ? 'STREET' : 'ROOKIE';
    rankEl.innerText = `LVL ${lvl} · ${title}`;
    xpFillEl.style.width = `${Math.max(14, Math.min(100, ((stored % 15000) / 15000) * 100))}%`;
  }
}

let lbPanelFetched = false;
function refreshLiveLeaderboardPanel() {
  const container = document.getElementById('liveLeaderboardBody');
  if (!container || lbPanelFetched) return;
  lbPanelFetched = true;
  fetch('https://nitro-highway-leaderboard.omkumarr85.workers.dev/api/scores?limit=8&carId=all')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const entries = (data && Array.isArray(data.entries)) ? data.entries : [];
      if (entries.length === 0) {
        const localBest = Number(localStorage.getItem('highScore')) || 0;
        container.innerHTML = localBest > 0
          ? `<div class="aaa-lb-row"><strong>#1</strong><span>${getLocalName()} (Local Best)</span><strong>${localBest.toLocaleString()}</strong></div><p class="shell-note">Global board is live and ready — finish a run to post the first world record!</p>`
          : '<p class="shell-note">Global board is live and ready — finish a run to claim #1!</p>';
        return;
      }
      container.innerHTML = entries.map((e, i) => `
        <div class="aaa-lb-row">
          <strong>#${i + 1}</strong>
          <span>${String(e.name || e.playerName || 'RACER').replace(/[<>&]/g, '')}</span>
          <strong>${Number(e.score || 0).toLocaleString()}</strong>
        </div>
      `).join('');
    })
    .catch(() => {
      lbPanelFetched = false;
      container.innerHTML = '<p class="shell-note">Offline — showing local best only.</p>';
    });
}

navBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    sound.playUIClick();
    showMenuScreen(btn.dataset.screen);
  });
});

modeCardBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    const action = modeCardAction(btn.dataset.mode);
    if (action.type === 'start-solo') {
      // Endless = the existing solo race, via the exact existing start flow.
      startSoloBtn.click();
    } else if (action.type === 'open-multiplayer') {
      sound.playUIClick();
      setLobbyTab('multi');
      showMenuScreen('garage');
    } else if (action.type === 'coming-soon') {
      sound.playUIClick();
      showStuntBanner(`🚧 ${btn.querySelector('.mode-card-title')?.innerText || 'Mode'} — COMING IN STEP ${action.step.toUpperCase()}`, 1.6);
    }
  });
});
const tabSoloBtn = document.getElementById('tabSolo');
const tabMultiBtn = document.getElementById('tabMulti');
const soloPanelUI = document.getElementById('soloPanel');
const multiPanelUI = document.getElementById('multiPanel');
const soloMapDescUI = document.getElementById('soloMapDesc');
const carListUI = document.getElementById('carList');
const riderCharBtns = document.querySelectorAll('#riderCharRow .gender-btn');
const specCarNameUI = document.getElementById('specCarName');
const specCarClassUI = document.getElementById('specCarClass');
const specBoostMaxUI = document.getElementById('specBoostMax');
const specEngineSoundUI = document.getElementById('specEngineSound');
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
const mpHostBtn = document.getElementById('mpHostBtn');
const mpHostCodeWrap = document.getElementById('mpHostCodeWrap');
const mpHostCodeUI = document.getElementById('mpHostCode');
const mpCopyLinkBtn = document.getElementById('mpCopyLinkBtn');
const mpJoinInput = document.getElementById('mpJoinInput');
const mpJoinBtn = document.getElementById('mpJoinBtn');
const mpStatusUI = document.getElementById('mpStatus');
const mpPlayerCountBadgeUI = document.getElementById('mpPlayerCountBadge');
const mpRosterListUI = document.getElementById('mpRosterList');
const startMultiBtn = document.getElementById('startMultiBtn');
const customDistWrapUI = document.getElementById('customDistWrap');
const mpCustomKmInput = document.getElementById('mpCustomKmInput');
const distTabBtns = document.querySelectorAll('.dist-tab');
const mpOptRespawn = document.getElementById('mpOptRespawn');
const mpOptTraffic = document.getElementById('mpOptTraffic');
const mpOptCombat = document.getElementById('mpOptCombat');
const mpOptNitro = document.getElementById('mpOptNitro');
const mpOptSky = document.getElementById('mpOptSky');

// Versus HUD
const versusHudUI = document.getElementById('versusHud');
const vsModeTitleUI = document.getElementById('vsModeTitle');
const vsPositionBadgeUI = document.getElementById('vsPositionBadge');
const stopMatchBtn = document.getElementById('stopMatchBtn');
const vsStandingsListUI = document.getElementById('vsStandingsList');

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

const outdoorStartIdx = scene.children.length;
const terrainAsset = createTerrainAsset(scene, terrainPBR);
const roadAsset = createRoadAsset(scene, asphaltPBR, concretePBR);
const riverAsset = createRiverAsset(scene, concretePBR);
const guardrailAsset = createGuardrailAsset(scene);
const streetlightAsset = createStreetlightAsset(scene, concretePBR);
const treeAsset = createTreeAsset(scene, barkPBR);
const skyCloudAsset = createSkyCloudAsset(scene, cloudTexture);
const weatherAsset = createWeatherAsset(scene);
const birdAsset = createBirdAsset(scene);
const scenicSkyAsset = createScenicSkyAsset(scene);
const helicopterAsset = createHelicopterAsset(scene, null);
const roadsidePropsAsset = createRoadsidePropsAsset(scene);
const mountainDecorAsset = createMountainDecorAsset(scene, glowTexture);
const rampAsset = createRampAsset(scene);
const riderStartIdx = scene.children.length;
const riderAsset = createRiderAsset(scene);
const riderSceneObjects = new Set(scene.children.slice(riderStartIdx));
const hiddenByLobby = new Set();

function setOutdoorWorldVisible(vis) {
  if (hdWorld) hdWorld.setLobbyMode(!vis);
  if (!vis) {
    // Hide every outdoor world child added synchronously or asynchronously
    // (e.g. instanced trees/rocks loaded via GLTFLoader after init).
    for (let i = outdoorStartIdx; i < scene.children.length; i++) {
      const obj = scene.children[i];
      if (obj === lobbyShowroom.root || obj === carGroup || riderSceneObjects.has(obj) || (hdWorld && obj === hdWorld.root)) continue;
      let isRemote = false;
      for (const r of remoteRacers.values()) {
        if (r.carAsset.carGroup === obj) {
          isRemote = true;
          break;
        }
      }
      if (isRemote) continue;
      if (obj.visible) {
        obj.visible = false;
        hiddenByLobby.add(obj);
      }
    }
    for (let i = 0; i < skidPool.length; i++) {
      if (skidPool[i].mesh.visible) {
        skidPool[i].mesh.visible = false;
      }
    }
  } else if (hiddenByLobby.size > 0) {
    for (const obj of hiddenByLobby) {
      if (obj.userData?.neverShow) continue;
      obj.visible = true;
    }
    hiddenByLobby.clear();
  }
}

let selectedCar = CAR_ROSTER[3];
let selectedTrack = ENDLESS_HIGHWAY;
let riderGender = 'male';

const playerCar = createPlayerSupercarAsset(null, carbonPBR, glowTexture, selectedCar, false);
const {
  carGroup,
  bodySuspGroup,
  roofGroup,
  steeringWheelGroup,
  seatedDriverGroup,
  spinWheels,
  frontSteerPivots,
  tailLightMat,
  headSpotLights,
} = playerCar;
carGroup.rotation.order = 'YXZ';
scene.add(carGroup);

// Dynamic Multi-Friend Remote Racers Map<playerId, { carAsset, tagEl, state }>
const remoteRacers = new Map();
const RIVAL_COLORS = ['#fb923c', '#34d399', '#f472b6', '#a78bfa', '#facc15', '#f87171', '#2dd4bf'];

function getOrCreateRemoteRacer(playerId, info) {
  let entry = remoteRacers.get(playerId);
  const cfg = getCarById(info?.carId || 'apex-rs');
  if (!entry) {
    const carAsset = createPlayerSupercarAsset(null, carbonPBR, glowTexture, cfg, true);
    carAsset.carGroup.rotation.order = 'YXZ';
    carAsset.carGroup.visible = false;
    scene.add(carAsset.carGroup);

    const badgeColor = RIVAL_COLORS[remoteRacers.size % RIVAL_COLORS.length];
    carAsset.setPlateName(info?.name || 'Friend', badgeColor);

    entry = {
      id: playerId,
      name: info?.name || 'Friend',
      carId: cfg.id,
      gender: info?.gender === 'female' ? 'female' : 'male',
      dotColor: badgeColor,
      carAsset,
      state: {
        roadDistance: 0,
        targetRoadDistance: 0,
        laneX: 0,
        targetLaneX: 0,
        relY: 0,
        targetRelY: 0,
        speedKMH: 0,
        driftAngle: 0,
        airPitch: 0,
        nitro: false,
        braking: false,
        blinking: false,
        finished: false,
        dnf: false,
        finishTime: 0,
      },
    };
    remoteRacers.set(playerId, entry);
  } else {
    if (info?.name) {
      entry.name = info.name;
      entry.carAsset.setPlateName(entry.name, entry.dotColor);
    }
    if (info?.gender) {
      entry.gender = info.gender === 'female' ? 'female' : 'male';
    }
    if (info?.carId && entry.carId !== info.carId) {
      entry.carId = info.carId;
      entry.carAsset.applyCarConfig(cfg);
    }
  }
  return entry;
}

function clearRemoteRacerTagsAndHide() {
  for (const r of remoteRacers.values()) {
    r.carAsset.carGroup.visible = false;
  }
}

// ======================
// DENSE RANDOMIZED 3D TRAFFIC FLEET (44 VEHICLES IN SOLO, ZERO IN MULTIPLAYER)
// ======================
const TRAFFIC_COUNT = 44;
// Solo traffic beyond this distance (metres ahead) runs its lane-decision AI
// (ramp-dodge query + weaving) on a staggered 1-in-4 frame cadence instead of
// every frame — see the traffic loop. Cars closer than this are untouched.
const FAR_AI_DIST = 450;
const trafficCars = [];

// Spawn placement + collision logic lives in src/game/traffic.js
// (pickRandomRoadX and checkTrafficCollision are imported directly);
// these thin bindings inject the live fleet + ramp-asset dependencies.
function isSafeSpawn(candidateX, candidateZ) {
  return isSafeSpawnInFleet(
    candidateX,
    candidateZ,
    trafficCars,
    (x, z) => rampAsset.isBlockedForTrafficSpawn(x, z)
  );
}

function resetTrafficPosition(car, minDist, maxDist, playerLaneX = 0, forceNearPlayer = false) {
  return resetTrafficPositionInFleet(
    car,
    minDist,
    maxDist,
    trafficCars,
    (x, z) => rampAsset.isBlockedForTrafficSpawn(x, z),
    playerLaneX,
    forceNearPlayer
  );
}

for (let i = 0; i < TRAFFIC_COUNT; i++) {
  const t = createTrafficVehicle(null);
  const forceTargetX = i === 0 ? 0 : i === 2 ? -9.5 : i === 4 ? 9.5 : i === 6 ? -4.5 : i === 7 ? 4.5 : 0;
  const force = i === 0 || i === 2 || i === 4 || i === 6 || i === 7;
  resetTrafficPosition(t, 190 + i * 62, 240 + i * 65, forceTargetX, force);
  scene.add(t);
  trafficCars.push(t);
}

hdWorld = createHdWorldController({
  scene,
  hdLoader,
  lighting,
  roadAsset,
  terrainAsset,
  treeAsset,
  trafficCars,
  playerCar,
  sound,
  getEnvModeIdx: () => envModeIdx,
  getEnvMode: () => ENVIRONMENT_MODES[envModeIdx],
});
window.__NITRO_HD_WORLD__ = () => hdWorld?.getStatus?.() || null;

// ======================
// ZERO-GC PARTICLE & DRIFT SKIDMARK POOLS
// ======================
const PARTICLE_POOL_SIZE = 240;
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

function updateParticles(dt, step) {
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
}

// Soft dust billows (ramp takeoff puffs + landing bursts) drawn from the
// same zero-GC particle pool: tan, non-additive sprites that expand as
// they fade via updateParticles' per-frame scale growth.
const DUST_COLORS = [0xd6c29a, 0xc2ab84, 0xbfae94];
function spawnDustBurst(x, y, z, count, strength) {
  for (let k = 0; k < count; k++) {
    spawnParticle(
      x + (Math.random() - 0.5) * (1.6 + strength * 0.1),
      y + Math.random() * 0.35,
      z + (Math.random() - 0.5) * 0.8,
      DUST_COLORS[k % DUST_COLORS.length],
      (Math.random() - 0.5) * (0.1 + strength * 0.004),
      0.03 + Math.random() * (0.05 + strength * 0.002),
      0.04 + Math.random() * 0.06,
      0.55 + Math.random() * 0.5,
      1.3 + Math.random() * 1.4 + strength * 0.04,
      false,
      0.45
    );
  }
}

// Preallocated scratch for ramp-launch results (launches are rare, but
// the frame loop stays allocation-free on principle).
const launchScratch = { velY: 0, forwardRef: 0, rebound: 0 };
function computeRampLaunch(ramp, slopeAngle, exitSpeed, exitHeight) {
  launchScratch.velY = launchVelocity(ramp.kind, slopeAngle, exitSpeed);
  launchScratch.forwardRef = flightForwardRef(launchScratch.velY, slopeAngle);
  launchScratch.rebound = suspensionRebound(rampLoadProgress(exitHeight, ramp.height));
  return launchScratch;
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
// ENVIRONMENT & CAMERA MODES
// ======================
let envModeIdx = 0;
const THEME_ICONS = ['☀', '🌅', '☁', '⛈', '🌙', '❄'];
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
  if (mobileSkyIcon) mobileSkyIcon.innerText = THEME_ICONS[idx] || '☀';
  if (hdWorld?.isActive()) hdWorld.onEnvironmentChanged(idx);
}

function cycleEnvironmentMode() {
  if (isMultiplayer && gamePhase === 'racing' && activeMpSettings.skyMode !== 'free') return;
  envModeIdx = (envModeIdx + 1) % ENVIRONMENT_MODES.length;
  setEnvironmentMode(envModeIdx);
  sound.playUIClick();
  if (gamePhase === 'racing') {
    showStuntBanner(ENVIRONMENT_MODES[envModeIdx].name, 1.3);
  }
}

const QUALITY_ORDER = ['COOL', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA', 'EXTREME', 'ULTRA_4K'];
function setQualityPreset(levelKey, userSelected = false) {
  const preset = applyQualityPreset(levelKey, { userSelected });
  lighting.updateQuality(preset);
  lobbyShowroom.updateQuality(preset);
  syncHdTier(preset);
  if (userSelected && isHdPreset(preset.id) && !isHdPackInstalled()) {
    showCoolModeToast(
      'Download Real-World HD Pack (1.92 GB) in Settings > Downloads to unlock full real-world Forza/Asphalt graphics for EXTREME & 4K NATIVE.',
      '⬇'
    );
  } else if (userSelected && preset.heatWarning) {
    showCoolModeToast('4K NATIVE uses 2x Retina DPR & 4096 CSM — may warm MacBooks. Switch to COOL or HIGH anytime.', '🔥');
  } else if (userSelected && preset.id === 'COOL') {
    const sel = document.getElementById('fpsCapSelect');
    if (sel) { sel.value = '45'; }
    userFpsCap = 45;
    frameCapMs = 1000 / 47;
    showCoolModeToast('Cool Mode enabled: 45 FPS cap · 0.8x scale · reduced shadows', '❄');
  }
  camera.far = (preset.drawDistance || 2400) + 1200;
  camera.updateProjectionMatrix();
  qualityBadgeUI.innerText = `⚙ ${preset.label}`;
  qualityBtns.forEach((b) => b.classList.toggle('active', b.dataset.quality === preset.id));
  setEnvironmentMode(envModeIdx);
  return preset;
}

setQualityPreset(detectRecommendedQuality(renderer));
applyLobbyTheme(getSavedLobbyTheme());

document.querySelectorAll('#lobbyThemeSwitch .lobby-theme-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    lobbyAudio.startAmbientLoop();
    sound.playUIClick();
    applyLobbyTheme(btn.dataset.lobbyTheme);
  });
});

// Stage 4 & 5: AAA Lobby UI, Store/Missions Preview, Garage Camera Pills, Audio & Reduce Motion
const aaaModalBackdrop = document.getElementById('aaaModalBackdrop');
const aaaModalTitle = document.getElementById('aaaModalTitle');
const aaaModalBody = document.getElementById('aaaModalBody');
const aaaModalClose = document.getElementById('aaaModalClose');
function openAaaModal(title, html) {
  if (!aaaModalBackdrop) return;
  aaaModalTitle.innerText = title;
  aaaModalBody.innerHTML = html;
  aaaModalBackdrop.style.display = 'grid';
}
if (aaaModalClose) aaaModalClose.addEventListener('click', () => { aaaModalBackdrop.style.display = 'none'; });
if (aaaModalBackdrop) aaaModalBackdrop.addEventListener('click', (e) => {
  if (e.target === aaaModalBackdrop) aaaModalBackdrop.style.display = 'none';
});

const openShopModal = () => openAaaModal('Garage Store (Preview)', `
  <div class="aaa-store-item"><span>🎨 Chrome Wrap Pack</span><strong>12,000 Credits</strong></div>
  <div class="aaa-store-item"><span>🔥 Orange Nitro Flames</span><strong>8,500 Credits</strong></div>
  <div class="aaa-store-item"><span>⚡ 500 Nitro Tokens</span><strong>Earn via Races</strong></div>
  <p class="shell-note">Fictional in-game currency only — no real payments.</p>
`);
const openMissionsModal = () => openAaaModal('Daily Missions', `
  <div class="aaa-store-item"><span>🏁 Drive 5 km in Endless</span><strong>+1,500 Credits</strong></div>
  <div class="aaa-store-item"><span>🛫 Hit 3 Highway Ramps</span><strong>+25 Tokens</strong></div>
  <div class="aaa-store-item"><span>🔥 Use Full Nitro Boost</span><strong>+1,000 Credits</strong></div>
`);
const btnCashChip = document.getElementById('btnCashChip');
const btnNitroChip = document.getElementById('btnNitroChip');
if (btnCashChip) btnCashChip.addEventListener('click', openShopModal);
if (btnNitroChip) btnNitroChip.addEventListener('click', openShopModal);

document.querySelectorAll('#lobbyIconDock .dock-icon-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    lobbyAudio.startAmbientLoop();
    const dock = btn.dataset.dock;
    if (dock === 'shop') openShopModal();
    else if (dock === 'missions') openMissionsModal();
    else showMenuScreen(dock);
  });
});

document.querySelectorAll('#garageCamRow .cam-pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    lobbyAudio.startAmbientLoop();
    lobbyAudio.playSwipe();
    document.querySelectorAll('#garageCamRow .cam-pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    lobbyCameraRig.setGaragePreset(btn.dataset.camPreset);
  });
});

const heroStartRaceBtn = document.getElementById('heroStartRaceBtn');
if (heroStartRaceBtn) {
  heroStartRaceBtn.addEventListener('click', () => {
    handleFirstInteraction();
    lobbyAudio.startAmbientLoop();
    lobbyAudio.playEngineRev();
    lobbyCameraRig.triggerLaunch(() => {
      startRaceNow({ multiplayer: false, seed: Date.now() & 0x7fffffff, sprintKm: 0, withCountdown: false });
    });
  });
}

// Stage 5: Audio & Reduce Motion toggles
const lobbyAudioToggle = document.getElementById('lobbyAudioToggle');
const lobbyMusicVol = document.getElementById('lobbyMusicVol');
const reduceMotionToggle = document.getElementById('reduceMotionToggle');
let reduceMotionEnabled = localStorage.getItem('nitro_reduce_motion') === '1';
function applyReduceMotion(flag) {
  reduceMotionEnabled = Boolean(flag);
  localStorage.setItem('nitro_reduce_motion', reduceMotionEnabled ? '1' : '0');
  document.body.classList.toggle('reduce-motion', reduceMotionEnabled);
  lobbyShowroom.setReduceMotion(reduceMotionEnabled);
  lobbyCameraRig.setReduceMotion(reduceMotionEnabled);
  if (reduceMotionToggle) reduceMotionToggle.innerText = reduceMotionEnabled ? 'On' : 'Off';
}
applyReduceMotion(reduceMotionEnabled);
if (reduceMotionToggle) {
  reduceMotionToggle.addEventListener('click', () => applyReduceMotion(!reduceMotionEnabled));
}
if (lobbyAudioToggle) {
  lobbyAudioToggle.addEventListener('click', () => {
    lobbyAudio.startAmbientLoop();
    const next = !lobbyAudio.isMuted();
    lobbyAudio.setMuted(next);
    lobbyAudioToggle.innerText = next ? '🔇 Off' : '🔊 On';
  });
}
if (lobbyMusicVol) {
  lobbyMusicVol.addEventListener('input', () => {
    lobbyAudio.startAmbientLoop();
    lobbyAudio.setMusicVolume(Number(lobbyMusicVol.value) / 100);
  });
}

// Lobby keyboard navigation: Q / E switch tabs, H hides UI, A/D rotate turntable, Space pauses, any key skips intro
const LOBBY_TAB_ORDER = ['hub', 'garage', 'trophies', 'leaderboard', 'settings'];
window.addEventListener('keydown', (e) => {
  if (gamePhase !== 'lobby') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  lobbyCameraRig.skipIntro();
  lobbyAudio.startAmbientLoop();

  if (document.body.classList.contains('hide-ui')) {
    document.body.classList.remove('hide-ui');
    return;
  }
  if (e.key === 'h' || e.key === 'H') {
    document.body.classList.toggle('hide-ui');
    return;
  }
  if (e.key === 'F3') {
    e.preventDefault();
    // Handled once by the global keydown listener below so lobby never double-toggles
    return;
  }

  if (e.key === '?') {
    if (controlsHintUI) controlsHintUI.classList.toggle('show-controls');
  }

  if (e.key === 'q' || e.key === 'Q') {
    const idx = LOBBY_TAB_ORDER.indexOf(currentMenuScreen);
    showMenuScreen(LOBBY_TAB_ORDER[(idx - 1 + LOBBY_TAB_ORDER.length) % LOBBY_TAB_ORDER.length]);
  } else if (e.key === 'e' || e.key === 'E') {
    const idx = LOBBY_TAB_ORDER.indexOf(currentMenuScreen);
    showMenuScreen(LOBBY_TAB_ORDER[(idx + 1) % LOBBY_TAB_ORDER.length]);
  } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
    lobbyTurntable.nudge(-0.14);
  } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
    lobbyTurntable.nudge(0.14);
  } else if (e.key === ' ' && currentMenuScreen === 'garage') {
    e.preventDefault();
    const paused = lobbyTurntable.togglePaused();
    const pb = document.getElementById('ttPauseBtn');
    if (pb) pb.innerText = paused ? '▶' : '⏸';
  }
});

// Stage 2: Photo Mode eye icon + Garage turntable controls
const photoModeBtn = document.getElementById('photoModeBtn');
if (photoModeBtn) {
  photoModeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    document.body.classList.toggle('hide-ui');
  });
}
window.addEventListener('pointerdown', (e) => {
  if (gamePhase !== 'lobby') return;
  if (document.body.classList.contains('hide-ui') && e.target !== photoModeBtn) {
    document.body.classList.remove('hide-ui');
    return;
  }
  if (currentMenuScreen === 'garage' && !(e.target && e.target.closest && e.target.closest('button, input, select, .floating-tt-toolbar, .floating-cam-pills, #rightDock, .floating-car-carousel, .floating-rider-strip, #lobbyTopBar'))) {
    lobbyTurntable.startDrag();
    window._ttDragX = e.clientX;
  }
});
window.addEventListener('pointermove', (e) => {
  if (gamePhase === 'lobby' && window._ttDragX !== undefined) {
    lobbyTurntable.dragByDeltaX(e.clientX - window._ttDragX);
    window._ttDragX = e.clientX;
  }
});
window.addEventListener('pointerup', () => {
  if (window._ttDragX !== undefined) {
    window._ttDragX = undefined;
    lobbyTurntable.endDrag();
  }
});

const ttPauseBtn = document.getElementById('ttPauseBtn');
const ttDirBtn = document.getElementById('ttDirBtn');
const ttSpeedSlider = document.getElementById('ttSpeedSlider');
const ttSpin360Btn = document.getElementById('ttSpin360Btn');
const ttAutoShowcaseBtn = document.getElementById('ttAutoShowcaseBtn');
if (ttPauseBtn) {
  ttPauseBtn.addEventListener('click', () => {
    const paused = lobbyTurntable.togglePaused();
    ttPauseBtn.innerText = paused ? '▶' : '⏸';
  });
}
if (ttDirBtn) {
  ttDirBtn.addEventListener('click', () => {
    const dir = lobbyTurntable.toggleDirection();
    ttDirBtn.innerText = dir === 1 ? '⇄' : '⇆';
  });
}
if (ttSpeedSlider) {
  ttSpeedSlider.addEventListener('input', () => lobbyTurntable.setSpeedDeg(ttSpeedSlider.value));
}
if (ttSpin360Btn) {
  ttSpin360Btn.addEventListener('click', () => lobbyTurntable.trigger360Spin());
}
if (ttAutoShowcaseBtn) {
  ttAutoShowcaseBtn.addEventListener('click', () => {
    const next = !lobbyTurntable.isAutoShowcase();
    lobbyTurntable.setAutoShowcase(next);
    ttAutoShowcaseBtn.classList.toggle('active', next);
  });
}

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

// Scratch road-helper results (zero-alloc hot paths, same discipline as the
// scratch vectors above). _frame0 is the player frame: it is read across the
// whole racing update (car placement, skid spawn, camera), so per-entity
// temp evaluations (traffic, skids, remote racers, look-ahead) use _frameTmp
// and can never clobber it. _biome is re-evaluated and read immediately.
const _frame0 = createRoadFrame();
const _frameTmp = createRoadFrame();
const _biome = createBiomeResult();

// Frame counter for the solo traffic far-AI cadence gate (see traffic loop).
let _frameIdx = 0;

// ======================
// GAME & MULTIPLAYER STATE
// ======================
let gamePhase = 'lobby'; // 'lobby' | 'countdown' | 'racing' | 'paused' | 'gameover'
let isMultiplayer = false;
let sprintGoalKm = 10;
let distSelectionMode = '10'; // '5' | '10' | 'custom' | '0'
let trackSeed = 421337;
let lobbyTab = 'solo';

let roadDistance = 0;
let playerLaneX = 0;
let playerRelY = 0;
let playerVelY = 0;
let airTime = 0;
let lastRamp = null;
let lastRampAngle = 0;
let airForwardRef = 0;
let airPitch = 0;
let boostPadTimer = 0;
let localTakedowns = 0;
let slamBoostTimer = 0;
let combatHitCooldown = 0;
let latestStandingsSnapshot = [];
let mpBlinkTimer = 0;
let matchForceStopped = false;
let selectedPodiumId = null;
let lastPodiumRefreshMs = 0;
let activeMpSettings = {
  sprintKm: 10,
  respawnMode: 'blink',
  trafficMode: 'none',
  combatMode: 'on',
  nitroMode: 'standard',
  skyMode: 'free',
};

// Crash impact FX state
let crashTrauma = 0;
let crashFlashAlpha = 0;

let suspOffsetY = 0;
let suspVelY = 0;

let driftAngle = 0;
let headingOffset = 0;
let steerAngleState = 0;
let lateralVel = 0;
let driftPoints = 0;
let isDrifting = false;
let lastDriftSign = 0;
let lastDriftExitTime = -99;
let justLandedTimer = 0;
let highSpeedHoldTimer = 0;
let cornerApexTimer = 0;
let lastSkillEventTime = -99;
let recentSkillCount = 0;
let draftingTimer = 0;
const rewardCooldowns = new Map();

let speed = 0;
let distance = 0;
let score = 0;
let nitroFuel = 100;
let grassTimer = 0;
let lastTime = performance.now();
// Fixed-step simulation clock for the racing update (60 Hz accumulator).
const simClock = createFixedStepClock();
let fpsSmooth = 60;
let currentSteerAngle = 0;
let showcaseAngle = 0.68;
let countdownEndMs = 0;
let raceStartTimestamp = 0;
let localFinished = false;
let localFinishTime = 0;
let lastFpsVal = -1;
let lastSpeedVal = -1;
let lastDistStr = '';
let lastScoreVal = -1;
let lastGearVal = '';
let lastBiomeVal = '';

function grantNitroReward(key, label, amountPct, cooldownSec = 2.0, countTowardsCombo = true) {
  const nowSec = performance.now() * 0.001;
  const readyAt = rewardCooldowns.get(key) || 0;
  if (nowSec < readyAt) return false;
  rewardCooldowns.set(key, nowSec + cooldownSec);

  const gained = Math.min(24, Math.max(4, amountPct));
  nitroFuel = Math.min(100, nitroFuel + gained);
  score += Math.round(gained * 22);

  if (rewardToastStackUI) {
    while (rewardToastStackUI.children.length >= 3) {
      rewardToastStackUI.removeChild(rewardToastStackUI.firstChild);
    }
    const toast = document.createElement('div');
    toast.className = 'reward-toast';
    toast.innerHTML = `<span>${label}</span><strong>+${Math.round(gained)}% NITRO</strong>`;
    rewardToastStackUI.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 1750);
  }

  sound.playNitroPickup?.();

  if (countTowardsCombo && key !== 'combo') {
    if (nowSec - lastSkillEventTime <= 4.0) {
      recentSkillCount++;
      if (recentSkillCount >= 2) {
        recentSkillCount = 0;
        grantNitroReward('combo', '⚡ STUNT COMBO', 16, 4.5, false);
      }
    } else {
      recentSkillCount = 1;
    }
    lastSkillEventTime = nowSec;
  }
  return true;
}

const WORLD_SPEED_MULT = 4.2;
const TRAFFIC_SPEED_MULT = 2.5;
const DIST_PER_SPEED_STEP = 0.0042;
const GRAVITY = 26.0;
const cruiseSpeed = 0.34;
const autoAcceleration = 0.0022;
const turboAcceleration = 0.0085;
const nitroAcceleration = 0.0185;
const brakingForce = 0.032;

const keys = {};

// ======================
// GARAGE SELECTIONS (5 CARS, MALE/FEMALE RIDER, 6 MAPS, CUSTOM DIST)
// ======================
function hexToCss(hexNum) {
  return '#' + hexNum.toString(16).padStart(6, '0');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLocalName() {
  return (mpNameInput.value || 'Racer').trim().slice(0, 14) || 'Racer';
}

function getConfiguredSprintKm() {
  if (distSelectionMode === 'custom') {
    return Math.max(1, Math.min(200, Number(mpCustomKmInput.value) || 15));
  }
  return Number(distSelectionMode) || 0;
}

function getConfiguredMpSettings() {
  return {
    trackId: 'endless',
    sprintKm: getConfiguredSprintKm(),
    respawnMode: mpOptRespawn?.value || 'blink',
    trafficMode: mpOptTraffic?.value || 'none',
    combatMode: mpOptCombat?.value || 'on',
    nitroMode: mpOptNitro?.value || 'standard',
    skyMode: mpOptSky?.value || 'free',
  };
}

function applySyncedMpSettingsToUI(settings, isGuest) {
  if (!settings) return;
  if (mpOptRespawn && settings.respawnMode) mpOptRespawn.value = settings.respawnMode;
  if (mpOptTraffic && settings.trafficMode) mpOptTraffic.value = settings.trafficMode;
  if (mpOptCombat && settings.combatMode) mpOptCombat.value = settings.combatMode;
  if (mpOptNitro && settings.nitroMode) mpOptNitro.value = settings.nitroMode;
  if (mpOptSky && settings.skyMode) mpOptSky.value = settings.skyMode;
  for (const el of [mpOptRespawn, mpOptTraffic, mpOptCombat, mpOptNitro, mpOptSky]) {
    if (el) el.disabled = !!isGuest;
  }
}

function syncHostSettings() {
  if (mpClient.role === 'host') {
    mpClient.updateHostSettings(getConfiguredMpSettings());
  }
}

function selectCar(carId, notifyPeer = true) {
  selectedCar = getCarById(carId);
  playerCar.applyCarConfig(selectedCar);
  playerCar.setPlateName(getLocalName(), '#38bdf8');
  sound.setCarProfile(selectedCar);
  carMiniLabelUI.innerText = selectedCar.name;
  if (profileCarNameUI) profileCarNameUI.innerText = selectedCar.name;

  specCarNameUI.innerText = selectedCar.name;
  specCarClassUI.innerText = selectedCar.className;
  if (typeof lobbyCameraRig !== 'undefined' && lobbyCameraRig && gamePhase === 'lobby') {
    lobbyCameraRig.triggerCarSwitch();
    const lenEstimate = selectedCar.id === 'viper-gtr' ? 10.6 : selectedCar.id === 'nitro-xgt' ? 10.2 : 9.6;
    lobbyCameraRig.setCarFitRadius(lenEstimate);
    const snugRadius = selectedCar.id === 'viper-gtr' ? 4.25 : selectedCar.id === 'apex-rs' ? 3.85 : 4.05;
    if (typeof lobbyShowroom !== 'undefined' && lobbyShowroom) lobbyShowroom.setTurntableTargetRadius(snugRadius);
    if (typeof lobbyAudio !== 'undefined' && lobbyAudio) lobbyAudio.playEngineRev();
  }
  specBoostMaxUI.innerText = selectedCar.boostMaxKMH;
  specEngineSoundUI.innerText = `🔊 ${selectedCar.engineBadge}`;
  specTaglineUI.innerText = selectedCar.tagline;

  barTopSpeedUI.style.width = `${(selectedCar.topSpeedKMH / 450) * 100}%`;
  barBoostSpeedUI.style.width = `${(selectedCar.boostMaxKMH / 450) * 100}%`;
  barAccelUI.style.width = `${Math.min(100, selectedCar.accelRate * 68)}%`;
  barHandlingUI.style.width = `${Math.min(100, selectedCar.handling * 80)}%`;

  valTopSpeedUI.innerText = selectedCar.topSpeedKMH;
  valBoostSpeedUI.innerText = selectedCar.boostMaxKMH;
  valAccelUI.innerText = Math.round(selectedCar.accelRate * 68);
  valHandlingUI.innerText = Math.round(selectedCar.handling * 80);

  for (const el of carListUI.querySelectorAll('.car-card')) {
    el.classList.toggle('selected', el.dataset.carId === selectedCar.id);
  }

  if (notifyPeer && mpClient.connected) {
    mpClient.updateLocalProfile({
      name: getLocalName(),
      carId: selectedCar.id,
      gender: riderGender,
    });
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
      <div class="car-card-top">
        <span class="car-card-name">${idx + 1}. ${car.name}</span>
        <span class="car-card-speed">⚡${car.boostMaxKMH}</span>
      </div>
      <div class="car-card-class">${car.className}</div>
    `;
    card.addEventListener('click', () => {
      handleFirstInteraction();
      sound.playUIClick();
      selectCar(car.id);
    });
    carListUI.appendChild(card);
  });
}

let activeRiderCharId = 'marco';

function selectRiderCharacter(charId) {
  const ch = riderAsset.setCharacter(charId);
  activeRiderCharId = ch.id;
  riderGender = ch.gender;
  riderCharBtns.forEach((b) => b.classList.toggle('active', b.dataset.char === ch.id));
  if (mpClient.connected) {
    mpClient.updateLocalProfile({ name: getLocalName(), carId: selectedCar.id, gender: riderGender });
  }
}

riderCharBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    sound.playUIClick();
    selectRiderCharacter(btn.dataset.char);
  });
});

qualityBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    sound.playUIClick();
    setQualityPreset(btn.dataset.quality, true);
  });
});

function cycleQualityPreset() {
  const curIdx = Math.max(0, QUALITY_ORDER.indexOf(getActivePreset().id));
  const nextKey = QUALITY_ORDER[(curIdx + 1) % QUALITY_ORDER.length];
  const p = setQualityPreset(nextKey, true);
  showStuntBanner(`⚙ GRAPHICS: ${p.label}`, 1.2);
}

qualityBadgeUI.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  cycleQualityPreset();
});

timeBadgeUI.addEventListener('click', () => {
  handleFirstInteraction();
  envModeIdx = (envModeIdx + 1) % ENVIRONMENT_MODES.length;
  setEnvironmentMode(envModeIdx);
  sound.playUIClick();
});

camBadgeUI.addEventListener('click', () => {
  handleFirstInteraction();
  camViewIdx = (camViewIdx + 1) % CAMERA_VIEWS.length;
  camBadgeUI.innerText = CAMERA_VIEWS[camViewIdx].name;
  sound.playUIClick();
});

distTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    sound.playUIClick();
    distSelectionMode = btn.dataset.dist;
    distTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    customDistWrapUI.style.display = distSelectionMode === 'custom' ? 'flex' : 'none';
    syncHostSettings();
  });
});

mpCustomKmInput.addEventListener('change', syncHostSettings);
for (const sel of [mpOptRespawn, mpOptTraffic, mpOptCombat, mpOptNitro, mpOptSky]) {
  sel?.addEventListener('change', syncHostSettings);
}

mpNameInput.addEventListener('change', () => {
  playerCar.setPlateName(getLocalName(), '#38bdf8');
  if (mpClient.connected || mpClient.role === 'host') {
    mpClient.updateLocalProfile({ name: getLocalName(), carId: selectedCar.id, gender: riderGender });
  }
});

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
// MULTI-FRIEND P2P LOBBY HANDLERS
// ======================
function renderLobbyRoster(players, settings) {
  mpPlayerCountBadgeUI.innerText = `${players.length} / ∞`;
  if (!players.length) {
    mpRosterListUI.innerHTML = '<div class="roster-empty">Host or join a room to invite friends</div>';
    return;
  }
  mpRosterListUI.innerHTML = players
    .map((p) => {
      const carName = escapeHtml(getCarById(p.carId).name);
      const safeName = escapeHtml(p.name);
      const gIcon = p.gender === 'female' ? '👩' : '👨';
      const roleTag = p.isHost ? 'HOST' : 'JOINED';
      const isSelf = p.id === mpClient.localId ? ' (YOU)' : '';
      return `<div class="roster-row"><span>${gIcon} <b>${safeName}${isSelf}</b> · ${carName}</span><span>${roleTag}</span></div>`;
    })
    .join('');

  for (const p of players) {
    if (p.id !== mpClient.localId) {
      getOrCreateRemoteRacer(p.id, p);
    }
  }

  // Prune disconnected players from remoteRacers map and free their GPU resources
  const liveIds = new Set(players.map((p) => p.id));
  for (const [rid, entry] of remoteRacers.entries()) {
    if (!liveIds.has(rid)) {
      scene.remove(entry.carAsset.carGroup);
      entry.carAsset.dispose?.();
      remoteRacers.delete(rid);
    }
  }

  if (settings) {
    applySyncedMpSettingsToUI(settings, mpClient.role === 'guest');
  }

  if (settings && mpClient.role === 'host') {
    startMultiBtn.disabled = players.length < 2;
    startMultiBtn.innerText =
      players.length >= 2
        ? `🏁 START RACE (${players.length} PLAYERS)`
        : '🏁 WAITING FOR FRIENDS...';
  }
}

const mpClient = new MultiplayerClient({
  onRoomReady(code) {
    mpHostCodeUI.innerText = code;
    mpHostCodeWrap.style.display = 'flex';
    mpStatusUI.innerText = `Room ${code} live! Unlimited friends can join via code or link.`;
    applySyncedMpSettingsToUI(getConfiguredMpSettings(), false);
    startMultiBtn.disabled = true;
    startMultiBtn.innerText = '🏁 WAITING FOR FRIENDS...';
  },
  onStatus(msg) {
    mpStatusUI.innerText = msg;
  },
  onConnected() {
    if (mpClient.role === 'guest') {
      mpStatusUI.innerText = 'Connected to room! Host controls race start.';
      startMultiBtn.disabled = true;
      startMultiBtn.innerText = '⏳ HOST WILL START...';
    }
  },
  onRosterUpdate(players, settings) {
    renderLobbyRoster(players, settings);
  },
  onSettingsSync(settings) {
    if (settings && mpClient.role === 'guest') {
      applySyncedMpSettingsToUI(settings, true);
      const kmLabel = settings.sprintKm > 0 ? `${settings.sprintKm} km Sprint` : 'Endless';
      const spawnLabel = settings.respawnMode === 'elim' ? '1-Crash Out' : 'Blink Respawn';
      mpStatusUI.innerText = `Synced: ${kmLabel} · ${spawnLabel} · Combat ${settings.combatMode === 'clean' ? 'OFF' : 'ON'}`;
    }
  },
  onRaceStart(msg) {
    const beginRace = () =>
      startRace({
        multiplayer: true,
        seed: msg.seed,
        sprintKm: msg.sprintKm,
        settings: msg.settings,
        withCountdown: true,
      });
    // Shared startAt sync: wait until the host-stamped wall-clock moment
    // so every client's countdown begins together. Older hosts send no
    // startAt — fall back to starting immediately on receipt.
    const delay = computeStartDelayMs(msg.startAt);
    if (delay !== null && delay > 0) {
      setTimeout(beginRace, delay);
    } else {
      beginRace();
    }
  },
  onRemoteFinish(pid, st) {
    const r = remoteRacers.get(pid);
    const wasFinished = r ? r.state.finished : false;
    if (r) {
      r.state.finished = true;
      r.state.finishTime = st.ft || 0;
    }
    if (!wasFinished && gamePhase === 'racing' && !localFinished) {
      showStuntBanner(`🏁 ${r ? r.name : 'Rival'} CROSSED THE FINISH!`, 2.0);
    }
    if (gamePhase === 'gameover' && isMultiplayer) {
      refreshMultiplayerResultsUI();
    }
  },
  onRemoteDNF(pid) {
    const r = remoteRacers.get(pid);
    if (r && !r.state.dnf) {
      r.state.dnf = true;
      if (gamePhase === 'racing') {
        showStuntBanner(`💥 ${r.name} WRECKED!`, 2.0);
      }
      if (gamePhase === 'gameover' && isMultiplayer) {
        refreshMultiplayerResultsUI();
      }
    }
  },
  onCombatHit(msg) {
    if (gamePhase !== 'racing' || mpBlinkTimer > 0) return;
    if (activeMpSettings.combatMode === 'clean') return;
    if (msg.isTakedown) {
      handlePlayerCrash(`SLAMMED BY ${msg.attackerName || 'RIVAL'}`);
    } else {
      crashTrauma = Math.max(crashTrauma, 0.55);
      lateralVel = Math.max(-0.55, Math.min(0.55, lateralVel + (msg.pushX || 0) * 0.45));
      speed = Math.max(0.22, speed * 0.84);
      sound.playCrash();
      const f0 = getRoadFrame(roadDistance, 0);
      for (let k = 0; k < 16; k++) {
        spawnParticle(f0.x + playerLaneX, f0.y + playerRelY + 0.8, 0, 0xfacc15, (Math.random() - 0.5) * 0.3, 0.08 + Math.random() * 0.14, 0.1, 0.28, 0.9, true, 0.95);
      }
      showStuntBanner(`⚔️ HIT BY ${msg.attackerName || 'RIVAL'}!`, 1.2);
    }
  },
  onRaceStopped(msg) {
    if (gamePhase !== 'racing' && gamePhase !== 'gameover') return;
    matchForceStopped = true;
    const winner = latestStandingsSnapshot[0];
    const summary = winner
      ? `Winner: #1 ${winner.name} (${winner.km.toFixed(2)} km · ${winner.kos || 0} KO) | Stopped by ${msg.by}`
      : `Match stopped by ${msg.by}`;
    finishRace('🏁 MULTIPLAYER STOPPED', summary);
  },
  onRematch() {
    if (mpClient.role === 'host') {
      if (!matchForceStopped && getActiveOthersCount() > 0) {
        showStuntBanner('⏳ WAIT FOR ALL RACERS TO FINISH!', 1.8);
        return;
      }
      launchHostedMultiplayerRace();
    }
  },
  onReaction(msg) {
    showStuntBanner(`${msg.emoji || '🎉'} ${msg.from || 'Rival'}: ${msg.text || 'GG!'}`, 2.0);
  },
  onDisconnected(msg) {
    mpStatusUI.innerText = msg;
    applySyncedMpSettingsToUI(getConfiguredMpSettings(), false);
    startMultiBtn.disabled = true;
    startMultiBtn.innerText = '🏁 WAITING FOR FRIENDS...';
    if (gamePhase === 'racing' || gamePhase === 'countdown') {
      showStuntBanner('⚠ HOST DISCONNECTED', 2.5);
    }
  },
  onError(msg) {
    mpStatusUI.innerText = `⚠ ${msg}`;
  },
});

mpHostBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  mpClient.hostRoom(
    { name: getLocalName(), carId: selectedCar.id, gender: riderGender },
    getConfiguredMpSettings()
  );
});

mpCopyLinkBtn.addEventListener('click', async () => {
  const url = `${window.location.origin}${window.location.pathname}?room=${mpClient.roomCode}`;
  try {
    await navigator.clipboard.writeText(url);
    mpCopyLinkBtn.innerText = 'Copied!';
    setTimeout(() => {
      mpCopyLinkBtn.innerText = 'Link';
    }, 1500);
  } catch {
    mpStatusUI.innerText = `Share link: ${url}`;
  }
});

mpJoinBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  mpClient.joinRoom(mpJoinInput.value, {
    name: getLocalName(),
    carId: selectedCar.id,
    gender: riderGender,
  });
});

function launchHostedMultiplayerRace() {
  if (gamePhase === 'gameover' && !matchForceStopped && getActiveOthersCount() > 0) {
    showStuntBanner('⏳ OTHERS STILL RACING!', 1.8);
    return;
  }
  const seed = Math.floor(Math.random() * 900000) + 100000;
  const settings = getConfiguredMpSettings();
  const beginRace = () =>
    startRace({ multiplayer: true, seed, sprintKm: settings.sprintKm, settings, withCountdown: true });
  const startAt = mpClient.broadcastStart({
    seed,
    trackId: 'endless',
    sprintKm: settings.sprintKm,
    settings,
  });
  const syncDelay = computeStartDelayMs(startAt);
  if (syncDelay !== null) {
    // Host begins its own countdown at the same shared startAt moment
    // it stamped into the broadcast, so host and guests start together.
    setTimeout(beginRace, syncDelay);
  } else {
    // Fallback (broadcast unavailable): legacy half-RTT self-delay.
    const halfRttDelay = Math.max(40, Math.min(180, Math.round((mpClient.rttMs || 100) * 0.5)));
    setTimeout(beginRace, halfRttDelay);
  }
}

startMultiBtn.addEventListener('click', () => {
  handleFirstInteraction();
  requestAppFullscreen();
  sound.playUIClick();
  if (mpClient.role === 'host' && mpClient.roster.size >= 2) {
    launchHostedMultiplayerRace();
  }
});

startSoloBtn.addEventListener('click', () => {
  handleFirstInteraction();
  requestAppFullscreen();
  sound.playUIClick();
  startRace({
    multiplayer: false,
    seed: Math.floor(Math.random() * 900000) + 100000,
    sprintKm: 0,
    withCountdown: false,
  });
});

const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) {
  setLobbyTab('multi');
  mpJoinInput.value = urlRoom.toUpperCase();
  mpStatusUI.innerText = `Invite "${mpJoinInput.value}" ready! Choose car/rider & click Join.`;
}

renderCarRoster();
selectCar(selectedCar.id, false);
selectRiderCharacter('marco');
// Step 5a: land on the Home Hub (or the Garage's multiplayer panel when an
// invite-room link brought the player here).
showMenuScreen(urlRoom ? 'garage' : 'hub');

// ======================
// TOP-RIGHT NAVIGATION RADAR MINIMAP RENDERER
// ======================
function drawMinimap() {
  drawMinimapRadar({
    canvas: minimapCanvas,
    ctx: minimapCtx,
    roadDistance,
    isMultiplayer,
    trafficCars,
    remoteRacers,
    playerLaneX,
    headingOffset,
  });
}

// ======================
// COLLISION & WRECK HANDLING (SINGLE RUN, ZERO EXTRA LIVES)
// ======================
function spawnCrashExplosion(wx, wy, wz) {
  for (let i = 0; i < 36; i++) {
    const isFire = i < 16;
    const isCarbon = i >= 16 && i < 26;
    const color = isFire ? (i % 2 === 0 ? 0xf97316 : 0xfef08a) : isCarbon ? 0x1e293b : 0x64748b;
    spawnParticle(
      wx + (Math.random() - 0.5) * 2.2,
      wy + 0.5 + Math.random() * 1.1,
      wz + (Math.random() - 0.5) * 2.2,
      color,
      (Math.random() - 0.5) * 0.42,
      0.08 + Math.random() * 0.28,
      (Math.random() - 0.5) * 0.36,
      isFire ? 0.38 + Math.random() * 0.18 : 0.65 + Math.random() * 0.3,
      isFire ? 1.45 + Math.random() * 1.1 : 0.9 + Math.random() * 1.2,
      isFire,
      isFire ? 0.95 : 0.65
    );
  }
}

function getActiveOthersCount() {
  let count = 0;
  for (const r of remoteRacers.values()) {
    if (!r.state.finished && !r.state.dnf) count++;
  }
  return count;
}

function buildMultiplayerStandings() {
  const list = [
    {
      id: mpClient.localId,
      name: getLocalName(),
      carName: selectedCar.name,
      gender: riderGender,
      dist: roadDistance,
      km: distance,
      speedKMH: gamePhase === 'racing' ? Math.floor(speed * BASE_SPEED_KMH_UNIT) : 0,
      kos: localTakedowns,
      finished: localFinished,
      finishTime: localFinishTime,
      dnf: gamePhase === 'gameover' && !localFinished && !matchForceStopped,
      isSelf: true,
      color: '#38bdf8',
    },
  ];

  for (const [rid, r] of remoteRacers.entries()) {
    list.push({
      id: rid,
      name: r.name,
      carName: getCarById(r.carId).name,
      gender: r.gender || 'male',
      dist: r.state.roadDistance,
      km: (r.state.roadDistance / WORLD_SPEED_MULT) * DIST_PER_SPEED_STEP,
      speedKMH: r.state.dnf ? 0 : r.state.speedKMH,
      kos: r.state.kos || 0,
      finished: !!r.state.finished,
      dnf: !!r.state.dnf,
      finishTime: r.state.finishTime || 0,
      isSelf: false,
      color: r.dotColor,
    });
  }

  return sortStandings(list);
}

function updateRematchAvailability() {
  if (!isMultiplayer) {
    restartRaceBtn.disabled = false;
    restartRaceBtn.innerText = 'Race Again';
    restartHintUI.innerText = 'Press ENTER To Race Again';
    return;
  }

  const activeOthers = matchForceStopped ? 0 : getActiveOthersCount();
  if (activeOthers > 0) {
    restartRaceBtn.disabled = true;
    restartRaceBtn.innerText =
      mpClient.role === 'host'
        ? `⏳ Waiting (${activeOthers} Racing)`
        : `⏳ Race In Progress (${activeOthers})`;
    restartHintUI.innerText = 'Rematch locked until all players finish or match is stopped';
  } else {
    restartRaceBtn.disabled = false;
    restartRaceBtn.innerText = mpClient.role === 'host' ? 'Rematch (All)' : 'Request Rematch';
    restartHintUI.innerText =
      mpClient.role === 'host' ? 'Press ENTER for Rematch' : 'Waiting for Host or Back to Garage';
  }
}

function renderMultiplayerPodium(standings) {
  if (!podiumSectionUI || !standings || !standings.length) return;
  podiumSectionUI.style.display = 'block';

  const winner = standings[0];
  const winnerDriver = winner.gender === 'female' ? '👩' : '👨';
  const winnerStatus = winner.finished
    ? `Finished in ${(winner.finishTime || 0).toFixed(1)}s`
    : `${winner.km.toFixed(2)} km`;
  winnerSpotlightUI.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;">
      <div class="winner-crown">👑</div>
      <div>
        <div class="winner-title">🏆 #1 ${escapeHtml(winner.name.toUpperCase())} WINS!</div>
        <div class="winner-sub">${winnerDriver} ${escapeHtml(winner.carName)} · ${winnerStatus} · ⚔️ ${winner.kos || 0} KO</div>
      </div>
    </div>
    <span class="winner-badge">CHAMPION</span>
  `;

  if (!selectedPodiumId || !standings.some((s) => s.id === selectedPodiumId)) {
    selectedPodiumId = winner.id;
  }

  podiumRowsUI.innerHTML = standings
    .map((s, idx) => {
      const rank = idx + 1;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      const rankClass = rank <= 3 ? `rank-${rank}` : '';
      const selClass = s.id === selectedPodiumId ? 'selected' : '';
      const statusTxt = s.finished ? '🏁 FIN' : s.dnf ? '💥 OUT' : '🏎 LIVE';
      return `
        <button type="button" class="podium-row ${rankClass} ${selClass}" data-racer-id="${escapeHtml(s.id)}" style="--rank-idx:${idx}">
          <span class="podium-rank-pill">${medal}</span>
          <span class="podium-row-main">${escapeHtml(s.name)}${s.isSelf ? ' (YOU)' : ''}</span>
          <span class="podium-row-stats">${s.km.toFixed(2)} km · ⚔️${s.kos || 0} · ${statusTxt}</span>
        </button>
      `;
    })
    .join('');

  for (const row of podiumRowsUI.querySelectorAll('.podium-row')) {
    row.addEventListener('click', () => {
      selectedPodiumId = row.dataset.racerId;
      sound.playUIClick();
      renderMultiplayerPodium(latestStandingsSnapshot);
    });
  }

  const chosen = standings.find((s) => s.id === selectedPodiumId) || winner;
  const chosenRank = standings.findIndex((s) => s.id === chosen.id) + 1;
  const cIcon = chosen.gender === 'female' ? '👩 Female Driver' : '👨 Male Driver';
  const cState = chosen.finished
    ? `Crossed finish in ${(chosen.finishTime || 0).toFixed(1)}s`
    : chosen.dnf
      ? 'Wrecked out of the race'
      : `Still racing at ${Math.round(chosen.speedKMH)} km/h`;
  podiumInspectorUI.innerHTML = `<b>#${chosenRank} ${escapeHtml(chosen.name)}</b> · ${escapeHtml(chosen.carName)} (${cIcon})<br>${cState} · Distance: <b>${chosen.km.toFixed(2)} km</b> · Takedowns: <b>⚔️ ${chosen.kos || 0}</b>`;
}

function refreshMultiplayerResultsUI() {
  if (!isMultiplayer) return;
  const standings = buildMultiplayerStandings();
  latestStandingsSnapshot = standings;
  const selfIdx = standings.findIndex((s) => s.isSelf);
  const selfEntry = standings[selfIdx];
  if (selfEntry && gameOverTitleUI) {
    if (matchForceStopped) {
      gameOverTitleUI.innerText = '🏁 RACE STOPPED';
    } else if (selfEntry.finished) {
      gameOverTitleUI.innerText = selfIdx === 0 ? '🏆 VICTORY!' : '🏁 RACE FINISHED';
    } else if (selfEntry.dnf) {
      gameOverTitleUI.innerText = '💥 DID NOT FINISH';
    }
  }
  renderMultiplayerPodium(standings);
  updateRematchAvailability();
}

function handlePlayerCrash(sourceLabel = 'COLLISION') {
  if (gamePhase !== 'racing') return;
  if (isMultiplayer && mpBlinkTimer > 0) return;

  sound.playCrash();
  crashTrauma = 1.0;
  crashFlashAlpha = 0.9;
  crashFlashUI.style.opacity = '0.9';
  warningUI.style.display = 'none';

  const f0 = getRoadFrame(roadDistance, 0);
  spawnCrashExplosion(f0.x + playerLaneX, f0.y + playerRelY, 0);

  if (!isMultiplayer) {
    speed = 0;
    if (score > bestScore) {
      bestScore = Math.floor(score);
      bestScoreUI.innerText = 'Best : ' + bestScore;
      localStorage.setItem('highScore', bestScore);
    }
    finishRace(
      '💥 WRECKED!',
      `${sourceLabel} · ${distance.toFixed(2)} km  |  Score: ${Math.floor(score)}  |  Best: ${bestScore}`
    );
    return;
  }

  if (activeMpSettings.respawnMode !== 'elim') {
    mpBlinkTimer = 2.8;
    grassTimer = 0;
    playerRelY = 0;
    playerVelY = 0;
    boostPadTimer = 0;
    speed = Math.max(0.18, speed * 0.42);
    headingOffset = 0;
    driftAngle = (Math.random() < 0.5 ? -1 : 1) * 0.35;
    suspVelY = -1.1;

    let recoveryX = 0;
    for (const cand of [0, -6.5, 6.5, -12.5, 12.5]) {
      if (!rampAsset.isBlockedForTrafficSpawn(cand, 0)) {
        recoveryX = cand;
        break;
      }
    }
    playerLaneX = recoveryX;
    showStuntBanner(`⚡ ${sourceLabel} · BLINKING RESPAWN!`, 1.8);
    return;
  }

  speed = 0;
  mpClient.sendRaceState(
    performance.now(),
    {
      d: roadDistance,
      lx: playerLaneX,
      y: playerRelY,
      s: 0,
      da: headingOffset,
      n: false,
      br: false,
      p: airPitch,
      ko: localTakedowns,
      dnf: true,
    },
    true
  );
  finishRace(
    '💥 WRECKED!',
    `${sourceLabel} · ${distance.toFixed(2)} km  |  Score: ${Math.floor(score)} · ⚔️${localTakedowns} KO`
  );
}

// ======================
// RACE LIFECYCLE
// ======================
// A race must never begin while the player's selected car is still loading —
// the player would race the placeholder silhouette instead of their car. Hold
// the start (loading state on the existing countdown overlay) until the model
// load settles; a generous failsafe guarantees a broken or pathologically slow
// model file can never soft-lock the lobby. Each racer's client gates only its
// own car, so multiplayer starts stay per-player correct.
let pendingRaceStartArgs = null;
let raceStartGateToken = 0;
const RACE_MODEL_WAIT_FAILSAFE_MS = 20000;

function startRace(args) {
  if (playerCar.isActiveModelPending()) {
    pendingRaceStartArgs = args;
    const token = ++raceStartGateToken;
    countdownUI.style.display = 'block';
    countdownUI.innerText = 'LOADING…';
    const release = () => {
      if (token !== raceStartGateToken || !pendingRaceStartArgs) return;
      const pending = pendingRaceStartArgs;
      pendingRaceStartArgs = null;
      countdownUI.style.display = 'none';
      startRace(pending);
    };
    playerCar.whenActiveModelSettled().then(release);
    setTimeout(release, RACE_MODEL_WAIT_FAILSAFE_MS);
    return;
  }
  startRaceNow(args);
}

function startRaceNow({ multiplayer, seed, sprintKm, settings = null, withCountdown }) {
  // Leaving the enclosed showroom hall — restore outdoor race world & sky/fog.
  lobbyShowroom.hide();
  lobbyCameraRig.resetLaunch();
  lobbyAudio.stopForRace();
  setOutdoorWorldVisible(true);
  lighting.setShowcaseMode(false);
  setEnvironmentMode(envModeIdx);
  isMultiplayer = !!multiplayer;
  sprintGoalKm = sprintKm || 0;
  trackSeed = seed;
  localFinished = false;
  localFinishTime = 0;
  mpBlinkTimer = 0;
  matchForceStopped = false;
  selectedPodiumId = null;
  mpClient.remoteStates.clear();
  for (const [rid, r] of remoteRacers.entries()) {
    const rIdx = Math.max(0, Array.from(mpClient.roster.values()).findIndex((p) => p.id === rid));
    const rTotal = Math.max(1, mpClient.roster.size);
    const rLane = ((rIdx - (rTotal - 1) * 0.5) * (rTotal > 2 ? 5.2 : 7.0));
    r.state = {
      roadDistance: 0,
      targetRoadDistance: 0,
      laneX: rLane,
      targetLaneX: rLane,
      relY: 0,
      targetRelY: 0,
      speedKMH: 0,
      driftAngle: 0,
      airPitch: 0,
      nitro: false,
      braking: false,
      blinking: false,
      finished: false,
      dnf: false,
      finishTime: 0,
      kos: 0,
      snapshots: [],
    };
  }
  if (isMultiplayer) {
    activeMpSettings = {
      ...mpClient.hostSettings,
      ...(settings || {}),
      sprintKm: sprintGoalKm,
    };
    if (activeMpSettings.skyMode && activeMpSettings.skyMode !== 'free') {
      const lockedSky = Math.max(0, Math.min(ENVIRONMENT_MODES.length - 1, Number(activeMpSettings.skyMode) || 0));
      setEnvironmentMode(lockedSky);
    }
  } else {
    activeMpSettings = {
      sprintKm: 0,
      respawnMode: 'elim',
      trafficMode: 'dense',
      combatMode: 'off',
      nitroMode: 'standard',
      skyMode: 'free',
    };
  }

  rampAsset.resetWithSeed(trackSeed);
  riderAsset.hide();

  const rosterArr = Array.from(mpClient.roster.values());
  const selfIdx = Math.max(0, rosterArr.findIndex((p) => p.id === mpClient.localId));
  const laneSpacing = rosterArr.length > 2 ? 5.2 : 7.0;
  const startLane = isMultiplayer
    ? ((selfIdx - (rosterArr.length - 1) * 0.5) * laneSpacing)
    : 0;

  roadDistance = 0;
  playerLaneX = Math.max(-14, Math.min(14, startLane));
  playerRelY = 0;
  playerVelY = 0;
  airTime = 0;
  lastRamp = null;
  lastRampAngle = 0;
  airForwardRef = 0;
  airPitch = 0;
  boostPadTimer = 0;
  localTakedowns = 0;
  slamBoostTimer = 0;
  combatHitCooldown = 0;
  latestStandingsSnapshot = [];
  crashTrauma = 0;
  crashFlashAlpha = 0;
  crashFlashUI.style.opacity = '0';
  carGroup.visible = true;
  suspOffsetY = 0;
  suspVelY = 0;
  driftAngle = 0;
  headingOffset = 0;
  steerAngleState = 0;
  lateralVel = 0;
  driftPoints = 0;
  isDrifting = false;
  lastDriftSign = 0;
  lastDriftExitTime = -99;
  justLandedTimer = 0;
  highSpeedHoldTimer = 0;
  cornerApexTimer = 0;
  draftingTimer = 0;
  recentSkillCount = 0;
  rewardCooldowns.clear();
  if (rewardToastStackUI) rewardToastStackUI.innerHTML = '';
  speed = withCountdown ? 0 : 0.14;
  distance = 0;
  score = 0;
  nitroFuel = isMultiplayer && activeMpSettings.nitroMode === 'off' ? 0 : 100;
  grassTimer = 0;
  currentSteerAngle = 0;
  lastSpeedVal = -1;
  lastDistStr = '';
  lastScoreVal = -1;
  lastGearVal = '';
  lastBiomeVal = '';
  for (const k of Object.keys(keys)) keys[k] = false;

  for (const p of particlePool) {
    p.active = false;
    p.sprite.visible = false;
  }
  for (const s of skidPool) {
    s.active = false;
    s.mesh.visible = false;
  }

  const mpBotCount = !isMultiplayer
    ? trafficCars.length
    : activeMpSettings.trafficMode === 'dense'
      ? 32
      : activeMpSettings.trafficMode === 'light'
        ? 12
        : 0;
  for (let i = 0; i < trafficCars.length; i++) {
    const t = trafficCars[i];
    const activeBot = i < mpBotCount;
    t.visible = activeBot;
    if (activeBot) {
      const forceTargetX = i === 0 ? 0 : i === 2 ? -9.5 : i === 4 ? 9.5 : i === 6 ? -4.5 : i === 7 ? 4.5 : 0;
      const force = i === 0 || i === 2 || i === 4 || i === 6 || i === 7;
      resetTrafficPosition(t, 190 + i * 62, 240 + i * 65, forceTargetX, force);
    }
  }

  clearRemoteRacerTagsAndHide();
  if (isMultiplayer) {
    for (const [rid, r] of remoteRacers.entries()) {
      r.state.roadDistance = 0;
      r.state.targetRoadDistance = 0;
      const idx = Math.max(0, rosterArr.findIndex((p) => p.id === rid));
      r.state.laneX = Math.max(-14, Math.min(14, (idx - (rosterArr.length - 1) * 0.5) * laneSpacing));
      r.state.targetLaneX = r.state.laneX;
      r.state.relY = 0;
      r.state.targetRelY = 0;
      r.state.speedKMH = 0;
      r.state.blinking = false;
      r.state.finished = false;
      r.state.dnf = false;
      r.carAsset.carGroup.visible = r.carAsset.isActiveModelReady();
    }
    versusHudUI.style.display = 'block';
    koBadgeUI.style.display = activeMpSettings.combatMode === 'clean' ? 'none' : 'inline-block';
    koBadgeUI.innerText = '⚔️ 0 KO';
    stopMatchBtn.style.display = sprintGoalKm === 0 ? 'inline-block' : 'none';
    const botLabel = mpBotCount > 0 ? `${mpBotCount} BOTS` : 'NO BOTS';
    const spawnLabel = activeMpSettings.respawnMode === 'elim' ? 'ELIM' : 'BLINK';
    vsModeTitleUI.innerText = sprintGoalKm > 0
      ? `${sprintGoalKm} KM SPRINT · ${botLabel} · ${spawnLabel}`
      : `ENDLESS MULTIPLAYER · ${botLabel} · ${spawnLabel}`;
  } else {
    versusHudUI.style.display = 'none';
    koBadgeUI.style.display = 'none';
    stopMatchBtn.style.display = 'none';
  }

  minimapTrackNameUI.innerText = 'Endless Expressway';
  lapBadgeUI.innerText = 'ALPINE PEAKS';
  minimapCardUI.style.display = 'block';

  lobbyOverlayUI.style.display = 'none';
  gameOverUI.style.display = 'none';
  pauseOverlayUI.style.display = 'none';
  warningUI.style.display = 'none';

  hudUI.style.display = 'block';
  speedometerUI.style.display = 'block';
  controlsHintUI.style.display = 'block';

  const f0 = getRoadFrame(0, 0);
  carGroup.position.set(f0.x + playerLaneX, f0.y, 0);
  carGroup.rotation.set(f0.pitch, f0.yaw, 0);
  camera.position.set(f0.x + playerLaneX, f0.y + 3.9, 10.8);
  camera.lookAt(f0.x + playerLaneX, f0.y + 1.2, -56);

  simClock.reset();
  if (withCountdown) {
    gamePhase = 'countdown';
    countdownEndMs = performance.now() + 3200;
    countdownUI.style.display = 'block';
    countdownUI.innerText = '3';
  } else {
    gamePhase = 'racing';
    raceStartTimestamp = performance.now();
    countdownUI.style.display = 'none';
    showStuntBanner(`🏎 ${selectedCar.name.toUpperCase()} · ${selectedTrack.name.toUpperCase()}`, 1.8);
  }
  syncMobileControlsVisibility();
}

function finishRace(title, subtitle) {
  gamePhase = 'gameover';
  syncMobileControlsVisibility();
  speed = 0;
  mpBlinkTimer = 0;
  gameOverTitleUI.innerText = title;
  finalStatsUI.innerText = subtitle;
  gameOverUI.style.display = 'block';
  warningUI.style.display = 'none';
  carGroup.visible = true;
  playerCar.updateNitroFX(false, false, 1.0, 0);
  nitroBarUI.classList.remove('nitro-active');
  speedometerUI.classList.remove('nitro-active');
  speedVignetteUI.style.opacity = '0';
  speedUI.innerText = 'Speed : 0 km/h';
  speedValueUI.innerText = '0';
  gearBadgeUI.innerText = 'N';
  needle.style.transform = 'translateX(-50%) rotate(-130deg)';
  if (rpmArcEl) rpmArcEl.style.strokeDashoffset = '408';
  clearRemoteRacerTagsAndHide();

  if (isMultiplayer) {
    refreshMultiplayerResultsUI();
  } else {
    if (podiumSectionUI) podiumSectionUI.style.display = 'none';
    updateRematchAvailability();
  }
}

function returnToGarage() {
  gamePhase = 'lobby';
  speed = 0;
  mpBlinkTimer = 0;
  matchForceStopped = false;
  playerRelY = 0;
  playerVelY = 0;
  boostPadTimer = 0;
  crashFlashAlpha = 0;
  crashFlashUI.style.opacity = '0';
  roadDistance = 0;
  playerLaneX = 0;
  carGroup.visible = true;
  restartRaceBtn.disabled = false;
  if (podiumSectionUI) podiumSectionUI.style.display = 'none';

  hudUI.style.display = 'none';
  minimapCardUI.style.display = 'none';
  versusHudUI.style.display = 'none';
  clearRemoteRacerTagsAndHide();
  speedometerUI.style.display = 'none';
  controlsHintUI.style.display = 'none';
  gameOverUI.style.display = 'none';
  pauseOverlayUI.style.display = 'none';
  warningUI.style.display = 'none';
  countdownUI.style.display = 'none';
  stuntBannerUI.style.display = 'none';
  speedVignetteUI.style.opacity = '0';

  roofGroup.visible = true;
  seatedDriverGroup.visible = false;
  lobbyOverlayUI.style.display = 'block';
  lobbyAudio.resumeForLobby();
  showMenuScreen('hub');
  syncMobileControlsVisibility();
}

restartRaceBtn.addEventListener('click', () => {
  handleFirstInteraction();
  requestAppFullscreen();
  sound.playUIClick();
  if (isMultiplayer) {
    if (!matchForceStopped && getActiveOthersCount() > 0) {
      updateRematchAvailability();
      showStuntBanner('⏳ WAIT FOR ALL PLAYERS TO FINISH!', 1.6);
      return;
    }
    if (mpClient.role === 'host') {
      launchHostedMultiplayerRace();
    } else {
      mpClient.requestRematch();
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

reactBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handleFirstInteraction();
    sound.playUIClick();
    const emoji = btn.dataset.emoji || '🎉';
    const text = btn.dataset.text || 'GG!';
    showStuntBanner(`${emoji} YOU: ${text}`, 1.4);
    if (isMultiplayer) {
      mpClient.sendReaction(emoji, text, getLocalName());
    }
  });
});

backToGarageBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  returnToGarage();
  showMenuScreen('garage');
});

pauseGarageBtn.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  returnToGarage();
});

pauseResumeBtn?.addEventListener('click', () => {
  handleFirstInteraction();
  if (gamePhase === 'paused') {
    togglePauseSolo();
  }
});

pauseMobileBtn?.addEventListener('click', () => {
  handleFirstInteraction();
  togglePauseSolo();
});

hornMobileBtn?.addEventListener('click', () => {
  handleFirstInteraction();
  if (gamePhase === 'racing') sound.playHorn();
});

stopMatchBtn.addEventListener('click', () => {
  if (!isMultiplayer || gamePhase !== 'racing') return;
  handleFirstInteraction();
  sound.playUIClick();
  matchForceStopped = true;
  const by = getLocalName();
  mpClient.stopRaceMatch(by);
  const winner = latestStandingsSnapshot[0];
  const summary = winner
    ? `Winner: #1 ${winner.name} (${winner.km.toFixed(2)} km · ${winner.kos || 0} KO) | Stopped by ${by}`
    : `Match stopped by ${by}`;
  finishRace('🏁 MULTIPLAYER STOPPED', summary);
});

// ======================
// DEVICE DETECTION (AUTO MOBILE VS PC CONTROLS) & INPUT LISTENERS
// ======================
function detectMobileDevice() {
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  const noHover = window.matchMedia?.('(hover: none)')?.matches;
  const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  return Boolean((coarse && noHover) || mobileUA);
}

let isMobileControls = detectMobileDevice();
let rotatePromptDismissed = false;

function requestAppFullscreen() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
  } catch {
    // ignore browser fullscreen restrictions
  }
}

function toggleAppFullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      requestAppFullscreen();
    }
  } catch {
    // ignore
  }
}

function updateFullscreenBadge() {
  const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  if (fullscreenBadgeUI) fullscreenBadgeUI.innerText = isFs ? '⛶ EXIT' : '⛶ FULL';
  if (mobileFsIcon) mobileFsIcon.innerText = isFs ? '✕' : '⛶';
}

document.addEventListener('fullscreenchange', updateFullscreenBadge);
document.addEventListener('webkitfullscreenchange', updateFullscreenBadge);

fullscreenBadgeUI?.addEventListener('click', () => {
  handleFirstInteraction();
  sound.playUIClick();
  toggleAppFullscreen();
});

mobileSkyIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  cycleEnvironmentMode();
});

mobileFsIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  toggleAppFullscreen();
});

function requestLandscapeLock() {
  if (!isMobileControls) return;
  try {
    if (screen.orientation?.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // ignore unsupported orientation lock
  }
}

function updateRotatePrompt() {
  if (!rotateOverlayUI) return;
  const isPortrait = window.innerHeight > window.innerWidth;
  rotateOverlayUI.style.display = isMobileControls && isPortrait && !rotatePromptDismissed ? 'flex' : 'none';
}

function syncDeviceControlMode() {
  isMobileControls = detectMobileDevice();
  document.body.classList.toggle('is-mobile', isMobileControls);
  syncMobileControlsVisibility();
  updateRotatePrompt();
}

function syncMobileControlsVisibility() {
  const showTouch = isMobileControls && (gamePhase === 'racing' || gamePhase === 'countdown');
  if (mobileControlsUI) {
    mobileControlsUI.classList.toggle('is-active', showTouch);
  }
  if (mobileTopHudUI) {
    mobileTopHudUI.style.display = showTouch ? 'flex' : 'none';
  }
  if (!showTouch) clearTouchControls();
}

const touchHoldBindings = [
  { el: btnSteerLeft, key: 'ArrowLeft' },
  { el: btnSteerRight, key: 'ArrowRight' },
  { el: btnBrake, key: 'ArrowDown' },
  { el: btnGas, key: 'ArrowUp' },
  { el: btnNitro, key: 'Space' },
  { el: btnDrift, key: 'ShiftLeft' },
];

rotateDismissBtn?.addEventListener('click', () => {
  rotatePromptDismissed = true;
  updateRotatePrompt();
});

mobilePauseIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  togglePauseSolo();
});

mobileCamIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  camViewIdx = (camViewIdx + 1) % CAMERA_VIEWS.length;
  camBadgeUI.innerText = CAMERA_VIEWS[camViewIdx].name;
  sound.playUIClick();
});

mobileHornIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  if (gamePhase === 'racing') sound.playHorn();
});

mobileSoundIcon?.addEventListener('click', () => {
  handleFirstInteraction();
  const muted = sound.toggleMute();
  soundBadgeUI.innerText = muted ? '🔇 MUTED' : '🔊 AUDIO';
  mobileSoundIcon.innerText = muted ? '🔇' : '🔊';
});

// Touch-control wiring lives in src/game/input.js; this binds it to
// the shared key state and main.js's own callbacks.
const touchControls = createTouchControls({
  keys,
  onFirstInteraction: handleFirstInteraction,
  onSlam: () => triggerCombatSlam(),
});

function clearTouchControls() {
  touchControls.clearTouchControls(touchHoldBindings, btnSlam);
}

for (const b of touchHoldBindings) {
  touchControls.bindTouchHoldButton(b.el, b.key);
}

touchControls.bindSlamButton(btnSlam);

window.addEventListener('blur', clearTouchControls);
window.addEventListener('resize', syncDeviceControlMode);
window.addEventListener('orientationchange', syncDeviceControlMode);
syncDeviceControlMode();

function togglePauseSolo() {
  if (gamePhase === 'racing' && !isMultiplayer) {
    gamePhase = 'paused';
    pauseOverlayUI.style.display = 'block';
    sound.playUIClick();
    syncMobileControlsVisibility();
  } else if (gamePhase === 'paused') {
    gamePhase = 'racing';
    pauseOverlayUI.style.display = 'none';
    sound.playUIClick();
    syncMobileControlsVisibility();
  }
}

function triggerCombatSlam() {
  if (gamePhase !== 'racing' || playerRelY >= 1.2) return;
  if (slamBoostTimer <= 0) {
    slamBoostTimer = 0.28;
    const slamDir = (keys['ArrowRight'] || keys['d'] || keys['D']) ? 1 : (keys['ArrowLeft'] || keys['a'] || keys['A']) ? -1 : 0;
    if (slamDir !== 0) {
      lateralVel = slamDir * 0.65;
    } else {
      speed = Math.min(selectedCar.boostMaxKMH / BASE_SPEED_KMH_UNIT, speed + 0.14);
    }
    sound.playRampLaunch(false);
  }
}

function handleFirstInteraction() {
  if (!sound.started) {
    sound.unlock();
    soundBadgeUI.innerText = sound.muted ? '🔇 MUTED' : '🔊 AUDIO';
  }
  requestLandscapeLock();
}

window.addEventListener('pointerdown', handleFirstInteraction);
window.addEventListener('touchstart', handleFirstInteraction);

document.addEventListener('keydown', (e) => {
  handleFirstInteraction();
  keys[e.code] = true;
  keys[e.key] = true;

  if (gamePhase === 'lobby' && document.activeElement?.tagName !== 'INPUT') {
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < CAR_ROSTER.length) {
      sound.playUIClick();
      selectCar(CAR_ROSTER[idx].id);
    }
  }

  if (e.key === 'F3') {
    e.preventDefault();
    // Handled once by the global keydown listener below so lobby never double-toggles
    return;
  }

  if (e.key === '?') {
    if (controlsHintUI) controlsHintUI.classList.toggle('show-controls');
  }

  if (e.key === 'q' || e.key === 'Q') {
    togglePauseSolo();
  }

  if (e.key === 'h' || e.key === 'H') {
    if (gamePhase === 'racing') sound.playHorn();
  }

  if (e.key === 'e' || e.key === 'E') {
    triggerCombatSlam();
  }

  if (e.key === 't' || e.key === 'T') {
    if (document.activeElement?.tagName === 'INPUT') return;
    cycleEnvironmentMode();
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
    soundBadgeUI.innerText = muted ? '🔇 MUTED' : '🔊 AUDIO';
  }

  if (e.key === 'b' || e.key === 'B') {
    if (document.activeElement?.tagName === 'INPUT') return;
    const on = toggleBloom();
    sound.playUIClick();
    showStuntBanner(on ? '✨ POST-FX BLOOM ON' : '⚡ 120Hz DIRECT RENDER', 1.2);
  }

  if (e.key === 'g' || e.key === 'G') {
    if (document.activeElement?.tagName === 'INPUT') return;
    sound.playUIClick();
    cycleQualityPreset();
  }

  if (e.key === 'f' || e.key === 'F') {
    if (document.activeElement?.tagName === 'INPUT') return;
    sound.playUIClick();
    toggleAppFullscreen();
  }

  if (gamePhase === 'gameover' && e.key === 'Enter') {
    if (!restartRaceBtn.disabled) {
      restartRaceBtn.click();
    }
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  keys[e.key] = false;
});

// ======================
// MAIN ANIMATION LOOP
// ======================
let isTabHidden = document.hidden;
document.addEventListener('visibilitychange', () => {
  isTabHidden = document.hidden;
  if (!isTabHidden) {
    lastTime = performance.now();
  }
});

const LOBBY_IDLE_CAP_MS = 1000 / 32; // 30 fps thermal cap when idle in lobby
const FPS_CAP_KEY = 'nitrox_fps_cap';
let userFpsCap = Number(localStorage.getItem(FPS_CAP_KEY) ?? 60);
let frameCapMs = userFpsCap > 0 ? 1000 / (userFpsCap + 2) : 0;
const fpsCapSelect = document.getElementById('fpsCapSelect');
if (fpsCapSelect) {
  fpsCapSelect.value = String(userFpsCap);
  fpsCapSelect.addEventListener('change', () => {
    userFpsCap = Number(fpsCapSelect.value);
    localStorage.setItem(FPS_CAP_KEY, String(userFpsCap));
    frameCapMs = userFpsCap > 0 ? 1000 / (userFpsCap + 2) : 0;
  });
}
const dlClearCacheBtn = document.getElementById('dlClearCacheBtn');
const dlDownloadHdBtn = document.getElementById('dlDownloadHdBtn');
const dlVerifyHdBtn = document.getElementById('dlVerifyHdBtn');
const dlHdState = document.getElementById('dlHdState');
const dlStorageInfo = document.getElementById('dlStorageInfo');
const dlHdBarWrap = document.getElementById('dlHdBarWrap');
const dlHdBar = document.getElementById('dlHdBar');
const dlStatusMsg = document.getElementById('dlStatusMsg');
let dlAbortCtrl = null;
let dlPausedPartial = false;

async function refreshStorageLabel() {
  if (!dlStorageInfo) return;
  const st = await getStorageInfo();
  if (st.freeMB !== null) {
    dlStorageInfo.textContent = `${(st.freeMB / 1024).toFixed(1)} GB free (${(st.usageMB / 1024).toFixed(2)} GB used)`;
  } else {
    dlStorageInfo.textContent = 'Available (estimate unsupported)';
  }
}
refreshStorageLabel();

function syncDownloadsUi() {
  const saved = getPackStatus();
  if (saved?.installed) {
    if (saved.mode === 'hybrid-stream') {
      if (dlHdState) dlHdState.textContent = `${saved.cachedMB} MB cached + Stream · Installed`;
    } else {
      if (dlHdState) dlHdState.textContent = `${(saved.bytes / 1073741824).toFixed(2)} GB · Installed (${saved.totalFiles} files)`;
    }
    if (dlDownloadHdBtn) dlDownloadHdBtn.textContent = 'Re-check';
    if (dlVerifyHdBtn) dlVerifyHdBtn.style.display = 'inline-block';
    if (dlStatusMsg) dlStatusMsg.textContent = isHdPreset(getActivePreset().id)
      ? (saved.mode === 'hybrid-stream'
        ? `HD Pack ACTIVE (Hybrid: ${saved.cachedMB} MB cached offline + remaining streams on-demand).`
        : 'HD Real-World Pack ACTIVE on this preset.')
      : 'HD Pack ready. Switch to EXT or 4K to activate (LOW–ULTRA stay on Core).';
  } else {
    if (dlHdState) dlHdState.textContent = '1.92 GB · 2,682 files';
    if (dlDownloadHdBtn) dlDownloadHdBtn.textContent = dlPausedPartial ? 'Resume' : 'Download';
    if (dlVerifyHdBtn) dlVerifyHdBtn.style.display = 'none';
    if (dlStatusMsg) dlStatusMsg.textContent = 'Required only for EXTREME & 4K NATIVE. LOW–ULTRA always use bundled Core.';
  }
}
syncDownloadsUi();

if (dlDownloadHdBtn) {
  dlDownloadHdBtn.addEventListener('click', async () => {
    if (dlAbortCtrl) {
      dlAbortCtrl.abort();
      dlAbortCtrl = null;
      dlPausedPartial = true;
      dlDownloadHdBtn.textContent = 'Resume';
      if (dlStatusMsg) dlStatusMsg.textContent = 'Paused — cached files kept for instant resume.';
      return;
    }
    dlAbortCtrl = new AbortController();
    dlDownloadHdBtn.textContent = 'Pause';
    if (dlHdBarWrap) dlHdBarWrap.style.display = 'block';
    if (dlHdBar) dlHdBar.style.width = '1%';
    try {
      const state = await downloadHdPack({
        signal: dlAbortCtrl.signal,
        isDrivingFast: () => gamePhase === 'racing' && speed > 0.8,
        onProgress: ({ loadedBytes, totalBytes, completedFiles, totalFiles, pct, speedMBs }) => {
          if (dlHdBar) dlHdBar.style.width = `${pct}%`;
          if (dlStatusMsg) {
            const sp = speedMBs > 0 ? ` · ${speedMBs} MB/s` : '';
            dlStatusMsg.textContent = `Downloading HD Pack: ${pct}% (${(loadedBytes / 1048576).toFixed(0)}/${(totalBytes / 1048576).toFixed(0)} MB · ${completedFiles}/${totalFiles})${sp}`;
          }
        },
      });
      dlPausedPartial = false;
      if (dlHdBar) dlHdBar.style.width = '100%';
      syncDownloadsUi();
      if (dlStatusMsg) {
        dlStatusMsg.textContent = state.mode === 'hybrid-stream'
          ? `Hybrid Pack ready: ${state.cachedMB} MB cached offline + remaining streams on-demand.`
          : `Verified & cached ${state.totalFiles} files (${state.mb} MB).`;
      }
      refreshStorageLabel();
      if (isHdPreset(getActivePreset().id)) {
        syncHdTier(getActivePreset());
      }
    } catch (err) {
      if (err?.name !== 'AbortError' && dlStatusMsg) {
        dlStatusMsg.textContent = `Download interrupted: ${err?.message || 'network error'} — click Resume.`;
      }
      dlPausedPartial = true;
      dlDownloadHdBtn.textContent = 'Resume';
    } finally {
      dlAbortCtrl = null;
    }
  });
}
if (dlVerifyHdBtn) {
  dlVerifyHdBtn.addEventListener('click', async () => {
    if (dlStatusMsg) dlStatusMsg.textContent = 'Verifying SHA-256 integrity across cached pack…';
    try {
      const res = await verifyHdPack({
        onProgress: ({ checked, missing, corrupt, total }) => {
          if (dlStatusMsg) dlStatusMsg.textContent = `Verifying ${checked + missing}/${total} (missing ${missing}, corrupt ${corrupt})…`;
        },
      });
      if (dlStatusMsg) {
        dlStatusMsg.textContent = res.ok
          ? `SHA-256 OK — all ${res.checked}/${res.total} cached entries intact.`
          : `Integrity issue: ${res.missing} missing, ${res.corrupt} corrupt — click Download to repair.`;
      }
    } catch (e) {
      if (dlStatusMsg) dlStatusMsg.textContent = `Verify failed: ${e?.message || 'error'}`;
    }
  });
}
if (dlClearCacheBtn) {
  dlClearCacheBtn.addEventListener('click', async () => {
    if (dlAbortCtrl) { dlAbortCtrl.abort(); dlAbortCtrl = null; }
    await deleteHdPack();
    dlPausedPartial = false;
    if (dlHdBarWrap) dlHdBarWrap.style.display = 'none';
    syncHdTier(getActivePreset());
    syncDownloadsUi();
    refreshStorageLabel();
    if (dlStatusMsg) dlStatusMsg.textContent = 'HD Pack deleted — Core (41 MB) remains ready.';
  });
}
let isWindowFocused = !document.hidden;
window.addEventListener('blur', () => { isWindowFocused = false; });
window.addEventListener('focus', () => { isWindowFocused = true; lastTime = performance.now(); });
renderer.shadowMap.autoUpdate = false;

function animate() {
  requestAnimationFrame(animate);
  if (isTabHidden) return;
  if (gamePhase === 'paused') return;
  if (gamePhase === 'lobby' && !isWindowFocused) return;

  const now = performance.now();
  const elapsedMs = now - lastTime;
  const activeCap = (gamePhase === 'lobby' && !lobbyTurntable.isUserRotating()) ? LOBBY_IDLE_CAP_MS : frameCapMs;
  if (elapsedMs < activeCap) return;
  _frameIdx++;

  // Shadow cadence scaling: cuts shadow-pass GPU work by 50-66% on HIGH/MEDIUM/COOL
  const pId = getActivePreset().id;
  const shadowCadence = pId === 'COOL' || pId === 'MEDIUM' ? 3 : pId === 'HIGH' ? 2 : 1;
  if (renderer.shadowMap.enabled && (_frameIdx % shadowCadence === 0)) {
    renderer.shadowMap.needsUpdate = true;
  }

  const dt = Math.min(elapsedMs / 1000, 0.05);
  lastTime = now;
  const step = dt * 60;
  const elapsedSec = now * 0.001;

  // Only feed frame time to the quality governor while actively racing
  // (never during the intentionally 30 fps idle lobby thermal cap!)
  if (gamePhase !== 'lobby') reportFrameTime(dt);

  const instantFps = dt > 0 ? 1 / dt : 60;
  fpsSmooth = fpsSmooth * 0.9 + instantFps * 0.1;
  const fpsInt = Math.round(fpsSmooth);
  if (fpsInt !== lastFpsVal || Math.floor(elapsedSec * 2) !== Math.floor((elapsedSec - dt) * 2)) {
    lastFpsVal = fpsInt;
    const st = getRendererStats();
    const triK = Math.round(st.triangles / 1000);
    const heapTxt = st.heapMB !== null ? ` · Heap ${st.heapMB}MB` : '';
    const vramMB = hdLoader.isActive() ? hdLoader.getVramStats().vramMB : 0;
    setAssetProofVram(vramMB, getAdaptiveScale ? getAdaptiveScale() : 1.0);
    const proofSnap = getAssetProofSnapshot();
    fpsUI.innerText = `FPS : ${fpsInt} · ${st.frameMs}ms | DC ${st.calls} · Tri ${triK}k · Tex ${st.textures}${heapTxt}\n${formatAssetProofText()}`;
    window.__NITRO_STATS__ = { fps: fpsInt, ...st, presetId: getActivePreset().id, assetProof: proofSnap, sim: simClock.getState() };
  }

  const envMode = ENVIRONMENT_MODES[envModeIdx];
  const carMaxSpeed = selectedCar.topSpeedKMH / BASE_SPEED_KMH_UNIT;
  const carBoostMaxSpeed = selectedCar.boostMaxKMH / BASE_SPEED_KMH_UNIT;

  // ======================
  // 1. SIDE-DOCKED AUTOMOTIVE SHOWROOM + 3D RIDER + 360° MOUNTAIN VALLEY
  // ======================
  if (gamePhase === 'lobby') {
    const f0 = getRoadFrameInto(_frame0, 0, 0);
    setOutdoorWorldVisible(false);
    lighting.setShowcaseMode(true, f0.x, f0.y, true);
    const activeTheme = lobbyShowroom.getTheme();
    GARAGE_BG_COLOR.setHex(activeTheme.bgHex);
    scene.background = GARAGE_BG_COLOR;
    if (scene.fog) {
      scene.fog.color.setHex(activeTheme.fogHex);
      scene.fog.density = activeTheme.fogDensity;
    }

    const remoteList = Array.from(remoteRacers.values());
    const totalShowroom = 1 + remoteList.length;
    const slotSpacing = totalShowroom > 1 ? Math.min(6.4, 24 / totalShowroom) : 0;
    const localSlotX = totalShowroom > 1 ? -(totalShowroom - 1) * 0.5 * slotSpacing : 0.35;
    // Keep rider fixed safely on the spotlit display pad OFF the spinning turntable!
    const localRiderX = totalShowroom > 1 ? localSlotX - 4.4 : -5.25;

    // Stage 1: rotating turntable driven by lobbyTurntable controller
    const ttAngle = lobbyTurntable.update(dt, currentMenuScreen, reduceMotionEnabled);
    lobbyShowroom.setTurntableAngle(ttAngle);
    document.body.classList.toggle('garage-rotating', currentMenuScreen === 'garage' && lobbyTurntable.isUserRotating());

    carGroup.position.set(f0.x + localSlotX, f0.y, 0);
    carGroup.rotation.set(f0.pitch, f0.yaw + ttAngle, 0);
    roofGroup.visible = true;
    seatedDriverGroup.visible = false;
    carGroup.visible = true;

    for (const w of spinWheels) {
      w.rotation.x -= dt * 0.15;
    }

    const remoteSlots = [];
    for (let i = 0; i < remoteList.length; i++) {
      const r = remoteList[i];
      const slotX = ((i + 1) - (totalShowroom - 1) * 0.5) * slotSpacing;
      const rCar = r.carAsset.carGroup;
      rCar.visible = r.carAsset.isActiveModelReady();
      rCar.position.set(f0.x + slotX, f0.y, 0);
      rCar.rotation.set(f0.pitch, f0.yaw, 0);
      r.carAsset.updateNitroFX(false, false, dt, elapsedSec);
      for (const w of r.carAsset.spinWheels) {
        w.rotation.x -= dt * 0.45;
      }
      remoteSlots.push({
        id: r.id,
        gender: r.gender || 'male',
        offsetX: slotX - 2.35,
        offsetZ: 0.55,
      });
    }

    riderAsset.updateShowcase(f0, dt, localRiderX, remoteSlots);

    // Stage 3: cinematic camera rig (intro fly-through, hero drift, Garage orbit, Trophies/Leaderboard/Settings angles)
    lobbyCameraRig.update(dt, elapsedSec, {
      centerX: f0.x,
      groundY: f0.y,
      remoteCount: remoteList.length,
    });
    lobbyShowroom.setGarageDoorOpen(lobbyCameraRig.getLaunchProgress());

    // Update the Stage 1/2 enclosed showroom-garage hall & animate brand wall/skyline/LEDs/dust
    lobbyShowroom.update(elapsedSec, dt, f0.x, f0.y, camera.position.x * 0.08);
    playerCar.updateNitroFX(false, false, dt, elapsedSec);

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
    setDynamicEffects({ speedRatio: 0, nitro: 0, warmth: envMode.warmth ?? 0 });
    lobbyShowroom.renderPlanarReflection(camera);
    // Expose projected screen bounds for automated UI-coverage & no-UI-zone QA
    window.__NITRO_LOBBY_DEBUG__ = {
      screen: currentMenuScreen,
      turntableDeg: Math.round(((ttAngle * 180) / Math.PI) % 360),
      carRect: lobbyCameraRig.projectBoxToScreen(new THREE.Box3().setFromObject(carGroup)),
      brandRect: lobbyCameraRig.projectBoxToScreen(
        new THREE.Box3(
          new THREE.Vector3(f0.x - 7.8, f0.y + 3.4, -14.7),
          new THREE.Vector3(f0.x + 3.2, f0.y + 8.3, -14.0)
        )
      ),
    };
    renderFrame();
    return;
  }

  lobbyShowroom.hide();
  lobbyCameraRig.clearViewOffset();
  document.body.classList.remove('garage-rotating');
  setOutdoorWorldVisible(true);
  lighting.setShowcaseMode(false);

  // ======================
  // 2. MULTIPLAYER COUNTDOWN
  // ======================
  if (gamePhase === 'countdown') {
    const remSec = (countdownEndMs - performance.now()) / 1000;
    const sec = Math.ceil(remSec);
    countdownUI.innerText = sec >= 1 ? String(sec) : 'GO!';
    if (remSec <= -0.35) {
      countdownUI.style.display = 'none';
      gamePhase = 'racing';
      raceStartTimestamp = performance.now();
      showStuntBanner(`🏁 GO! ${selectedCar.name.toUpperCase()}`, 1.4);
    }

    const f0 = getRoadFrameInto(_frame0, roadDistance, 0);
    carGroup.position.set(f0.x + playerLaneX, f0.y, 0);
    carGroup.rotation.set(f0.pitch, f0.yaw, 0);

    for (const r of remoteRacers.values()) {
      const fr = getRoadFrameInto(_frameTmp, roadDistance, 0);
      r.carAsset.carGroup.position.set(fr.x + r.state.laneX, fr.y, 0);
      r.carAsset.carGroup.rotation.set(fr.pitch, fr.yaw, 0);
    }

    camera.position.set(f0.x + playerLaneX, f0.y + 3.9, 10.8);
    camera.lookAt(f0.x + playerLaneX, f0.y + 1.2, -56);

    terrainAsset.update(roadDistance, envMode.isSnow);
    roadAsset.update(roadDistance, 0, 0, sound);
    riverAsset.update(roadDistance, elapsedSec, envMode);
    guardrailAsset.update(roadDistance, 0);
    streetlightAsset.update(roadDistance, 0, 0, sound, envMode.isNightLight);
    treeAsset.update(roadDistance, 0, 0, playerLaneX, sound, getActivePreset().foliageRatio);
    mountainDecorAsset.update(roadDistance, 0, dt, envMode.isNightLight, envMode.isSnow);
    rampAsset.update(roadDistance, 0, dt);
    drawMinimap();

    lighting.updateShadowTarget(carGroup.position.x);
  lighting.updateCSM();
    setDynamicEffects({ speedRatio: 0, nitro: 0, warmth: envMode.warmth ?? 0 });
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
    if (crashTrauma > 0) crashTrauma = Math.max(0, crashTrauma - dt * 2.4);
    if (crashFlashAlpha > 0) {
      crashFlashAlpha = Math.max(0, crashFlashAlpha - dt * 2.5);
      crashFlashUI.style.opacity = String(crashFlashAlpha);
    }
    updateParticles(dt, step);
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
    if (isMultiplayer && now - lastPodiumRefreshMs > 280) {
      lastPodiumRefreshMs = now;
      for (const [rid, r] of remoteRacers.entries()) {
        const latest = mpClient.remoteStates.get(rid);
        if (latest) {
          r.state.targetRoadDistance = latest.d ?? r.state.targetRoadDistance;
          r.state.speedKMH = latest.s ?? 0;
          r.state.kos = latest.ko ?? r.state.kos;
          if (latest.fin) {
            r.state.finished = true;
            r.state.finishTime = latest.ft || r.state.finishTime;
          }
          if (latest.dnf) r.state.dnf = true;
        }
        r.state.roadDistance += (r.state.targetRoadDistance - r.state.roadDistance) * 0.35;
      }
      refreshMultiplayerResultsUI();
    }
    if (!isMultiplayer && score > bestScore) {
      bestScore = Math.floor(score);
      bestScoreUI.innerText = 'Best : ' + bestScore;
      localStorage.setItem('highScore', bestScore);
    }
    setDynamicEffects({ speedRatio: 0, nitro: 0, warmth: envMode.warmth ?? 0 });
    renderFrame();
    return;
  }

  // ======================
  // 3. RACING — FIXED-STEP SIMULATION (60 Hz, see src/core/fixedStep.js)
  // ======================
  // The racing update runs on a fixed-step accumulator: the same
  // simulated second is integrated in the same number of 1/60 s steps
  // regardless of display rate, so physics/scoring no longer depend on
  // the player's monitor. Steps are clamped (max 5/frame); excess time
  // is dropped, never spiral-of-death chased. Rendering happens once
  // per rAF after stepping — no interpolation (documented in
  // fixedStep.js: at a 60 Hz step rate it buys nothing).
  // Lobby, countdown, pause and game-over stay on the variable-rate
  // path above: lobby/countdown are cosmetic or wall-clock driven, and
  // multiplayer timing (startAt countdown, state packets) is untouched
  // — MP races step locally at 60 Hz and still send state per step via
  // the existing throttled sendRaceState, protocol unchanged.
  const steps = simClock.advance(dt);
  for (let i = 0; i < steps; i++) {
    stepSimulation(i === steps - 1);
    if (gamePhase !== 'racing') break;
  }
  renderFrame();
}

// One fixed 1/60 s simulation step of the racing update. Extracted
// verbatim from the old variable-dt animate() body: every `dt` below is
// the fixed step and `step` is exactly 1 (dt * 60), which is the rate
// the game's tuning constants were built for. `isLastStep` marks the
// final step of a rendered frame for once-per-frame presentation work.
function stepSimulation(isLastStep) {
  const dt = FIXED_STEP_SEC;
  const step = dt * 60;
  const now = performance.now();
  const elapsedSec = now * 0.001;
  const envMode = ENVIRONMENT_MODES[envModeIdx];
  const carMaxSpeed = selectedCar.topSpeedKMH / BASE_SPEED_KMH_UNIT;
  const carBoostMaxSpeed = selectedCar.boostMaxKMH / BASE_SPEED_KMH_UNIT;

  if (isMultiplayer && mpBlinkTimer > 0) {
    mpBlinkTimer = Math.max(0, mpBlinkTimer - dt);
    const camMode = CAMERA_VIEWS[camViewIdx].mode;
    carGroup.visible = camMode === 'chase' || camMode === 'far'
      ? Math.floor(mpBlinkTimer * 16) % 2 === 0
      : true;
  } else {
    carGroup.visible = true;
  }

  if (crashTrauma > 0) crashTrauma = Math.max(0, crashTrauma - dt * 2.4);
  if (crashFlashAlpha > 0) {
    crashFlashAlpha = Math.max(0, crashFlashAlpha - dt * 2.5);
    crashFlashUI.style.opacity = String(crashFlashAlpha);
  }

  const brakePressed = keys['ArrowDown'] || keys['s'] || keys['S'];
  const accelPressed = keys['ArrowUp'] || keys['w'] || keys['W'];
  const nitroDisabled = isMultiplayer && activeMpSettings.nitroMode === 'off';
  const nitroUnlimited = isMultiplayer && activeMpSettings.nitroMode === 'unlimited';
  if (nitroDisabled) nitroFuel = 0;
  else if (nitroUnlimited) nitroFuel = 100;
  const nitroPressed = !nitroDisabled && keys['Space'] && (nitroUnlimited || nitroFuel > 1) && speed > 0.1;
  const shiftPressed = keys['ShiftLeft'] || keys['ShiftRight'];

  const leftPressed = keys['ArrowLeft'] || keys['a'] || keys['A'];
  const rightPressed = keys['ArrowRight'] || keys['d'] || keys['D'];
  const steerInput = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
  const steering = steerInput !== 0;

  if (boostPadTimer > 0) boostPadTimer = Math.max(0, boostPadTimer - dt);
  if (slamBoostTimer > 0) slamBoostTimer = Math.max(0, slamBoostTimer - dt);
  if (combatHitCooldown > 0) combatHitCooldown = Math.max(0, combatHitCooldown - dt);
  const boostPadActive = boostPadTimer > 0;

  if (nitroPressed) {
    speed += nitroAcceleration * selectedCar.nitroAccelMult * step;
    if (!nitroUnlimited) {
      nitroFuel = Math.max(0, nitroFuel - 23 * dt);
    }
  } else if (boostPadActive) {
    speed += nitroAcceleration * selectedCar.accelRate * 1.15 * step;
  } else {
    if (accelPressed) {
      speed += turboAcceleration * selectedCar.accelRate * step;
    } else if (speed < cruiseSpeed) {
      speed += autoAcceleration * selectedCar.accelRate * step;
    } else if (speed > carMaxSpeed) {
      speed -= 0.0055 * step;
    } else if (speed > cruiseSpeed) {
      speed -= 0.0022 * step;
    }
  }

  // Speed-sensitive braking weighted by per-car brakePower
  const carBrakeMult = selectedCar.brakePower || 1.0;
  if (brakePressed && !steering) {
    speed -= brakingForce * carBrakeMult * step;
  } else if (brakePressed && steering) {
    speed -= brakingForce * 0.25 * carBrakeMult * step;
  }

  const currentCap = nitroPressed || boostPadActive ? carBoostMaxSpeed : carMaxSpeed;
  speed = Math.max(0, Math.min(currentCap, speed));
  nitroBarUI.style.width = `${nitroFuel}%`;
  nitroBarUI.classList.toggle('nitro-active', nitroPressed || boostPadActive);
  speedometerUI.classList.toggle('nitro-active', nitroPressed || boostPadActive);

  tailLightMat.emissiveIntensity = brakePressed ? 5.6 : 1.7;

  // Ramps, Speed Pads, Nitro Cylinders & Hazards
  const rampEval = rampAsset.evaluatePlayerInteraction(playerLaneX, playerRelY);
  const roadGroundY = rampEval.groundHeight;
  let airborne = playerRelY > roadGroundY + 0.09 || playerVelY > 0.1;

  if (rampEval.boostTriggered) {
    boostPadTimer = 2.2;
    speed = Math.min(carBoostMaxSpeed, Math.max(speed + 0.36, carBoostMaxSpeed * 0.94));
    score += 600;
    sound.playBoostPad();
    showStuntBanner('⚡ SPEED BOOST PAD! +600', 1.4);
  }

  if (rampEval.nitroPickup) {
    nitroFuel = Math.min(100, nitroFuel + 50);
    score += 350;
    sound.playNitroPickup();
    showStuntBanner('🔋 N₂O CYLINDER! +50% NITRO', 1.4);
    const fn = getRoadFrameInto(_frameTmp, roadDistance, 0);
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

  if (rampEval.barrelHit) {
    crashTrauma = Math.max(crashTrauma, 0.52);
    speed = Math.max(0.18, speed * 0.76);
    score += 300;
    sound.playCrash();
    showStuntBanner('💥 EXPLOSIVE BARREL SMASH! +300', 1.2);
    const fb = getRoadFrameInto(_frameTmp, roadDistance, 0);
    spawnCrashExplosion(fb.x + playerLaneX, fb.y + playerRelY, -1.5);
  }

  if (rampEval.smashHit) {
    crashTrauma = Math.max(crashTrauma, 0.35);
    speed = Math.max(0.2, speed * 0.84);
    score += 200;
    sound.playLandingThud(0.95);
    showStuntBanner('🚧 BARRIER SHATTERED! +200', 1.1);
    const fs = getRoadFrameInto(_frameTmp, roadDistance, 0);
    for (let k = 0; k < 18; k++) {
      spawnParticle(fs.x + playerLaneX + (Math.random() - 0.5) * 2.5, fs.y + 0.7, -1.2, k % 2 === 0 ? 0xf97316 : 0xf8fafc, (Math.random() - 0.5) * 0.35, 0.1 + Math.random() * 0.2, 0.12, 0.45, 0.9, false, 0.9);
    }
  }

  if (rampEval.hazardHit) {
    handlePlayerCrash('BARRICADE IMPACT');
    if (gamePhase !== 'racing') return;
  }

  if (airborne) {
    playerVelY -= GRAVITY * gravityScale(playerVelY) * dt;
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
        const fLand = getRoadFrameInto(_frameTmp, roadDistance, 0);
        spawnDustBurst(
          fLand.x + playerLaneX,
          fLand.y + playerRelY + 0.15,
          1.5,
          landingDustCount(impact),
          impact
        );
      }
      if (airTime > 0.35) {
        const airBonus = Math.floor(airTime * 1400);
        score += airBonus;
        showStuntBanner(`🚀 AIR TIME ${airTime.toFixed(1)}s! +${airBonus}`, 1.7);
        const airBoostPct = Math.min(22, Math.round(airTime * 14));
        grantNitroReward('airtime', '🛫 AIRTIME', airBoostPct, 2.2);
        justLandedTimer = 0.45;
      }
      airTime = 0;
      lastRamp = null;
      airForwardRef = 0;
    }
  } else {
    if (rampEval.onRamp) {
      playerRelY = rampEval.groundHeight;
      lastRamp = rampEval.onRamp;
      lastRampAngle = rampEval.rampAngle;

      if (!rampEval.frontOnRamp && rampEval.rearOnRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        const launch = computeRampLaunch(lastRamp, lastRampAngle, speed, playerRelY);
        playerVelY = launch.velY;
        airForwardRef = launch.forwardRef;
        suspVelY += launch.rebound;
        airborne = true;
        airTime = 0.02;
        sound.playRampLaunch(isMega);
        showStuntBanner(isMega ? '🔥 MEGA RAMP LAUNCH!' : '⚡ LAUNCH JUMP!', 1.5);
        const fLip = getRoadFrame(roadDistance, 0);
        spawnDustBurst(fLip.x + playerLaneX, fLip.y + playerRelY, 1.5, TAKEOFF_DUST_COUNT, 6);
        lastRamp = null;
      }
    } else {
      if (lastRamp && playerRelY > 0.55) {
        const isMega = lastRamp.kind === 'mega';
        const launch = computeRampLaunch(lastRamp, lastRampAngle, speed, playerRelY);
        playerVelY = launch.velY;
        airForwardRef = launch.forwardRef;
        suspVelY += launch.rebound;
        airborne = true;
        airTime = 0.02;
        sound.playRampLaunch(isMega);
        showStuntBanner(isMega ? '🔥 MEGA RAMP LAUNCH!' : '⚡ LAUNCH JUMP!', 1.5);
        const fLip = getRoadFrame(roadDistance, 0);
        spawnDustBurst(fLip.x + playerLaneX, fLip.y + playerRelY, 1.5, TAKEOFF_DUST_COUNT, 6);
      } else {
        playerRelY = 0;
      }
      lastRamp = null;
      if (!airborne) playerVelY = 0;
    }
  }

  // Clean landing reward right after touch-down if aligned cleanly on road
  if (justLandedTimer > 0) {
    justLandedTimer -= dt;
    if (!airborne && Math.abs(playerLaneX) < GRASS_WARN_X && Math.abs(headingOffset) < 0.22) {
      justLandedTimer = 0;
      grantNitroReward('clean_land', '🛬 CLEAN LANDING', 10, 2.5);
    }
  }

  const onGrass = !airborne && Math.abs(playerLaneX) > GRASS_WARN_X;

  // Suspension spring-damper + subtle high-speed surface roughness feedback.
  // Climbing a ramp progressively loads the spring (rest offset sinks with
  // climb progress); the stored load is released as rebound at the lip.
  const roadRoughness = !airborne && speed > 0.1
    ? Math.sin(roadDistance * 0.42) * (onGrass ? 0.42 : 0.045) * (speed / carMaxSpeed)
    : 0;
  const suspRestOffset =
    !airborne && rampEval.onRamp
      ? -0.16 * rampLoadProgress(roadGroundY, rampEval.onRamp.height)
      : 0;
  suspVelY += (-(suspOffsetY - suspRestOffset) * 95 - suspVelY * 14 + roadRoughness * 18) * dt;
  suspOffsetY += suspVelY * dt;

  // Authentic Bicycle Slip-Angle, Speed-Sensitive Steering, Yaw & Weight-Transfer Dynamics
  const vNorm = Math.min(1.25, speed / Math.max(0.35, carMaxSpeed));
  const steerSpeedMult = selectedCar.steerSpeedMult || 1.0;
  const surfaceGrip = (envMode.isSnow ? 0.78 : envMode.isRain ? 0.85 : 1.0) * (onGrass ? 0.65 : 1.0);
  const frontGrip = (selectedCar.frontGrip || 1.1) * surfaceGrip;
  const rearGrip = (selectedCar.rearGrip || 1.1) * surfaceGrip;
  const aeroGrip = 1.0 + (selectedCar.aeroDownforce || 1.0) * vNorm * vNorm * 0.26;
  const rollStiff = selectedCar.rollStiffness || 1.1;
  const oversteerBias = selectedCar.oversteerBias || 0.2;

  // Progressive steering angle with high-speed stability taper
  const steerRate = steering ? 8.5 * steerSpeedMult : 11.5;
  steerAngleState += (steerInput - steerAngleState) * Math.min(1, dt * steerRate);

  const wantDrift = !airborne && speed > 0.26 && (shiftPressed || (brakePressed && steering));
  const curDriftSign = steerInput !== 0 ? steerInput : Math.sign(-driftAngle);

  if (wantDrift && steering) {
    if (!isDrifting && lastDriftSign !== 0 && lastDriftSign !== steerInput && (performance.now() * 0.001 - lastDriftExitTime) < 1.55) {
      grantNitroReward('drift_chain', '🌀 DRIFT CHAIN', 15, 4.0);
    }
    isDrifting = true;
    const targetSlip = -steerInput * (0.38 + oversteerBias * 0.34);
    driftAngle += (targetSlip - driftAngle) * Math.min(1, dt * (7.5 + frontGrip));
    lastDriftSign = curDriftSign;
  } else {
    driftAngle *= Math.pow(0.84, step);
    if (isDrifting && Math.abs(driftAngle) < 0.085) {
      isDrifting = false;
      lastDriftExitTime = performance.now() * 0.001;
      if (driftPoints >= 60) {
        const banked = Math.floor(driftPoints);
        score += banked;
        showStuntBanner(`🔥 DRIFT BANKED +${banked}!`, 1.4);
        if (driftPoints >= 140) {
          grantNitroReward('drift_bank', '💨 DRIFT BONUS', Math.min(18, Math.round(driftPoints / 35)), 2.5);
        }
      }
      driftPoints = 0;
    }
  }

  // Centre-of-mass bicycle yaw rate: steering rotates the car's nose FIRST, then forward speed curves the path
  const speedSteerCap = THREE.MathUtils.lerp(1.0, 0.56, Math.min(1, vNorm * 0.92));
  const turnAuthority = (1.95 + selectedCar.handling * 0.85) * steerSpeedMult * speedSteerCap * frontGrip;
  const speedAuthority = Math.min(1.0, speed / 0.28);
  const steerYawTorque = -steerAngleState * turnAuthority * speedAuthority;
  const selfAlignTorque = -headingOffset * (steering ? 3.4 : 7.8 + vNorm * 2.4);
  const yawRate = steerYawTorque + selfAlignTorque + (isDrifting ? driftAngle * 2.2 : 0);
  const maxHeading = isDrifting ? 0.56 : 0.28;
  headingOffset = THREE.MathUtils.clamp(headingOffset + yawRate * dt, -maxHeading, maxHeading);

  // Forward velocity projected along car's rotated yaw heading (no 2D sideways crabbing)
  const forwardWorldSpeed = speed * WORLD_SPEED_MULT;
  const desiredLatVel = -Math.sin(headingOffset) * (0.65 + forwardWorldSpeed * 0.52) * aeroGrip * surfaceGrip;
  const latTraction = isDrifting ? 6.0 * rearGrip : 12.5 * rearGrip;
  lateralVel += (desiredLatVel - lateralVel) * Math.min(1, dt * latTraction);
  if (airborne) {
    lateralVel *= Math.pow(0.96, step);
  }
  playerLaneX += lateralVel * step;

  const driftIntensity = Math.min(1, Math.abs(driftAngle) / 0.44);
  if (isDrifting && driftIntensity > 0.25 && !airborne) {
    const mult = (1 + driftIntensity * 2).toFixed(1);
    driftPoints += speed * driftIntensity * 420 * dt;
    nitroFuel = Math.min(100, nitroFuel + driftIntensity * 9.0 * dt);
    showStuntBanner(`🔥 DRIFTING +${Math.floor(driftPoints)} (x${mult})`, 0.25);
  }

  // Front wheels + calipers steer smoothly with speed taper; interior steering wheel mirrors it
  const targetWheelSteer = isDrifting
    ? -steerAngleState * 0.18 + driftAngle * 0.52
    : -steerAngleState * (0.28 * speedSteerCap);
  currentSteerAngle += (targetWheelSteer - currentSteerAngle) * Math.min(1, dt * 13);
  for (const pivot of frontSteerPivots) {
    pivot.rotation.y = currentSteerAngle;
  }
  steeringWheelGroup.rotation.z = currentSteerAngle * 2.8;

  // Road bounds, Guardrail Deflection & Shoulder Warning
  if (Math.abs(playerLaneX) > ROAD_CLAMP_X) {
    const wallSign = Math.sign(playerLaneX);
    playerLaneX = wallSign * ROAD_CLAMP_X;
    lateralVel = -wallSign * 0.12;
    headingOffset *= 0.4;
    highSpeedHoldTimer = 0;
    if (speed > 0.25) {
      speed *= Math.pow(0.985, step);
      const fw = getRoadFrameInto(_frameTmp, roadDistance, 0);
      spawnParticle(fw.x + playerLaneX + wallSign * 1.1, fw.y + 0.55, 0.2, 0xfbbf24, -wallSign * 0.14, 0.08, 0.12, 0.22, 0.9, true, 0.95);
    }
  }
  if (onGrass) {
    grassTimer += dt;
    highSpeedHoldTimer = 0;
    speed *= Math.pow(0.975, step);
    warningUI.style.display = 'block';
    if (grassTimer >= 2.2) {
      handlePlayerCrash('OFF-ROAD WRECK');
      if (gamePhase !== 'racing') return;
    }
  } else {
    grassTimer = 0;
    warningUI.style.display = 'none';
  }

  const worldAdvance = speed * WORLD_SPEED_MULT * step;
  roadDistance += worldAdvance;
  const f0 = getRoadFrameInto(_frame0, roadDistance, 0);

  carGroup.position.set(
    f0.x + playerLaneX,
    f0.y + playerRelY,
    0
  );

  const targetPitch = airborne
    ? flightPitchTarget(playerVelY, airForwardRef)
    : rampEval.onRamp
      ? f0.pitch + rampEval.rampSlope
      : f0.pitch;
  airPitch += (targetPitch - airPitch) * (airborne ? 0.16 : 0.3) * step;

  carGroup.rotation.y = f0.yaw + headingOffset;
  carGroup.rotation.x = airPitch;
  carGroup.rotation.z = f0.bank * 0.45;

  // Longitudinal squat/dive + lateral suspension body roll driven by centripetal acceleration & rollStiffness
  const massFactor = (selectedCar.massKg || 1500) / 1500;
  const targetSuspPitch =
    ((nitroPressed || boostPadActive ? -0.042 : 0) + (brakePressed && !isDrifting ? 0.052 : 0)) * massFactor;
  const latAccelForce = THREE.MathUtils.clamp(-yawRate * (0.45 + vNorm * 0.55) - steerAngleState * vNorm * 0.5, -1.6, 1.6);
  const targetSuspRoll = (-latAccelForce * 0.072 - driftAngle * 0.085) / rollStiff;
  bodySuspGroup.position.y = suspOffsetY;
  bodySuspGroup.rotation.x += (targetSuspPitch - bodySuspGroup.rotation.x) * Math.min(1, dt * 11);
  bodySuspGroup.rotation.z += (targetSuspRoll - bodySuspGroup.rotation.z) * Math.min(1, dt * 11);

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
    const fs = getRoadFrameInto(_frameTmp, roadDistance, s.z);
    s.mesh.position.set(fs.x + s.laneX, fs.y + 0.03, s.z);
    s.mesh.rotation.set(fs.pitch, s.yaw, 0);
  }

  // Advanced Multi-Stage 3D Afterburner Plasma Plumes & Warp Streaks
  const activeFlame = nitroPressed || boostPadActive;
  playerCar.updateNitroFX(activeFlame, boostPadActive && !nitroPressed, dt, now * 0.001);

  if (activeFlame) {
    for (const ex of [-0.74, 0.74]) {
      spawnParticle(
        carGroup.position.x + ex + (Math.random() - 0.5) * 0.14,
        carGroup.position.y + 0.44 + (Math.random() - 0.5) * 0.1,
        3.55,
        boostPadActive && !nitroPressed ? 0xc084fc : Math.random() < 0.72 ? 0x38bdf8 : 0xfef08a,
        (Math.random() - 0.5) * 0.035,
        0.012,
        0.22 + speed * 0.2,
        0.14,
        1.05,
        true,
        0.9
      );
    }
  }

  const emittingSmoke = !airborne && ((isDrifting && driftIntensity > 0.22) || (brakePressed && speed > 0.25) || (onGrass && speed > 0.15) || ((envMode.isRain || envMode.isSnow) && speed > 0.25));
  if (emittingSmoke) {
    const pColor = onGrass
      ? (envMode.isSnow ? 0xeef6ff : 0x6b705c)
      : envMode.isSnow
        ? (isDrifting ? 0xf1f6fc : 0xdbeafe)
        : envMode.isRain
          ? 0xdbeafe
          : 0xe2e8f0;
    const pOp = isDrifting ? 0.42 : envMode.isSnow && onGrass ? 0.46 : 0.28;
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

  updateParticles(dt, step);

  // Camera follow (Forza-style FOV kick, speed-linked road micro-shake & trauma shake — respects Reduce Motion)
  const camCfg = CAMERA_VIEWS[camViewIdx];
  const speedRatioCam = Math.min(1, speed / Math.max(0.01, carBoostMaxSpeed));
  const fovKick = reduceMotionEnabled ? 0 : speedRatioCam * 20 + (nitroPressed || boostPadActive ? 7.5 : 0) + (airborne ? 5 : 0);
  const targetFov = camCfg.baseFov + fovKick;
  camera.fov += (targetFov - camera.fov) * 0.08 * step;
  camera.updateProjectionMatrix();

  const microRoadShake = speedRatioCam > 0.35 ? Math.pow((speedRatioCam - 0.35) / 0.65, 1.5) * 0.022 : 0;
  const rawShake = microRoadShake + (nitroPressed || boostPadActive ? 0.042 : 0) + (onGrass ? 0.085 : 0) + (isDrifting ? 0.022 : 0) + crashTrauma * 0.42;
  const shake = reduceMotionEnabled ? 0 : rawShake;
  const shakeX = shake ? (Math.random() - 0.5) * shake : 0;
  const shakeY = shake ? (Math.random() - 0.5) * shake : 0;

  roofGroup.visible = camCfg.mode !== 'cockpit';
  seatedDriverGroup.visible = camCfg.mode !== 'cockpit' && camCfg.mode !== 'bonnet';

  const airLookDip = Math.min(9.5, playerRelY * 1.15);

  const camOffsets = playerCar.getCameraOffsets();
  if (camCfg.mode === 'cockpit') {
    carGroup.updateMatrixWorld(true);
    const [cx, cy, cz] = camOffsets.cockpit;
    _cockpitCamPos.set(cx + shakeX * 0.2, cy + shakeY * 0.2, cz);
    _cockpitCamLook.set(cx, cy - 0.14 - airLookDip, -40);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else if (camCfg.mode === 'bonnet') {
    carGroup.updateMatrixWorld(true);
    const [bx, by, bz] = camOffsets.bonnet;
    _cockpitCamPos.set(bx + shakeX * 0.2, by + shakeY * 0.2, bz);
    _cockpitCamLook.set(bx, by - 0.22 - airLookDip, -44);
    carGroup.localToWorld(_cockpitCamPos);
    carGroup.localToWorld(_cockpitCamLook);
    camera.position.copy(_cockpitCamPos);
    camera.lookAt(_cockpitCamLook);
  } else {
    const airCamLift = Math.min(5.2, playerRelY * 0.65);
    const airPullBack = Math.min(4.8, playerRelY * 0.45);
    const camDist = camCfg.dist + airPullBack - (nitroPressed || boostPadActive ? 0.85 : 0);
    const camYawFollow = f0.yaw + headingOffset * 0.42;

    const desiredCamX = f0.x + playerLaneX - Math.sin(camYawFollow) * camDist;
    const desiredCamY = f0.y + playerRelY + camCfg.height + airCamLift - Math.sin(f0.pitch) * camDist * 0.6;
    const desiredCamZ = Math.cos(camYawFollow) * camDist;

    camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, 0.16 * step) + shakeX;
    camera.position.y += (desiredCamY - camera.position.y) * Math.min(1, 0.22 * step) + shakeY;
    camera.position.z = desiredCamZ;

    const fLook = getRoadFrameInto(_frameTmp, roadDistance, -camCfg.lookAhead);
    camera.lookAt(
      fLook.x + playerLaneX * 0.55 - headingOffset * 4.5,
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

  // Update 3D World Assets
  const speedRatio = speed / carMaxSpeed;
  const speedKMH = Math.floor(speed * BASE_SPEED_KMH_UNIT);
  const curBiome = getHighwayBiomeAtDistanceInto(_biome, roadDistance);
  if (curBiome.dominantLabel !== lastBiomeVal) {
    lastBiomeVal = curBiome.dominantLabel;
    lapBadgeUI.innerText = lastBiomeVal;
  }

  // Skill Boost Triggers: Sustained High-Speed Driving & Clean Cornering Apex
  if (!airborne && !onGrass && speed >= carMaxSpeed * 0.86) {
    highSpeedHoldTimer += dt;
    if (highSpeedHoldTimer >= 2.8) {
      highSpeedHoldTimer = 0;
      grantNitroReward('high_speed', '⚡ TOP SPEED CRUISE', 12, 5.5);
    }
  } else {
    highSpeedHoldTimer = Math.max(0, highSpeedHoldTimer - dt * 1.5);
  }

  if (!airborne && !onGrass && !isDrifting && speedKMH >= 165 && Math.abs(f0.dxds) > 0.022 && Math.abs(headingOffset) < 0.25) {
    cornerApexTimer += dt;
    if (cornerApexTimer >= 1.15) {
      cornerApexTimer = 0;
      grantNitroReward('corner_apex', '🎯 CLEAN CORNERING', 10, 3.8);
    }
  } else {
    cornerApexTimer = 0;
  }

  terrainAsset.update(roadDistance, envMode.isSnow);
  roadAsset.update(roadDistance, worldAdvance, speedRatio, sound, envMode.isSnow);
  riverAsset.update(roadDistance, elapsedSec, envMode);
  guardrailAsset.update(roadDistance, worldAdvance);
  streetlightAsset.update(roadDistance, worldAdvance, speedRatio, sound, envMode.isNightLight);
  treeAsset.update(roadDistance, worldAdvance, speedRatio, playerLaneX, sound, getActivePreset().foliageRatio, envMode.isSnow);
  skyCloudAsset.update(speed * 0.3, step);
  weatherAsset.update(envMode.isRain, envMode.isSnow, carGroup.position.x, speed * 0.25, step, isMobileControls);
  birdAsset.update(roadDistance, worldAdvance, dt, step, envMode.isNightLight, playerLaneX, sound);
  scenicSkyAsset.update(roadDistance, worldAdvance, dt, speed, step);
  helicopterAsset.update(roadDistance, worldAdvance, dt, step, envMode.isNightLight, playerLaneX, sound);
  roadsidePropsAsset.update(roadDistance, worldAdvance, speedKMH);
  const mountainEvents = mountainDecorAsset.update(roadDistance, worldAdvance, dt, envMode.isNightLight, envMode.isSnow);
  if (mountainEvents.rockslideTriggered && stuntBannerTimer <= 0) {
    showStuntBanner('🪨 MOUNTAIN ROCKSLIDE ON RIDGE!', 1.5);
  }
  rampAsset.update(roadDistance, worldAdvance, dt);
  if (hdWorld?.isActive()) {
    hdWorld.update(roadDistance, worldAdvance, dt, envMode, speedRatio, isDrifting);
  }

  // ======================
  // BOT TRAFFIC (SOLO + OPTIONAL MULTIPLAYER TRAFFIC)
  // ======================
  if (!isMultiplayer || activeMpSettings.trafficMode !== 'none') {
    const preset = getActivePreset();
    const maxBotCount = isMultiplayer
      ? trafficCars.length
      : Math.max(14, Math.round(trafficCars.length * (preset.trafficRatio ?? 1.0)));
    const maxBotDist = preset.drawDistance || 2400;
    const lodCutoff = preset.name === 'LOW' ? 110 : preset.name === 'MEDIUM' ? 140 : 185;
    const blinkPhase = Math.sin(now * 0.015) > 0;
    let isDraftingNow = false;
    for (let tIdx = 0; tIdx < trafficCars.length; tIdx++) {
      const traffic = trafficCars[tIdx];
      if (tIdx >= maxBotCount) {
        traffic.visible = false;
        continue;
      }
      if (!isMultiplayer) {
        traffic.visible = traffic.userData.z > -maxBotDist && traffic.userData.z < 95;
      }
      if (!traffic.visible) {
        if (!isMultiplayer) {
          traffic.userData.z += worldAdvance - traffic.userData.speed * TRAFFIC_SPEED_MULT * step;
          if (traffic.userData.z > 90 || traffic.userData.z < -3150) {
            resetTrafficPosition(traffic, 1400, Math.min(2700, maxBotDist), playerLaneX);
          }
        }
        continue;
      }
      const trafficAdvance = traffic.userData.speed * TRAFFIC_SPEED_MULT * step;
      traffic.userData.z += worldAdvance - trafficAdvance;
      const isFarLod = traffic.userData.z < -lodCutoff;
      traffic.userData.setLod?.(isFarLod);

      if (!isFarLod) {
        for (const w of traffic.userData.wheels) {
          w.rotation.x -= trafficAdvance / 0.45;
        }
      }

      let shiftingDir = 0;
      // Far-AI cadence gate (solo only): beyond FAR_AI_DIST a car's lane
      // decisions (ramp-dodge query + weaving) are imperceptible through fog
      // and distance, so they run every 4th frame, staggered per car.
      // Position integration, LOD, road-frame placement, recycling and the
      // near-player checks below still run every frame, and multiplayer
      // traffic is never gated. A gated car resumes full AI the frame it
      // re-enters FAR_AI_DIST — its z/lane state stayed coherent throughout,
      // and the dodge approach zone starts ~150 m before each ramp, so a
      // resuming car still has hundreds of metres to complete a dodge.
      const runLaneAi =
        isMultiplayer || traffic.userData.z >= -FAR_AI_DIST || ((_frameIdx + tIdx) & 3) === 0;
      const avoid = runLaneAi
        ? rampAsset.getClearLaneForTraffic(traffic.userData.laneX, traffic.userData.z)
        : null;
      if (avoid) {
        traffic.userData.targetX = avoid.escapeX;
        const xDiff = avoid.escapeX - traffic.userData.laneX;
        if (Math.abs(xDiff) > 0.05) {
          shiftingDir = Math.sign(xDiff);
          const dodgeSpeed = avoid.inOverlapZone ? 0.68 * step : 0.26 * step;
          traffic.userData.laneX += shiftingDir * Math.min(Math.abs(xDiff), dodgeSpeed);
        }
      } else if (runLaneAi && traffic.userData.canWeave && traffic.userData.z < -95 && traffic.userData.z > -1650) {
        traffic.userData.laneTimer -= dt;
        if (traffic.userData.laneTimer <= 0) {
          traffic.userData.laneTimer = 1.8 + Math.random() * 2.8;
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

      const ft = getRoadFrameInto(_frameTmp, roadDistance, traffic.userData.z);
      traffic.position.set(
        ft.x + traffic.userData.laneX,
        ft.y,
        traffic.userData.z
      );
      traffic.rotation.set(ft.pitch, ft.yaw - shiftingDir * 0.08, 0);

      const dx = traffic.userData.laneX - playerLaneX;
      const dz = traffic.userData.z;
      const absDx = Math.abs(dx);
      const pan = Math.max(-1, Math.min(1, dx / 18));

      // Real traffic LOD switching + behind-camera cull (was defined in trafficAssets.js but never called!)
      const isBehindOrTooFar = dz > 26 || dz < -(getActivePreset().drawDistance || 1850) * 0.85;
      traffic.visible = !isBehindOrTooFar;
      if (!isBehindOrTooFar && traffic.userData.setLod) {
        const lodDist = 82 * (getActivePreset().lodDistanceScale || 1.0);
        traffic.userData.setLod(dz < -lodDist);
      }

      // Slipstream / Drafting detection right behind moving traffic
      if (dz < -5.0 && dz > -34.0 && absDx < 2.25 && speedKMH > 125) {
        isDraftingNow = true;
      }

      if (!traffic.userData.honked && absDx < 3.4 && dz < -6 && dz > -34 && speed > traffic.userData.speed * 0.65) {
        traffic.userData.honked = true;
        sound.playTrafficHorn(pan);
      }

      if (!traffic.userData.passed && dz > 2.2 && dz < 18 && absDx < 18) {
        traffic.userData.passed = true;
        const rel = Math.min(1.2, Math.abs(worldAdvance - trafficAdvance) * 0.5);
        sound.playTrafficPassBy(pan, Math.max(0.35, rel));

        // Near Miss vs Clean High-Speed Overtake boost rewards
        if (absDx < 3.85 && speedKMH >= 135) {
          grantNitroReward('near_miss', '⚡ NEAR MISS', 11, 1.6);
        } else if (absDx < 7.2 && speedKMH >= 195) {
          grantNitroReward('overtake', '🏁 CLEAN OVERTAKE', 9, 2.4);
        }
      }

      if (traffic.userData.z > 90) {
        resetTrafficPosition(traffic, 1900, 2700, playerLaneX);
      } else if (traffic.userData.z < -3150) {
        resetTrafficPosition(traffic, 1400, 2400, playerLaneX);
      }

      if (checkTrafficCollision(playerLaneX, playerRelY, traffic)) {
        handlePlayerCrash('TRAFFIC COLLISION');
        if (gamePhase !== 'racing') return;
      }
    }

    if (isDraftingNow) {
      nitroFuel = Math.min(100, nitroFuel + 9.5 * dt);
      draftingTimer += dt;
      if (draftingTimer >= 1.1) {
        draftingTimer = 0;
        grantNitroReward('drafting', '🌬 SLIPSTREAM DRAFT', 10, 3.2);
      }
    } else {
      draftingTimer = 0;
    }
  }

  if (isMultiplayer) {
    // ======================
    // MULTI-FRIEND LIVE TELEMETRY & 3D NUMBER PLATE SYNC
    // ======================
    const standings = [
      {
        id: mpClient.localId,
        name: getLocalName(),
        carName: selectedCar.name,
        gender: riderGender,
        dist: roadDistance,
        km: distance,
        speedKMH,
        kos: localTakedowns,
        finished: localFinished,
        finishTime: localFinishTime,
        dnf: false,
        isSelf: true,
        color: '#38bdf8',
      },
    ];

    const interpRenderTime = now - 90;
    for (const [rid, r] of remoteRacers.entries()) {
      const latest = mpClient.remoteStates.get(rid);
      if (latest) {
        const rxT = latest._rxTime || now;
        if (!r.state.snapshots) r.state.snapshots = [];
        const snaps = r.state.snapshots;
        if (!snaps.length || snaps[snaps.length - 1].t < rxT) {
          snaps.push({
            t: rxT,
            d: latest.d ?? r.state.targetRoadDistance,
            lx: latest.lx ?? r.state.targetLaneX,
            y: latest.y ?? 0,
            s: latest.s ?? 0,
            da: latest.da ?? 0,
            p: latest.p ?? 0,
          });
          if (snaps.length > 10) snaps.shift();
        }
        r.state.targetRoadDistance = latest.d ?? r.state.targetRoadDistance;
        r.state.targetLaneX = latest.lx ?? r.state.targetLaneX;
        r.state.targetRelY = latest.y ?? 0;
        r.state.speedKMH = latest.s ?? 0;
        r.state.driftAngle = latest.da ?? 0;
        r.state.airPitch = latest.p ?? 0;
        r.state.nitro = !!latest.n;
        r.state.braking = !!latest.br;
        r.state.blinking = !!latest.bk;
        r.state.kos = latest.ko ?? 0;
      }

      const snaps = r.state.snapshots;
      let interpApplied = false;
      if (snaps && snaps.length >= 2) {
        let s0 = snaps[0];
        let s1 = snaps[snaps.length - 1];
        for (let si = 0; si < snaps.length - 1; si++) {
          if (snaps[si].t <= interpRenderTime && snaps[si + 1].t >= interpRenderTime) {
            s0 = snaps[si];
            s1 = snaps[si + 1];
            break;
          }
        }
        if (interpRenderTime <= s1.t && s1.t > s0.t) {
          const alpha = THREE.MathUtils.clamp((interpRenderTime - s0.t) / (s1.t - s0.t), 0, 1);
          r.state.roadDistance = THREE.MathUtils.lerp(s0.d, s1.d, alpha);
          r.state.laneX = THREE.MathUtils.lerp(s0.lx, s1.lx, alpha);
          r.state.relY = THREE.MathUtils.lerp(s0.y, s1.y, alpha);
          r.state.driftAngle = THREE.MathUtils.lerp(s0.da, s1.da, alpha);
          interpApplied = true;
        }
      }
      if (!interpApplied) {
        const rWorldAdv = r.state.dnf ? 0 : (r.state.speedKMH / BASE_SPEED_KMH_UNIT) * WORLD_SPEED_MULT * dt * 60;
        r.state.roadDistance += (r.state.targetRoadDistance - r.state.roadDistance) * 0.26 + rWorldAdv * 0.45;
        r.state.laneX += (r.state.targetLaneX - r.state.laneX) * 0.24 * step;
        r.state.relY += (r.state.targetRelY - r.state.relY) * 0.24 * step;
      }

      standings.push({
        id: rid,
        name: r.name,
        carName: getCarById(r.carId).name,
        gender: r.gender || 'male',
        dist: r.state.roadDistance,
        km: (r.state.roadDistance / WORLD_SPEED_MULT) * DIST_PER_SPEED_STEP,
        speedKMH: r.state.speedKMH,
        kos: r.state.kos || 0,
        finished: !!r.state.finished,
        dnf: !!r.state.dnf,
        finishTime: r.state.finishTime || 0,
        isSelf: false,
        color: r.dotColor,
      });

      const rRelZ = roadDistance - r.state.roadDistance;
      const inRange = rRelZ < 140 && rRelZ > -2600;
      const rCar = r.carAsset.carGroup;

      if (inRange) {
        rCar.visible = r.carAsset.isActiveModelReady() && (!r.state.blinking || Math.floor(now * 0.016) % 2 === 0);
        r.carAsset.plateGroup.visible = Math.abs(rRelZ) < 95;
        r.carAsset.updateNitroFX(r.state.nitro, false, dt, now * 0.001);

        const fr = getRoadFrameInto(_frameTmp, roadDistance, rRelZ);
        rCar.position.set(fr.x + r.state.laneX, fr.y + r.state.relY, rRelZ);
        rCar.rotation.y = fr.yaw + r.state.driftAngle;
        rCar.rotation.x = fr.pitch + r.state.airPitch;
        rCar.rotation.z = 0;
        r.carAsset.tailLightMat.emissiveIntensity = r.state.braking ? 5.6 : 1.7;

        for (const w of r.carAsset.spinWheels) {
          w.rotation.x -= ((r.state.speedKMH / BASE_SPEED_KMH_UNIT) * WORLD_SPEED_MULT * step) / 0.46;
        }
        if (r.state.nitro) {
          spawnParticle(rCar.position.x, rCar.position.y + 0.4, rRelZ + 3.4, 0x38bdf8, 0, 0.01, 0.2, 0.12, 0.95, true, 0.85);
        }

        // High-Energy Car-to-Car Combat Collision, Sparks & Takedown System!
        if (
          activeMpSettings.combatMode !== 'clean' &&
          mpBlinkTimer <= 0 &&
          !r.state.blinking &&
          !r.state.dnf &&
          combatHitCooldown <= 0 &&
          Math.abs(rRelZ) < 6.0 &&
          Math.abs(playerLaneX - r.state.laneX) < 2.65 &&
          Math.abs(playerRelY - r.state.relY) < 1.85
        ) {
          combatHitCooldown = 0.42;
          const pushDir = playerLaneX >= r.state.laneX ? 1 : -1;
          const attackerStrike = nitroPressed || boostPadActive || slamBoostTimer > 0 || Math.abs(lateralVel) > 0.24 || speedKMH > r.state.speedKMH + 45;

          playerLaneX = Math.max(-ROAD_CLAMP_X, Math.min(ROAD_CLAMP_X, playerLaneX + pushDir * 0.85));
          lateralVel = pushDir * 0.28;
          crashTrauma = Math.max(crashTrauma, 0.45);
          sound.playCrash();

          // Metal-on-metal collision spark eruption between both cars
          for (let sIdx = 0; sIdx < 20; sIdx++) {
            spawnParticle(
              (carGroup.position.x + rCar.position.x) * 0.5,
              carGroup.position.y + 0.7,
              rRelZ * 0.5,
              sIdx % 2 === 0 ? 0xfacc15 : 0xf97316,
              (Math.random() - 0.5) * 0.35,
              0.08 + Math.random() * 0.2,
              (Math.random() - 0.5) * 0.22,
              0.3,
              0.9,
              true,
              0.95
            );
          }

          if (attackerStrike) {
            localTakedowns++;
            score += 1500;
            nitroFuel = Math.min(100, nitroFuel + 35);
            koBadgeUI.innerText = `⚔️ ${localTakedowns} KO`;
            mpClient.sendCombatHit({
              targetId: rid,
              attackerId: mpClient.localId,
              attackerName: getLocalName(),
              pushX: -pushDir * 1.4,
              isTakedown: true,
            });
            showStuntBanner(`💥 TAKEDOWN ON ${r.name.toUpperCase()}! +1500 & +35% NITRO`, 1.8);
          } else {
            mpClient.sendCombatHit({
              targetId: rid,
              attackerId: mpClient.localId,
              attackerName: getLocalName(),
              pushX: -pushDir * 1.1,
              isTakedown: false,
            });
            showStuntBanner(`⚔️ SLAMMED ${r.name.toUpperCase()}!`, 1.1);
          }
        }
      } else {
        rCar.visible = false;
      }
    }

    // Sort & update Multiplayer Standings Leaderboard HUD (authoritative finishTime + dist)
    standings.sort((a, b) => {
      if (a.finished && b.finished) {
        const dtFin = (a.finishTime || 0) - (b.finishTime || 0);
        if (Math.abs(dtFin) > 0.001) return dtFin;
        return a.id.localeCompare(b.id);
      }
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
      const dd = b.dist - a.dist;
      if (Math.abs(dd) > 0.01) return dd;
      return a.id.localeCompare(b.id);
    });
    latestStandingsSnapshot = standings;
    const myRank = standings.findIndex((s) => s.isSelf) + 1;
    const pingTag = mpClient.rttMs > 0 ? ` · ${mpClient.rttMs}ms` : '';
    vsPositionBadgeUI.innerText = `POS ${myRank}/${standings.length}${pingTag}`;
    vsStandingsListUI.innerHTML = standings
      .slice(0, 5)
      .map(
        (s, idx) =>
          `<div class="vs-entry ${s.isSelf ? 'is-you' : ''}">
            <span>#${idx + 1} ${escapeHtml(s.name)}${s.dnf ? ' · 💥 WRECKED' : ''}</span>
            <span>${s.km.toFixed(2)} km · ${Math.round(s.speedKMH)} km/h · ⚔️${s.kos || 0}</span>
          </div>`
      )
      .join('');

    if (sprintGoalKm > 0 && distance >= sprintGoalKm && !localFinished) {
      localFinished = true;
      localFinishTime = (performance.now() - raceStartTimestamp) / 1000;
      mpClient.sendRaceState(now, {
        d: roadDistance,
        lx: playerLaneX,
        y: playerRelY,
        s: speedKMH,
        ko: localTakedowns,
        fin: true,
        ft: localFinishTime,
      }, true);
      const finalStandings = buildMultiplayerStandings();
      const finalRank = finalStandings.findIndex((s) => s.isSelf) + 1;
      const personalTitle = finalRank === 1 ? '🏆 VICTORY!' : '🏁 RACE FINISHED';
      finishRace(personalTitle, `Finished ${sprintGoalKm} km in ${localFinishTime.toFixed(2)}s (POS #${finalRank}/${finalStandings.length})!`);
      return;
    }

    mpClient.sendRaceState(now, {
      d: roadDistance,
      lx: playerLaneX,
      y: playerRelY,
      s: speedKMH,
      da: headingOffset,
      n: nitroPressed || boostPadActive,
      br: brakePressed,
      p: airPitch,
      bk: mpBlinkTimer > 0,
      ko: localTakedowns,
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

  // Update Distance, Score, Gear, Hybrid SVG Speedometer & Live Navigation Radar
  distance += speed * DIST_PER_SPEED_STEP * step;
  score += speed * (nitroPressed || boostPadActive ? 12 : 6.5) * step;
  if (!isMultiplayer && score > bestScore) {
    bestScore = Math.floor(score);
    bestScoreUI.innerText = 'Best : ' + bestScore;
  }

  const gear =
    speedKMH < 42
      ? '1'
      : speedKMH < 88
        ? '2'
        : speedKMH < 142
          ? '3'
          : speedKMH < 205
            ? '4'
            : speedKMH < 275
              ? '5'
              : nitroPressed || boostPadActive
                ? '7+'
                : '6';

  if (speedKMH !== lastSpeedVal) {
    lastSpeedVal = speedKMH;
    speedUI.innerText = `Speed : ${speedKMH} km/h`;
    speedValueUI.innerText = speedKMH;
    if (mobileSpeedValUI) mobileSpeedValUI.innerText = speedKMH;
  }
  if (gear !== lastGearVal) {
    lastGearVal = gear;
    gearBadgeUI.innerText = gear;
  }
  const distStr = distance.toFixed(1);
  if (distStr !== lastDistStr) {
    lastDistStr = distStr;
    distanceUI.innerText = `Distance : ${distStr} km`;
  }
  const scoreInt = Math.floor(score);
  if (scoreInt !== lastScoreVal) {
    lastScoreVal = scoreInt;
    scoreUI.innerText = `Score : ${scoreInt}`;
  }
  if (isMobileControls) {
    if (mobileNitroArcUI) {
      mobileNitroArcUI.style.strokeDashoffset = (198 * (1 - nitroFuel / 100)).toFixed(1);
      mobileNitroArcUI.style.stroke = nitroPressed || boostPadActive ? '#38bdf8' : '#facc15';
    }
    if (mobileMetaLineUI) {
      mobileMetaLineUI.innerText = `${distStr} km · ${scoreInt} PTS`;
    }
  }

  const speedFrac = Math.min(1, speedKMH / selectedCar.boostMaxKMH);
  const angle = -130 + speedFrac * 260;
  needle.style.transform = `translateX(-50%) rotate(${angle.toFixed(1)}deg)`;
  if (rpmArcEl) {
    const gearSpan = [0, 42, 88, 142, 205, 275, selectedCar.topSpeedKMH, selectedCar.boostMaxKMH];
    const gIdx = Math.min(6, Math.max(0, (parseInt(gear, 10) || 7) - 1));
    const gLow = gearSpan[gIdx] * 0.72;
    const gHigh = Math.max(gLow + 35, gearSpan[gIdx + 1]);
    const rpmFrac = nitroPressed || boostPadActive
      ? 0.94
      : Math.max(0.12, Math.min(0.98, (speedKMH - gLow) / (gHigh - gLow)));
    const arcFill = Math.max(speedFrac * 0.85, rpmFrac * 0.92);
    rpmArcEl.style.strokeDashoffset = (408 * (1 - arcFill)).toFixed(1);
  }
  if (nitroArcEl) {
    nitroArcEl.style.strokeDashoffset = (152 * (1 - nitroFuel / 100)).toFixed(1);
  }

  if (isLastStep) drawMinimap();
  lighting.updateShadowTarget(carGroup.position.x);
  lighting.updateCSM();
  setDynamicEffects({
    speedRatio: Math.min(1, speed / carBoostMaxSpeed),
    nitro: nitroPressed || boostPadActive ? 1 : 0,
    warmth: envMode.warmth ?? 0,
    ...(envMode.grade || {}),
  });

}

window.addEventListener('resize', resize);

animate();
