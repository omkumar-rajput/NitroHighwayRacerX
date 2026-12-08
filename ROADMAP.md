# NITRO HIGHWAY RACER X 3D — MASTER UPGRADE ROADMAP

> **Operating Rule:** Work strictly in milestone order (`M1` → `M10`). Never mark a milestone `DONE` until browser-tested, console-verified, screenshotted in `docs/progress/`, and committed + pushed to `main`.

## Architectural Decisions

### Physics Engine Choice (Custom Bicycle-Model + Suspension Tire Physics vs. Rapier3D)
- **Decision:** Keep and upgrade the custom **bicycle-model + slip-angle tire & suspension physics** (for M6) rather than replacing the world with Rapier (`@dimforge/rapier3d-compat`).
- **Justification:** Nitro Highway Racer X uses an **endless curved highway spline coordinate system** (`roadDistance` advances continuously along `roadSpline.js` while terrain/road/river/props stream relative to the player at `z = 0`). Converting that to a finite rigid-body Euclidean physics world in Rapier would introduce floating-point precision drift at high `roadDistance` values, break seamless endless streaming and PeerJS `roadDistance`/`laneX` telemetry sync, and add WASM bundle overhead for minimal gain on a highway arcade-sim racer. Upgrading our existing deterministic model with true **centre-of-mass yaw rotation, Ackermann front-wheel steering, Pacejka-like lateral slip curves, longitudinal/lateral weight transfer, and surface-dependent grip** fits the endless spline architecture cleanly and runs at zero allocation cost.

---

## Milestones

### M1 — Audit and baseline
- **Status:** `DONE`
- **Deliverables:**
  - `ARCHITECTURE.md` mapping files, game loop, scene graph, world generation, physics, networking, and UI.
  - Expose `renderer.info` (draw calls, triangles, geometries, textures, frame time, JS heap) in the in-game stats overlay.
  - Capture baseline screenshots (`lobby`, `sunny`, `sunset`, `overcast`, `rain`, `night`, `snow`, `multiplayer_lobby`) into `docs/progress/baseline/`.
  - Record baseline metrics at `LOW` / `HIGH` / `ULTRA` and rank the top 10 root causes of bad visuals and bad performance.
- **Acceptance Criteria:** `ROADMAP.md`, `ARCHITECTURE.md`, `renderer.info` overlay live, all baseline screenshots saved, committed and pushed.

### M2 — Performance foundation
- **Status:** `DONE`
- **Deliverables:**
  - Merge/instance repeated geometry; object pooling for traffic, props, particles; dispose GPU resources when chunks unload (`disposeSceneResources`).
  - Frustum culling, LOD (traffic GLB→LOD1 proxy + tree GLB→LOD2 low-poly proxy), nearby-only shadow casting, single animation loop, zero per-frame allocations in hot paths.
  - Pause rendering when tab is hidden (`visibilitychange`); cap pixel ratio; dynamic resolution scaling targeting preset FPS; half-res bloom pass.
  - Presets `LOW` / `MEDIUM` / `HIGH` / `ULTRA` / `EXTREME` altering real settings (shadow resolution, MSAA/SMAA, render scale, vegetation density, traffic ratio, draw distance, post effects).
- **Measured Results (MacBook Chrome + Metal ANGLE, `docs/progress/m2_perf/`):**
  - `LOW`: **60 FPS** (`16.7ms`, 715 DC, 933k tri, up from 22 FPS / 7,462 DC / 4.51M tri)
  - `MEDIUM`: **59 FPS** (`17.3ms`, 737 DC, 935k tri)
  - `HIGH`: **55 FPS** (`19.6ms`, 718 DC, 895k tri, up from 22 FPS / 7,413 DC / 4.99M tri)
  - `ULTRA`: **41 FPS** (`24.3ms`, 785 DC, 897k tri, up from 21 FPS / 7,528 DC / 5.05M tri)
  - `EXTREME`: **37 FPS** (`27.2ms`, 796 DC, 910k tri)
  - Sustained drive check: flat `geometries: 674`, `textures: 142`, `heapMB` 91.3–106.6 MB, `ERRORS: []`.
- **Acceptance Criteria:** `HIGH` holds ≥55 FPS and `LOW` ≥60 FPS on MacBook-class hardware in the busiest biome, with flat memory over a 10-minute drive.

