import { CONFIG } from './config.js';
import { Engine } from './engine/Engine.js';
import { InputManager } from './engine/InputManager.js';
import { StateMachine } from './engine/StateMachine.js';
import { EnvironmentRenderer } from './render/EnvironmentRenderer.js';
import { TurbineSystem } from './simulation/TurbineSystem.js';
import { SensorSystem } from './simulation/SensorSystem.js';
import { HazardSystem } from './simulation/HazardSystem.js';
import { CoolingSystem } from './simulation/CoolingSystem.js';
import { ProgressionManager } from './game/ProgressionManager.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { HudRenderer } from './ui/HudRenderer.js';
import { MenuRenderer } from './ui/MenuRenderer.js';
import { LEVELS, getLevelById } from './levels/LevelRegistry.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const states = new StateMachine();
  const environment = new EnvironmentRenderer();
  const turbine = new TurbineSystem();
  const sensors = new SensorSystem();
  const hazards = new HazardSystem();
  const cooling = new CoolingSystem();
  const progression = new ProgressionManager();
  const sound = new SoundEngine();
  const hud = new HudRenderer();
  const menus = new MenuRenderer();

  let currentLevel = getLevelById(1);
  let input = null;
  let warnSoundCooldown = 0;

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
    cooling.loadLevel(currentLevel);
    progression.startLevel(currentLevel);
    warnSoundCooldown = 0;
    states.transition(CONFIG.STATES.PLAYING);
  }

  function updateAmbientChamber(dt) {
    environment.update(dt, 0.25);
    turbine.flywheel.update(dt, { throttle: false, brake: false, externalTorque: 45 });
    turbine.generator.update(dt, turbine.flywheel);
    sensors.spotlight.update(dt);
  }

  function renderAmbientChamber(ctx, width, height, elapsed) {
    environment.render(ctx, width, height, elapsed, 0.25);
    sensors.renderBackground(ctx);
    turbine.render(ctx, elapsed);
    sensors.bolometer.render(ctx, elapsed);
  }

  states.register(CONFIG.STATES.MENU, {
    enter() {
      menus.clearButtons();
    },
    update(dt) {
      updateAmbientChamber(dt);
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        sound.playClick();
        startLevel(1);
        return;
      }
      if (input.mouse.justPressed) {
        const hit = menus.getClickedButton(input.mouse.x, input.mouse.y);
        if (hit === 'start') {
          sound.playClick();
          startLevel(1);
        } else if (hit === 'levels') {
          sound.playClick();
          states.transition(CONFIG.STATES.LEVEL_SELECT);
        } else if (hit === 'tutorial') {
          sound.playClick();
          states.transition(CONFIG.STATES.TUTORIAL);
        } else if (hit === 'settings') {
          sound.playClick();
          states.transition(CONFIG.STATES.SETTINGS);
        }
      }
    },
    render(ctx, width, height, elapsed) {
      renderAmbientChamber(ctx, width, height, elapsed);
      menus.renderMainMenu(ctx, width, height, {
        mx: input.mouse.x,
        my: input.mouse.y,
        progression,
      });
    },
  });

  states.register(CONFIG.STATES.LEVEL_SELECT, {
    enter() {
      menus.clearButtons();
    },
    update(dt) {
      updateAmbientChamber(dt);
      if (input.wasKeyPressed('Escape')) {
        sound.playClick();
        states.transition(CONFIG.STATES.MENU);
        return;
      }
      if (input.mouse.justPressed) {
        const hit = menus.getClickedButton(input.mouse.x, input.mouse.y);
        if (hit === 'back') {
          sound.playClick();
          states.transition(CONFIG.STATES.MENU);
        } else if (hit && hit.startsWith('level_')) {
          const id = Number(hit.replace('level_', ''));
          sound.playClick();
          startLevel(id);
        }
      }
    },
    render(ctx, width, height, elapsed) {
      renderAmbientChamber(ctx, width, height, elapsed);
      menus.renderLevelSelect(ctx, width, height, {
        mx: input.mouse.x,
        my: input.mouse.y,
        progression,
        demoUnlockAll: sound.demoUnlockAll,
      });
    },
  });

  states.register(CONFIG.STATES.TUTORIAL, {
    enter() {
      menus.clearButtons();
    },
    update(dt) {
      updateAmbientChamber(dt);
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Enter')) {
        sound.playClick();
        states.transition(CONFIG.STATES.MENU);
        return;
      }
      if (input.mouse.justPressed && menus.getClickedButton(input.mouse.x, input.mouse.y) === 'back') {
        sound.playClick();
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      renderAmbientChamber(ctx, width, height, elapsed);
      menus.renderTutorial(ctx, width, height, { mx: input.mouse.x, my: input.mouse.y });
    },
  });

  states.register(CONFIG.STATES.SETTINGS, {
    enter() {
      menus.clearButtons();
    },
    update(dt) {
      updateAmbientChamber(dt);
      if (input.wasKeyPressed('Escape')) {
        sound.playClick();
        states.transition(CONFIG.STATES.MENU);
        return;
      }
      if (input.mouse.justPressed) {
        const hit = menus.getClickedButton(input.mouse.x, input.mouse.y);
        if (hit === 'toggle_mute') {
          sound.muted = !sound.muted;
          sound.saveSettings();
          sound.playClick();
        } else if (hit === 'cycle_volume') {
          const steps = [0.25, 0.5, 0.75, 1.0];
          const next = steps.find((v) => v > sound.volume + 0.05) ?? steps[0];
          sound.volume = next;
          sound.saveSettings();
          sound.playClick();
        } else if (hit === 'toggle_demo') {
          sound.demoUnlockAll = !sound.demoUnlockAll;
          sound.saveSettings();
          sound.playClick();
        } else if (hit === 'back') {
          sound.playClick();
          states.transition(CONFIG.STATES.MENU);
        }
      }
    },
    render(ctx, width, height, elapsed) {
      renderAmbientChamber(ctx, width, height, elapsed);
      menus.renderSettings(ctx, width, height, {
        mx: input.mouse.x,
        my: input.mouse.y,
        sound,
      });
    },
  });

  states.register(CONFIG.STATES.PLAYING, {
    update(dt) {
      warnSoundCooldown = Math.max(0, warnSoundCooldown - dt);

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

      const coolingStatus = cooling.update(dt, {
        bolometer: sensors.bolometer,
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        coolHeld: input.isCoolantHeld(),
      });

      if (sensorStatus.newlyDetected > 0 || coolingStatus.newlyCooled > 0) {
        sound.playLockOn();
      }
      if ((telemetry.isWarning || sensorStatus.overheated || coolingStatus.maxTemp >= 82) && warnSoundCooldown <= 0) {
        sound.playWarning();
        warnSoundCooldown = 1.6;
      }

      const outcome = progression.update(dt, {
        turbineTelemetry: telemetry,
        sensorStatus,
        coolingStatus,
      });

      if (outcome === 'LEVEL_COMPLETE') {
        sound.playVictory();
        states.transition(CONFIG.STATES.LEVEL_COMPLETE);
        return;
      }
      if (outcome === 'VICTORY') {
        sound.playVictory();
        states.transition(CONFIG.STATES.VICTORY);
        return;
      }
      if (outcome === 'GAME_OVER') {
        sound.playFail();
        states.transition(CONFIG.STATES.GAME_OVER);
        return;
      }

      if (input.wasKeyPressed('KeyM')) {
        sound.muted = !sound.muted;
        sound.saveSettings();
      }
      if (input.wasRestartPressed()) {
        sound.playClick();
        startLevel(currentLevel.id);
      }
      if (input.wasPausePressed()) {
        sound.playClick();
        states.transition(CONFIG.STATES.PAUSED);
      }
    },
    render(ctx, width, height, elapsed) {
      const t = turbine.getTelemetry();
      const s = sensors.getStatus();
      const c = cooling.getStatus();
      const objectiveItems = progression.getObjectiveItems({
        turbineTelemetry: t,
        sensorStatus: s,
        coolingStatus: c,
      });

      ctx.save();
      if (t.isSpiking) {
        const shakeX = Math.sin(elapsed * 58) * 1.8;
        const shakeY = Math.cos(elapsed * 64) * 1.4;
        ctx.translate(shakeX, shakeY);
      }

      environment.render(ctx, width, height, elapsed, t.flowIntensity);
      sensors.renderBackground(ctx);
      hazards.renderHazards(ctx, elapsed);
      cooling.render(ctx, sensors.bolometer, elapsed);
      turbine.render(ctx, elapsed);
      sensors.renderForeground(ctx, elapsed, input.mouse.x, input.mouse.y, turbine.hasSensorPower());
      ctx.restore();

      hazards.renderThermalOverlay(ctx, width, height, {
        bolometer: sensors.bolometer,
        generatorOverloaded: t.isOverloaded,
        elapsed,
      });
      hud.render(ctx, width, height, {
        level: currentLevel,
        telemetry: t,
        objectiveItems,
        timeRemaining: progression.timeRemaining,
        muted: sound.muted,
      });
    },
  });

  states.register(CONFIG.STATES.PAUSED, {
    update() {
      if (input.wasPausePressed() || input.wasKeyPressed('Enter')) {
        sound.playClick();
        states.transition(CONFIG.STATES.PLAYING);
      } else if (input.wasRestartPressed()) {
        sound.playClick();
        startLevel(currentLevel.id);
      } else if (input.wasKeyPressed('KeyM')) {
        sound.playClick();
        states.transition(CONFIG.STATES.MENU);
      }
    },
    render(ctx, width, height, elapsed) {
      environment.render(ctx, width, height, elapsed, 0.1);
      sensors.renderBackground(ctx);
      hazards.renderHazards(ctx, elapsed);
      cooling.render(ctx, sensors.bolometer, elapsed);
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
        sound.playClick();
        startLevel(Math.min(LEVELS.length, currentLevel.id + 1));
      } else if (input.wasRestartPressed()) {
        sound.playClick();
        startLevel(currentLevel.id);
      } else if (input.wasKeyPressed('KeyM')) {
        sound.playClick();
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
        `TIME BONUS: +${r.timeBonus} | INTEGRITY: +${r.integrityBonus} | OPTIMAL RPM: +${r.optimalBonus} | MASTERY: +${r.spikeBonus}`,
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
      if (
        input.wasKeyPressed('Enter') ||
        input.wasKeyPressed('Space') ||
        input.wasRestartPressed() ||
        input.mouse.justPressed
      ) {
        sound.playClick();
        startLevel(currentLevel.id);
      } else if (input.wasKeyPressed('KeyM')) {
        sound.playClick();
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
      ctx.font = '500 14px Consolas, monospace';
      ctx.fillText(r.summary || '', width / 2, height / 2 + 24);

      ctx.fillStyle = CONFIG.COLORS.copperGlow;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ENTER / R / CLICK — RETRY LEVEL   |   M — MAIN MENU', width / 2, height / 2 + 88);
    },
  });

  states.register(CONFIG.STATES.VICTORY, {
    update() {
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.mouse.justPressed) {
        sound.playClick();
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
