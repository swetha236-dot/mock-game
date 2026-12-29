import { CONFIG } from './config.js';
import { Isotope } from './isotope.js';
import { randRange } from './utils.js';

export class WaveSpawner {
  constructor() {
    this.reset();
  }

  reset() {
    this.spawnTimer = 0.6;
  }

  getSpawnInterval(wave) {
    return Math.max(
      CONFIG.MIN_SPAWN_INTERVAL,
      CONFIG.BASE_SPAWN_INTERVAL - (wave - 1) * 0.068
    );
  }

  pickType(wave) {
    const roll = Math.random();
    if (wave === 1) {
      return roll < 0.78 ? 'stable' : 'volatile';
    }
    if (wave === 2) {
      if (roll < 0.62) return 'stable';
      if (roll < 0.9) return 'volatile';
      return 'gold';
    }
    if (roll < 0.52) return 'stable';
    if (roll < 0.8) return 'volatile';
    if (roll < 0.91) return 'split';
    return 'gold';
  }

  spawnOne(width, height, cx, cy, wave, forcedType = null) {
    const type = forcedType || this.pickType(wave);
    const spec = CONFIG.ISOTOPES[type] || CONFIG.ISOTOPES.stable;
    const spawnDist = Math.hypot(width, height) * 0.52 + 36;
    const angle = randRange(0, Math.PI * 2);

    const x = cx + Math.cos(angle) * spawnDist;
    const y = cy + Math.sin(angle) * spawnDist;

    const speedScale = 1 + (wave - 1) * 0.055;
    const speed = randRange(spec.speedMin, spec.speedMax) * speedScale;
    const aimOffset = randRange(-0.08, 0.08);
    const dirAngle = Math.atan2(cy - y, cx - x) + aimOffset;

    return new Isotope({
      x,
      y,
      vx: Math.cos(dirAngle) * speed,
      vy: Math.sin(dirAngle) * speed,
      type,
    });
  }

  update(dt, width, height, cx, cy, wave, bossActive = false) {
    const spawned = [];
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const interval = this.getSpawnInterval(wave) * (bossActive ? 1.45 : 1);
      this.spawnTimer = interval;
      spawned.push(this.spawnOne(width, height, cx, cy, wave));
    }
    return spawned;
  }
}
