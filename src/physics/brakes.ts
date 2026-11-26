import { SurfaceType } from '../types';
import { getSurfaceProps } from './surfaces';

export interface BrakeState {
  brakeTemp: number;     // Celsius (ambient ~25)
  brakeFade: number;     // 0..1 (0 = optimal, 1 = severe overheating)
  absActive: boolean;
  retarderLevel: number; // 0..3
  engineBrake: boolean;
}

export interface BrakeResult {
  totalDecelForceN: number;
  absActive: boolean;
  brakeTemp: number;
  brakeFade: number;
}

export function stepBrakes(
  state: BrakeState,
  brakeInput: number,
  handbrake: boolean,
  speedMs: number,
  massKg: number,
  surface: SurfaceType,
  tireGripMultiplier: number,
  engineBrakeForceN: number,
  dt: number
): BrakeResult {
  const absSpeed = Math.abs(speedMs);
  const surfaceFriction = getSurfaceProps(surface).friction;
  const effectiveGrip = surfaceFriction * tireGripMultiplier;

  // Mechanical service brake demand
  const reqForce = (brakeInput > 0.02 ? brakeInput : 0) * massKg * 9.5 + (handbrake ? massKg * 11.0 : 0);

  // Heating & cooling model (heavy sustained downhill braking overheats friction pads above 320C)
  const heatGeneration = (reqForce * absSpeed) / 56000;
  const coolingRate = (state.brakeTemp - 25) * (0.04 + absSpeed * 0.0032);
  state.brakeTemp = Math.max(25, Math.min(720, state.brakeTemp + (heatGeneration - coolingRate) * dt));

  // Brake fade begins above 320C
  state.brakeFade = state.brakeTemp > 320 ? Math.min(0.65, (state.brakeTemp - 320) / 500) : 0;

  const fadedServiceForce = reqForce * (1 - state.brakeFade);

  // Retarder + Engine Brake (hydraulic/compression — does not heat friction pads)
  const retarderForce = absSpeed > 3 ? state.retarderLevel * massKg * 1.15 : 0;
  const extraEngineBrake = state.engineBrake && absSpeed > 2 ? engineBrakeForceN * 1.8 : engineBrakeForceN * 0.6;

  const maxTractionForce = massKg * 9.81 * effectiveGrip;
  const rawTotal = fadedServiceForce + retarderForce + extraEngineBrake;

  // ABS engages when requested brake force exceeds ~92% of tire-surface traction limit on slippery/wet surfaces
  const absThreshold = maxTractionForce * 0.92;
  state.absActive = brakeInput > 0.25 && absSpeed > 2.2 && rawTotal > absThreshold;

  const clampedForce = state.absActive
    ? absThreshold * (0.94 + 0.06 * Math.sin(Date.now() * 0.04))
    : Math.min(maxTractionForce * 1.05, rawTotal);

  return {
    totalDecelForceN: clampedForce,
    absActive: state.absActive,
    brakeTemp: state.brakeTemp,
    brakeFade: state.brakeFade,
  };
}
