export const LEVEL_4 = {
  id: 4,
  name: 'Overload Zone',
  subtitle: 'Emergency Component Cooling & Thermal Triage',
  missionType: 'COOL_OVERHEATING',
  objectiveTitle: 'Cool All 3 Overheating Components Before 100°C',
  description: 'Aim at the 3 overheating chamber components and blast them with cryo-coolant (C / Shift / RMB) before meltdown.',
  timeLimit: 120,
  energyGoal: 0,
  goals: {
    componentsRequired: 3,
  },
  flywheel: {
    initialRpm: 540,
    maxRpm: 1200,
    optimalMin: 480,
    optimalMax: 860,
    throttlePower: 365,
    brakePower: 470,
    drag: 0.26,
  },
  torque: {
    baseBackspin: 36,
    spikeEnabled: true,
    initialDelay: 7.0,
    spikeIntervalMin: 8.5,
    spikeIntervalMax: 11.5,
    spikeWarningTime: 2.0,
    spikeDuration: 2.0,
    spikeMagnitude: 220,
  },
  generator: {
    maxOutputKw: 900,
  },
  bolometer: {
    range: 620,
    beamHalfAngle: 0.14,
  },
  spotlight: {
    enabled: false,
  },
  targets: [],
  overheatComponents: [
    { id: 'C4-1', name: 'STATOR BEARING', x: 820, y: 225, radius: 30, initialTemp: 46, heatRate: 2.1, coolTarget: 28 },
    { id: 'C4-2', name: 'TRANSFORMER CORE', x: 1070, y: 310, radius: 30, initialTemp: 40, heatRate: 2.4, coolTarget: 28 },
    { id: 'C4-3', name: 'CONDENSER VALVE', x: 920, y: 475, radius: 30, initialTemp: 36, heatRate: 2.2, coolTarget: 28 },
  ],
  hazards: [
    { id: 'H4-1', x: 950, y: 340, radius: 38, heatSpike: 26, cycleSeconds: 7.0, activeSeconds: 2.2 },
  ],
  hint: 'AIM at each overheating component & HOLD C / SHIFT / RMB to blast cryo-coolant until SAFE (28°C)',
};
