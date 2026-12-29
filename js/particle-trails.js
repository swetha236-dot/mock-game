import { CONFIG } from './config.js';
import { randRange } from './utils.js';

export class ParticleTrailSystem {
  constructor() {
    this.nextId = 0;
    this.reset();
  }

  reset({ tutorialMode = false } = {}) {
    this.tutorialMode = tutorialMode;
    this.level2Mode = false;
    this.tutorialObstacleSpawned = false;
    this.trails = [];
    this.spawnTimer = tutorialMode
      ? CONFIG.LEVEL1_PARTICLE_DELAY
      : randRange(1.8, 3.2);
  }

  setTutorialMode(tutorialMode) {
    this.tutorialMode = tutorialMode;
    this.level2Mode = false;
    if (!tutorialMode && this.tutorialObstacleSpawned) {
      this.spawnTimer = randRange(
        CONFIG.PARTICLE_TRAIL_SPAWN_MIN,
        CONFIG.PARTICLE_TRAIL_SPAWN_MAX
      );
    }
  }

  setLevelTwoMode(active) {
    this.tutorialMode = false;
    this.level2Mode = active;
    this.tutorialObstacleSpawned = false;
    this.spawnTimer = active
      ? randRange(CONFIG.LEVEL2_PARTICLE_SPAWN_MIN, CONFIG.LEVEL2_PARTICLE_SPAWN_MAX)
      : randRange(CONFIG.PARTICLE_TRAIL_SPAWN_MIN, CONFIG.PARTICLE_TRAIL_SPAWN_MAX);
  }

  update(dt, cx, cy) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawn(cx, cy);
      if (this.tutorialMode) {
        this.tutorialObstacleSpawned = true;
        this.spawnTimer = Infinity;
      } else {
        const spawnMin = this.level2Mode
          ? CONFIG.LEVEL2_PARTICLE_SPAWN_MIN
          : CONFIG.PARTICLE_TRAIL_SPAWN_MIN;
        const spawnMax = this.level2Mode
          ? CONFIG.LEVEL2_PARTICLE_SPAWN_MAX
          : CONFIG.PARTICLE_TRAIL_SPAWN_MAX;
        this.spawnTimer = randRange(spawnMin, spawnMax);
      }
    }

    for (const trail of this.trails) {
      trail.life -= dt;
      trail.offsetX += trail.driftX * dt;
      trail.offsetY += trail.driftY * dt;
    }
    this.trails = this.trails.filter((trail) => trail.life > 0);
  }

  _spawn(cx, cy) {
    const radialAngle = randRange(0, Math.PI * 2);
    const laneRadius = CONFIG.GIMBAL_OUTER_RADIUS + randRange(32, 132);
    const centerX = cx + Math.cos(radialAngle) * laneRadius;
    const centerY = cy + Math.sin(radialAngle) * laneRadius;
    const tangentAngle = radialAngle + Math.PI / 2;
    const directionX = Math.cos(tangentAngle);
    const directionY = Math.sin(tangentAngle);
    const spacing = CONFIG.PARTICLE_TRAIL_PARTICLE_RADIUS * 2.5;
    const middle = (CONFIG.PARTICLE_TRAIL_PARTICLE_COUNT - 1) / 2;
    const points = [];

    for (let i = 0; i < CONFIG.PARTICLE_TRAIL_PARTICLE_COUNT; i++) {
      const offset = (i - middle) * spacing;
      points.push({
        x: centerX + directionX * offset,
        y: centerY + directionY * offset,
        radius: randRange(
          CONFIG.PARTICLE_TRAIL_PARTICLE_RADIUS * 0.65,
          CONFIG.PARTICLE_TRAIL_PARTICLE_RADIUS
        ),
      });
    }

    this.trails.push({
      id: this.nextId++,
      points,
      life: CONFIG.PARTICLE_TRAIL_LIFETIME,
      maxLife: CONFIG.PARTICLE_TRAIL_LIFETIME,
      driftX: -directionX * randRange(5, 12),
      driftY: -directionY * randRange(5, 12),
      offsetX: 0,
      offsetY: 0,
    });
  }

  obstruct(isotope) {
    if (isotope.dead || isotope.deflected) return false;
    if (!isotope.particleTrailHits) isotope.particleTrailHits = new Set();

    const startX = isotope.previousX;
    const startY = isotope.previousY;
    const dx = isotope.x - startX;
    const dy = isotope.y - startY;
    const lengthSquared = dx * dx + dy * dy;

    for (const trail of this.trails) {
      if (isotope.particleTrailHits.has(trail.id)) continue;

      for (const point of trail.points) {
        const particleX = point.x + trail.offsetX;
        const particleY = point.y + trail.offsetY;
        const projection = lengthSquared === 0
          ? 0
          : Math.max(0, Math.min(1, ((particleX - startX) * dx + (particleY - startY) * dy) / lengthSquared));
        const closestX = startX + dx * projection;
        const closestY = startY + dy * projection;
        const normalX = closestX - particleX;
        const normalY = closestY - particleY;
        const minimumDistance = isotope.radius + point.radius;

        if (normalX * normalX + normalY * normalY > minimumDistance * minimumDistance) continue;

        const normalLength = Math.hypot(normalX, normalY);
        if (normalLength < 0.001) {
          const speed = isotope.speed || 1;
          const side = trail.id % 2 === 0 ? 1 : -1;
          const nx = (-isotope.vy / speed) * side;
          const ny = (isotope.vx / speed) * side;
          isotope.x = particleX + nx * minimumDistance;
          isotope.y = particleY + ny * minimumDistance;
          isotope.vx += nx * 130;
          isotope.vy += ny * 130;
          isotope.vx *= 0.82;
          isotope.vy *= 0.82;
          isotope.particleTrailHits.add(trail.id);
          return true;
        }

        const nx = normalX / normalLength;
        const ny = normalY / normalLength;
        isotope.x = particleX + nx * minimumDistance;
        isotope.y = particleY + ny * minimumDistance;
        const velocityAlongNormal = isotope.vx * nx + isotope.vy * ny;
        if (Math.abs(velocityAlongNormal) < 1) {
          const speed = isotope.speed || 1;
          const side = trail.id % 2 === 0 ? 1 : -1;
          const impulseX = (-isotope.vy / speed) * side * 130;
          const impulseY = (isotope.vx / speed) * side * 130;
          isotope.vx += impulseX;
          isotope.vy += impulseY;
        } else {
          isotope.vx -= 1.7 * velocityAlongNormal * nx;
          isotope.vy -= 1.7 * velocityAlongNormal * ny;
        }
        isotope.vx *= 0.82;
        isotope.vy *= 0.82;
        isotope.particleTrailHits.add(trail.id);
        return true;
      }

      if (isotope.particleTrailHits.has(trail.id)) return true;
    }

    return false;
  }

  draw(ctx) {
    for (const trail of this.trails) {
      const fade = Math.max(0, trail.life / trail.maxLife);
      const color = `rgba(255, 190, 59, ${fade * 0.48})`;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = '#ffbe3b';
      ctx.shadowBlur = 9 * fade;
      ctx.beginPath();
      trail.points.forEach((point, index) => {
        const x = point.x + trail.offsetX;
        const y = point.y + trail.offsetY;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      for (const point of trail.points) {
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#ffd986';
        ctx.beginPath();
        ctx.arc(
          point.x + trail.offsetX,
          point.y + trail.offsetY,
          point.radius * (0.55 + fade * 0.45),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