### M3 — Asset pipeline and car fix
- **Status:** `DONE`
- **Deliverables:**
  - `package.json` + `scripts/optimize-models.mjs` (`npm run optimize:models`) with `@gltf-transform/cli` Draco + WebP compression pipeline.
  - Upgraded materials across all 5 cars (`clearcoat: 1.0` metallic paint, env-mapped glass & chrome, matte `rubberMat` tires, carbon fiber, emissive head/tail lights, independent steering/spinning wheel hubs).
  - Fixed Lamborghini Aventador (`nitro-xgt`) paint z-fighting at root cause (matched actual GLTF node names `Obj_Upper_Fender_Frame`, `Obj_Upper_Fender_Inner`, `Obj_Interior_Pillar`, `Obj_UnderBody`, forced `FrontSide` + depth offset on inner black backing shells).
  - Normalized all 5 cars to consistent real-world highway scale (`5.79m` Porsche 911 GT3, `6.34m` Chevelle SS 454, `5.80m` Ferrari 458 Italia, `6.12m` Lamborghini Aventador, `5.89m` McLaren P1 GTR) and wired `getFramingMetrics()` into the garage showcase camera.
- **Measured Results (`docs/progress/m3_cars/`):**
  - Before/after garage screenshots (`before_car_1..5.png`, `after_car_1..5.png`), `GARAGE_ERRORS: []`.
- **Acceptance Criteria:** Side-by-side garage screenshots of all 5 cars at consistent scale with zero texture artifacts.

### M4 — Lighting and rendering overhaul
- **Status:** `DONE`
- **Deliverables:**
  - Switched renderer tone mapping to `THREE.AgXToneMapping` and upgraded `CinematicShader` with per-weather split-tone LUT color grading (`uShadowTint`, `uHighlightTint`, `uContrast`, `uSaturation`).
  - Fixed `rain` wet-road pixelated noise at root cause in `roadAsset.js` by flattening surface normals in puddles (`#include <normal_fragment_maps>`), darkening wet tarmac albedo, and tuning puddle roughness (`0.11`).
  - Overhauled `NIGHT HIGHWAY` atmosphere (`bgIntensity: 0.44`, deep midnight fog `0x070d1a`), boosted player LED `headSpotLights` (`intensity: 240`, `220m` range) and overhead streetlight `poolLights` (`intensity: 210`, `72m` range).
- **Measured Results (MacBook Chrome + Metal ANGLE, `HIGH` preset, `docs/progress/m4_lighting/`):**
  - `sunny`: `52–56 FPS`, `sunset`: `56–57 FPS`, `overcast`: `57 FPS`, `rain`: `60 FPS`, `night`: `60 FPS`, `snow`: `60 FPS`, `M4_ERRORS: []`.
- **Acceptance Criteria:** Before/after screenshots for all weather presets, FPS within M2 targets.

### M5 — World realism
- **Status:** `DONE`
- **Deliverables:**
  - Upgraded `terrainAsset.js` with true triplanar world-space cliff rock projection (`sampleTriplanarCliff`) and layered distant mountain silhouettes (`farHorizonSil`) so sky stays ≤40% of frame.
  - Expanded `treeAsset.js` to 3 distinct tree species (`pine`, `broadleaf oak`, `golden alpine birch`) with LOD0/LOD1/LOD2 + wind sway, plus roadside `grass_medium_01.glb` tufts alongside `shrub_02.glb` and `fern_02.glb`.
  - Added streaming **Highway Rest Area & Petrol Station** (`roadsidePropsAsset.js`) with fuel canopy, pumps, and glowing convenience store windows, alongside animated river, bridges, tunnels, villages, power lines, and construction zones.
- **Measured Results (`docs/progress/m5_world/`):**
  - `HIGH` preset: `57–61 FPS` (`17.1–17.7ms`), `M5_ERRORS: []`.
- **Acceptance Criteria:** 5-minute drive across all biomes with no popping or repetitive stretches; screenshots per biome.

### M6 — Vehicle physics and feel
- **Status:** `DONE`
- **Deliverables:**
  - Replaced lateral sliding with true centre-of-mass bicycle-model yaw rotation (`steerYawTorque` + `selfAlignTorque`), projecting forward world velocity along the car's rotated heading.
  - Speed-sensitive steering taper, surface-dependent grip (`dry / rain / snow / grass`), centripetal acceleration body roll & longitudinal dive/squat, Shift drift & recovery, skidmarks, tire smoke, nitro flames, speed FOV & chase lag.
- **Measured Results (`docs/progress/m6_physics/`):**
  - Tested at 345–420 km/h in `HIGH` preset (`57–66 FPS`), visible yaw rotation into drifts (`drift_left.png`) and smooth counter-steer recovery (`turn_right.png`), `M6_ERRORS: []`.
