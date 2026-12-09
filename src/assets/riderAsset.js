import * as THREE from 'three';
import {
  createArticulatedHumanRig,
  HAIR_STYLES,
  TOP_STYLES,
  BOTTOM_STYLES,
  SHOE_STYLES,
  JACKET_SUIT_STYLES,
  HEADGEAR_STYLES,
  SKIN_TONES,
  FINISH_TYPES,
} from './humanRigBuilder.js';

const OUTFIT_STORAGE_KEY = 'nitrox_rider_outfits_v2';
const CHAR_STORAGE_KEY = 'nitrox_selected_char_v1';

export {
  HAIR_STYLES,
  TOP_STYLES,
  BOTTOM_STYLES,
  SHOE_STYLES,
  JACKET_SUIT_STYLES,
  HEADGEAR_STYLES,
  SKIN_TONES,
  FINISH_TYPES,
};

export const RIDER_CHARACTERS = [
  {
    id: 'marco',
    name: 'Marco Veloce',
    role: 'Italian Street Legend',
    tagline: 'Confident · Slick Leather',
    badge: '🇮🇹',
    gender: 'male',
    heightScale: 1.04,
    idleSequence: ['marco_lean', 'marco_watch', 'marco_collar', 'marco_crossed'],
    defaultOutfit: {
      skinTone: '#d8a37c',
      eyeColor: '#3b2414',
      expression: 'smirk',
      hair: 'slick_back',
      hairColor: '#171717',
      top: 'tshirt',
      bottom: 'jeans',
      shoes: 'racing_boots',
      jacket: 'leather_jacket',
      headgear: 'none',
      topColor: '#dc2626',
      accentColor: '#f59e0b',
      bottomColor: '#1e293b',
      shoeColor: '#111827',
      finish: 'leather',
      accSunglasses: true,
      accGloves: true,
      accWatch: true,
      accChain: false,
      accEarrings: false,
      accHeadset: false,
    },
  },
  {
    id: 'kenji',
    name: 'Kenji Drift',
    role: 'Japanese Drift King',
    tagline: 'Spiky Dyed · Track Style',
    badge: '🇯🇵',
    gender: 'male',
    heightScale: 0.99,
    idleSequence: ['kenji_stretch', 'kenji_knuckles', 'kenji_drift_hand', 'kenji_gloves'],
    defaultOutfit: {
      skinTone: '#ecc39e',
      eyeColor: '#1f1612',
      expression: 'focused',
      hair: 'spikes',
      hairColor: '#38bdf8',
      top: 'hoodie',
      bottom: 'cargo',
      shoes: 'high_tops',
      jacket: 'track_jacket',
      headgear: 'none',
      topColor: '#f59e0b',
      accentColor: '#06b6d4',
      bottomColor: '#18181b',
      shoeColor: '#f8fafc',
      finish: 'matte',
      accSunglasses: false,
      accGloves: true,
      accWatch: false,
      accChain: true,
      accEarrings: false,
      accHeadset: false,
    },
  },
  {
    id: 'elena',
    name: 'Elena Vega',
    role: 'Rally Champion',
    tagline: 'Braided · Athletic Grit',
    badge: '🏁',
    gender: 'female',
    heightScale: 1.0,
    idleSequence: ['elena_warmup', 'elena_braid', 'elena_tire_check', 'elena_warmup'],
    defaultOutfit: {
      skinTone: '#c68b59',
      eyeColor: '#166534',
      expression: 'confident',
      hair: 'braids',
      hairColor: '#5c3317',
      top: 'tank',
      bottom: 'track_pants',
      shoes: 'combat_boots',
      jacket: 'rally_suit',
      headgear: 'visor',
      topColor: '#2563eb',
      accentColor: '#facc15',
      bottomColor: '#0f172a',
      shoeColor: '#1e293b',
      finish: 'matte',
      accSunglasses: false,
      accGloves: true,
      accWatch: true,
      accChain: false,
      accEarrings: true,
      accHeadset: false,
    },
  },
  {
    id: 'zara',
    name: 'Zara Nitro',
    role: 'Neon Stunt Queen',
    tagline: 'Selfies · Neon Pixie',
    badge: '⚡',
    gender: 'female',
    heightScale: 0.96,
    idleSequence: ['zara_selfie_high', 'zara_selfie_tilt', 'zara_selfie_pout', 'zara_selfie_peace'],
    defaultOutfit: {
      skinTone: '#b3754a',
      eyeColor: '#7c3aed',
      expression: 'cheerful',
      hair: 'pixie',
      hairColor: '#ec4899',
      top: 'crop_top',
      bottom: 'joggers',
      shoes: 'high_tops',
      jacket: 'bomber_jacket',
      headgear: 'none',
      topColor: '#ec4899',
      accentColor: '#22d3ee',
      bottomColor: '#1e1b4b',
      shoeColor: '#06b6d4',
      finish: 'neon',
      accSunglasses: true,
      accGloves: false,
      accWatch: false,
      accChain: true,
      accEarrings: true,
      accHeadset: false,
    },
  },
  {
    id: 'aiko',
    name: 'Aiko Storm',
    role: 'Pro Esports Sim Racer',
    tagline: 'Twin Tails · Streetwear',
    badge: '🎧',
    gender: 'female',
    heightScale: 0.95,
    idleSequence: ['aiko_scroll', 'aiko_headset', 'aiko_gamer', 'aiko_scroll'],
    defaultOutfit: {
      skinTone: '#f5d0b5',
      eyeColor: '#2563eb',
      expression: 'focused',
      hair: 'twin_tails',
      hairColor: '#8b5cf6',
      top: 'hoodie',
      bottom: 'joggers',
      shoes: 'sneakers',
      jacket: 'tech_vest',
      headgear: 'headband',
      topColor: '#6366f1',
      accentColor: '#38bdf8',
      bottomColor: '#111827',
      shoeColor: '#e2e8f0',
      finish: 'carbon',
      accSunglasses: false,
      accGloves: false,
      accWatch: true,
      accChain: false,
      accEarrings: true,
      accHeadset: true,
    },
  },
  {
    id: 'mia',
    name: 'Mia Apex',
    role: 'Track-Day F1 Prodigy',
    tagline: 'High Ponytail · Pro Suit',
    badge: '🏎️',
    gender: 'female',
    heightScale: 1.01,
    idleSequence: ['mia_helmet', 'mia_pit_stretch', 'mia_hips', 'mia_helmet'],
    defaultOutfit: {
      skinTone: '#ecc39e',
      eyeColor: '#0284c7',
      expression: 'confident',
      hair: 'high_ponytail',
      hairColor: '#b45309',
      top: 'turtleneck',
      bottom: 'track_pants',
      shoes: 'racing_boots',
      jacket: 'f1_suit',
      headgear: 'helmet',
      topColor: '#ef4444',
      accentColor: '#ffffff',
      bottomColor: '#0f172a',
      shoeColor: '#dc2626',
      finish: 'carbon',
      accSunglasses: false,
      accGloves: true,
      accWatch: false,
      accChain: false,
      accEarrings: false,
      accHeadset: false,
    },
  },
];

