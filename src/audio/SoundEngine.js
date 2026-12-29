const SETTINGS_KEY = 'dynamo_bolometer_settings_v1';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.45;
    this.demoUnlockAll = false;
    this._loadSettings();
  }

  _loadSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (typeof parsed.volume === 'number') this.volume = Math.max(0, Math.min(1, parsed.volume));
      if (typeof parsed.demoUnlockAll === 'boolean') this.demoUnlockAll = parsed.demoUnlockAll;
    } catch {
      // Ignore storage errors
    }
  }

  saveSettings() {
    try {
      window.localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          muted: this.muted,
          volume: this.volume,
          demoUnlockAll: this.demoUnlockAll,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainScale = 0.25, endFreq = null) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const peak = this.volume * gainScale;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._tone(520, 0.06, 'triangle', 0.22, 340);
  }

  playLockOn() {
    this._tone(660, 0.14, 'sine', 0.28, 990);
    setTimeout(() => this._tone(990, 0.18, 'triangle', 0.24, 1320), 75);
  }

  playWarning() {
    this._tone(220, 0.18, 'sawtooth', 0.18, 180);
  }

  playVictory() {
    this._tone(523.25, 0.18, 'triangle', 0.26);
    setTimeout(() => this._tone(659.25, 0.18, 'triangle', 0.26), 110);
    setTimeout(() => this._tone(783.99, 0.34, 'triangle', 0.3), 220);
  }

  playFail() {
    this._tone(300, 0.42, 'sawtooth', 0.22, 95);
  }
}
