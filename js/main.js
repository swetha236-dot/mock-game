import { CONFIG } from './config.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game-canvas');
const audio = new AudioEngine();

function initBootstrap() {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = CONFIG.COLORS.bg;
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
}

window.addEventListener('DOMContentLoaded', () => {
  initBootstrap();
  window.__ISOTOPE_AUDIO__ = audio;
});
