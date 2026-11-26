export interface DriverNeedsState {
  fuelLiters: number;
  maxFuelLiters: number;
  fatiguePercent: number; // 0 = rested, 100 = exhausted
}

export function stepDriverNeeds(
  needs: DriverNeedsState,
  rpm: number,
  maxRpm: number,
  throttle: number,
  cargoTons: number,
  slopeAngleRad: number,
  speedMs: number,
  dt: number
): { outOfFuel: boolean; drowsyWarning: boolean } {
  const rpmRatio = rpm / Math.max(1, maxRpm);
  const loadFactor = 1 + cargoTons * 0.025 + Math.max(0, Math.sin(slopeAngleRad)) * 2.2;
  // Liters per second realistic accelerated simulation scale
  const burnRate = (0.002 + rpmRatio * throttle * 0.024) * loadFactor;

  needs.fuelLiters = Math.max(0, needs.fuelLiters - burnRate * dt);

  // Fatigue rises slowly while driving
  const drivingActive = Math.abs(speedMs) > 0.5 ? 1 : 0.25;
  needs.fatiguePercent = Math.min(100, needs.fatiguePercent + 0.032 * drivingActive * dt);

  return {
    outOfFuel: needs.fuelLiters <= 0.01,
    drowsyWarning: needs.fatiguePercent >= 80,
  };
}

export function refuelTank(needs: DriverNeedsState, pricePerLiter = 1.4): { litersAdded: number; cost: number } {
  const litersAdded = Math.max(0, needs.maxFuelLiters - needs.fuelLiters);
  needs.fuelLiters = needs.maxFuelLiters;
  return { litersAdded, cost: Math.round(litersAdded * pricePerLiter) };
}

export function restDriver(needs: DriverNeedsState): void {
  needs.fatiguePercent = 0;
}
