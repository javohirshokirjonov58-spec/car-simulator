import {
  CropType,
  GraphicsSettings,
  ImplementId,
  Language,
  LivestockPen,
  LogisticsContract,
  PlaceableBuilding,
  SeasonType,
  TuningState,
  VehicleId,
  ViolationEvent,
  WeatherType,
} from '../types';
import { createGraphicsSettings } from '../graphics/graphicsSettings';
import { CompanyState, createInitialCompanyState } from '../logistics/company';
import { generateContractPool } from '../logistics/contracts';
import { DEFAULT_TUNING } from '../logistics/tuning';
import { createInitialInventory, createInitialLivestock, ProductionStock } from '../farming/livestock';
import { DynamicSoilGrid, FARM_FIELDS } from '../farming/soilGrid';

export interface PersistentGameState {
  language: Language;
  activeVehicle: VehicleId;
  activeImplement: ImplementId;
  selectedCrop: CropType;
  company: CompanyState;
  tuning: Record<VehicleId, TuningState>;
  contracts: LogisticsContract[];
  activeContractId: string | null;
  violations: ViolationEvent[];
  livestock: LivestockPen[];
  inventory: ProductionStock;
  buildings: PlaceableBuilding[];
  soilGrids: DynamicSoilGrid[];
  graphics: GraphicsSettings;
  weather: WeatherType;
  season: SeasonType;
  timeOfDayHours: number;
  dayCount: number;
  tutorialCompleted: boolean;
  sandboxMode: boolean;
}

export function createInitialGameState(): PersistentGameState {
  const company = createInitialCompanyState();
  return {
    language: 'uz',
    activeVehicle: 'pickup_car',
    activeImplement: 'none',
    selectedCrop: 'wheat',
    company,
    tuning: {
      semi_truck: { ...DEFAULT_TUNING, paintColor: '#dc2626' },
      pickup_car: { ...DEFAULT_TUNING, paintColor: '#2563eb' },
      tractor: { ...DEFAULT_TUNING, paintColor: '#16a34a' },
      harvester: { ...DEFAULT_TUNING, paintColor: '#ca8a04' },
    },
    contracts: generateContractPool(company.level, company.ownedVehicles.includes('semi_truck')),
    activeContractId: null,
    violations: [],
    livestock: createInitialLivestock(),
    inventory: createInitialInventory(),
    buildings: [
      { id: 'init_barn', type: 'barn', x: -214, z: 198, level: 1 },
      { id: 'init_silo', type: 'silo', x: -196, z: 198, level: 1 },
    ],
    soilGrids: FARM_FIELDS.map((f) => new DynamicSoilGrid(f)),
    graphics: createGraphicsSettings('high'),
    weather: 'clear',
    season: 'spring',
    timeOfDayHours: 10.5,
    dayCount: 1,
    tutorialCompleted: false,
    sandboxMode: false,
  };
}
