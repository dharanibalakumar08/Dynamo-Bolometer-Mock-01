import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  let pulsePhase = 0;

  const engine = new Engine(canvas, {
    onUpdate(dt) {
      pulsePhase += dt * 2.2;
    },
    onRender(ctx, width, height) {
      ctx.fillStyle = CONFIG.COLORS.bgChamber;
      ctx.fillRect(0, 0, width, height);

      // Subtle calibration grid
      ctx.strokeStyle = 'rgba(47, 63, 86, 0.25)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Frame border
      ctx.strokeStyle = CONFIG.COLORS.steelMid;
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, width - 40, height - 40);

      // Animated engine heartbeat ring
      const radius = 52 + Math.sin(pulsePhase) * 6;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2 - 48, radius, 0, Math.PI * 2);
      ctx.strokeStyle = CONFIG.COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 42px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CONFIG.TITLE, width / 2, height / 2 + 44);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '500 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `STAGE 02 — CANVAS ENGINE ACTIVE | ${width}x${height} | ${engine.fps} FPS`,
        width / 2,
        height / 2 + 80
      );
    },
  });

  engine.start();
}

window.addEventListener('DOMContentLoaded', bootstrap);
