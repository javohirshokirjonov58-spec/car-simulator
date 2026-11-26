import { DynamicSoilGrid } from '../farming/soilGrid';
import { ImplementId } from '../types';

export class FarmHelperAI {
  public enabled = false;
  public wagesPaid = 0;
  private currentCellIndex = 0;
  private wageAccumulator = 0;

  public toggle(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  /**
   * Drives the player's tractor/harvester autonomously row-by-row across the active farm grid.
   */
  public computeSteeringTarget(
    grid: DynamicSoilGrid,
    implement: ImplementId,
    posX: number,
    posZ: number,
    headingRad: number,
    dt: number
  ): { throttle: number; steer: number; activeOp: boolean; wageCost: number } {
    if (!this.enabled || implement === 'none' || implement === 'cargo_trailer') {
      return { throttle: 0, steer: 0, activeOp: false, wageCost: 0 };
    }

    // Advance target cell matching the needed operation
    let targetCell = grid.cells[this.currentCellIndex];
    let safety = 0;
    while (safety < grid.cells.length && !this.cellNeedsImplement(targetCell, implement)) {
      this.currentCellIndex = (this.currentCellIndex + 1) % grid.cells.length;
      targetCell = grid.cells[this.currentCellIndex];
      safety++;
    }

    if (safety >= grid.cells.length) {
      // Field work completed
      this.enabled = false;
      return { throttle: 0, steer: 0, activeOp: false, wageCost: 0 };
    }

    const center = grid.getCellWorldCenter(targetCell);
    const dx = center.x - posX;
    const dz = center.z - posZ;
    const dist = Math.hypot(dx, dz);

    if (dist < 4.2) {
      this.currentCellIndex = (this.currentCellIndex + 1) % grid.cells.length;
    }

    // Desired heading where forward is (-sin(h), -cos(h))
    const desiredHeading = Math.atan2(-dx, -dz);
    let angleErr = desiredHeading - headingRad;
    while (angleErr > Math.PI) angleErr -= Math.PI * 2;
    while (angleErr < -Math.PI) angleErr += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleErr * 1.8));
    this.wageAccumulator += dt * 3.5; // Hourly wage simulation
    let wageCost = 0;
    if (this.wageAccumulator >= 10) {
      wageCost = 10;
      this.wageAccumulator -= 10;
      this.wagesPaid += wageCost;
    }

    return {
      throttle: 0.55,
      steer,
      activeOp: true,
      wageCost,
    };
  }

  private cellNeedsImplement(cell: DynamicSoilGrid['cells'][number], implement: ImplementId): boolean {
    if (implement === 'plow') return cell.state === 'unplowed' || cell.state === 'harvested';
    if (implement === 'cultivator') return cell.state === 'plowed';
    if (implement === 'seeder') return cell.state === 'cultivated' || cell.state === 'plowed';
    if (implement === 'sprayer') return cell.state === 'seeded';
    if (implement === 'header') return cell.crop !== null && cell.stage === 'ripe';
    return false;
  }
}
