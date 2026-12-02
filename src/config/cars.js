/**
 * Shared highway dimensions (broad 38m 4-lane expressway for long-range forward visibility)
 * and the 5 completely unique racing vehicles with bespoke 3D body styles & sound profiles.
 */
export const ROAD_HALF_WIDTH = 19.0;
export const ROAD_CLAMP_X = 18.2;
export const GRASS_WARN_X = 16.4;

export const CHALLENGE_LANES = [-13.5, -4.6, 4.6, 13.5];
export const MEGA_RAMP_LANES = [-9.0, 0.0, 9.0];
export const TRAFFIC_CORRIDORS = [-15.2, -12.0, -8.8, -5.4, -1.8, 1.8, 5.4, 8.8, 12.0, 15.2];

export const BASE_SPEED_KMH_UNIT = 345;
export const GLOBAL_MAX_KMH = 450;

export const CAR_ROSTER = [
  {
    id: 'apex-rs',
    name: 'Apex Street RS',
    className: 'JDM Widebody Turbo',
    tagline: 'Box-flared street coupe with dual titanium cannons & turbo flutter',
    engineBadge: '2.6L Twin-Turbo I6',
    topSpeedKMH: 265,
    boostMaxKMH: 320,
    accelRate: 1.0,
    nitroAccelMult: 1.0,
    handling: 1.2,
    paintHex: 0x2563eb,
    accentHex: 0x38bdf8,
    caliperHex: 0x38bdf8,
    wheelHex: 0xd97706,
    soundProfile: 'jdm',
    hornHz: 440,
  },
  {
    id: 'viper-gtr',
    name: 'Viper GT-R',
    className: 'Muscle V8 GT3',
    tagline: 'Long-nose supercharged V8 beast with side pipes & GT3 dive planes',
    engineBadge: '6.2L Supercharged V8',
    topSpeedKMH: 295,
    boostMaxKMH: 355,
    accelRate: 1.08,
    nitroAccelMult: 1.08,
    handling: 1.12,
    paintHex: 0x059669,
    accentHex: 0xa3e635,
    caliperHex: 0xfacc15,
    wheelHex: 0xe2e8f0,
    soundProfile: 'v8',
    hornHz: 320,
  },
  {
    id: 'solaris-v10',
    name: 'Solaris V10',
    className: 'Italian Wedge V10',
    tagline: 'Razor-sharp mid-engine wedge with gold V10 glass bay & hex exhaust',
    engineBadge: '5.2L Naturally Aspirated V10',
    topSpeedKMH: 325,
    boostMaxKMH: 390,
    accelRate: 1.18,
    nitroAccelMult: 1.18,
    handling: 1.06,
    paintHex: 0xea580c,
    accentHex: 0xfbbf24,
    caliperHex: 0xfef08a,
    wheelHex: 0x94a3b8,
    soundProfile: 'v10',
    hornHz: 510,
  },
  {
    id: 'nitro-xgt',
    name: 'Nitro X-GT',
    className: 'Twin-Turbo V12',
    tagline: 'Sculpted crimson V12 flagship with swan-neck wing & quad titanium tips',
    engineBadge: '6.5L Twin-Turbo V12',
    topSpeedKMH: 355,
    boostMaxKMH: 420,
    accelRate: 1.28,
    nitroAccelMult: 1.28,
    handling: 1.04,
    paintHex: 0xb91c1c,
    accentHex: 0xf97316,
    caliperHex: 0xf59e0b,
    wheelHex: 0xf1f5f9,
    soundProfile: 'v12',
    hornHz: 385,
  },
  {
    id: 'hyperion-450',
    name: 'Hyperion X-450',
    className: 'Le Mans Hypercar',
    tagline: 'Canopy LMP hypercar pushing 450 km/h with central fin & tri-jet turbine',
    engineBadge: 'Hybrid Tri-Turbine V12',
    topSpeedKMH: 380,
    boostMaxKMH: 450,
    accelRate: 1.42,
    nitroAccelMult: 1.48,
    handling: 1.08,
    paintHex: 0x312e81,
    accentHex: 0x22d3ee,
    caliperHex: 0x22d3ee,
    wheelHex: 0x22d3ee,
    soundProfile: 'hyper',
    hornHz: 560,
  },
];

export function getCarById(id) {
  return CAR_ROSTER.find((c) => c.id === id) || CAR_ROSTER[3];
}
