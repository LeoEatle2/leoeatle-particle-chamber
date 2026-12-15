import { createWorld } from './world.js';
import { ReactiveAudio } from './audio.js';

const $ = selector => document.querySelector(selector);
const loading = $('#loading');
const toast = $('#toast');
let toastTimer;
function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3600);
}
function progress(value, label) {
  $('#loading-bar').style.width = `${Math.round(value * 100)}%`;
  $('#loading-percent').textContent = `${String(Math.round(value * 100)).padStart(2, '0')}%`;
  $('#loading-label').textContent = label;
}

const audio = new ReactiveAudio(message => {
  $('#input-status').textContent = message.toUpperCase();
});
audio.registerWallpaperListener();
window.__VJ_AUDIO__ = audio.values;

const modes = {
  entity: {
    index: '01', title: 'ENTITY', kicker: '01 / FORM & FREQUENCY',
    description: '远景维护舱以低密度粒子轮廓呈现，低频驱动主体躯壳呼吸与粒子爆散。',
  },
  vortex: {
    index: '02', title: 'VORTEX', kicker: '02 / CONTROLLED CHAOS',
    description: '远景加速环化作微亮粒子轮廓，军鼓推动主体涡流向外爆散。',
  },
  wordmark: {
    index: '03', title: 'WORDMARK', kicker: '03 / SIGNAL INTO SIGN',
    description: '粒子字标置于远景 DJ 舞台轮廓前，Snare 与高频切割字形边缘。',
  },
  skull: {
    index: '04', title: 'SKULL', kicker: '04 / BASS RITUAL',
    description: '远景祭坛门拱以微光粒子衬托机械骷髅，低频呼吸，Kick 咬合下颌。',
  },
  seraph: {
    index: '05', title: 'SERAPH', kicker: '05 / WINGS OF SIGNAL',
    description: '远景翼形神殿以疏朗粒子呼应主体，Snare 驱动机械神像翼展。',
  },
  orbit: {
    index: '06', title: 'ORBIT', kicker: '06 / GRAVITY ENGINE',
    description: '主体慢速刚性旋转，Snare 驱动短促回摆；远景机械舱体仅保留微弱粒子轮廓。',
  },
  crown: {
    index: '07', title: 'CROWN', kicker: '07 / SIGNAL DOMINION',
    description: '粒子冠座随低频扩张，Kick 拉高尖顶；远景多重王冠门拱构成仪式殿堂。',
  },
  bloom: {
    index: '08', title: 'BLOOM', kicker: '08 / ORGANIC MACHINE',
    description: '十二瓣机械花随呼吸开合，重拍推动花瓣向外舒展，远景花冠同步微亮。',
  },
  monolith: {
    index: '09', title: 'MONOLITH', kicker: '09 / BRUTAL SIGNAL',
    description: '七段粒子巨石碑受到低频冲击，远景高耸碑林与悬浮横梁构成粗粝空间。',
  },
  eclipse: {
    index: '10', title: 'ECLIPSE', kicker: '10 / TOTAL FREQUENCY',
    description: '日蚀粒子冕环随音频涨落，高频扰动日冕，远景同心巨环包围主体。',
  },
};
let world;
let currentMode = 'entity';
let modeRequest = 0;
let prefetchTimer;
const modeOrder = Object.keys(modes);
const downloadableModes = new Set(['wordmark', 'skull', 'seraph', 'orbit']);
function schedulePrefetch(mode) {
  clearTimeout(prefetchTimer);
  prefetchTimer = setTimeout(() => {
    const start = modeOrder.indexOf(mode);
    for (let offset = 1; offset <= modeOrder.length; offset += 1) {
      const candidate = modeOrder[(start + offset) % modeOrder.length];
      if (downloadableModes.has(candidate)) {
        world?.prefetch(candidate);
        break;
      }
    }
  }, 2200);
}
async function setMode(mode) {
  if (!modes[mode]) return;
  const request = ++modeRequest;
  currentMode = mode;
  document.body.dataset.mode = mode;
  document.querySelectorAll('.mode-button').forEach(button => {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('#mode-kicker').textContent = modes[mode].kicker;
  $('#mode-title').textContent = modes[mode].title;
  $('#mode-description').textContent = modes[mode].description;
  const button = document.querySelector(`.mode-button[data-mode="${mode}"]`);
  if (!world) return;
  button?.classList.add('loading');
  button?.setAttribute('aria-busy', 'true');
  try {
    await world.setMode(mode);
    if (request === modeRequest) schedulePrefetch(mode);
  } catch (error) {
    console.error(`Unable to load ${mode}`, error);
    if (request === modeRequest) notify(`${modes[mode].title} 加载失败，请重试`);
  } finally {
    button?.classList.remove('loading');
    button?.removeAttribute('aria-busy');
  }
}
window.__setMode = setMode;
document.querySelectorAll('.mode-button').forEach(button => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});

function syncPlayback() {
  const playing = audio.isPlaying();
  $('#play-button').classList.toggle('playing', playing);
  $('#play-button').setAttribute('aria-label', playing ? '暂停音频' : '播放音频');
  const name = audio.mode === 'file' ? (audio.fileName || 'LOCAL AUDIO')
    : audio.mode === 'microphone' ? 'LIVE MICROPHONE'
      : audio.mode === 'demo' ? 'LEOEATLE TEST SIGNAL' : 'AMBIENT IDLE';
  $('#track-name').textContent = name.toUpperCase();
}

async function togglePlayback() {
  try {
    if (audio.mode === 'microphone') {
      audio.stopBrowserInputs();
      audio.mode = 'idle';
      $('#input-status').textContent = 'IDLE · AMBIENT MOTION';
    } else {
      await audio.togglePlayback();
    }
    syncPlayback();
  } catch (error) {
    notify(error.message || '音频启动失败，请重试');
  }
}
$('#play-button').addEventListener('click', togglePlayback);
$('#file-button').addEventListener('click', () => $('#audio-file').click());
$('#audio-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    audio.fileName = file.name;
    await audio.startFile(file);
    syncPlayback();
  } catch (error) {
    notify(error.message || '无法读取这个音频文件');
  }
});
$('#mic-button').addEventListener('click', async () => {
  try {
    await audio.startMicrophone();
    syncPlayback();
  } catch (error) {
    notify(error.name === 'NotAllowedError' ? '请允许浏览器使用麦克风' : '麦克风暂时不可用');
  }
});
$('#sensitivity').addEventListener('input', event => {
  audio.sensitivity = Number(event.target.value) / 100;
  $('#sensitivity-value').textContent = `${event.target.value}%`;
});
addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement) return;
  if (event.key.toLowerCase() === 'h') document.body.classList.toggle('ui-hidden');
  if (event.key === '1') setMode('entity');
  if (event.key === '2') setMode('vortex');
  if (event.key === '3') setMode('wordmark');
  if (event.key === '4') setMode('skull');
  if (event.key === '5') setMode('seraph');
  if (event.key === '6') setMode('orbit');
  if (event.key === '7') setMode('crown');
  if (event.key === '8') setMode('bloom');
  if (event.key === '9') setMode('monolith');
  if (event.key === '0') setMode('eclipse');
  if (event.code === 'Space') {
    event.preventDefault();
    togglePlayback();
  }
});

