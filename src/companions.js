import * as THREE from 'three';

const TAU = Math.PI * 2;
const part = (geometry, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], glow = false) => ({
  geometry, position, rotation, scale, glow,
});

function sentinelParts() {
  return [
    part(new THREE.CylinderGeometry(0.34, 0.48, 1.05, 10), [0, 1.05, 0]),
    part(new THREE.IcosahedronGeometry(0.3, 1), [0, 1.82, 0]),
    part(new THREE.BoxGeometry(0.13, 0.65, 0.16), [-0.19, 0.35, 0]),
    part(new THREE.BoxGeometry(0.13, 0.65, 0.16), [0.19, 0.35, 0]),
    part(new THREE.CylinderGeometry(0.07, 0.09, 0.8, 8), [-0.48, 1.05, 0], [0, 0, -0.22]),
    part(new THREE.CylinderGeometry(0.07, 0.09, 0.8, 8), [0.48, 1.05, 0], [0, 0, 0.22]),
    part(new THREE.TorusGeometry(0.46, 0.035, 6, 28), [0, 2.24, 0], [0, 0, 0], [1, 1, 1], true),
  ];
}

function droneParts() {
  return [
    part(new THREE.OctahedronGeometry(0.35, 1)),
    part(new THREE.TorusGeometry(0.56, 0.04, 6, 28), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], true),
    part(new THREE.BoxGeometry(0.68, 0.07, 0.24), [-0.58, 0, 0], [0, 0, 0.18]),
    part(new THREE.BoxGeometry(0.68, 0.07, 0.24), [0.58, 0, 0], [0, 0, -0.18]),
  ];
}

function speakerParts() {
  return [
    part(new THREE.BoxGeometry(0.88, 1.9, 0.64), [0, 0.95, 0]),
    part(new THREE.CylinderGeometry(0.29, 0.29, 0.09, 24), [0, 0.58, 0.36], [Math.PI / 2, 0, 0], [1, 1, 1], true),
    part(new THREE.CylinderGeometry(0.23, 0.23, 0.09, 24), [0, 1.28, 0.36], [Math.PI / 2, 0, 0], [1, 1, 1], true),
    part(new THREE.BoxGeometry(0.52, 0.045, 0.05), [0, 1.72, 0.36], [0, 0, 0], [1, 1, 1], true),
  ];
}

function obeliskParts() {
  return [
    part(new THREE.CylinderGeometry(0.26, 0.43, 1.85, 4), [0, 1.0, 0], [0, Math.PI / 4, 0]),
    part(new THREE.OctahedronGeometry(0.3, 0), [0, 2.12, 0], [0, 0, 0], [1, 1, 1], true),
    part(new THREE.TorusGeometry(0.47, 0.035, 6, 28), [0, 1.43, 0], [Math.PI / 2, 0, 0], [1, 1, 1], true),
    part(new THREE.BoxGeometry(0.82, 0.13, 0.82), [0, 0.07, 0]),
  ];
}

function messengerParts() {
  return [
    part(new THREE.CylinderGeometry(0.11, 0.2, 0.72, 8)),
    part(new THREE.IcosahedronGeometry(0.16, 1), [0, 0.53, 0]),
    part(new THREE.ConeGeometry(0.43, 1.15, 3), [-0.54, 0.04, 0], [0, 0, 0.98], [1, 1, 0.22]),
    part(new THREE.ConeGeometry(0.43, 1.15, 3), [0.54, 0.04, 0], [0, 0, -0.98], [1, 1, 0.22]),
    part(new THREE.TorusGeometry(0.24, 0.025, 6, 20), [0, 0.84, 0], [0, 0, 0], [1, 1, 1], true),
  ];
}

function satelliteParts() {
  return [
    part(new THREE.BoxGeometry(0.46, 0.46, 0.46)),
    part(new THREE.TorusGeometry(0.54, 0.035, 6, 28), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], true),
    part(new THREE.BoxGeometry(0.78, 0.055, 0.36), [-0.82, 0, 0]),
    part(new THREE.BoxGeometry(0.78, 0.055, 0.36), [0.82, 0, 0]),
    part(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), [0, 0.5, 0], [0, 0, 0], [1, 1, 1], true),
  ];
}

function orbitPlacement(index, count, radius, height) {
  const angle = index / count * TAU;
  return {
    position: [Math.cos(angle) * radius, height + Math.sin(angle * 2) * 0.45, Math.sin(angle) * radius - 0.8],
    rotation: -angle,
    scale: 0.62,
    phase: angle,
    radius,
    height,
  };
}

