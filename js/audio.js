export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = 'sine', volume = 0.14) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCapture(combo = 1) {
    const pitchBoost = Math.min(combo * 28, 320);
    this._tone(420 + pitchBoost, 680 + pitchBoost, 0.12, 'triangle', 0.12);
  }

  playDeflect() {
    this._tone(240, 520, 0.11, 'square', 0.08);
  }

  playGold() {
    this._tone(660, 1180, 0.18, 'sine', 0.14);
    setTimeout(() => this._tone(880, 1420, 0.18, 'triangle', 0.1), 55);
  }

  playPulse() {
    this._tone(320, 75, 0.34, 'sawtooth', 0.16);
  }

  playDamage() {
    this._tone(160, 48, 0.28, 'sawtooth', 0.2);
  }

  playPowerup() {
    this._tone(380, 760, 0.14, 'sine', 0.14);
    setTimeout(() => this._tone(570, 980, 0.18, 'sine', 0.12), 70);
  }

  playOverdrive() {
    this._tone(220, 880, 0.4, 'sawtooth', 0.14);
    setTimeout(() => this._tone(440, 1320, 0.35, 'triangle', 0.12), 90);
  }

  playWave() {
    this._tone(330, 440, 0.18, 'triangle', 0.12);
    setTimeout(() => this._tone(440, 660, 0.24, 'triangle', 0.12), 110);
  }

  playGameOver() {
    this._tone(280, 120, 0.35, 'sawtooth', 0.16);
    setTimeout(() => this._tone(180, 55, 0.5, 'sawtooth', 0.16), 220);
  }
}
