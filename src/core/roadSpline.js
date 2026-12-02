import { getTrackById } from '../config/tracks.js';

let activeTrack = getTrackById('endless');

export function setActiveTrack(trackId) {
  activeTrack = getTrackById(trackId);
  return activeTrack;
}

export function getActiveTrack() {
  return activeTrack;
}

/**
 * Continuous 3D highway/circuit spline supporting both Endless mode and
 * periodic closed-circuit loop maps seamlessly from s = 0 around every lap.
 */
export function evaluateRoadAtDistance(s) {
  const L = activeTrack.isClosed ? activeTrack.lapLength : 0;
  const evalS = L > 0 ? (((s % L) + L) % L) : s;
  const { x, dxds, d2xds2, y, dyds } = activeTrack.splineFn(evalS, L);

  const yaw = -Math.atan(dxds);
  const pitch = Math.atan(dyds);
  const bank = Math.max(-0.095, Math.min(0.095, d2xds2 * 750));

  return { x, y, yaw, pitch, bank, dxds, dyds };
}

export function getRoadFrame(roadDistance, z) {
  return evaluateRoadAtDistance(roadDistance - z);
}
