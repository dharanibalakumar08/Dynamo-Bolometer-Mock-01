import { CONFIG } from '../config.js';

export class HudRenderer {
  render(ctx, width, height, { level, telemetry, sensorStatus, timeRemaining, muted }) {
    ctx.save();

    // Top industrial telemetry header
    ctx.fillStyle = 'rgba(9, 14, 22, 0.9)';
    ctx.fillRect(0, 0, width, 54);
    ctx.fillStyle = '#24344a';
    ctx.fillRect(0, 53, width, 2);

    // Level badge
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LVL ${level.id}: ${level.name.toUpperCase()}`, 18, 24);

    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(
      `RPM ${Math.round(telemetry.rpm)} (${telemetry.optimalMin}-${telemetry.optimalMax})  |  ${Math.round(
        telemetry.outputKw
      )} kW`,
      18,
      42
    );

    // Energy Goal Bar
    const energyPct = Math.min(1, telemetry.totalEnergy / Math.max(1, level.energyGoal));
    this._drawMeter(ctx, 320, 12, 230, 30, 'ENERGY GOAL', energyPct, {
      fill: energyPct >= 1 ? CONFIG.COLORS.safe : CONFIG.COLORS.copperGlow,
      valueText: `${telemetry.totalEnergy.toFixed(0)}/${level.energyGoal} kWh`,
    });

    // Thermal Targets Pill
    const targetDone = sensorStatus.allDetected;
    ctx.fillStyle = '#111927';
    ctx.fillRect(574, 12, 165, 30);
    ctx.strokeStyle = targetDone ? CONFIG.COLORS.safe : '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(574, 12, 165, 30);
    ctx.fillStyle = targetDone ? CONFIG.COLORS.safe : CONFIG.COLORS.cyan;
    ctx.font = '700 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`TARGETS: ${sensorStatus.detectedCount} / ${sensorStatus.totalTargets}`, 574 + 82, 32);

    // Turbine Integrity Bar
    const intPct = telemetry.integrity / 100;
    this._drawMeter(ctx, 760, 12, 195, 30, 'INTEGRITY', intPct, {
      fill: intPct < 0.35 ? CONFIG.COLORS.thermalCrit : intPct < 0.65 ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.safe,
      valueText: `${Math.round(telemetry.integrity)}%`,
    });

    // Shift Countdown Timer
    const lowTime = timeRemaining <= 20;
    ctx.fillStyle = lowTime ? 'rgba(127, 29, 29, 0.7)' : '#111927';
    ctx.fillRect(976, 12, 118, 30);
    ctx.strokeStyle = lowTime ? CONFIG.COLORS.thermalCrit : '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(976, 12, 118, 30);
    ctx.fillStyle = lowTime ? '#fca5a5' : CONFIG.COLORS.text;
    ctx.font = '700 15px Consolas, monospace';
    ctx.textAlign = 'center';
    const mins = Math.floor(timeRemaining / 60);
    const secs = Math.floor(timeRemaining % 60)
      .toString()
      .padStart(2, '0');
    ctx.fillText(`${mins}:${secs}`, 976 + 59, 32);

    // Quick status badges (Audio / Pause)
    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '600 11px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${muted ? 'AUDIO: OFF' : 'AUDIO: ON'}  |  [P] PAUSE  |  [R] RESET`, width - 18, 31);

    // Bottom control legend & level hint bar
    ctx.fillStyle = 'rgba(9, 14, 22, 0.86)';
    ctx.fillRect(0, height - 34, width, 34);
    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '500 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(level.hint || 'W: THROTTLE | S/SPACE: BRAKE | Q/E: SPOTLIGHT | LMB: SCAN | C/RMB: COOL', width / 2, height - 13);

    ctx.restore();
  }

  _drawMeter(ctx, x, y, w, h, label, pct, { fill, valueText }) {
    ctx.fillStyle = '#111927';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    const barW = Math.max(0, Math.min(w - 8, (w - 8) * pct));
    ctx.fillStyle = fill;
    ctx.fillRect(x + 4, y + h - 9, barW, 5);

    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '600 10px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 14);

    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = '700 11px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 6, y + 14);
  }
}
