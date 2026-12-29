export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.muted = false;
    this.unavailable = false;
    this.musicRequested = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextMusicTime = 0;
    this.resumePending = false;
    this.rotationOscillator = null;
    this.rotationGain = null;
  }

  unlock() {
    if (this.unavailable) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        this.unavailable = true;
        console.warn('Web Audio API is unavailable; game audio is disabled.');
        return;
      }

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.8;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.masterGain);

      this.ctx.onstatechange = () => {
        if (this.ctx.state === 'running') this._startMusicScheduler();
        else this._stopMusicScheduler();
      };
    }

    this._resumeContext();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx.state !== 'closed') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.025);
    }

    if (this.muted) {
      this._stopMusicScheduler();
      this.stopRotation();
    } else if (this.musicRequested) {
      this._resumeContext();
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startMusic() {
    this.musicRequested = true;
    if (this.musicGain && this.ctx.state !== 'closed') {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.32, now, 0.045);
    }
    if (!this.muted) this._resumeContext();
  }

  pauseMusic() {
    this.musicRequested = false;
    this._stopMusicScheduler();
    if (this.musicGain && this.ctx.state !== 'closed') {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.035);
    }
  }

  stopMusic() {
    this.pauseMusic();
    this.musicStep = 0;
  }

  setRotation(angularVelocity) {
    if (
      this.muted ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      Math.abs(angularVelocity) < 0.08
    ) {
      this.stopRotation();
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.rotationOscillator) {
      const oscillator = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(82, now);
      gain.gain.setValueAtTime(0.0001, now);
      oscillator.connect(gain);
      gain.connect(this.sfxGain);
      oscillator.start(now);
      this.rotationOscillator = oscillator;
      this.rotationGain = gain;
    }

    const intensity = Math.min(1, Math.abs(angularVelocity) / 4.4);
    this.rotationOscillator.frequency.setTargetAtTime(82 + intensity * 96, now, 0.045);
    this.rotationGain.gain.setTargetAtTime(0.012 + intensity * 0.032, now, 0.05);
  }

  stopRotation() {
    if (!this.rotationOscillator || !this.ctx || this.ctx.state === 'closed') return;

    const oscillator = this.rotationOscillator;
    const gain = this.rotationGain;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.035);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.stop(now + 0.16);
    this.rotationOscillator = null;
    this.rotationGain = null;
  }

  _resumeContext() {
    if (!this.ctx || this.muted || !this.musicRequested) return;
    if (this.ctx.state === 'running') {
      this._startMusicScheduler();
      return;
    }
    if (this.ctx.state !== 'suspended' || this.resumePending) return;

    this.resumePending = true;
    this.ctx.resume().then(
      () => {
        this.resumePending = false;
        this._startMusicScheduler();
      },
      (error) => {
        this.resumePending = false;
        console.error('Unable to resume audio playback:', error);
      }
    );
  }

  _startMusicScheduler() {
    if (
      !this.musicRequested ||
      this.muted ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.musicTimer !== null
    ) {
      return;
    }

    this.nextMusicTime = this.ctx.currentTime + 0.04;
    this.musicTimer = window.setInterval(() => this._scheduleMusic(), 25);
    this._scheduleMusic();
  }

  _stopMusicScheduler() {
    if (this.musicTimer === null) return;
    window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  _scheduleMusic() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;

    const stepDuration = 60 / 120 / 2;
    if (this.nextMusicTime < this.ctx.currentTime - stepDuration) {
      this.nextMusicTime = this.ctx.currentTime + 0.04;
    }
    const melody = [0, null, 5, 7, null, 5, 3, null, 0, null, 5, 10, 7, null, 5, 3];
    while (this.nextMusicTime < this.ctx.currentTime + 0.12) {
      const step = this.musicStep;
      const time = this.nextMusicTime;
      const degree = melody[step];

      if (degree !== null) {
        this._scheduleMusicTone(220 * 2 ** (degree / 12), time, 0.19, 'triangle', 0.075);
      }
      if (step % 2 === 0) {
        const bass = step < 8 ? 55 : 49;
        this._scheduleMusicTone(bass, time, 0.24, 'sine', 0.1);
      }
      if (step % 4 === 2) {
        this._scheduleMusicTone(1244, time, 0.055, 'triangle', 0.018);
      }

      this.musicStep = (step + 1) % melody.length;
      this.nextMusicTime += stepDuration;
    }
  }

  _scheduleMusicTone(frequency, startTime, duration, type, volume) {
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(this.musicGain);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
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
    gain.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration);
  }

  playCapture(combo = 1) {
    const pitchBoost = Math.min(combo * 28, 320);
    this._tone(420 + pitchBoost, 680 + pitchBoost, 0.12, 'triangle', 0.12);
  }

  playCombo(combo = 3) {
    const root = 620 + Math.min(combo - 3, 9) * 34;
    this._tone(root, root * 1.24, 0.15, 'triangle', 0.14);
    setTimeout(() => this._tone(root * 1.5, root * 1.8, 0.19, 'triangle', 0.12), 75);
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

  playCountdown(seconds) {
    const urgent = seconds <= 3;
    this._tone(
      urgent ? 940 : 640,
      urgent ? 760 : 520,
      urgent ? 0.16 : 0.1,
      urgent ? 'square' : 'sine',
      urgent ? 0.12 : 0.075
    );
  }

  playWave() {
    this._tone(330, 440, 0.18, 'triangle', 0.12);
    setTimeout(() => this._tone(440, 660, 0.24, 'triangle', 0.12), 110);
  }

  playVictory() {
    this._tone(523, 784, 0.28, 'triangle', 0.16);
    setTimeout(() => this._tone(659, 1047, 0.42, 'triangle', 0.15), 100);
  }

  playGameOver() {
    this._tone(280, 120, 0.35, 'sawtooth', 0.16);
    setTimeout(() => this._tone(180, 55, 0.5, 'sawtooth', 0.16), 220);
  }
}
