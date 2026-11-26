import { SurfaceType, ZoneId } from '../types';

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  name: string;
}

export interface WorldLocation {
  id: string;
  name: string;
  kind: 'gas' | 'rest' | 'repair' | 'wash' | 'depot' | 'farm_sell';
  x: number;
  z: number;
  radius: number;
}

export const WORLD_ROADS: RoadSegment[] = [
  // North East-West Highway (City Hub -> Industrial Port)
  { x1: -220, z1: -155, x2: 240, z2: -155, width: 14, name: 'M39 Main Highway' },
  // South East-West Valley Road (Farm Valley -> Mountain Foot)
  { x1: -220, z1: 15, x2: 220, z2: 15, width: 12, name: 'Agro Valley Road' },
  // West North-South Avenue (City -> Farm)
  { x1: -160, z1: -220, x2: -160, z2: 240, width: 12, name: 'City-Farm Avenue' },
  // East North-South Corridor (Industrial -> Mountain Pass)
  { x1: 180, z1: -220, x2: 180, z2: 240, width: 12, name: 'Qamchiq Mountain Pass' },
  // Central Connector
  { x1: 0, z1: -155, x2: 0, z2: 15, width: 11, name: 'Central Expressway' },
];

export const WORLD_SERVICES: WorldLocation[] = [
  { id: 'gas_highway', name: 'AYoQSh Highway Fuel', kind: 'gas', x: -35, z: -140, radius: 14 },
  { id: 'rest_highway', name: 'Trucker Rest Stop', kind: 'rest', x: 55, z: -140, radius: 14 },
  { id: 'repair_city', name: 'Pro Service & Tuning', kind: 'repair', x: -135, z: -120, radius: 14 },
  { id: 'wash_farm', name: 'Agro Pressure Wash', kind: 'wash', x: -135, z: 35, radius: 14 },
  { id: 'gas_farm', name: 'Agro Diesel Pump', kind: 'gas', x: -135, z: 0, radius: 13 },
];

function distToSegment(px: number, pz: number, s: RoadSegment): number {
  const vx = s.x2 - s.x1;
  const vz = s.z2 - s.z1;
  const wx = px - s.x1;
  const wz = pz - s.z1;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const projX = s.x1 + t * vx;
  const projZ = s.z1 + t * vz;
  return Math.hypot(px - projX, pz - projZ);
}

export function isOnAsphaltRoad(x: number, z: number): boolean {
  for (const r of WORLD_ROADS) {
    if (distToSegment(x, z, r) <= r.width * 0.55) return true;
  }
  return false;
}

/**
 * Continuous terrain height function shared between Three.js terrain geometry and vehicle physics.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Flatten road corridors cleanly
  let roadBlend = 1.0;
  for (const r of WORLD_ROADS) {
    const d = distToSegment(x, z, r);
    const halfW = r.width * 0.65;
    if (d < halfW) {
      roadBlend = 0;
      break;
    } else if (d < halfW + 14) {
      roadBlend = Math.min(roadBlend, (d - halfW) / 14);
    }
  }

  // Mountain Pass rise in South-East quadrant (x > 110, z > 50)
  const mountainDist = Math.max(0, Math.min(1, (x - 95) / 130)) * Math.max(0, Math.min(1, (z - 40) / 150));
  const mountainHill = mountainDist * 34;

  // Keep Farm fields flat for clean agricultural grids (x < -100, z > 55)
  const inFarm = x < -95 && z > 55;
  if (inFarm) return 0;

  // Gentle rolling countryside hills
  const undulation = (Math.sin(x * 0.018) * Math.cos(z * 0.018) * 2.8 + Math.sin((x + z) * 0.009) * 1.8) * roadBlend;

  // Mountain road itself climbs smoothly
  const mountainRoadClimb = x > 140 && z > 50 ? ((z - 50) / 190) * 24 : 0;

  return Math.max(-1.2, undulation + Math.max(mountainHill, mountainRoadClimb));
}

export function getZoneAt(x: number, z: number): ZoneId {
  if (x < -80 && z < -40) return 'city';
  if (x > 100 && z < -40) return 'industrial';
  if (x > 100 && z > 40) return 'mountain';
  if (x < -70 && z > 40) return 'farm';
  return 'highway';
}

export function getBaseSurfaceAt(x: number, z: number): SurfaceType {
  if (isOnAsphaltRoad(x, z)) return 'asphalt';
  const h = getTerrainHeight(x, z);
  if (h > 25) return 'snow';
  // Sandy riverbank along x between 25 and 65, z > 45
  if (x > 25 && x < 75 && z > 40 && z < 210) return 'sand';
  // Muddy farm valley / fields
  if (x < -90 && z > 55) return 'mud';
  return 'sand';
}
