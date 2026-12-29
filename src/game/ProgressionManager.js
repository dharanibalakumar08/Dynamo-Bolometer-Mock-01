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

  update(dt, { turbineTelemetry, sensorStatus }) {
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    const energyMet = turbineTelemetry.totalEnergy >= this.currentLevel.energyGoal;
    const targetsMet = sensorStatus.allDetected;

    if (energyMet && targetsMet) {
      return this._completeLevel(turbineTelemetry, sensorStatus);
    }

    if (turbineTelemetry.integrity <= 0) {
      this.lastResult = {
        outcome: 'GAME_OVER',
        reason: 'TURBINE INTEGRITY CRITICAL',
        levelId: this.currentLevel.id,
        levelName: this.currentLevel.name,
        energy: turbineTelemetry.totalEnergy,
        energyGoal: this.currentLevel.energyGoal,
        detected: sensorStatus.detectedCount,
        totalTargets: sensorStatus.totalTargets,
      };
      return 'GAME_OVER';
    }

    if (this.timeRemaining <= 0) {
      this.lastResult = {
        outcome: 'GAME_OVER',
        reason: 'SHIFT TIMER EXPIRED',
        levelId: this.currentLevel.id,
        levelName: this.currentLevel.name,
        energy: turbineTelemetry.totalEnergy,
        energyGoal: this.currentLevel.energyGoal,
        detected: sensorStatus.detectedCount,
        totalTargets: sensorStatus.totalTargets,
      };
      return 'GAME_OVER';
    }

    return null;
  }

  _completeLevel(t, s) {
    const baseScore = 1000 * this.currentLevel.id;
    const timeBonus = Math.round(this.timeRemaining * 25);
    const integrityBonus = Math.round(t.integrity * 12);
    const optimalBonus = Math.round(t.optimalBandTime * 15);
    const spikeBonus = t.spikesSurvived * 150;
    const totalScore = baseScore + timeBonus + integrityBonus + optimalBonus + spikeBonus;

    const rank =
      t.integrity >= 88 && this.timeRemaining >= this.currentLevel.timeLimit * 0.35
        ? 'S'
        : t.integrity >= 70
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
