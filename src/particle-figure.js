import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

export function seededRandom(seed = 481516) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function triangleAreas(geometry) {
  const position = geometry.attributes.position;
  const index = geometry.index;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  let total = 0;
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);
    total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * 0.5;
  }
  return total;
}

async function sampleRobot(count, random, onProgress) {
  const gltf = await new GLTFLoader().loadAsync('./neon-deity-parts.glb', event => {
    if (event.total) onProgress?.(0.08 + (event.loaded / event.total) * 0.35, '接收机器人几何');
  });
  gltf.scene.updateMatrixWorld(true);
  const samplers = [];
  let totalArea = 0;
  gltf.scene.traverse(object => {
    if (!object.isMesh || !object.geometry.attributes.normal) return;
    const area = triangleAreas(object.geometry);
    if (!area) return;
    const sampler = new MeshSurfaceSampler(object).setRandomGenerator(random).build();
    samplers.push({ object, sampler, area });
    totalArea += area;
  });
  if (!samplers.length) throw new Error('机器人模型没有可采样的网格');

  const raw = [];
  const normals = [];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let emitted = 0;
  for (let m = 0; m < samplers.length; m += 1) {
    const { object, sampler, area } = samplers[m];
    const amount = m === samplers.length - 1
      ? count - emitted
      : Math.min(count - emitted, Math.round((area / totalArea) * count));
    for (let i = 0; i < amount; i += 1) {
      sampler.sample(point, normal);
      point.applyMatrix4(object.matrixWorld);
      normal.transformDirection(object.matrixWorld);
      raw.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    }
    emitted += amount;
    if (m % 12 === 0) onProgress?.(0.43 + (m / samplers.length) * 0.22, '雕刻粒子表面');
  }

  const box = new THREE.Box3();
  for (let i = 0; i < raw.length; i += 3) box.expandByPoint(point.set(raw[i], raw[i + 1], raw[i + 2]));
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = 6.45 / Math.max(size.y, 0.001);
  const positions = new Float32Array(count * 3);
  const normalArray = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const j = i * 3;
    positions[j] = (raw[j] - center.x) * scale;
    positions[j + 1] = (raw[j + 1] - box.min.y) * scale + 0.22;
    positions[j + 2] = (raw[j + 2] - center.z) * scale;
    normalArray[j] = normals[j];
    normalArray[j + 1] = normals[j + 1];
    normalArray[j + 2] = normals[j + 2];
  }
  return { positions, normals: normalArray };
}

async function sampleTripoModel(kind, count, random, onProgress) {
  const labels = { skull: '采样 Tripo 机械骷髅', seraph: '采样 Tripo 机械神翼', orbit: '采样 Tripo 轨道反应堆' };
  onProgress?.(0.84, labels[kind]);
  const gltf = await new GLTFLoader().loadAsync(`./models/leoeatle-${kind}.glb`);
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const samplers = [];
  let totalArea = 0;
  root.traverse(object => {
    if (!object.isMesh || !object.geometry.attributes.normal) return;
    const area = triangleAreas(object.geometry);
    if (!area) return;
    const sampler = new MeshSurfaceSampler(object).setRandomGenerator(random).build();
    samplers.push({ object, sampler, area });
    totalArea += area;
  });
  if (!samplers.length) throw new Error(`${kind} Tripo 模型没有可采样的网格`);

  const raw = [];
  const normals = [];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let emitted = 0;
  for (let m = 0; m < samplers.length; m += 1) {
    const { object, sampler, area } = samplers[m];
    const amount = m === samplers.length - 1
      ? count - emitted
      : Math.min(count - emitted, Math.round((area / totalArea) * count));
    for (let i = 0; i < amount; i += 1) {
      sampler.sample(point, normal);
      point.applyMatrix4(object.matrixWorld);
      normal.transformDirection(object.matrixWorld);
      raw.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    }
    emitted += amount;
  }

  const box = new THREE.Box3();
  for (let i = 0; i < raw.length; i += 3) box.expandByPoint(point.set(raw[i], raw[i + 1], raw[i + 2]));
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const width = kind === 'seraph' ? 8.5 : 6.8;
  const scale = Math.min(6.45 / Math.max(size.y, 0.001), width / Math.max(size.x, 0.001));
  const positions = new Float32Array(count * 3);
  const normalArray = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const j = i * 3;
    positions[j] = (raw[j] - center.x) * scale;
    positions[j + 1] = (raw[j + 1] - box.min.y) * scale + 0.22;
    positions[j + 2] = (raw[j + 2] - center.z) * scale;
    normalArray[j] = normals[j];
    normalArray[j + 1] = normals[j + 1];
    normalArray[j + 2] = normals[j + 2];
  }
  return { positions, normals: normalArray };
}

