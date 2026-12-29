import { CONFIG } from './config.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Game canvas element #game-canvas not found.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D rendering context.');
  }

  canvas.width = CONFIG.WIDTH;
  canvas.height = CONFIG.HEIGHT;

  // Initial structure verification frame
  ctx.fillStyle = CONFIG.COLORS.bgChamber;
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  ctx.strokeStyle = CONFIG.COLORS.steelMid;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, CONFIG.WIDTH - 48, CONFIG.HEIGHT - 48);

  ctx.fillStyle = CONFIG.COLORS.copperGlow;
  ctx.font = '700 42px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(CONFIG.TITLE, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 12);

  ctx.fillStyle = CONFIG.COLORS.textDim;
  ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STAGE 01 — PROJECT STRUCTURE INITIALIZED', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 28);
}

window.addEventListener('DOMContentLoaded', bootstrap);
