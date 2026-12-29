import { LEVELS } from '../levels/LevelRegistry.js';

const STORAGE_KEY = 'dynamo_bolometer_progress_v1';

export class ProgressionManager {
  constructor() {
    this.unlockedLevel = 1;
    this.bestScores = {};
    this.currentLevel = LEVELS[0];
    this.timeRemaining = 120;
    this.lastResult = null;
    this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.unlockedLevel === 'number') {
        this.unlockedLevel = Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel));
      }
      if (parsed.bestScores && typeof parsed.bestScores === 'object') {
        this.bestScores = parsed.bestScores;
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  _save() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          bestScores: this.bestScores,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  startLevel(levelConfig) {
    this.currentLevel = levelConfig;
    this.timeRemaining = levelConfig.timeLimit;
    this.lastResult = null;
  }

  getObjectiveItems({ turbineTelemetry: t, sensorStatus: s, coolingStatus: c }) {
    const lvl = this.currentLevel;
    const g = lvl.goals || {};

    switch (lvl.missionType) {
      case 'RPM_TRAINING': {
        const req = g.optimalRpmSeconds ?? 10;
        const cur = Math.min(req, t.optimalBandTime);
        return [
          {
            label: `HOLD OPTIMAL RPM (${lvl.flywheel.optimalMin}-${lvl.flywheel.optimalMax})`,
            valueText: `${cur.toFixed(1)} / ${req}s`,
            pct: cur / req,
            done: cur >= req,
          },
        ];
      }
      case 'TORQUE_BALANCE': {
        const reqSpikes = g.spikesRequired ?? 3;
        const reqTime = g.optimalRpmSeconds ?? 12;
        const curSpikes = Math.min(reqSpikes, t.spikesSurvived);
        const curTime = Math.min(reqTime, t.optimalBandTime);
        return [
          {
            label: 'COUNTER TORQUE SPIKES',
            valueText: `${curSpikes} / ${reqSpikes}`,
            pct: curSpikes / reqSpikes,
            done: curSpikes >= reqSpikes,
          },
          {
            label: 'SAFE RPM STABILITY',
            valueText: `${curTime.toFixed(1)} / ${reqTime}s`,
            pct: curTime / reqTime,
            done: curTime >= reqTime,
          },
        ];
      }
      case 'THERMAL_HUNT': {
        const req = g.targetsRequired ?? s.totalTargets;
        return [
          {
            label: 'DETECT HIDDEN HEAT SOURCES',
            valueText: `${s.detectedCount} / ${req}`,
            pct: req > 0 ? s.detectedCount / req : 1,
            done: s.detectedCount >= req,
          },
        ];
      }
      case 'COOL_OVERHEATING': {
        const req = g.componentsRequired ?? c.totalComponents;
        return [
          {
            label: 'COOL OVERHEATING UNITS',
            valueText: `${c.cooledCount} / ${req}`,
            pct: req > 0 ? c.cooledCount / req : 1,
            done: c.cooledCount >= req,
          },
        ];
      }
      case 'FINAL_COMBINED': {
        const reqE = g.energyGoal ?? 180;
        const reqS = g.spikesRequired ?? 2;
        const reqT = g.targetsRequired ?? 2;
        const reqC = g.componentsRequired ?? 2;
        return [
          {
            label: 'ENERGY',
            valueText: `${t.totalEnergy.toFixed(0)}/${reqE} kWh`,
            pct: Math.min(1, t.totalEnergy / reqE),
            done: t.totalEnergy >= reqE,
          },
          {
            label: 'SPIKES',
            valueText: `${Math.min(reqS, t.spikesSurvived)}/${reqS}`,
            pct: Math.min(1, t.spikesSurvived / reqS),
            done: t.spikesSurvived >= reqS,
          },
          {
            label: 'HEAT',
            valueText: `${s.detectedCount}/${reqT}`,
            pct: Math.min(1, s.detectedCount / reqT),
            done: s.detectedCount >= reqT,
          },
          {
            label: 'COOLED',
            valueText: `${c.cooledCount}/${reqC}`,
            pct: Math.min(1, c.cooledCount / reqC),
            done: c.cooledCount >= reqC,
          },
        ];
      }
      default:
        return [];
    }
  }

  update(dt, { turbineTelemetry, sensorStatus, coolingStatus }) {
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    const items = this.getObjectiveItems({ turbineTelemetry, sensorStatus, coolingStatus });
    const allComplete = items.length > 0 && items.every((item) => item.done);

    if (allComplete) {
      return this._completeLevel(turbineTelemetry, sensorStatus, coolingStatus);
    }

    if (coolingStatus && coolingStatus.meltdown) {
      return this._failLevel('COMPONENT MELTDOWN (100°C REACHED)', items);
    }

    if (turbineTelemetry.integrity <= 0) {
      return this._failLevel('TURBINE INTEGRITY CRITICAL', items);
    }

    if (this.timeRemaining <= 0) {
      return this._failLevel('SHIFT TIMER EXPIRED', items);
    }

    return null;
  }

  _failLevel(reason, items) {
    this.lastResult = {
      outcome: 'GAME_OVER',
      reason,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      summary: items.map((i) => `${i.label}: ${i.valueText}`).join('  |  '),
    };
    return 'GAME_OVER';
  }

  _completeLevel(t, s, c) {
    const baseScore = 1000 * this.currentLevel.id;
    const timeBonus = Math.round(this.timeRemaining * 25);
    const integrityBonus = Math.round(t.integrity * 12);
    const optimalBonus = Math.round(t.optimalBandTime * 15);
    const spikeBonus = t.spikesSurvived * 150 + (c?.cooledCount || 0) * 150;
    const totalScore = baseScore + timeBonus + integrityBonus + optimalBonus + spikeBonus;

    const rank =
      t.integrity >= 85 && this.timeRemaining >= this.currentLevel.timeLimit * 0.3
        ? 'S'
        : t.integrity >= 65
          ? 'A'
          : t.integrity >= 45
            ? 'B'
            : 'C';

    const prevBest = this.bestScores[this.currentLevel.id] || 0;
    const isNewRecord = totalScore > prevBest;
    if (isNewRecord) {
      this.bestScores[this.currentLevel.id] = totalScore;
    }

    if (this.currentLevel.id < LEVELS.length) {
      this.unlockedLevel = Math.max(this.unlockedLevel, this.currentLevel.id + 1);
    }
    this._save();

    const isFinal = this.currentLevel.id >= LEVELS.length;
    this.lastResult = {
      outcome: isFinal ? 'VICTORY' : 'LEVEL_COMPLETE',
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      score: totalScore,
      baseScore,
      timeBonus,
      integrityBonus,
      optimalBonus,
      spikeBonus,
      rank,
      isNewRecord,
      timeRemaining: this.timeRemaining,
      integrity: t.integrity,
      detected: s.detectedCount,
      totalTargets: s.totalTargets,
      campaignTotal: this.getCampaignTotalScore(),
    };

    return this.lastResult.outcome;
  }

  getCampaignTotalScore() {
    return Object.values(this.bestScores).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }
}
