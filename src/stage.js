import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function createOrbitStage(scene) {
  const root = new THREE.Group();
  root.name = 'Scene · ORBIT reactor architecture';
  root.visible = false;
  scene.add(root);

  const gltf = await new GLTFLoader().loadAsync('./models/leoeatle-orbit-stage.glb');
  const architecture = gltf.scene;
  architecture.name = 'Tripo · fixed reactor containment chamber';
  const bounds = new THREE.Box3().setFromObject(architecture);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = Math.min(8.35 / size.y, 10.7 / size.x);
  architecture.scale.setScalar(scale);
  architecture.rotation.y = Math.PI / 2 + Math.atan2(8.2, 16.4);
  architecture.position.set(
    -center.x * scale,
    -bounds.min.y * scale - 0.18,
    -center.z * scale - 1.4,
  );

  const materials = new Set();
  architecture.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      material.color.set(0xa6b0ab);
      material.metalness = 0.55;
      material.roughness = 0.52;
      material.emissive.set(0x10251f);
      material.emissiveIntensity = 0.12;
      materials.add(material);
    }
  });
  root.add(architecture);

  const accentMaterial = new THREE.MeshBasicMaterial({
    color: 0x63ffc8,
    transparent: true,
    opacity: 0.65,
    toneMapped: false,
  });
  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.018, 6, 120), accentMaterial);
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(0, 0.12, -1.4);
  root.add(floorRing);

  const stripGeometry = new THREE.BoxGeometry(0.035, 3.6, 0.035);
  for (const x of [-3.9, 3.9]) {
    const strip = new THREE.Mesh(stripGeometry, accentMaterial);
    strip.position.set(x, 4.55, -1.55);
    root.add(strip);
  }
  const architecturalLight = new THREE.PointLight(0x63ffc8, 7, 9, 2);
  architecturalLight.position.set(0, 4.3, -2.4);
  root.add(architecturalLight);

  let reveal = 0;
  return {
    root,
    update(time, audio, mode, dt) {
      reveal += ((mode === 'orbit' ? 1 : 0) - reveal) * (1 - Math.exp(-dt * 4));
      root.visible = reveal > 0.005;
      if (!root.visible) return;
      const opacity = Math.min(1, reveal * 1.35);
      for (const material of materials) {
        material.transparent = opacity < 0.999;
        material.opacity = opacity;
        material.depthWrite = opacity > 0.95;
        material.emissiveIntensity = 0.08 + audio.bass * 0.13;
      }
      accentMaterial.opacity = reveal * (0.4 + audio.high * 0.34);
      architecturalLight.intensity = reveal * (5 + audio.bass * 6);
    },
  };
}
