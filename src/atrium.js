import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { seededRandom } from './particle-figure.js';

function concreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const image = context.createImageData(256, 256);
  const random = seededRandom(9271);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = Math.floor(68 + random() * 28 + (random() > 0.985 ? 35 : 0));
    image.data[i] = grain;
    image.data[i + 1] = grain + 2;
    image.data[i + 2] = grain + 3;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function box(scene, material, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function createAtrium(scene, renderer, { reference = false } = {}) {
  const texture = concreteTexture();
  const concrete = new THREE.MeshStandardMaterial({
    color: 0x3c4145,
    map: texture,
    roughness: 0.93,
    metalness: 0.06,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x151a1e, roughness: 0.4, metalness: 0.82 });

  box(scene, concrete, [0.65, 9, 18], [-7.1, 4.5, 0]);
  box(scene, concrete, [0.65, 9, 18], [7.1, 4.5, 0]);
  box(scene, concrete, [14.8, 9, 0.55], [0, 4.5, -7.2]);
  box(scene, concrete, [15, 0.6, 18], [0, 9.2, 0]);
  const frontColumns = [];
  for (const x of [-5.8, 5.8]) {
    for (const z of [-5.6, 1.8]) {
      const column = box(scene, concrete, [0.85, 8.8, 0.85], [x, 4.4, z]);
      if (z > 0) frontColumns.push(column);
    }
  }
  for (const y of [1.4, 7.7]) box(scene, darkMetal, [14, 0.12, 0.16], [0, y, -6.85]);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x8ea5af,
    transparent: true,
    opacity: 0.055,
    roughness: 0.12,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(7.5, 7.4, 5.4), glassMaterial);
  glass.position.set(0, 3.75, 0);
  scene.add(glass);
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(glass.geometry),
    new THREE.LineBasicMaterial({ color: 0x94a3aa, transparent: true, opacity: 0.2 }),
  );
  cage.position.copy(glass.position);
  scene.add(cage);

  const ledMaterial = new THREE.MeshBasicMaterial({ color: 0xd6e8f2, toneMapped: false });
  const ledGeometry = new THREE.BoxGeometry(0.085, 0.045, 0.72);
  const columns = 13;
  const rows = 9;
  const leds = new THREE.InstancedMesh(ledGeometry, ledMaterial, columns * rows);
  const transform = new THREE.Object3D();
  const random = seededRandom(419);
  let index = 0;
  for (let x = 0; x < columns; x += 1) {
    for (let z = 0; z < rows; z += 1) {
      transform.position.set((x - 6) * 0.72, 8.86, (z - 4) * 0.88 - 0.5);
      transform.scale.set(1, 1, 0.5 + random() * 0.5);
      transform.updateMatrix();
      leds.setMatrixAt(index, transform.matrix);
      leds.setColorAt(index, new THREE.Color().setScalar(0.34 + random() * 0.66));
      index += 1;
    }
  }
  scene.add(leds);

  const hemisphere = new THREE.HemisphereLight(0xa9c5d8, 0x141516, 1.05);
  scene.add(hemisphere);
  const key = new THREE.SpotLight(0xd8ecf5, 105, 32, Math.PI * 0.24, 0.7, 1.5);
  key.position.set(-3.5, 8.7, 4.5);
  key.target.position.set(0, 2.8, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key, key.target);
  const rim = new THREE.SpotLight(reference ? 0xd4dfd5 : 0x879cff, 75, 28, Math.PI * 0.23, 0.8, 1.5);
  rim.position.set(5.2, 6.4, -3.6);
  rim.target.position.set(0, 3.2, 0);
  scene.add(rim, rim.target);
  const warm = new THREE.PointLight(0xbba58a, 9, 15, 2);
  warm.position.set(-5.5, 2.2, 2);
  scene.add(warm);

  const pixelRatio = Math.min(devicePixelRatio, 1.5);
  const reflector = new Reflector(new THREE.PlaneGeometry(60, 60), {
    clipBias: 0.003,
    textureWidth: Math.min(1536, Math.floor(innerWidth * pixelRatio * 0.65)),
    textureHeight: Math.min(1536, Math.floor(innerHeight * pixelRatio * 0.65)),
    color: 0x30353a,
    multisample: 0,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = -0.025;
  scene.add(reflector);

  const floorVeil = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: 0x141719, transparent: true, opacity: 0.37, roughness: 0.74, metalness: 0.22 }),
  );
  floorVeil.rotation.x = -Math.PI / 2;
  floorVeil.position.y = -0.012;
  floorVeil.receiveShadow = true;
  scene.add(floorVeil);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.55, 3.7, 0.12, 80),
    new THREE.MeshStandardMaterial({ color: 0x181d20, metalness: 0.8, roughness: 0.26 }),
  );
  plinth.position.y = 0.045;
  scene.add(plinth);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.62, 0.012, 4, 100),
    new THREE.MeshBasicMaterial({ color: reference ? 0xb9d1d8 : 0x849fff, transparent: true, opacity: 0.62 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  scene.add(ring);

  return {
    reflector,
    update(time, audio, mode) {
      const energy = audio.bass ?? 0.08;
      ledMaterial.color.setRGB(0.63 + energy * 0.28, 0.72 + energy * 0.22, 0.77 + energy * 0.22);
      key.intensity = 96 + energy * 35 + (audio.kick ?? 0) * 20;
      rim.intensity = 62 + energy * 45;
      ring.material.opacity = 0.38 + energy * 0.4;
      const dedicatedStage = mode === 'orbit';
      glass.visible = !dedicatedStage;
      cage.visible = !dedicatedStage;
      plinth.visible = !dedicatedStage;
      ring.visible = !dedicatedStage;
      for (const column of frontColumns) column.visible = !dedicatedStage;
      if (!reference) {
        const rimColors = {
          entity: 0x879cff,
          vortex: 0x775bff,
          wordmark: 0x8eeaff,
          skull: 0xff8066,
          seraph: 0xa9e7ff,
          orbit: 0x63ffc8,
        };
        rim.color.set(rimColors[mode] || rimColors.entity);
      }
    },
    resize(width, height) {
      reflector.getRenderTarget().setSize(
        Math.min(1536, Math.floor(width * pixelRatio * 0.65)),
        Math.min(1536, Math.floor(height * pixelRatio * 0.65)),
      );
    },
  };
}
