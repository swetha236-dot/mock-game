import { CONFIG } from './config.js';
import { angleDiff, lerpAngle, normalizeAngle } from './utils.js';

export class Gyroscope {
  constructor() {
    this.reset();
  }

  reset() {
    this.angle = -Math.PI / 2;
    this.innerRadius = CONFIG.GIMBAL_RADIUS;
    this.outerRadius = CONFIG.GIMBAL_OUTER_RADIUS;
    this.arcWidth = CONFIG.ARC_WIDTH;
    this.arcHalf = this.arcWidth * 0.5;
    this.pulseCooldown = 0;
    this.pulseFlash = 0;
    this.pulseWave = null;
    this.captureFlash = 0;
    this.deflectFlash = 0;
  }

  get deflectAngle() {
    return normalizeAngle(this.angle + Math.PI);
  }

  canPulse() {
    return this.pulseCooldown <= 0;
  }

  triggerPulse() {
    if (!this.canPulse()) return false;
    this.pulseCooldown = CONFIG.PULSE_COOLDOWN;
    this.pulseFlash = 1;
    this.pulseWave = {
      radius: CONFIG.CORE_RADIUS + 12,
      maxRadius: CONFIG.PULSE_RADIUS,
      alpha: 1,
    };
    return true;
  }

  update(dt, input, cx, cy) {
    const axis = input.getRotationAxis();
    if (axis !== 0) {
      this.angle = normalizeAngle(this.angle + axis * CONFIG.ROTATION_SPEED * dt);
    } else {
      const target = input.getTargetAngle(cx, cy);
      if (target !== null) {
        const t = 1 - Math.exp(-CONFIG.AIM_SMOOTHING * dt);
        this.angle = lerpAngle(this.angle, target, t);
      }
    }

    if (this.pulseCooldown > 0) {
      this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    }
    if (this.pulseFlash > 0) {
      this.pulseFlash = Math.max(0, this.pulseFlash - dt * 3.5);
    }
    if (this.captureFlash > 0) {
      this.captureFlash = Math.max(0, this.captureFlash - dt * 5);
    }
    if (this.deflectFlash > 0) {
      this.deflectFlash = Math.max(0, this.deflectFlash - dt * 5);
    }

    if (this.pulseWave) {
      this.pulseWave.radius += 640 * dt;
      this.pulseWave.alpha = Math.max(0, 1 - this.pulseWave.radius / this.pulseWave.maxRadius);
      if (this.pulseWave.radius >= this.pulseWave.maxRadius) {
        this.pulseWave = null;
      }
    }
  }

  isInCaptureArc(targetAngle, extraHalf = 0.08) {
    return Math.abs(angleDiff(this.angle, targetAngle)) <= this.arcHalf + extraHalf;
  }

  isInDeflectArc(targetAngle, extraHalf = 0.08) {
    return Math.abs(angleDiff(this.deflectAngle, targetAngle)) <= this.arcHalf + extraHalf;
  }

  draw(ctx, cx, cy, { shieldActive = false, overdriveActive = false, time = 0 } = {}) {
    ctx.save();
    ctx.translate(cx, cy);

    // Subtle orbital guide tracks
    ctx.strokeStyle = 'rgba(127, 151, 184, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, this.innerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, this.outerRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active Shield powerup ring
    if (shieldActive) {
      const pulse = 0.45 + Math.sin(time * 8) * 0.2;
      ctx.strokeStyle = `rgba(34, 229, 139, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = CONFIG.COLORS.emerald;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, this.outerRadius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Overdrive aura
    if (overdriveActive) {
      ctx.strokeStyle = 'rgba(255, 190, 59, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.innerRadius - 10 + Math.sin(time * 14) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner Capture Gate (Cyan)
    const capStart = this.angle - this.arcHalf;
    const capEnd = this.angle + this.arcHalf;
    const capColor = overdriveActive ? CONFIG.COLORS.amber : CONFIG.COLORS.cyan;
    ctx.strokeStyle = capColor;
    ctx.lineWidth = 8 + this.captureFlash * 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = capColor;
    ctx.shadowBlur = 18 + this.captureFlash * 14;
    ctx.beginPath();
    ctx.arc(0, 0, this.innerRadius, capStart, capEnd);
    ctx.stroke();

    // Capture gate pointer chevron
    const tipR = this.innerRadius + 11;
    const tx = Math.cos(this.angle) * tipR;
    const ty = Math.sin(this.angle) * tipR;
    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Outer Deflector Arc (Crimson / Magenta)
    const defStart = this.deflectAngle - this.arcHalf;
    const defEnd = this.deflectAngle + this.arcHalf;
    const defColor = CONFIG.COLORS.magenta;
    ctx.strokeStyle = defColor;
    ctx.lineWidth = 8 + this.deflectFlash * 5;
    ctx.shadowColor = defColor;
    ctx.shadowBlur = 16 + this.deflectFlash * 12;
    ctx.beginPath();
    ctx.arc(0, 0, this.outerRadius, defStart, defEnd);
    ctx.stroke();

    // Flux Pulse Cooldown Ring around Core
    const readyRatio = 1 - this.pulseCooldown / CONFIG.PULSE_COOLDOWN;
    ctx.shadowBlur = 0;
    ctx.strokeStyle = readyRatio >= 1 ? 'rgba(34, 243, 255, 0.85)' : 'rgba(127, 151, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      CONFIG.CORE_RADIUS + 10,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * readyRatio
    );
    ctx.stroke();

    // Expanding Flux Pulse Shockwave
    if (this.pulseWave) {
      ctx.strokeStyle = `rgba(34, 243, 255, ${this.pulseWave.alpha})`;
      ctx.lineWidth = 5 * this.pulseWave.alpha + 1;
      ctx.shadowColor = CONFIG.COLORS.cyan;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, this.pulseWave.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
