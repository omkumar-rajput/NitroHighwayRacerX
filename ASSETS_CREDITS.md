# Assets & Licensing Credits — Nitro Highway Racer X 3D

All third-party 3D models, PBR textures, and HDRIs used in this repository are properly licensed under **CC0** or **CC-BY** terms, or procedurally generated in-engine.

## Environment, HDRIs & PBR Textures
- **Poly Haven** (CC0 1.0 Universal):
  - Equirectangular HDRI sky environments (`sunny.hdr`, `sunset.hdr`, `overcast.hdr`, `rain.hdr`, `night.hdr`, `snow.hdr`)
  - PBR terrain, asphalt, concrete, bark, and rock textures (`assets/textures/`)
  - Photogrammetry nature & roadside GLBs (`pine_lod0/1.glb`, `broadleaf_lod0/1.glb`, `shrub_02/03/04.glb`, `fern_02.glb`, `grass_medium_01/02.glb`, `boulder_01.glb`, `rock_face_01/02.glb`, `rock_moss_set_01.glb`, `concrete_road_barrier_02.glb`, `street_lamp_01.glb`)

## Characters, Wildlife & Vehicles
- **Showroom Drivers & Wildlife** (CC0):
  - `male_rider.glb`, `female_rider.glb`, `Parrot.glb`, `Stork.glb` (`assets/models/chars/`)
- **Player & Traffic Vehicles** (CC-BY / Royalty-Free GLTF):
  - `porsche_911.glb`, `chevelle_ss.glb`, `ferrari.glb`, `lamborghini_aventador.glb`, `mclaren_p1_gtr.glb` (`assets/models/` & `assets/models/cars/`)
  - `city_coupe.glb`, `dodge_charger.glb`, `jeep_srt8.glb` (`assets/models/traffic/`)

## Libraries & Tooling
- **Three.js** (`0.165.0`) — MIT License
- **PeerJS** — MIT License
- **@gltf-transform/cli** — MIT License

## Pro Lobby & Showroom Upgrade (`feature/pro-lobby`)
- **Showroom architecture, turntable, props, banners, posters & trophy cabinet** (`src/assets/lobbyShowroomAsset.js`): 100% original procedural Three.js geometry and canvas textures with fictional sponsor brands only (`APEXLINE`, `VOLTIX`, `TORQWORKS`, `KINETIC-X`, `APEX X`).
- **Animated 3D brand wall & LED video wall** (`src/assets/lobbyBrandWallAsset.js`): 100% original procedural `THREE.Shape` / `ExtrudeGeometry` angular display typography, GLSL holographic chevron shader, and canvas highlight/leaderboard display.
- **Reused existing local CC0 assets**: `assets/hdr/{sunny,sunset,night}.hdr` and `assets/pbr/concrete_panels_{Diffuse,Rough,nor_gl}.webp` (Poly Haven, CC0), plus existing read-only car GLBs for background showroom display.
- **Lobby audio & ambient soundscape** (`src/game/lobbyAudio.js`): 100% procedural Web Audio API synthesis (zero external audio files).

## NYC Penthouse Garage & Turntable Assets (`feature/pro-lobby`)
- **Symmetric Turntable (`src/assets/lobbyTurntableAsset.js`)**: 100% original procedural `THREE.LatheGeometry`, instanced hex bolts, LED ring blocks, and CNC `"NX"` canvas texture.
- **Manhattan Night Skyline (`src/assets/lobbyNycSkylineAsset.js`)**: 100% original procedural `THREE.InstancedMesh` city towers, suspension bridge, helicopters, sky dome & rain-on-glass GLSL shaders, and fictional rooftop billboards (zero real brands or copyrighted logos).

## 4K Overhaul — Newly Added Poly Haven CC0 PBR Textures & Sky HDRI (`assets/pbr/ph/`, `assets/hdr/`)
- **`asphalt_04` (2K WebP: Diffuse, nor_gl, Rough)** — Authors: Jenelle van Heerden (Processing), Sergej Majboroda (Photography) — License: CC0 1.0 Universal — Source: https://polyhaven.com/a/asphalt_04
- **`aerial_grass_rock` (2K WebP: Diffuse, nor_gl)** — Author: Rob Tuytel — License: CC0 1.0 Universal — Source: https://polyhaven.com/a/aerial_grass_rock
- **`rock_face_03` (1K WebP: Diffuse, nor_gl)** — Authors: Dario Barresi (Photography), Rico Cilliers (Processing) — License: CC0 1.0 Universal — Source: https://polyhaven.com/a/rock_face_03
- **`kloofendal_28d_misty_puresky` (1K HDR -> `assets/hdr/snow.hdr`)** — Authors: Greg Zaal (Processing), Jenelle van Heerden (Photography) — License: CC0 1.0 Universal — Source: https://polyhaven.com/a/kloofendal_28d_misty_puresky

