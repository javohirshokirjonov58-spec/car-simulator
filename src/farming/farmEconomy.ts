import { PlaceableBuilding, SeasonType } from '../types';
import { ProductionStock } from './livestock';

export interface MarketPrices {
  wheat: number;
  flour: number;
  bread: number;
  milk: number;
  cheese: number;
  eggs: number;
  wool: number;
  corn: number;
  cotton: number;
  potato: number;
  sunflower: number;
}

export const BUILDING_COSTS: Record<PlaceableBuilding['type'], number> = {
  barn: 14000,
  silo: 9500,
  greenhouse: 11000,
  solar: 8500,
  mill: 18000,
  bakery: 24000,
  cheese_factory: 21000,
};

export function getSeasonalMarketPrices(season: SeasonType, dayCount: number): MarketPrices {
  const wave = 1 + 0.14 * Math.sin(dayCount * 0.8);
  const winterBonus = season === 'winter' ? 1.48 : season === 'spring' ? 1.22 : season === 'autumn' ? 0.82 : 1.0;

  return {
    wheat: Math.round(14 * winterBonus * wave),
    flour: Math.round(28 * winterBonus * wave),
    bread: Math.round(52 * (1 + (winterBonus - 1) * 0.6) * wave),
    milk: Math.round(18 * (season === 'winter' ? 1.25 : 1.0) * wave),
    cheese: Math.round(46 * winterBonus * wave),
    eggs: Math.round(11 * wave),
    wool: Math.round(24 * (season === 'winter' ? 1.35 : 1.0)),
    corn: Math.round(17 * winterBonus * wave),
    cotton: Math.round(26 * winterBonus),
    potato: Math.round(13 * winterBonus * wave),
    sunflower: Math.round(22 * winterBonus),
  };
}

export function sellCommodity(
  stock: ProductionStock,
  item: keyof MarketPrices,
  prices: MarketPrices,
  amount = 10
): number {
  const available = stock[item];
  const qty = Math.min(available, amount);
  if (qty <= 0.1) return 0;
  stock[item] = Math.max(0, available - qty);
  return Math.round(qty * prices[item]);
}

export function calculateSolarPassiveIncome(buildings: PlaceableBuilding[], dtGameHours: number): number {
  const solarCount = buildings.filter((b) => b.type === 'solar').length;
  const greenhouseCount = buildings.filter((b) => b.type === 'greenhouse').length;
  return Math.round((solarCount * 45 + greenhouseCount * 65) * dtGameHours);
}
