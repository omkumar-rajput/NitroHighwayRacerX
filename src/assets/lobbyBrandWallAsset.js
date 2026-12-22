import * as THREE from 'three';

const LEADERBOARD_API_URL = 'https://nitro-highway-leaderboard.omkumarr85.workers.dev/api/scores?limit=8&carId=all';

/**
 * Bold angular motorsport display alphabet defined in normalized [0..1] x [0..1] space.
 * Built with Three.js Shape + ExtrudeGeometry (bevelled 3D chrome + neon edges),
 * zero external font downloads, razor-sharp at every resolution.
 */
function rectShape(x, y, w, h) {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.closePath();
  return s;
}

function polyShape(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function buildLetterShapes(ch) {
  const t = 0.21; // bold racing stroke thickness
  switch (ch) {
    case 'N':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        polyShape([[0, 1], [t, 1], [1, 0], [1 - t, 0]]),
      ];
    case 'I':
      return [rectShape(0.22, 0, 0.24, 1)];
    case 'T':
      return [
        rectShape(0, 1 - t, 1, t),
        rectShape(0.5 - t / 2, 0, t, 1),
      ];
    case 'R':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 0.9, t),
        rectShape(0, 0.48, 0.88, t * 0.88),
        rectShape(0.76, 0.48, t, 0.52),
        polyShape([[0.46, 0.48], [0.68, 0.48], [1.0, 0], [0.76, 0]]),
      ];
    case 'O':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
      ];
    case 'H':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        rectShape(0, 0.5 - t / 2, 1, t),
      ];
    case 'G':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
        rectShape(1 - t, 0, t, 0.52),
        rectShape(0.5, 0.36, 0.5, t * 0.88),
      ];
    case 'W':
      return [
        rectShape(0, 0, t * 0.9, 1),
        rectShape(1 - t * 0.9, 0, t * 0.9, 1),
        polyShape([[0.12, 0], [0.32, 0], [0.58, 0.62], [0.42, 0.62]]),
        polyShape([[0.42, 0.62], [0.58, 0.62], [0.86, 0], [0.66, 0]]),
      ];
    case 'A':
      return [
        polyShape([[0, 0], [t, 0], [0.56, 1], [0.36, 1]]),
        polyShape([[1, 0], [1 - t, 0], [0.44, 1], [0.64, 1]]),
        rectShape(0.2, 0.28, 0.6, t * 0.85),
      ];
    case 'Y':
      return [
        polyShape([[0, 1], [t + 0.04, 1], [0.6, 0.44], [0.4, 0.44]]),
        polyShape([[1, 1], [1 - t - 0.04, 1], [0.4, 0.44], [0.6, 0.44]]),
        rectShape(0.5 - t / 2, 0, t, 0.48),
      ];
    case 'C':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
      ];
    case 'E':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 0.95, t),
        rectShape(0, 0.5 - t * 0.44, 0.78, t * 0.86),
        rectShape(0, 0, 0.95, t),
      ];
    case 'X':
      return [
        polyShape([[0, 1], [t + 0.05, 1], [1, 0], [1 - t - 0.05, 0]]),
        polyShape([[1, 1], [1 - t - 0.05, 1], [0, 0], [t + 0.05, 0]]),
      ];
    default:
      return [];
  }
}

function letterAdvance(ch) {
  if (ch === 'I') return 0.64;
  if (ch === ' ') return 0.55;
  if (ch === 'W') return 1.18;
  if (ch === 'X') return 1.14;
  return 1.12;
}

function createExtrudedWord(text, { height = 0.92, depth = 0.2, accentHex = 0x2aa8ff, chromeColor = 0xe2e8f0 } = {}) {
  const group = new THREE.Group();
  const letters = [];
  let cursorX = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const adv = letterAdvance(ch) * height;
    if (ch !== ' ') {
      const shapes = buildLetterShapes(ch);
      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth,
        bevelEnabled: true,
        bevelThickness: height * 0.04,
        bevelSize: height * 0.025,
        bevelSegments: 2,
      });
      geo.scale(height, height, 1);

      const faceMat = new THREE.MeshStandardMaterial({
        color: chromeColor,
        metalness: 0.96,
        roughness: 0.14,
        emissive: accentHex,
        emissiveIntensity: 0.12,
      });
      const neonMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.95,
      });

      const lg = new THREE.Group();
      lg.position.set(cursorX, 0, 0);

      const mesh = new THREE.Mesh(geo, faceMat);
      lg.add(mesh);

      // Slightly offset glowing back-neon rim halo
      const halo = new THREE.Mesh(geo, neonMat);
      halo.position.set(0, 0, -0.055);
      halo.scale.set(1.03, 1.03, 0.4);
      lg.add(halo);

      group.add(lg);
      letters.push({ group: lg, faceMat, neonMat, ch, worldX: cursorX + adv * 0.5, baseColor: new THREE.Color(accentHex) });
