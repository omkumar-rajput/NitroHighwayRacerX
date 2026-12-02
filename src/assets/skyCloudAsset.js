import * as THREE from 'three';

/**
 * Multi-layered soft atmospheric cloud deck (replaces sphere-puff clouds).
 */
export function createSkyCloudAsset(scene, cloudTexture) {
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const clouds = [];
  for (let i = 0; i < 32; i++) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(320 + Math.random() * 240, 200 + Math.random() * 160),
      cloudMat
    );
    plane.rotation.x = Math.PI / 2;
    plane.rotation.z = Math.random() * Math.PI;
    plane.position.set(
      (Math.random() - 0.5) * 2000,
      200 + Math.random() * 80,
      -Math.random() * 2400
    );
    scene.add(plane);
    clouds.push(plane);
  }

  function update(speed, step) {
    for (const c of clouds) {
      c.position.x += 0.03 * step;
      c.position.z += speed * 0.9 * step;
      if (c.position.x > 1000) c.position.x = -1000;
      if (c.position.z > 250) c.position.z = -2400;
    }
  }

  return { cloudMat, update };
}
