export class InputManager {
  constructor(engine) {
    this.engine = engine;
    this.canvas = engine.canvas;

    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    this.mouse = {
      x: engine.width / 2,
      y: engine.height / 2,
      down: false,
      rightDown: false,
      justPressed: false,
      justReleased: false,
      wheelDelta: 0,
      inside: false,
    };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onMouseLeave = this._onMouseLeave.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onContextMenu = this._onContextMenu.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    this.canvas.addEventListener('mouseleave', this._onMouseLeave);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  wasKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  isThrottleHeld() {
    return this.isKeyDown('KeyW') || this.isKeyDown('ArrowUp');
  }

  isBrakeHeld() {
    return this.isKeyDown('KeyS') || this.isKeyDown('ArrowDown') || this.isKeyDown('Space');
  }

  isCoolantHeld() {
    return (
      this.isKeyDown('KeyC') ||
      this.isKeyDown('ShiftLeft') ||
      this.isKeyDown('ShiftRight') ||
      this.mouse.rightDown
    );
  }

  isSpotlightLeftHeld() {
    return this.isKeyDown('KeyQ') || this.isKeyDown('KeyA') || this.isKeyDown('ArrowLeft');
  }

  isSpotlightRightHeld() {
    return this.isKeyDown('KeyE') || this.isKeyDown('KeyD') || this.isKeyDown('ArrowRight');
  }

  wasPausePressed() {
    return this.wasKeyPressed('Escape') || this.wasKeyPressed('KeyP');
  }

  wasRestartPressed() {
    return this.wasKeyPressed('KeyR');
  }

  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
    this.mouse.wheelDelta = 0;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.canvas.removeEventListener('mouseleave', this._onMouseLeave);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
  }

  _onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.keysDown.has(e.code)) {
      this.keysPressed.add(e.code);
    }
    this.keysDown.add(e.code);
  }

  _onKeyUp(e) {
    this.keysDown.delete(e.code);
    this.keysReleased.add(e.code);
  }

  _onMouseMove(e) {
    const pt = this.engine.clientToLogical(e.clientX, e.clientY);
    this.mouse.x = pt.x;
    this.mouse.y = pt.y;
    this.mouse.inside = true;
  }

  _onMouseDown(e) {
    const pt = this.engine.clientToLogical(e.clientX, e.clientY);
    this.mouse.x = pt.x;
    this.mouse.y = pt.y;
    this.mouse.inside = true;
    if (e.button === 0) {
      this.mouse.down = true;
      this.mouse.justPressed = true;
    } else if (e.button === 2) {
      this.mouse.rightDown = true;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      if (this.mouse.down) {
        this.mouse.justReleased = true;
      }
      this.mouse.down = false;
    } else if (e.button === 2) {
      this.mouse.rightDown = false;
    }
  }

  _onMouseLeave() {
    this.mouse.inside = false;
  }

  _onWheel(e) {
    e.preventDefault();
    this.mouse.wheelDelta += Math.sign(e.deltaY);
  }

  _onContextMenu(e) {
    e.preventDefault();
  }

  _onBlur() {
    this.keysDown.clear();
    this.mouse.down = false;
    this.mouse.rightDown = false;
  }
}
