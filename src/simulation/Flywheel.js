import { CONFIG } from '../config.js';

export class Flywheel {
  constructor(x = 440, y = 385, radius = 154) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.reset();
  }

  reset(options = {}) {
    this.angle = 0;
    this.rpm = options.initialRpm ?? 0;
    this.maxRpm = options.maxRpm ?? 1200;
    this.optimalMin = options.optimalMin ?? 520;
    this.optimalMax = options.optimalMax ?? 840;
    this.throttlePower = options.throttlePower ?? 340; // RPM/s^2 equivalent
    this.brakePower = options.brakePower ?? 460;
    this.drag = options.drag ?? 0.32;
    this.brakeActive = false;
    this.throttleActive = false;
    this.brakeHeat = 0; // 0..100
    this.sparks = [];
  }

  getNormalizedSpeed() {
    return Math.min(Math.abs(this.rpm) / this.maxRpm, 1);
  }

  isInOptimalBand() {
    return this.rpm >= this.optimalMin && this.rpm <= this.optimalMax;
  }

  update(dt, { throttle = false, brake = false, externalTorque = 0 } = {}) {
    this.throttleActive = Boolean(throttle);
    this.brakeActive = Boolean(brake);

    let accel = externalTorque;
    if (this.throttleActive) {
      accel += this.throttlePower;
    }

    // Bearing & fluid drag
    accel -= this.rpm * this.drag;

    // Mechanical/magnetic caliper braking opposes rotation
    if (this.brakeActive) {
      const sign = Math.sign(this.rpm);
      if (Math.abs(this.rpm) < this.brakePower * dt) {
        this.rpm = 0;
      } else {
        accel -= sign * this.brakePower;
      }
      if (Math.abs(this.rpm) > 80) {
        this.brakeHeat = Math.min(100, this.brakeHeat + (18 + this.getNormalizedSpeed() * 35) * dt);
        if (Math.random() < 0.45) {
          this._spawnSpark();
        }
      }
    } else {
      this.brakeHeat = Math.max(0, this.brakeHeat - 22 * dt);
    }

    this.rpm += accel * dt;
    this.rpm = Math.max(-this.maxRpm * 0.6, Math.min(this.maxRpm * 1.15, this.rpm));

    const angularVelocity = (this.rpm / 60) * Math.PI * 2;
    this.angle = (this.angle + angularVelocity * dt) % (Math.PI * 2);

    // Update brake sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 260 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }

  _spawnSpark() {
    const dir = this.rpm >= 0 ? 1 : -1;
    this.sparks.push({
      x: this.x + (Math.random() - 0.5) * 18,
      y: this.y - this.radius + 4,
      vx: dir * (70 + Math.random() * 140),
      vy: -30 - Math.random() * 70,
      life: 0.22 + Math.random() * 0.2,
    });
  }

  render(ctx) {
    const { x, y, radius } = this;

    // 1. Optimal RPM outer telemetry arc
    const startArc = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const optStart = startArc + (this.optimalMin / this.maxRpm) * sweep;
    const optEnd = startArc + (this.optimalMax / this.maxRpm) * sweep;
    const curRatio = Math.max(0, Math.min(1, this.rpm / this.maxRpm));
    const curEnd = startArc + curRatio * sweep;

    ctx.save();
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(47, 63, 86, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, radius + 18, startArc, startArc + sweep);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, radius + 18, optStart, optEnd);
    ctx.stroke();

    ctx.strokeStyle = this.isInOptimalBand()
      ? CONFIG.COLORS.safe
      : this.rpm > this.optimalMax
        ? CONFIG.COLORS.thermalCrit
        : CONFIG.COLORS.cyan;
    ctx.beginPath();
    ctx.arc(x, y, radius + 18, startArc, curEnd);
    ctx.stroke();
    ctx.restore();

    // 2. Rotating flywheel body
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);

    // Outer steel rim
    const rimGrad = ctx.createRadialGradient(0, 0, radius - 34, 0, 0, radius);
    rimGrad.addColorStop(0, '#1e293b');
    rimGrad.addColorStop(0.6, '#3b4f6b');
    rimGrad.addColorStop(0.88, '#64748b');
    rimGrad.addColorStop(1, '#1e293b');

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // Inner cutout
    ctx.beginPath();
    ctx.arc(0, 0, radius - 26, 0, Math.PI * 2);
    ctx.fillStyle = '#0c131d';
    ctx.fill();

    // 8 machined spokes / hydro vanes
    const spokeCount = 8;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#33465f';
      ctx.fillRect(28, -9, radius - 52, 18);
      ctx.fillStyle = '#526b8a';
      ctx.fillRect(32, -6, radius - 60, 4);

      // Rim rivet bolt
      ctx.beginPath();
      ctx.arc(radius - 13, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? CONFIG.COLORS.copper : '#94a3b8';
      ctx.fill();
      ctx.restore();
    }

    // Center hub
    const hubGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, 44);
    hubGrad.addColorStop(0, '#7c93b0');
    hubGrad.addColorStop(0.6, '#334155');
    hubGrad.addColorStop(1, '#182230');
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Shaft keycap
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.fill();

    ctx.restore();

    // 3. Top brake caliper assembly
    const clampOffset = this.brakeActive ? 4 : 0;
    const heatRatio = this.brakeHeat / 100;
    ctx.save();
    ctx.fillStyle = '#253347';
    ctx.fillRect(x - 32, y - radius - 16 + clampOffset, 64, 24);
    ctx.strokeStyle = this.brakeActive ? CONFIG.COLORS.copperGlow : '#4e637d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 32, y - radius - 16 + clampOffset, 64, 24);

    if (heatRatio > 0.05) {
      ctx.fillStyle = `rgba(239, 68, 68, ${heatRatio * 0.75})`;
      ctx.fillRect(x - 24, y - radius + 2 + clampOffset, 48, 6);
    }
    ctx.restore();

    // 4. Brake sparks
    for (const s of this.sparks) {
      ctx.fillStyle = `rgba(251, 191, 36, ${Math.min(1, s.life * 3)})`;
      ctx.fillRect(s.x, s.y, 3, 3);
    }
  }
}
