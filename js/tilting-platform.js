import { CONFIG } from './config.js';
import { clamp, randRange } from './utils.js';

export class TiltingPlatform {
  constructor() {
    this.reset();
  }

  reset({ tutorialMode = false } = {}) {
    this.tutorialMode = tutorialMode;
    this.level2Mode = false;
    this.tiltX = 0;
    this.tiltY = 0;
    this.velocityX = 0;
    this.velocityY = 0;
    this.joltTimer = tutorialMode
      ? CONFIG.LEVEL1_FIRST_JOLT_DELAY
      : randRange(CONFIG.PLATFORM_JOLT_INTERVAL_MIN, CONFIG.PLATFORM_JOLT_INTERVAL_MAX);
  }

  setTutorialMode(tutorialMode) {
    this.tutorialMode = tutorialMode;
    this.level2Mode = false;
    this.joltTimer = tutorialMode
      ? CONFIG.LEVEL1_FIRST_JOLT_DELAY
      : randRange(CONFIG.PLATFORM_JOLT_INTERVAL_MIN, CONFIG.PLATFORM_JOLT_INTERVAL_MAX);
  }

  setLevelTwoMode(active) {
    this.tutorialMode = false;
    this.level2Mode = active;
    this.joltTimer = active
      ? randRange(CONFIG.LEVEL2_JOLT_INTERVAL_MIN, CONFIG.LEVEL2_JOLT_INTERVAL_MAX)
      : randRange(CONFIG.PLATFORM_JOLT_INTERVAL_MIN, CONFIG.PLATFORM_JOLT_INTERVAL_MAX);
  }

  applyJolt(x, y) {
    this.velocityX = clamp(this.velocityX + x, -2, 2);
    this.velocityY = clamp(this.velocityY + y, -2, 2);
  }

  update(dt, input, cx, cy) {
    this.joltTimer -= dt;
    if (this.joltTimer <= 0) {
      const direction = randRange(0, Math.PI * 2);
      const baseStrength = this.tutorialMode
        ? CONFIG.LEVEL1_JOLT_STRENGTH
        : this.level2Mode
          ? CONFIG.LEVEL2_JOLT_STRENGTH
          : CONFIG.PLATFORM_JOLT_STRENGTH;
      const strength = randRange(baseStrength * 0.55, baseStrength);
      this.applyJolt(Math.cos(direction) * strength, Math.sin(direction) * strength);
      const intervalMin = this.tutorialMode
        ? CONFIG.LEVEL1_JOLT_INTERVAL_MIN
        : this.level2Mode
          ? CONFIG.LEVEL2_JOLT_INTERVAL_MIN
          : CONFIG.PLATFORM_JOLT_INTERVAL_MIN;
      const intervalMax = this.tutorialMode
        ? CONFIG.LEVEL1_JOLT_INTERVAL_MAX
        : this.level2Mode
          ? CONFIG.LEVEL2_JOLT_INTERVAL_MAX
          : CONFIG.PLATFORM_JOLT_INTERVAL_MAX;
      this.joltTimer = randRange(intervalMin, intervalMax);
    }

    const axis = input.getRotationAxis();
    const aiming = input.getTargetAngle(cx, cy) !== null;
    const correcting = axis !== 0 || aiming;
    const damping = CONFIG.PLATFORM_DAMPING + (correcting ? CONFIG.PLATFORM_CORRECTION : 0);
    const correction = correcting ? CONFIG.PLATFORM_CORRECTION : 0;

    this.velocityX += (-CONFIG.PLATFORM_SPRING * this.tiltX - damping * this.velocityX - correction * this.tiltX) * dt;
    this.velocityY += (-CONFIG.PLATFORM_SPRING * this.tiltY - damping * this.velocityY - correction * this.tiltY) * dt;
    this.tiltX += this.velocityX * dt;
    this.tiltY += this.velocityY * dt;

    if (Math.abs(this.tiltX) > CONFIG.PLATFORM_MAX_TILT) {
      this.tiltX = Math.sign(this.tiltX) * CONFIG.PLATFORM_MAX_TILT;
      this.velocityX = 0;
    }
    if (Math.abs(this.tiltY) > CONFIG.PLATFORM_MAX_TILT) {
      this.tiltY = Math.sign(this.tiltY) * CONFIG.PLATFORM_MAX_TILT;
      this.velocityY = 0;
    }
  }

  draw(ctx, cx, cy, time = 0) {
    const tilt = Math.hypot(this.tiltX, this.tiltY);
    const pulse = 0.1 + Math.min(tilt / CONFIG.PLATFORM_MAX_TILT, 1) * 0.15;
    const color = tilt > CONFIG.PLATFORM_MAX_TILT * 0.65 ? CONFIG.COLORS.amber : CONFIG.COLORS.cyan;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.tiltX * 0.28);
    ctx.transform(1, this.tiltY * 0.16, 0, 1, 0, 0);
    ctx.scale(1, 0.42 + Math.min(tilt, CONFIG.PLATFORM_MAX_TILT) * 0.1);
    ctx.strokeStyle = color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(0, 0, CONFIG.GIMBAL_OUTER_RADIUS + 27, CONFIG.GIMBAL_OUTER_RADIUS + 27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = pulse * 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, CONFIG.GIMBAL_OUTER_RADIUS + 37, CONFIG.GIMBAL_OUTER_RADIUS + 37, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.5 + Math.min(tilt / CONFIG.PLATFORM_MAX_TILT, 1) * 0.5;
    ctx.fillStyle = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(
      Math.cos(time * 0.4) * (CONFIG.GIMBAL_OUTER_RADIUS + 27),
      Math.sin(time * 0.4) * (CONFIG.GIMBAL_OUTER_RADIUS + 27),
      3,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
}
