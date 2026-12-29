import { CONFIG } from './config.js';
import { angleDiff, normalizeAngle } from './utils.js';

export class Isotope {
  constructor({ x, y, vx, vy, type = 'stable', splitChild = false }) {
    const spec = CONFIG.ISOTOPES[type] || CONFIG.ISOTOPES.stable;
    this.x = x;
    this.y = y;
    this.previousX = x;
    this.previousY = y;
    this.vx = vx;
    this.vy = vy;
    this.type = type;
    this.splitChild = splitChild;
    this.radius = splitChild ? Math.max(9, spec.radius * 0.72) : spec.radius;
    this.color = spec.color;
    this.score = spec.score;
    this.damage = spec.damage;
    this.overdriveGain = spec.overdriveGain;
    this.decayTime = spec.decayTime;
    this.age = 0;
    this.dead = false;
    this.deflected = false;
    this.trail = [];
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  update(dt, cx, cy, { cryoActive = false, magnetActive = false, captureAngle = 0 } = {}) {
    this.age += dt;
    if (this.age >= this.decayTime) {
      this.dead = true;
      return;
    }

    const timeScale = cryoActive && !this.deflected ? 0.52 : 1;

    // Magnet / Overdrive curves beneficial isotopes toward the capture gate
    if (
      magnetActive &&
      !this.deflected &&
      (this.type === 'stable' || this.type === 'gold')
    ) {
      const dx = this.x - cx;
      const dy = this.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > CONFIG.GIMBAL_RADIUS && dist < 340) {
        const curAngle = Math.atan2(dy, dx);
        const diff = angleDiff(curAngle, captureAngle);
        const angularSteer = Math.sign(diff) * Math.min(Math.abs(diff), 2.8 * dt);
        const newAngle = normalizeAngle(curAngle + angularSteer);
        const spd = this.speed;
        this.x = cx + Math.cos(newAngle) * dist;
        this.y = cy + Math.sin(newAngle) * dist;
        this.vx = -Math.cos(newAngle) * spd;
        this.vy = -Math.sin(newAngle) * spd;
      }
    }

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.shift();

    this.previousX = this.x;
    this.previousY = this.y;
    this.x += this.vx * dt * timeScale;
    this.y += this.vy * dt * timeScale;
  }

  deflectOutward(cx, cy, boost = 1.45) {
    const dx = this.x - cx;
    const dy = this.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const spd = Math.max(this.speed * boost, 260);
    this.vx = (dx / len) * spd;
    this.vy = (dy / len) * spd;
    this.deflected = true;
    this.decayTime = Math.min(this.decayTime, this.age + 1.8);
  }

  draw(ctx) {
    ctx.save();

    // Motion trail
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i];
      const alpha = ((i + 1) / this.trail.length) * 0.32;
      ctx.fillStyle = this.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Type-specific visual telegraphing
    if (this.type === 'volatile') {
      ctx.strokeStyle = '#ffd1dc';
      ctx.lineWidth = 1.6;
      const spikes = 6;
      for (let i = 0; i < spikes; i++) {
        const a = this.age * 4 + (i / spikes) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(
          this.x + Math.cos(a) * (this.radius - 1),
          this.y + Math.sin(a) * (this.radius - 1)
        );
        ctx.lineTo(
          this.x + Math.cos(a) * (this.radius + 5),
          this.y + Math.sin(a) * (this.radius + 5)
        );
        ctx.stroke();
      }
    } else if (this.type === 'split' || this.type === 'gold') {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(
        this.x,
        this.y,
        this.radius + 5,
        this.radius * 0.55,
        this.age * 3,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    ctx.restore();
  }
}
