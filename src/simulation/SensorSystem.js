import { CONFIG } from '../config.js';
import { BolometerSensor } from './BolometerSensor.js';
import { SpotlightSystem } from './SpotlightSystem.js';
import { ThermalTarget } from './ThermalTarget.js';

export class SensorSystem {
  constructor() {
    this.bolometer = new BolometerSensor(640, 626);
    this.spotlight = new SpotlightSystem(880, 60);
    this.targets = [];
    this.pingEffects = [];
    this.newlyDetectedThisFrame = 0;
  }

  loadLevel(levelConfig) {
    this.bolometer.reset(levelConfig?.bolometer || {});
    this.spotlight.reset(levelConfig?.spotlight || {});
    this.targets = (levelConfig?.targets || []).map((t) => new ThermalTarget(t));
    this.pingEffects = [];
    this.newlyDetectedThisFrame = 0;
  }

  update(
    dt,
    {
      aimX = 640,
      aimY = 360,
      scanHeld = false,
      coolHeld = false,
      rotateLeft = false,
      rotateRight = false,
      hasPower = true,
      extraHazardHeat = 0,
    } = {}
  ) {
    this.spotlight.update(dt, { rotateLeft, rotateRight });

    let ambientHeat = extraHazardHeat;
    let bestSignal = 0;
    this.newlyDetectedThisFrame = 0;

    for (const target of this.targets) {
      const res = target.update(dt, {
        bolometer: this.bolometer,
        spotlight: this.spotlight,
      });
      ambientHeat += res.radiatedHeat;

      if (res.newlyDetected) {
        this.newlyDetectedThisFrame += 1;
        this.pingEffects.push({
          x: target.x,
          y: target.y,
          radius: target.radius,
          maxRadius: target.radius + 54,
          life: 0.65,
          maxLife: 0.65,
        });
      }

      if (!target.detected) {
        const hit = this.bolometer.getBeamHit(target.x, target.y, target.radius + 36);
        if (hit.hit) {
          bestSignal = Math.max(bestSignal, hit.intensity);
        }
      }
    }

    this.bolometer.signalStrength = bestSignal;
    this.bolometer.update(dt, {
      aimX,
      aimY,
      scanHeld,
      coolHeld,
      ambientHeat,
      hasPower,
    });

    for (let i = this.pingEffects.length - 1; i >= 0; i--) {
      const fx = this.pingEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.pingEffects.splice(i, 1);
      }
    }

    return this.getStatus();
  }

  getStatus() {
    const detectedCount = this.targets.filter((t) => t.detected).length;
    return {
      detectedCount,
      totalTargets: this.targets.length,
      allDetected: this.targets.length > 0 && detectedCount >= this.targets.length,
      newlyDetected: this.newlyDetectedThisFrame,
      temperature: this.bolometer.temperature,
      coolant: this.bolometer.coolant,
      overheated: this.bolometer.overheated,
      scanning: this.bolometer.scanning,
      cooling: this.bolometer.cooling,
      signalStrength: this.bolometer.signalStrength,
    };
  }

  renderBackground(ctx) {
    this.spotlight.render(ctx);
    for (const target of this.targets) {
      target.render(ctx);
    }

    // Expanding detection confirmation rings
    for (const fx of this.pingEffects) {
      const t = 1 - fx.life / fx.maxLife;
      const r = fx.radius + (fx.maxRadius - fx.radius) * t;
      ctx.save();
      ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - t) * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  renderForeground(ctx, elapsed, aimX, aimY, hasPower = true) {
    this.bolometer.render(ctx, elapsed);
    this._renderReticle(ctx, aimX, aimY, hasPower);
  }

  _renderReticle(ctx, x, y, hasPower) {
    const b = this.bolometer;
    ctx.save();

    const ringColor = b.overheated
      ? CONFIG.COLORS.thermalCrit
      : !hasPower
        ? CONFIG.COLORS.textDim
        : b.cooling
          ? '#67e8f9'
          : b.scanning
            ? CONFIG.COLORS.copperGlow
            : CONFIG.COLORS.cyan;

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.moveTo(x - 24, y);
    ctx.lineTo(x - 10, y);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 24, y);
    ctx.moveTo(x, y - 24);
    ctx.lineTo(x, y - 10);
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y + 24);
    ctx.stroke();

    // Thermal proximity signal arc
    if (b.signalStrength > 0.05 && !b.overheated) {
      ctx.strokeStyle = CONFIG.COLORS.thermalHot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + b.signalStrength * Math.PI * 2);
      ctx.stroke();
    }

    // Micro status badge near reticle
    let badge = '';
    if (b.overheated) badge = 'OVERHEAT';
    else if (!hasPower) badge = 'LOW POWER';
    else if (b.cooling) badge = 'COOLING';

    if (badge) {
      ctx.fillStyle = b.overheated ? CONFIG.COLORS.thermalCrit : CONFIG.COLORS.cyan;
      ctx.font = '700 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(badge, x, y + 36);
    }

    ctx.restore();
  }
}
