import { CargoCategory, LogisticsContract } from '../types';

export interface DepotNode {
  id: string;
  name: string;
  x: number;
  z: number;
  zone: 'city' | 'industrial' | 'mountain' | 'farm';
}

export const WORLD_DEPOTS: DepotNode[] = [
  { id: 'city_hub', name: 'Tashkent Central Hub', x: -160, z: -160, zone: 'city' },
  { id: 'industrial_port', name: 'Sirdaryo Industrial Depot', x: 180, z: -150, zone: 'industrial' },
  { id: 'mountain_mine', name: 'Qamchiq Mountain Quarry', x: 220, z: 210, zone: 'mountain' },
  { id: 'agro_silo', name: 'Vodiy Agro Silo', x: -180, z: 190, zone: 'farm' },
];

const CARGO_TEMPLATES: Array<{ name: string; category: CargoCategory; weightTons: number; ratePerMeter: number }> = [
  { name: 'Farm Tractors & Spare Parts', category: 'heavy', weightTons: 22, ratePerMeter: 5.8 },
  { name: 'Medical Glassware & Electronics', category: 'fragile', weightTons: 11, ratePerMeter: 6.4 },
  { name: 'Industrial Diesel & ADR Chemicals', category: 'adr', weightTons: 18, ratePerMeter: 7.2 },
  { name: 'Fresh Harvest & Dairy Pallets', category: 'perishable', weightTons: 14, ratePerMeter: 5.5 },
  { name: 'Packaged Flour & Bakery Goods', category: 'standard', weightTons: 16, ratePerMeter: 4.5 },
];

export function generateContractPool(playerLevel: number, ownsTruck: boolean): LogisticsContract[] {
  const contracts: LogisticsContract[] = [];
  for (let i = 0; i < 6; i++) {
    const origin = WORLD_DEPOTS[i % WORLD_DEPOTS.length];
    const dest = WORLD_DEPOTS[(i + 1 + (i % 2)) % WORLD_DEPOTS.length];
    const tmpl = CARGO_TEMPLATES[(i + playerLevel) % CARGO_TEMPLATES.length];
    const dist = Math.round(Math.hypot(dest.x - origin.x, dest.z - origin.z));
    const speedAvgMs = tmpl.category === 'heavy' ? 11 : 14;
    const timeLimitSec = Math.round((dist / speedAvgMs) * 2.4 + 90);
    const ownershipBonus = ownsTruck ? 1.35 : 0.85;
    const reward = Math.round(dist * tmpl.ratePerMeter * ownershipBonus + playerLevel * 120);

    contracts.push({
      id: `ctr_${i}_${Date.now() % 10000}`,
      titleKey: tmpl.name,
      cargoName: tmpl.name,
      category: tmpl.category,
      weightTons: tmpl.weightTons,
      originName: origin.name,
      destName: dest.name,
      origin: { x: origin.x, z: origin.z },
      dest: { x: dest.x, z: dest.z },
      distanceMeters: dist,
      timeLimitSec,
      elapsedSec: 0,
      reward,
      xpReward: Math.round(reward * 0.14),
      cargoIntegrity: 100,
      isHiredDriverJob: !ownsTruck,
      status: 'available',
    });
  }
  return contracts;
}

export function applyCargoImpactDamage(contract: LogisticsContract | null, lateralG: number, collisionSeverity: number): void {
  if (!contract || contract.status !== 'active') return;
  const fragilityMult =
    contract.category === 'fragile' ? 2.1 : contract.category === 'adr' ? 1.7 : contract.category === 'perishable' ? 1.35 : 1.0;

  if (collisionSeverity > 0) {
    contract.cargoIntegrity = Math.max(0, contract.cargoIntegrity - collisionSeverity * 1.4 * fragilityMult);
  }
  if (lateralG > 0.55) {
    contract.cargoIntegrity = Math.max(0, contract.cargoIntegrity - (lateralG - 0.55) * 4 * fragilityMult);
  }
}

export function settleContractDelivery(contract: LogisticsContract): {
  payout: number;
  xpEarned: number;
  perfectBonus: boolean;
  latePenalty: number;
  damagePenalty: number;
} {
  const isLate = contract.elapsedSec > contract.timeLimitSec;
  const latePenalty = isLate ? Math.round(contract.reward * 0.25) : 0;
  const damageRatio = Math.max(0, 100 - contract.cargoIntegrity) / 100;
  const damagePenalty = Math.round(contract.reward * damageRatio * 0.6);
  const perfectBonus = !isLate && contract.cargoIntegrity >= 98;
  const bonusAmount = perfectBonus ? Math.round(contract.reward * 0.2) : 0;

  const payout = Math.max(150, contract.reward + bonusAmount - latePenalty - damagePenalty);
  const xpEarned = Math.round(contract.xpReward * (perfectBonus ? 1.25 : 1 - damageRatio * 0.4));
  contract.status = 'completed';

  return { payout, xpEarned, perfectBonus, latePenalty, damagePenalty };
}
