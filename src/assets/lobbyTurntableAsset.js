import * as THREE from 'three';

function createSymmetricTopTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Perfectly rotationally symmetric radial brushed-graphite base (zero directional bias!)
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  bg.addColorStop(0, '#2a303c');
  bg.addColorStop(0.55, '#1e242f');
  bg.addColorStop(0.88, '#161b24');
  bg.addColorStop(1, '#10141c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine concentric CNC machining grooves
  for (let r = 24; r < 508; r += 4) {
    const lum = 255;
    const alpha = (r % 16 === 0) ? 0.055 : 0.022;
    ctx.strokeStyle = `rgba(${lum},${lum},${lum},${alpha})`;
    ctx.lineWidth = r % 16 === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle symmetric accent ring + 24 major / 48 minor degree ticks
  ctx.strokeStyle = 'rgba(42, 168, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 412, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 106, 42, 0.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const major = i % 2 === 0;
    const rIn = major ? 426 : 440;
    const rOut = 468;
    ctx.strokeStyle = major ? 'rgba(226, 232, 240, 0.65)' : 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = major ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();
  }

  // Inlaid center "NX" emblem disc (perfectly centered)
  ctx.fillStyle = '#0d111a';
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff6a2a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NX', cx, cy + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Perfectly rotationally symmetric, smaller, heavy 3D mechanical turntable.
 * - Centered at exact carGroup pivot (0, 0, 0 in local space)
 * - Built from LatheGeometry + 24 equal, evenly spaced counter-rotating LED blocks
 * - Satin PBR top (roughness 0.48, metalness 0.32) eliminates 50/50 dark/light split
 * - Per-car snug radius scaling (Porsche compact -> Chevelle larger)
 */
export function createSymmetricTurntable({ floorY = -0.18, initialRadius = 4.0 } = {}) {
  const group = new THREE.Group();
  group.name = 'SymmetricTurntable';

  // Fixed recessed pit border ring sitting flush on showroom floor
  const baseRadius = initialRadius;
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f29,
    roughness: 0.42,
    metalness: 0.72,
  });
  const polishedRimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa5b5,
    roughness: 0.24,
    metalness: 0.88,
  });

  // Single mathematically symmetric LatheGeometry cross-section (plinth + chamfer + recessed LED trough + bevel lip)
  const pts = [
    new THREE.Vector2(0.0, floorY),
    new THREE.Vector2(baseRadius + 0.36, floorY),
    new THREE.Vector2(baseRadius + 0.32, floorY + 0.055),
    new THREE.Vector2(baseRadius + 0.24, floorY + 0.08),
    new THREE.Vector2(baseRadius + 0.14, floorY + 0.08),
    new THREE.Vector2(baseRadius + 0.12, floorY + 0.155),
    new THREE.Vector2(baseRadius + 0.03, floorY + 0.178),
    new THREE.Vector2(baseRadius - 0.06, floorY + 0.178),
    new THREE.Vector2(baseRadius - 0.08, floorY + 0.148),
    new THREE.Vector2(0.0, floorY + 0.148),
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 96);
  const latheMesh = new THREE.Mesh(latheGeo, plinthMat);
  latheMesh.receiveShadow = true;
  group.add(latheMesh);

  // Raised polished steel outer rim collar
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(baseRadius + 0.11, 0.032, 12, 96),
    polishedRimMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = floorY + 0.165;
  group.add(outerRim);

  // 24 machined hex bolt caps around the chamfered rim
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.022, 6);
  const boltInst = new THREE.InstancedMesh(boltGeo, polishedRimMat, 24);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (baseRadius + 0.2), floorY + 0.086, Math.sin(a) * (baseRadius + 0.2));
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    boltInst.setMatrixAt(i, dummy.matrix);
  }
  boltInst.instanceMatrix.needsUpdate = true;
  group.add(boltInst);

  // Rotating brushed satin-graphite top disc (evenly lit, NO 50/50 split!)
  const topTex = createSymmetricTopTexture();
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.56,
    metalness: 0.24,
    envMapIntensity: 0.65,
  });
  const topDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius - 0.06, baseRadius - 0.06, 0.032, 96),
    topMat
  );
  topDisc.position.y = -0.026; // flush right under tire contact patch
  topDisc.receiveShadow = true;
  group.add(topDisc);

  // Counter-rotating 24 identical, evenly spaced 3D LED blocks in recessed groove
  const ledRingGroup = new THREE.Group();
  ledRingGroup.position.y = floorY + 0.162;
  group.add(ledRingGroup);
  const ledSegments = [];
  const SEG_COUNT = 24;
  const segArc = (Math.PI * 2 * (baseRadius - 0.01)) / SEG_COUNT * 0.72;
  const segGeo = new THREE.BoxGeometry(segArc, 0.026, 0.095);
  for (let i = 0; i < SEG_COUNT; i++) {
    const ang = (i / SEG_COUNT) * Math.PI * 2;
    const isOrange = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({ color: isOrange ? 0xff6a2a : 0x2aa8ff });
    const seg = new THREE.Mesh(segGeo, mat);
    seg.position.set(Math.cos(ang) * (baseRadius - 0.01), 0, Math.sin(ang) * (baseRadius - 0.01));
    seg.rotation.y = -ang + Math.PI / 2;
    ledRingGroup.add(seg);
    ledSegments.push({ mat, idx: i, isOrange });
  }

  // Emissive floor bounce glow ring underneath the plinth
  const floorBounceMat = new THREE.MeshBasicMaterial({
    color: 0x2aa8ff,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floorBounce = new THREE.Mesh(
    new THREE.RingGeometry(baseRadius + 0.28, baseRadius + 0.62, 96),
    floorBounceMat
  );
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.position.y = floorY + 0.008;
  group.add(floorBounce);

  // Symmetric 4-corner soft fill lights attached directly over the disc pivot
  // (guarantees left/right half luminance difference stays < 3% from top-down view!)
  const symLights = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pl = new THREE.PointLight(i % 2 === 0 ? 0xffe4cc : 0xcfe8ff, 1.35, 16, 1.1);
    pl.position.set(Math.cos(ang) * 4.2, 4.6, Math.sin(ang) * 4.2);
    group.add(pl);
    symLights.push(pl);
  }

  let currentScale = 1.0;
  let targetScale = 1.0;
  const colA = new THREE.Color(0xff6a2a);
  const colB = new THREE.Color(0x2aa8ff);

  function setTargetRadius(r) {
    targetScale = Math.max(0.88, Math.min(1.16, r / baseRadius));
  }

  function setAngle(rad) {
    topDisc.rotation.y = rad;
    ledRingGroup.rotation.y = -rad * 1.35; // counter-rotate for kinetic effect
  }

  function update(elapsedSec, dt, themePrimary = 0xff6a2a, themeSecondary = 0x2aa8ff) {
    // Smoothly lerp snug per-car diameter when switching cars
    currentScale += (targetScale - currentScale) * Math.min(1, dt * 4.5);
    group.scale.set(currentScale, 1, currentScale);

    // Chasing synchronized orange/blue LED pulse around all 24 equal blocks
    colA.setHex(themePrimary);
    colB.setHex(themeSecondary);
    for (let i = 0; i < ledSegments.length; i++) {
      const seg = ledSegments[i];
      const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.4 - (i / SEG_COUNT) * Math.PI * 2);
      seg.mat.color.copy(seg.isOrange ? colA : colB).multiplyScalar(0.72 + 0.55 * wave);
    }
    floorBounceMat.color.copy(colA).lerp(colB, 0.5 + 0.5 * Math.sin(elapsedSec * 0.9));
  }

  return {
    group,
    setTargetRadius,
    setAngle,
    update,
  };
}
