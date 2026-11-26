import { ImplementId } from '../types';

export interface ImplementSpec {
  id: ImplementId;
  name: string;
  requiredHp: number;
  workingWidthM: number;
  ptoRequired: boolean;
  hitchType: '3point' | '5th_wheel' | 'front_header' | 'none';
  dragForceN: number;
  operation?: 'plow' | 'cultivate' | 'seed' | 'fertilize' | 'harvest';
}

export const IMPLEMENT_SPECS: Record<ImplementId, ImplementSpec> = {
  none: {
    id: 'none',
    name: 'No Implement',
    requiredHp: 0,
    workingWidthM: 0,
    ptoRequired: false,
    hitchType: 'none',
    dragForceN: 0,
  },
  cargo_trailer: {
    id: 'cargo_trailer',
    name: '40ft Logistics Semi-Trailer',
    requiredHp: 320,
    workingWidthM: 2.6,
    ptoRequired: false,
    hitchType: '5th_wheel',
    dragForceN: 450,
  },
  plow: {
    id: 'plow',
    name: '5-Furrow Heavy Moldboard Plow',
    requiredHp: 210,
    workingWidthM: 6.5,
    ptoRequired: false,
    hitchType: '3point',
    dragForceN: 7200,
    operation: 'plow',
  },
  cultivator: {
    id: 'cultivator',
    name: 'Spring-Tine Cultivator',
    requiredHp: 160,
    workingWidthM: 7.5,
    ptoRequired: true,
    hitchType: '3point',
    dragForceN: 4600,
    operation: 'cultivate',
  },
  seeder: {
    id: 'seeder',
    name: 'Precision Air Seeder',
    requiredHp: 150,
    workingWidthM: 8.0,
    ptoRequired: true,
    hitchType: '3point',
    dragForceN: 3400,
    operation: 'seed',
  },
  sprayer: {
    id: 'sprayer',
    name: 'Liquid Fertilizer & Sprayer',
    requiredHp: 110,
    workingWidthM: 10.0,
    ptoRequired: true,
    hitchType: '3point',
    dragForceN: 1800,
    operation: 'fertilize',
  },
  header: {
    id: 'header',
    name: 'Combine Grain Header 7.5m',
    requiredHp: 240,
    workingWidthM: 8.5,
    ptoRequired: true,
    hitchType: 'front_header',
    dragForceN: 3200,
    operation: 'harvest',
  },
};

export function checkTractorHpCompatibility(
  vehicleHp: number,
  implement: ImplementSpec
): { compatible: boolean; speedMultiplier: number; warning: string | null } {
  if (implement.requiredHp <= 0) {
    return { compatible: true, speedMultiplier: 1.0, warning: null };
  }
  if (vehicleHp >= implement.requiredHp) {
    return { compatible: true, speedMultiplier: 1.0, warning: null };
  }
  const ratio = vehicleHp / implement.requiredHp;
  if (ratio < 0.72) {
    return {
      compatible: false,
      speedMultiplier: 0.25,
      warning: `Insufficient HP (${Math.round(vehicleHp)}/${implement.requiredHp} HP)`,
    };
  }
  return {
    compatible: true,
    speedMultiplier: ratio,
    warning: `Underpowered (${Math.round(vehicleHp)}/${implement.requiredHp} HP)`,
  };
}
