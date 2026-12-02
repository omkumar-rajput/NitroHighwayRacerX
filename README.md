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

### Fully 3D Broad Highway, Ramps, Pickups & Multiplayer
- **Broad 38m 4-Lane 3D Expressway**: Continuous horizontal S-curves, rolling hills, super-elevation banking (`roadSpline.js`), 3 symmetrical lane dividers, and elevated jump-landing camera angles for clear forward vision.
- **Pre-Game Garage & 5 Selectable Machines**: Pick from **Apex Street RS** (`320 km/h`), **Viper GT-R** (`355 km/h`), **Solaris V10** (`390 km/h`), **Nitro X-GT** (`420 km/h`), and **Hyperion X-450** (**`450 km/h`** on Boost) with distinct custom aero wings and stats (`src/config/cars.js`).
- **Online 1v1 Multiplayer (Cross-Device WebRTC P2P)**: Create a 6-character Room Code or shareable `?room=` invite link (`src/core/multiplayer.js`) to race a friend from two different devices with **no bot traffic**, synced track seed, 5km/10km Sprint or Endless Duel modes, live gap HUD, and floating rival nameplate.
- **Launch Ramps, Mega Ramps & Distinct Road Elements**:
  - **Launch Ramps** (`3.0m`) & **Mega Ramps** (`7.8m`) with 2-axle smooth climbing physics, spring-damped landing suspension, aerial landing camera visibility, and bot ramp-avoidance AI.
  - **Holographic Cyan Speed Boost Pads**: Pure velocity surge up to your car's boost cap (no Nitro refill).
  - **Floating Rotating N₂O Cylinders**: Spinning 3D nitro canisters with dual orbiting energy halos that refill **+50% Nitro**.
  - **High-Contrast Red/White Roadwork Barricades**: Alternating red/amber strobe beacons & reflective cones for unmistakable hazard visibility.
- **Power Drifting & Skidmarks**: Slide into corners with counter-steering front wheels, rear tire smoke plumes, persistent dark rubber skidmarks, and live drift combo multipliers.
- **Anti-AFK Randomized Traffic Fleet (Solo)**: 28 detailed vehicles (Sports Coupes, Sedans, Luxury SUVs, and 18-Wheeler Semi Trucks) across 10 lateral corridors with active lane-changing AI, turn signals, and ramp-avoidance steering.

### Hyper-Detailed Cars & Living World Assets
- **Nitro X-GT Supercar**: Sculpted widebody aerodynamics, hood vents, honeycombed front nose, A-pillars, carbon roof scoop, visible cockpit (steering wheel, bucket seats, glowing digital cluster), **V12 twin-turbo engine bay under louvered glass**, quad titanium exhausts, dual-blade LED taillights, and F1-style diffuser brake light.
- **Living Valley & Sky**:
  - **12 Flocks of Animated Birds** with independently flapping wings soaring in V-formations.
  - **Hot Air Balloons** with intermittent glowing propane burners.
  - **Wind Turbines** with spinning 3-blade rotors.
  - **Patrol Helicopter** with spinning main/tail rotors, blinking strobe, and night searchlight.
  - **Live Roadside Radar Speed Signs** displaying your real-time `km/h` + Highway Billboards, Interstate Gantries, Multi-species Trees, and Granite Outcrops.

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
| **`Space`** | Nitro Boost (up to `450 km/h` + plasma flames) |
| **`C`** | Cycle Camera (`Chase`, `Far Chase`, `Driver`, `Bonnet`) |
| **`T`** | Cycle Sky / Weather (`Clear Day`, `Golden Sunset`, `Midnight Neon`, `Rainstorm`) |
| **`B`** | Toggle Post-FX Bloom (`120Hz Direct Render` / `Bloom ON`) |
| **`H`** | Car Horn |
| **`M`** | Mute / Unmute Audio |
| **`Q`** | Pause / Resume |
| **`Enter`** | Restart on Game Over |

---

## Modular Architecture

```mermaid
flowchart TD
    Main["main.js (Game Loop, Garage, 1v1 Sync & 3D Physics)"]
    Main --> Config["src/config/cars.js (5 Cars up to 450 km/h & Highway Constants)"]
    Main --> Core["src/core/"]
    Main --> Textures["src/textures/"]
    Main --> Assets["src/assets/"]

    Core --> Renderer["renderer.js (120Hz Direct Render + Optional Bloom)"]
    Core --> Multiplayer["multiplayer.js (WebRTC P2P 1v1 Room Sync)"]
    Core --> Lighting["lighting.js (Physical Sky + PMREM + Shadows)"]
    Core --> Spline["roadSpline.js (3D Curves, Hills & Banking)"]
    Core --> Audio["audio.js (MP3s + 3D Spatial Web Audio)"]

    Textures --> PBR["pbrGenerator.js (Albedo, Normal & Roughness Maps)"]

    Assets --> Player["playerSupercarAsset.js"]
    Assets --> Traffic["trafficAssets.js"]
    Assets --> Road["roadAsset.js & rampAsset.js"]
    Assets --> World["terrainAsset.js, guardrailAsset.js, streetlightAsset.js"]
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
