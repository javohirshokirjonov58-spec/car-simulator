import { SurfaceType, WeatherType, SeasonType } from '../types';

export interface SurfaceProperties {
  type: SurfaceType;
  friction: number;         // Tire-road static/peak friction coefficient (mu)
  rollingResistance: number;// Crr
  mudDrag: number;          // Extra viscous drag in deep mud/sand/snow
  dustFactor: number;       // Particle dust intensity
  splashFactor: number;     // Water/mud splash intensity
}

export const SURFACE_TABLE: Record<SurfaceType, SurfaceProperties> = {
  asphalt: {
    type: 'asphalt',
    friction: 0.96,
    rollingResistance: 0.011,
    mudDrag: 0.0,
    dustFactor: 0.05,
    splashFactor: 0.0,
  },
  wet_asphalt: {
    type: 'wet_asphalt',
    friction: 0.68,
    rollingResistance: 0.015,
    mudDrag: 0.02,
    dustFactor: 0.0,
    splashFactor: 0.75,
  },
  sand: {
    type: 'sand',
    friction: 0.56,
    rollingResistance: 0.055,
    mudDrag: 0.24,
    dustFactor: 0.95,
    splashFactor: 0.0,
  },
  mud: {
    type: 'mud',
    friction: 0.38,
    rollingResistance: 0.085,
    mudDrag: 0.45,
    dustFactor: 0.05,
    splashFactor: 1.0,
  },
  snow: {
    type: 'snow',
    friction: 0.34,
    rollingResistance: 0.048,
    mudDrag: 0.28,
    dustFactor: 0.4,
    splashFactor: 0.3,
  },
  ice: {
    type: 'ice',
    friction: 0.16,
    rollingResistance: 0.009,
    mudDrag: 0.0,
    dustFactor: 0.0,
    splashFactor: 0.0,
  },
};

export function resolveEffectiveSurface(
  baseSurface: SurfaceType,
  weather: WeatherType,
  season: SeasonType,
  elevation: number
): SurfaceType {
  const isFreezing = season === 'winter' || weather === 'snow' || elevation > 26;
  const isWet = weather === 'rain' || weather === 'storm';

  if (baseSurface === 'asphalt') {
    if (isFreezing && elevation > 22) return 'ice';
    if (isFreezing) return 'snow';
    if (isWet) return 'wet_asphalt';
    return 'asphalt';
  }
  if (baseSurface === 'sand' && isWet) {
    return 'mud';
  }
  if (baseSurface === 'mud' && isFreezing) {
    return 'snow';
  }
  return baseSurface;
}

export function getSurfaceProps(surface: SurfaceType): SurfaceProperties {
  return SURFACE_TABLE[surface];
}
