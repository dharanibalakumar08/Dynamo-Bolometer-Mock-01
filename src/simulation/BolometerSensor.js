import { CONFIG } from '../config.js';

export class BolometerSensor {
  constructor(x = 640, y = 626) {
    this.x = x;
    this.y = y;
    this.reset();
  }

  reset(options = {}) {
    this.angle = -Math.PI * 0.35;
    this.range = options.range ?? 560;
    this.beamHalfAngle = options.beamHalfAngle ?? 0.13;
    this.temperature = 24; // 24..100 C
    this.maxTemp = 100;
    this.recoveryTemp = 60;
    this.coolant = 100; // 0..100 %
    this.overheated = false;
    this.scanning = false;
    this.cooling = false;
    this.signalStrength = 0; // 0..1
    this.mistParticles = [];
  }

  getBeamHit(targetX, targetY, targetRadius = 24) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.range + targetRadius || dist < 1) {
      return { hit: false, dist, intensity: 0 };
    }

    const angleToTarget = Math.atan2(dy, dx);
    let diff = angleToTarget - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const angularAllowance = this.beamHalfAngle + Math.atan2(targetRadius, dist);
    if (Math.abs(diff) <= angularAllowance) {
      const angFactor = 1 - Math.abs(diff) / angularAllowance;
      const distFactor = 1 - Math.min(1, dist / (this.range + targetRadius)) * 0.4;
      return { hit: true, dist, intensity: Math.max(0, Math.min(1, angFactor * distFactor)) };
    }
    return { hit: false, dist, intensity: 0 };
  }

  update(dt, { aimX, aimY, scanHeld = false, coolHeld = false, ambientHeat = 0, hasPower = true } = {}) {
    // Smoothly track aim target
    const targetAngle = Math.atan2(aimY - this.y, aimX - this.x);
    let diff = targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += diff * Math.min(1, dt * 14);

    // Active cryo-coolant purge
    this.cooling = Boolean(coolHeld) && this.coolant > 1;
    if (this.cooling) {
      this.coolant = Math.max(0, this.coolant - 34 * dt);
      this.temperature = Math.max(22, this.temperature - 44 * dt);
      if (Math.random() < 0.65) {
        this._spawnMist();
      }
    } else {
      this.coolant = Math.min(100, this.coolant + 11 * dt);
    }

    // Scanning requires power and non-overheated sensor
    this.scanning = Boolean(scanHeld) && hasPower && !this.overheated && !this.cooling;

    // Thermal balance
    let heatRate = ambientHeat;
    if (this.scanning) {
      heatRate += 13.5;
    }
    const passiveCooling = 6.2;
    this.temperature = Math.max(22, Math.min(this.maxTemp, this.temperature + (heatRate - passiveCooling) * dt));

    if (this.temperature >= this.maxTemp) {
      this.overheated = true;
      this.scanning = false;
    } else if (this.overheated && this.temperature <= this.recoveryTemp) {
      this.overheated = false;
    }

    // Update cryo mist particles
    for (let i = this.mistParticles.length - 1; i >= 0; i--) {
      const p = this.mistParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 18 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.mistParticles.splice(i, 1);
      }
    }
  }

  _spawnMist() {
    const spread = (Math.random() - 0.5) * 1.4;
    const speed = 45 + Math.random() * 55;
    this.mistParticles.push({
      x: this.x + Math.cos(this.angle) * 24,
      y: this.y + Math.sin(this.angle) * 24,
      vx: Math.cos(this.angle + spread) * speed,
      vy: Math.sin(this.angle + spread) * speed - 18,
      r: 5 + Math.random() * 6,
      life: 0.45 + Math.random() * 0.25,
    });
  }

  render(ctx, elapsed) {
    const { x, y } = this;

    ctx.save();

    // 1. Radiant bolometer beam cone
    if (!this.overheated) {
      const beamLen = this.scanning ? this.range : this.range * 0.55;
      const alpha = this.scanning ? 0.24 : 0.08;
      const beamGrad = ctx.createRadialGradient(x, y, 22, x, y, beamLen);
      const beamColor =
        this.temperature > 78
          ? `rgba(239, 68, 68, ${alpha})`
          : this.scanning
            ? `rgba(251, 191, 36, ${alpha})`
            : `rgba(34, 211, 238, ${alpha})`;
      beamGrad.addColorStop(0, beamColor);
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, beamLen, this.angle - this.beamHalfAngle, this.angle + this.beamHalfAngle);
      ctx.closePath();
      ctx.fill();

      // Centerline optical guide
      ctx.strokeStyle = this.scanning
        ? 'rgba(251, 191, 36, 0.45)'
        : 'rgba(34, 211, 238, 0.22)';
      ctx.lineWidth = this.scanning ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(this.angle) * beamLen, y + Math.sin(this.angle) * beamLen);
      ctx.stroke();
    }

    // 2. Cryo-coolant mist particles
    for (const p of this.mistParticles) {
      ctx.fillStyle = `rgba(165, 243, 252, ${Math.min(0.45, p.life * 0.7)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Articulated bolometer turret barrel
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);

    ctx.fillStyle = '#253347';
    ctx.fillRect(0, -11, 36, 22);
    ctx.strokeStyle = '#5a708c';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -11, 36, 22);

    // Radiant bolometer aperture lens
    const lensColor = this.overheated
      ? CONFIG.COLORS.thermalCrit
      : this.cooling
        ? '#67e8f9'
        : this.scanning
          ? CONFIG.COLORS.copperGlow
          : CONFIG.COLORS.cyan;
    ctx.fillStyle = lensColor;
    ctx.fillRect(32, -8, 6, 16);
    ctx.restore();

    // 4. Turret base pedestal
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#182332';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.overheated
      ? `rgba(239, 68, 68, ${0.5 + 0.5 * Math.sin(elapsed * 14)})`
      : '#4e637d';
    ctx.stroke();

    // 5. Compact thermal & coolant bars next to turret
    const bx = x + 36;
    const by = y - 16;
    ctx.fillStyle = '#090e16';
    ctx.fillRect(bx, by, 108, 32);
    ctx.strokeStyle = '#33465f';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, 108, 32);

    // Temp bar
    const tempPct = (this.temperature - 22) / (this.maxTemp - 22);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 6, by + 6, 96, 7);
    ctx.fillStyle =
      this.temperature > 80 ? CONFIG.COLORS.thermalCrit : this.temperature > 58 ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.safe;
    ctx.fillRect(bx + 6, by + 6, Math.max(0, Math.min(96, 96 * tempPct)), 7);

    // Coolant bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 6, by + 18, 96, 7);
    ctx.fillStyle = CONFIG.COLORS.cyan;
    ctx.fillRect(bx + 6, by + 18, Math.max(0, Math.min(96, 96 * (this.coolant / 100))), 7);

    ctx.restore();
  }
}
