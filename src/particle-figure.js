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

function triangleAreas(geometry) {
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
    float orbitTurn = uTime * 0.08 - uHigh * 0.32;
    orbit.xz = rot(orbitTurn * ring) * orbit.xz;
    orbit += normalize(aOrbit + vec3(0.001)) * (uBass * 0.12 + uKick * 0.16);
    orbit.y += sin(uTime * 2.0 + aSeed * 12.0) * ring * 0.035;

    float wEntity = max(uWeights.x, 0.000001);
    float wVortex = smoothstep(0.0, 0.85, uWeights.y * 1.25 - aSeed * 0.22);
    float wWord = stagger(uWeights.z, aSeed);
    float wSkull = stagger(uExtraWeights.x, aSeed);
    float wSeraph = stagger(uExtraWeights.y, aSeed);
    float wOrbit = stagger(uExtraWeights.z, aSeed);
    float total = wEntity + wVortex + wWord + wSkull + wSeraph + wOrbit;
    vec3 formed = (entity * wEntity + vortex * wVortex + word * wWord + skull * wSkull + seraph * wSeraph + orbit * wOrbit) / total;
    vec3 formedNormal = (aNormal * (wEntity + wVortex) + aTextNormal * wWord + aSkullNormal * wSkull + aSeraphNormal * wSeraph + aOrbitNormal * wOrbit) / total;

    vec4 mvPosition = modelViewMatrix * vec4(formed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float perspective = clamp(15.0 / -mvPosition.z, 0.45, 1.65);
    float sparkle = 0.78 + 0.35 * sin(uTime * (1.0 + aSeed * 3.0) + aSeed * 91.0);
    gl_PointSize = uPointSize * uPixelRatio * perspective * sparkle * (0.8 + aSeed * 0.48 + uKick * 0.16);
    vNormal = normalize(normalMatrix * formedNormal);
    vSeed = aSeed;
    vMode = uWeights.y + uWeights.z * 2.0 + uExtraWeights.x * 3.0 + uExtraWeights.y * 4.0 + uExtraWeights.z * 5.0;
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

export async function createParticleFigure({ count = 70000, reference = false, onProgress } = {}) {
  const random = seededRandom();
  const robot = await sampleRobot(count, random, onProgress);
  const text = reference ? robot : await sampleWordmark(count, random, onProgress);
  const [skull, seraph, orbit] = reference
    ? [robot, robot, robot]
    : await Promise.all([
      sampleTripoModel('skull', count, seededRandom(9101), onProgress),
      sampleTripoModel('seraph', count, seededRandom(9202), onProgress),
      sampleTripoModel('orbit', count, seededRandom(9303), onProgress),
    ]);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) seeds[i] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(robot.positions, 3));
  geometry.setAttribute('aText', new THREE.BufferAttribute(text.positions, 3));
  geometry.setAttribute('aTextNormal', new THREE.BufferAttribute(text.normals, 3));
  geometry.setAttribute('aSkull', new THREE.BufferAttribute(skull.positions, 3));
  geometry.setAttribute('aSkullNormal', new THREE.BufferAttribute(skull.normals, 3));
  geometry.setAttribute('aSeraph', new THREE.BufferAttribute(seraph.positions, 3));
  geometry.setAttribute('aSeraphNormal', new THREE.BufferAttribute(seraph.normals, 3));
  geometry.setAttribute('aOrbit', new THREE.BufferAttribute(orbit.positions, 3));
  geometry.setAttribute('aOrbitNormal', new THREE.BufferAttribute(orbit.normals, 3));
  geometry.setAttribute('aNormal', new THREE.BufferAttribute(robot.normals, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius = 12;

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
  let rotation = 0;

  return {
    points,
    count,
    setMode(mode) {
      target.set(mode === 'entity' ? 1 : 0, mode === 'vortex' ? 1 : 0, mode === 'wordmark' ? 1 : 0);
      extraTarget.set(mode === 'skull' ? 1 : 0, mode === 'seraph' ? 1 : 0, mode === 'orbit' ? 1 : 0);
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
      };
      const [colorA, colorB] = palettes[mode] || palettes.entity;
      uniforms.uColorA.value.set(colorA);
      uniforms.uColorB.value.set(colorB);
    },
    update(time, audio, dt) {
      const smoothing = 1 - Math.exp(-dt * 3.6);
      weights.lerp(target, smoothing);
      extraWeights.lerp(extraTarget, smoothing);
      uniforms.uWeights.value.copy(weights);
      uniforms.uExtraWeights.value.copy(extraWeights);
      uniforms.uTime.value = time;
      uniforms.uBass.value = audio.bass ?? 0.08;
      uniforms.uHigh.value = audio.high ?? 0.03;
      uniforms.uKick.value = audio.kick ?? 0;
      uniforms.uSnare.value = audio.snare ?? 0;
      const desiredRotation = (weights.z + extraWeights.y > 0.5
        ? 0.34
        : time * (0.055 + weights.y * 0.12 + extraWeights.z * 0.1))
        + extraWeights.y * 1.23
        + extraWeights.z * Math.PI / 2;
      rotation += (desiredRotation - rotation) * (1 - Math.exp(-dt * 2.8));
      points.rotation.y = rotation;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
