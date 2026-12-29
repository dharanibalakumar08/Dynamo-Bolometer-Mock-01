import { CONFIG } from '../config.js';

export class CoolingSystem {
  constructor() {
    this.components = [];
    this.newlyCooledThisFrame = 0;
    this.activeBeamTarget = null;
  }

  loadLevel(levelConfig) {
    this.components = (levelConfig?.overheatComponents || []).map((c) => ({
      id: c.id,
      name: c.name,
      x: c.x,
      y: c.y,
      radius: c.radius ?? 30,
      temp: c.initialTemp ?? 42,
      heatRate: c.heatRate ?? 2.2,
      coolTarget: c.coolTarget ?? 28,
      dangerLimit: 100,
      cooled: false,
      beingCooled: false,
    }));
    this.newlyCooledThisFrame = 0;
    this.activeBeamTarget = null;
  }

  update(dt, { bolometer, aimX, aimY, coolHeld }) {
    this.newlyCooledThisFrame = 0;
    this.activeBeamTarget = null;
    let meltdown = false;

    for (const comp of this.components) {
      comp.beingCooled = false;
      if (comp.cooled) continue;

      // Check if player is aiming near or sweeping bolometer over this component while holding coolant
      const distToAim = Math.hypot(aimX - comp.x, aimY - comp.y);
      const beamHit = bolometer ? bolometer.getBeamHit(comp.x, comp.y, comp.radius + 18) : { hit: false };
      const targeted = distToAim <= comp.radius + 36 || beamHit.hit;

      if (coolHeld && targeted && bolometer && bolometer.coolant > 1) {
        comp.beingCooled = true;
        this.activeBeamTarget = comp;
        comp.temp = Math.max(comp.coolTarget, comp.temp - 28 * dt);
        if (comp.temp <= comp.coolTarget + 0.2) {
          comp.temp = comp.coolTarget;
          comp.cooled = true;
          this.newlyCooledThisFrame += 1;
        }
      } else {
        comp.temp = Math.min(comp.dangerLimit, comp.temp + comp.heatRate * dt);
        if (comp.temp >= comp.dangerLimit) {
          meltdown = true;
        }
      }
    }

    return this.getStatus(meltdown);
  }

  getStatus(meltdown = false) {
    const cooledCount = this.components.filter((c) => c.cooled).length;
    const maxTemp = this.components.reduce((m, c) => (c.cooled ? m : Math.max(m, c.temp)), 0);
    return {
      cooledCount,
      totalComponents: this.components.length,
      allCooled: this.components.length > 0 && cooledCount >= this.components.length,
      newlyCooled: this.newlyCooledThisFrame,
      meltdown,
      maxTemp,
    };
  }

  render(ctx, bolometer, elapsed) {
    if (this.components.length === 0) return;

    ctx.save();

    // Cryo-coolant stream from bolometer turret to actively cooled component
    if (this.activeBeamTarget && bolometer) {
      const target = this.activeBeamTarget;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bolometer.x, bolometer.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -elapsed * 120;
      ctx.beginPath();
      ctx.moveTo(bolometer.x, bolometer.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const c of this.components) {
      const pct = Math.max(0, Math.min(1, (c.temp - c.coolTarget) / (c.dangerLimit - c.coolTarget)));
      const danger = !c.cooled && c.temp >= 75;
      const pulse = danger ? 0.6 + 0.4 * Math.sin(elapsed * 14) : 1;

      // Heat aura
      if (!c.cooled) {
        const grad = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, c.radius * 1.6);
        grad.addColorStop(
          0,
          c.beingCooled
            ? 'rgba(34, 211, 238, 0.55)'
            : danger
              ? `rgba(239, 68, 68, ${0.7 * pulse})`
              : 'rgba(245, 158, 11, 0.45)'
        );
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Component housing
      ctx.fillStyle = '#152030';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.cooled
        ? CONFIG.COLORS.safe
        : c.beingCooled
          ? CONFIG.COLORS.cyan
          : danger
            ? CONFIG.COLORS.thermalCrit
            : CONFIG.COLORS.copperGlow;
      ctx.stroke();

      // Temperature fill arc
      if (!c.cooled) {
        ctx.strokeStyle = danger ? CONFIG.COLORS.thermalCrit : CONFIG.COLORS.thermalHot;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius + 7, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }

      // Temp readout
      ctx.fillStyle = c.cooled ? CONFIG.COLORS.safe : danger ? '#fca5a5' : CONFIG.COLORS.text;
      ctx.font = '700 13px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.cooled ? 'SAFE' : `${Math.round(c.temp)}°C`, c.x, c.y + 5);

      // Component label
      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(c.name, c.x, c.y + c.radius + 22);
    }

    ctx.restore();
  }
}
