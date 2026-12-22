# Nitro Highway Racer X 3D

An endless-expressway Three.js / WebGL2 highway racing game with 5 normalized supercars, 6 dynamic weather & lighting presets, 6 streaming biomes, bicycle-model yaw & slip-angle physics, P2P WebRTC multiplayer, 4 customizable showroom drivers, and auto-detected mobile landscape touch controls.

Play live: **https://omkumar-rajput.github.io/NitroHighwayRacerX/**

---

## Highlights & Screenshots

### Showroom Garage & 5 Normalized Supercars
All 5 cars (`Porsche 911 GT3`, `Chevelle SS 454`, `Ferrari 458 Italia`, `Lamborghini Aventador`, `McLaren P1 GTR`) are scaled to consistent real-world proportions with clearcoat metallic paint, env-mapped glass, matte rubber tires, and auto-framed showroom camera on a brushed metallic turntable.

![Showroom Garage — Lamborghini Aventador](docs/progress/m3_cars/after_car_4.png)
![Showroom Riders & Turntable](docs/progress/m8_riders/char_kenji.png)

### Weather, AgX Tone Mapping & Silky Wet-Road Reflections
6 weather/time-of-day presets (`Sunny`, `Golden Sunset`, `Cloudy Overcast`, `Rainstorm`, `Night Highway`, `Snowfall`) powered by HDRI IBL, `THREE.AgXToneMapping`, per-weather split-tone color grading, normal-flattened wet tarmac puddle reflections, and dynamic night headlights + streetlight pools.

![Rainstorm Wet Reflections](docs/progress/m4_lighting/rain.png)
![Golden Sunset](docs/progress/m4_lighting/sunset.png)

### High-Speed Physics, 6 Biomes & True Spline Minimap
Centre-of-mass bicycle yaw physics, surface-dependent grip (`dry`, `rain`, `snow`, `grass`), triplanar cliff rock, 3-species forests (`pine`, `broadleaf oak`, `golden birch`), highway rest area & petrol station, and a heading-relative 28-sample spline minimap.

![High-Speed Drift Physics](docs/progress/m6_physics/drift_left.png)
![World & Spline Minimap](docs/progress/m9_hud/hud_minimap.png)

---

## Performance Presets
Measured on MacBook Chrome (Metal ANGLE) at `1440x900`:
- **LOW**: 60 FPS (`16.7ms`, shadows off, streamlined draw distance)
- **MEDIUM**: 59 FPS (`17.3ms`, 1024px shadows)
- **HIGH**: 55–61 FPS (`16.7–19.6ms`, 1024px shadows, half-res bloom, AgX color grading)
- **ULTRA / EXTREME**: Full draw distance, 2048px–4096px shadows, high-DPI bloom

## Controls
- **PC / Keyboard**: `W / ↑` Accelerate · `S / ↓` Brake · `A / D / ← / →` Steer · `Shift` Drift · `Space` Nitro · `E` Slam/Fight · `C` Camera · `T` Weather · `G` Quality · `B` Bloom · `F` Fullscreen · `H` Horn · `M` Mute · `Q` Pause
- **Mobile**: Automatically switches to translucent landscape touch controls (`Steer`, `Gas`, `Brake`, `Drift`, `Slam`, `Nitro`).

## Local Development & Asset Pipeline
```bash
npm install
npm run serve          # Serves on http://127.0.0.1:8125
npm run optimize:models # Dry-run GLB report (pass --apply to Draco+WebP compress)
```

See [`ARCHITECTURE.md`](ARCHITECTURE.md), [`ROADMAP.md`](ROADMAP.md), and [`ASSETS_CREDITS.md`](ASSETS_CREDITS.md) for full engineering details.

