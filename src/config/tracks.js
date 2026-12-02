/**
 * Track definitions: 1 Endless Expressway + 5 Closed-Circuit Track Maps with periodic
 * end-to-end closed loops, lap counts, elevation hills, and precomputed 2D minimap outlines.
 */
function buildClosedLoopOutline(curvatureFn, samples = 240) {
  // Integrate heading theta(u) -> raw trajectory, then close residual drift smoothly
  // so start and end meet seamlessly at a true closed 2D circuit shape for the minimap!
  const pts = [];
  let x = 0;
  let y = 0;
  let theta = 0;
  const du = 1 / samples;

  for (let i = 0; i <= samples; i++) {
    const u = i * du;
    pts.push({ x, y });
    theta += curvatureFn(u) * du;
    x += Math.cos(theta) * du;
    y += Math.sin(theta) * du;
  }

  const end = pts[samples];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    pts[i].x -= end.x * t;
    pts[i].y -= end.y * t;
  }

  // Normalize to [-0.42, +0.42] box centered around (0.5, 0.5) for crisp minimap drawing
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const span = Math.max(maxX - minX, maxY - minY, 0.001);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  return pts.map((p) => ({
    x: 0.5 + ((p.x - cx) / span) * 0.78,
    y: 0.5 + ((p.y - cy) / span) * 0.78,
  }));
}

