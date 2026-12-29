import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';
import { TurbineSystem } from './simulation/TurbineSystem.js';
import { SensorSystem } from './simulation/SensorSystem.js';
import { HazardSystem } from './simulation/HazardSystem.js';
import { getLevelById } from './levels/LevelRegistry.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  const turbine = new TurbineSystem();
  const sensors = new SensorSystem();
  const hazards = new HazardSystem();
  let currentLevel = getLevelById(3);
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
    sensors.loadLevel(currentLevel);
    hazards.loadLevel(currentLevel);
  }

  loadLevel(3);

  states.register(CONFIG.STATES.MENU, {
    update(dt) {
      environment.update(dt, 0.25);
      turbine.flywheel.update(dt, { throttle: false, brake: false, externalTorque: 45 });
      turbine.generator.update(dt, turbine.flywheel);
      sensors.spotlight.update(dt);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        loadLevel(3);
        states.transition(CONFIG.STATES.PLAYING);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.25);
      sensors.renderBackground(ctx);
      turbine.render(ctx, elapsed);
      sensors.bolometer.render(ctx, elapsed);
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
      ctx.fillText('STAGE 17 — HEAT SOURCES, HAZARDS, OVERHEATING & RECOVERY', width / 2, height - 48);
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update(dt) {
      const telemetry = turbine.update(dt, {
        throttle: input.isThrottleHeld(),
        brake: input.isBrakeHeld(),
        extraElectricalLoad: sensors.bolometer.scanning ? 45 : 0,
      });

      const hazardState = hazards.update(dt, {
        bolometer: sensors.bolometer,
        generatorOverloaded: telemetry.isOverloaded,
      });

      environment.update(dt, telemetry.flowIntensity);
      sensors.update(dt, {
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        scanHeld: input.mouse.down,
        coolHeld: input.isCoolantHeld(),
        rotateLeft: input.isSpotlightLeftHeld(),
        rotateRight: input.isSpotlightRightHeld(),
        hasPower: turbine.hasSensorPower(),
        extraHazardHeat: hazardState.hazardHeat,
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
      const s = sensors.getStatus();
      environment.render(ctx, width, height, elapsed, t.flowIntensity);
      sensors.renderBackground(ctx);
      hazards.renderHazards(ctx, elapsed);
      turbine.render(ctx, elapsed);
      sensors.renderForeground(ctx, elapsed, input.mouse.x, input.mouse.y, turbine.hasSensorPower());
      hazards.renderThermalOverlay(ctx, width, height, {
        bolometer: sensors.bolometer,
        generatorOverloaded: t.isOverloaded,
        elapsed,
      });

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `LVL ${currentLevel.id}: ${currentLevel.name} | RPM: ${Math.round(t.rpm)} | ${Math.round(
          t.outputKw
        )} kW | ENERGY: ${t.totalEnergy.toFixed(1)}/${currentLevel.energyGoal} kWh | TARGETS: ${s.detectedCount}/${
          s.totalTargets
        } | SENSOR: ${Math.round(s.temperature)}°C | COOLANT: ${Math.round(s.coolant)}%`,
        24,
        36
      );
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
      sensors.renderBackground(ctx);
      hazards.renderHazards(ctx, elapsed);
      turbine.render(ctx, elapsed);
      sensors.bolometer.render(ctx, elapsed);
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
