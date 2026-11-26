import { ImplementId, VehicleId } from '../types';
import { VehiclePhysicsConfig } from '../physics/vehiclePhysics';

export interface VehicleFullSpec {
  id: VehicleId;
  physics: VehiclePhysicsConfig;
  horsePower: number;
  maxFuelLiters: number;
  cabinEyeOffset: { x: number; y: number; z: number };
  workCamOffset: { x: number; y: number; z: number };
  supportedImplements: ImplementId[];
}

export const VEHICLE_SPECS: Record<VehicleId, VehicleFullSpec> = {
  semi_truck: {
    id: 'semi_truck',
    horsePower: 540,
    maxFuelLiters: 520,
    cabinEyeOffset: { x: -0.58, y: 2.68, z: -1.65 },
    workCamOffset: { x: 2.8, y: 3.4, z: 5.2 },
    supportedImplements: ['none', 'cargo_trailer'],
    physics: {
      id: 'semi_truck',
      baseMassKg: 8200,
      dragCoeff: 0.62,
      frontalAreaM2: 7.4,
      wheelbaseM: 4.4,
      trackWidthM: 2.25,
      baseComHeightM: 1.35,
      maxSteerRad: 0.56,
      suspensionStiffness: 1.0,
      optimalTireBar: 8.5,
      powertrain: {
        idleRpm: 650,
        maxRpm: 2400,
        peakTorqueNm: 2650,
        peakTorqueRpm: 1350,
        gearRatios: [11.2, 8.1, 5.9, 4.3, 3.1, 2.2, 1.55, 1.12, 0.85, 0.68],
        reverseRatio: 10.5,
        finalDrive: 3.25,
        wheelRadiusM: 0.54,
      },
    },
  },
  pickup_car: {
    id: 'pickup_car',
    horsePower: 280,
    maxFuelLiters: 95,
    cabinEyeOffset: { x: -0.42, y: 1.62, z: -0.35 },
    workCamOffset: { x: 2.2, y: 2.1, z: 3.8 },
    supportedImplements: ['none'],
    physics: {
      id: 'pickup_car',
      baseMassKg: 2150,
      dragCoeff: 0.36,
      frontalAreaM2: 2.8,
      wheelbaseM: 3.1,
      trackWidthM: 1.72,
      baseComHeightM: 0.72,
      maxSteerRad: 0.62,
      suspensionStiffness: 1.2,
      optimalTireBar: 2.4,
      powertrain: {
        idleRpm: 750,
        maxRpm: 6200,
        peakTorqueNm: 540,
        peakTorqueRpm: 3400,
        gearRatios: [4.2, 2.6, 1.75, 1.28, 1.0, 0.78],
        reverseRatio: 3.8,
        finalDrive: 3.73,
        wheelRadiusM: 0.4,
      },
    },
  },
  tractor: {
    id: 'tractor',
    horsePower: 260,
    maxFuelLiters: 360,
    cabinEyeOffset: { x: 0, y: 2.55, z: 0.15 },
    workCamOffset: { x: 2.8, y: 3.2, z: 4.5 },
    supportedImplements: ['none', 'plow', 'cultivator', 'seeder', 'sprayer'],
    physics: {
      id: 'tractor',
      baseMassKg: 7400,
      dragCoeff: 0.78,
      frontalAreaM2: 4.8,
      wheelbaseM: 3.0,
      trackWidthM: 2.15,
      baseComHeightM: 1.15,
      maxSteerRad: 0.65,
      suspensionStiffness: 0.9,
      optimalTireBar: 1.8,
      powertrain: {
        idleRpm: 700,
        maxRpm: 2300,
        peakTorqueNm: 1450,
        peakTorqueRpm: 1400,
        gearRatios: [14.0, 9.6, 6.8, 4.6, 3.1, 2.1, 1.45, 1.05],
        reverseRatio: 11.0,
        finalDrive: 4.2,
        wheelRadiusM: 0.72,
      },
    },
  },
  harvester: {
    id: 'harvester',
    horsePower: 380,
    maxFuelLiters: 540,
    cabinEyeOffset: { x: 0, y: 3.15, z: -2.1 },
    workCamOffset: { x: 4.2, y: 4.2, z: -3.2 },
    supportedImplements: ['none', 'header'],
    physics: {
      id: 'harvester',
      baseMassKg: 13200,
      dragCoeff: 0.85,
      frontalAreaM2: 7.2,
      wheelbaseM: 3.8,
      trackWidthM: 2.65,
      baseComHeightM: 1.45,
      maxSteerRad: 0.52,
      suspensionStiffness: 0.85,
      optimalTireBar: 2.5,
      powertrain: {
        idleRpm: 750,
        maxRpm: 2200,
        peakTorqueNm: 1950,
        peakTorqueRpm: 1450,
        gearRatios: [16.0, 10.5, 6.8, 4.1, 2.4, 1.4],
        reverseRatio: 12.0,
        finalDrive: 4.6,
        wheelRadiusM: 0.78,
      },
    },
  },
};
