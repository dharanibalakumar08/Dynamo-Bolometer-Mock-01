import { CONFIG } from '../config.js';

export class EnvironmentRenderer {
  constructor() {
    this.motes = Array.from({ length: 36 }, (_, i) => ({
      x: (i * 197) % CONFIG.WIDTH,
      y: (i * 113) % CONFIG.HEIGHT,
      r: 1 + (i % 3) * 0.6,
      vx: 6 + (i % 5) * 3,
      vy: -4 - (i % 4) * 2,
      alpha: 0.12 + (i % 5) * 0.04,
    }));

    this.waterParticles = Array.from({ length: 28 }, (_, i) => ({
      t: i / 28,
      offset: ((i * 37) % 24) - 12,
      speed: 0.45 + (i % 5) * 0.08,
    }));
  }

  update(dt, flowIntensity = 0.25) {
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > CONFIG.WIDTH + 10) m.x = -10;
      if (m.y < -10) m.y = CONFIG.HEIGHT + 10;
    }

    const flowSpeed = 0.35 + flowIntensity * 1.4;
    for (const p of this.waterParticles) {
      p.t = (p.t + p.speed * flowSpeed * dt) % 1;
    }
  }

  render(ctx, width, height, elapsed, flowIntensity = 0.25) {
    // 1. Deep chamber backdrop gradient
    const bgGrad = ctx.createRadialGradient(440, 360, 80, 640, 360, 760);
    bgGrad.addColorStop(0, '#162233');
    bgGrad.addColorStop(0.55, '#0d1520');
    bgGrad.addColorStop(1, '#060a10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Riveted steel wall panels
    ctx.strokeStyle = 'rgba(78, 99, 125, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, height - 60);
      ctx.stroke();
    }
    for (let y = 60; y <= height - 60; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // 3. Structural vertical I-beams
    const beamXs = [72, 320, 640, 960, 1208];
    for (const bx of beamXs) {
      ctx.fillStyle = 'rgba(15, 23, 35, 0.72)';
      ctx.fillRect(bx - 14, 56, 28, height - 112);
      ctx.fillStyle = 'rgba(78, 99, 125, 0.22)';
      ctx.fillRect(bx - 14, 56, 4, height - 112);
      ctx.fillRect(bx + 10, 56, 4, height - 112);
    }

    // 4. Overhead gantry crane rail
    ctx.fillStyle = '#151e2c';
    ctx.fillRect(0, 0, width, 58);
    ctx.fillStyle = '#243247';
    ctx.fillRect(0, 54, width, 6);

    // 5. Penstock hydro intake conduit (left -> turbine bay)
    this._renderPenstock(ctx, flowIntensity, elapsed);

    // 6. Tailrace outflow floor & hazard trim
    ctx.fillStyle = '#101824';
    ctx.fillRect(0, height - 64, width, 64);
    ctx.fillStyle = '#1e2b3d';
    ctx.fillRect(0, height - 64, width, 5);

    // Hazard stripe band along floor lip
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height - 59, width, 10);
    ctx.clip();
    ctx.fillStyle = '#141c28';
    ctx.fillRect(0, height - 59, width, 10);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
    for (let sx = -20; sx < width + 20; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, height - 49);
      ctx.lineTo(sx + 12, height - 49);
      ctx.lineTo(sx + 20, height - 59);
      ctx.lineTo(sx + 8, height - 59);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 7. Turbine mounting pedestal at (440, 385)
    this._renderTurbinePedestal(ctx, 440, 385);

    // 8. Atmospheric floating motes
    for (const m of this.motes) {
      ctx.fillStyle = `rgba(180, 210, 240, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _renderPenstock(ctx, flowIntensity, elapsed) {
    // Upper intake pipe from left wall into turbine housing
    const pipeGrad = ctx.createLinearGradient(0, 215, 0, 275);
    pipeGrad.addColorStop(0, '#2a3a50');
    pipeGrad.addColorStop(0.5, '#182332');
    pipeGrad.addColorStop(1, '#0e1621');

    ctx.fillStyle = pipeGrad;
    ctx.fillRect(0, 218, 315, 56);
    ctx.strokeStyle = '#3b4f6b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-2, 218, 317, 56);

    // Pipe flanges
    for (const fx of [80, 185, 290]) {
      ctx.fillStyle = '#33465f';
      ctx.fillRect(fx, 210, 12, 72);
      ctx.fillStyle = '#5c7696';
      ctx.fillRect(fx + 2, 214, 3, 64);
    }

    // Pressurized hydro-flow window
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 232, 270, 28);
    ctx.clip();

    const waterAlpha = 0.25 + flowIntensity * 0.45;
    ctx.fillStyle = `rgba(14, 116, 144, ${waterAlpha})`;
    ctx.fillRect(18, 232, 270, 28);

    ctx.fillStyle = `rgba(103, 232, 249, ${0.35 + flowIntensity * 0.5})`;
    for (const p of this.waterParticles) {
      const px = 18 + p.t * 270;
      const py = 246 + Math.sin(elapsed * 5 + p.offset) * 3 + p.offset * 0.5;
      ctx.fillRect(px, py, 12 + flowIntensity * 14, 2.5);
    }
    ctx.restore();
  }

  _renderTurbinePedestal(ctx, cx, cy) {
    // Heavy concrete/steel plinth under turbine
    ctx.fillStyle = '#141d2b';
    ctx.beginPath();
    ctx.moveTo(cx - 190, 656);
    ctx.lineTo(cx - 145, cy + 125);
    ctx.lineTo(cx + 145, cy + 125);
    ctx.lineTo(cx + 190, 656);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#32455e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Recessed turbine bay ring
    ctx.beginPath();
    ctx.arc(cx, cy, 178, 0, Math.PI * 2);
    ctx.fillStyle = '#0a1019';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#28384e';
    ctx.stroke();
  }
}
