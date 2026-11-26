import { LivestockPen, LivestockType } from '../types';

export interface ProductionStock {
  wheat: number;
  flour: number;
  bread: number;
  milk: number;
  cheese: number;
  eggs: number;
  wool: number;
  manure: number;
  corn: number;
  cotton: number;
  potato: number;
  sunflower: number;
}

export function createInitialLivestock(): LivestockPen[] {
  return [
    { type: 'cow', count: 6, health: 92, feed: 85, water: 90, cleanliness: 80, outputStock: 14, manureStock: 10 },
    { type: 'sheep', count: 10, health: 95, feed: 80, water: 85, cleanliness: 84, outputStock: 8, manureStock: 6 },
    { type: 'chicken', count: 24, health: 96, feed: 88, water: 92, cleanliness: 86, outputStock: 30, manureStock: 4 },
    { type: 'horse', count: 3, health: 98, feed: 90, water: 92, cleanliness: 90, outputStock: 0, manureStock: 5 },
  ];
}

export function createInitialInventory(): ProductionStock {
  return {
    wheat: 80,
    flour: 15,
    bread: 6,
    milk: 25,
    cheese: 8,
    eggs: 30,
    wool: 10,
    manure: 20,
    corn: 20,
    cotton: 0,
    potato: 15,
    sunflower: 10,
  };
}

export function stepLivestock(pens: LivestockPen[], stock: ProductionStock, dtGameHours: number): void {
  for (const pen of pens) {
    pen.feed = Math.max(0, pen.feed - 2.2 * dtGameHours);
    pen.water = Math.max(0, pen.water - 2.8 * dtGameHours);
    pen.cleanliness = Math.max(0, pen.cleanliness - 1.5 * dtGameHours);

    if (pen.feed > 20 && pen.water > 20) {
      pen.health = Math.min(100, pen.health + 1.2 * dtGameHours);
      const rate = (pen.count * (pen.health / 100) * dtGameHours) / 4;
      pen.outputStock += rate;
      pen.manureStock += rate * 0.5;

      if (pen.type === 'cow') stock.milk += rate;
      else if (pen.type === 'chicken') stock.eggs += rate * 1.8;
      else if (pen.type === 'sheep') stock.wool += rate * 0.7;
      stock.manure += rate * 0.5;
    } else {
      pen.health = Math.max(10, pen.health - 3.5 * dtGameHours);
    }
  }
}

export function runProductionChains(
  stock: ProductionStock,
  hasMill: boolean,
  hasBakery: boolean,
  hasCheeseFactory: boolean,
  dtGameHours: number
): void {
  // Wheat -> Mill -> Flour -> Bakery -> Bread (2-3x profit multiplier)
  if (hasMill && stock.wheat >= 4) {
    const batch = Math.min(stock.wheat, 8 * dtGameHours);
    stock.wheat -= batch;
    stock.flour += batch * 0.85;
  }
  if (hasBakery && stock.flour >= 3) {
    const batch = Math.min(stock.flour, 6 * dtGameHours);
    stock.flour -= batch;
    stock.bread += batch * 1.1;
  }
  // Milk -> Cheese Factory -> Cheese
  if (hasCheeseFactory && stock.milk >= 4) {
    const batch = Math.min(stock.milk, 6 * dtGameHours);
    stock.milk -= batch;
    stock.cheese += batch * 0.65;
  }
}

export function tendLivestockPen(pen: LivestockPen): number {
  pen.feed = 100;
  pen.water = 100;
  pen.cleanliness = 100;
  return pen.count * 12;
}

export function getLivestockLabel(type: LivestockType): string {
  switch (type) {
    case 'cow':
      return 'Dairy Cows (Sut)';
    case 'sheep':
      return 'Sheep (Jun)';
    case 'chicken':
      return 'Chickens (Tuxum)';
    case 'horse':
      return 'Horses (Ot)';
  }
}
