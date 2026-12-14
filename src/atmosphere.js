import * as THREE from 'three';
import { seededRandom } from './particle-figure.js';

export function createAtmosphere(scene) {
  const random = seededRandom(1097);
  const count = 520;
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const j = i * 6;
    const x = (random() - 0.5) * 18;
    const y = random() * 10;
    const z = (random() - 0.5) * 16;
    const length = 0.06 + random() * 0.18;
    positions.set([x, y, z, x - 0.012, y + length, z], j);
    speeds[i] = 0.5 + random() * 1.1;
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rain = new THREE.LineSegments(
    rainGeometry,
    new THREE.LineBasicMaterial({ color: 0xa9bbc4, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  scene.add(rain);

  const mistUniforms = { uTime: { value: 0 }, uOpacity: { value: 0.17 } };
  const mist = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    new THREE.ShaderMaterial({
      uniforms: mistUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float f = 0.0;
          f += noise(p) * 0.5; p *= 2.03;
          f += noise(p) * 0.25; p *= 2.01;
          f += noise(p) * 0.125;
          return f;
        }
        void main() {
          vec2 p = vUv * vec2(5.0, 3.0);
          float n = fbm(p + vec2(uTime * 0.035, sin(uTime * 0.04) * 0.2));
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
          edge *= smoothstep(0.0, 0.2, vUv.y) * smoothstep(0.0, 0.2, 1.0 - vUv.y);
          float alpha = smoothstep(0.35, 0.78, n) * edge * uOpacity;
          gl_FragColor = vec4(vec3(0.56, 0.63, 0.66), alpha);
        }
      `,
    }),
  );
  mist.rotation.x = -Math.PI / 2;
  mist.position.set(0, 0.19, 1.2);
  scene.add(mist);

  return {
    update(time, dt) {
      mistUniforms.uTime.value = time;
      for (let i = 0; i < count; i += 1) {
        const j = i * 6;
        const fall = speeds[i] * dt;
        positions[j + 1] -= fall;
        positions[j + 4] -= fall;
        if (positions[j + 1] < 0) {
          const length = positions[j + 4] - positions[j + 1];
          positions[j + 1] = 9.5;
          positions[j + 4] = 9.5 + length;
        }
      }
      rainGeometry.attributes.position.needsUpdate = true;
    },
  };
}