const JOINT_NAMES = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'shoulderR',
  'upperArmL',
  'upperArmR',
  'forearmL',
  'forearmR',
  'handL',
  'handR',
  'thighL',
  'thighR',
  'shinL',
  'shinR',
  'footL',
  'footR',
];

function zeroPose() {
  const p = { hipYOffset: 0, hipXOffset: 0, hipZOffset: 0, showPhone: false };
  for (const name of JOINT_NAMES) {
    p[name] = [0, 0, 0];
  }
  return p;
}

/**
 * Evaluates a target pose object (joint Euler angles + hip offsets + phone flag)
 * for a given animation state name and phase time `t`.
 */
function evaluatePose(stateName, t, charPhaseOffset = 0) {
  const p = zeroPose();
  const s1 = Math.sin(t * 2.1 + charPhaseOffset);
  const s2 = Math.sin(t * 4.2 + charPhaseOffset);
  const c1 = Math.cos(t * 2.1 + charPhaseOffset);

  // Base natural weight shift & breathing
  p.hips = [0, s1 * 0.03, s1 * 0.02];
  p.spine = [0.02 + s1 * 0.015, 0, -s1 * 0.015];
  p.chest = [s2 * 0.015, 0, 0];
  p.upperArmL = [0.08, 0, 0.14 + s1 * 0.02];
  p.upperArmR = [0.08, 0, -0.14 - s1 * 0.02];
  p.forearmL = [-0.18, 0, 0];
  p.forearmR = [-0.18, 0, 0];

  switch (stateName) {
    // --- ZARA: 4 Selfie variations ---
    case 'zara_selfie_high': {
      p.showPhone = true;
      p.hips = [0, -0.14, 0.06];
      p.hipXOffset = 0.02;
      p.spine = [-0.04, 0.08, -0.05];
      p.head = [-0.14 + s1 * 0.05, 0.18, 0.14];
      p.upperArmR = [-1.35 + s1 * 0.04, -0.25, -0.35];
      p.forearmR = [-0.85, 0.2, 0];
      p.handR = [-0.2, -0.3, 0.25];
      p.upperArmL = [0.22, 0, 0.26];
      p.forearmL = [-0.65, 0, -0.25];
      p.thighL = [-0.08, 0, 0.06];
      p.shinL = [0.14, 0, 0];
      break;
    }
    case 'zara_selfie_tilt': {
      p.showPhone = true;
      p.hips = [0, 0.12, -0.05];
      p.spine = [0.03, -0.1, 0.06];
      p.head = [0.08, -0.16, -0.22 + s1 * 0.04];
      p.upperArmR = [-1.15, -0.15, -0.45];
      p.forearmR = [-0.95, 0.25, 0];
      p.upperArmL = [-0.95, 0.15, 0.32];
      p.forearmL = [-0.9, -0.2, 0];
      p.handL = [0, 0, -0.25]; // peace sign hand near cheek
      break;
    }
    case 'zara_selfie_pout': {
      p.showPhone = true;
      p.hips = [0, -0.08, 0.04];
      p.chest = [0.04, 0.14, 0];
      p.head = [0.06, -0.12, 0.18];
      p.upperArmR = [-1.05, 0.1, -0.22];
      p.forearmR = [-1.1, 0.35, 0];
      p.upperArmL = [0.15, 0, 0.28];
      p.forearmL = [-0.45, 0, -0.18];
      break;
    }
    case 'zara_selfie_peace': {
      p.showPhone = true;
      p.hips = [0, 0.06, 0.03];
      p.head = [-0.1, 0.1, -0.15];
      p.upperArmR = [-1.42, -0.1, -0.28];
      p.forearmR = [-0.72, 0.15, 0];
      p.upperArmL = [-1.25 + s1 * 0.06, 0.25, 0.55];
      p.forearmL = [-0.65, 0, 0.2];
      p.thighR = [-0.1, 0, -0.06];
      p.shinR = [0.18, 0, 0];
      break;
    }

    // --- MARCO: Lean, watch, collar, crossed ---
    case 'marco_lean': {
      p.hips = [0.05, 0.18, 0.06];
      p.hipZOffset = -0.04;
      p.spine = [-0.06, -0.12, 0.04];
      p.head = [0.04, -0.18 + s1 * 0.04, -0.04];
      p.upperArmL = [0.18, 0, 0.32];
      p.forearmL = [-0.85, 0, -0.4];
      p.upperArmR = [0.15, 0, -0.26];
      p.forearmR = [-0.55, 0, 0.35];
      p.thighL = [-0.14, 0, 0.08];
      p.shinL = [0.22, 0, 0];
      break;
    }
    case 'marco_watch': {
      p.hips = [0, 0.05, 0];
      p.spine = [0.08, -0.06, 0];
      p.head = [0.24, 0.22, -0.08];
      p.upperArmL = [-0.75, 0.35, 0.22];
      p.forearmL = [-1.35, -0.45, 0.3];
      p.handL = [0.1, 0.2, 0];
      p.upperArmR = [0.1, 0, -0.16];
      p.forearmR = [-0.25, 0, 0];
      break;
    }
    case 'marco_collar': {
      p.hips = [0, -0.06, 0];
      p.chest = [-0.04, 0.05, 0];
      p.head = [-0.06, 0.08, 0.04];
      p.upperArmL = [-0.95, 0.32, 0.28];
      p.forearmL = [-1.45, -0.2, 0];
      p.upperArmR = [-0.95, -0.32, -0.28];
      p.forearmR = [-1.45, 0.2, 0];
      break;
    }
    case 'marco_crossed': {
      p.hips = [0, 0.08, -0.03];
      p.chest = [-0.03, 0, 0];
      p.head = [0.02, -0.08 + s1 * 0.03, 0];
      p.upperArmL = [-0.58, 0.45, 0.22];
      p.forearmL = [-1.25, -0.75, 0.35];
      p.upperArmR = [-0.62, -0.45, -0.22];
      p.forearmR = [-1.25, 0.75, -0.35];
      p.thighL = [0, 0.06, 0.05];
      p.thighR = [0, -0.06, -0.05];
      break;
    }

    // --- KENJI: Stretch, knuckles, drift-hand, gloves ---
    case 'kenji_stretch': {
      p.hips = [0, 0, 0];
      p.spine = [-0.08, 0, s1 * 0.08];
      p.chest = [-0.08, 0, s1 * 0.06];
      p.head = [-0.1, 0, -s1 * 0.08];
      p.upperArmL = [-2.35, 0.15, 0.28];
      p.forearmL = [-0.35, 0, -0.25];
      p.upperArmR = [-2.35, -0.15, -0.28];
      p.forearmR = [-0.35, 0, 0.25];
      break;
    }
    case 'kenji_knuckles': {
      p.hips = [0, 0.05, 0];
      p.spine = [0.06, 0, 0];
      p.head = [0.14, 0, -0.06];
      p.upperArmL = [-0.72, 0.55, 0.22];
      p.forearmL = [-1.15, -0.5, 0];
      p.upperArmR = [-0.72, -0.55, -0.22];
      p.forearmR = [-1.15, 0.5, 0];
      break;
    }
    case 'kenji_drift_hand': {
      const steer = Math.sin(t * 3.4) * 0.25;
      p.hips = [0, -0.1, 0.04];
      p.spine = [0.05, 0.12, 0];
      p.head = [0.02, -0.1 + steer * 0.2, 0.05];
      p.upperArmR = [-0.92, -0.15, -0.28 + steer];
      p.forearmR = [-0.95, 0.3, steer * 0.6];
      p.upperArmL = [-0.65, 0.2, 0.25];
      p.forearmL = [-0.85, -0.2, 0];
      break;
    }
    case 'kenji_gloves': {
      p.hips = [0, -0.05, 0];
      p.head = [0.18, -0.12, 0];
      p.upperArmL = [-0.65, 0.4, 0.15];
      p.forearmL = [-1.05, -0.35, 0.2];
      p.upperArmR = [-0.78, -0.35, -0.18];
      p.forearmR = [-1.2, 0.35, -0.2 + s2 * 0.12];
      break;
    }

    // --- ELENA: Warm-up, braid, tire check ---
    case 'elena_warmup': {
      p.hips = [0, s1 * 0.12, 0];
      p.spine = [0.04, s1 * 0.16, 0];
      p.chest = [0, s1 * 0.18, 0];
      p.head = [0, -s1 * 0.14, 0];
      p.upperArmL = [-0.55, 0.3, 0.45];
      p.forearmL = [-1.1, 0, -0.3];
      p.upperArmR = [-0.55, -0.3, -0.45];
      p.forearmR = [-1.1, 0, 0.3];
      p.thighL = [0, 0, 0.08];
      p.thighR = [0, 0, -0.08];
      break;
    }
    case 'elena_braid': {
      p.hips = [0, 0.06, -0.03];
      p.head = [0.1, -0.22, 0.12];
      p.upperArmR = [-1.45, -0.25, -0.32];
      p.forearmR = [-1.35, 0.2, 0];
      p.upperArmL = [-0.55, 0.2, 0.25];
      p.forearmL = [-0.85, -0.15, 0];
      break;
    }
    case 'elena_tire_check': {
      p.hipYOffset = -0.34;
      p.hips = [0.22, 0.24, 0];
      p.spine = [0.38, 0.12, 0];
      p.chest = [0.22, 0.08, 0];
      p.head = [-0.32, 0.28, 0];
      p.thighL = [-1.15, 0.08, 0.12];
      p.shinL = [1.55, 0, 0];
      p.footL = [-0.35, 0, 0];
      p.thighR = [-0.85, -0.08, -0.1];
      p.shinR = [1.25, 0, 0];
      p.upperArmR = [-0.75, -0.12, -0.16];
      p.forearmR = [-0.35, 0, 0];
      p.upperArmL = [-0.45, 0.15, 0.25];
      p.forearmL = [-0.7, 0, 0];
      break;
    }

    // --- AIKO: Scroll phone, tap headset, gamer pose ---
    case 'aiko_scroll': {
      p.showPhone = true;
      p.hips = [0, 0.04, -0.02];
      p.spine = [0.07, 0, 0];
      p.head = [0.28 + s1 * 0.03, 0, 0.04];
      p.upperArmL = [-0.68, 0.28, 0.16];
      p.forearmL = [-1.18, -0.28, 0.12];
      p.upperArmR = [-0.62, -0.22, -0.18];
      p.forearmR = [-1.15, 0.22, -0.15 + s2 * 0.06];
      break;
    }
    case 'aiko_headset': {
      p.hips = [0, -0.08, 0.03];
      p.head = [-0.04, 0.16, -0.12];
      p.upperArmR = [-1.25, -0.2, -0.48];
      p.forearmR = [-1.62, 0.1, 0];
      p.handR = [0, 0, 0.2];
      p.upperArmL = [0.12, 0, 0.24];
      p.forearmL = [-0.55, 0, -0.2];
      break;
    }
    case 'aiko_gamer': {
      p.hips = [0, 0.08, 0];
      p.chest = [-0.06, -0.06, 0];
      p.head = [-0.08, 0.08, -0.08];
      p.upperArmL = [-1.35, 0.18, 0.42];
      p.forearmL = [-0.65, 0, -0.18];
      p.upperArmR = [-1.05, -0.15, -0.38];
      p.forearmR = [-0.95, 0.2, 0.15];
      p.thighL = [-0.08, 0, 0.06];
      p.shinL = [0.16, 0, 0];
      break;
    }

    // --- MIA: Adjust helmet, pit-lane stretch, hands on hips ---
    case 'mia_helmet': {
      p.hips = [0, -0.05, 0];
      p.spine = [0.02, 0.05, 0];
      p.head = [0.06, -0.12 + s1 * 0.04, 0];
      p.upperArmL = [-1.32, 0.22, 0.35];
      p.forearmL = [-1.35, -0.15, 0];
      p.upperArmR = [-1.32, -0.22, -0.35];
      p.forearmR = [-1.35, 0.15, 0];
      break;
    }
    case 'mia_pit_stretch': {
      p.hips = [0, 0.04, 0.03];
      p.spine = [0.04, 0, 0];
      p.head = [-0.06, 0, 0.12 * s1];
      p.upperArmR = [-1.05, -0.45, -0.35];
      p.forearmR = [-0.55, 0.2, 0];
      p.upperArmL = [-0.85, 0.35, 0.22];
      p.forearmL = [-1.1, 0, 0];
      break;
    }
    case 'mia_hips': {
      p.hips = [0, 0.06, -0.03];
      p.chest = [-0.05, 0, 0];
      p.head = [-0.02, -0.08 + s1 * 0.03, 0];
      p.upperArmL = [0.18, 0.2, 0.42];
      p.forearmL = [-1.18, -0.25, -0.52];
      p.upperArmR = [0.18, -0.2, -0.42];
      p.forearmR = [-1.18, 0.25, 0.52];
      p.thighL = [0, 0, 0.07];
      p.thighR = [0, 0, -0.07];
      break;
    }

    // --- 4 FULL-BODY EMOTES (wave, trophy, fire, point) ---
    case 'emote_wave': {
      const wave = Math.sin(t * 7.8) * 0.35;
      p.hips = [0, 0.08, 0.04];
      p.spine = [-0.04, -0.06, -0.04];
      p.head = [-0.08, 0.06, -0.08];
      p.upperArmR = [-2.45, -0.15, -0.45 + wave * 0.35];
      p.forearmR = [-0.55 + wave * 0.45, 0, 0.25];
      p.handR = [0, 0, wave * 0.35];
      p.upperArmL = [0.15, 0, 0.25];
      p.forearmL = [-0.55, 0, -0.2];
      break;
    }
    case 'emote_trophy': {
      const pump = Math.sin(t * 6.0) * 0.14;
      p.hipYOffset = Math.max(0, Math.sin(t * 4.5)) * 0.04;
      p.hips = [0, 0, 0];
      p.spine = [-0.1, 0, 0];
      p.chest = [-0.08, 0, 0];
      p.head = [-0.22, 0, 0];
      p.upperArmL = [-2.55 + pump, 0.18, 0.38];
      p.forearmL = [-0.35, 0, -0.18];
      p.upperArmR = [-2.55 - pump, -0.18, -0.38];
      p.forearmR = [-0.35, 0, 0.18];
      p.thighL = [-0.08, 0, 0.08];
      p.thighR = [-0.08, 0, -0.08];
      p.shinL = [0.16, 0, 0];
      p.shinR = [0.16, 0, 0];
      break;
    }
    case 'emote_fire': {
      const hype = Math.sin(t * 8.5);
      p.hipYOffset = Math.abs(hype) * 0.035;
      p.hips = [0.06, hype * 0.14, 0];
      p.spine = [0.08, -hype * 0.1, 0];
      p.head = [-0.1, hype * 0.1, 0];
      p.upperArmL = [-1.45 + hype * 0.35, 0.25, 0.32];
      p.forearmL = [-1.05, 0, 0];
      p.upperArmR = [-1.45 - hype * 0.35, -0.25, -0.32];
      p.forearmR = [-1.05, 0, 0];
      p.thighL = [-0.14, 0, 0.08];
      p.shinL = [0.24, 0, 0];
      p.thighR = [-0.14, 0, -0.08];
      p.shinR = [0.24, 0, 0];
      break;
    }
    case 'emote_point': {
      p.hips = [0, -0.18, 0];
      p.spine = [0.06, 0.16, 0];
      p.chest = [0.04, 0.12, 0];
      p.head = [-0.04, -0.1, 0.04];
      p.upperArmR = [-1.48, -0.12, -0.12];
      p.forearmR = [-0.08, 0, 0];
      p.handR = [0, 0, 0];
      p.upperArmL = [0.22, 0.15, 0.34];
      p.forearmL = [-1.1, -0.2, -0.4];
      p.thighL = [-0.14, 0, 0.06];
      p.shinL = [0.22, 0, 0];
      break;
    }
    default:
      break;
  }

  return p;
}