function createSet(scene, mode, color, parts, placements, animate) {
  const group = new THREE.Group();
  group.name = `Companions · ${mode}`;
  scene.add(group);
  const body = new THREE.MeshStandardMaterial({
    name: `${mode} · 小模型金属`,
    color: new THREE.Color(color).multiplyScalar(0.42),
    emissive: color,
    emissiveIntensity: 0.16,
    roughness: 0.32,
    metalness: 0.78,
  });
  const glow = new THREE.MeshBasicMaterial({ name: `${mode} · 小模型发光件`, color, toneMapped: false });
  const root = new THREE.Object3D();
  const local = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  const prepared = parts.map(definition => {
    local.position.set(...definition.position);
    local.rotation.set(...definition.rotation);
    local.scale.set(...definition.scale);
    local.updateMatrix();
    const localMatrix = local.matrix.clone();
    const mesh = new THREE.InstancedMesh(definition.geometry, definition.glow ? glow : body, placements.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, localMatrix };
  });
  let reveal = mode === 'entity' ? 1 : 0;
  group.visible = reveal > 0;

  return {
    update(time, audio, active, dt) {
      reveal += ((active ? 1 : 0) - reveal) * (1 - Math.exp(-dt * 4.2));
      group.visible = reveal > 0.003 || active;
      if (!group.visible) return;
      group.scale.setScalar(Math.max(0.0001, reveal));
      body.emissiveIntensity = 0.12 + audio.bass * 0.34 + audio.kick * 0.18;
      placements.forEach((placement, index) => {
        root.position.set(...placement.position);
        root.rotation.set(0, placement.rotation || 0, 0);
        root.scale.setScalar(placement.scale || 1);
        animate(root, placement, time, audio, index);
        root.updateMatrix();
        for (const { mesh, localMatrix } of prepared) {
          matrix.multiplyMatrices(root.matrix, localMatrix);
          mesh.setMatrixAt(index, matrix);
        }
      });
      for (const { mesh } of prepared) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createCompanions(scene) {
  const sets = {
    entity: createSet(scene, 'entity', 0xa9c5d8, sentinelParts(), [
      { position: [-4.55, 0.16, -2.7], rotation: 0.3, scale: 0.82, phase: 0 },
      { position: [4.55, 0.16, -2.7], rotation: -0.3, scale: 0.82, phase: 1.5 },
      { position: [-5.25, 0.16, 1.1], rotation: 0.65, scale: 0.65, phase: 3 },
      { position: [5.25, 0.16, 1.1], rotation: -0.65, scale: 0.65, phase: 4.5 },
    ], (root, placement, time, audio) => {
      root.rotation.y += Math.sin(time * 0.55 + placement.phase) * 0.12;
      root.position.y += audio.kick * 0.035;
    }),
    vortex: createSet(scene, 'vortex', 0x8274ff, droneParts(),
      Array.from({ length: 10 }, (_, i) => orbitPlacement(i, 10, 4.65 + (i % 2) * 0.45, 2.5 + (i % 3) * 0.55)),
      (root, placement, time, audio, index) => {
        const angle = placement.phase + time * (0.19 + (index % 3) * 0.025);
        const radius = placement.radius + audio.snare * 0.28;
        root.position.set(Math.cos(angle) * radius, placement.height + Math.sin(time * 1.2 + placement.phase) * 0.35, Math.sin(angle) * radius - 0.8);
        root.rotation.set(time * 0.35, -angle + Math.PI / 2, Math.sin(time + placement.phase) * 0.18);
        root.scale.multiplyScalar(1 + audio.kick * 0.12);
      }),
    wordmark: createSet(scene, 'wordmark', 0xa9efff, speakerParts(), [
      { position: [-5.15, 0.1, -3.4], rotation: 0.2, scale: 0.92, phase: 0 },
      { position: [-4.15, 0.1, -1.7], rotation: 0.4, scale: 0.7, phase: 1 },
      { position: [5.15, 0.1, -3.4], rotation: -0.2, scale: 0.92, phase: 2 },
      { position: [4.15, 0.1, -1.7], rotation: -0.4, scale: 0.7, phase: 3 },
    ], (root, placement, time, audio) => {
      root.scale.y *= 1 + audio.bass * 0.045;
      root.position.z += audio.kick * 0.055;
      root.rotation.y += Math.sin(time * 0.4 + placement.phase) * 0.025;
    }),
    skull: createSet(scene, 'skull', 0xff9871, obeliskParts(), [
      { position: [-4.5, 0.08, -3.7], rotation: 0.2, scale: 0.9, phase: 0 },
      { position: [4.5, 0.08, -3.7], rotation: -0.2, scale: 0.9, phase: 1 },
      { position: [-5.35, 0.08, -0.8], rotation: 0.4, scale: 0.72, phase: 2 },
      { position: [5.35, 0.08, -0.8], rotation: -0.4, scale: 0.72, phase: 3 },
      { position: [-4.85, 0.08, 2.1], rotation: 0.5, scale: 0.55, phase: 4 },
      { position: [4.85, 0.08, 2.1], rotation: -0.5, scale: 0.55, phase: 5 },
    ], (root, placement, time, audio) => {
      root.position.y += Math.sin(time * 0.8 + placement.phase) * 0.08 + audio.kick * 0.1;
      root.rotation.y += time * 0.12;
    }),
    seraph: createSet(scene, 'seraph', 0xb9edff, messengerParts(),
      Array.from({ length: 8 }, (_, i) => orbitPlacement(i, 8, 4.75, 2.6 + (i % 3) * 0.7)),
      (root, placement, time, audio, index) => {
        const angle = placement.phase - time * (0.11 + (index % 2) * 0.025);
        root.position.set(Math.cos(angle) * placement.radius, placement.height + Math.sin(time * 0.9 + placement.phase) * 0.42, Math.sin(angle) * placement.radius - 1);
        root.rotation.set(0, -angle - Math.PI / 2, Math.sin(time * 1.8 + placement.phase) * 0.18);
        root.scale.multiplyScalar(0.78 + audio.snare * 0.08);
      }),
    orbit: createSet(scene, 'orbit', 0x68ffd1, satelliteParts(),
      Array.from({ length: 8 }, (_, i) => orbitPlacement(i, 8, 5.15, 2.2 + (i % 4) * 0.7)),
      (root, placement, time, audio, index) => {
        const angle = placement.phase + time * (0.13 + audio.high * 0.08) * (index % 2 ? 1 : -1);
        root.position.set(Math.cos(angle) * placement.radius, placement.height + Math.sin(time + placement.phase) * 0.28, Math.sin(angle) * placement.radius - 0.6);
        root.rotation.set(time * 0.28 + placement.phase, -angle, time * 0.18);
        root.scale.multiplyScalar(0.72 + audio.bass * 0.06);
      }),
  };

  return {
    update(time, audio, mode, dt) {
      for (const [name, set] of Object.entries(sets)) set.update(time, audio, name === mode, dt);
    },
  };
}
