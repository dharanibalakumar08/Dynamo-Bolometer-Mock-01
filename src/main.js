import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';
import { TurbineSystem } from './simulation/TurbineSystem.js';
import { BolometerSensor } from './simulation/BolometerSensor.js';
import { SpotlightSystem } from './simulation/SpotlightSystem.js';
import { ThermalTarget } from './simulation/ThermalTarget.js';
import { getLevelById } from './levels/LevelRegistry.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  const turbine = new TurbineSystem();
  const bolometer = new BolometerSensor(640, 626);
  const spotlight = new SpotlightSystem(880, 60);
  let currentLevel = getLevelById(1);
  let targets = [];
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

  function loadLevel(levelId = 1) {
    currentLevel = getLevelById(levelId);
    turbine.reset(currentLevel);
    bolometer.reset(currentLevel.bolometer);
    spotlight.reset(currentLevel.spotlight);
    targets = currentLevel.targets.map((t) => new ThermalTarget(t));
  }

  loadLevel(1);

  states.register(CONFIG.STATES.MENU, {
    update(dt) {
      environment.update(dt, 0.25);
      turbine.flywheel.update(dt, { throttle: false, brake: false, externalTorque: 45 });
      turbine.generator.update(dt, turbine.flywheel);
      spotlight.update(dt);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        loadLevel(1);
        states.transition(CONFIG.STATES.PLAYING);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.25);
      spotlight.render(ctx);
      turbine.render(ctx, elapsed);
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
      ctx.fillText('STAGE 15 — INTEGRATED TURBINE PHYSICS, RPM, TORQUE & GENERATION', width / 2, height - 48);
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update(dt) {
      const telemetry = turbine.update(dt, {
        throttle: input.isThrottleHeld(),
        brake: input.isBrakeHeld(),
        extraElectricalLoad: bolometer.scanning ? 45 : 0,
      });

      environment.update(dt, telemetry.flowIntensity);
      spotlight.update(dt, {
        rotateLeft: input.isSpotlightLeftHeld(),
        rotateRight: input.isSpotlightRightHeld(),
      });

      let ambientHeat = 0;
      for (const target of targets) {
        const res = target.update(dt, { bolometer, spotlight });
        ambientHeat += res.radiatedHeat;
      }

      bolometer.update(dt, {
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        scanHeld: input.mouse.down,
        coolHeld: input.isCoolantHeld(),
        ambientHeat,
        hasPower: turbine.hasSensorPower(),
      });

      if (input.wasRestartPressed()) {
        loadLevel(currentLevel.id);
      }
      if (input.wasPausePressed()) {
        states.transition(CONFIG.STATES.PAUSED);
      }
    },
    render(ctx, width, height, elapsed) {
      const t = turbine.getTelemetry();
      environment.render(ctx, width, height, elapsed, t.flowIntensity);
      spotlight.render(ctx);
      for (const target of targets) {
        target.render(ctx);
      }
      turbine.render(ctx, elapsed);
      bolometer.render(ctx, elapsed);

      const detectedCount = targets.filter((item) => item.detected).length;
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `LVL ${currentLevel.id}: ${currentLevel.name} | RPM: ${Math.round(t.rpm)} | ${Math.round(
          t.outputKw
        )} kW | ENERGY: ${t.totalEnergy.toFixed(1)}/${currentLevel.energyGoal} kWh | INTEGRITY: ${Math.round(
          t.integrity
        )}% | TARGETS: ${detectedCount}/${targets.length}`,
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
      spotlight.render(ctx);
      turbine.render(ctx, elapsed);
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