export const TRACK_MAPS = [
  {
    id: 'endless',
    name: 'Endless Expressway',
    badge: 'ENDLESS',
    isClosed: false,
    lapLength: 0,
    defaultLaps: 0,
    description: 'Infinite mountain canyon expressway with non-stop climbs and curves',
    minimapPoints: null,
    splineFn: (s) => {
      const x = 26 * Math.sin(s * 0.0021) + 14 * Math.sin(s * 0.00105 + 0.75);
      const dxds = 26 * 0.0021 * Math.cos(s * 0.0021) + 14 * 0.00105 * Math.cos(s * 0.00105 + 0.75);
      const d2xds2 = -26 * 0.0021 * 0.0021 * Math.sin(s * 0.0021) - 14 * 0.00105 * 0.00105 * Math.sin(s * 0.00105 + 0.75);
      const y = 14 * Math.sin(s * 0.0029) + 7 * Math.cos(s * 0.0016) - 7;
      const dyds = 14 * 0.0029 * Math.cos(s * 0.0029) - 7 * 0.0016 * Math.sin(s * 0.0016);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
  {
    id: 'pacific-oval',
    name: '1. Pacific Tri-Oval',
    badge: 'CIRCUIT · OVAL',
    isClosed: true,
    lapLength: 2600,
    defaultLaps: 3,
    description: '450 km/h high-banked coastal tri-oval built for slipstream battles',
    minimapPoints: buildClosedLoopOutline((u) => Math.PI * 2 * (1 + 0.65 * Math.cos(u * Math.PI * 6))),
    splineFn: (s, L) => {
      const w = (Math.PI * 2) / L;
      const x = 22 * Math.sin(s * w * 3) + 8 * Math.sin(s * w);
      const dxds = 22 * w * 3 * Math.cos(s * w * 3) + 8 * w * Math.cos(s * w);
      const d2xds2 = -22 * (w * 3) ** 2 * Math.sin(s * w * 3) - 8 * w ** 2 * Math.sin(s * w);
      const y = 8 * Math.sin(s * w * 2);
      const dyds = 8 * w * 2 * Math.cos(s * w * 2);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
  {
    id: 'alpine-gp',
    name: '2. Alpine Peak Circuit',
    badge: 'CIRCUIT · ALPINE',
    isClosed: true,
    lapLength: 3200,
    defaultLaps: 3,
    description: 'Closed mountain loop with steep climbs, switchbacks & valley drops',
    minimapPoints: buildClosedLoopOutline(
      (u) => Math.PI * 2 * (1 + 0.9 * Math.sin(u * Math.PI * 4) + 0.55 * Math.cos(u * Math.PI * 6))
    ),
    splineFn: (s, L) => {
      const w = (Math.PI * 2) / L;
      const x = 28 * Math.sin(s * w * 2) + 15 * Math.cos(s * w * 3) - 15;
      const dxds = 28 * w * 2 * Math.cos(s * w * 2) - 15 * w * 3 * Math.sin(s * w * 3);
      const d2xds2 = -28 * (w * 2) ** 2 * Math.sin(s * w * 2) - 15 * (w * 3) ** 2 * Math.cos(s * w * 3);
      const y = 18 * Math.sin(s * w * 2) + 9 * Math.sin(s * w);
      const dyds = 18 * w * 2 * Math.cos(s * w * 2) + 9 * w * Math.cos(s * w);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
  {
    id: 'neon-fig8',
    name: '3. Neon Figure-8 GP',
    badge: 'CIRCUIT · FIG-8',
    isClosed: true,
    lapLength: 3000,
    defaultLaps: 3,
    description: 'Closed figure-8 championship loop with fast chicanes & flowing apexes',
    minimapPoints: buildClosedLoopOutline((u) => Math.PI * 6 * Math.sin(u * Math.PI * 2)),
    splineFn: (s, L) => {
      const w = (Math.PI * 2) / L;
      const x = 30 * Math.sin(s * w) + 14 * Math.sin(s * w * 4);
      const dxds = 30 * w * Math.cos(s * w) + 14 * w * 4 * Math.cos(s * w * 4);
      const d2xds2 = -30 * w ** 2 * Math.sin(s * w) - 14 * (w * 4) ** 2 * Math.sin(s * w * 4);
      const y = 13 * Math.sin(s * w * 3);
      const dyds = 13 * w * 3 * Math.cos(s * w * 3);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
  {
    id: 'redline-gp',
    name: '4. Redline Twin-Apex',
    badge: 'CIRCUIT · GP',
    isClosed: true,
    lapLength: 2900,
    defaultLaps: 3,
    description: 'Technical closed-loop kidney circuit with sweeping double apexes',
    minimapPoints: buildClosedLoopOutline(
      (u) => Math.PI * 2 * (1 + 1.2 * Math.cos(u * Math.PI * 2) + 0.7 * Math.sin(u * Math.PI * 4))
    ),
    splineFn: (s, L) => {
      const w = (Math.PI * 2) / L;
      const x = 25 * Math.sin(s * w * 2) + 16 * Math.sin(s * w * 5);
      const dxds = 25 * w * 2 * Math.cos(s * w * 2) + 16 * w * 5 * Math.cos(s * w * 5);
      const d2xds2 = -25 * (w * 2) ** 2 * Math.sin(s * w * 2) - 16 * (w * 5) ** 2 * Math.sin(s * w * 5);
      const y = 11 * Math.cos(s * w * 2) - 11 + 6 * Math.sin(s * w * 4);
      const dyds = -11 * w * 2 * Math.sin(s * w * 2) + 6 * w * 4 * Math.cos(s * w * 4);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
  {
    id: 'apex-ring',
    name: '5. Apex Hyper-Ring',
    badge: 'CIRCUIT · HYPER',
    isClosed: true,
    lapLength: 3500,
    defaultLaps: 3,
    description: 'High-speed closed canyon super-ring built for 450 km/h top-end speed',
    minimapPoints: buildClosedLoopOutline(
      (u) => Math.PI * 2 * (1 + 0.45 * Math.sin(u * Math.PI * 8) + 0.35 * Math.cos(u * Math.PI * 4))
    ),
    splineFn: (s, L) => {
      const w = (Math.PI * 2) / L;
      const x = 32 * Math.sin(s * w * 2) - 12 * Math.sin(s * w * 6);
      const dxds = 32 * w * 2 * Math.cos(s * w * 2) - 12 * w * 6 * Math.cos(s * w * 6);
      const d2xds2 = -32 * (w * 2) ** 2 * Math.sin(s * w * 2) + 12 * (w * 6) ** 2 * Math.sin(s * w * 6);
      const y = 16 * Math.sin(s * w * 3) + 6 * Math.cos(s * w) - 6;
      const dyds = 16 * w * 3 * Math.cos(s * w * 3) - 6 * w * Math.sin(s * w);
      return { x, dxds, d2xds2, y, dyds };
    },
  },
];

export function getTrackById(id) {
  return TRACK_MAPS.find((t) => t.id === id) || TRACK_MAPS[0];
}
