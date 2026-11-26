import { SubsystemHealth, SurfaceType } from '../types';
import { PowertrainConfig, PowertrainState, stepPowertrain } from './powertrain';
import { BrakeState, stepBrakes } from './brakes';
import { getSurfaceProps } from './surfaces';
import { getTireGripMultiplier, getTireRollingMultiplier, TireState, updateTireWear } from './tires';

export interface VehiclePhysicsConfig {
  id: string;
  baseMassKg: number;
  dragCoeff: number;
  frontalAreaM2: number;
  wheelbaseM: number;
  trackWidthM: number;
  baseComHeightM: number;
  maxSteerRad: number;
  suspensionStiffness: number;
  powertrain: PowertrainConfig;
  optimalTireBar: number;
}

export interface VehicleDynamicState {
  x: number;
  y: number;
  z: number;
  headingRad: number;
  speedMs: number;
  lateralSpeedMs: number;
  steerAngle: number;
  pitchRad: number;
  rollAngleDeg: number;
  rolloverWarning: boolean;
  isRolledOver: boolean;
  cargoMassKg: number;
  cargoComHeightOffsetM: number;
  health: SubsystemHealth;
  dirtLevel: number;
  powertrain: PowertrainState;
  brakes: BrakeState;
  tires: TireState;
}

export function createInitialVehicleDynamicState(
  cfg: VehiclePhysicsConfig,
  x = 0,
  y = 0,
  z = 0
): VehicleDynamicState {
  return {
    x,
    y,
    z,
    headingRad: 0,
    speedMs: 0,
    lateralSpeedMs: 0,
    steerAngle: 0,
    pitchRad: 0,
    rollAngleDeg: 0,
    rolloverWarning: false,
    isRolledOver: false,
    cargoMassKg: 0,
    cargoComHeightOffsetM: 0,
    health: {
      engine: 100,
      transmission: 100,
      suspension: 100,
      body: 100,
      tires: 100,
    },
    dirtLevel: 0,
    powertrain: {
      mode: 'auto',
      gear: 1,
      rpm: cfg.powertrain.idleRpm,
      clutch: 0,
      awd: false,
      diffLock: false,
      stalled: false,
      shiftCooldown: 0,
    },
    brakes: {
      brakeTemp: 28,
      brakeFade: 0,
      absActive: false,
      retarderLevel: 0,
      engineBrake: false,
    },
    tires: {
      wear: 100,
      pressureBar: cfg.optimalTireBar,
      optimalBar: cfg.optimalTireBar,
    },
  };
}

export interface VehicleControlInputs {
  throttle: number;
  brake: number;
  steerInput: number; // -1..1
  handbrake: boolean;
  clutch: number;
  shiftUp: boolean;
  shiftDown: boolean;
  ecuMultiplier: number;
  implementDragN?: number;
}

