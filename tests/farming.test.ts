import { describe, expect, it } from 'vitest';
import { computeCellYieldMultiplier, DynamicSoilGrid, FARM_FIELDS } from '../src/farming/soilGrid';
import { canPlantInSeason } from '../src/farming/crops';
import { checkTractorHpCompatibility, IMPLEMENT_SPECS } from '../src/farming/implements';
import {
  createInitialInventory,
  createInitialLivestock,
  runProductionChains,
  stepLivestock,
} from '../src/farming/livestock';
import { getSeasonalMarketPrices, sellCommodity } from '../src/farming/farmEconomy';

describe('Farm & Agriculture Simulation', () => {
  it('completes full agro-cycle (plow -> cultivate -> seed -> fertilize -> ripe -> harvest) and blocks rain harvest', () => {
    const grid = new DynamicSoilGrid(FARM_FIELDS[1]);
    const target = grid.getCellWorldCenter(grid.cells[0]);

    // Plow
    const p = grid.applyOperation(target.x, target.z, 5, 'plow');
    expect(p.cellsAffected).toBeGreaterThan(0);
    expect(grid.cells[0].state).toBe('plowed');

    // Cultivate
    grid.applyOperation(target.x, target.z, 5, 'cultivate');
    expect(grid.cells[0].state).toBe('cultivated');

    // Seed
    grid.applyOperation(target.x, target.z, 5, 'seed', 'wheat');
    expect(grid.cells[0].state).toBe('seeded');
    expect(grid.cells[0].crop).toBe('wheat');

    // Fertilize
    grid.applyOperation(target.x, target.z, 5, 'fertilize');
    expect(grid.cells[0].state).toBe('fertilized');
    expect(grid.cells[0].weeds).toBe(0);

    // Grow to ripe
    grid.stepGrowth(28, 'clear', 'summer');
    expect(grid.cells[0].stage).toBe('ripe');

    // Rain blocks harvesting
    const rainTry = grid.applyOperation(target.x, target.z, 5, 'harvest', 'wheat', 'rain');
    expect(rainTry.blockedByRain).toBe(true);

    // Clear weather harvests with fertility yield bonus
    const mult = computeCellYieldMultiplier(grid.cells[0]);
    expect(mult).toBeGreaterThan(1.1);
    const harvestRes = grid.applyOperation(target.x, target.z, 5, 'harvest', 'wheat', 'clear');
    expect(harvestRes.harvestedUnits).toBeGreaterThan(0);
    expect(grid.cells[0].state).toBe('harvested');
  });

  it('enforces seasonal planting calendar and tractor HP vs implement compatibility', () => {
    expect(canPlantInSeason('wheat', 'autumn')).toBe(true);
    expect(canPlantInSeason('cotton', 'winter')).toBe(false);

    const weakCheck = checkTractorHpCompatibility(120, IMPLEMENT_SPECS.plow);
    expect(weakCheck.compatible).toBe(false);
    expect(weakCheck.speedMultiplier).toBeLessThan(0.5);

    const strongCheck = checkTractorHpCompatibility(260, IMPLEMENT_SPECS.plow);
    expect(strongCheck.compatible).toBe(true);
    expect(strongCheck.speedMultiplier).toBe(1.0);
  });

  it('processes livestock outputs, production chains, and seasonal market price spikes', () => {
    const pens = createInitialLivestock();
    const stock = createInitialInventory();
    const initWheat = stock.wheat;
    const initMilk = stock.milk;

    stepLivestock(pens, stock, 4);
    expect(stock.milk).toBeGreaterThan(initMilk);

    runProductionChains(stock, true, true, true, 4);
    expect(stock.wheat).toBeLessThan(initWheat);
    expect(stock.bread).toBeGreaterThan(6);
    expect(stock.cheese).toBeGreaterThan(8);

    const autumnPrices = getSeasonalMarketPrices('autumn', 1);
    const winterPrices = getSeasonalMarketPrices('winter', 1);
    expect(winterPrices.wheat).toBeGreaterThan(autumnPrices.wheat);

    const revenue = sellCommodity(stock, 'bread', winterPrices, 5);
    expect(revenue).toBeGreaterThan(200);
  });
});
