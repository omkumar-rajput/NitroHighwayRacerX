/**
 * Continuous 3D highway spline providing horizontal S-curves, vertical hills/valleys,
 * tangent yaw/pitch, and corner super-elevation banking at any world Z.
 */
export function evaluateRoadAtDistance(s) {
  const x =
    26 * Math.sin(s * 0.0021) +
    14 * Math.sin(s * 0.00105 + 0.75);

  const dxds =
    26 * 0.0021 * Math.cos(s * 0.0021) +
    14 * 0.00105 * Math.cos(s * 0.00105 + 0.75);

  const d2xds2 =
    -26 * 0.0021 * 0.0021 * Math.sin(s * 0.0021) -
    14 * 0.00105 * 0.00105 * Math.sin(s * 0.00105 + 0.75);

  // Starts cleanly at y = 0 when s = 0
  const y =
    14 * Math.sin(s * 0.0029) +
    7 * Math.cos(s * 0.0016) -
    7;

  const dyds =
    14 * 0.0029 * Math.cos(s * 0.0029) -
    7 * 0.0016 * Math.sin(s * 0.0016);

  // Facing -Z: positive dxds means curving right (+X) -> negative yaw around Y
  const yaw = -Math.atan(dxds);
  // Facing -Z: positive dyds means climbing uphill (+Y) -> positive pitch around X
  const pitch = Math.atan(dyds);
  // Subtle racetrack banking into turns
  const bank = Math.max(-0.085, Math.min(0.085, d2xds2 * 750));

  return { x, y, yaw, pitch, bank, dxds, dyds };
}

export function getRoadFrame(roadDistance, z) {
  return evaluateRoadAtDistance(roadDistance - z);
}
