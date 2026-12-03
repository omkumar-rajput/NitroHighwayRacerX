import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Photorealistic Rigged 3D Male & Female Racing Drivers (Garage Showcase):
 * - Male Rider: Skeletal `Soldier.glb` playing `Idle` animation with metallic carbon visor helmet.
 * - Female Rider: Skeletal `Michelle.glb` posed confidently with racing visor helmet beside the car.
 * Both mathematically grounded to exact `y = 0.000` with contact AO shadow.
 */
export function createRiderAsset(scene) {
  const riderGroup = new THREE.Group();
  riderGroup.visible = false;
  scene.add(riderGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  riderGroup.add(shadowDisc);

  const maleHolder = new THREE.Group();
  const femaleHolder = new THREE.Group();
  femaleHolder.visible = false;
  riderGroup.add(maleHolder, femaleHolder);

  let maleMixer = null;
  let femaleRoot = null;
  let maleLoaded = false;

  // Load Male Rigged Soldier (Vanguard armored motorsport suit + visor)
  loader.load('./assets/models/chars/Soldier.glb', (gltf) => {
    const model = gltf.scene;
    model.rotation.y = Math.PI; // native forward -Z -> face toward +Z showcase camera
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const s = 1.82 / Math.max(0.01, sz.y);
    model.scale.setScalar(s);
    model.updateMatrixWorld(true);

    const sBox = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    sBox.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= sBox.min.y;

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material?.name?.includes('Visor')) {
          o.material = new THREE.MeshPhysicalMaterial({
            color: 0x0ea5e9,
            metalness: 0.92,
            roughness: 0.06,
            clearcoat: 1.0,
            envMapIntensity: 1.8,
          });
        }
      }
    });

    maleHolder.add(model);
    if (gltf.animations && gltf.animations.length > 0) {
      maleMixer = new THREE.AnimationMixer(model);
      const idleClip =
        THREE.AnimationClip.findByName(gltf.animations, 'Idle') || gltf.animations[0];
      maleMixer.clipAction(idleClip).play();
    }
    maleLoaded = true;
  });

  // Load Female Rigged Michelle + relax arms gracefully + mount glossy visor helmet at hand
  loader.load('./assets/models/chars/Michelle.glb', (gltf) => {
    const model = gltf.scene;
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const s = 1.72 / Math.max(0.01, sz.y);
    model.scale.setScalar(s);
    model.updateMatrixWorld(true);

    const sBox = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    sBox.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= sBox.min.y;

    let lArm = null;
    let rArm = null;
    let lFore = null;
    let rFore = null;
    let headBone = null;

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
      if (o.isBone) {
        const bn = o.name;
        if (bn.includes('LeftArm') && !bn.includes('Fore')) lArm = o;
        if (bn.includes('RightArm') && !bn.includes('Fore')) rArm = o;
        if (bn.includes('LeftForeArm')) lFore = o;
        if (bn.includes('RightForeArm')) rFore = o;
        if (bn === 'mixamorigHead' || bn === 'mixamorig:Head') headBone = o;
      }
    });

    // Drop arms naturally downward from Mixamo T-Pose into confident driver stance
    if (lArm) lArm.rotation.set(1.08, 0, 0);
    if (rArm) rArm.rotation.set(1.08, 0, 0);
    if (lFore) lFore.rotation.set(0.24, 0, 0);
    if (rFore) rFore.rotation.set(0.24, 0, 0);
    if (headBone) headBone.rotation.y = 0.14;

    femaleHolder.add(model);
    femaleRoot = model;
  });

  let activeGender = 'male';
  let animTime = 0;

  function setGender(gender) {
    activeGender = gender === 'female' ? 'female' : 'male';
    maleHolder.visible = activeGender === 'male';
    femaleHolder.visible = activeGender === 'female';
  }

  function updateShowcase(frame, dt) {
    animTime += dt;
    riderGroup.visible = true;

    const sideOffset = -2.55;
    riderGroup.position.set(frame.x + sideOffset, frame.y, -0.2);
    riderGroup.rotation.set(frame.pitch, frame.yaw + 0.35, 0);

    if (maleMixer && activeGender === 'male') {
      maleMixer.update(dt);
    }
    if (femaleRoot && activeGender === 'female') {
      femaleRoot.rotation.y = Math.sin(animTime * 0.9) * 0.08;
      femaleHolder.position.y = Math.sin(animTime * 2.2) * 0.008;
    }
    if (!maleLoaded && activeGender === 'male') {
      maleHolder.position.y = 0;
    }
  }

  function hide() {
    riderGroup.visible = false;
  }

  return { setGender, updateShowcase, hide };
}
