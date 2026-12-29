import { CONFIG } from '../config.js';

export class TorqueController {
  constructor() {
    this.reset();
  }

  reset(options = {}) {
    this.baseBackspin = options.baseBackspin ?? 45;
    this.spikeEnabled = options.spikeEnabled ?? true;
    this.spikeIntervalMin = options.spikeIntervalMin ?? 6.5;
    this.spikeIntervalMax = options.spikeIntervalMax ?? 10.5;
    this.spikeWarningTime = options.spikeWarningTime ?? 1.8;
    this.spikeDuration = options.spikeDuration ?? 2.2;
    this.spikeMagnitude = options.spikeMagnitude ?? 290;

    this.cooldownTimer = options.initialDelay ?? 4.5;
    this.warningTimer = 0;
    this.activeTimer = 0;
    this.currentTorque = -this.baseBackspin;
    this.isWarning = false;
    this.isSpiking = false;
    this.stress = 0; // 0..100
    this.pulsePhase = 0;
  }

  update(dt, flywheel) {
    this.pulsePhase += dt * 10;

    // Steady backspin load scales slightly with forward RPM (back-EMF + hydraulic drag)
    const rpmFactor = Math.max(0, flywheel.rpm / flywheel.maxRpm);
    let backspin = this.baseBackspin * (0.65 + rpmFactor * 0.75);

    this.isWarning = false;
    this.isSpiking = false;

    if (this.spikeEnabled) {
      if (this.activeTimer > 0) {
        this.activeTimer = Math.max(0, this.activeTimer - dt);
        this.isSpiking = true;
        // Smooth bell curve envelope for spike torque
        const t = 1 - this.activeTimer / this.spikeDuration;
        const envelope = Math.sin(t * Math.PI);
        backspin += this.spikeMagnitude * (0.45 + 0.55 * envelope);
        if (this.activeTimer === 0) {
          this.cooldownTimer =
            this.spikeIntervalMin + Math.random() * (this.spikeIntervalMax - this.spikeIntervalMin);
        }
      } else if (this.warningTimer > 0) {
        this.warningTimer = Math.max(0, this.warningTimer - dt);
        this.isWarning = true;
        if (this.warningTimer === 0) {
          this.activeTimer = this.spikeDuration;
          this.isSpiking = true;
        }
      } else {
        this.cooldownTimer -= dt;
        if (this.cooldownTimer <= 0) {
          this.warningTimer = this.spikeWarningTime;
          this.isWarning = true;
        }
      }
    }

    this.currentTorque = -backspin;

    // Stress rises if flywheel is driven into reverse backspin or overspeed
    if (flywheel.rpm < -20) {
      this.stress = Math.min(100, this.stress + (18 + Math.abs(flywheel.rpm) * 0.06) * dt);
    } else if (this.isSpiking && !flywheel.throttleActive && flywheel.rpm < flywheel.optimalMin * 0.6) {
      this.stress = Math.min(100, this.stress + 10 * dt);
    } else {
      this.stress = Math.max(0, this.stress - 14 * dt);
    }

    return {
      externalTorque: this.currentTorque,
      isWarning: this.isWarning,
      isSpiking: this.isSpiking,
      stress: this.stress,
    };
  }

  render(ctx, flywheel) {
    const { x, y, radius } = flywheel;

    // Counter-clockwise backspin torque indicator arc
    const torqueRatio = Math.min(1, Math.abs(this.currentTorque) / (this.baseBackspin + this.spikeMagnitude));
    const arcLen = 0.35 + torqueRatio * 1.1;
    const baseAngle = -Math.PI * 0.5;

    ctx.save();
    ctx.lineWidth = this.isSpiking ? 6 : 3;
    ctx.strokeStyle = this.isSpiking
      ? CONFIG.COLORS.thermalCrit
      : this.isWarning
        ? CONFIG.COLORS.copperGlow
        : 'rgba(245, 158, 11, 0.45)';

    ctx.beginPath();
    ctx.arc(x, y, radius + 30, baseAngle - arcLen, baseAngle);
    ctx.stroke();

    // Telegraph / active spike banner near turbine housing
    if (this.isWarning || this.isSpiking) {
      const flash = 0.55 + 0.45 * Math.sin(this.pulsePhase);
      ctx.fillStyle = this.isSpiking
        ? `rgba(239, 68, 68, ${flash})`
        : `rgba(245, 158, 11, ${flash})`;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        this.isSpiking ? '!! BACKSPIN TORQUE SPIKE !!' : 'WARNING: TORQUE SPIKE INCOMING',
        x,
        y - radius - 34
      );
    }

    // Reverse spin hazard ring
    if (flywheel.rpm < -10) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}
