import { CONFIG } from './config.js';
import { randRange } from './utils.js';

export class VisualEffects {
  constructor() {
    this.reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();
  }

  reset() {
    this.particles = [];
    this.rings = [];
    this.time = 0;
    this.shake = 0;
  }

  success(x, y, color) {
    this._addRing(x, y, color, 10, 76, 0.48);
    this._addBurst(x, y, color, 18, 70, 180, 0.54);
  }

  impact(x, y) {
    this._addRing(x, y, CONFIG.COLORS.crimson, 8, 108, 0.5);
    this._addBurst(x, y, CONFIG.COLORS.crimson, 22, 75, 230, 0.58);
    this.shake = Math.max(this.shake, this.reducedMotion ? 0 : 7);
  }

  victory(x, y) {
    this._addRing(x, y, CONFIG.COLORS.cyan, 12, 150, 0.85);
    this._addRing(x, y, CONFIG.COLORS.amber, 24, 105, 0.7);
    this._addBurst(x, y, [CONFIG.COLORS.cyan, CONFIG.COLORS.amber], 40, 100, 260, 0.9);
  }

  criticalFailure(x, y) {
    this._addRing(x, y, CONFIG.COLORS.crimson, 18, 310, 0.9);
    this._addRing(x, y, CONFIG.COLORS.amber, 10, 170, 0.72);
    this._addBurst(x, y, [CONFIG.COLORS.crimson, CONFIG.COLORS.amber], 36, 90, 280, 0.82);
    this.shake = this.reducedMotion ? 0 : 13;
  }

  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 30);

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.exp(-2.1 * dt);
      particle.vy *= Math.exp(-2.1 * dt);
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const ring of this.rings) {
      ring.life -= dt;
    }
    this.rings = this.rings.filter((ring) => ring.life > 0);
  }

  draw(ctx) {
    ctx.save();
    ctx.lineCap = 'round';

    for (const ring of this.rings) {
      const progress = 1 - ring.life / ring.duration;
      const easedProgress = 1 - (1 - progress) * (1 - progress);
      ctx.globalAlpha = (1 - progress) * (1 - progress);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.8 * (1 - progress) + 0.5;
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 15 * (1 - progress);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.startRadius + ring.travel * easedProgress, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const particle of this.particles) {
      const alpha = particle.life / particle.duration;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = particle.color;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 9 * alpha;
      ctx.lineWidth = Math.max(1, particle.size * 0.62);
      ctx.beginPath();
      ctx.moveTo(particle.x - particle.vx * 0.035, particle.y - particle.vy * 0.035);
      ctx.lineTo(particle.x, particle.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _addRing(x, y, color, startRadius, travel, duration) {
    this.rings.push({ x, y, color, startRadius, travel, duration, life: duration });
  }

  _addBurst(x, y, colors, count, minSpeed, maxSpeed, duration) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + randRange(-0.12, 0.12);
      const speed = randRange(minSpeed, maxSpeed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: Array.isArray(colors) ? colors[i % colors.length] : colors,
        size: randRange(1.8, 3.8),
        duration,
        life: duration,
      });
    }

    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  }
}
