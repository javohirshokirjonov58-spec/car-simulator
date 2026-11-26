import { TransmissionMode } from '../types';

export interface PowertrainConfig {
  idleRpm: number;
  maxRpm: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  gearRatios: number[]; // index 0 = 1st gear, etc.
  reverseRatio: number;
  finalDrive: number;
  wheelRadiusM: number;
}

export interface PowertrainState {
  mode: TransmissionMode;
  gear: number; // -1 = R, 0 = N, 1..N
  rpm: number;
  clutch: number; // 0 = engaged, 1 = pressed/disengaged
  awd: boolean;
  diffLock: boolean;
  stalled: boolean;
  shiftCooldown: number;
}

/**
 * Computes engine torque (Nm) using a realistic bell/plateau diesel/petrol curve.
 */
export function getTorqueAtRpm(
  rpm: number,
  cfg: PowertrainConfig,
  ecuMultiplier = 1.0
): number {
  const clamped = Math.max(cfg.idleRpm * 0.7, Math.min(cfg.maxRpm, rpm));
  const norm = (clamped - cfg.idleRpm) / Math.max(1, cfg.maxRpm - cfg.idleRpm);
  const peakNorm = (cfg.peakTorqueRpm - cfg.idleRpm) / Math.max(1, cfg.maxRpm - cfg.idleRpm);

  // Smooth plateau torque curve peaking near peakTorqueRpm and tapering toward redline
  const dist = norm - peakNorm;
  const shape = dist < 0
    ? 0.62 + 0.38 * Math.exp(-Math.pow(dist * 2.2, 2))
    : 1.0 - 0.35 * Math.pow(dist / Math.max(0.15, 1 - peakNorm), 1.6);

  return Math.max(80, cfg.peakTorqueNm * Math.max(0.45, shape) * ecuMultiplier);
}

export function computeHorsepower(torqueNm: number, rpm: number): number {
  return (torqueNm * rpm) / 7127;
}

export function stepPowertrain(
  state: PowertrainState,
  cfg: PowertrainConfig,
  speedMs: number,
  throttle: number,
  brake: number,
  shiftUpReq: boolean,
  shiftDownReq: boolean,
  clutchInput: number,
  ecuMultiplier: number,
  engineHealth: number,
  dt: number
): { driveForceN: number; engineBrakeForceN: number; shifted: boolean } {
  state.shiftCooldown = Math.max(0, state.shiftCooldown - dt);
  let shifted = false;

  // Manual clutch vs automatic clutch handling
  if (state.mode === 'manual') {
    state.clutch = Math.max(0, Math.min(1, clutchInput));
  } else {
    // Auto-feather clutch at very low speed or during shift
    const autoClutch = Math.abs(speedMs) < 2.5 && throttle < 0.05 ? 0.85 : 0;
    state.clutch = state.shiftCooldown > 0.05 ? 1.0 : autoClutch;
  }

  // Shift logic
  const absSpeed = Math.abs(speedMs);
  if (state.mode === 'auto') {
    if (state.shiftCooldown <= 0) {
      if (state.gear === 0 && throttle > 0.1) {
        state.gear = 1;
        shifted = true;
      } else if (state.gear === 1 && brake > 0.4 && absSpeed < 0.8 && throttle < 0.05) {
        state.gear = -1;
        shifted = true;
      } else if (state.gear === -1 && throttle > 0.25 && absSpeed < 0.8) {
        state.gear = 1;
        shifted = true;
      } else if (state.gear > 0) {
        if (state.rpm > cfg.maxRpm * 0.86 && state.gear < cfg.gearRatios.length) {
          state.gear++;
          state.shiftCooldown = 0.28;
          shifted = true;
        } else if (state.rpm < cfg.maxRpm * 0.36 && state.gear > 1) {
          state.gear--;
          state.shiftCooldown = 0.24;
          shifted = true;
        }
      }
    }
  } else {
    // Semi-auto or manual
    const canShift = state.mode === 'semi_auto' || state.clutch > 0.45 || state.gear === 0;
    if (canShift && state.shiftCooldown <= 0) {
      if (shiftUpReq && state.gear < cfg.gearRatios.length) {
        state.gear = state.gear === -1 ? 0 : state.gear + 1;
        state.shiftCooldown = 0.22;
        shifted = true;
      } else if (shiftDownReq && state.gear > -1) {
        state.gear = state.gear - 1;
        state.shiftCooldown = 0.22;
        shifted = true;
      }
    }
  }

  // Active gear ratio
  let ratio = 0;
  if (state.gear === -1) ratio = -cfg.reverseRatio;
  else if (state.gear > 0) ratio = cfg.gearRatios[state.gear - 1] ?? cfg.gearRatios[cfg.gearRatios.length - 1];

  const wheelAngularVel = speedMs / Math.max(0.2, cfg.wheelRadiusM);
  const wheelRpmFromGround = (wheelAngularVel * 60) / (2 * Math.PI);
  const coupledRpm = Math.abs(wheelRpmFromGround * ratio * cfg.finalDrive);

  const engagement = 1 - state.clutch;
  const freeRevTarget = cfg.idleRpm + throttle * (cfg.maxRpm - cfg.idleRpm);

  if (state.stalled) {
    state.rpm = Math.max(0, state.rpm - 1200 * dt);
    return { driveForceN: 0, engineBrakeForceN: 0, shifted };
  }

  if (state.gear === 0 || engagement < 0.15) {
    state.rpm += (freeRevTarget - state.rpm) * Math.min(1, dt * 6);
  } else {
    const targetRpm = Math.max(cfg.idleRpm * 0.85, coupledRpm + throttle * 220);
    state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 10);
  }
  state.rpm = Math.max(0, Math.min(cfg.maxRpm * 1.04, state.rpm));

  // Manual stall check or damaged engine (<30% health) stall check
  if (
    state.mode === 'manual' &&
    state.gear !== 0 &&
    engagement > 0.85 &&
    absSpeed < 0.7 &&
    throttle < 0.05 &&
    brake > 0.3
  ) {
    state.stalled = true;
    return { driveForceN: 0, engineBrakeForceN: 0, shifted };
  }
  if (engineHealth < 30 && throttle > 0.6 && Math.random() < (30 - engineHealth) * 0.002 * dt * 60) {
    state.stalled = true;
    return { driveForceN: 0, engineBrakeForceN: 0, shifted };
  }

  if (state.gear === 0) {
    return { driveForceN: 0, engineBrakeForceN: 0, shifted };
  }

  const healthFactor = Math.max(0.35, engineHealth / 100);
  const torque = getTorqueAtRpm(state.rpm, cfg, ecuMultiplier) * healthFactor;
  const tractionSplit = (state.awd ? 1.18 : 1.0) * (state.diffLock ? 1.15 : 1.0);
  const wheelTorque = torque * ratio * cfg.finalDrive * engagement * throttle * tractionSplit;
  const driveForceN = wheelTorque / Math.max(0.2, cfg.wheelRadiusM);

  // Engine braking when off-throttle in gear
  const engineBrakeForceN =
    throttle < 0.04 && engagement > 0.5 && absSpeed > 1.5
      ? Math.abs(ratio) * cfg.finalDrive * 140
      : 0;

  return { driveForceN, engineBrakeForceN, shifted };
}
