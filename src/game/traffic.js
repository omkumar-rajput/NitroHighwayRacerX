/**
 * Traffic fleet spawn placement + player collision test.
 *
 * Extracted from main.js (Tier 4 structure pass) with zero behaviour
 * change: the functions are the original bodies, parameterised on the
 * live fleet array and the ramp asset's spawn-block query so they can
 * be unit-tested without booting the game. main.js keeps thin binding
 * wrappers that inject those dependencies.
 */
import { TRAFFIC_CORRIDORS } from '../config/cars.js';

export function pickRandomRoadX(biasNearPlayer = false, playerLaneX = 0) {
  if (biasNearPlayer) {
    const jitter = (Math.random() - 0.5) * 1.4;
    return Math.max(-15.5, Math.min(15.5, playerLaneX + jitter));
  }
  const base = TRAFFIC_CORRIDORS[Math.floor(Math.random() * TRAFFIC_CORRIDORS.length)];
  const jitter = (Math.random() - 0.5) * 1.1;
  return Math.max(-15.5, Math.min(15.5, base + jitter));
}

export function isSafeSpawn(candidateX, candidateZ, trafficCars, isBlockedForTrafficSpawn) {
  if (isBlockedForTrafficSpawn(candidateX, candidateZ)) {
    return false;
  }
  let nearbyInSlice = 0;
  for (const other of trafficCars) {
    const dz = Math.abs(other.userData.z - candidateZ);
    if (dz < 28 && Math.abs(other.userData.laneX - candidateX) < 3.5) {
      return false;
    }
    if (dz < 45) {
      nearbyInSlice++;
    }
  }
  return nearbyInSlice < 5;
}

export function resetTrafficPosition(car, minDist, maxDist, trafficCars, isBlockedForTrafficSpawn, playerLaneX = 0, forceNearPlayer = false) {
  const targetPlayer = forceNearPlayer || Math.random() < 0.42;
  let chosenX = pickRandomRoadX(targetPlayer, playerLaneX);
  let chosenZ = -minDist - Math.random() * (maxDist - minDist);

  for (let attempt = 0; attempt < 24; attempt++) {
    const x = pickRandomRoadX((forceNearPlayer && attempt < 8) || (attempt < 5 && targetPlayer), playerLaneX);
    const z = -minDist - Math.random() * (maxDist - minDist);
    if (isSafeSpawn(x, z, trafficCars, isBlockedForTrafficSpawn)) {
      chosenX = x;
      chosenZ = z;
      break;
    }
  }

  car.rotation.order = 'YXZ';
  car.userData.laneX = chosenX;
  car.userData.z = chosenZ;
  car.userData.targetX = chosenX;
  car.userData.laneTimer = targetPlayer ? 99 : 1.5 + Math.random() * 3.0;
  car.userData.canWeave = !targetPlayer && car.userData.type !== 'truck' && Math.random() < 0.48;
  car.userData.passed = false;
  car.userData.honked = false;
  car.userData.speed =
    car.userData.type === 'truck'
      ? 0.24 + Math.random() * 0.1
      : 0.28 + Math.random() * 0.24;
}

export function checkTrafficCollision(pLaneX, pRelY, traffic, prev, out) {
  if (pRelY > 2.2) return false;

  const halfX = traffic.userData.type === 'truck' ? 2.75 : 2.52;
  const halfZ = 2.85 + traffic.userData.halfZ;

  // Player relative to the traffic car, end and start of the frame.
  const x1 = pLaneX - traffic.userData.laneX;
  const z1 = -traffic.userData.z;
  const p = prev || {};
  const x0 = (Number.isFinite(p.playerLaneX) ? p.playerLaneX : pLaneX)
    - (Number.isFinite(p.trafficLaneX) ? p.trafficLaneX : traffic.userData.laneX);
  const z0 = -(Number.isFinite(p.trafficZ) ? p.trafficZ : traffic.userData.z);

  // Slab method: intersect the time each axis spends inside the box.
  let tEnter = 0;
  let tExit = 1;
  const clip = (r0, r1, h) => {
    const d = r1 - r0;
    if (d === 0) return Math.abs(r0) < h;
    let tA = (-h - r0) / d;
    let tB = (h - r0) / d;
    if (tA > tB) [tA, tB] = [tB, tA];
    tEnter = Math.max(tEnter, tA);
    tExit = Math.min(tExit, tB);
    return tEnter < tExit;
  };

  if (!clip(x0, x1, halfX) || !clip(z0, z1, halfZ)) return false;
  if (out) out.timeOfImpact = tEnter;
  return true;
}