import { CONFIG } from '../config.js';

export class HudRenderer {
  render(ctx, width, height, { level, telemetry, objectiveItems, timeRemaining, muted }) {
    ctx.save();

    // Top industrial telemetry header
    ctx.fillStyle = 'rgba(9, 14, 22, 0.92)';
    ctx.fillRect(0, 0, width, 56);
    ctx.fillStyle = '#24344a';
    ctx.fillRect(0, 55, width, 2);

    // Level badge + RPM/kW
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
      43
    );

    // Dynamic Mission Objectives Area (x: 295 .. 785)
    const items = objectiveItems || [];
    const areaX = 295;
    const areaW = 490;
    const gap = 8;
    const count = Math.max(1, items.length);
    const meterW = (areaW - gap * (count - 1)) / count;

    items.forEach((item, idx) => {
      const mx = areaX + idx * (meterW + gap);
      this._drawMeter(ctx, mx, 11, meterW, 34, item.label, item.pct, {
        fill: item.done ? CONFIG.COLORS.safe : CONFIG.COLORS.cyan,
        valueText: item.done ? 'DONE' : item.valueText,
      });
    });

    // Turbine Integrity Bar
    const intPct = telemetry.integrity / 100;
    this._drawMeter(ctx, 800, 11, 165, 34, 'INTEGRITY', intPct, {
      fill: intPct < 0.35 ? CONFIG.COLORS.thermalCrit : intPct < 0.65 ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.safe,
      valueText: `${Math.round(telemetry.integrity)}%`,
    });

    // Shift Countdown Timer
    const lowTime = timeRemaining <= 20;
    ctx.fillStyle = lowTime ? 'rgba(127, 29, 29, 0.7)' : '#111927';
    ctx.fillRect(978, 11, 96, 34);
    ctx.strokeStyle = lowTime ? CONFIG.COLORS.thermalCrit : '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(978, 11, 96, 34);
    ctx.fillStyle = lowTime ? '#fca5a5' : CONFIG.COLORS.text;
    ctx.font = '700 15px Consolas, monospace';
    ctx.textAlign = 'center';
    const mins = Math.floor(timeRemaining / 60);
    const secs = Math.floor(timeRemaining % 60)
      .toString()
      .padStart(2, '0');
    ctx.fillText(`${mins}:${secs}`, 978 + 48, 33);

    // Quick status badges
    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '600 11px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${muted ? 'AUDIO: OFF' : 'AUDIO: ON'} | [P] PAUSE | [R] RESET`, width - 16, 32);

    // Bottom control legend & mission hint bar
    ctx.fillStyle = 'rgba(9, 14, 22, 0.88)';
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
    ctx.strokeStyle = pct >= 1 ? CONFIG.COLORS.safe : '#33465f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    const barW = Math.max(0, Math.min(w - 8, (w - 8) * pct));
    ctx.fillStyle = fill;
    ctx.fillRect(x + 4, y + h - 9, barW, 5);

    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '600 10px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 15);

    ctx.fillStyle = pct >= 1 ? CONFIG.COLORS.safe : CONFIG.COLORS.text;
    ctx.font = '700 11px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 6, y + 15);
  }
}
