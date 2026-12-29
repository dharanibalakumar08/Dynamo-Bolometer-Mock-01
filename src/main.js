import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';
import { Flywheel } from './simulation/Flywheel.js';
import { TorqueController } from './simulation/TorqueController.js';
import { GeneratorCoil } from './simulation/GeneratorCoil.js';
import { BolometerSensor } from './simulation/BolometerSensor.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  const flywheel = new Flywheel(440, 385, 154);
  const torqueController = new TorqueController();
  const generator = new GeneratorCoil(178, 458);
  const bolometer = new BolometerSensor(640, 626);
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

  function resetSimulation() {
    flywheel.reset();
    torqueController.reset();
    generator.reset();
    bolometer.reset();
  }

  states.register(CONFIG.STATES.MENU, {
    update(dt) {
      environment.update(dt, 0.25);
      flywheel.update(dt, { throttle: false, brake: false, externalTorque: 45 });
      generator.update(dt, flywheel);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        resetSimulation();
        states.transition(CONFIG.STATES.PLAYING);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.25);
      generator.render(ctx, flywheel, elapsed);
      flywheel.render(ctx);
      bolometer.render(ctx, elapsed);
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
      ctx.fillText('STAGE 08 — BOLOMETER SENSORS, TEMPERATURE & COOLING', width / 2, height - 48);
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update(dt) {
      const throttle = input.isThrottleHeld();
      const brake = input.isBrakeHeld();
      const torque = torqueController.update(dt, flywheel);
      const flow = throttle ? 1.0 : 0.2 + flywheel.getNormalizedSpeed() * 0.35;

      environment.update(dt, flow);
      flywheel.update(dt, { throttle, brake, externalTorque: torque.externalTorque });
      generator.update(dt, flywheel);
      bolometer.update(dt, {
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        scanHeld: input.mouse.down,
        coolHeld: input.isCoolantHeld(),
        hasPower: generator.outputKw > 25 || flywheel.rpm > 50,
      });

      if (input.wasRestartPressed()) {
        resetSimulation();
      }
      if (input.wasPausePressed()) {
        states.transition(CONFIG.STATES.PAUSED);
      }
    },
    render(ctx, width, height, elapsed) {
      const flow = input.isThrottleHeld() ? 1.0 : 0.2 + flywheel.getNormalizedSpeed() * 0.35;
      environment.render(ctx, width, height, elapsed, flow);
      generator.render(ctx, flywheel, elapsed);
      flywheel.render(ctx);
      torqueController.render(ctx, flywheel);
      bolometer.render(ctx, elapsed);

      // Top telemetry bar
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      const sensorStatus = bolometer.overheated
        ? 'OVERHEATED!'
        : bolometer.cooling
          ? 'COOLING'
          : bolometer.scanning
            ? 'SCANNING'
            : 'STANDBY';
      ctx.fillText(
        `RPM: ${Math.round(flywheel.rpm)} | ${Math.round(generator.outputKw)} kW | SENSOR: ${Math.round(
          bolometer.temperature
        )}°C (${sensorStatus}) | COOLANT: ${Math.round(bolometer.coolant)}% | LMB: SCAN | C/RMB: COOL`,
        24,
        36
      );

      // Aim reticle
      const { x, y } = input.mouse;
      ctx.strokeStyle = bolometer.overheated
        ? CONFIG.COLORS.thermalCrit
        : bolometer.scanning
          ? CONFIG.COLORS.copperGlow
          : CONFIG.COLORS.cyan;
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
      generator.render(ctx, flywheel, elapsed);
      flywheel.render(ctx);
      bolometer.render(ctx, elapsed);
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
