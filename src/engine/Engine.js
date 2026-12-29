import { CONFIG } from '../config.js';

export class Engine {
  constructor(canvas, { onUpdate, onRender } = {}) {
    if (!canvas) {
      throw new Error('Engine requires a valid canvas element.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (!this.ctx) {
      throw new Error('Unable to acquire 2D rendering context.');
    }

    this.width = CONFIG.WIDTH;
    this.height = CONFIG.HEIGHT;
    this.dpr = 1;

    this.onUpdate = onUpdate || (() => {});
    this.onRender = onRender || (() => {});

    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;

    this._handleResize = this.resize.bind(this);
    this._loop = this._loop.bind(this);

    this.resize();
    window.addEventListener('resize', this._handleResize);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clientToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return { x: 0, y: 0 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * this.width,
      y: ((clientY - rect.top) / rect.height) * this.height,
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._handleResize);
  }

  _loop(now) {
    if (!this.running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);
    this.elapsed += dt;

    this._fpsFrames += 1;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    this.onUpdate(dt, this.elapsed);

    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.onRender(this.ctx, this.width, this.height, this.elapsed);
    this.ctx.restore();

    this.rafId = requestAnimationFrame(this._loop);
  }
}
