import { Flywheel } from './Flywheel.js';
import { TorqueController } from './TorqueController.js';
import { GeneratorCoil } from './GeneratorCoil.js';

export class TurbineSystem {
  constructor() {
    this.flywheel = new Flywheel(440, 385, 154);
    this.torque = new TorqueController();
    this.generator = new GeneratorCoil(178, 458);
    this.reset();
  }

  reset(levelConfig = null) {
    this.flywheel.reset(levelConfig?.flywheel || {});
    this.torque.reset(levelConfig?.torque || {});
    this.generator.reset(levelConfig?.generator || {});

    this.integrity = 100; // 0..100%
    this.optimalBandTime = 0;
    this.peakOutputKw = 0;
    this.flowIntensity = 0.25;
    this.wasSpiking = false;
    this.spikesSurvived = 0;
  }

  update(dt, { throttle = false, brake = false, extraElectricalLoad = 0 } = {}) {
    const torqueState = this.torque.update(dt, this.flywheel);

    // Track completed torque spikes
    if (this.wasSpiking && !torqueState.isSpiking && this.flywheel.rpm >= 0) {
      this.spikesSurvived += 1;
    }
    this.wasSpiking = torqueState.isSpiking;

    // Coupled electromagnetic load from active scanning / coil draw
    const electricalDrag = extraElectricalLoad * 0.12;
    const totalExternalTorque = torqueState.externalTorque - electricalDrag;

    this.flywheel.update(dt, {
      throttle,
      brake,
      externalTorque: totalExternalTorque,
    });

    const genState = this.generator.update(dt, this.flywheel);
    this.peakOutputKw = Math.max(this.peakOutputKw, genState.outputKw);

    if (this.flywheel.isInOptimalBand()) {
      this.optimalBandTime += dt;
    }

    // Turbine mechanical & electrical integrity
    let integrityDelta = 0;
    if (this.flywheel.rpm < -30) {
      integrityDelta -= 9.5;
    }
    if (this.generator.isOverloaded) {
      integrityDelta -= 7.5;
    }
    if (this.flywheel.brakeHeat >= 92) {
      integrityDelta -= 5.0;
    }
    if (integrityDelta === 0 && this.flywheel.isInOptimalBand()) {
      integrityDelta = 1.8;
    }

    this.integrity = Math.max(0, Math.min(100, this.integrity + integrityDelta * dt));
    this.flowIntensity = throttle ? 1.0 : 0.2 + this.flywheel.getNormalizedSpeed() * 0.4;

    return this.getTelemetry();
  }

  hasSensorPower() {
    return this.generator.outputKw >= 20 || this.flywheel.rpm >= 45;
  }

  getTelemetry() {
    return {
      rpm: this.flywheel.rpm,
      optimalMin: this.flywheel.optimalMin,
      optimalMax: this.flywheel.optimalMax,
      inOptimalBand: this.flywheel.isInOptimalBand(),
      brakeHeat: this.flywheel.brakeHeat,
      backspinTorque: Math.abs(this.torque.currentTorque),
      isWarning: this.torque.isWarning,
      isSpiking: this.torque.isSpiking,
      stress: this.torque.stress,
      outputKw: this.generator.outputKw,
      totalEnergy: this.generator.totalEnergy,
      voltage: this.generator.voltage,
      coilTemp: this.generator.coilTemp,
      isOverloaded: this.generator.isOverloaded,
      integrity: this.integrity,
      flowIntensity: this.flowIntensity,
      optimalBandTime: this.optimalBandTime,
      spikesSurvived: this.spikesSurvived,
    };
  }

  render(ctx, elapsed) {
    this.generator.render(ctx, this.flywheel, elapsed);
    this.flywheel.render(ctx);
    this.torque.render(ctx, this.flywheel);
  }
}