function createPoseState() {
  return {
    current: zeroPose(),
    animTime: 0,
    idleIndex: 0,
    idleTimer: 0,
    emote: null,
    emoteTimer: 0,
    blinkTimer: 1.5 + Math.random() * 2.5,
    blinkAmt: 0,
    hairSwayX: 0,
    hairSwayZ: 0,
  };
}

function stepRigAnimation(rigObj, poseState, idleSequence, dt, phaseOffset = 0, lookAtYaw = 0, lookAtPitch = 0) {
  poseState.animTime += dt;
  poseState.idleTimer += dt;

  // Cycle signature garage idle variations smoothly every ~4.2s
  if (!poseState.emote && poseState.idleTimer > 4.2) {
    poseState.idleTimer = 0;
    poseState.idleIndex = (poseState.idleIndex + 1) % idleSequence.length;
  }

  if (poseState.emote) {
    poseState.emoteTimer -= dt;
    if (poseState.emoteTimer <= 0) {
      poseState.emote = null;
    }
  }

  const activeStateName = poseState.emote
    ? `emote_${poseState.emote}`
    : idleSequence[poseState.idleIndex % idleSequence.length];

  const target = evaluatePose(activeStateName, poseState.animTime, phaseOffset);

  // 0.3s smooth crossfade blending (exponential smoothing: 1 - exp(-dt / 0.11) reaches ~94% in 0.3s)
  const alpha = 1 - Math.exp(-dt / 0.11);
  const cur = poseState.current;
  cur.hipYOffset += (target.hipYOffset - cur.hipYOffset) * alpha;
  cur.hipXOffset += (target.hipXOffset - cur.hipXOffset) * alpha;
  cur.hipZOffset += (target.hipZOffset - cur.hipZOffset) * alpha;
  cur.showPhone = target.showPhone;

  for (const name of JOINT_NAMES) {
    const c = cur[name];
    const tg = target[name];
    c[0] += (tg[0] - c[0]) * alpha;
    c[1] += (tg[1] - c[1]) * alpha;
    c[2] += (tg[2] - c[2]) * alpha;

    const j = rigObj.joints[name];
    if (j) {
      j.rotation.set(c[0], c[1], c[2]);
    }
  }

  rigObj.joints.hips.position.set(
    cur.hipXOffset,
    rigObj.baseHipY + cur.hipYOffset,
    cur.hipZOffset
  );

  // Subtle head/eye look-at blend
  if (!poseState.emote && !cur.showPhone) {
    rigObj.joints.head.rotation.y += lookAtYaw * 0.25;
    rigObj.joints.head.rotation.x += lookAtPitch * 0.15;
  }

  // Phone visibility
  if (rigObj.phoneGroup) {
    rigObj.phoneGroup.visible = Boolean(cur.showPhone);
  }

  // Secondary hair motion (spring/lag follow)
  const targetHairZ = -cur.spine[2] * 0.8 + Math.sin(poseState.animTime * 2.6 + phaseOffset) * 0.04;
  const targetHairX = Math.max(0.02, cur.head[0] * 0.35 + 0.05);
  poseState.hairSwayZ += (targetHairZ - poseState.hairSwayZ) * Math.min(1, dt * 8);
  poseState.hairSwayX += (targetHairX - poseState.hairSwayX) * Math.min(1, dt * 8);
  if (rigObj.joints.hairTailL) {
    rigObj.joints.hairTailL.rotation.z = poseState.hairSwayZ;
    rigObj.joints.hairTailL.rotation.x = poseState.hairSwayX;
  }
  if (rigObj.joints.hairTailR) {
    rigObj.joints.hairTailR.rotation.z = -poseState.hairSwayZ;
    rigObj.joints.hairTailR.rotation.x = poseState.hairSwayX;
  }

  // Natural blinking
  poseState.blinkTimer -= dt;
  if (poseState.blinkTimer <= 0) {
    poseState.blinkAmt = 1.0;
    poseState.blinkTimer = 2.4 + Math.random() * 2.8;
  }
  poseState.blinkAmt = Math.max(0, poseState.blinkAmt - dt * 9.0);
  const { eyelidL, eyelidR, irisL, irisR } = rigObj.getFaceParts();
  const eyeYScale = 1 - poseState.blinkAmt * 0.88;
  if (eyelidL) eyelidL.scale.y = 0.25 + poseState.blinkAmt * 1.1;
  if (eyelidR) eyelidR.scale.y = 0.25 + poseState.blinkAmt * 1.1;
  if (irisL) irisL.scale.y = eyeYScale;
  if (irisR) irisR.scale.y = eyeYScale;
}

