import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createParticleFigure } from './particle-figure.js';
import { createAtrium } from './atrium.js';
import { createAtmosphere } from './atmosphere.js';
import { createStages } from './stage.js';

const idleAudio = { bass: 0.08, high: 0.025, kick: 0, snare: 0 };

export async function createWorld({ container, reference = false, getAudio = () => idleAudio, onProgress, onModeProgress }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.35 : 1.65));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  renderer.domElement.setAttribute('aria-label', reference ? '银白粒子机器人与混凝土玻璃中庭' : '随音乐变化的 LEOEATLE 粒子机器人');
  renderer.domElement.setAttribute('role', 'img');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1013);
  scene.fog = new THREE.FogExp2(0x111519, 0.027);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 90);
  const target = new THREE.Vector3(reference ? -0.5 : 0, 3.15, 0);

  function frameCamera() {
    const portrait = innerWidth / innerHeight < 0.82;
    camera.position.set(portrait ? 5.6 : 8.2, portrait ? 5.0 : 5.35, portrait ? 28.5 : 16.4);
    camera.lookAt(target);
  }
  frameCamera();

  const atrium = createAtrium(scene, renderer, { reference });
  const atmosphere = createAtmosphere(scene);
  const stage = reference ? null : createStages(scene);
  onProgress?.(0.05, reference ? '构筑混凝土中庭与固定场景' : '构筑开放粒子空间');
  const figure = await createParticleFigure({
    count: innerWidth < 700 ? 52000 : 72000,
    reference,
    onProgress,
    onModeProgress,
  });
  if (reference) figure.points.position.x = -1.35;
  scene.add(figure.points);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.38, 0.58, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let mode = 'entity';
  let requestedMode = 'entity';
  let elapsed = 0;
  let paused = false;
  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsStarted = lastTime;
  let fps = 0;
  let firstFrame = true;

  function render(now) {
    renderer.info.reset();
    const dt = Math.min((now - lastTime) / 1000, 0.05) || 1 / 60;
    lastTime = now;
    if (!paused) elapsed += dt;
    const audio = getAudio() || idleAudio;
    figure.update(elapsed, audio, paused ? 0 : dt);
    atrium.update(elapsed, audio, mode);
    atmosphere.update(elapsed, paused ? 0 : dt);
    stage?.update(elapsed, audio, mode, dt);
    composer.render();
    fpsFrames += 1;
    if (now - fpsStarted > 1000) {
      fps = Math.round((fpsFrames * 1000) / (now - fpsStarted));
      fpsFrames = 0;
      fpsStarted = now;
    }
    window.__VJ_METRICS__ = {
      fps,
      particles: figure.count,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      mode,
      elapsed: Number(elapsed.toFixed(2)),
    };
    if (firstFrame) {
      firstFrame = false;
      window.__SCENE_READY__ = true;
      onProgress?.(1, '粒子舱已就绪');
    }
  }
  renderer.setAnimationLoop(render);

  function resize() {
    const width = innerWidth;
    const height = innerHeight;
    camera.aspect = width / height;
    frameCamera();
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    composer.setSize(width, height);
    atrium.resize(width, height);
  }
  addEventListener('resize', resize);

  window.__seek = time => {
    paused = true;
    elapsed = Math.max(0, Number(time) || 0);
    lastTime = performance.now();
  };
  window.__play = () => {
    paused = false;
    lastTime = performance.now();
  };

  return {
    async setMode(nextMode) {
      requestedMode = nextMode;
      stage?.setMode(nextMode);
      await figure.setMode(nextMode);
      if (requestedMode !== nextMode) return;
      mode = nextMode;
      figure.setPalette(nextMode);
    },
    prefetch: nextMode => figure.prefetch(nextMode),
    getMetrics: () => window.__VJ_METRICS__,
    renderer,
    scene,
    camera,
  };
}