async function sampleWordmark(count, random, onProgress) {
  onProgress?.(0.68, '铸造 LEOEATLE 字形');
  const font = await new FontLoader().loadAsync('./leoeatle-display.typeface.json');
  const geometry = new TextGeometry('LEOEATLE', {
    font,
    size: 1,
    depth: 0.18,
    curveSegments: 5,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(9.8 / size.x, 2.25 / size.y);
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).setRandomGenerator(random).build();
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    sampler.sample(point, normal);
    const j = i * 3;
    positions[j] = (point.x - center.x) * scale;
    positions[j + 1] = (point.y - center.y) * scale + 3.25;
    positions[j + 2] = (point.z - center.z) * scale;
    normal.toArray(normals, j);
  }
  geometry.dispose();
  onProgress?.(0.83, '校准粒子轨道');
  return { positions, normals };
}

const vertexShader = /* glsl */`
  attribute vec3 aText;
  attribute vec3 aTextNormal;
  attribute vec3 aSkull;
  attribute vec3 aSkullNormal;
  attribute vec3 aSeraph;
  attribute vec3 aSeraphNormal;
  attribute vec3 aOrbit;
  attribute vec3 aOrbitNormal;
  attribute vec3 aNormal;
  attribute float aSeed;
  uniform float uTime;
  uniform float uBass;
  uniform float uHigh;
  uniform float uKick;
  uniform float uSnare;
  uniform float uPointSize;
  uniform float uPixelRatio;
  uniform vec3 uWeights;
  uniform vec3 uExtraWeights;
  uniform vec4 uExpansionWeights;
  varying vec3 vNormal;
  varying float vSeed;
  varying float vLight;
  varying float vMode;

  mat2 rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
  }
  float hash(float n) { return fract(sin(n) * 43758.5453123); }
  float stagger(float weight, float seed) {
    float value = clamp(weight * 1.55 - seed * 0.55, 0.0, 1.0);
    return value * value * (3.0 - 2.0 * value);
  }
  void crownShape(out vec3 p, out vec3 n) {
    float angle = hash(position.x * 17.13 + position.z * 8.71) * 6.2831853;
    float level = hash(position.y * 11.73 + position.x * 4.17);
    float grain = hash(position.z * 23.17 + position.y * 7.31);
    float spike = pow(max(0.0, cos(angle * 6.0)), 14.0);
    float radius = 1.85 + level * 0.48 + (grain - 0.5) * 0.14 + uBass * 0.12;
    float height = 1.65 + level * 1.15 + spike * (1.2 + level * 1.55 + uKick * 0.35);
    p = vec3(cos(angle) * radius, height, sin(angle) * radius * 0.72);
    n = normalize(vec3(cos(angle), 0.22 + spike * 0.4, sin(angle)));
  }
  void bloomShape(out vec3 p, out vec3 n) {
    float petal = floor(hash(position.x * 13.7 + position.z * 5.3) * 12.0);
    float along = hash(position.y * 15.1 + position.x * 3.7);
    float across = (hash(position.z * 19.7 + position.y * 2.9) - 0.5) * 2.0;
    float angle = petal / 12.0 * 6.2831853;
    float width = sin(along * 3.1415926) * 0.82;
    float radial = (0.55 + along * 3.15) * (0.9 + uBass * 0.18);
    float side = across * width;
    p = vec3(cos(angle) * radial - sin(angle) * side,
      3.25 + sin(angle) * radial + cos(angle) * side,
      sin(along * 3.1415926) * 0.72 + abs(across) * 0.12 + uKick * along * 0.4);
    n = normalize(vec3(cos(angle) * across * 0.3, sin(angle) * across * 0.3, 1.0));
  }
  void monolithShape(out vec3 p, out vec3 n) {
    float face = floor(hash(position.x * 18.1 + position.z * 3.9) * 4.0);
    float slab = floor(hash(position.y * 7.9 + position.x * 5.1) * 7.0);
    float u = hash(position.z * 14.3 + position.y * 4.7) - 0.5;
    float v = hash(position.x * 22.3 + position.z * 6.7);
    float width = 2.15 + sin(slab * 2.1) * 0.16;
    float depth = 1.12 + cos(slab * 1.7) * 0.1;
    p = vec3((slab - 3.0) * 0.065, 0.38 + slab * 0.86 + v * 0.74, 0.0);
    if (face < 1.0) { p.x += width; p.z = u * depth * 2.0; n = vec3(1.0, 0.0, 0.0); }
    else if (face < 2.0) { p.x -= width; p.z = u * depth * 2.0; n = vec3(-1.0, 0.0, 0.0); }
    else if (face < 3.0) { p.x += u * width * 2.0; p.z = depth; n = vec3(0.0, 0.0, 1.0); }
    else { p.x += u * width * 2.0; p.z = -depth; n = vec3(0.0, 0.0, -1.0); }
    p += n * (uBass * 0.055 + uKick * 0.08);
  }
  void eclipseShape(out vec3 p, out vec3 n) {
    float angle = hash(position.x * 16.9 + position.z * 4.3) * 6.2831853;
    float radial = hash(position.y * 12.7 + position.x * 6.1);
    float depth = hash(position.z * 21.1 + position.y * 3.3) - 0.5;
    float corona = sin(angle * 13.0 + uTime * 0.7) * 0.045 * uHigh;
    float radius = 2.05 + pow(radial, 2.4) * 1.45 + corona + uBass * 0.1;
    p = vec3(cos(angle) * radius, 3.35 + sin(angle) * radius,
      depth * (0.16 + radial * 0.4) + sin(angle * 5.0) * 0.06);
    n = normalize(vec3(cos(angle) * radial * 0.28, sin(angle) * radial * 0.28, 1.0));
  }

  void main() {
    vec3 entity = position;
    float breath = sin(uTime * 1.4 + position.y * 0.75) * 0.027;
    entity += aNormal * (breath + uBass * 0.10 + uKick * (0.10 + aSeed * 0.19));
    entity.xz = rot(sin(uTime * 0.24) * 0.09) * entity.xz;

    float angle = atan(position.z, position.x);
    float radius = length(position.xz);
    float spin = angle + uTime * (0.78 + aSeed * 0.32) + position.y * 0.62;
    float spiral = sin(position.y * 2.4 + angle * 3.0 - uTime * 2.8) * 0.24;
    float expanded = 0.85 + radius * 0.68 + (6.6 - position.y) * 0.11 + spiral + uBass * 0.72 + aSeed * 0.3 + uSnare * 0.48;
    vec3 vortex = vec3(cos(spin) * expanded, position.y * 0.76 + 0.72, sin(spin) * expanded);
    vortex.y += sin(spin * 2.0 + uTime * 1.7) * 0.34;
    vortex += aNormal * uKick * (0.2 + aSeed * 0.75);

    vec3 word = aText;
    float slice = floor(aText.y * 12.0 + uTime * 3.0);
    word.x += (hash(slice) - 0.5) * uHigh * uSnare * 0.34;
    word += aTextNormal * (sin(uTime * 2.0 + aSeed * 18.0) * 0.018 + uBass * 0.06);

    vec3 skull = aSkull;
    float jaw = 1.0 - smoothstep(0.7, 2.6, aSkull.y);
    skull.y -= jaw * uKick * 0.34;
    skull += aSkullNormal * (breath + uBass * 0.13 + uKick * (0.06 + aSeed * 0.12));
    skull.x += (hash(floor(aSkull.y * 10.0 + uTime * 2.0)) - 0.5) * uHigh * uSnare * 0.12;

    vec3 seraph = aSeraph;
    float wing = smoothstep(0.8, 3.4, abs(aSeraph.x));
    seraph.z += wing * sin(uTime * 1.8 + abs(aSeraph.x) * 0.5) * (0.16 + uBass * 0.24);
    seraph.x *= 1.0 + wing * uSnare * 0.055;
    seraph += aSeraphNormal * (breath + uKick * 0.12);

    vec3 orbit = aOrbit;
    float orbitRadius = length(aOrbit.xz);
    float ring = smoothstep(0.8, 1.8, orbitRadius);
    orbit += normalize(aOrbit + vec3(0.001)) * (uBass * 0.12 + uKick * 0.16);
    orbit.y += sin(uTime * 2.0 + aSeed * 12.0) * ring * 0.035;

    vec3 crown, crownNormal, bloom, bloomNormal, monolith, monolithNormal, eclipse, eclipseNormal;
    crownShape(crown, crownNormal);
    bloomShape(bloom, bloomNormal);
    monolithShape(monolith, monolithNormal);
    eclipseShape(eclipse, eclipseNormal);

    float wEntity = max(uWeights.x, 0.000001);
    float wVortex = smoothstep(0.0, 0.85, uWeights.y * 1.25 - aSeed * 0.22);
    float wWord = stagger(uWeights.z, aSeed);
    float wSkull = stagger(uExtraWeights.x, aSeed);
    float wSeraph = stagger(uExtraWeights.y, aSeed);
    float wOrbit = stagger(uExtraWeights.z, aSeed);
    float wCrown = stagger(uExpansionWeights.x, aSeed);
    float wBloom = stagger(uExpansionWeights.y, aSeed);
    float wMonolith = stagger(uExpansionWeights.z, aSeed);
    float wEclipse = stagger(uExpansionWeights.w, aSeed);
    float total = wEntity + wVortex + wWord + wSkull + wSeraph + wOrbit + wCrown + wBloom + wMonolith + wEclipse;
    vec3 formed = (entity * wEntity + vortex * wVortex + word * wWord + skull * wSkull + seraph * wSeraph + orbit * wOrbit
      + crown * wCrown + bloom * wBloom + monolith * wMonolith + eclipse * wEclipse) / total;
    vec3 formedNormal = (aNormal * (wEntity + wVortex) + aTextNormal * wWord + aSkullNormal * wSkull + aSeraphNormal * wSeraph + aOrbitNormal * wOrbit
      + crownNormal * wCrown + bloomNormal * wBloom + monolithNormal * wMonolith + eclipseNormal * wEclipse) / total;

    vec4 mvPosition = modelViewMatrix * vec4(formed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float perspective = clamp(15.0 / -mvPosition.z, 0.45, 1.65);
    float sparkle = 0.78 + 0.35 * sin(uTime * (1.0 + aSeed * 3.0) + aSeed * 91.0);
    gl_PointSize = uPointSize * uPixelRatio * perspective * sparkle * (0.8 + aSeed * 0.48 + uKick * 0.16);
    vNormal = normalize(normalMatrix * formedNormal);
    vSeed = aSeed;
    vMode = uWeights.y + uWeights.z * 2.0 + uExtraWeights.x * 3.0 + uExtraWeights.y * 4.0 + uExtraWeights.z * 5.0
      + dot(uExpansionWeights, vec4(7.0, 8.0, 9.0, 10.0));
    vLight = 0.72 + uBass * 0.25 + uHigh * 0.24;
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uTime;
  uniform float uHigh;
  varying vec3 vNormal;
  varying float vSeed;
  varying float vLight;
  varying float vMode;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float disc = smoothstep(0.5, 0.17, d);
    vec3 lightDir = normalize(vec3(-0.4, 0.8, 0.65));
    float diffuse = max(0.0, dot(normalize(vNormal), lightDir));
    float rim = pow(1.0 - abs(vNormal.z), 2.0);
    float flicker = 0.88 + 0.12 * sin(uTime * 4.0 + vSeed * 700.0);
    float shade = (0.42 + diffuse * 0.72 + rim * 0.18) * vLight * flicker;
    vec3 color = mix(uColorA, uColorB, clamp(vNormal.y * 0.35 + vSeed * 0.45 + uHigh * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(color * shade, disc * (0.64 + vSeed * 0.32));
  }
`;