## Pro Lobby & Garage Showroom
- Enclosed 40m × 30m × 12m showroom-garage hall with real planar epoxy floor reflections, thick glowing turntable, animated skyline windows, and 3 saved lighting themes (`Day Studio`, `Sunset`, `Night Neon`).
- Animated 3D extruded chrome/neon `"NITRO HIGHWAY RACER X"` brand wall + LED highlight/leaderboard video wall.
- Cinematic camera rig with skippable 4s intro fly-through, `Q / E` tab navigation, interactive drag-orbit/scroll-zoom + camera angle pills in Garage view, and rolling garage-door `START RACE` launch transition.
- Ambient Web Audio garage soundscape with volume slider, mute toggle, and `Reduce Motion` accessibility setting.

## Reframe, Rotating Turntable & Floating UI (`feature/pro-lobby`)
- **Rotating Turntable**: continuous idle rotation in Play (`6°/s`), adjustable showcase rotation in Garage (`0–60°/s`, Pause/Play, direction flip, one-shot `360°` spin, `Auto` camera showcase cycling), drag-to-spin with inertia, keyboard `A/D` + `Space`, counter-rotating LED ring, and fixed rider beside the platform.
- **Floating Space-Efficient UI**: slim 48px top bar, compact right-edge mode tiles, bottom-left icon dock, floating bottom-center 5-car carousel, floating rotation/camera pill toolbar, Photo Mode (`H` / `👁`), and auto-fade while dragging.
- **Measured UI Coverage**: `8.51%` Play (`1920×1080`), `11.84%` Play (`1440×900`), `15.81%` Play (`1280×720`), `12.61%` Garage (`1440×900`).
- Before/after screenshots saved under `docs/progress/reframe/`.

## NYC Penthouse Garage & Symmetric 3D Turntable (`feature/pro-lobby`)
- **Symmetric LatheGeometry Turntable** (`src/assets/lobbyTurntableAsset.js`): rebuilt with a mathematically symmetric cross-section, 24 equal counter-rotating LED blocks, 24 hex bolts, satin graphite CNC top with center `"NX"` emblem, snug per-car diameter scaling, and 4-point symmetric overhead fill lighting (`2.08%` left/right luminance difference, target `≤ 8%`).
- **Off-Platform Driver Spotlit Pad**: fixed world-space pad (`-5.25, 1.35`) completely clear of the spinning turntable with soft overhead spot cone.
- **Manhattan Night-City Skyline** (`src/assets/lobbyNycSkylineAsset.js`): replaced the front rolling shutter and `EXIT // EXPRESSWAY` sign with floor-to-ceiling black-steel panoramic glass overlooking 165+ instanced glowing skyscrapers, spires with blinking beacons, suspension bridge with moving traffic streaks, 2 gliding helicopters, fictional rooftop billboards (`GARAGE 57`, `VOLTIX`, `AFTER HOURS`, `APEXLAB`), and 3 themes (`Night City`, `Golden Hour`, `Rainy Night` with rain-on-glass shader and distant lightning).
- Before/after screenshots saved under `docs/progress/nyc_garage/`.

## 4K Graphics, Thermal & Clean HUD Overhaul (`feature/4k-overhaul`)
- **Thermal & Efficiency (Stage 1)**: removed expensive `HalfFloatType` MSAA (`samples: 0`), added default `60 fps` frame pacing cap (stops 120/144 Hz MacBook overheating), pauses rendering completely when paused or tab hidden, and hides the debug profiler behind **`F3`**.
- **CDN Asset Pipeline (Stage 2)**: added `scripts/upload_assets.mjs` + `assets/assetManifest.json` (`68` Core assets, `35.82 MB`, SHA-256 hashed, respecting Cloudflare Pages Direct Upload's `25 MiB` per-file / `20,000` files / `500` deploys/month free limits).
- **Atmosphere & Grading (Stages 3–5)**: lifted sky-blue aerial perspective haze, warm golden sunlit highlights, and cool shadow split-toning in `src/core/lighting.js`.
- **Forza-Style Minimal HUD (Stages 6–9)**: slim translucent top-left strip, bottom-left circular minimap, bottom-right translucent italic speedometer arc, glowing combo/event banner, and controls strip hidden until **`?`**.
- Before/after screenshots saved under `docs/progress/4k/`.