const spectrum = $('#spectrum');
const spectrumContext = spectrum.getContext('2d');
function drawSpectrum() {
  const width = spectrum.clientWidth;
  const height = spectrum.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  if (spectrum.width !== Math.round(width * ratio) || spectrum.height !== Math.round(height * ratio)) {
    spectrum.width = Math.round(width * ratio);
    spectrum.height = Math.round(height * ratio);
  }
  spectrumContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  spectrumContext.clearRect(0, 0, width, height);
  const gap = 2;
  const barWidth = Math.max(1, width / audio.spectrum.length - gap);
  for (let i = 0; i < audio.spectrum.length; i += 1) {
    const value = Math.max(0.025, audio.spectrum[i]);
    const h = value * (height - 4);
    const x = i * (barWidth + gap);
    const gradient = spectrumContext.createLinearGradient(0, height, 0, height - h);
    gradient.addColorStop(0, 'rgba(111, 135, 145, 0.35)');
    gradient.addColorStop(1, 'rgba(221, 237, 242, 0.9)');
    spectrumContext.fillStyle = gradient;
    spectrumContext.fillRect(x, height - h, barWidth, h);
  }
}

let previous = performance.now();
let elapsed = 0;
function audioFrame(now) {
  const dt = Math.min((now - previous) / 1000, 0.05) || 1 / 60;
  previous = now;
  elapsed += dt;
  const values = audio.update(dt, elapsed);
  $('#bpm-readout').textContent = values.bpm ? `${Math.round(values.bpm)} BPM` : '— BPM';
  drawSpectrum();
  requestAnimationFrame(audioFrame);
}
requestAnimationFrame(audioFrame);

try {
  world = await createWorld({
    container: $('#scene'),
    getAudio: () => audio.values,
    onProgress: progress,
    onModeProgress(mode, value, label) {
      const button = document.querySelector(`.mode-button[data-mode="${mode}"]`);
      button?.style.setProperty('--load-progress', value);
      if (mode === currentMode) {
        $('#mode-description').textContent = value < 1 ? label : modes[mode].description;
      }
    },
  });
  window.__VJ_WORLD__ = world;
  setMode(currentMode);
  setTimeout(() => loading.classList.add('loaded'), 300);
} catch (error) {
  console.error(error);
  window.__SCENE_ERROR__ = error.message;
  $('#loading-label').textContent = '场景初始化失败，请使用支持 WebGL 的浏览器';
  $('#loading-percent').textContent = 'ERROR';
  notify(error.message || 'WebGL 初始化失败');
}
