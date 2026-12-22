import * as THREE from 'three';

function createBuildingWindowTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090d18';
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 26;
  const cw = w / cols;
  const ch = h / rows;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      if (lit > 0.44) {
        const warm = Math.random();
        ctx.fillStyle = warm > 0.4 ? `rgba(255, 214, 150, ${0.45 + Math.random() * 0.5})`
          : warm > 0.15 ? `rgba(130, 210, 255, ${0.45 + Math.random() * 0.5})`
          : `rgba(255, 110, 190, ${0.38 + Math.random() * 0.4})`;
        ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFictionalBillboardTexture(text, sub, bgA, bgB, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 192);
  g.addColorStop(0, bgA);
  g.addColorStop(1, bgB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 184);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 82);
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(sub, 256, 140);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainGlassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        if (uIntensity <= 0.01) discard;
        vec2 uv = vUv * vec2(26.0, 9.0);
        vec2 id = floor(uv);
        vec2 f = fract(uv);
        float speed = 0.7 + hash(vec2(id.x, 2.3)) * 1.1;
        float dropY = fract(uTime * speed + hash(id) * 5.0);
        float streak = smoothstep(0.08, 0.0, abs(f.x - 0.5)) *
                       smoothstep(0.28, 0.0, abs(f.y - (1.0 - dropY))) *
                       step(0.42, hash(id));
        float alpha = streak * 0.42 * uIntensity;
        gl_FragColor = vec4(0.72, 0.88, 1.0, alpha);
      }
    `,
  });
}

/**
 * Multi-layer procedural New York City night-penthouse skyline visible through
 * floor-to-ceiling panoramic glass on the Front (+Z), Left (-X), and Right (+X) walls.
 * - 160+ instanced Manhattan skyscrapers with Art Deco spires & glowing windows
 * - Suspension-bridge span with glowing cables & moving traffic streaks (+Z view)
 * - 2 gliding helicopters with blinking nav lights
 * - Fictional Times-Square-style rooftop neon billboards
 * - Animated rain-on-glass shader + distant lightning glow for Rainy Night theme
 */
export function createNycSkylineBackdrop(parentRoot, { hallW = 40, hallD = 30, floorY = -0.185 } = {}) {
  const group = new THREE.Group();
  group.name = 'NycNightSkyline';
  parentRoot.add(group);

  const winTex = createBuildingWindowTexture();

  // Outer Manhattan night sky dome shader
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#040712') },
      uMidColor: { value: new THREE.Color('#0f1a36') },
      uHorizonColor: { value: new THREE.Color('#28204c') },
      uGlowColor: { value: new THREE.Color('#ff5ea8') },
      uFlash: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform float uFlash;
      varying vec3 vWorld;
      void main() {
        float h = clamp((normalize(vWorld).y + 0.15) / 0.85, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.45, h));
        col = mix(col, uTopColor, smoothstep(0.35, 1.0, h));
        col += uGlowColor * exp(-pow(h * 5.0, 2.0)) * 0.28;
        col += vec3(0.65, 0.82, 1.0) * uFlash;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 28, 16), skyDomeMat);
  group.add(skyDome);

  // Shimmering distant river plane visible below skyline horizon
  const riverMat = new THREE.MeshBasicMaterial({ color: 0x0a1324 });
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), riverMat);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.y = floorY - 8.0;
  group.add(riverPlane);

  // 160+ Instanced 3D Manhattan Skyscrapers surrounding the penthouse outside the glass
  const bldgCount = 165;
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
  const bldgMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xcbd5e1 });
  const bldgInst = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);

  const spireGeo = new THREE.ConeGeometry(0.18, 1, 6);
  const spireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, 28);
  const beaconGeo = new THREE.SphereGeometry(0.22, 6, 6);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b4a });
  const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, 28);

  const dummy = new THREE.Object3D();
  let spireIdx = 0;
  for (let i = 0; i < bldgCount; i++) {
    // Place towers around +Z (front view), -X (left view), and +X (right view) — never blocking the penthouse interior
    const ang = -Math.PI * 0.12 + (i / bldgCount) * Math.PI * 1.24;
    const dist = 34 + (i % 5) * 14 + Math.random() * 10;
    const bx = Math.cos(ang) * dist * 1.15;
    const bz = Math.sin(ang) * dist * 1.05;
    if (Math.abs(bx) < hallW * 0.65 && Math.abs(bz) < hallD * 0.68) continue;
    const bw = 3.6 + Math.random() * 5.8;
    const bd = 3.6 + Math.random() * 5.8;
    const bh = 16 + Math.pow(Math.random(), 1.25) * 44;
    const baseY = floorY - 8.5;

    dummy.position.set(bx, baseY + bh / 2, bz);
    dummy.rotation.set(0, Math.random() * 0.15, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    bldgInst.setMatrixAt(i, dummy.matrix);

    if (spireIdx < 28 && bh > 32) {
      dummy.position.set(bx, baseY + bh + 4.5, bz);
      dummy.scale.set(bw * 0.5, 9.0, bd * 0.5);
      dummy.updateMatrix();
      spireInst.setMatrixAt(spireIdx, dummy.matrix);
      dummy.position.set(bx, baseY + bh + 9.2, bz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      beaconInst.setMatrixAt(spireIdx, dummy.matrix);
      spireIdx++;
    }
  }
  bldgInst.instanceMatrix.needsUpdate = true;
  spireInst.instanceMatrix.needsUpdate = true;
  beaconInst.instanceMatrix.needsUpdate = true;
  group.add(bldgInst, spireInst, beaconInst);

  // Suspension-bridge span directly across the +Z river panorama (replaces EXIT // EXPRESSWAY!)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, floorY + 0.8, 38);
  const deckMat = new THREE.MeshBasicMaterial({ color: 0x161c2a });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(88, 0.9, 2.2), deckMat);
  bridgeGroup.add(deck);

  for (const tx of [-22, 22]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 16, 1.8), deckMat);
    tower.position.set(tx, 5.5, 0);
    bridgeGroup.add(tower);
    const towerCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconMat);
    towerCap.position.set(tx, 13.7, 0);
    bridgeGroup.add(towerCap);
  }

  // Glowing bridge necklace cables (amber/warm white dots)
  const cableLights = [];
  for (let i = -38; i <= 38; i += 2.2) {
    const norm = (Math.abs(i) <= 22) ? (i / 22) : ((Math.abs(i) - 22) / 18);
    const sagY = Math.abs(i) <= 22 ? 2.8 + norm * norm * 9.5 : Math.max(1.2, 12.2 - norm * 10.5);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xffaa44 : 0xfff0d0 })
    );
    dot.position.set(i, sagY, -0.6);
    bridgeGroup.add(dot);
    cableLights.push(dot);
  }

  // Animated traffic headlight/taillight streaks racing across the bridge
  const streakCount = 24;
  const streaks = [];
  for (let i = 0; i < streakCount; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const mat = new THREE.MeshBasicMaterial({ color: dir > 0 ? 0xff3b30 : 0xfff4d6 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.24), mat);
    const x = -40 + (i / streakCount) * 80;
    mesh.position.set(x, 0.65, dir > 0 ? -0.55 : 0.55);
    bridgeGroup.add(mesh);
    streaks.push({ mesh, dir, spd: 8 + (i % 5) * 3.5 });
  }
  group.add(bridgeGroup);

  // Fictional Times-Square-style glowing rooftop billboards visible outside the glass
  const billboards = [
    [-16, 8.5, 29, 'GARAGE 57', 'PENTHOUSE LOFT', '#1c1029', '#09142b', '#ff5ea8'],
    [17, 10.2, 31, 'VOLTIX', 'ELECTRIC HYPER', '#091b2e', '#10142a', '#2aa8ff'],
    [29, 7.8, 8, 'AFTER HOURS', 'LOUNGE // NYC', '#2a1118', '#140c24', '#ff6a2a'],
    [-29, 9.0, 6, 'APEXLAB', 'AERO DIVISION', '#0c1f2e', '#14192d', '#38bdf8'],
  ];
  for (const [bx, by, bz, title, sub, a, b, acc] of billboards) {
    const tex = createFictionalBillboardTexture(title, sub, a, b, acc);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.2), new THREE.MeshBasicMaterial({ map: tex }));
    plane.position.set(bx, by, bz);
    plane.lookAt(0, by, 0);
    group.add(plane);
  }

  // 2 Gliding helicopters with blinking red/green nav lights crossing the night sky
  const helis = [];
  for (let i = 0; i < 2; i++) {
    const h = new THREE.Group();
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2b4a }));
    const grn = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22ff88 }));
    grn.position.set(0.7, 0.05, 0);
    h.add(red, grn);
    h.position.set(i === 0 ? -36 : 36, 17 + i * 5, 42 + i * 8);
    group.add(h);
    helis.push({ group: h, red, grn, dir: i === 0 ? 1 : -1, spd: 3.8 + i * 1.4, phase: i * 2.1 });
  }

  // Rain-on-glass shader overlay placed cleanly on the +Z panoramic window
  const rainGlassMat = createRainGlassMaterial();
  const rainGlass = new THREE.Mesh(new THREE.PlaneGeometry(hallW - 1, 11.2), rainGlassMat);
  rainGlass.position.set(0, floorY + 5.6, hallD / 2 - 0.14);
  group.add(rainGlass);

  // Subtle penthouse rooftop neon accents framing the front panoramic window
  const neonStripFrontTop = new THREE.Mesh(
    new THREE.BoxGeometry(hallW - 2, 0.09, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xff5ea8 })
  );
  neonStripFrontTop.position.set(0, floorY + 11.2, hallD / 2 - 0.18);
  group.add(neonStripFrontTop);

  let mode = 'night';
  function applyTheme(themeId) {
    mode = themeId === 'day' ? 'sunset' : themeId;
    if (themeId === 'day' || themeId === 'sunset') {
      // Golden Hour over Manhattan
      skyDomeMat.uniforms.uTopColor.value.set('#22244a');
      skyDomeMat.uniforms.uMidColor.value.set('#a84d62');
      skyDomeMat.uniforms.uHorizonColor.value.set('#ff964a');
      skyDomeMat.uniforms.uGlowColor.value.set('#ffd27a');
      riverMat.color.set('#3b2840');
      bldgMat.color.set('#c4a498');
      rainGlassMat.uniforms.uIntensity.value = 0.0;
    } else if (themeId === 'rain') {
      // Rainy Night with streaks on glass + distant lightning
      skyDomeMat.uniforms.uTopColor.value.set('#03060f');
      skyDomeMat.uniforms.uMidColor.value.set('#0d1c35');
      skyDomeMat.uniforms.uHorizonColor.value.set('#1f3152');
      skyDomeMat.uniforms.uGlowColor.value.set('#38bdf8');
      riverMat.color.set('#071222');
      bldgMat.color.set('#9ec5f0');
      rainGlassMat.uniforms.uIntensity.value = 1.0;
    } else {
      // Night City (default NYC penthouse!)
      skyDomeMat.uniforms.uTopColor.value.set('#040712');
      skyDomeMat.uniforms.uMidColor.value.set('#0f1a36');
      skyDomeMat.uniforms.uHorizonColor.value.set('#2b1e4d');
      skyDomeMat.uniforms.uGlowColor.value.set('#ff5ea8');
      riverMat.color.set('#0a1324');
      bldgMat.color.set('#cbd5e1');
      rainGlassMat.uniforms.uIntensity.value = 0.0;
    }
  }

  function update(elapsedSec, dt) {
    // Move bridge traffic streaks
    for (const s of streaks) {
      s.mesh.position.x += s.dir * s.spd * dt;
      if (s.mesh.position.x > 42) s.mesh.position.x = -42;
      if (s.mesh.position.x < -42) s.mesh.position.x = 42;
    }

    // Move helicopters & blink nav lights
    for (const h of helis) {
      h.group.position.x += h.dir * h.spd * dt;
      if (h.group.position.x > 56) h.group.position.x = -56;
      if (h.group.position.x < -56) h.group.position.x = 56;
      h.red.visible = Math.sin(elapsedSec * 5.2 + h.phase) > 0.15;
    }

    // Blink spire aviation beacons
    beaconMat.color.setHex(Math.sin(elapsedSec * 2.4) > 0.3 ? 0xff2b4a : 0x440b16);

    // Rain-on-glass & distant lightning flash for Rainy Night theme
    rainGlassMat.uniforms.uTime.value = elapsedSec;
    if (mode === 'rain') {
      const cycle = elapsedSec % 9.5;
      skyDomeMat.uniforms.uFlash.value = cycle > 9.1 && cycle < 9.28 ? 0.55 : 0.0;
    } else {
      skyDomeMat.uniforms.uFlash.value = 0.0;
    }
  }

  return { group, applyTheme, update };
}
