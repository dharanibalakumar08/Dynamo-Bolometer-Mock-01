import { CONFIG } from '../config.js';
import { LEVELS } from '../levels/LevelRegistry.js';

export class MenuRenderer {
  constructor() {
    this.buttons = [];
  }

  clearButtons() {
    this.buttons = [];
  }

  registerButton(id, x, y, w, h, label, { accent = false, disabled = false, sublabel = '' } = {}) {
    const btn = { id, x, y, w, h, label, accent, disabled, sublabel };
    this.buttons.push(btn);
    return btn;
  }

  getClickedButton(mx, my) {
    for (const b of this.buttons) {
      if (!b.disabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  }

  _drawButton(ctx, b, mx, my) {
    const hovered = !b.disabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
    ctx.save();
    ctx.fillStyle = b.disabled
      ? 'rgba(15, 23, 35, 0.55)'
      : hovered
        ? b.accent
          ? 'rgba(245, 158, 11, 0.28)'
          : 'rgba(34, 211, 238, 0.22)'
        : 'rgba(15, 23, 35, 0.88)';
    ctx.fillRect(b.x, b.y, b.w, b.h);

    ctx.strokeStyle = b.disabled
      ? '#263345'
      : hovered
        ? b.accent
          ? CONFIG.COLORS.copperGlow
          : CONFIG.COLORS.cyan
        : b.accent
          ? CONFIG.COLORS.copper
          : '#3b4f6b';
    ctx.lineWidth = hovered ? 2.5 : 1.5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);

    ctx.fillStyle = b.disabled ? '#475569' : b.accent ? CONFIG.COLORS.copperGlow : CONFIG.COLORS.text;
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + (b.sublabel ? 26 : b.h / 2 + 6));

    if (b.sublabel) {
      ctx.fillStyle = b.disabled ? '#475569' : CONFIG.COLORS.textDim;
      ctx.font = '500 12px Consolas, monospace';
      ctx.fillText(b.sublabel, b.x + b.w / 2, b.y + 46);
    }
    ctx.restore();
  }

  renderMainMenu(ctx, width, height, { mx, my, progression }) {
    this.clearButtons();
    ctx.fillStyle = 'rgba(6, 10, 16, 0.68)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(CONFIG.TITLE, width / 2, 165);

    ctx.fillStyle = CONFIG.COLORS.cyan;
    ctx.font = '600 16px Consolas, monospace';
    ctx.fillText('HYDROELECTRIC TURBINE & RADIANT BOLOMETER SIMULATION', width / 2, 200);

    const bx = width / 2 - 170;
    const bw = 340;
    this.registerButton('start', bx, 250, bw, 56, 'START CAMPAIGN', { accent: true });
    this.registerButton('levels', bx, 322, bw, 52, 'LEVEL SELECT (5 CHAMBERS)');
    this.registerButton('tutorial', bx, 390, bw, 52, 'OPERATOR TUTORIAL');
    this.registerButton('settings', bx, 458, bw, 52, 'AUDIO & SETTINGS');

    for (const b of this.buttons) {
      this._drawButton(ctx, b, mx, my);
    }

    ctx.fillStyle = CONFIG.COLORS.textDim;
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText(
      `CAMPAIGN SCORE: ${progression.getCampaignTotalScore()}  |  UNLOCKED: ${progression.unlockedLevel} / ${LEVELS.length}`,
      width / 2,
      height - 42
    );
  }

  renderLevelSelect(ctx, width, height, { mx, my, progression, demoUnlockAll }) {
    this.clearButtons();
    ctx.fillStyle = 'rgba(6, 10, 16, 0.82)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SELECT TURBINE CHAMBER', width / 2, 95);

    const cardW = 340;
    const cardH = 112;
    const positions = [
      [110, 150],
      [470, 150],
      [830, 150],
      [290, 295],
      [650, 295],
    ];

