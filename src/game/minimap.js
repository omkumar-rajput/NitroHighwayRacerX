/**
 * Top-right navigation radar minimap renderer.
 *
 * Extracted from main.js (Tier 4 structure pass) with zero behaviour
 * change: the draw routine is the original body, parameterised on the
 * canvas/context and the per-frame state it reads. main.js keeps a
 * same-named drawMinimap() wrapper that passes the live state in.
 */
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

// Scratch results for the per-frame radar draw: the base frame is held
// across the whole draw while sample frames/biomes are re-evaluated per
// sample point, so base and sample need separate scratch objects.
const _baseFrame = createRoadFrame();
const _sampleFrame = createRoadFrame();
const _biome = createBiomeResult();

export function drawMinimap({ canvas, ctx, roadDistance, isMultiplayer, trafficCars, remoteRacers, playerLaneX, headingOffset }) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle concentric radar distance arcs
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
  ctx.lineWidth = 1;
  for (const r of [42, 82, 122]) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h - 20, r, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  const baseF = getRoadFrameInto(_baseFrame, roadDistance, 0);
  const cosY = Math.cos(-baseF.yaw);
  const sinY = Math.sin(-baseF.yaw);
  const toRadar = (dx, dz) => {
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    return [
      w * 0.5 + rx * 0.48,
      h - 22 + (rz / 1180) * 144,
    ];
  };

  // Parallel River Ribbon on Radar in river/valley biome
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.36)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  let riverOpen = false;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const zSample = -i * 42;
    const sSample = roadDistance - zSample;
    const fs = getRoadFrameInto(_sampleFrame, roadDistance, zSample);
    const bio = getHighwayBiomeAtDistanceInto(_biome, sSample);
    if (bio.riverPresence > 0.28) {
      const [rx, ry] = toRadar(fs.x - baseF.x + bio.riverCenterOffset * 0.72, zSample);
      if (!riverOpen) {
        ctx.moveTo(rx, ry);
        riverOpen = true;
      } else {
        ctx.lineTo(rx, ry);
      }
    } else if (riverOpen) {
      ctx.stroke();
      ctx.beginPath();
      riverOpen = false;
    }
  }
  if (riverOpen) ctx.stroke();

  // True spline-generated heading-relative highway path (28 fine samples)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const zSample = -i * 42;
    const fs = getRoadFrameInto(_sampleFrame, roadDistance, zSample);
    const [px, py] = toRadar(fs.x - baseF.x, zSample);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.96)';
  ctx.lineWidth = 11;
  ctx.stroke();

  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.52)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Bot traffic radar contacts in Solo mode
  if (!isMultiplayer) {
    for (let i = 0; i < trafficCars.length; i++) {
      const t = trafficCars[i];
      if (!t.visible) continue;
      const rz = t.userData.z;
      if (rz > 40 || rz < -1150) continue;
      const ft = getRoadFrameInto(_sampleFrame, roadDistance, rz);
      const [tx, ty] = toRadar(ft.x - baseF.x + t.userData.laneX, rz);
      ctx.fillStyle = t.userData.type === 'truck' ? '#f59e0b' : 'rgba(226, 232, 240, 0.72)';
      ctx.fillRect(tx - 1.6, ty - 2.4, 3.2, 4.8);
    }
  } else {
    // Multiplayer friend dots on navigation radar
    for (const r of remoteRacers.values()) {
      const relZ = roadDistance - r.state.roadDistance;
      if (relZ <= 90 && relZ >= -1180) {
        const fr = getRoadFrameInto(_sampleFrame, roadDistance, relZ);
        const [rx, ry] = toRadar(fr.x - baseF.x + r.state.laneX, relZ);
        ctx.beginPath();
        ctx.arc(Math.max(10, Math.min(w - 10, rx)), Math.max(10, Math.min(h - 10, ry)), 4.4, 0, Math.PI * 2);
        ctx.fillStyle = r.dotColor;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
  }

  // Player directional heading chevron
  const px = w * 0.5 + playerLaneX * 0.42;
  const py = h - 22;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-headingOffset);
  ctx.beginPath();
  ctx.moveTo(0, -7.5);
  ctx.lineTo(5.5, 5.5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-5.5, 5.5);
  ctx.closePath();
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}
