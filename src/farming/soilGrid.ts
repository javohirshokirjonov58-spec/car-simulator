import { CropStage, CropType, SeasonType, SoilCell, SoilState, WeatherType } from '../types';

export interface FieldRect {
  id: string;
  name: string;
  originX: number;
  originZ: number;
  cellSize: number;
  rows: number;
  cols: number;
}

export const FARM_FIELDS: FieldRect[] = [
  { id: 'field_alpha', name: 'Field 1 (North Valley)', originX: -240, originZ: 70, cellSize: 8, rows: 10, cols: 14 },
  { id: 'field_beta', name: 'Field 2 (South Orchard)', originX: -240, originZ: 170, cellSize: 8, rows: 10, cols: 14 },
];

export class DynamicSoilGrid {
  public readonly cells: SoilCell[] = [];

  constructor(public readonly field: FieldRect) {
    for (let r = 0; r < field.rows; r++) {
      for (let c = 0; c < field.cols; c++) {
        // Pre-seed Field 1 half-ripe so players can test harvesting immediately too!
        const isPreRipe = field.id === 'field_alpha' && c < 5;
        this.cells.push({
          row: r,
          col: c,
          state: isPreRipe ? 'seeded' : 'unplowed',
          crop: isPreRipe ? 'wheat' : null,
          stage: isPreRipe ? 'ripe' : null,
          growthProgress: isPreRipe ? 0.88 : 0,
          moisture: 62,
          nitrogen: isPreRipe ? 78 : 42,
          weeds: isPreRipe ? 8 : 24,
          ph: 6.5,
          wheelTrackIntensity: 0,
        });
      }
    }
  }

  public getCellAtWorld(x: number, z: number): SoilCell | null {
    const col = Math.floor((x - this.field.originX) / this.field.cellSize);
    const row = Math.floor((z - this.field.originZ) / this.field.cellSize);
    if (row < 0 || row >= this.field.rows || col < 0 || col >= this.field.cols) {
      return null;
    }
    return this.cells[row * this.field.cols + col] ?? null;
  }

  public getCellWorldCenter(cell: SoilCell): { x: number; z: number } {
    return {
      x: this.field.originX + (cell.col + 0.5) * this.field.cellSize,
      z: this.field.originZ + (cell.row + 0.5) * this.field.cellSize,
    };
  }

  public stampWheelTrack(x: number, z: number, weather: WeatherType): void {
    const cell = this.getCellAtWorld(x, z);
    if (!cell) return;
    const wetnessBoost = weather === 'rain' || weather === 'storm' ? 0.45 : 0.2;
    cell.wheelTrackIntensity = Math.min(1, cell.wheelTrackIntensity + wetnessBoost);
  }

  public applyOperation(
    x: number,
    z: number,
    radiusM: number,
    op: 'plow' | 'cultivate' | 'seed' | 'fertilize' | 'harvest',
    selectedCrop: CropType = 'wheat',
    weather: WeatherType = 'clear'
  ): { cellsAffected: number; harvestedUnits: number; blockedByRain: boolean } {
    if (op === 'harvest' && (weather === 'rain' || weather === 'storm')) {
      return { cellsAffected: 0, harvestedUnits: 0, blockedByRain: true };
    }

    let cellsAffected = 0;
    let harvestedUnits = 0;

    for (const cell of this.cells) {
      const center = this.getCellWorldCenter(cell);
      const dist = Math.hypot(center.x - x, center.z - z);
      if (dist > radiusM) continue;

      if (op === 'plow' && (cell.state === 'unplowed' || cell.state === 'harvested')) {
        cell.state = 'plowed';
        cell.crop = null;
        cell.stage = null;
        cell.growthProgress = 0;
        cell.weeds = Math.max(0, cell.weeds - 20);
        cell.wheelTrackIntensity = 0;
        cellsAffected++;
      } else if (op === 'cultivate' && cell.state === 'plowed') {
        cell.state = 'cultivated';
        cell.weeds = Math.max(0, cell.weeds - 15);
        cellsAffected++;
      } else if (op === 'seed' && (cell.state === 'cultivated' || cell.state === 'plowed')) {
        cell.state = 'seeded';
        cell.crop = selectedCrop;
        cell.stage = 'seed';
        cell.growthProgress = 0.05;
        cellsAffected++;
      } else if (op === 'fertilize' && (cell.state === 'seeded' || cell.state === 'cultivated')) {
        cell.state = cell.crop ? 'fertilized' : cell.state;
        cell.nitrogen = Math.min(100, cell.nitrogen + 45);
        cell.weeds = 0;
        cell.ph = 6.5;
        cellsAffected++;
      } else if (op === 'harvest' && cell.crop && cell.stage === 'ripe') {
        const fertilityMult = computeCellYieldMultiplier(cell);
        harvestedUnits += Math.round(12 * fertilityMult);
        cell.state = 'harvested';
        cell.crop = null;
        cell.stage = null;
        cell.growthProgress = 0;
        cell.nitrogen = Math.max(15, cell.nitrogen - 22);
        cellsAffected++;
      }
    }

    return { cellsAffected, harvestedUnits, blockedByRain: false };
  }

  public stepGrowth(dtGameHours: number, weather: WeatherType, season: SeasonType): void {
    const rainMoisture = weather === 'rain' || weather === 'storm' ? 6 * dtGameHours : -0.4 * dtGameHours;
    const seasonGrowth = season === 'winter' ? 0.08 : season === 'spring' || season === 'summer' ? 1.0 : 0.7;

    for (const cell of this.cells) {
      cell.moisture = Math.max(10, Math.min(100, cell.moisture + rainMoisture));
      cell.wheelTrackIntensity = Math.max(0, cell.wheelTrackIntensity - 0.01 * dtGameHours);

      if (!cell.crop) continue;
      cell.growthProgress = Math.min(1, cell.growthProgress + 0.032 * seasonGrowth * dtGameHours);
      cell.stage = progressToCropStage(cell.growthProgress);
    }
  }

  public getStats(): Record<SoilState, number> {
    const counts: Record<SoilState, number> = {
      unplowed: 0,
      plowed: 0,
      cultivated: 0,
      seeded: 0,
      fertilized: 0,
      harvested: 0,
    };
    for (const c of this.cells) {
      counts[c.state]++;
    }
    return counts;
  }
}

export function progressToCropStage(progress: number): CropStage {
  if (progress < 0.16) return 'seed';
  if (progress < 0.34) return 'sprout';
  if (progress < 0.56) return 'growing';
  if (progress < 0.76) return 'flowering';
  if (progress < 0.96) return 'ripe';
  return 'withered';
}

export function computeCellYieldMultiplier(cell: SoilCell): number {
  // Moisture, nitrogen, weeds, and pH directly impact yield (+15% to +100% boost over base)
  const moistureScore = cell.moisture / 100;
  const nitrogenScore = cell.nitrogen / 100;
  const weedPenalty = (cell.weeds / 100) * 0.25;
  const phDiff = Math.abs(cell.ph - 6.5);
  const phScore = Math.max(0.5, 1 - phDiff * 0.18);
  return Math.max(0.6, Math.min(2.0, (0.85 + moistureScore * 0.4 + nitrogenScore * 0.6 - weedPenalty) * phScore));
}
