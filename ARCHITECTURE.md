# NITRO HIGHWAY RACER X 3D — ARCHITECTURE & M1 BASELINE AUDIT

## 1. Repository & Module Map

- **`index.html` / `style.css`**: Zero-build ES-module entry (`three@0.165.0` + `peerjs@1.5.4` via CDN importmap), garage overlay (`#lobbyOverlay`), HUD (`#hud`, `#speedometer`, `#minimapCard`, `#versusHud`), mobile translucent HUD & touch controls (`#mobileControls`, `#mobileTopHud`), pause & results/podium modals (`#pauseOverlay`, `#gameOver`, `#podiumSection`).
- **`main.js`**: Central coordinator (~3,300 lines) owning the `THREE.Scene`, `PerspectiveCamera`, `requestAnimationFrame` loop (`animate()`), vehicle physics, collision/skill boost triggers, traffic fleet updates, PeerJS multiplayer synchronization, HUD/minimap/speedometer rendering, and mobile/PC input handling.
- **`src/config/`**:
  - `cars.js`: 5 supercars (`apex-rs` Porsche 911 GT3, `viper-gtr` Chevelle SS 454, `solaris-v10` Ferrari 458, `nitro-xgt` Lamborghini Aventador, `hyperion-450` McLaren P1 GTR) with stats, paint/caliper/wheel colors, and engine audio profiles.
  - `graphics.js`: `GRAPHICS_PRESETS` (`LOW`, `HIGH`, `ULTRA`) and `detectRecommendedQuality()`.
  - `tracks.js`: `ENDLESS_HIGHWAY` definition.
- **`src/core/`**:
  - `renderer.js`: `WebGLRenderer` (ACESFilmicToneMapping, PCFSoftShadowMap), `EffectComposer` (`RenderPass` → `UnrealBloomPass` → `OutputPass` → `ShaderPass(CinematicShader)` → `SMAAPass`), adaptive pixel-ratio scaling, and `getRendererStats()` (`renderer.info`).
  - `lighting.js`: `ENVIRONMENT_MODES` (6 presets: Sunny, Sunset, Overcast, Rainstorm, Night, Snowfall), Poly Haven 1K HDRI + `PMREMGenerator` IBL, directional sun (`2048x2048` shadow map), hemisphere light, showroom studio rig.
  - `roadSpline.js`: Procedural endless curved spline (`getRoadFrame(roadDistance, z)`), elevation/bank, and 6 continuous biome weights (`getHighwayBiomeAtDistance(s)`).
  - `multiplayer.js`: Serverless PeerJS star-topology P2P client (`MultiplayerClient`) syncing roster, host match settings, 30 Hz state snapshots, combat hits, reactions, and rematch/stop events.
  - `audio.js`: Web Audio API engine synthesizer + spatial 3D traffic/environment/impact SFX.
- **`src/textures/pbrGenerator.js`**: Procedural & Poly Haven PBR texture loader (`asphalt`, `terrain`, `concrete`, `bark`, `carbon`, `glow`).
- **`src/assets/`**: Modular 3D world systems streaming around `z = 0` (`terrainAsset.js`, `roadAsset.js`, `riverAsset.js`, `guardrailAsset.js`, `streetlightAsset.js`, `treeAsset.js`, `skyCloudAsset.js`, `weatherAsset.js`, `birdAsset.js`, `scenicSkyAsset.js`, `helicopterAsset.js`, `roadsidePropsAsset.js`, `mountainDecorAsset.js`, `rampAsset.js`, `playerSupercarAsset.js`, `riderAsset.js`, `trafficAssets.js`).

---

## 2. Runtime Architecture

### Game Loop & Scene Graph (`main.js`)
1. `animate()` runs continuously via `requestAnimationFrame` (does **not** pause when tab is hidden).
2. Computes clamped `dt = Math.min((now - lastTime) / 1000, 0.05)` and `step = dt * 60`.
3. Branches by `gamePhase`: `'lobby'`, `'countdown'`, `'paused'`, `'gameover'`, or `'racing'`.
4. World remains centered near `(roadFrame(roadDistance, 0).x, ..., 0)` while `roadDistance` advances along the endless spline and ribbons/instances recycle relative to `z`.