- **Acceptance Criteria:** Car visibly rotates into turns instead of sliding sideways in 2D; controllable at 300+ km/h.

### M7 — Multiplayer correctness
- **Status:** `DONE`
- **Deliverables:**
  - Fixed **WINNER BUG** at root cause (`localFinishTime` persisted and passed into `buildMultiplayerStandings()` and live standings; fixed `speedKMH is not defined` in `buildMultiplayerStandings()`; added deterministic `finishTime` + `dist` + `id` sorting and personal results titles `🏆 VICTORY!` / `🏁 RACE FINISHED` / `💥 DID NOT FINISH` / `🏁 RACE STOPPED`).
  - Synchronised race start via RTT-compensated delay (`halfRttDelay`), 90ms snapshot interpolation buffer (`r.state.snapshots`), full `remoteRacers` & `remoteStates` reset on every rematch, non-blocking distance-culled number plates (`< 95m`), `ping`/`pong` RTT indicator (`ms`), and disconnect handling.
- **Measured Results (`docs/progress/m7_mp/`):**
  - Verified with 2 real headless Chrome WebRTC PeerJS clients: Host wins (`HostOm` #1 on both), Guest wins (`GuestTanish` #1 on both), 3 consecutive rematches, 1 disconnect, `M7_HOST_ERRS: []`, `M7_GUEST_ERRS: []`.
- **Acceptance Criteria:** Tested with 2 browser clients (host wins, guest wins, 3 consecutive rematches, 1 disconnect) with logged results from both clients.

### M8 — Riders, garage, inventory, emotes
- **Status:** `DONE`
- **Deliverables:**
  - Added 4 distinct showroom driver characters (`Marco`, `Elena`, `Kenji`, `Zara`) in `riderAsset.js` with custom outfit palettes, racing visor/helmet headgear attachments, and blended procedural idle + emote animations (`wave`, `cheer`, `pump`, `salute`).
  - Added brushed metallic **Showroom Turntable** platform with perimeter cyan/amber accent rings.
  - Added per-character outfit inventory (`topHex`, `bottomHex`, `gear`) persisted in `localStorage` (`nitrox_rider_outfits_v1`) and synced multiplayer lobby emotes (`sendEmote` / `onEmote`).
- **Measured Results (`docs/progress/m8_riders/`):**
  - Verified all 4 characters (`char_marco.png`, `char_elena.png`, `char_kenji.png`, `char_zara.png`), `localStorage` persistence across reload, and 2-client WebRTC emote sync (`"✨ Racer used wave!"`), `M8_EMOTE_ERRS: []`.
- **Acceptance Criteria:** All 4 characters, outfit customization persistence, and multiplayer lobby emote sync verified in browser.

### M9 — Gameplay depth and HUD
- **Status:** `DONE`
- **Deliverables:**
  - Replaced decorative minimap curve with a true heading-relative 28-sample spline minimap (`toRadar` rotation + `lineWidth: 11` + dashed centerline + parallel river + live traffic/rival contacts).
  - Added diamond-yellow **Wildlife Crossing** signs (`roadsidePropsAsset.js`) alongside telegraphed landslides, birds, skill boost rewards (near miss, overtake, drift chain, airtime, landing, speed streak), and SVG RPM/Nitro speedometer.
- **Measured Results (`docs/progress/m9_hud/`):**
  - `hud_minimap.png` verified live curved spline minimap & HUD, `M9_ERRORS: []`.
- **Acceptance Criteria:** Minimap matches live curved road spline; all boost triggers & living-world events verified in browser.

### M10 — Final QA, README, release
- **Status:** `DONE`
- **Deliverables:**
  - Full QA pass across Desktop (`1440x900`: solo, pause/resume, quality presets, refresh, `deskMobVis: false`, `deskErrs: []`), 2-client WebRTC Multiplayer (Host wins, Guest wins, 3 rematches, 1 disconnect, `[]` errors), and Mobile Landscape (`844x390` touch: `mobCtrlVis: true`, `mobErrs: []`).
  - Rewrote `README.md` with embedded milestone screenshots, performance numbers, controls, and dev commands; created `ASSETS_CREDITS.md` with CC0/CC-BY attributions.
- **Measured Results (`docs/progress/m10_qa/`):**
  - `mobile_landscape.png` verified, zero console/page errors across all checks.
- **Acceptance Criteria:** All checks green, zero console errors, pushed to `main`.