function loadSavedOutfits() {
  try {
    const raw = localStorage.getItem(OUTFIT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOutfits(map) {
  try {
    localStorage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadSelectedCharId() {
  try {
    const id = localStorage.getItem(CHAR_STORAGE_KEY);
    return RIDER_CHARACTERS.some((c) => c.id === id) ? id : 'marco';
  } catch {
    return 'marco';
  }
}

function saveSelectedCharId(id) {
  try {
    localStorage.setItem(CHAR_STORAGE_KEY, id);
  } catch {
    // ignore
  }
}

export function getCharacterById(id) {
  return RIDER_CHARACTERS.find((c) => c.id === id) || RIDER_CHARACTERS[0];
}

export function createRiderAsset(scene) {
  const riderGroup = new THREE.Group();
  riderGroup.visible = false;
  scene.add(riderGroup);

  const turntableGroup = new THREE.Group();
  turntableGroup.visible = false;
  scene.add(turntableGroup);

  // Showroom Turntable Platform
  const platformGeo = new THREE.CylinderGeometry(2.85, 3.05, 0.14, 48);
  const platformMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const platformMesh = new THREE.Mesh(platformGeo, platformMat);
  platformMesh.receiveShadow = true;
  turntableGroup.add(platformMesh);

  const ringGeo = new THREE.RingGeometry(2.74, 2.86, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.075;
  turntableGroup.add(ringMesh);

  const savedOutfits = loadSavedOutfits();
  let activeCharId = loadSelectedCharId();

  // Build one articulated rig per character so switching is instant and preserves unique proportions
  const charRigs = new Map();
  const charStates = new Map();
  for (const ch of RIDER_CHARACTERS) {
    const rig = createArticulatedHumanRig(ch);
    rig.root.scale.setScalar(1.24);
    rig.root.visible = false;
    riderGroup.add(rig.root);
    const outfit = { ...ch.defaultOutfit, ...(savedOutfits[ch.id] || {}) };
    rig.applyOutfit(outfit);
    charRigs.set(ch.id, rig);
    charStates.set(ch.id, createPoseState());
  }

  function syncVisibleChar() {
    for (const [id, rig] of charRigs.entries()) {
      rig.root.visible = id === activeCharId;
    }
  }
  syncVisibleChar();

  function getOutfit(charId = activeCharId) {
    const ch = getCharacterById(charId);
    return { ...ch.defaultOutfit, ...(savedOutfits[ch.id] || {}) };
  }

  function setOutfit(partial, charId = activeCharId) {
    const ch = getCharacterById(charId);
    const merged = { ...getOutfit(ch.id), ...partial };
    savedOutfits[ch.id] = merged;
    saveOutfits(savedOutfits);
    const rig = charRigs.get(ch.id);
    if (rig) rig.applyOutfit(merged);
    return merged;
  }

  function resetOutfit(charId = activeCharId) {
    const ch = getCharacterById(charId);
    delete savedOutfits[ch.id];
    saveOutfits(savedOutfits);
    const rig = charRigs.get(ch.id);
    const fresh = { ...ch.defaultOutfit };
    if (rig) rig.applyOutfit(fresh);
    return fresh;
  }

  function randomizeOutfit(charId = activeCharId) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const palette = [
      '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4',
      '#3b82f6', '#8b5cf6', '#ec4899', '#f8fafc', '#1e293b',
    ];
    const hairPalette = ['#171717', '#5c3317', '#b45309', '#facc15', '#38bdf8', '#ec4899', '#8b5cf6', '#e2e8f0'];
    const randomPatch = {
      skinTone: pick(SKIN_TONES),
      hair: pick(HAIR_STYLES).id,
      hairColor: pick(hairPalette),
      top: pick(TOP_STYLES),
      bottom: pick(BOTTOM_STYLES),
      shoes: pick(SHOE_STYLES),
      jacket: pick(JACKET_SUIT_STYLES).id,
      headgear: pick(HEADGEAR_STYLES),
      topColor: pick(palette),
      accentColor: pick(palette),
      bottomColor: pick(['#0f172a', '#1e293b', '#18181b', '#1e1b4b', '#334155', '#f8fafc']),
      shoeColor: pick(palette),
      finish: pick(FINISH_TYPES),
      accSunglasses: Math.random() > 0.55,
      accGloves: Math.random() > 0.45,
      accWatch: Math.random() > 0.5,
      accChain: Math.random() > 0.65,
      accEarrings: Math.random() > 0.6,
      accHeadset: Math.random() > 0.7,
    };
    return setOutfit(randomPatch, charId);
  }

  function setCharacter(charId) {
    const ch = getCharacterById(charId);
    activeCharId = ch.id;
    saveSelectedCharId(activeCharId);
    syncVisibleChar();
    const rig = charRigs.get(activeCharId);
    if (rig) rig.applyOutfit(getOutfit(activeCharId));
    return ch;
  }

  function getActiveCharacter() {
    return getCharacterById(activeCharId);
  }

  // Backward-compatible shim
  function setGender(gender) {
    const ch = RIDER_CHARACTERS.find((c) => c.gender === gender) || RIDER_CHARACTERS[0];
    setCharacter(ch.id);
  }

  // Remote multiplayer lobby riders
  const remoteRiderMap = new Map();

  function createRemoteSlot(id, charId = 'kenji') {
    const ch = getCharacterById(charId);
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);
    const rig = createArticulatedHumanRig(ch);
    rig.root.scale.setScalar(1.24);
    rig.applyOutfit(ch.defaultOutfit);
    group.add(rig.root);
    const entry = {
      id,
      charId: ch.id,
      group,
      rig,
      state: createPoseState(),
      outfitSig: '',
    };
    remoteRiderMap.set(id, entry);
    return entry;
  }

  function triggerEmote(emoteName, targetId = 'local') {
    const valid = ['wave', 'trophy', 'fire', 'point'];
    const name = valid.includes(emoteName) ? emoteName : 'wave';
    if (targetId === 'local') {
      const st = charStates.get(activeCharId);
      if (st) {
        st.emote = name;
        st.emoteTimer = 2.6;
      }
    } else {
      const entry = remoteRiderMap.get(targetId);
      if (entry) {
        entry.state.emote = name;
        entry.state.emoteTimer = 2.6;
      }
    }
  }

  /**
   * Builds a seated driver mesh inside a car's `seatedDriverGroup`
   * using the selected character and customized outfit.
   */
  function applySeatedDriver(seatedDriverGroup, charId = activeCharId, outfitOverride = null) {
    if (!seatedDriverGroup) return;
    while (seatedDriverGroup.children.length > 0) {
      seatedDriverGroup.remove(seatedDriverGroup.children[0]);
    }
    const ch = getCharacterById(charId);
    const rig = createArticulatedHumanRig(ch);
    const outfit = outfitOverride ? { ...ch.defaultOutfit, ...outfitOverride } : getOutfit(ch.id);
    rig.applyOutfit(outfit);
    // Seated posture inside cockpit
    rig.joints.hips.position.set(0, 0.38, 0);
    rig.joints.spine.rotation.set(0.18, 0, 0);
    rig.joints.thighL.rotation.set(-1.35, 0.05, 0.06);
    rig.joints.thighR.rotation.set(-1.35, -0.05, -0.06);
    rig.joints.shinL.rotation.set(1.2, 0, 0);
    rig.joints.shinR.rotation.set(1.2, 0, 0);
    rig.joints.upperArmL.rotation.set(-0.85, 0.15, 0.15);
    rig.joints.upperArmR.rotation.set(-0.85, -0.15, -0.15);
    rig.joints.forearmL.rotation.set(-0.65, 0, 0);
    rig.joints.forearmR.rotation.set(-0.65, 0, 0);
    rig.root.scale.setScalar(0.86);
    seatedDriverGroup.add(rig.root);
  }

  function updateShowcase(frame, dt, localOffsetX = -2.65, remoteSlots = []) {
    riderGroup.visible = true;
    turntableGroup.visible = true;
    turntableGroup.position.set(frame.x - 0.55, frame.y - 0.09, 0.15);
    turntableGroup.rotation.set(frame.pitch, frame.yaw + performance.now() * 0.00012, 0);

    riderGroup.position.set(frame.x + localOffsetX, frame.y, 0.55);
    riderGroup.rotation.set(frame.pitch, frame.yaw + Math.PI * 0.88, 0);

    const ch = getCharacterById(activeCharId);
    const rig = charRigs.get(activeCharId);
    const st = charStates.get(activeCharId);
    if (rig && st) {
      stepRigAnimation(rig, st, ch.idleSequence, dt, 0, Math.sin(st.animTime * 0.7) * 0.15, 0);
    }

    const activeIds = new Set(remoteSlots.map((s) => s.id));
    for (const [id, entry] of remoteRiderMap.entries()) {
      if (!activeIds.has(id)) {
        scene.remove(entry.group);
        remoteRiderMap.delete(id);
      }
    }

    for (let i = 0; i < remoteSlots.length; i++) {
      const slot = remoteSlots[i];
      const slotCharId = slot.charId || (slot.gender === 'female' ? 'elena' : 'kenji');
      let entry = remoteRiderMap.get(slot.id);
      if (!entry || entry.charId !== slotCharId) {
        if (entry) scene.remove(entry.group);
        entry = createRemoteSlot(slot.id, slotCharId);
      }
      if (slot.outfit) {
        const sig = JSON.stringify(slot.outfit);
        if (sig !== entry.outfitSig) {
          entry.outfitSig = sig;
          entry.rig.applyOutfit({ ...getCharacterById(slotCharId).defaultOutfit, ...slot.outfit });
        }
      }
      entry.group.visible = true;
      entry.group.position.set(frame.x + slot.offsetX, frame.y, slot.offsetZ ?? 0.55);
      entry.group.rotation.set(frame.pitch, frame.yaw + Math.PI * 0.88, 0);
      const slotChar = getCharacterById(slotCharId);
      stepRigAnimation(entry.rig, entry.state, slotChar.idleSequence, dt, (i + 1) * 1.3, 0, 0);
    }
  }

  function hide() {
    riderGroup.visible = false;
    turntableGroup.visible = false;
    for (const entry of remoteRiderMap.values()) {
      entry.group.visible = false;
    }
  }

  return {
    setGender,
    setCharacter,
    getActiveCharacter,
    getOutfit,
    setOutfit,
    resetOutfit,
    randomizeOutfit,
    triggerEmote,
    applySeatedDriver,
    updateShowcase,
    hide,
    characters: RIDER_CHARACTERS,
  };
}
