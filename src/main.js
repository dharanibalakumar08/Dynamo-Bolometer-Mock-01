import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';
import { TurbineSystem } from './simulation/TurbineSystem.js';
import { SensorSystem } from './simulation/SensorSystem.js';
import { HazardSystem } from './simulation/HazardSystem.js';
import { ProgressionManager } from './game/ProgressionManager.js';
import { LEVELS, getLevelById } from './levels/LevelRegistry.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  const turbine = new TurbineSystem();
  const sensors = new SensorSystem();
  const hazards = new HazardSystem();
  const progression = new ProgressionManager();
  let currentLevel = getLevelById(1);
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

  function startLevel(levelId = 1) {
    currentLevel = getLevelById(levelId);
    turbine.reset(currentLevel);
    sensors.loadLevel(currentLevel);
    hazards.loadLevel(currentLevel);
    progression.startLevel(currentLevel);
    states.transition(CONFIG.STATES.PLAYING);
  }

  states.register(CONFIG.STATES.MENU, {
    update(dt) {
      environment.update(dt, 0.25);
      turbine.flywheel.update(dt, { throttle: false, brake: false, externalTorque: 45 });
      turbine.generator.update(dt, turbine.flywheel);
      sensors.spotlight.update(dt);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        startLevel(1);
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
      ctx.fillText('PRESS ENTER, SPACE, OR CLICK TO START CAMPAIGN', width / 2, height / 2 + 24);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `UNLOCKED: LEVEL ${progression.unlockedLevel}/${LEVELS.length} | CAMPAIGN SCORE: ${progression.getCampaignTotalScore()}`,
        width / 2,
        height - 48
      );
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
      const sensorStatus = sensors.update(dt, {
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        scanHeld: input.mouse.down,
        coolHeld: input.isCoolantHeld(),
        rotateLeft: input.isSpotlightLeftHeld(),
        rotateRight: input.isSpotlightRightHeld(),
        hasPower: turbine.hasSensorPower(),
        extraHazardHeat: hazardState.hazardHeat,
      });

      const outcome = progression.update(dt, {
        turbineTelemetry: telemetry,
        sensorStatus,
      });

      if (outcome === 'LEVEL_COMPLETE') {
        states.transition(CONFIG.STATES.LEVEL_COMPLETE);
        return;
      }
      if (outcome === 'VICTORY') {
        states.transition(CONFIG.STATES.VICTORY);
        return;
      }
      if (outcome === 'GAME_OVER') {
        states.transition(CONFIG.STATES.GAME_OVER);
        return;
      }

      if (input.wasRestartPressed()) {
        startLevel(currentLevel.id);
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
        `LVL ${currentLevel.id}: ${currentLevel.name} | TIME: ${Math.ceil(progression.timeRemaining)}s | ENERGY: ${t.totalEnergy.toFixed(
          1
        )}/${currentLevel.energyGoal} kWh | TARGETS: ${s.detectedCount}/${s.totalTargets} | INTEGRITY: ${Math.round(
          t.integrity
        )}%`,
        24,
        36
      );
    },
  });

  states.register(CONFIG.STATES.PAUSED, {
    update() {
      if (input.wasPausePressed() || input.wasKeyPressed('Enter')) {
        states.transition(CONFIG.STATES.PLAYING);
      } else if (input.wasRestartPressed()) {
        startLevel(currentLevel.id);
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
      ctx.fillText('ESC / P — RESUME   |   R — RESTART   |   M — MAIN MENU', width / 2, height / 2 + 28);
    },
  });

  states.register(CONFIG.STATES.LEVEL_COMPLETE, {
    update() {
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        startLevel(Math.min(LEVELS.length, currentLevel.id + 1));
      } else if (input.wasRestartPressed()) {
        startLevel(currentLevel.id);
      } else if (input.wasKeyPressed('KeyM')) {
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.2);
      ctx.fillStyle = 'rgba(6, 10, 16, 0.84)';
      ctx.fillRect(0, 0, width, height);

      const r = progression.lastResult;
      ctx.textAlign = 'center';
      ctx.fillStyle = CONFIG.COLORS.safe;
      ctx.font = '700 46px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LEVEL ${r.levelId} COMPLETE — RANK ${r.rank}`, width / 2, height / 2 - 90);

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 28px Consolas, monospace';
      ctx.fillText(`SCORE: ${r.score}${r.isNewRecord ? '  (NEW RECORD!)' : ''}`, width / 2, height / 2 - 32);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '500 16px Consolas, monospace';
      ctx.fillText(
        `TIME BONUS: +${r.timeBonus} | INTEGRITY: +${r.integrityBonus} | OPTIMAL RPM: +${r.optimalBonus} | SPIKES: +${r.spikeBonus}`,
        width / 2,
        height / 2 + 12
      );

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ENTER / CLICK — NEXT LEVEL   |   R — REPLAY   |   M — MENU', width / 2, height / 2 + 86);
    },
  });

  states.register(CONFIG.STATES.GAME_OVER, {
    update() {
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.wasRestartPressed() || input.mouse.justPressed) {
        startLevel(currentLevel.id);
      } else if (input.wasKeyPressed('KeyM')) {
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.05);
      ctx.fillStyle = 'rgba(12, 6, 8, 0.86)';
      ctx.fillRect(0, 0, width, height);

      const r = progression.lastResult;
      ctx.textAlign = 'center';
      ctx.fillStyle = CONFIG.COLORS.thermalCrit;
      ctx.font = '700 48px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CHAMBER SHUTDOWN', width / 2, height / 2 - 64);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 20px Consolas, monospace';
      ctx.fillText(r.reason, width / 2, height / 2 - 14);

      ctx.fillStyle = CONFIG.COLORS.textDim;
      ctx.font = '500 16px Consolas, monospace';
      ctx.fillText(
        `ENERGY: ${r.energy.toFixed(1)}/${r.energyGoal} kWh   |   TARGETS: ${r.detected}/${r.totalTargets}`,
        width / 2,
        height / 2 + 24
      );

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ENTER / R / CLICK — RETRY LEVEL   |   M — MAIN MENU', width / 2, height / 2 + 88);
    },
  });

  states.register(CONFIG.STATES.VICTORY, {
    update() {
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.6);
      ctx.fillStyle = 'rgba(6, 12, 18, 0.82)';
      ctx.fillRect(0, 0, width, height);

      const r = progression.lastResult;
      ctx.textAlign = 'center';
      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '700 52px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('WORLD RECORD TURBINE MASTERED!', width / 2, height / 2 - 80);

      ctx.fillStyle = CONFIG.COLORS.safe;
      ctx.font = '700 28px Consolas, monospace';
      ctx.fillText(`FINAL LEVEL SCORE: ${r.score} (RANK ${r.rank})`, width / 2, height / 2 - 20);

      ctx.fillStyle = CONFIG.COLORS.cyan;
      ctx.font = '700 24px Consolas, monospace';
      ctx.fillText(`TOTAL 5-LEVEL CAMPAIGN SCORE: ${r.campaignTotal}`, width / 2, height / 2 + 26);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS ENTER OR CLICK TO RETURN TO MAIN MENU', width / 2, height / 2 + 96);
    },
  });

  states.transition(CONFIG.STATES.MENU);
  engine.start();
}

window.addEventListener('DOMContentLoaded', bootstrap);
