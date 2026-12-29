import { CONFIG } from '../config.js';

export class HazardSystem {
  constructor() {
    this.hazards = [];
    this.overheatFlash = 0;
  }

  loadLevel(levelConfig) {
    this.hazards = (levelConfig?.hazards || []).map((h, idx) => ({
      ...h,
      timer: (idx * 1.7) % (h.cycleSeconds || 6),
      state: 'dormant', // dormant | charging | active
      intensity: 0,
    }));
    this.overheatFlash = 0;
  }

  update(dt, { bolometer, generatorOverloaded = false } = {}) {
    let hazardHeat = 0;
    let activeFlareCount = 0;

    for (const h of this.hazards) {
      h.timer = (h.timer + dt) % h.cycleSeconds;
      const activeStart = h.cycleSeconds - h.activeSeconds;
      const chargeStart = Math.max(0, activeStart - 1.2);

      if (h.timer >= activeStart) {
        h.state = 'active';
        const progress = (h.timer - activeStart) / h.activeSeconds;
        h.intensity = Math.sin(progress * Math.PI);
        activeFlareCount += 1;

        if (bolometer) {
          const hit = bolometer.getBeamHit(h.x, h.y, h.radius);
          if (hit.hit) {
            const scanMult = bolometer.scanning ? 1.25 : 0.45;
            hazardHeat += h.heatSpike * (0.4 + h.intensity * 0.6) * scanMult;
          }
        }
      } else if (h.timer >= chargeStart) {
        h.state = 'charging';
        h.intensity = (h.timer - chargeStart) / Math.max(0.1, activeStart - chargeStart);
      } else {
        h.state = 'dormant';
        h.intensity = 0;
      }
    }

    const isCritical = Boolean(bolometer?.overheated) || generatorOverloaded;
    this.overheatFlash = isCritical
      ? Math.min(1, this.overheatFlash + dt * 3.5)
      : Math.max(0, this.overheatFlash - dt * 2.5);

    return {
      hazardHeat,
      activeFlareCount,
    };
  }

  renderHazards(ctx, elapsed) {
    for (const h of this.hazards) {
      ctx.save();

      // Industrial vent housing
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = '#182230';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = h.state === 'active' ? CONFIG.COLORS.thermalCrit : '#475569';
      ctx.stroke();

      // Vent louver bars
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      for (let i = -10; i <= 10; i += 6) {
        ctx.beginPath();
        ctx.moveTo(h.x - 14, h.y + i);
        ctx.lineTo(h.x + 14, h.y + i);
        ctx.stroke();
      }

      if (h.state === 'charging') {
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.35 + h.intensity * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * (0.65 + h.intensity * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (h.state === 'active') {
        const pulse = 1 + Math.sin(elapsed * 22) * 0.08;
        const flareR = h.radius * (1.15 + h.intensity * 0.45) * pulse;
        const grad = ctx.createRadialGradient(h.x, h.y, 6, h.x, h.y, flareR);
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.85 * h.intensity})`);
        grad.addColorStop(0.45, `rgba(239, 68, 68, ${0.65 * h.intensity})`);
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, flareR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  renderThermalOverlay(ctx, width, height, { bolometer, generatorOverloaded, elapsed }) {
    if (this.overheatFlash <= 0.01) return;

    ctx.save();
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 9);
    const edgeAlpha = 0.22 * this.overheatFlash * pulse;
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.3,
      width / 2,
      height / 2,
      width * 0.65
    );
    vignette.addColorStop(0, 'rgba(239, 68, 68, 0)');
    vignette.addColorStop(1, `rgba(239, 68, 68, ${edgeAlpha})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // Recovery guidance banner
    if (bolometer?.overheated || generatorOverloaded) {
      const msg = bolometer?.overheated
        ? `SENSOR OVERHEATED (${Math.round(bolometer.temperature)}°C) — HOLD C / RMB TO COOL BELOW ${bolometer.recoveryTemp}°C`
        : 'GENERATOR COIL OVERLOAD — ENGAGE BRAKE (S / SPACE) TO REDUCE RPM';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(width / 2 - 330, 68, 660, 32);
      ctx.strokeStyle = CONFIG.COLORS.thermalCrit;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(width / 2 - 330, 68, 660, 32);

      ctx.fillStyle = '#fca5a5';
      ctx.font = '700 13px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(msg, width / 2, 89);
    }
    ctx.restore();
  }
}
