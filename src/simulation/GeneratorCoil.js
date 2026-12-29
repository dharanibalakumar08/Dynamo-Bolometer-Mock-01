import { CONFIG } from '../config.js';

export class GeneratorCoil {
  constructor(x = 178, y = 458) {
    this.x = x;
    this.y = y;
    this.reset();
  }

  reset(options = {}) {
    this.maxOutputKw = options.maxOutputKw ?? 850;
    this.outputKw = 0;
    this.totalEnergy = 0; // kWh-like game units
    this.voltage = 0;
    this.efficiency = 0;
    this.coilTemp = 24; // 24..100 C
    this.isOverloaded = false;
    this.pulseOffset = 0;
  }

  update(dt, flywheel) {
    const forwardRpm = Math.max(0, flywheel.rpm);
    const speedRatio = Math.min(1.15, forwardRpm / flywheel.maxRpm);

    if (forwardRpm < 40) {
      this.outputKw = 0;
      this.voltage = 0;
      this.efficiency = 0;
    } else {
      const inBand = flywheel.isInOptimalBand();
      const overspeed = forwardRpm > flywheel.optimalMax;
      this.efficiency = inBand ? 1.0 : overspeed ? 0.78 : 0.65;
      this.outputKw = speedRatio * this.maxOutputKw * (inBand ? 1.25 : 1.0);
      this.voltage = Math.round(120 + speedRatio * 380);
    }

    // Accumulate generated electrical energy
    this.totalEnergy += (this.outputKw * dt) / 60;

    // Coil thermal load rises under overspeed or heavy output
    const heatGain =
      forwardRpm > flywheel.optimalMax
        ? 16 + (forwardRpm - flywheel.optimalMax) * 0.04
        : (this.outputKw / this.maxOutputKw) * 4.5;
    const cooling = 5.5;
    this.coilTemp = Math.max(24, Math.min(100, this.coilTemp + (heatGain - cooling) * dt));
    this.isOverloaded = this.coilTemp >= 88;

    this.pulseOffset = (this.pulseOffset + dt * (1.2 + speedRatio * 4.5)) % 1;

    return {
      outputKw: this.outputKw,
      totalEnergy: this.totalEnergy,
      coilTemp: this.coilTemp,
      isOverloaded: this.isOverloaded,
    };
  }

  render(ctx, flywheel, elapsed) {
    const { x, y } = this;
    const powerRatio = Math.min(1, this.outputKw / this.maxOutputKw);

    ctx.save();

    // 1. Copper busbar conduit linking flywheel housing to generator coil bank
    ctx.strokeStyle = '#33465f';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x + 62, y);
    ctx.lineTo(flywheel.x - flywheel.radius - 10, y);
    ctx.lineTo(flywheel.x - flywheel.radius - 10, flywheel.y);
    ctx.stroke();

    // Animated current flow along busbar
    if (powerRatio > 0.03) {
      ctx.strokeStyle = this.isOverloaded ? CONFIG.COLORS.thermalCrit : CONFIG.COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 18]);
      ctx.lineDashOffset = -this.pulseOffset * 64;
      ctx.beginPath();
      ctx.moveTo(flywheel.x - flywheel.radius - 10, flywheel.y);
      ctx.lineTo(flywheel.x - flywheel.radius - 10, y);
      ctx.lineTo(x + 62, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Generator chassis housing
    ctx.fillStyle = '#141e2c';
    ctx.fillRect(x - 68, y - 82, 136, 164);
    ctx.strokeStyle = '#3b4f6b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 68, y - 82, 136, 164);

    // 3. Ambient electromagnetic glow behind coils
    if (powerRatio > 0.05) {
      const glow = ctx.createRadialGradient(x, y, 8, x, y, 78);
      glow.addColorStop(
        0,
        this.isOverloaded
          ? `rgba(239, 68, 68, ${0.45 * powerRatio})`
          : `rgba(251, 191, 36, ${0.42 * powerRatio})`
      );
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 84, y - 92, 168, 184);
    }

    // 4. Three stacked copper induction windings
    for (let i = -1; i <= 1; i++) {
      const cy = y + i * 44;
      const coilGrad = ctx.createLinearGradient(x - 46, cy - 14, x + 46, cy + 14);
      coilGrad.addColorStop(0, '#78350f');
      coilGrad.addColorStop(0.5, powerRatio > 0.2 ? '#f59e0b' : '#b45309');
      coilGrad.addColorStop(1, '#78350f');

      ctx.fillStyle = coilGrad;
      ctx.fillRect(x - 46, cy - 13, 92, 26);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1;
      for (let w = -36; w <= 36; w += 12) {
        ctx.beginPath();
        ctx.moveTo(x + w, cy - 13);
        ctx.lineTo(x + w, cy + 13);
        ctx.stroke();
      }
    }

    // 5. High-output electrical arc flicker
    if (powerRatio > 0.65 && Math.sin(elapsed * 28) > 0.25) {
      ctx.strokeStyle = this.isOverloaded ? '#fca5a5' : '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 40, y - 44);
      ctx.lineTo(x + (Math.random() - 0.5) * 32, y);
      ctx.lineTo(x + 36, y + 44);
      ctx.stroke();
    }

    // 6. Compact output readout plate
    ctx.fillStyle = '#090e16';
    ctx.fillRect(x - 58, y + 90, 116, 36);
    ctx.strokeStyle = '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 58, y + 90, 116, 36);

    ctx.fillStyle = this.isOverloaded ? CONFIG.COLORS.thermalCrit : CONFIG.COLORS.copperGlow;
    ctx.font = '700 14px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(this.outputKw)} kW`, x, y + 106);

    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(`${this.voltage}V | ${Math.round(this.coilTemp)}°C`, x, y + 121);

    ctx.restore();
  }
}
