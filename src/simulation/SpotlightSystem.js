export class SpotlightSystem {
  constructor(x = 880, y = 60) {
    this.x = x;
    this.y = y;
    this.reset();
  }

  reset(options = {}) {
    this.angle = options.initialAngle ?? Math.PI * 0.55;
    this.minAngle = options.minAngle ?? Math.PI * 0.16;
    this.maxAngle = options.maxAngle ?? Math.PI * 0.86;
    this.sweepDir = 1;
    this.autoSpeed = options.autoSpeed ?? 0.42;
    this.manualSpeed = options.manualSpeed ?? 1.45;
    this.range = options.range ?? 620;
    this.halfAngle = options.halfAngle ?? 0.22;
    this.enabled = options.enabled ?? true;
  }

  update(dt, { rotateLeft = false, rotateRight = false } = {}) {
    if (!this.enabled) return;

    if (rotateLeft || rotateRight) {
      const dir = (rotateRight ? -1 : 0) + (rotateLeft ? 1 : 0);
      this.angle += dir * this.manualSpeed * dt;
    } else {
      this.angle += this.sweepDir * this.autoSpeed * dt;
      if (this.angle >= this.maxAngle) {
        this.angle = this.maxAngle;
        this.sweepDir = -1;
      } else if (this.angle <= this.minAngle) {
        this.angle = this.minAngle;
        this.sweepDir = 1;
      }
    }

    this.angle = Math.max(this.minAngle, Math.min(this.maxAngle, this.angle));
  }

  getIllumination(tx, ty, targetRadius = 24) {
    if (!this.enabled) return 0;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.range + targetRadius || dist < 1) return 0;

    const angleToTarget = Math.atan2(dy, dx);
    let diff = angleToTarget - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const allowance = this.halfAngle + Math.atan2(targetRadius, dist);
    if (Math.abs(diff) <= allowance) {
      const angFactor = 1 - Math.abs(diff) / allowance;
      const distFactor = 1 - Math.min(1, dist / (this.range + targetRadius)) * 0.35;
      return Math.max(0, Math.min(1, angFactor * distFactor));
    }
    return 0;
  }

  render(ctx) {
    if (!this.enabled) return;
    const { x, y } = this;

    ctx.save();

    // Volumetric spotlight cone
    const coneGrad = ctx.createRadialGradient(x, y, 16, x, y, this.range);
    coneGrad.addColorStop(0, 'rgba(226, 232, 240, 0.24)');
    coneGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.10)');
    coneGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, this.range, this.angle - this.halfAngle, this.angle + this.halfAngle);
    ctx.closePath();
    ctx.fill();

    // Gantry spotlight housing
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    ctx.fillStyle = '#253347';
    ctx.fillRect(-14, -12, 32, 24);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -12, 32, 24);

    // Lamp lens
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(15, -9, 5, 18);

    ctx.restore();
  }
}
