import { ViolationEvent } from '../types';

export interface SpeedRadar {
  id: string;
  x: number;
  z: number;
  limitKmh: number;
  radius: number;
}

export interface TrafficLightNode {
  id: string;
  x: number;
  z: number;
  state: 'green' | 'yellow' | 'red';
  timerSec: number;
  axis: 'x' | 'z';
}

export const WORLD_RADARS: SpeedRadar[] = [
  { id: 'radar_city_north', x: -160, z: -55, limitKmh: 60, radius: 18 },
  { id: 'radar_highway_mid', x: 0, z: -155, limitKmh: 90, radius: 22 },
  { id: 'radar_mountain_entry', x: 180, z: 30, limitKmh: 50, radius: 20 },
];

export function createWorldTrafficLights(): TrafficLightNode[] {
  return [
    { id: 'tl_city_main', x: -160, z: -110, state: 'green', timerSec: 0, axis: 'z' },
    { id: 'tl_highway_cross', x: 0, z: 0, state: 'red', timerSec: 0, axis: 'x' },
    { id: 'tl_industrial', x: 180, z: -90, state: 'green', timerSec: 0, axis: 'z' },
  ];
}

export function stepTrafficLights(lights: TrafficLightNode[], dt: number): void {
  for (const light of lights) {
    light.timerSec += dt;
    const cycle = light.timerSec % 24;
    if (cycle < 11) light.state = 'green';
    else if (cycle < 14) light.state = 'yellow';
    else light.state = 'red';
  }
}

export class YhqEnforcer {
  private cooldowns = new Map<string, number>();

  public checkViolations(
    x: number,
    z: number,
    speedKmh: number,
    headingRad: number,
    radars: SpeedRadar[],
    lights: TrafficLightNode[],
    nowSec: number
  ): ViolationEvent | null {
    // 1. Speed Radar Check
    for (const r of radars) {
      const d = Math.hypot(x - r.x, z - r.z);
      if (d <= r.radius && speedKmh > r.limitKmh + 6) {
        if (this.canTrigger(r.id, nowSec, 12)) {
          const over = Math.round(speedKmh - r.limitKmh);
          return {
            type: 'speeding',
            fine: 120 + over * 10,
            ratingPenalty: 4,
            timestamp: Date.now(),
            detail: `${Math.round(speedKmh)} / ${r.limitKmh} km/h`,
          };
        }
      }
    }

    // 2. Red Traffic Light Violation Check
    for (const tl of lights) {
      const d = Math.hypot(x - tl.x, z - tl.z);
      if (d < 10 && tl.state === 'red' && speedKmh > 14) {
        if (this.canTrigger(tl.id, nowSec, 15)) {
          return {
            type: 'red_light',
            fine: 280,
            ratingPenalty: 8,
            timestamp: Date.now(),
            detail: tl.id,
          };
        }
      }
    }

    // 3. Oncoming lane trigger on primary East-West highway (z near -155, road center -155, right-hand traffic: +X travels on z > -155)
    if (Math.abs(z + 155) < 7 && Math.abs(x) < 130 && speedKmh > 25) {
      const forwardX = -Math.sin(headingRad);
      const travelingEast = forwardX > 0.55;
      const travelingWest = forwardX < -0.55;
      const inWestboundLane = z < -155.8;
      const inEastboundLane = z > -154.2;

      if ((travelingEast && inWestboundLane) || (travelingWest && inEastboundLane)) {
        if (this.canTrigger('oncoming_highway', nowSec, 10)) {
          return {
            type: 'oncoming_lane',
            fine: 320,
            ratingPenalty: 10,
            timestamp: Date.now(),
            detail: 'Highway E-W',
          };
        }
      }
    }

    return null;
  }

  private canTrigger(key: string, nowSec: number, cooldownSec: number): boolean {
    const last = this.cooldowns.get(key) ?? -999;
    if (nowSec - last < cooldownSec) return false;
    this.cooldowns.set(key, nowSec);
    return true;
  }
}
