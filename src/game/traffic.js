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

export function checkTrafficCollision(pLaneX, pRelY, traffic) {
  if (pRelY > 2.2) return false;
  const dx = Math.abs(pLaneX - traffic.userData.laneX);
  const dz = Math.abs(0 - traffic.userData.z);
  const hitWidth = traffic.userData.type === 'truck' ? 2.75 : 2.52;
  return dx < hitWidth && dz < 2.85 + traffic.userData.halfZ;
}
