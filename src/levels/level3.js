export const LEVEL_3 = {
  id: 3,
  name: 'Thermal Hunt',
  subtitle: 'Bolometer Scanning & Spotlight Detection',
  missionType: 'THERMAL_HUNT',
  objectiveTitle: 'Detect All 3 Hidden Heat Sources',
  description: 'Sweep the rotating spotlight and aim the bolometer sensor to find and lock onto 3 hidden heat sources.',
  timeLimit: 120,
  energyGoal: 0,
  goals: {
    targetsRequired: 3,
  },
  flywheel: {
    initialRpm: 560,
    maxRpm: 1200,
    optimalMin: 420,
    optimalMax: 880,
    throttlePower: 350,
    brakePower: 460,
    drag: 0.2,
  },
  torque: {
    baseBackspin: 22,
    spikeEnabled: false,
  },
  generator: {
    maxOutputKw: 850,
  },
  bolometer: {
    range: 610,
    beamHalfAngle: 0.15,
  },
  spotlight: {
    enabled: true,
    autoSpeed: 0.42,
    halfAngle: 0.24,
    range: 650,
  },
  targets: [
    { id: 'L3-A', x: 810, y: 215, radius: 28, heatOutput: 16, hidden: true },
    { id: 'L3-B', x: 1055, y: 315, radius: 26, heatOutput: 18, driftRadius: 28, driftSpeed: 0.45, hidden: true },
    { id: 'L3-C', x: 925, y: 480, radius: 28, heatOutput: 17, hidden: true },
  ],
  overheatComponents: [],
  hazards: [],
  hint: 'Steer spotlight with Q/E (or A/D) | Aim & hold LMB to scan hidden heat sources | Keep turbine spinning for sensor power',
};
