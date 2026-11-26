import { describe, expect, it } from 'vitest';
import { getSurfaceProps, resolveEffectiveSurface } from '../src/physics/surfaces';
import { computeHorsepower, getTorqueAtRpm, stepPowertrain } from '../src/physics/powertrain';
import { stepBrakes } from '../src/physics/brakes';
import { getTireGripMultiplier } from '../src/physics/tires';
import {
  applyCollisionDamage,
  createInitialVehicleDynamicState,
  stepVehiclePhysics,
} from '../src/physics/vehiclePhysics';
import { refuelTank, restDriver, stepDriverNeeds } from '../src/physics/driverNeeds';
import { VEHICLE_SPECS } from '../src/vehicles/vehicleDefinitions';

describe('Vehicle Physics & Surface Simulation', () => {
  it('resolves weather and elevation effects on road surfaces', () => {
    expect(resolveEffectiveSurface('asphalt', 'clear', 'summer', 0)).toBe('asphalt');
    expect(resolveEffectiveSurface('asphalt', 'rain', 'summer', 0)).toBe('wet_asphalt');
    expect(resolveEffectiveSurface('asphalt', 'clear', 'winter', 5)).toBe('snow');
    expect(resolveEffectiveSurface('asphalt', 'clear', 'winter', 28)).toBe('ice');
    expect(resolveEffectiveSurface('sand', 'storm', 'autumn', 0)).toBe('mud');

    expect(getSurfaceProps('asphalt').friction).toBeGreaterThan(getSurfaceProps('wet_asphalt').friction);
    expect(getSurfaceProps('wet_asphalt').friction).toBeGreaterThan(getSurfaceProps('ice').friction);
  });

  it('computes realistic torque curve, horsepower, and manual clutch stall', () => {
    const cfg = VEHICLE_SPECS.semi_truck.physics.powertrain;
    const peakTorque = getTorqueAtRpm(cfg.peakTorqueRpm, cfg, 1.0);
    const lowTorque = getTorqueAtRpm(cfg.idleRpm, cfg, 1.0);
    expect(peakTorque).toBeGreaterThan(lowTorque);
    expect(computeHorsepower(peakTorque, cfg.peakTorqueRpm)).toBeGreaterThan(450);

    const state = createInitialVehicleDynamicState(VEHICLE_SPECS.semi_truck.physics);
    state.powertrain.mode = 'manual';
    state.powertrain.gear = 1;
    state.speedMs = 0.1;

    // Braking to a halt in gear 1 with clutch engaged (clutch = 0) should stall in manual mode
    stepPowertrain(state.powertrain, cfg, 0.1, 0, 0.8, false, false, 0, 1.0, 100, 0.02);
    expect(state.powertrain.stalled).toBe(true);
  });

  it('simulates ABS engagement on ice and brake fade overheating under sustained heavy braking', () => {
    const brakeState = { brakeTemp: 30, brakeFade: 0, absActive: false, retarderLevel: 0, engineBrake: false };
    const icyResult = stepBrakes(brakeState, 1.0, false, 22, 18000, 'ice', 1.0, 0, 0.05);
    expect(icyResult.absActive).toBe(true);

    // Sustained extreme braking overheats pads and triggers brake fade
    for (let i = 0; i < 60; i++) {
      stepBrakes(brakeState, 1.0, false, 35, 28000, 'asphalt', 1.0, 0, 0.5);
    }
    expect(brakeState.brakeTemp).toBeGreaterThan(320);
    expect(brakeState.brakeFade).toBeGreaterThan(0);
  });

  it('degrades grip with worn tires on wet asphalt', () => {
    const fresh = getTireGripMultiplier({ wear: 100, pressureBar: 8.5, optimalBar: 8.5 }, 'wet_asphalt');
    const bald = getTireGripMultiplier({ wear: 12, pressureBar: 8.5, optimalBar: 8.5 }, 'wet_asphalt');
    expect(fresh).toBeGreaterThan(bald * 1.4);
  });

  it('triggers rollover when cargo raises center of mass during high-speed sharp turns', () => {
    const cfg = VEHICLE_SPECS.semi_truck.physics;
    const state = createInitialVehicleDynamicState(cfg);
    state.speedMs = 28;
    state.cargoMassKg = 24000;
    state.cargoComHeightOffsetM = 1.4;

    for (let i = 0; i < 30; i++) {
      stepVehiclePhysics(
        state,
        cfg,
        { throttle: 1, brake: 0, steerInput: 1, handbrake: false, clutch: 0, shiftUp: false, shiftDown: false, ecuMultiplier: 1 },
        'asphalt',
        0,
        () => 0,
        0.03
      );
    }
    expect(state.rolloverWarning || state.isRolledOver).toBe(true);
  });

  it('applies collision damage across subsystems and tracks fuel & fatigue', () => {
    const state = createInitialVehicleDynamicState(VEHICLE_SPECS.pickup_car.physics);
    const dmg = applyCollisionDamage(state, 12, 'front');
    expect(dmg).toBeGreaterThan(15);
    expect(state.health.body).toBeLessThan(100);
    expect(state.health.engine).toBeLessThan(100);

    const needs = { fuelLiters: 50, maxFuelLiters: 95, fatiguePercent: 10 };
    stepDriverNeeds(needs, 4500, 6200, 1.0, 2, 0.1, 25, 10);
    expect(needs.fuelLiters).toBeLessThan(50);
    expect(needs.fatiguePercent).toBeGreaterThan(10);

    const refuel = refuelTank(needs, 1.5);
    expect(refuel.litersAdded).toBeGreaterThan(45);
    expect(needs.fuelLiters).toBe(95);

    restDriver(needs);
    expect(needs.fatiguePercent).toBe(0);
  });
});
