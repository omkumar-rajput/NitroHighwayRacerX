/**
 * Shared highway dimensions (broad 38m 4-lane expressway for long-range forward visibility)
 * and 5 famous real-world GLB vehicles with bespoke performance specs & spatial sound profiles.
 */
export const ROAD_HALF_WIDTH = 19.0;
export const ROAD_CLAMP_X = 17.35;
export const GRASS_WARN_X = 15.5;

export const CHALLENGE_LANES = [-13.2, -4.5, 4.5, 13.2];
export const MEGA_RAMP_LANES = [-9.0, 0.0, 9.0];
export const TRAFFIC_CORRIDORS = [-14.8, -11.6, -8.4, -5.0, -1.7, 1.7, 5.0, 8.4, 11.6, 14.8];

export const BASE_SPEED_KMH_UNIT = 345;
export const GLOBAL_MAX_KMH = 450;

export const CAR_ROSTER = [
  {
    id: 'apex-rs',
    name: 'Porsche 911 GT3',
    className: 'German Track Coupe',
    tagline: 'Precision rear-engine Porsche 911 with twin titanium tips & crisp flat-6 howl',
    engineBadge: '4.0L High-Rev Flat-6',
    modelUrl: './assets/models/cars/porsche_911.glb',
    topSpeedKMH: 265,
    boostMaxKMH: 320,
    accelRate: 1.0,
    nitroAccelMult: 1.0,
    handling: 1.22,
    paintHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    caliperHex: 0xfacc15,
    wheelHex: 0xdbeafe,
    soundProfile: 'jdm',
    hornHz: 440,
  },
  {
    id: 'viper-gtr',
    name: 'Chevelle SS 454',
    className: 'Classic Muscle V8',
    tagline: '1970 Chevrolet Chevelle SS super-stock V8 beast with chrome trim & deep rumble',
    engineBadge: '7.4L LS6 Big-Block V8',
    modelUrl: './assets/models/cars/chevelle_ss.glb',
    topSpeedKMH: 295,
    boostMaxKMH: 355,
    accelRate: 1.08,
    nitroAccelMult: 1.08,
    handling: 1.1,
    paintHex: 0x059669,
    accentHex: 0xa3e635,
    caliperHex: 0xfacc15,
    wheelHex: 0xe2e8f0,
    soundProfile: 'v8',
    hornHz: 320,
  },
  {
    id: 'solaris-v10',
    name: 'Ferrari 458 Italia',
    className: 'Italian V8/V10 Exotic',
    tagline: 'Pininfarina sculpted Ferrari 458 Spider with authentic cockpit & screaming exhaust',
    engineBadge: '4.5L Naturally Aspirated Exotic',
    modelUrl: './assets/models/ferrari.glb',
    topSpeedKMH: 325,
    boostMaxKMH: 390,
    accelRate: 1.18,
    nitroAccelMult: 1.18,
    handling: 1.08,
    paintHex: 0xea580c,
    accentHex: 0xfbbf24,
    caliperHex: 0xfef08a,
    wheelHex: 0xd1d5db,
    soundProfile: 'v10',
    hornHz: 510,
  },
  {
    id: 'nitro-xgt',
    name: 'Lamborghini Aventador',
    className: 'Italian V12 Flagship',
    tagline: 'Razor-edged crimson V12 bull with Y-LED lighting & active aero intakes',
    engineBadge: '6.5L Naturally Aspirated V12',
    modelUrl: './assets/models/cars/lamborghini_aventador.glb',
    topSpeedKMH: 355,
    boostMaxKMH: 420,
    accelRate: 1.28,
    nitroAccelMult: 1.28,
    handling: 1.05,
    paintHex: 0xb91c1c,
    accentHex: 0xf97316,
    caliperHex: 0xf59e0b,
    wheelHex: 0xf1f5f9,
    soundProfile: 'v12',
    hornHz: 385,
  },
  {
    id: 'hyperion-450',
    name: 'McLaren P1 GTR',
    className: 'Track Hybrid Hypercar',
    tagline: 'Active-DRS track hypercar pushing 450 km/h with carbon aero & hybrid turbine',
    engineBadge: '3.8L Twin-Turbo V8 + IPAS Hybrid',
    modelUrl: './assets/models/cars/mclaren_p1_gtr.glb',
    topSpeedKMH: 380,
    boostMaxKMH: 450,
    accelRate: 1.42,
    nitroAccelMult: 1.48,
    handling: 1.1,
    paintHex: 0x1e293b,
    accentHex: 0x22d3ee,
    caliperHex: 0x22d3ee,
    wheelHex: 0x38bdf8,
    soundProfile: 'hyper',
    hornHz: 560,
  },
];

export function getCarById(id) {
  return CAR_ROSTER.find((c) => c.id === id) || CAR_ROSTER[3];
}
