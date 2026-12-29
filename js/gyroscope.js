import { CONFIG } from './config.js';
import { TiltingPlatform } from './tilting-platform.js';
import { angleDiff, clamp, lerpAngle, normalizeAngle } from './utils.js';

export class Gyroscope {
  constructor() {
    this.platform = new TiltingPlatform();
    this.reset();
  }

  reset({ tutorialMode = false } = {}) {
    this.platform.reset({ tutorialMode });
    this.angle = -Math.PI / 2;
    this.innerRadius = CONFIG.GIMBAL_RADIUS;
    this.outerRadius = CONFIG.GIMBAL_OUTER_RADIUS;
    this.arcWidth = CONFIG.ARC_WIDTH;
    this.arcHalf = this.arcWidth * 0.5;
    this.innerRingAngle = 0;
    this.outerRingAngle = 0;
    this.angularVelocity = 0;
    this.precessionAngle = 0;
    this.precessionVelocity = 0;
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
    this.platform.update(dt, input, cx, cy);
    const previousAngle = this.angle;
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

    const angleDelta = angleDiff(previousAngle, this.angle);
    this.angularVelocity = dt > 0 ? angleDelta / dt : 0;
    const precessionTarget = clamp(
      this.angularVelocity * CONFIG.PRECESSION_GAIN,
      -CONFIG.PRECESSION_MAX_SPEED,
      CONFIG.PRECESSION_MAX_SPEED
    );
    const response = 1 - Math.exp(-CONFIG.PRECESSION_RESPONSE * dt);
    this.precessionVelocity += (precessionTarget - this.precessionVelocity) * response;
    this.precessionAngle = normalizeAngle(this.precessionAngle + this.precessionVelocity * dt);
    this.innerRingAngle = normalizeAngle(
      this.innerRingAngle + (CONFIG.GIMBAL_INNER_SPIN + this.precessionVelocity * 0.18) * dt
    );
    this.outerRingAngle = normalizeAngle(
      this.outerRingAngle + (CONFIG.GIMBAL_OUTER_SPIN - this.precessionVelocity * 0.12) * dt
    );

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
    this.platform.draw(ctx, cx, cy, time);
    ctx.save();
    ctx.translate(cx, cy);

    this._drawGimbalRing(
      ctx,
      this.outerRadius,
      this.outerRingAngle,
      this.precessionAngle * 0.72,
      'rgba(172, 124, 255, 0.42)',
      0.3,
      time
    );
    this._drawGimbalRing(
      ctx,
      this.innerRadius,
      this.innerRingAngle,
      this.precessionAngle,
      'rgba(97, 245, 255, 0.48)',
      0.48,
      time
    );

    this._drawMovementLane(ctx, this.innerRadius, 'rgba(97, 245, 255, 0.56)', time);
    this._drawMovementLane(ctx, this.outerRadius, 'rgba(255, 77, 157, 0.52)', time);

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

    // Capture alignment target
    const tipR = this.innerRadius + 11;
    this._drawAlignmentTarget(ctx, this.angle, tipR, capColor, time);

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
    this._drawAlignmentTarget(ctx, this.deflectAngle, this.outerRadius + 11, defColor, time);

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

  _drawMovementLane(ctx, radius, color, time) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.84 + Math.sin(time * 2.2 + radius * 0.02) * 0.12;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);

    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * Math.PI * 2;
      const major = i % 4 === 0;
      const halfLength = major ? 8 : 4;
      ctx.globalAlpha = major ? 0.96 : 0.7;
      ctx.lineWidth = major ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * (radius - halfLength), Math.sin(angle) * (radius - halfLength));
      ctx.lineTo(Math.cos(angle) * (radius + halfLength), Math.sin(angle) * (radius + halfLength));
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawAlignmentTarget(ctx, angle, radius, color, time) {
    const pulse = 0.88 + Math.sin(time * 5) * 0.12;
    ctx.save();
    ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawGimbalRing(ctx, radius, spin, tilt, color, flattening, time) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(1, flattening);
    ctx.rotate(spin);
    const glow = 0.82 + Math.sin(time * 2.4 + spin) * 0.18;
    ctx.globalAlpha = glow;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 + glow * 8;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(radius, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