export function stepVehiclePhysics(
  state: VehicleDynamicState,
  cfg: VehiclePhysicsConfig,
  inputs: VehicleControlInputs,
  surface: SurfaceType,
  slopeAngleRad: number,
  terrainHeightFn: (x: number, z: number) => number,
  dt: number
): { lateralG: number; wheelSlip: number } {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  if (state.isRolledOver) {
    state.speedMs *= Math.max(0, 1 - 3 * safeDt);
    return { lateralG: 0, wheelSlip: 0 };
  }

  const totalMass = cfg.baseMassKg + state.cargoMassKg;
  const comHeight = cfg.baseComHeightM + state.cargoComHeightOffsetM;
  const surfaceProps = getSurfaceProps(surface);

  state.tires.wear = state.health.tires;
  const tireGrip = getTireGripMultiplier(state.tires, surface);
  const effectiveFriction = surfaceProps.friction * tireGrip;

  // Steering pull if suspension or tires damaged below 30%
  let steeringPull = 0;
  if (state.health.suspension < 30 || state.health.tires < 30) {
    steeringPull = 0.08 * (1 - Math.min(state.health.suspension, state.health.tires) / 30);
  }

  // Speed-sensitive max steering angle reduction
  const speedNorm = Math.min(1, Math.abs(state.speedMs) / 30);
  const maxSteerAtSpeed = cfg.maxSteerRad * (1 - 0.58 * speedNorm);
  const targetSteer = Math.max(-1, Math.min(1, inputs.steerInput + steeringPull)) * maxSteerAtSpeed;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, safeDt * 9);

  // Powertrain
  const pt = stepPowertrain(
    state.powertrain,
    cfg.powertrain,
    state.speedMs,
    inputs.throttle,
    inputs.brake,
    inputs.shiftUp,
    inputs.shiftDown,
    inputs.clutch,
    inputs.ecuMultiplier,
    state.health.engine,
    safeDt
  );

  // Brakes
  const br = stepBrakes(
    state.brakes,
    inputs.brake,
    inputs.handbrake,
    state.speedMs,
    totalMass,
    surface,
    tireGrip,
    pt.engineBrakeForceN,
    safeDt
  );

  // Traction clamp on drive force
  const maxDriveTraction = totalMass * 9.81 * effectiveFriction * (state.powertrain.awd ? 1.15 : 0.72);
  const clampedDrive =
    Math.sign(pt.driveForceN) * Math.min(Math.abs(pt.driveForceN), maxDriveTraction);
  const wheelSlip =
    Math.abs(pt.driveForceN) > maxDriveTraction
      ? Math.min(1, (Math.abs(pt.driveForceN) - maxDriveTraction) / Math.max(1, maxDriveTraction))
      : 0;

  // Resistances: Aerodynamic + Rolling + Mud + Grade + Implement Drag
  const aeroDrag = 0.5 * 1.225 * cfg.dragCoeff * cfg.frontalAreaM2 * state.speedMs * Math.abs(state.speedMs);
  const rollingRes =
    totalMass * 9.81 * surfaceProps.rollingResistance * getTireRollingMultiplier(state.tires) * Math.sign(state.speedMs);
  const mudDrag = totalMass * surfaceProps.mudDrag * state.speedMs * 0.45;
  const gradeForce = totalMass * 9.81 * Math.sin(slopeAngleRad);
  const implementDrag = (inputs.implementDragN ?? 0) * Math.sign(state.speedMs || 1);

  const brakeSign = Math.abs(state.speedMs) > 0.05 ? -Math.sign(state.speedMs) : 0;
  const netForce =
    clampedDrive +
    brakeSign * br.totalDecelForceN -
    aeroDrag -
    rollingRes -
    mudDrag -
    gradeForce -
    (Math.abs(state.speedMs) > 0.1 ? implementDrag : 0);

  let nextSpeed = state.speedMs + (netForce / totalMass) * safeDt;
  // Prevent brake oscillation around 0
  if (Math.sign(nextSpeed) !== Math.sign(state.speedMs) && inputs.brake > 0.1 && Math.abs(clampedDrive) < br.totalDecelForceN) {
    nextSpeed = 0;
  }
  state.speedMs = nextSpeed;

  // Bicycle steering kinematics + understeer on low-grip surfaces
  const gripTurnFactor = Math.min(1, effectiveFriction / 0.55);
  const angularVel =
    Math.abs(state.speedMs) > 0.05
      ? (state.speedMs / cfg.wheelbaseM) * Math.tan(state.steerAngle) * gripTurnFactor
      : 0;

  state.headingRad += angularVel * safeDt;

  // Lateral G and body roll / rollover physics
  const lateralAccel = state.speedMs * angularVel;
  const lateralG = Math.abs(lateralAccel) / 9.81;

  // Critical rollover threshold: static stability factor SSF = trackWidth / (2 * comHeight)
  const ssf = cfg.trackWidthM / (2 * Math.max(0.5, comHeight));
  const suspHealthScale = 0.7 + 0.3 * (state.health.suspension / 100);
  const rolloverThresholdG = ssf * suspHealthScale;

  const targetRollDeg = Math.max(-35, Math.min(35, (lateralAccel / 9.81) * (24 / Math.max(0.4, ssf))));
  state.rollAngleDeg += (targetRollDeg - state.rollAngleDeg) * Math.min(1, safeDt * 7);

  state.rolloverWarning = lateralG > rolloverThresholdG * 0.72 || Math.abs(state.rollAngleDeg) > 16;
  if (lateralG > rolloverThresholdG && Math.abs(state.speedMs) > 9) {
    state.isRolledOver = true;
    state.rollAngleDeg = Math.sign(state.rollAngleDeg || 1) * 75;
    applyCollisionDamage(state, 12, 'side');
  }

  // World position integration (heading 0 = -Z forward)
  const forwardX = -Math.sin(state.headingRad);
  const forwardZ = -Math.cos(state.headingRad);
  state.x += forwardX * state.speedMs * safeDt;
  state.z += forwardZ * state.speedMs * safeDt;

  const groundY = terrainHeightFn(state.x, state.z);
  const aheadY = terrainHeightFn(state.x + forwardX * 2.2, state.z + forwardZ * 2.2);
  state.y = groundY;
  state.pitchRad = Math.atan2(aheadY - groundY, 2.2);

  // Dirt buildup on mud/sand/wet roads
  const dirtRate =
    surface === 'mud' ? 0.035 : surface === 'sand' ? 0.022 : surface === 'wet_asphalt' ? 0.008 : 0.001;
  state.dirtLevel = Math.min(1, state.dirtLevel + Math.abs(state.speedMs) * dirtRate * safeDt * 0.15);

  // Tire wear progression
  updateTireWear(state.tires, state.speedMs, lateralG, surface, safeDt);
  state.health.tires = state.tires.wear;

  return { lateralG, wheelSlip };
}

export function applyCollisionDamage(
  state: VehicleDynamicState,
  impactSpeedMs: number,
  impactZone: 'front' | 'side' | 'rear' | 'bottom' = 'front'
): number {
  if (impactSpeedMs < 2.5) return 0;
  const severity = Math.min(45, (impactSpeedMs - 2) * 2.4);
  state.health.body = Math.max(0, state.health.body - severity);

  if (impactZone === 'front') {
    state.health.engine = Math.max(0, state.health.engine - severity * 0.75);
    state.health.transmission = Math.max(0, state.health.transmission - severity * 0.4);
  } else if (impactZone === 'bottom') {
    state.health.suspension = Math.max(0, state.health.suspension - severity * 0.85);
    state.health.tires = Math.max(0, state.health.tires - severity * 0.5);
  } else {
    state.health.suspension = Math.max(0, state.health.suspension - severity * 0.45);
  }
  state.tires.wear = state.health.tires;
  return severity;
}