export async function createParticleFigure({ count = 70000, reference = false, onProgress, onModeProgress } = {}) {
  const random = seededRandom();
  const robot = await sampleRobot(count, random, onProgress);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) seeds[i] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(robot.positions, 3));
  geometry.setAttribute('aNormal', new THREE.BufferAttribute(robot.normals, 3));
  const slots = {
    wordmark: ['aText', 'aTextNormal'],
    skull: ['aSkull', 'aSkullNormal'],
    seraph: ['aSeraph', 'aSeraphNormal'],
    orbit: ['aOrbit', 'aOrbitNormal'],
  };
  for (const [positionName, normalName] of Object.values(slots)) {
    geometry.setAttribute(positionName, new THREE.BufferAttribute(robot.positions, 3));
    geometry.setAttribute(normalName, new THREE.BufferAttribute(robot.normals, 3));
  }
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius = 12;

  const loaded = new Set(['entity', 'vortex', 'crown', 'bloom', 'monolith', 'eclipse']);
  const pending = new Map();
  const seedsByMode = { skull: 9101, seraph: 9202, orbit: 9303 };
  function ensureMode(mode) {
    if (reference || loaded.has(mode)) return Promise.resolve();
    if (pending.has(mode)) return pending.get(mode);
    const slot = slots[mode];
    if (!slot) return Promise.reject(new Error(`未知粒子模式：${mode}`));
    onModeProgress?.(mode, 0.02, `载入 ${mode.toUpperCase()} 粒子资源`);
    const promise = (async () => {
      const progress = (value, label) => onModeProgress?.(mode, value, label);
      const sampled = mode === 'wordmark'
        ? await sampleWordmark(count, seededRandom(9001), progress)
        : await sampleTripoModel(mode, count, seededRandom(seedsByMode[mode]), progress);
      geometry.setAttribute(slot[0], new THREE.BufferAttribute(sampled.positions, 3));
      geometry.setAttribute(slot[1], new THREE.BufferAttribute(sampled.normals, 3));
      loaded.add(mode);
      pending.delete(mode);
      onModeProgress?.(mode, 1, `${mode.toUpperCase()} 已就绪`);
    })().catch(error => {
      pending.delete(mode);
      throw error;
    });
    pending.set(mode, promise);
    return promise;
  }

  const uniforms = {
    uTime: { value: 0 },
    uBass: { value: 0.08 },
    uHigh: { value: 0.03 },
    uKick: { value: 0 },
    uSnare: { value: 0 },
    uPointSize: { value: 1.55 },
    uPixelRatio: { value: Math.min(devicePixelRatio, 1.75) },
    uWeights: { value: new THREE.Vector3(1, 0, 0) },
    uExtraWeights: { value: new THREE.Vector3(0, 0, 0) },
    uExpansionWeights: { value: new THREE.Vector4(0, 0, 0, 0) },
    uColorA: { value: new THREE.Color(0x9eb9d1) },
    uColorB: { value: new THREE.Color(0xf1f5f4) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const weights = new THREE.Vector3(1, 0, 0);
  const target = new THREE.Vector3(1, 0, 0);
  const extraWeights = new THREE.Vector3(0, 0, 0);
  const extraTarget = new THREE.Vector3(0, 0, 0);
  const expansionWeights = new THREE.Vector4(0, 0, 0, 0);
  const expansionTarget = new THREE.Vector4(0, 0, 0, 0);
  let requestedMode = 'entity';
  let rotation = 0;

  return {
    points,
    count,
    loadedModes: loaded,
    async setMode(mode) {
      requestedMode = mode;
      await ensureMode(mode);
      if (requestedMode !== mode) return;
      target.set(mode === 'entity' ? 1 : 0, mode === 'vortex' ? 1 : 0, mode === 'wordmark' ? 1 : 0);
      extraTarget.set(mode === 'skull' ? 1 : 0, mode === 'seraph' ? 1 : 0, mode === 'orbit' ? 1 : 0);
      expansionTarget.set(mode === 'crown' ? 1 : 0, mode === 'bloom' ? 1 : 0,
        mode === 'monolith' ? 1 : 0, mode === 'eclipse' ? 1 : 0);
    },
    prefetch(mode) {
      return ensureMode(mode).catch(error => {
        console.warn(`Unable to prefetch ${mode}`, error);
      });
    },
    setPalette(mode) {
      if (reference) return;
      const palettes = {
        entity: [0x9eb9d1, 0xf1f5f4],
        vortex: [0x6a7cff, 0xe5c6ff],
        wordmark: [0xb0e8f5, 0xffffff],
        skull: [0xff8f6b, 0xffe2ba],
        seraph: [0x8ee7ff, 0xfff1c7],
        orbit: [0x63ffc8, 0xc3fff2],
        crown: [0xd4ae66, 0xffefc2],
        bloom: [0xe68ba7, 0xffd6e2],
        monolith: [0x9a9b96, 0xe2ddd2],
        eclipse: [0xe77450, 0xffd19a],
      };
      const [colorA, colorB] = palettes[mode] || palettes.entity;
      uniforms.uColorA.value.set(colorA);
      uniforms.uColorB.value.set(colorB);
    },
    update(time, audio, dt) {
      const smoothing = 1 - Math.exp(-dt * 3.6);
      weights.lerp(target, smoothing);
      extraWeights.lerp(extraTarget, smoothing);
      expansionWeights.lerp(expansionTarget, smoothing);
      uniforms.uWeights.value.copy(weights);
      uniforms.uExtraWeights.value.copy(extraWeights);
      uniforms.uExpansionWeights.value.copy(expansionWeights);
      uniforms.uTime.value = time;
      uniforms.uBass.value = audio.bass ?? 0.08;
      uniforms.uHigh.value = audio.high ?? 0.03;
      uniforms.uKick.value = audio.kick ?? 0;
      uniforms.uSnare.value = audio.snare ?? 0;
      const desiredRotation = (weights.z + extraWeights.y + expansionWeights.y + expansionWeights.w > 0.5
        ? 0.34
        : time * (0.055 + weights.y * 0.12 + extraWeights.z * 0.025 + expansionWeights.z * 0.025))
        + extraWeights.y * 1.23
        + extraWeights.z * (Math.PI / 2 - uniforms.uSnare.value * 0.22);
      rotation += (desiredRotation - rotation) * (1 - Math.exp(-dt * 2.8));
      points.rotation.y = rotation;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