## Optional Staged HD 4K CDN Pack (Outside Repo: `../cdn-stage/nitro-assets-hd/`)
All Poly Haven CC0 1.0 Universal:
- **`asphalt_04` (4K: Diffuse, nor_gl, Rough)** — Jenelle van Heerden, Sergej Majboroda — https://polyhaven.com/a/asphalt_04
- **`aerial_grass_rock` (4K: Diffuse, nor_gl, Rough)** — Rob Tuytel — https://polyhaven.com/a/aerial_grass_rock
- **`rock_face_03` (4K: Diffuse, nor_gl, Rough)** — Dario Barresi, Rico Cilliers — https://polyhaven.com/a/rock_face_03
- **`forrest_ground_01` (4K: Diffuse, nor_gl, Rough)** — Rob Tuytel — https://polyhaven.com/a/forrest_ground_01
- **`bark_brown_02` (4K: Diffuse, nor_gl, Rough)** — Rob Tuytel — https://polyhaven.com/a/bark_brown_02
- **`concrete_layers` (4K: Diffuse, nor_gl, Rough)** — Amal Kumar — https://polyhaven.com/a/concrete_layers
- **`kloofendal_48d_partly_cloudy_puresky` (4K HDR)** — Greg Zaal, Jarod Guest — https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
- **`kloofendal_28d_misty_puresky` (4K HDR)** — Greg Zaal, Jenelle van Heerden — https://polyhaven.com/a/kloofendal_28d_misty_puresky
- **`industrial_sunset_puresky` (4K HDR)** — Jarod Guest, Sergej Majboroda — https://polyhaven.com/a/industrial_sunset_puresky

### Real CC0 3D Models (Draco+WebP Optimized GLBs, Outside Repo: `../nitro-cdn-source/hd/models/`)
All Poly Haven CC0 1.0 Universal:
- **`pine_sapling_small`** — Rob Tuytel, Rico Cilliers — https://polyhaven.com/a/pine_sapling_small
- **`fir_sapling`** — Rob Tuytel, Rico Cilliers — https://polyhaven.com/a/fir_sapling
- **`island_tree_02`** — Rob Tuytel, Rico Cilliers — https://polyhaven.com/a/island_tree_02
- **`searsia_lucida`** — James Ray Cock, Jenelle van Heerden — https://polyhaven.com/a/searsia_lucida
- **`shrub_01`** — Rico Cilliers — https://polyhaven.com/a/shrub_01
- **`Barrel_01` / `Barrel_02`** — Jorge Camacho — https://polyhaven.com/a/Barrel_01
- **`propane_tank`** — Slinc — https://polyhaven.com/a/propane_tank
- **`concrete_road_barrier`** — Amal Kumar — https://polyhaven.com/a/concrete_road_barrier
- **`street_lamp_02`** — Josh Dean — https://polyhaven.com/a/street_lamp_02
- **`old_tyre`** — MP — https://polyhaven.com/a/old_tyre
- **`rollershutter_door`** — MP — https://polyhaven.com/a/rollershutter_door
- **`fire_hydrant`** — Gonçalo Felício — https://polyhaven.com/a/fire_hydrant
- **`metal_trash_can`** — GurJas Studios — https://polyhaven.com/a/metal_trash_can
- **`exterior_aircon_unit`** — Monsta3D — https://polyhaven.com/a/exterior_aircon_unit
- **`modular_chainlink_fence`** — James Ray Cock, Amal Kumar — https://polyhaven.com/a/modular_chainlink_fence
- **`rock_07` / `rock_09`** — Jenelle van Heerden — https://polyhaven.com/a/rock_07
- **`rock_moss_set_01`** — Kless Gyzen — https://polyhaven.com/a/rock_moss_set_01
