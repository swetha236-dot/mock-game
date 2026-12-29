export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointerActive = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.pulseQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    if (this.canvas) {
      this.canvas.addEventListener('pointermove', this._onPointerMove);
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
    }
  }

  _onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.pointerActive = false;
    }

    if (!this.keys.has(code)) {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.pulseQueued = true;
      }
      if (code === 'KeyP' || code === 'Escape') {
        this.pauseQueued = true;
      }
      if (code === 'KeyM') {
        this.muteQueued = true;
      }
    }
    this.keys.add(code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _updatePointer(clientX, clientY) {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerX = clientX - rect.left;
    this.pointerY = clientY - rect.top;
    this.pointerActive = true;
  }

  _onPointerMove(e) {
    this._updatePointer(e.clientX, e.clientY);
  }

  _onPointerDown(e) {
    this._updatePointer(e.clientX, e.clientY);
  }

  _onTouchMove(e) {
    if (e.touches && e.touches.length > 0) {
      e.preventDefault();
      this._updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    }
  }

  queuePulse() {
    this.pulseQueued = true;
  }

  consumePulse() {
    const v = this.pulseQueued;
    this.pulseQueued = false;
    return v;
  }

  consumePause() {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }

  consumeMute() {
    const v = this.muteQueued;
    this.muteQueued = false;
    return v;
  }

  getRotationAxis() {
    let axis = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) axis -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) axis += 1;
    return axis;
  }

  getTargetAngle(cx, cy) {
    if (!this.pointerActive) return null;
    const dx = this.pointerX - cx;
    const dy = this.pointerY - cy;
    if (dx * dx + dy * dy < 16) return null;
    return Math.atan2(dy, dx);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.canvas) {
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('touchmove', this._onTouchMove);
    }
  }
}
