import { TuningState } from '../types';

export const DEFAULT_TUNING: TuningState = {
  ecuStage: 0,
  tankUpgrade: 0,
  bumper: 'stock',
  rims: 'steel',
  auxLights: false,
  cabinAccessory: 'none',
  paintColor: '#2563eb',
};

export const TUNING_CATALOG = {
  ecuStage: [
    { level: 0 as const, label: 'Stock ECU (1.0x)', cost: 0, powerMult: 1.0 },
    { level: 1 as const, label: 'Stage 1 Eco-Torque (+15%)', cost: 2400, powerMult: 1.15 },
    { level: 2 as const, label: 'Stage 2 Heavy Haul (+32%)', cost: 5800, powerMult: 1.32 },
  ],
  tankUpgrade: [
    { level: 0 as const, label: 'Standard Tank', cost: 0, extraLiters: 0 },
    { level: 1 as const, label: 'Long-Range Tank (+150L)', cost: 1600, extraLiters: 150 },
    { level: 2 as const, label: 'Expedition Dual Tank (+350L)', cost: 3800, extraLiters: 350 },
  ],
  bumper: [
    { id: 'stock' as const, label: 'Standard Bumper', cost: 0 },
    { id: 'heavy' as const, label: 'Heavy Steel Bullbar', cost: 1200 },
    { id: 'chrome' as const, label: 'Chrome Aero Bumper', cost: 1850 },
  ],
  rims: [
    { id: 'steel' as const, label: 'Steel Utility Rims', cost: 0 },
    { id: 'alloy' as const, label: 'Forged Alloy Rims', cost: 950 },
    { id: 'offroad' as const, label: 'Beadlock Off-Road Rims', cost: 1500 },
  ],
  auxLights: { label: 'Roof LED Lightbar', cost: 750 },
  cabinAccessory: [
    { id: 'none' as const, label: 'None', cost: 0 },
    { id: 'gps_pro' as const, label: 'Pro Telemetry Tablet', cost: 650 },
    { id: 'flag_uz' as const, label: 'Cabin Pennant Flag', cost: 250 },
  ],
};

export function getEcuPowerMultiplier(stage: TuningState['ecuStage']): number {
  return TUNING_CATALOG.ecuStage.find((e) => e.level === stage)?.powerMult ?? 1.0;
}

export function getExtraTankLiters(level: TuningState['tankUpgrade']): number {
  return TUNING_CATALOG.tankUpgrade.find((t) => t.level === level)?.extraLiters ?? 0;
}
