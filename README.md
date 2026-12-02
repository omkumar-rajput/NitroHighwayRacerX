<div align="center">

<img src="docs/banner.svg" alt="Nitro Highway Racer X 3D Banner" width="100%" />

<br/><br/>

[![Live Demo](https://img.shields.io/badge/PLAY_LIVE-NitroHighwayRacerX-ef4444?style=for-the-badge&logo=googlechrome&logoColor=white)](https://omkumar-rajput.github.io/NitroHighwayRacerX/)
[![Three.js](https://img.shields.io/badge/Three.js-0.165.0-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Web Audio API](https://img.shields.io/badge/Audio-3D_Spatial_%2B_Web_Audio-0ea5e9?style=for-the-badge)](src/core/audio.js)
[![Zero Build](https://img.shields.io/badge/Setup-Zero_Build_ES_Modules-10b981?style=for-the-badge)](index.html)

**A browser-based 3D highway racing experience powered by Three.js PBR rendering, real-time cubemap reflections, a curved & elevated 3D highway spline, launch/mega ramps, power drifting, living valley & sky assets, and 3D spatialized audio.**

<br/>

<img src="docs/gameplay.gif" alt="Nitro Highway Racer X Gameplay Showcase" width="88%" />

</div>

---

## Dynamic Weather & Atmospheric Sky Showcase

Press **`T`** anytime while driving to seamlessly switch atmospheric scattering, lighting exposure, headlight beams, and wet-road reflections across 4 presets:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/day.png" alt="Clear Day Mode" width="100%" />
      <br/><b>Clear Day</b> — 345 km/h Nitro plasma flames, deep Rayleigh sky &amp; shadows
    </td>
    <td align="center" width="50%">
      <img src="docs/sunset.png" alt="Golden Sunset Mode" width="100%" />
      <br/><b>Golden Sunset</b> — Low-angle golden rays, gantry signs &amp; airborne stunt jumps
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/night.png" alt="Midnight Neon Mode" width="100%" />
      <br/><b>Midnight Neon</b> — SpotLight headlight beams, streetlight pools &amp; bloom
    </td>
    <td align="center" width="50%">
      <img src="docs/rainstorm.png" alt="Rainstorm Mode" width="100%" />
      <br/><b>Rainstorm</b> — High-speed 3D rain streaks, tire mist &amp; wet-asphalt sheen
    </td>
  </tr>
</table>

---

## Key Features

### Real-Time 3D Graphics & Post-Processing
- **120Hz-Ready Rendering & Optional Bloom (`B`)**: Direct hardware-accelerated `WebGLRenderer` with `ACESFilmicToneMapping`, instanced road markers & guardrail geometry, and on-demand `EffectComposer` + `UnrealBloomPass` toggled via `B`.
- **Real-Time Reflections (`PMREMGenerator` + Physical `Sky`)**: Physical `Sky` shader baked into `scene.environment` and reflected across clearcoat car paint, windshield glass, and wet asphalt.
- **Procedural PBR Material Suite**: `1024x1024` / `512x512` Albedo, Sobel Normal, and Roughness maps generated in memory for asphalt tarmac (with tire-track polish & tar cracks), mountain terrain, 2x2 twill carbon fiber, concrete, and furrowed tree bark.

### 5 Unique Cars, Closed-Circuit Maps, Multiplayer & Living Mountains
- **Side-Docked 360° Garage & Male/Female Rider**: Unobstructed center showcase displaying your full car with an animated **Male** or **Female** 3D driver beside it across full 360° mountain scenery.
- **5 Completely Distinct 3D Machines & Engine Voices** (`src/config/cars.js`, `src/assets/playerSupercarAsset.js`):
  - **1. Apex Street RS** (`320 km/h` Boost) — Box-flared JDM widebody with intercooler, dual burnt-titanium cannons & turbo inline-6 whine.
  - **2. Viper GT-R** (`355 km/h` Boost) — Long-hood V8 GT3 coupe with dive-plane canards, side pipes & cross-plane V8 growl.
  - **3. Solaris V10** (`390 km/h` Boost) — Razor-wedge Italian exotic with gold V10 glass bay, hex tri-exhaust & screaming V10 wail.
  - **4. Nitro X-GT** (`420 km/h` Boost) — Crimson twin-turbo V12 flagship with louvered bay & quad titanium tips.
  - **5. Hyperion X-450** (**`450 km/h` Boost**) — Catamaran-pod Le Mans hypercar with Venturi channels, dorsal shark-fin, neon wheel rings & hybrid tri-turbine roar.
- **Endless Mode + 5 Closed-Circuit Track Maps with Top-Right Minimap** (`src/config/tracks.js`): Race **Endless Expressway** or 5 seamless closed-loop circuits (**Pacific Tri-Oval**, **Alpine Peak Circuit**, **Neon Figure-8 GP**, **Redline Twin-Apex**, **Apex Hyper-Ring**) with 3D checkered Start/Finish gates, lap tracking (`LAP 1/3`), and a live top-right Minimap.
- **Unlimited-Friend WebRTC Multiplayer, Car Combat & Endless Stop** (`src/core/multiplayer.js`): Host a room for **many friends simultaneously** with live **Joined Devices Lobby**, **Custom Sprint Distance tab** (`5 km` / `10 km` / `Custom km` / `Endless`), a **`🛑 STOP RACE`** button in Endless Multiplayer to crown podium winners, **car-to-car Takedown & Side-Slam combat (`E` / Nitro ram + `⚔️ KO` tracking)**, floating player nameplates, and collidable road assets (**Explosive Fuel Barrels**, **Breakaway Barriers**, and **Roadwork Barricades**).
- **Next-Level 3D Afterburner Nitro FX & Warp Streaks**: Nested Mach shock-cone exhaust flames, traveling shock-diamond rings, dynamic rear asphalt plasma point lighting, animated HUD nitro shimmer, and 3D peripheral hyperspeed wind streaks (`weatherAsset.js`).
- **Advanced Crash Explosions & Blinking Respawn Shield**: Collisions trigger 3D fireball/debris explosions, trauma shake, and a blinking invulnerable shield respawn onto a clear lane (`3` lives in Solo Endless, unlimited timed respawn in Circuits & Multiplayer).
- **Dynamic Mountain World & Snowfall Theme**: Instanced chalet night lights across mountain slopes, peak aviation beacons, alpine waterfalls, random **landslides & rockslides** with dust plumes, and a **❄️ Snowfall** weather mode (`weatherAsset.js`).
- **Broad 38m 4-Lane Expressway, Ramps & Pickups**: 44 dense randomized AI traffic bots in Solo (zero in Multiplayer) with ramp avoidance, speed-only cyan Boost Pads, floating rotating **N₂O Nitro Cylinders (`+50% Nitro`)**, red/white Roadwork Barricades, and aerial jump-landing camera angles.

### 3D Spatial & Procedural Sound on Every Asset
- Unlocks Web Audio cleanly on first interaction, crossfading loaded MP3 engine/horn/nitro loops with real-time synthesized audio:
  - Tire & asphalt road roll (intensifies on wet rain tarmac), high-speed wind rush, and off-road gravel rumble + warning beeps.
  - Drift & brake dual-band tire screech, ramp launch whoosh, suspension landing thud, and turbo pad chime.
  - Stereo-panned 3D Doppler traffic pass-by whooshes, traffic proximity horns, tree/streetlight air whips, overhead gantry compression thumps, bird chirps, and helicopter rotor chops.

---

## Controls

| Key | Action |
| :--- | :--- |
| **`1`** – **`5`** | Select Car in Garage (`320` to `450 km/h` Boost) |
| **`W`** / **`↑`** | Accelerate |
| **`S`** / **`↓`** | Brake (or Brake + Steer to initiate Drift) |
| **`A`** / **`D`** or **`←`** / **`→`** | Steer Left / Right |
| **`Shift`** + Steer | Power Drift (builds Drift Combo) |
| **`Space`** | Nitro Boost (up to `450 km/h` + 3D afterburner cones & warp streaks) |
| **`E`** | Combat Side-Slam / Ram Surge (`⚔️ Takedown` in Multiplayer) |
| **`C`** | Cycle Camera (`Chase`, `Far Chase`, `Driver`, `Bonnet`) |
| **`T`** | Cycle Sky / Weather (`Clear Day`, `Golden Sunset`, `Midnight Neon`, `Rainstorm`, `Snowfall`) |
| **`B`** | Toggle Post-FX Bloom (`120Hz Direct Render` / `Bloom ON`) |
| **`H`** | Car Horn |
| **`M`** | Mute / Unmute Audio |
| **`Q`** | Pause / Resume |
| **`Enter`** | Restart on Game Over |

---

## Modular Architecture

```mermaid
flowchart TD
    Main["main.js (Game Loop, Garage, Multi-Player Sync & Respawn Physics)"]
    Main --> Config["src/config/ (cars.js + tracks.js)"]
    Main --> Core["src/core/"]
    Main --> Textures["src/textures/"]
    Main --> Assets["src/assets/"]

    Core --> Renderer["renderer.js (120Hz Direct Render + Optional Bloom)"]
    Core --> Multiplayer["multiplayer.js (Multi-Friend WebRTC Hub)"]
    Core --> Lighting["lighting.js (Physical Sky, Snowfall & PMREM)"]
    Core --> Spline["roadSpline.js (Endless + 5 Closed Circuit Loops)"]
    Core --> Audio["audio.js (5 Unique Car Engines + 3D Spatial Audio)"]

    Textures --> PBR["pbrGenerator.js (Albedo, Normal & Roughness Maps)"]

    Assets --> Player["playerSupercarAsset.js & riderAsset.js"]
    Assets --> Traffic["trafficAssets.js (44 Bot Fleet)"]
    Assets --> Road["roadAsset.js & rampAsset.js"]
    Assets --> World["terrainAsset.js, mountainDecorAsset.js, guardrailAsset.js, streetlightAsset.js"]
    Assets --> Props["treeAsset.js, roadsidePropsAsset.js, weatherAsset.js"]
    Assets --> Sky["birdAsset.js, scenicSkyAsset.js, helicopterAsset.js, skyCloudAsset.js"]
```

---

## Run Locally

Because the project uses native browser ES Modules and an `<script type="importmap">`, serve the folder over HTTP:

```bash
git clone https://github.com/omkumar-rajput/NitroHighwayRacerX.git
cd NitroHighwayRacerX
python3 -m http.server 8000
```

Then open **http://localhost:8000** in any modern WebGL2-enabled browser.
https://omkumar-rajput.github.io/NitroHighwayRacerX/
