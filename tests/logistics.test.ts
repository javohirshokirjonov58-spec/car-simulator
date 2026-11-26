import { describe, expect, it } from 'vitest';
import {
  applyCargoImpactDamage,
  generateContractPool,
  settleContractDelivery,
} from '../src/logistics/contracts';
import {
  createWorldTrafficLights,
  WORLD_RADARS,
  YhqEnforcer,
} from '../src/logistics/trafficRules';
import { getEcuPowerMultiplier, getExtraTankLiters } from '../src/logistics/tuning';
import {
  buyGarage,
  collectPassiveDriverIncome,
  createInitialCompanyState,
  getCareerStage,
  grantXp,
  hireAiDriver,
  repayBankLoan,
  takeBankLoan,
} from '../src/logistics/company';

describe('Auto Logistics, YHQ Rules & Company Progression', () => {
  it('generates cargo contracts and scores damage/timeliness properly', () => {
    const pool = generateContractPool(2, true);
    expect(pool.length).toBe(6);

    const fragile = pool.find((c) => c.category === 'fragile') ?? pool[0];
    fragile.status = 'active';
    const perfect = settleContractDelivery({ ...fragile, elapsedSec: 30, cargoIntegrity: 100 });
    expect(perfect.perfectBonus).toBe(true);
    expect(perfect.payout).toBeGreaterThan(fragile.reward);

    applyCargoImpactDamage(fragile, 0.85, 10);
    expect(fragile.cargoIntegrity).toBeLessThan(90);
    const damaged = settleContractDelivery(fragile);
    expect(damaged.damagePenalty).toBeGreaterThan(0);
  });

  it('issues YHQ fines for speeding radars, red lights, and oncoming lane', () => {
    const yhq = new YhqEnforcer();
    const lights = createWorldTrafficLights();

    // Speed radar near city north (-160, -55, limit 60)
    const speedFine = yhq.checkViolations(-160, -55, 88, 0, WORLD_RADARS, lights, 10);
    expect(speedFine?.type).toBe('speeding');
    expect(speedFine?.fine).toBeGreaterThan(150);

    // Red traffic light
    lights[0].state = 'red';
    const redFine = yhq.checkViolations(lights[0].x, lights[0].z, 40, 0, WORLD_RADARS, lights, 20);
    expect(redFine?.type).toBe('red_light');

    // Oncoming lane on highway (heading East while in westbound lane z < -155.8)
    const oncoming = yhq.checkViolations(10, -158, 60, -Math.PI / 2, WORLD_RADARS, lights, 30);
    expect(oncoming?.type).toBe('oncoming_lane');
  });

  it('progresses company from hired driver to owner-operator to logistics empire', () => {
    const company = createInitialCompanyState();
    expect(getCareerStage(company)).toBe('hired_driver');

    company.ownedVehicles.push('semi_truck');
    expect(getCareerStage(company)).toBe('owner_operator');

    expect(takeBankLoan(company, 60000)).toBe(true);
    expect(buyGarage(company)).toBe(true);
    const drv = hireAiDriver(company, 'Rustam');
    expect(drv).not.toBeNull();
    expect(getCareerStage(company)).toBe('logistics_company');

    const passive = collectPassiveDriverIncome(company, 24);
    expect(passive).toBeGreaterThan(800);

    expect(repayBankLoan(company, 5000)).toBe(5000);
    expect(grantXp(company, 1200)).toBe(true);
    expect(company.level).toBe(2);

    expect(getEcuPowerMultiplier(2)).toBeGreaterThan(1.25);
    expect(getExtraTankLiters(2)).toBe(350);
  });
});
