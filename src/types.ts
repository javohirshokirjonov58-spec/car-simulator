export type Language = 'uz' | 'ru' | 'en';

export type SurfaceType = 'asphalt' | 'wet_asphalt' | 'sand' | 'mud' | 'snow' | 'ice';

export type WeatherType = 'clear' | 'rain' | 'fog' | 'snow' | 'storm';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export type TransmissionMode = 'auto' | 'semi_auto' | 'manual';

export type CameraMode = 'cabin' | 'chase' | 'work' | 'free';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type UpscalingMode = 'off' | 'dlss' | 'fsr3' | 'xess';

export type MirrorQuality = 'off' | 'low' | 'medium' | 'high';

export type TerrainDeformLevel = 'static' | 'medium' | 'high';

export type MotionBlurLevel = 'off' | 'low' | 'high';

export type VehicleId = 'semi_truck' | 'pickup_car' | 'tractor' | 'harvester';

export type ImplementId = 'none' | 'cargo_trailer' | 'plow' | 'cultivator' | 'seeder' | 'sprayer' | 'header';

export type CargoCategory = 'standard' | 'fragile' | 'adr' | 'heavy' | 'perishable';

export type SoilState = 'unplowed' | 'plowed' | 'cultivated' | 'seeded' | 'fertilized' | 'harvested';

export type CropType = 'wheat' | 'corn' | 'cotton' | 'potato' | 'sunflower';

export type CropStage = 'seed' | 'sprout' | 'growing' | 'flowering' | 'ripe' | 'withered';

export type LivestockType = 'cow' | 'sheep' | 'chicken' | 'horse';

export type ZoneId = 'city' | 'highway' | 'industrial' | 'mountain' | 'farm';

export type ControlPreset = 'keyboard' | 'wheel' | 'gamepad' | 'touch' | 'gyro';

export type InputCurveType = 'linear' | 'exponential';

export type BindType = 'press' | 'hold' | 'double';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  textureQuality: 'low' | 'medium' | 'high' | 'ultra';
  shadowQuality: 'low' | 'medium' | 'high' | 'ultra';
  giQuality: 'baked' | 'ssgi' | 'realtime' | 'ultra';
  drawDistance: number;
  foliageDensity: number;
  reflections: 'cubemap' | 'planar' | 'ssr_high' | 'raytraced';
  volumetrics: 'simple' | '2d' | '3d' | 'ultra';
  particlesScale: number;
  antiAliasing: 'fxaa' | 'taa' | 'smaa' | 'tsr';
  postProcessing: 'minimal' | 'medium' | 'high' | 'ultra';
  upscaling: UpscalingMode;
  upscalingQuality: 'quality' | 'balanced' | 'performance';
  fpsCap: 30 | 60 | 90 | 120 | 0;
  vsync: boolean;
  renderScale: number; // 0.5 - 1.5
  mirrorQuality: MirrorQuality;
  terrainDeformation: TerrainDeformLevel;
  motionBlur: MotionBlurLevel;
  fov: number; // 60 - 110
  cameraShake: number; // 0 - 1
}

export interface InputSettings {
  curve: InputCurveType;
  deadzone: number; // 0 - 0.2
  centeringSpeed: number; // 1 - 10
  steeringSensitivity: number; // 0.3 - 2.0
  mobileMode: 'wheel' | 'buttons' | 'gyro';
  mobileOpacity: number; // 0.2 - 1.0
  mobileScale: number; // 0.7 - 1.4
  ffbStrength: number; // 0 - 1.0
  bindings: Record<string, { primary: string; secondary: string; mode: BindType }>;
}

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  voice: number;
  spatialEnabled: boolean;
}

export interface SubsystemHealth {
  engine: number; // 0 - 100
  transmission: number;
  suspension: number;
  body: number;
  tires: number;
}

export interface VehicleTelemetry {
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number; // -1 = R, 0 = N, 1..N
  clutch: number; // 0..1
  throttle: number;
  brake: number;
  steerAngle: number;
  fuel: number; // liters
  maxFuel: number;
  fatigue: number; // 0..100 (100 = exhausted)
  engineTemp: number; // Celsius
  brakeTemp: number; // Celsius
  brakeFade: number; // 0..1
  absActive: boolean;
  retarderLevel: number; // 0..3
  engineBrake: boolean;
  cruiseControlSpeed: number | null;
  awd: boolean;
  diffLock: boolean;
  wipersOn: boolean;
  headlights: 'off' | 'low' | 'high' | 'fog';
  turnSignal: 'none' | 'left' | 'right' | 'hazard';
  surface: SurfaceType;
  tirePressure: number; // bar
  dirtLevel: number; // 0..1
  rollAngleDeg: number;
  rolloverWarning: boolean;
  isRolledOver: boolean;
  stalled: boolean;
  health: SubsystemHealth;
  position: { x: number; y: number; z: number };
  headingRad: number;
}

export interface TuningState {
  ecuStage: 0 | 1 | 2;
  tankUpgrade: 0 | 1 | 2;
  bumper: 'stock' | 'heavy' | 'chrome';
  rims: 'steel' | 'alloy' | 'offroad';
  auxLights: boolean;
  cabinAccessory: 'none' | 'gps_pro' | 'flag_uz';
  paintColor: string;
}

export interface LogisticsContract {
  id: string;
  titleKey: string;
  cargoName: string;
  category: CargoCategory;
  weightTons: number;
  originName: string;
  destName: string;
  origin: { x: number; z: number };
  dest: { x: number; z: number };
  distanceMeters: number;
  timeLimitSec: number;
  elapsedSec: number;
  reward: number;
  xpReward: number;
  cargoIntegrity: number; // 0..100
  isHiredDriverJob: boolean;
  status: 'available' | 'active' | 'completed' | 'failed';
}

export interface ViolationEvent {
  type: 'speeding' | 'red_light' | 'oncoming_lane' | 'cargo_damage';
  fine: number;
  ratingPenalty: number;
  timestamp: number;
  detail: string;
}

export interface SoilCell {
  row: number;
  col: number;
  state: SoilState;
  crop: CropType | null;
  stage: CropStage | null;
  growthProgress: number; // 0..1
  moisture: number; // 0..100
  nitrogen: number; // 0..100
  weeds: number; // 0..100
  ph: number; // 4.5..8.5 (ideal ~6.5)
  wheelTrackIntensity: number; // 0..1
}

export interface LivestockPen {
  type: LivestockType;
  count: number;
  health: number;
  feed: number;
  water: number;
  cleanliness: number;
  outputStock: number;
  manureStock: number;
}

export interface PlaceableBuilding {
  id: string;
  type: 'barn' | 'silo' | 'greenhouse' | 'solar' | 'mill' | 'bakery' | 'cheese_factory';
  x: number;
  z: number;
  level: number;
}

export interface HiredDriver {
  id: string;
  name: string;
  skill: number; // 1..5
  truckName: string;
  dailyIncome: number;
  totalEarned: number;
}

export interface PerformanceStats {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  memoryMb: number;
  activeChunks: number;
  pooledActive: number;
  gcBytesPerFrame: number;
}

export interface SaveSlotMeta {
  slotId: string;
  savedAt: string;
  money: number;
  xp: number;
  level: number;
  vehicle: VehicleId;
  season: SeasonType;
  dayCount: number;
  encrypted: boolean;
}
