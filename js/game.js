import { CONFIG } from './config.js';
import { AudioEngine } from './audio.js';
import { InputController } from './input.js';
import { Gyroscope } from './gyroscope.js';
import { loadHighScore, randRange, saveHighScore } from './utils.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new AudioEngine();
    this.input = new InputController(canvas);
    this.gyro = new Gyroscope();

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;

    this.state = 'start';
    this.time = 0;
    this.score = 0;
    this.highScore = loadHighScore(CONFIG.STORAGE_KEY);
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.stability = CONFIG.MAX_STABILITY;
    this.overdrive = 0;
    this.overdriveTimer = 0;

    this.stars = this._createStars(80);
    this._rafId = null;
    this._lastTime = 0;
    this._accumulator = 0;

    this._onResize = this.resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _createStars(count) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        size: randRange(0.8, 2.2),
        alpha: randRange(0.15, 0.65),
        speed: randRange(0.4, 1.4),
      });
    }
    return stars;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  startLoop() {
    if (this._rafId !== null) return;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  stopLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  startGame() {
    this.audio.unlock();
    this.resetRun();
    this.state = 'playing';
  }

  resetRun() {
    this.gyro.reset();
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.stability = CONFIG.MAX_STABILITY;
    this.overdrive = 0;
    this.overdriveTimer = 0;
  }

  pauseGame() {
    if (this.state === 'playing') {
      this.state = 'paused';
    }
  }

  resumeGame() {
    if (this.state === 'paused') {
      this.state = 'playing';
    }
  }

  triggerGameOver() {
    this.state = 'gameover';
    if (this.score > this.highScore) {
      this.highScore = this.score;
      saveHighScore(CONFIG.STORAGE_KEY, this.highScore);
    }
    this.audio.playGameOver();
  }

  _loop(now) {
    const rawDt = Math.min((now - this._lastTime) / 1000, CONFIG.MAX_FRAME_DT);
    this._lastTime = now;

    if (this.input.consumeMute()) {
      this.audio.toggleMute();
    }
    if (this.input.consumePause()) {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    }

    if (this.state === 'playing') {
      this._accumulator += rawDt;
      while (this._accumulator >= CONFIG.FIXED_DT) {
        this.update(CONFIG.FIXED_DT);
        this._accumulator -= CONFIG.FIXED_DT;
      }
    } else {
      this.time += rawDt;
    }

    this.render();
    this._rafId = requestAnimationFrame(this._loop);
  }

  update(dt) {
    this.time += dt;
    this.gyro.update(dt, this.input, this.cx, this.cy);

    if (this.input.consumePulse()) {
      if (this.gyro.triggerPulse()) {
        this.audio.playPulse();
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this._renderBackground(ctx);
    this._renderCore(ctx);
    this.gyro.draw(ctx, this.cx, this.cy, {
      overdriveActive: this.overdriveTimer > 0,
      time: this.time,
    });
  }

  _renderBackground(ctx) {
    const grad = ctx.createRadialGradient(
      this.cx,
      this.cy,
      20,
      this.cx,
      this.cy,
      Math.max(this.width, this.height) * 0.7
    );
    grad.addColorStop(0, '#0c1933');
    grad.addColorStop(0.65, '#060c1a');
    grad.addColorStop(1, CONFIG.COLORS.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Reactor containment rings & radial reticle
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.strokeStyle = 'rgba(34, 243, 255, 0.05)';
    ctx.lineWidth = 1;
    const maxR = Math.hypot(this.cx, this.cy);
    for (let r = 180; r < maxR; r += 110) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (CONFIG.GIMBAL_OUTER_RADIUS + 20), Math.sin(a) * (CONFIG.GIMBAL_OUTER_RADIUS + 20));
      ctx.lineTo(Math.cos(a) * maxR, Math.sin(a) * maxR);
      ctx.stroke();
    }
    ctx.restore();

    for (const s of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * s.speed + s.x * 12);
      ctx.fillStyle = `rgba(180, 225, 255, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x * this.width, s.y * this.height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _renderCore(ctx) {
    ctx.save();
    ctx.translate(this.cx, this.cy);
    const stabilityRatio = Math.max(0, this.stability / CONFIG.MAX_STABILITY);
    const coreColor =
      this.overdriveTimer > 0
        ? CONFIG.COLORS.amber
        : stabilityRatio > 0.35
          ? CONFIG.COLORS.cyan
          : CONFIG.COLORS.crimson;

    const pulse = 1 + Math.sin(this.time * (stabilityRatio < 0.35 ? 10 : 4)) * 0.07;
    const r = CONFIG.CORE_RADIUS * pulse;
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.6);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.35, coreColor);
    coreGrad.addColorStop(1, 'rgba(34, 243, 255, 0)');

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, CONFIG.CORE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