    LEVELS.forEach((lvl, idx) => {
      const [x, y] = positions[idx];
      const unlocked = demoUnlockAll || lvl.id <= progression.unlockedLevel;
      const best = progression.bestScores[lvl.id] || 0;
      const sub = unlocked
        ? `GOAL: ${lvl.energyGoal} kWh | ${lvl.targets.length} TARGETS | BEST: ${best}`
        : 'LOCKED — COMPLETE PREVIOUS CHAMBER';
      this.registerButton(`level_${lvl.id}`, x, y, cardW, cardH, `${lvl.id}. ${lvl.name.toUpperCase()}`, {
        accent: lvl.id === progression.unlockedLevel,
        disabled: !unlocked,
        sublabel: sub,
      });
    });

    this.registerButton('back', width / 2 - 120, 560, 240, 48, 'BACK TO MENU');
    for (const b of this.buttons) {
      this._drawButton(ctx, b, mx, my);
    }
  }

  renderTutorial(ctx, width, height, { mx, my }) {
    this.clearButtons();
    ctx.fillStyle = 'rgba(6, 10, 16, 0.86)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.font = '700 38px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('OPERATOR BRIEFING & CONTROLS', width / 2, 86);

    const panels = [
      {
        title: '1. HYDRO FLYWHEEL & GENERATOR',
        lines: [
          'Hold W / UP to open hydro intake and accelerate RPM.',
          'Hold S / DOWN / SPACE to engage caliper brakes.',
          'Keep RPM in the GREEN optimal band for max kW & integrity.',
        ],
      },
      {
        title: '2. BACKSPIN TORQUE SPIKES',
        lines: [
          'Watch for flashing amber/red spike alerts above the turbine.',
          'Counter sudden reverse torque with throttle (W).',
          'Sustained reverse spin or coil overload drains integrity.',
        ],
      },
      {
        title: '3. SPOTLIGHT & BOLOMETER',
        lines: [
          'Steer the gantry spotlight with Q/E (or A/D) to reveal targets.',
          'Aim with MOUSE and hold LEFT-CLICK to lock hidden heat nodes.',
          'Scanning while illuminated by spotlight locks 45% faster.',
        ],
      },
      {
        title: '4. SENSOR COOLING & HAZARDS',
        lines: [
          'Scanning heat sources and active flare vents raises sensor temp.',
          'Hold C / SHIFT / RIGHT-CLICK to purge cryo-coolant.',
          'If sensor overheats (100°C), cool it below 60°C to resume.',
        ],
      },
    ];

    panels.forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 110 + col * 545;
      const y = 132 + row * 195;
      ctx.fillStyle = 'rgba(15, 23, 35, 0.9)';
      ctx.fillRect(x, y, 515, 168);
      ctx.strokeStyle = '#33465f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 515, 168);

      ctx.textAlign = 'left';
      ctx.fillStyle = CONFIG.COLORS.cyan;
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(p.title, x + 20, y + 34);

      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
      p.lines.forEach((line, li) => {
        ctx.fillText(`• ${line}`, x + 20, y + 70 + li * 30);
      });
    });

    this.registerButton('back', width / 2 - 120, 565, 240, 48, 'BACK TO MENU', { accent: true });
    for (const b of this.buttons) {
      this._drawButton(ctx, b, mx, my);
    }
  }

  renderSettings(ctx, width, height, { mx, my, sound }) {
    this.clearButtons();
    ctx.fillStyle = 'rgba(6, 10, 16, 0.86)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = CONFIG.COLORS.copperGlow;
    ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('AUDIO & DEMO SETTINGS', width / 2, 110);

    const bx = width / 2 - 200;
    const bw = 400;
    this.registerButton('toggle_mute', bx, 180, bw, 56, `SOUND EFFECTS: ${sound.muted ? 'MUTED' : 'ENABLED'}`);
    this.registerButton(
      'cycle_volume',
      bx,
      254,
      bw,
      56,
      `MASTER VOLUME: ${Math.round(sound.volume * 100)}% (CLICK TO CYCLE)`
    );
    this.registerButton(
      'toggle_demo',
      bx,
      328,
      bw,
      56,
      `DEMO UNLOCK ALL 5 LEVELS: ${sound.demoUnlockAll ? 'ON' : 'OFF'}`,
      { accent: sound.demoUnlockAll }
    );
    this.registerButton('back', width / 2 - 120, 470, 240, 50, 'BACK TO MENU', { accent: true });

    for (const b of this.buttons) {
      this._drawButton(ctx, b, mx, my);
    }
  }
}
