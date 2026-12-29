export const CONFIG = {
  // Arena & timing
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05,
  CORE_RADIUS: 24,
  GIMBAL_RADIUS: 92,
  GIMBAL_OUTER_RADIUS: 118,
  ARC_WIDTH: 1.05, // radians (~60 deg) for each capture/deflect gate
  GIMBAL_INNER_SPIN: 0.82,
  GIMBAL_OUTER_SPIN: -0.56,
  PRECESSION_GAIN: 0.38,
  PRECESSION_RESPONSE: 7.5,
  PRECESSION_MAX_SPEED: 2.6,
  PLATFORM_SPRING: 4.2,
  PLATFORM_DAMPING: 2.4,
  PLATFORM_CORRECTION: 3.2,
  PLATFORM_MAX_TILT: 0.38,
  PLATFORM_JOLT_INTERVAL_MIN: 2.8,
  PLATFORM_JOLT_INTERVAL_MAX: 5.2,
  PLATFORM_JOLT_STRENGTH: 0.48,
  PULSE_COOLDOWN: 3.2,
  PULSE_RADIUS: 240,
  RUN_START_TIME: 60,
  CLEAN_PASS_TIME_BONUS: 2,
  PARTICLE_TRAIL_SPAWN_MIN: 4.5,
  PARTICLE_TRAIL_SPAWN_MAX: 6.5,
  PARTICLE_TRAIL_LIFETIME: 3.4,
  PARTICLE_TRAIL_PARTICLE_COUNT: 10,
  PARTICLE_TRAIL_PARTICLE_RADIUS: 7,
  PARTICLE_TRAIL_DAMAGE: 6,
  LEVEL1_TARGET_SPEED: 55,
  LEVEL1_TARGET_DISTANCE: 180,
  LEVEL1_FIRST_JOLT_DELAY: 8,
  LEVEL1_JOLT_INTERVAL_MIN: 8,
  LEVEL1_JOLT_INTERVAL_MAX: 11,
  LEVEL1_JOLT_STRENGTH: 0.22,
  LEVEL1_PARTICLE_DELAY: 12,

  // Player stability & overdrive
  MAX_STABILITY: 100,
  OVERDRIVE_MAX: 100,
  OVERDRIVE_DURATION: 7.5,
  COMBO_DECAY_TIME: 4.5,

  // Controls
  ROTATION_SPEED: 4.4, // rad/s with keyboard
  AIM_SMOOTHING: 18,

  // Wave & spawning
  WAVE_DURATION: 18,
  BASE_SPAWN_INTERVAL: 1.15,
  MIN_SPAWN_INTERVAL: 0.34,
  BOSS_WAVE_INTERVAL: 5,

  // Isotope colors & properties
  COLORS: {
    cyan: '#22f3ff',
    amber: '#ffbe3b',
    crimson: '#ff3b5c',
    violet: '#a855f7',
    emerald: '#22e58b',
    magenta: '#ff2e88',
    white: '#eef7ff',
    bg: '#040812',
  },

  ISOTOPES: {
    stable: {
      radius: 13,
      score: 100,
      damage: 14,
      speedMin: 110,
      speedMax: 155,
      color: '#22f3ff',
      overdriveGain: 10,
      decayTime: 99,
    },
    volatile: {
      radius: 14,
      score: 150,
      damage: 22,
      speedMin: 135,
      speedMax: 190,
      color: '#ff3b5c',
      overdriveGain: 14,
      decayTime: 10,
    },
    gold: {
      radius: 11,
      score: 350,
      damage: 0,
      speedMin: 150,
      speedMax: 210,
      color: '#ffbe3b',
      overdriveGain: 22,
      decayTime: 8,
    },
    split: {
      radius: 17,
      score: 180,
      damage: 18,
      speedMin: 95,
      speedMax: 135,
      color: '#a855f7',
      overdriveGain: 12,
      decayTime: 14,
    },
  },

  POWERUPS: {
    shield: { color: '#22e58b', duration: 6.5, label: 'SHIELD' },
    magnet: { color: '#22f3ff', duration: 6.0, label: 'MAGNET' },
    cryo: { color: '#7dd3fc', duration: 5.0, label: 'CRYO' },
  },

  STORAGE_KEY: 'isotope_gyroscope_save_v1',
};
