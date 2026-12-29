import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  let input = null;

  const engine = new Engine(canvas, {
    onUpdate(dt, elapsed) {
      states.update(dt, elapsed);
      input.endFrame();
    },
    onRender(ctx, width, height, elapsed) {
      states.render(ctx, width, height, elapsed);
    },
  });

  input = new InputManager(engine);

  states.register(CONFIG.STATES.MENU, {
    update(dt) {
      environment.update(dt, 0.2);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        states.transition(CONFIG.STATES.PLAYING);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.2);
      ctx.fillStyle = 'rgba(6, 10, 16, 0.62)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 54px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CONFIG.TITLE, width / 2, height / 2 - 40);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS ENTER, SPACE, OR CLICK TO ENTER CHAMBER', width / 2, height / 2 + 24);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('STAGE 04 — INDUSTRIAL TURBINE CHAMBER ENVIRONMENT', width / 2, height - 48);
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update(dt) {
      const flow = input.isThrottleHeld() ? 1.0 : 0.25;
      environment.update(dt, flow);
      if (input.wasPausePressed()) {
        states.transition(CONFIG.STATES.PAUSED);
      }
    },
    render(ctx, width, height, elapsed) {
      const flow = input.isThrottleHeld() ? 1.0 : 0.25;
      environment.render(ctx, width, height, elapsed, flow);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`CHAMBER ONLINE | FPS: ${engine.fps} | HOLD W FOR HYDRO INTAKE`, 24, 36);

      // Aim reticle
      const { x, y } = input.mouse;
      ctx.strokeStyle = input.mouse.down ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.moveTo(x - 24, y);
      ctx.lineTo(x + 24, y);
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x, y + 24);
      ctx.stroke();
    },
  });

  states.register(CONFIG.STATES.PAUSED, {
    update() {
      if (input.wasPausePressed() || input.wasKeyPressed('Enter')) {
        states.transition(CONFIG.STATES.PLAYING);
      } else if (input.wasKeyPressed('KeyM')) {
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.1);
      ctx.fillStyle = 'rgba(7, 10, 15, 0.78)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIMULATION PAUSED', width / 2, height / 2 - 20);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ESC / P / ENTER — RESUME   |   M — MAIN MENU', width / 2, height / 2 + 28);
    },
  });

  states.transition(CONFIG.STATES.MENU);
  engine.start();
}

window.addEventListener('DOMContentLoaded', bootstrap);
