import { CONFIG } from '../config.js';

export class ThermalTarget {
  constructor({ id, x, y, radius = 26, heatOutput = 18, driftRadius = 0, driftSpeed = 0, hidden = true } = {}) {
    this.id = id;
    this.originX = x;
    this.originY = y;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.heatOutput = heatOutput;
    this.driftRadius = driftRadius;
    this.driftSpeed = driftSpeed;
    this.hidden = hidden;

    this.phase = Math.random() * Math.PI * 2;
    this.visibility = hidden ? 0 : 1; // 0..1
    this.scanProgress = 0; // 0..100
    this.detected = false;
    this.isBeingScanned = false;
  }

  update(dt, { bolometer, spotlight }) {
    this.phase += dt * (1.8 + this.driftSpeed);
    if (this.driftRadius > 0 && !this.detected) {
      this.x = this.originX + Math.cos(this.phase * 0.7) * this.driftRadius;
      this.y = this.originY + Math.sin(this.phase * 0.9) * (this.driftRadius * 0.6);
    }

    const light = spotlight ? spotlight.getIllumination(this.x, this.y, this.radius) : 0;
    const beam = bolometer ? bolometer.getBeamHit(this.x, this.y, this.radius) : { hit: false, intensity: 0 };

    if (this.detected) {
      this.visibility = 1;
      this.isBeingScanned = false;
      return { radiatedHeat: 0, newlyDetected: false };
    }

    // Visibility rises under spotlight or bolometer sweep, fades back into shadow if hidden
    const targetVis = this.hidden ? Math.max(light, beam.hit ? beam.intensity * 0.75 : 0) : 1;
    if (targetVis > this.visibility) {
      this.visibility = Math.min(1, this.visibility + dt * 3.5);
    } else if (this.hidden) {
      this.visibility = Math.max(0.04, this.visibility - dt * 0.65);
    }

    let radiatedHeat = 0;
    let newlyDetected = false;
    this.isBeingScanned = false;

    if (beam.hit && bolometer.scanning) {
      this.isBeingScanned = true;
      const spotlightBonus = light > 0.15 ? 1.45 : 1.0;
      const scanRate = (28 + beam.intensity * 32) * spotlightBonus;
      this.scanProgress = Math.min(100, this.scanProgress + scanRate * dt);
      radiatedHeat = this.heatOutput * (0.55 + beam.intensity * 0.65);

      if (this.scanProgress >= 100) {
        this.detected = true;
        this.visibility = 1;
        newlyDetected = true;
      }
    } else if (this.scanProgress > 0) {
      this.scanProgress = Math.max(0, this.scanProgress - 8 * dt);
    }

    return { radiatedHeat, newlyDetected };
  }

  render(ctx) {
    const { x, y, radius } = this;
    const vis = this.detected ? 1 : this.visibility;
    if (vis <= 0.03) return;

    ctx.save();
    ctx.globalAlpha = vis;

    // Thermal aura glow
    const pulse = 1 + Math.sin(this.phase * 2.5) * 0.12;
    const glowGrad = ctx.createRadialGradient(x, y, 4, x, y, radius * 1.65 * pulse);
    if (this.detected) {
      glowGrad.addColorStop(0, 'rgba(16, 185, 129, 0.75)');
      glowGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else {
      glowGrad.addColorStop(0, 'rgba(255, 87, 34, 0.85)');
      glowGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.35)');
      glowGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    }

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Core heat node
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = this.detected ? CONFIG.COLORS.safe : '#fef08a';
    ctx.fill();

    // Scan lock progress ring
    if (this.scanProgress > 0 && !this.detected) {
      ctx.strokeStyle = CONFIG.COLORS.copperGlow;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, -Math.PI / 2, -Math.PI / 2 + (this.scanProgress / 100) * Math.PI * 2);
      ctx.stroke();
    } else if (this.detected) {
      ctx.strokeStyle = CONFIG.COLORS.safe;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
