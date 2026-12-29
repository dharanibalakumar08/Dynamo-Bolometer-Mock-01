export const LEVEL_1 = {
  id: 1,
  name: 'Training Chamber',
  subtitle: 'Turbine Startup, Acceleration & Braking',
  missionType: 'RPM_TRAINING',
  objectiveTitle: 'Maintain Optimal RPM (400–850) for 10s',
  description: 'Start the hydroelectric turbine and hold the flywheel inside the green optimal RPM band for 10 seconds.',
  timeLimit: 120,
  energyGoal: 0,
  goals: {
    optimalRpmSeconds: 10,
  },
  flywheel: {
    initialRpm: 0,
    maxRpm: 1200,
    optimalMin: 400,
    optimalMax: 850,
    throttlePower: 360,
    brakePower: 480,
    drag: 0.25,
  },
  torque: {
    baseBackspin: 15,
    spikeEnabled: false,
  },
  generator: {
    maxOutputKw: 750,
  },
  bolometer: {
    range: 560,
    beamHalfAngle: 0.15,
  },
  spotlight: {
    enabled: false,
  },
  targets: [],
  overheatComponents: [],
  hazards: [],
  hint: 'HOLD W / UP to accelerate flywheel | HOLD S / SPACE to brake | Keep RPM in the green 400–850 band for 10s',
};
