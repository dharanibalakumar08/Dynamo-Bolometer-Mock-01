import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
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
    update() {
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        states.transition(CONFIG.STATES.PLAYING);
      }
    },
    render(ctx, width, height) {
      ctx.fillStyle = CONFIG.COLORS.bgChamber;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = CONFIG.COLORS.steelMid;
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, width - 48, height - 48);

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 54px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CONFIG.TITLE, width / 2, height / 2 - 40);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS ENTER, SPACE, OR CLICK TO ENTER CHAMBER', width / 2, height / 2 + 24);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('STAGE 03 — STATE MACHINE & INPUT CONTROLS ACTIVE', width / 2, height - 48);
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update() {
      if (input.wasPausePressed()) {
        states.transition(CONFIG.STATES.PAUSED);
      }
    },
    render(ctx, width, height) {
      ctx.fillStyle = CONFIG.COLORS.bgDeep;
      ctx.fillRect(0, 0, width, height);

      // Control telemetry readout
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`STATE: ${states.currentName} | FPS: ${engine.fps}`, 32, 46);

      const controls = [
        `THROTTLE (W/UP): ${input.isThrottleHeld() ? 'ACTIVE' : 'IDLE'}`,
        `BRAKE (S/DOWN/SPACE): ${input.isBrakeHeld() ? 'ENGAGED' : 'IDLE'}`,
        `COOLANT (C/SHIFT/RMB): ${input.isCoolantHeld() ? 'PURGING' : 'IDLE'}`,
        `SPOTLIGHT (Q/E or A/D): ${
          input.isSpotlightLeftHeld() ? 'LEFT' : input.isSpotlightRightHeld() ? 'RIGHT' : 'HOLD'
        }`,
        `POINTER: (${Math.round(input.mouse.x)}, ${Math.round(input.mouse.y)}) | LMB: ${
          input.mouse.down ? 'DOWN' : 'UP'
        }`,
        'PRESS ESC OR P TO PAUSE',
      ];

      ctx.font = '400 15px Consolas, monospace';
      ctx.fillStyle = CONFIG.COLORS.cyan;
      controls.forEach((line, idx) => {
        ctx.fillText(line, 32, 84 + idx * 24);
      });

      // Aim reticle preview
      const { x, y } = input.mouse;
      ctx.strokeStyle = input.mouse.down ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.moveTo(x - 26, y);
      ctx.lineTo(x + 26, y);
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x, y + 26);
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
    render(ctx, width, height) {
      ctx.fillStyle = 'rgba(7, 10, 15, 0.92)';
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
