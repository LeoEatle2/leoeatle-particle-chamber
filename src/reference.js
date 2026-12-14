import { createWorld } from './world.js';

const $ = selector => document.querySelector(selector);
function progress(value, label) {
  $('#loading-bar').style.width = `${Math.round(value * 100)}%`;
  $('#loading-percent').textContent = `${String(Math.round(value * 100)).padStart(2, '0')}%`;
  $('#loading-label').textContent = label;
}

try {
  await createWorld({
    container: $('#scene'),
    reference: true,
    onProgress: progress,
  });
  setTimeout(() => $('#loading').classList.add('loaded'), 300);
} catch (error) {
  console.error(error);
  window.__SCENE_ERROR__ = error.message;
  $('#loading-label').textContent = '场景初始化失败，请使用支持 WebGL 的浏览器';
  $('#loading-percent').textContent = 'ERROR';
  $('#toast').textContent = error.message;
  $('#toast').classList.add('visible');
}
