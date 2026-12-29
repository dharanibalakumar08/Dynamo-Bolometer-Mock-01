export const LEVEL_1 = {
  id: 1,
  name: 'Training Chamber',
  subtitle: 'Hydroelectric Startup & Sensor Calibration',
  description: 'Spin up the flywheel to generate power, sweep the spotlight, and lock onto all 3 thermal nodes.',
  timeLimit: 120,
  energyGoal: 120,
  flywheel: {
    initialRpm: 120,
    maxRpm: 1200,
    optimalMin: 420,
    optimalMax: 900,
    throttlePower: 360,
    brakePower: 480,
    drag: 0.28,
  },
  torque: {
    baseBackspin: 22,
    spikeEnabled: false,
  },
  generator: {
    maxOutputKw: 750,
  },
  bolometer: {
    range: 600,
    beamHalfAngle: 0.15,
  },
  spotlight: {
    enabled: true,
    autoSpeed: 0.34,
    halfAngle: 0.26,
    range: 640,
  },
  targets: [
    { id: 'L1-A', x: 830, y: 245, radius: 28, heatOutput: 12, hidden: false },
    { id: 'L1-B', x: 1030, y: 350, radius: 26, heatOutput: 14, hidden: true },
    { id: 'L1-C', x: 910, y: 495, radius: 26, heatOutput: 15, hidden: true },
  ],
  hazards: [],
  hint: 'HOLD W to spin flywheel | AIM + LMB to scan thermal nodes | HOLD C/RMB to cool sensor',
};
