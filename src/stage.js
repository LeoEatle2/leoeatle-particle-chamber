import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { seededRandom, triangleAreas } from './particle-figure.js';

const cameraYaw = Math.atan2(8.2, 16.4);
const configs = {
  entity: { accent: 0x91a9b5, height: 9.2, width: 27.0, depth: -7.2, seed: 101 },
  vortex: { accent: 0x8f88bd, height: 9.4, width: 26.0, depth: -7.6, seed: 202 },
  wordmark: { accent: 0x91b8c0, height: 9.0, width: 28.0, depth: -7.8, seed: 303 },
  skull: { accent: 0xb39382, height: 9.2, width: 27.0, depth: -7.5, seed: 404 },
  seraph: { accent: 0x9bbbc4, height: 9.2, width: 28.0, depth: -7.7, seed: 505 },
  orbit: { accent: 0x83b6a3, height: 9.2, width: 27.0, depth: -7.5, seed: 606 },
  crown: { accent: 0xb9a071, height: 9.4, width: 28.0, depth: -7.8, seed: 707 },
  bloom: { accent: 0xb58a9b, height: 9.3, width: 27.0, depth: -7.7, seed: 808 },
  monolith: { accent: 0x999b98, height: 9.5, width: 27.0, depth: -7.6, seed: 909 },
  eclipse: { accent: 0xb9856e, height: 9.4, width: 28.0, depth: -7.9, seed: 1010 },
};