### Physics & Controls (`main.js`)
- Longitudinal speed scalar `speed` (`cruiseSpeed = 0.34`, `topSpeedKMH` / `boostMaxKMH` mapped via `BASE_SPEED_KMH_UNIT`).
- Lateral motion currently mixes `steerAngleState`, `driftAngle`, `headingOffset`, and `lateralVel` — translating `playerLaneX` laterally rather than rotating the car around its centre of mass with true slip-angle tire forces.

### Networking (`src/core/multiplayer.js` + `main.js`)
- Host acts as P2P star hub (`nitrox-racer-<CODE>`), broadcasting `worldState` at ~30 Hz.
- **Known Winner Bug**: `buildMultiplayerStandings()` sorts `finished` racers by `finishTime`, but `self` entry omits `finishTime` (`0` vs remote `st.ft > 0`), causing both clients to see inconsistent `#1` winners when finishing second.

---

## 3. M1 Baseline Benchmarks (Measured in Headless Chrome w/ Metal ANGLE, 1440×900)

Screenshots saved in `docs/progress/baseline/` (`lobby.png`, `multiplayer_lobby.png`, `sunny.png`, `sunset.png`, `overcast.png`, `rain.png`, `night.png`, `snow.png`).

| Preset | Measured FPS | Avg Frame Time | Draw Calls | Triangles | Geometries | Textures | JS Heap |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **LOW** | **22 FPS** | `44.0 ms` | **7,462** | **4,514,513** | 1,421 | 129 | 109.1 MB |
| **HIGH** | **22 FPS** | `45.3 ms` | **7,413** | **4,992,783** | 1,432 | 142 | 118.3 MB |
| **ULTRA** | **21 FPS** | `47.0 ms` | **7,528** | **5,049,621** | 1,437 | 142 | 112.1 MB |

---

## 4. Top 10 Root Causes (Ranked by Impact)

1. **Unmerged / Uninstanced Traffic Fleet (~6,600+ Draw Calls & ~4.5M Triangles)**: `trafficAssets.js` clones 44 full multi-mesh GLTF cars (`~150` child meshes each) with zero mesh merging or `InstancedMesh` batching, saturating CPU draw-call submission even on `LOW`.
2. **All Presets Render Full 44-Car High-Poly Traffic & ~2.6 km Draw Distance**: `LOW` / `HIGH` / `ULTRA` do not scale traffic count, terrain slice count, or shadow casters, keeping frame time stuck at `44–47 ms` across every preset.
3. **`frustumCulled = false` on Most Scene Meshes & Continuous `animate()` When Tab Hidden**: Disabled culling forces off-screen geometry into the GPU pipeline every frame, and background tabs keep burning GPU/CPU.
4. **Full-Screen `EffectComposer` + 5-Mip `UnrealBloomPass` Overhead**: Multi-pass half-float composer (`RenderPass` → `UnrealBloomPass` → `OutputPass` → `ShaderPass`) adds bandwidth overhead without AO or proper colour-grading LUTs.
5. **Wet Road Pixelated Specular Noise (`Rainstorm`)**: High-frequency normal/roughness contrast (`roadAsset.js`) combined with `UnrealBloomPass` threshold aliasing produces sparkling/blocky pixel squares on wet asphalt instead of smooth planar/env-map reflections.
6. **Lamborghini Aventador Paint Z-Fighting (`lamborghini_aventador.glb`)**: Overlapping interior/exterior body sub-meshes and `polygonOffset` cause shattered/glitched paint triangles across the doors and quarter-panels.
7. **2D Lateral Translation Steering Feel**: `main.js` moves `playerLaneX` via `lateralVel` rather than integrating true centre-of-mass yaw + slip-angle tire grip, making high-speed steering feel like sideways sliding.
8. **Winner Bug & Unbuffered Remote Interpolation in Multiplayer**: Missing `finishTime` on the local player in `buildMultiplayerStandings()` breaks `#1` winner resolution; 30 Hz remote updates lack a ~100 ms snapshot interpolation buffer and synchronized countdown clock offset.
9. **Flat Terrain Silhouettes, Stretched Slopes & Placeholder Props**: Single-ribbon terrain lacks multi-layer distant alpine peaks (leaving too much empty sky) and triplanar cliff mapping; houses/balloons/roadside props look repetitive.
10. **Decorative Minimap & Static Lobby Riders**: Minimap renders a simplified road ribbon instead of true spline lookahead curvature, and riders are static poses without Mixamo animations or customizable outfits.
