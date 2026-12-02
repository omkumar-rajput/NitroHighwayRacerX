/**
 * Shared highway dimensions (broad 4-lane expressway for long-range forward visibility)
 * and the 5 selectable racing vehicles with distinct performance & visual specs.
 */
export const ROAD_HALF_WIDTH = 19.0;
export const ROAD_CLAMP_X = 18.2;
export const GRASS_WARN_X = 16.4;

export const CHALLENGE_LANES = [-13.5, -4.6, 4.6, 13.5];
export const MEGA_RAMP_LANES = [-9.0, 0.0, 9.0];
export const TRAFFIC_CORRIDORS = [-15.0, -11.8, -8.6, -5.2, -1.8, 1.8, 5.2, 8.6, 11.8, 15.0];

export const BASE_SPEED_KMH_UNIT = 345;
export const GLOBAL_MAX_KMH = 450;

export const CAR_ROSTER = [
  {
    id: 'apex-rs',
    name: 'Apex Street RS',
    className: 'Sport Coupe',
    tagline: 'Razor-sharp cornering & effortless drift balance',
    topSpeedKMH: 265,
    boostMaxKMH: 320,
    accelRate: 1.0,
    nitroAccelMult: 1.0,
    handling: 1.18,
    paintHex: 0x2563eb,
    accentHex: 0x38bdf8,
    caliperHex: 0x38bdf8,
    wingStyle: 'lip',
    roofScoop: false,
    twinFin: false,
  },
  {
    id: 'viper-gtr',
    name: 'Viper GT-R',
    className: 'Track GT',
    tagline: 'High-downforce track weapon with active GT wing',
    topSpeedKMH: 295,
    boostMaxKMH: 355,
    accelRate: 1.08,
    nitroAccelMult: 1.08,
    handling: 1.12,
    paintHex: 0x059669,
    accentHex: 0x34d399,
    caliperHex: 0xfacc15,
    wingStyle: 'gt',
    roofScoop: false,
    twinFin: false,
  },
  {
    id: 'solaris-v10',
    name: 'Solaris V10',
    className: 'Exotic Supercar',
    tagline: 'Screaming V10 mid-engine sprint specialist',
    topSpeedKMH: 325,
    boostMaxKMH: 390,
    accelRate: 1.18,
    nitroAccelMult: 1.18,
    handling: 1.05,
    paintHex: 0xea580c,
    accentHex: 0xfbbf24,
    caliperHex: 0xfef08a,
    wingStyle: 'gt',
    roofScoop: true,
    twinFin: false,
  },
  {
    id: 'nitro-xgt',
    name: 'Nitro X-GT',
    className: 'Twin-Turbo V12',
    tagline: 'Flagship crimson V12 engineered for highway dominance',
    topSpeedKMH: 355,
    boostMaxKMH: 420,
    accelRate: 1.28,
    nitroAccelMult: 1.28,
    handling: 1.02,
    paintHex: 0xb91c1c,
    accentHex: 0xf97316,
    caliperHex: 0xf59e0b,
    wingStyle: 'swan',
    roofScoop: true,
    twinFin: false,
  },
  {
    id: 'hyperion-450',
    name: 'Hyperion X-450',
    className: 'Le Mans Hypercar',
    tagline: 'Quad-turbo prototype pushing 450 km/h on full boost',
    topSpeedKMH: 380,
    boostMaxKMH: 450,
    accelRate: 1.42,
    nitroAccelMult: 1.48,
    handling: 1.06,
    paintHex: 0x312e81,
    accentHex: 0x22d3ee,
    caliperHex: 0x22d3ee,
    wingStyle: 'hyper',
    roofScoop: true,
    twinFin: true,
  },
];

export function getCarById(id) {
  return CAR_ROSTER.find((c) => c.id === id) || CAR_ROSTER[3];
}