const vertexShader = /* glsl */`
  attribute float aSeed;
  uniform float uTime;
  uniform float uBass;
  uniform float uHigh;
  uniform float uReveal;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.22 + aSeed * 31.0) * 0.006 * (0.5 + uBass);
    p.y += cos(uTime * 0.18 + aSeed * 27.0) * 0.004;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float perspective = clamp(22.0 / -mvPosition.z, 0.45, 1.2);
    float twinkle = 0.72 + 0.28 * sin(uTime * (0.35 + aSeed * 0.4) + aSeed * 47.0);
    gl_PointSize = (2.2 + aSeed * 1.1 + uHigh * 0.45) * uPixelRatio * perspective;
    vAlpha = uReveal * twinkle * (0.70 + aSeed * 0.25) * (0.8 + uBass * 0.35);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    float distanceToCenter = length(gl_PointCoord - 0.5);
    float alpha = (1.0 - smoothstep(0.12, 0.5, distanceToCenter)) * vAlpha;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function createArchitecture(mode) {
  const segments = [];
  const volumes = [];
  const add = (a, b) => segments.push([a.x, a.y, a.z, b.x, b.y, b.z]);
  const addVolume = (geometry, position = new THREE.Vector3(), rotation = new THREE.Euler()) => {
    const mesh = new THREE.Mesh(geometry);
    mesh.position.copy(position);
    mesh.rotation.copy(rotation);
    mesh.updateMatrixWorld(true);
    volumes.push(mesh);
  };
  const path = (points, closed = false) => {
    for (let index = 1; index < points.length; index += 1) add(points[index - 1], points[index]);
    if (closed && points.length > 2) add(points[points.length - 1], points[0]);
  };
  const box = (width, height, depth, x, y, z = 0) => {
    const position = new THREE.Vector3(x, y, z);
    const solid = new THREE.BoxGeometry(width, height, depth);
    const geometry = new THREE.EdgesGeometry(solid);
    const positions = geometry.attributes.position;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let index = 0; index < positions.count; index += 2) {
      a.fromBufferAttribute(positions, index).add(position);
      b.fromBufferAttribute(positions, index + 1).add(position);
      add(a, b);
    }
    geometry.dispose();
    addVolume(solid, position);
  };
  const circle = (radius, center, rotation = new THREE.Euler()) => {
    const quaternion = new THREE.Quaternion().setFromEuler(rotation);
    const points = [];
    for (let index = 0; index <= 96; index += 1) {
      const angle = (index / 96) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
        .applyQuaternion(quaternion).add(center));
    }
    path(points);
    addVolume(new THREE.TorusGeometry(radius, Math.max(0.065, radius * 0.018), 6, 96), center, rotation);
  };
  const arch = (radius, baseHeight, z = 0) => {
    const points = [];
    for (let index = 0; index <= 64; index += 1) {
      const angle = (index / 64) * Math.PI;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, baseHeight + Math.sin(angle) * radius, z));
    }
    path(points);
    addVolume(new THREE.TorusGeometry(radius, 0.085, 6, 96, Math.PI),
      new THREE.Vector3(0, baseHeight, z));
  };

  if (mode === 'entity') {
    for (let layer = 0; layer < 3; layer += 1) {
      const width = 8.2 + layer * 2.1;
      const height = 5.8 + layer * 0.85;
      const z = -layer * 1.25;
      box(0.18, height, 0.22, -width / 2, height / 2, z);
      box(0.18, height, 0.22, width / 2, height / 2, z);
      box(width + 0.2, 0.16, 0.22, 0, height, z);
      add(new THREE.Vector3(-width / 2, height - 1.1, z), new THREE.Vector3(-width / 2 + 1.0, height, z));
      add(new THREE.Vector3(width / 2, height - 1.1, z), new THREE.Vector3(width / 2 - 1.0, height, z));
    }
    circle(4.8, new THREE.Vector3(0, 0.08, 0), new THREE.Euler(Math.PI / 2, 0, 0));
    circle(6.2, new THREE.Vector3(0, 0.06, -0.8), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (mode === 'vortex') {
    for (let index = 0; index < 6; index += 1) {
      circle(3.1 + index * 0.62, new THREE.Vector3(0, 3.7, -index * 0.75),
        new THREE.Euler(0.04 * (index - 2), 0.055 * (index - 2), 0));
    }
    for (const side of [-1, 1]) {
      box(0.14, 6.8, 0.18, side * 6.4, 3.4, -1.2);
      add(new THREE.Vector3(side * 6.4, 6.8, -1.2), new THREE.Vector3(side * 4.9, 7.7, -2.0));
    }
  } else if (mode === 'wordmark') {
    for (let layer = 0; layer < 2; layer += 1) {
      const width = 10.0 + layer * 2.0;
      const height = 5.4 + layer * 0.9;
      const z = -layer * 1.7;
      box(0.16, height, 0.2, -width / 2, height / 2, z);
      box(0.16, height, 0.2, width / 2, height / 2, z);
      add(new THREE.Vector3(-width / 2, height - 0.65, z), new THREE.Vector3(width / 2, height - 0.65, z));
      add(new THREE.Vector3(-width / 2, height, z), new THREE.Vector3(width / 2, height, z));
      for (let index = 0; index < 10 + layer * 2; index += 1) {
        const x = -width / 2 + index;
        add(new THREE.Vector3(x, index % 2 ? height : height - 0.65, z),
          new THREE.Vector3(x + 1, index % 2 ? height - 0.65 : height, z));
      }
      for (const side of [-1, 1]) {
        for (let index = 0; index < 4; index += 1) {
          box(0.62, 0.44, 0.44, side * (width / 2 - 0.55), height - 1.35 - index * 0.5, z);
        }
      }
    }
  } else if (mode === 'skull') {
    for (let layer = 0; layer < 3; layer += 1) {
      const radius = 3.4 + layer * 0.8;
      const baseHeight = 2.65 + layer * 0.25;
      const z = -layer * 0.8;
      arch(radius, baseHeight, z);
      box(0.18, baseHeight, 0.22, -radius, baseHeight / 2, z);
      box(0.18, baseHeight, 0.22, radius, baseHeight / 2, z);
    }
    box(0.14, 6.4, 0.18, -5.9, 3.2, -1.8);
    box(0.14, 6.4, 0.18, 5.9, 3.2, -1.8);
    add(new THREE.Vector3(-5.9, 6.4, -1.8), new THREE.Vector3(-4.9, 7.25, -1.8));
    add(new THREE.Vector3(5.9, 6.4, -1.8), new THREE.Vector3(4.9, 7.25, -1.8));
  } else if (mode === 'seraph') {
    for (const side of [-1, 1]) {
      for (let band = 0; band < 5; band += 1) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(side * (0.9 + band * 0.2), 2.5 + band * 0.42, -band * 0.14),
          new THREE.Vector3(side * (3.0 + band * 0.25), 7.4 - band * 0.25, -0.45),
          new THREE.Vector3(side * (5.6 - band * 0.25), 5.6 - band * 0.55, -0.75),
        );
        path(curve.getPoints(64));
        addVolume(new THREE.TubeGeometry(curve, 64, 0.055, 6, false));
      }
    }
    circle(2.6, new THREE.Vector3(0, 3.8, -0.8));
    circle(3.6, new THREE.Vector3(0, 3.8, -1.1), new THREE.Euler(0.12, 0, 0));
  } else if (mode === 'orbit') {
    for (let index = 0; index < 3; index += 1) {
      circle(3.4 + index * 1.2, new THREE.Vector3(0, 3.8, -index * 0.55),
        new THREE.Euler(0.25 - index * 0.22, 0.15 - index * 0.12, 0));
    }
    box(0.16, 7.0, 0.2, -6.2, 3.5, -1.0);
    box(0.16, 7.0, 0.2, 6.2, 3.5, -1.0);
    box(12.6, 0.14, 0.2, 0, 7.1, -1.0);
    circle(6.4, new THREE.Vector3(0, 0.08, -0.4), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (mode === 'crown') {
    for (let layer = 0; layer < 3; layer += 1) {
      const radius = 3.3 + layer * 1.05;
      const z = -layer * 0.8;
      arch(radius, 1.5 + layer * 0.2, z);
      for (const side of [-1, 1]) {
        box(0.22, 3.0 + layer * 0.35, 0.3, side * radius, 1.5, z);
        add(new THREE.Vector3(side * radius, 3.0, z), new THREE.Vector3(side * (radius + 0.65), 4.4 + layer * 0.35, z));
      }
    }
    for (const x of [-6.7, -3.35, 0, 3.35, 6.7]) {
      box(0.16, 6.2 - Math.abs(x) * 0.28, 0.2, x, 3.1, -2.2);
      add(new THREE.Vector3(x - 0.5, 5.75 - Math.abs(x) * 0.2, -2.2), new THREE.Vector3(x, 7.0 - Math.abs(x) * 0.22, -2.2));
      add(new THREE.Vector3(x + 0.5, 5.75 - Math.abs(x) * 0.2, -2.2), new THREE.Vector3(x, 7.0 - Math.abs(x) * 0.22, -2.2));
    }
    circle(5.9, new THREE.Vector3(0, 0.08, -0.5), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (mode === 'bloom') {
    const center = new THREE.Vector3(0, 3.7, -0.8);
    for (let petal = 0; petal < 10; petal += 1) {
      const angle = (petal / 10) * Math.PI * 2;
      const transform = (x, y, z) => new THREE.Vector3(
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
        z,
      ).add(center);
      for (const side of [-1, 1]) {
        const curve = new THREE.QuadraticBezierCurve3(
          transform(0.8, 0, 0),
          transform(3.4, side * 2.0, -0.45),
          transform(6.1, 0, -1.0),
        );
        path(curve.getPoints(48));
        addVolume(new THREE.TubeGeometry(curve, 48, 0.05, 6, false));
      }
    }
    circle(2.2, center);
    circle(4.7, new THREE.Vector3(0, 3.7, -1.25));
  } else if (mode === 'monolith') {
    for (let layer = 0; layer < 2; layer += 1) {
      const z = -layer * 1.6;
      for (const x of [-6.4, -4.1, 4.1, 6.4]) {
        const height = 5.8 + (Math.abs(x) - 4) * 0.65 + layer * 0.5;
        box(0.46, height, 0.62, x, height / 2, z);
        box(0.9, 0.22, 0.8, x, height + 0.2, z);
      }
      box(13.4, 0.28, 0.5, 0, 7.35 + layer * 0.45, z);
    }
    for (const y of [1.0, 3.8, 6.6]) box(4.0, 0.14, 0.24, 0, y, -2.6);
    circle(6.1, new THREE.Vector3(0, 0.08, -0.5), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (mode === 'eclipse') {
    for (let layer = 0; layer < 4; layer += 1) {
      circle(3.1 + layer * 0.72, new THREE.Vector3(0, 3.75, -layer * 0.65),
        new THREE.Euler(0.03 * layer, 0.04 * (layer - 1), 0));
    }
    for (const side of [-1, 1]) {
      box(0.18, 6.8, 0.24, side * 6.2, 3.4, -1.5);
      add(new THREE.Vector3(side * 6.2, 6.8, -1.5), new THREE.Vector3(side * 5.2, 7.65, -1.8));
    }
    circle(6.4, new THREE.Vector3(0, 0.08, -0.5), new THREE.Euler(Math.PI / 2, 0, 0));
  }
  return { segments, volumes };
}

function sampleArchitecture({ segments, volumes }, random) {
  const cumulativeLengths = [];
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  let totalLength = 0;
  for (const segment of segments) {
    bounds.expandByPoint(point.set(segment[0], segment[1], segment[2]));
    bounds.expandByPoint(point.set(segment[3], segment[4], segment[5]));
    totalLength += Math.hypot(segment[3] - segment[0], segment[4] - segment[1], segment[5] - segment[2]);
    cumulativeLengths.push(totalLength);
  }
  if (!segments.length || !totalLength) throw new Error('背景没有可采样的结构');

  const targetCount = innerWidth < 700 ? 3600 : 6800;
  const surfaceCount = Math.round(targetCount * 0.55);
  const positions = [];
  const seeds = [];
  const emit = () => {
    positions.push(point.x, point.y, point.z);
    bounds.expandByPoint(point);
    seeds.push(random());
  };
  const samplers = volumes.map(mesh => ({
    mesh,
    sampler: new MeshSurfaceSampler(mesh).setRandomGenerator(random).build(),
    area: triangleAreas(mesh.geometry),
  })).filter(entry => entry.area > 0);
  const totalArea = samplers.reduce((sum, entry) => sum + entry.area, 0);
  let emitted = 0;
  for (let index = 0; index < samplers.length; index += 1) {
    const { mesh, sampler, area } = samplers[index];
    const amount = index === samplers.length - 1
      ? surfaceCount - emitted
      : Math.min(surfaceCount - emitted, Math.round((area / totalArea) * surfaceCount));
    for (let pointIndex = 0; pointIndex < amount; pointIndex += 1) {
      sampler.sample(point);
      point.applyMatrix4(mesh.matrixWorld);
      emit();
    }
    emitted += amount;
  }
  for (const mesh of volumes) mesh.geometry.dispose();

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let index = emitted; index < targetCount; index += 1) {
    const sample = random() * totalLength;
    let low = 0;
    let high = cumulativeLengths.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sample <= cumulativeLengths[middle]) high = middle;
      else low = middle + 1;
    }
    const segment = segments[low];
    a.set(segment[0], segment[1], segment[2]);
    b.set(segment[3], segment[4], segment[5]);
    point.lerpVectors(a, b, random());
    emit();
  }
  return { positions, seeds, bounds };
}

function prepareStage(record) {
  const { mode, root, config } = record;
  const random = seededRandom(config.seed);
  const { positions, seeds, bounds } = sampleArchitecture(createArchitecture(mode), random);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uHigh: { value: 0 },
      uReveal: { value: 0 },
      uPixelRatio: { value: Math.min(devicePixelRatio, 1.65) },
      uColor: { value: new THREE.Color(config.accent) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const particles = new THREE.Points(geometry, material);
  particles.name = `Procedural · ${mode} distant particle architecture`;
  particles.renderOrder = -2;
  const scaleX = config.width / size.x;
  const scaleY = config.height / size.y;
  const scaleZ = (scaleX + scaleY) * 0.5;
  particles.scale.set(scaleX, scaleY, scaleZ);
  particles.rotation.y = cameraYaw;
  const centerViewX = center.x * scaleX * Math.cos(cameraYaw) + center.z * scaleZ * Math.sin(cameraYaw);
  const centerViewZ = -center.x * scaleX * Math.sin(cameraYaw) + center.z * scaleZ * Math.cos(cameraYaw);
  particles.position.set(
    -centerViewX + Math.sin(cameraYaw) * config.depth,
    -bounds.min.y * scaleY - 0.18,
    -centerViewZ + Math.cos(cameraYaw) * config.depth,
  );
  root.add(particles);
  record.material = material;
  record.pointCount = seeds.length;
  record.ready = true;
  let meshCount = 0;
  root.traverse(object => { if (object.isMesh) meshCount += 1; });
  window.__STAGE_METRICS__ ||= {};
  window.__STAGE_METRICS__[mode] = { points: record.pointCount, meshes: meshCount };
}

export function createStages(scene) {
  const records = new Map();

  function ensure(mode) {
    if (records.has(mode)) return records.get(mode).promise;
    const config = configs[mode];
    if (!config) return Promise.resolve();
    const root = new THREE.Group();
    root.name = `Scene · ${mode.toUpperCase()} particle backdrop`;
    root.visible = false;
    scene.add(root);
    const record = {
      mode, root, config, ready: false, reveal: 0,
      material: null, pointCount: 0, promise: null,
    };
    records.set(mode, record);
    try {
      prepareStage(record);
      record.promise = Promise.resolve();
    } catch (error) {
      records.delete(mode);
      scene.remove(root);
      window.__STAGE_ERROR__ = `${mode}: ${error.message}`;
      console.error(`Unable to create ${mode} stage`, error);
      record.promise = Promise.resolve();
    }
    return record.promise;
  }

  ensure('entity');
  return {
    setMode: ensure,
    update(time, audio, mode, dt) {
      ensure(mode);
      for (const record of records.values()) {
        record.reveal += (((record.mode === mode && record.ready) ? 1 : 0) - record.reveal)
          * (1 - Math.exp(-dt * 3));
        record.root.visible = record.ready && record.reveal > 0.005;
        if (!record.root.visible) continue;
        const uniforms = record.material.uniforms;
        uniforms.uTime.value = time;
        uniforms.uBass.value = audio.bass;
        uniforms.uHigh.value = audio.high;
        uniforms.uReveal.value = record.reveal;
        if (record.mode === mode) {
          window.__STAGE_AUDIO__ = { bass: uniforms.uBass.value, high: uniforms.uHigh.value };
        }
      }
    },
  };
}
