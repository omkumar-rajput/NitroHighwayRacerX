import * as THREE from 'three';

/**
 * Lightweight high-altitude atmospheric parallax wisps drifting across the PolyHaven HDRI skybox
 * without obscuring the photographic sky clouds.
 */
export function createSkyCloudAsset(scene, cloudTexture) {
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
  });

  const clouds = [];
  const DECK_COUNT = 22;

  for (let i = 0; i < DECK_COUNT; i++) {
    const width = 260 + Math.random() * 200;
    const depth = 150 + Math.random() * 110;
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), cloudMat);
    cloud.rotation.x = -Math.PI / 2;
    cloud.rotation.z = (Math.random() - 0.5) * 0.6;
    cloud.position.set(
      (Math.random() - 0.5) * 1800,
      195 + Math.random() * 115,
      -Math.random() * 2400 + 220
    );
    cloud.userData = {
      driftX: (Math.random() - 0.5) * 2.2,
      parallaxFactor: 0.16,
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
