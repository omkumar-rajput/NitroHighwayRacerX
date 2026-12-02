import * as THREE from 'three';

/**
 * Multi-layered atmospheric cloud deck:
 * Blends sweeping high-altitude cirrus sheets with closer drifted cumulus banks
 * that react smoothly to sunlight tinting and camera movement.
 */
export function createSkyCloudAsset(scene, cloudTexture) {
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
  });

  const clouds = [];
  const DECK_COUNT = 44;

  for (let i = 0; i < DECK_COUNT; i++) {
    const isHighDeck = i >= 26;
    const width = isHighDeck ? 420 + Math.random() * 260 : 190 + Math.random() * 140;
    const depth = isHighDeck ? 260 + Math.random() * 160 : 115 + Math.random() * 90;
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), cloudMat);
    cloud.rotation.x = -Math.PI / 2;
    cloud.rotation.z = (Math.random() - 0.5) * 0.6;
    cloud.position.set(
      (Math.random() - 0.5) * (isHighDeck ? 2400 : 1350),
      isHighDeck ? 260 + Math.random() * 110 : 125 + Math.random() * 65,
      -Math.random() * 2400 + 220
    );
    cloud.userData = {
      driftX: (Math.random() - 0.5) * (isHighDeck ? 1.8 : 3.2),
      parallaxFactor: isHighDeck ? 0.14 : 0.28,
      baseY: cloud.position.y,
    };
    scene.add(cloud);
    clouds.push(cloud);
  }

  function update(worldAdvance, step) {
    for (const c of clouds) {
      c.position.z += worldAdvance * c.userData.parallaxFactor;
      c.position.x += c.userData.driftX * step;
      if (c.position.z > 280) {
        c.position.z -= 2650;
        c.position.x = (Math.random() - 0.5) * 1800;
      }
      if (c.position.x > 1300) c.position.x = -1300;
      if (c.position.x < -1300) c.position.x = 1300;
    }
  }

  return {
    cloudMat,
    update,
  };
}
