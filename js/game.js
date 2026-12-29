import { CONFIG } from './config.js';
import { AudioEngine } from './audio.js';
import { InputController } from './input.js';
import { Gyroscope } from './gyroscope.js';
import { Isotope } from './isotope.js';
import { ParticleTrailSystem } from './particle-trails.js';
import { WaveSpawner } from './spawner.js';
import { VisualEffects } from './visual-effects.js';
import { clamp, loadHighScore, randRange, saveHighScore } from './utils.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new AudioEngine();
    this.input = new InputController(canvas);
    this.gyro = new Gyroscope();
    this.spawner = new WaveSpawner();
    this.particleTrails = new ParticleTrailSystem();
    this.visualEffects = new VisualEffects();
    this.isotopes = [];
    this.tutorialActive = false;
    this.tutorialTarget = null;
    this.level2Active = false;
    this.level2Targets = [];
    this.level2PendingTarget = null;
    this.level2SpawnTimer = 0;
    this.level2TargetDistance = 0;
    this.level2CleanPasses = 0;
    this.pendingLevelAdvance = null;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;

    this.state = 'start';
    this.time = 0;
    this.countdown = CONFIG.RUN_START_TIME;
    this._lastCountdownSecond = Math.ceil(this.countdown);
    this._displayedCountdown = -1;
    this.score = 0;
    this.cleanPasses = 0;
    this.highScore = loadHighScore(CONFIG.STORAGE_KEY);
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.stability = CONFIG.MAX_STABILITY;
    this.overdrive = 0;
    this.overdriveTimer = 0;
    this.feedbackTimer = 0;
    this.damageFlash = 0;

    this.stars = this._createStars(80);
    this._rafId = null;
    this._lastTime = 0;
    this._accumulator = 0;

    this._onResize = this.resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
    this._syncUI();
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
    this.audio.stopMusic();
    this.audio.stopRotation();
    this.resetRun();
    this.state = 'playing';
    this.audio.startMusic();
    this._syncUI();
  }

  resetRun() {
    this.gyro.reset({ tutorialMode: true });
    this.spawner.reset();
    this.particleTrails.reset({ tutorialMode: true });
    this.visualEffects.reset();
    this.tutorialActive = true;
    this.level2Active = false;
    this.level2Targets = [];
    this.level2PendingTarget = null;
    this.level2SpawnTimer = 0;
    this.level2TargetDistance = 0;
    this.level2CleanPasses = 0;
    this.pendingLevelAdvance = null;
    const defaultTargetDistance =
      this.gyro.outerRadius +
      CONFIG.ISOTOPES.stable.radius +
      CONFIG.LEVEL1_TARGET_DISTANCE;
    const targetDistance = Math.min(
      defaultTargetDistance,
      Math.max(
        this.gyro.innerRadius + CONFIG.ISOTOPES.stable.radius + 1,
        this.width * 0.46
      )
    );
    const targetSpeed = Math.min(
      CONFIG.LEVEL1_TARGET_SPEED,
      (targetDistance - this.gyro.innerRadius - CONFIG.ISOTOPES.stable.radius) /
        CONFIG.LEVEL1_TARGET_TIME_TO_GATE
    );
    this.tutorialTarget = new Isotope({
      x: this.cx + targetDistance,
      y: this.cy,
      vx: -targetSpeed,
      vy: 0,
      type: 'stable',
    });
    this.isotopes = [this.tutorialTarget];
    this.countdown = CONFIG.RUN_START_TIME;
    this._lastCountdownSecond = Math.ceil(this.countdown);
    this.score = 0;
    this.cleanPasses = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.stability = CONFIG.MAX_STABILITY;
    this.overdrive = 0;
    this.overdriveTimer = 0;
    this.feedbackTimer = 0;
    this.damageFlash = 0;
    document.getElementById('game-feedback').classList.add('hidden');
    this._displayedCountdown = -1;
  }

  pauseGame() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.pauseMusic();
      this.audio.stopRotation();
      this._syncUI();
    }
  }

  resumeGame() {
    if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.startMusic();
      this._syncUI();
    }
  }

  showInstructions() {
    if (this.state !== 'start') return;
    this.state = 'instructions';
    this._syncUI();
  }

  returnToStartMenu() {
    if (this.state !== 'instructions') return;
    this.state = 'start';
    this._syncUI();
  }

  returnToMenu() {
    this.audio.stopMusic();
    this.audio.stopRotation();
    this.state = 'start';
    this.resetRun();
    this._syncUI();
  }

  continueAfterLevel() {
    if (this.state !== 'levelcomplete' || !this.pendingLevelAdvance) return;

    const nextLevel = this.pendingLevelAdvance;
    if (nextLevel !== 'level2' && nextLevel !== 'wave3') return;
    this.pendingLevelAdvance = null;
    this.state = 'playing';
    if (nextLevel === 'level2') this._syncUI();
    if (nextLevel === 'level2') {
      this._beginLevelTwo();
    } else if (nextLevel === 'wave3') {
      this.wave = 3;
      this.waveTimer = 0;
      this.spawner.reset();
      this.gyro.platform.setLevelTwoMode(false);
      this.particleTrails.setLevelTwoMode(false);
    }
    this.audio.startMusic();
    this._syncUI();
  }

  triggerGameOver() {
    this.state = 'gameover';
    this.audio.pauseMusic();
    this.audio.stopRotation();
    this.damageFlash = 1;
    this.visualEffects.criticalFailure(this.cx, this.cy);
    if (this.score > this.highScore) {
      this.highScore = this.score;
      saveHighScore(CONFIG.STORAGE_KEY, this.highScore);
    }
    this.audio.playGameOver();
    this._syncUI();
  }

  triggerVictory() {
    this.state = 'victory';
    this.audio.pauseMusic();
    this.audio.stopRotation();
    this.visualEffects.victory(this.cx, this.cy);
    this.audio.playVictory();
    if (this.score > this.highScore) {
      this.highScore = this.score;
      saveHighScore(CONFIG.STORAGE_KEY, this.highScore);
    }
    this._syncUI();
  }

  toggleMute() {
    this.audio.toggleMute();
    this._syncHUD();
  }

  _loop(now) {
    const rawDt = Math.min((now - this._lastTime) / 1000, CONFIG.MAX_FRAME_DT);
    this._lastTime = now;

    if (this.input.consumeMute()) {
      this.toggleMute();
    }
    if (this.input.consumePause()) {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    }

    if (this.state === 'playing') {
      this._accumulator += rawDt;
      while (this._accumulator >= CONFIG.FIXED_DT && this.state === 'playing') {
        this.update(CONFIG.FIXED_DT);
        this._accumulator -= CONFIG.FIXED_DT;
      }
    } else {
      this.time += rawDt;
      if (this.state !== 'paused') {
        this.visualEffects.update(rawDt);
        this.damageFlash = Math.max(0, this.damageFlash - rawDt * 3.5);
      }
    }

    this.render();
    this._rafId = requestAnimationFrame(this._loop);
  }

  update(dt) {
    let victoryPending = false;
    this.time += dt;
    this.countdown = Math.max(0, this.countdown - dt);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.combo = 0;
        this._syncHUD();
      }
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) {
        document.getElementById('game-feedback').classList.add('hidden');
      }
    }
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3.5);
    this.visualEffects.update(dt);

    this.gyro.update(dt, this.input, this.cx, this.cy);
    this.audio.setRotation(this.gyro.angularVelocity);
    this.particleTrails.update(dt, this.cx, this.cy);

    if (this.level2Active && this.level2PendingTarget) {
      this.level2SpawnTimer -= dt;
      if (this.level2SpawnTimer <= 0) {
        this.isotopes.push(this.level2PendingTarget);
        this.level2PendingTarget = null;
      }
    }

    if (this.input.consumePulse()) {
      if (this.gyro.triggerPulse()) {
        this.audio.playPulse();
      }
    }

    if (!this.tutorialActive && !this.level2Active) {
      this.waveTimer += dt;
      while (this.waveTimer >= CONFIG.WAVE_DURATION) {
        if (this.wave >= CONFIG.VICTORY_WAVE) {
          if (this.countdown > 0 && this.stability > 0) {
            this.waveTimer -= CONFIG.WAVE_DURATION;
            victoryPending = true;
          }
          break;
        }
        this.waveTimer -= CONFIG.WAVE_DURATION;
        this.wave += 1;
        this.audio.playWave();
      }
    }

    if (!this.tutorialActive && !this.level2Active && !victoryPending) {
      this.isotopes.push(
        ...this.spawner.update(dt, this.width, this.height, this.cx, this.cy, this.wave)
      );
    }
    for (const isotope of this.isotopes) {
      if (isotope.dead) continue;
      isotope.update(dt, this.cx, this.cy, {
        captureAngle: this.gyro.angle,
        magnetActive: this.overdriveTimer > 0,
      });
      if (!isotope.dead) {
        const obstructed = this.particleTrails.obstruct(isotope);
        if (obstructed) {
          const tutorialFailed = this.tutorialActive && isotope === this.tutorialTarget;
          if (tutorialFailed) this._finishTutorial(false);
          this.visualEffects.impact(isotope.x, isotope.y);
          this.stability = Math.max(0, this.stability - CONFIG.PARTICLE_TRAIL_DAMAGE);
          this.combo = 0;
          this.comboTimer = 0;
          this.damageFlash = 1;
          if (!tutorialFailed) {
            this._showFeedback(
              `DEBRIS IMPACT  -${CONFIG.PARTICLE_TRAIL_DAMAGE} STABILITY`,
              'obstacle'
            );
          }
          this.audio.playDamage();
          this._syncHUD();
        } else {
          this._resolveRingCrossings(isotope);
        }
      }
    }
    this.isotopes = this.isotopes.filter((isotope) => !isotope.dead);
    if (
      this.level2Active &&
      this.level2Targets.length > 0 &&
      this.level2Targets.every((target) => target.dead)
    ) {
      this._finishLevelTwo();
    }

    if (this.countdown === 0 || this.stability <= 0) {
      this.triggerGameOver();
    } else if (victoryPending) {
      this.triggerVictory();
    } else if (Math.ceil(this.countdown) !== this._displayedCountdown) {
      this._syncHUD();
    }

    const remainingSecond = Math.ceil(this.countdown);
    if (
      this.state === 'playing' &&
      remainingSecond > 0 &&
      remainingSecond <= 10 &&
      remainingSecond < this._lastCountdownSecond
    ) {
      this.audio.playCountdown(remainingSecond);
    }
    this._lastCountdownSecond = remainingSecond;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();
    if (this.visualEffects.shake > 0) {
      const shake = this.visualEffects.shake;
      ctx.translate(
        Math.sin(this.visualEffects.time * 83) * shake,
        Math.cos(this.visualEffects.time * 71) * shake * 0.62
      );
    }
    this._renderBackground(ctx);
    this.particleTrails.draw(ctx);
    for (const isotope of this.isotopes) isotope.draw(ctx);
    this._renderCore(ctx);
    this.gyro.draw(ctx, this.cx, this.cy, {
      overdriveActive: this.overdriveTimer > 0,
      time: this.time,
    });
    this.visualEffects.draw(ctx);
    ctx.restore();

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 59, 92, ${this.damageFlash * 0.16})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  _inwardCrossingAngle(isotope, radius) {
    const startX = isotope.previousX - this.cx;
    const startY = isotope.previousY - this.cy;
    const deltaX = isotope.x - isotope.previousX;
    const deltaY = isotope.y - isotope.previousY;
    const endX = startX + deltaX;
    const endY = startY + deltaY;
    const radiusSquared = radius * radius;

    if (
      startX * startX + startY * startY <= radiusSquared ||
      endX * endX + endY * endY > radiusSquared
    ) {
      return null;
    }

    const a = deltaX * deltaX + deltaY * deltaY;
    if (a === 0) return null;
    const b = 2 * (startX * deltaX + startY * deltaY);
    const c = startX * startX + startY * startY - radiusSquared;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;

    const t = (-b - Math.sqrt(discriminant)) / (2 * a);
    if (t < 0 || t > 1) return null;
    return Math.atan2(startY + deltaY * t, startX + deltaX * t);
  }

  _resolveRingCrossings(isotope) {
    const deflectAngle = this._inwardCrossingAngle(
      isotope,
      this.gyro.outerRadius + isotope.radius
    );
    if (
      deflectAngle !== null &&
      isotope.type === 'volatile' &&
      this.gyro.isInDeflectArc(deflectAngle)
    ) {
      isotope.deflectOutward(this.cx, this.cy);
      this.gyro.deflectFlash = 1;
      this._registerCleanPass(isotope, true);
      return;
    }

    const captureAngle = this._inwardCrossingAngle(
      isotope,
      this.gyro.innerRadius + isotope.radius
    );
    if (captureAngle === null) return;

    if (isotope.type !== 'volatile' && this.gyro.isInCaptureArc(captureAngle)) {
      isotope.dead = true;
      this.gyro.captureFlash = 1;
      this._registerCleanPass(isotope, false);
      return;
    }

    isotope.dead = true;
    const tutorialFailed = this.tutorialActive && isotope === this.tutorialTarget;
    if (tutorialFailed) this._finishTutorial(false);
    this.visualEffects.impact(isotope.x, isotope.y);
    this.stability = Math.max(0, this.stability - isotope.damage);
    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 1;
    if (!tutorialFailed) this._showFeedback(`MISALIGNED PASS  -${isotope.damage} STABILITY`, 'miss');
    this.audio.playDamage();
    this._syncHUD();
  }

  _registerCleanPass(isotope, deflected) {
    const tutorialCompleted = this.tutorialActive && isotope === this.tutorialTarget;
    const level2Target = this.level2Active && this.level2Targets.includes(isotope);
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = CONFIG.COMBO_DECAY_TIME;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += isotope.score * this.combo;
    this.cleanPasses += 1;
    if (level2Target) this.level2CleanPasses += 1;
    this.countdown += CONFIG.CLEAN_PASS_TIME_BONUS;
    this.overdrive = Math.min(CONFIG.OVERDRIVE_MAX, this.overdrive + isotope.overdriveGain);

    if (this.overdrive >= CONFIG.OVERDRIVE_MAX && this.overdriveTimer === 0) {
      this.overdrive = 0;
      this.overdriveTimer = CONFIG.OVERDRIVE_DURATION;
      this.audio.playOverdrive();
    }
    if (isotope.type === 'gold') this.audio.playGold();
    else if (deflected) this.audio.playDeflect();
    else this.audio.playCapture(this.combo);
    if (this.combo >= 3 && this.combo % 3 === 0) {
      this.audio.playCombo(this.combo);
    }
    const effectColor = deflected
      ? CONFIG.COLORS.magenta
      : isotope.type === 'gold'
        ? CONFIG.COLORS.amber
        : CONFIG.COLORS.cyan;
    this.visualEffects.success(isotope.x, isotope.y, effectColor);
    if (tutorialCompleted) {
      this._finishTutorial(true);
      return;
    }
    this._showFeedback(
      `${deflected ? 'CLEAN DEFLECTION' : 'CLEAN PASS'}  +${CONFIG.CLEAN_PASS_TIME_BONUS}s  x${this.combo}`,
      deflected ? 'deflect' : 'clean'
    );
    this._syncHUD();
  }

  _finishTutorial(completed) {
    if (!this.tutorialActive) return;
    this.tutorialActive = false;
    this.tutorialTarget = null;
    this.pendingLevelAdvance = 'level2';
    this._showLevelCompletion(1, completed ? 1 : 0, 1);
    if (completed) this.audio.playWave();
  }

  _beginLevelTwo() {
    this.level2Active = true;
    this.level2CleanPasses = 0;
    this.wave = 2;
    this.waveTimer = 0;
    this.spawner.reset();
    this.gyro.platform.setLevelTwoMode(true);
    this.particleTrails.setLevelTwoMode(true);

    const radius = CONFIG.ISOTOPES.stable.radius;
    const gateDistance = this.gyro.innerRadius + radius;
    const hudBottom = document.getElementById('hud').getBoundingClientRect().bottom;
    const hudClearDistance = Math.max(gateDistance + 1, this.cy - hudBottom - radius - 8);
    this.level2TargetDistance = Math.max(
      gateDistance + 1,
      Math.min(
        this.width * 0.46,
        this.height * 0.42,
        gateDistance + CONFIG.LEVEL2_TARGET_LEAD_DISTANCE,
        hudClearDistance
      )
    );
    const targetSpeed =
      (this.level2TargetDistance - gateDistance) / CONFIG.LEVEL2_TARGET_TIME_TO_GATE;
    const targets = [-Math.PI / 2, Math.PI / 2].map((angle) => {
      const target = new Isotope({
        x: this.cx + Math.cos(angle) * this.level2TargetDistance,
        y: this.cy + Math.sin(angle) * this.level2TargetDistance,
        vx: -Math.cos(angle) * targetSpeed,
        vy: -Math.sin(angle) * targetSpeed,
        type: 'stable',
      });
      return target;
    });

    this.level2Targets = targets;
    this.level2PendingTarget = targets[1];
    this.level2SpawnTimer = CONFIG.LEVEL2_TARGET_STAGGER;
    this.isotopes = [targets[0]];
    this._showFeedback('LEVEL 2  //  ALIGN BOTH SPLIT LANES', 'obstacle');
    this._syncHUD();
  }

  _finishLevelTwo() {
    const cleanPasses = this.level2CleanPasses;
    this.level2Active = false;
    this.level2Targets = [];
    this.level2PendingTarget = null;
    this.level2SpawnTimer = 0;
    this.level2TargetDistance = 0;
    this.pendingLevelAdvance = 'wave3';
    this._showLevelCompletion(2, cleanPasses, 2);
  }

  _showLevelCompletion(level, cleanPasses, targetCount) {
    this.audio.pauseMusic();
    this.audio.stopRotation();
    const title = document.getElementById('level-complete-title');
    title.textContent =
      cleanPasses === targetCount ? `LEVEL ${level} CLEARED` : `LEVEL ${level} COMPLETE`;
    document.getElementById('level-complete-summary').textContent =
      `CLEAN TARGETS ${cleanPasses}/${targetCount}  |  SCORE ${this.score}`;
    document.getElementById('game-feedback').classList.add('hidden');
    this.state = 'levelcomplete';
    this._syncUI();
  }

  _showFeedback(message, kind) {
    const feedback = document.getElementById('game-feedback');
    feedback.textContent = message;
    feedback.dataset.kind = kind;
    feedback.classList.remove('hidden');
    this.feedbackTimer = 2.2;
  }

  _syncUI() {
    const startOverlay = document.getElementById('overlay-start');
    const instructionsOverlay = document.getElementById('overlay-instructions');
    const pauseOverlay = document.getElementById('overlay-pause');
    const levelCompleteOverlay = document.getElementById('overlay-level-complete');
    const victoryOverlay = document.getElementById('overlay-victory');
    const gameOverOverlay = document.getElementById('overlay-gameover');
    const hud = document.getElementById('hud');
    const mobileControls = document.getElementById('mobile-controls');
    const isPlaying = this.state === 'playing';

    startOverlay.classList.toggle('hidden', this.state !== 'start');
    instructionsOverlay.classList.toggle('hidden', this.state !== 'instructions');
    pauseOverlay.classList.toggle('hidden', this.state !== 'paused');
    levelCompleteOverlay.classList.toggle('hidden', this.state !== 'levelcomplete');
    victoryOverlay.classList.toggle('hidden', this.state !== 'victory');
    gameOverOverlay.classList.toggle('hidden', this.state !== 'gameover');
    hud.classList.toggle('hidden', this.state !== 'playing' && this.state !== 'paused');
    const supportsTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    mobileControls.classList.toggle('hidden', !isPlaying || !supportsTouch);
    this._syncHUD();
  }

  _syncHUD() {
    const displayedCountdown = Math.ceil(this.countdown);
    if (displayedCountdown !== this._displayedCountdown) {
      this._displayedCountdown = displayedCountdown;
      const time = document.getElementById('hud-time');
      time.textContent = `${displayedCountdown}s`;
      time.classList.toggle('warning', displayedCountdown <= 10);
    }

    document.getElementById('hud-score').textContent = String(this.score);
    document.getElementById('hud-high').textContent = String(this.highScore);
    document.getElementById('hud-combo').textContent = `x${Math.max(1, this.combo)}`;
    document.getElementById('hud-passes').textContent = String(this.cleanPasses);
    document.getElementById('hud-wave-label').textContent =
      this.tutorialActive || this.level2Active ? 'LEVEL' : 'WAVE';
    document.getElementById('hud-wave').textContent = String(this.wave);
    const stabilityRatio = clamp(this.stability / CONFIG.MAX_STABILITY, 0, 1);
    document.getElementById('hud-stability-percent').textContent =
      `${Math.round(stabilityRatio * 100)}%`;
    document.getElementById('hud-stability-fill').style.width = `${stabilityRatio * 100}%`;
    document.getElementById('hud-overdrive-fill').style.width =
      `${clamp(this.overdrive / CONFIG.OVERDRIVE_MAX, 0, 1) * 100}%`;
    this._syncObjectiveHUD();
    document.getElementById('start-high-score').textContent = String(this.highScore);
    document.getElementById('final-score').textContent = String(this.score);
    document.getElementById('final-high').textContent = String(this.highScore);
    document.getElementById('final-wave').textContent = String(this.wave);
    document.getElementById('final-combo').textContent = `x${Math.max(1, this.maxCombo)}`;
    document.getElementById('final-passes').textContent = String(this.cleanPasses);
    document.getElementById('victory-score').textContent = String(this.score);
    document.getElementById('victory-passes').textContent = String(this.cleanPasses);
    document.getElementById('gameover-reason').textContent =
      this.countdown === 0 && this.stability > 0
        ? 'CONTAINMENT TIMER EXPIRED'
        : 'CORE BREACH DETECTED';

    const muteButton = document.getElementById('btn-mute');
    muteButton.textContent = this.audio.muted ? '🔇' : '🔊';
    muteButton.setAttribute('aria-label', this.audio.muted ? 'Unmute Audio' : 'Mute Audio');
    muteButton.setAttribute('aria-pressed', String(this.audio.muted));
    muteButton.title = this.audio.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)';
  }

  _syncObjectiveHUD() {
    let objective;
    let progress;
    let total;
    let progressText;
    let accessibleProgress;

    if (this.tutorialActive) {
      objective = 'CAPTURE TRAINING TARGET';
      progress = this.tutorialTarget && this.tutorialTarget.dead ? 1 : 0;
      total = 1;
      progressText = `${progress}/${total}`;
      accessibleProgress = `${progress} of ${total} training targets resolved`;
    } else if (this.level2Active) {
      objective = 'RESOLVE BOTH LANES';
      progress = this.level2Targets.filter((target) => target.dead).length;
      total = this.level2Targets.length || 2;
      progressText = `${progress}/${total}`;
      accessibleProgress = `${progress} of ${total} split-lane targets resolved`;
    } else {
      objective = `SURVIVE WAVE ${this.wave}`;
      total = CONFIG.WAVE_DURATION;
      progress = clamp(this.waveTimer, 0, total);
      progressText = `${Math.floor((progress / total) * 100)}%`;
      accessibleProgress = `${Math.floor(progress)} of ${total} seconds through wave ${this.wave}`;
    }

    const progressPercent = Math.round(clamp(progress / total, 0, 1) * 100);
    document.getElementById('hud-objective').textContent = objective;
    document.getElementById('hud-objective-progress').textContent = progressText;
    document.getElementById('hud-objective-fill').style.width = `${progressPercent}%`;
    const track = document.getElementById('hud-objective-track');
    track.setAttribute('aria-valuenow', String(progressPercent));
    track.setAttribute('aria-valuetext', accessibleProgress);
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

    if (this.level2Active) this._renderLevelTwoLanes(ctx);

    for (const s of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * s.speed + s.x * 12);
      ctx.fillStyle = `rgba(180, 225, 255, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x * this.width, s.y * this.height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _renderLevelTwoLanes(ctx) {
    const lanes = [
      { angle: -Math.PI / 2, label: 'LANE A', color: CONFIG.COLORS.cyan },
      { angle: Math.PI / 2, label: 'LANE B', color: CONFIG.COLORS.violet },
    ];
    const laneStart = this.gyro.innerRadius + 14;
    const labelRadius = laneStart + (this.level2TargetDistance - laneStart) * 0.55;

    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    for (const lane of lanes) {
      const x = Math.cos(lane.angle);
      const y = Math.sin(lane.angle);
      ctx.strokeStyle = lane.color;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.moveTo(x * laneStart, y * laneStart);
      ctx.lineTo(x * this.level2TargetDistance, y * this.level2TargetDistance);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = lane.color;
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.label, 12, y * labelRadius);
      ctx.setLineDash([6, 8]);
    }
    ctx.restore();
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
