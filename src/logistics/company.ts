import { HiredDriver, VehicleId } from '../types';

export type CareerStage = 'hired_driver' | 'owner_operator' | 'logistics_company';

export interface CompanyState {
  money: number;
  xp: number;
  level: number;
  driverRating: number; // 0..100
  bankLoan: number;
  ownedVehicles: VehicleId[];
  garagesOwned: number;
  hiredDrivers: HiredDriver[];
}

export function createInitialCompanyState(): CompanyState {
  return {
    money: 4500,
    xp: 0,
    level: 1,
    driverRating: 95,
    bankLoan: 0,
    ownedVehicles: ['pickup_car', 'tractor'],
    garagesOwned: 0,
    hiredDrivers: [],
  };
}

export function getCareerStage(company: CompanyState): CareerStage {
  if (company.garagesOwned > 0 && company.hiredDrivers.length > 0) return 'logistics_company';
  if (company.ownedVehicles.includes('semi_truck')) return 'owner_operator';
  return 'hired_driver';
}

export const VEHICLE_PRICES: Record<VehicleId, number> = {
  pickup_car: 18000,
  tractor: 32000,
  semi_truck: 55000,
  harvester: 82000,
};

export const GARAGE_COST = 40000;
export const HIRE_DRIVER_COST = 12000;

export function takeBankLoan(company: CompanyState, amount: number): boolean {
  if (amount <= 0 || company.bankLoan + amount > 150000) return false;
  company.bankLoan += Math.round(amount * 1.12); // 12% interest
  company.money += amount;
  return true;
}

export function repayBankLoan(company: CompanyState, amount: number): number {
  const paid = Math.min(company.bankLoan, company.money, amount);
  company.bankLoan -= paid;
  company.money -= paid;
  return paid;
}

export function buyGarage(company: CompanyState): boolean {
  if (company.money < GARAGE_COST) return false;
  company.money -= GARAGE_COST;
  company.garagesOwned++;
  return true;
}

export function hireAiDriver(company: CompanyState, name: string): HiredDriver | null {
  const maxDrivers = company.garagesOwned * 3;
  if (company.hiredDrivers.length >= maxDrivers || company.money < HIRE_DRIVER_COST) {
    return null;
  }
  company.money -= HIRE_DRIVER_COST;
  const driver: HiredDriver = {
    id: `drv_${Date.now()}_${company.hiredDrivers.length + 1}`,
    name,
    skill: 1 + Math.floor(Math.random() * 3),
    truckName: 'EuroHaul X6',
    dailyIncome: 950 + Math.floor(Math.random() * 550),
    totalEarned: 0,
  };
  company.hiredDrivers.push(driver);
  return driver;
}

export function collectPassiveDriverIncome(company: CompanyState, gameHoursElapsed: number): number {
  if (company.hiredDrivers.length === 0) return 0;
  let total = 0;
  for (const drv of company.hiredDrivers) {
    const earned = (drv.dailyIncome / 24) * gameHoursElapsed * (0.8 + drv.skill * 0.15);
    drv.totalEarned += earned;
    total += earned;
  }
  const rounded = Math.round(total);
  company.money += rounded;
  return rounded;
}

export function grantXp(company: CompanyState, xp: number): boolean {
  company.xp += Math.max(0, xp);
  const newLevel = 1 + Math.floor(company.xp / 1000);
  if (newLevel > company.level) {
    company.level = newLevel;
    return true;
  }
  return false;
}
