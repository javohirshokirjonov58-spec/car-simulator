import { CropType, SeasonType } from '../types';

export interface CropDefinition {
  type: CropType;
  label: string;
  plantSeasons: SeasonType[];
  harvestSeasons: SeasonType[];
  basePricePerUnit: number;
  colorHex: number;
}

export const CROP_CALENDAR: Record<CropType, CropDefinition> = {
  wheat: {
    type: 'wheat',
    label: "Bug'doy / Wheat",
    plantSeasons: ['autumn', 'spring'],
    harvestSeasons: ['summer', 'autumn'],
    basePricePerUnit: 14,
    colorHex: 0xd9a83e,
  },
  corn: {
    type: 'corn',
    label: "Makkajo'xori / Corn",
    plantSeasons: ['spring'],
    harvestSeasons: ['autumn'],
    basePricePerUnit: 17,
    colorHex: 0xdfb928,
  },
  cotton: {
    type: 'cotton',
    label: 'Paxta / Cotton',
    plantSeasons: ['spring'],
    harvestSeasons: ['autumn'],
    basePricePerUnit: 26,
    colorHex: 0xf1f5f9,
  },
  potato: {
    type: 'potato',
    label: 'Kartoshka / Potato',
    plantSeasons: ['spring', 'summer'],
    harvestSeasons: ['summer', 'autumn'],
    basePricePerUnit: 12,
    colorHex: 0x7cb342,
  },
  sunflower: {
    type: 'sunflower',
    label: 'Kungaboqar / Sunflower',
    plantSeasons: ['spring'],
    harvestSeasons: ['summer', 'autumn'],
    basePricePerUnit: 22,
    colorHex: 0xfacc15,
  },
};

export function canPlantInSeason(crop: CropType, season: SeasonType): boolean {
  return CROP_CALENDAR[crop].plantSeasons.includes(season);
}
