import { SurfaceType } from '../types';

export interface TireState {
  wear: number;       // 0..100 health (100 = brand new, 0 = bald)
  pressureBar: number;
  optimalBar: number;
}

export function getTireGripMultiplier(tire: TireState, surface: SurfaceType): number {
  const wearFactor = 0.48 + 0.52 * (Math.max(0, Math.min(100, tire.wear)) / 100);
  const pressureDiff = Math.abs(tire.pressureBar - tire.optimalBar) / Math.max(0.5, tire.optimalBar);

  // Slightly lower pressure gives a small bonus in sand/mud, otherwise hurts asphalt grip
  let pressureFactor = Math.max(0.65, 1 - pressureDiff * 0.45);
  if ((surface === 'sand' || surface === 'mud') && tire.pressureBar < tire.optimalBar && tire.pressureBar > tire.optimalBar * 0.6) {
    pressureFactor = 1.06;
  }

  // Worn tires suffer extra penalty on wet asphalt / snow / ice
  const wetPenalty =
    (surface === 'wet_asphalt' || surface === 'snow' || surface === 'ice') && tire.wear < 45
      ? 0.72 + (tire.wear / 45) * 0.28
      : 1.0;

  return Math.max(0.3, Math.min(1.1, wearFactor * pressureFactor * wetPenalty));
}

export function getTireRollingMultiplier(tire: TireState): number {
  const underInflation = Math.max(0, (tire.optimalBar - tire.pressureBar) / Math.max(0.5, tire.optimalBar));
  return 1 + underInflation * 0.7;
}

export function updateTireWear(
  tire: TireState,
  speedMs: number,
  lateralG: number,
  surface: SurfaceType,
  dt: number
): void {
  const surfaceAbrasion =
    surface === 'sand' ? 1.5 : surface === 'mud' ? 1.2 : surface === 'asphalt' ? 1.0 : 0.7;
  const wearDelta = (Math.abs(speedMs) * 0.0012 + lateralG * 0.025) * surfaceAbrasion * dt;
  tire.wear = Math.max(5, tire.wear - wearDelta);
}
