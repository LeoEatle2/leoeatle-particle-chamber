import * as THREE from 'three';
import { seededRandom } from './particle-figure.js';

const cameraYaw = Math.atan2(8.2, 16.4);
const configs = {
  entity: { accent: 0x91a9b5, height: 7.8, width: 12.8, depth: -5.8, seed: 101 },
  vortex: { accent: 0x8f88bd, height: 7.0, width: 12.0, depth: -6.2, seed: 202 },
  wordmark: { accent: 0x91b8c0, height: 7.0, width: 13.2, depth: -6.4, seed: 303 },
  skull: { accent: 0xb39382, height: 7.8, width: 12.8, depth: -6.1, seed: 404 },
  seraph: { accent: 0x9bbbc4, height: 7.8, width: 13.2, depth: -6.3, seed: 505 },
  orbit: { accent: 0x83b6a3, height: 7.8, width: 12.8, depth: -6.1, seed: 606 },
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
    gl_PointSize = (1.2 + aSeed * 0.8 + uHigh * 0.35) * uPixelRatio * perspective;
    vAlpha = uReveal * twinkle * (0.22 + aSeed * 0.16) * (0.8 + uBass * 0.35);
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
  const add = (a, b) => segments.push([a.x, a.y, a.z, b.x, b.y, b.z]);
  const path = (points, closed = false) => {
    for (let index = 1; index < points.length; index += 1) add(points[index - 1], points[index]);
    if (closed && points.length > 2) add(points[points.length - 1], points[0]);
  };
  const box = (width, height, depth, x, y, z = 0) => {
    const geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, depth));
    const positions = geometry.attributes.position;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let index = 0; index < positions.count; index += 2) {
      a.fromBufferAttribute(positions, index).add(new THREE.Vector3(x, y, z));
      b.fromBufferAttribute(positions, index + 1).add(new THREE.Vector3(x, y, z));
      add(a, b);
    }
    geometry.dispose();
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
  };
  const arch = (radius, baseHeight, z = 0) => {
    const points = [];
    for (let index = 0; index <= 64; index += 1) {
      const angle = (index / 64) * Math.PI;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, baseHeight + Math.sin(angle) * radius, z));
    }
    path(points);
  };

  if (mode === 'entity') {
    box(0.18, 5.4, 0.22, -3.6, 2.7);
    box(0.18, 5.4, 0.22, 3.6, 2.7);
    box(7.4, 0.16, 0.22, 0, 5.4);
    add(new THREE.Vector3(-3.6, 4.4, 0), new THREE.Vector3(-2.7, 5.4, 0));
    add(new THREE.Vector3(3.6, 4.4, 0), new THREE.Vector3(2.7, 5.4, 0));
    circle(3.8, new THREE.Vector3(0, 0.08, 0), new THREE.Euler(Math.PI / 2, 0, 0));
  } else if (mode === 'vortex') {
    for (let index = 0; index < 3; index += 1) {
      circle(2.75 + index * 0.55, new THREE.Vector3(0, 3.25, -index * 0.35),
        new THREE.Euler(0.05 * (index - 1), 0.1 * (index - 1), 0));
    }
    box(0.12, 4.8, 0.16, -4.35, 2.4, -0.5);
    box(0.12, 4.8, 0.16, 4.35, 2.4, -0.5);
  } else if (mode === 'wordmark') {
    box(0.16, 5.1, 0.2, -4.5, 2.55);
    box(0.16, 5.1, 0.2, 4.5, 2.55);
    add(new THREE.Vector3(-4.5, 4.65, 0), new THREE.Vector3(4.5, 4.65, 0));
    add(new THREE.Vector3(-4.5, 5.25, 0), new THREE.Vector3(4.5, 5.25, 0));
    for (let index = 0; index < 9; index += 1) {
      const x = -4.5 + index;
      add(new THREE.Vector3(x, index % 2 ? 5.25 : 4.65, 0),
        new THREE.Vector3(x + 1, index % 2 ? 4.65 : 5.25, 0));
    }
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index += 1) box(0.58, 0.42, 0.42, side * 4.05, 3.85 - index * 0.48);
    }
  } else if (mode === 'skull') {
    arch(3.4, 2.65);
    arch(2.95, 2.65, -0.12);
    box(0.18, 2.7, 0.22, -3.4, 1.35);
    box(0.18, 2.7, 0.22, 3.4, 1.35);
    box(0.12, 4.1, 0.16, -4.2, 2.05, -0.4);
    box(0.12, 4.1, 0.16, 4.2, 2.05, -0.4);
    add(new THREE.Vector3(-3.4, 2.65, 0), new THREE.Vector3(-2.95, 2.65, -0.12));
    add(new THREE.Vector3(3.4, 2.65, 0), new THREE.Vector3(2.95, 2.65, -0.12));
  } else if (mode === 'seraph') {
    for (const side of [-1, 1]) {
      for (let band = 0; band < 3; band += 1) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(side * (0.9 + band * 0.2), 2.4 + band * 0.45, -band * 0.12),
          new THREE.Vector3(side * (2.7 + band * 0.25), 6.4 - band * 0.3, -0.3),
          new THREE.Vector3(side * (4.8 - band * 0.35), 4.9 - band * 0.55, -0.5),
        );
        path(curve.getPoints(64));
      }
    }
    circle(2.5, new THREE.Vector3(0, 3.4, -0.65));
  } else if (mode === 'orbit') {
    circle(3.2, new THREE.Vector3(0, 3.15, 0), new THREE.Euler(0.25, 0.15, 0));
    circle(4.0, new THREE.Vector3(0, 3.15, -0.35), new THREE.Euler(-0.35, -0.2, 0));
    box(0.14, 4.9, 0.18, -4.35, 2.45, -0.5);
    box(0.14, 4.9, 0.18, 4.35, 2.45, -0.5);
    box(8.8, 0.12, 0.18, 0, 5.55, -0.5);
  }
  return segments;
}

function sampleArchitecture(segments, random) {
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

  const targetCount = innerWidth < 700 ? 2200 : 3600;
  const positions = [];
  const seeds = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let index = 0; index < targetCount; index += 1) {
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
    positions.push(point.x, point.y, point.z);
    seeds.push(random());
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
  const scale = Math.min(config.height / size.y, config.width / size.x);
  particles.scale.setScalar(scale);
  particles.rotation.y = cameraYaw;
  particles.position.set(
    -center.x * scale,
    -bounds.min.y * scale - 0.18,
    -center.z * scale + config.depth,
  );
  root.add(particles);
  record.material = material;
  record.pointCount = seeds.length;
  record.ready = true;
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
      }
    },
  };
}
