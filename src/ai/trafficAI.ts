import * as THREE from 'three';
import { TrafficLightNode } from '../logistics/trafficRules';
import { getTerrainHeight } from '../world/terrain';

export interface TrafficCarAgent {
  id: string;
  mesh: THREE.Group;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  speedMs: number;
  maxSpeedMs: number;
  leftBlinker: THREE.Mesh;
  rightBlinker: THREE.Mesh;
  active: boolean;
}

const ROUTES: Array<Array<{ x: number; z: number }>> = [
  // Perimeter highway loop (right-hand lane offsets)
  [
    { x: -156, z: -151 },
    { x: 176, z: -151 },
    { x: 176, z: 11 },
    { x: -156, z: 11 },
  ],
  // Counter-clockwise outer traffic
  [
    { x: 184, z: 19 },
    { x: 184, z: -159 },
    { x: -164, z: -159 },
    { x: -164, z: 19 },
  ],
  // Central connector loop
  [
    { x: 4, z: -151 },
    { x: 4, z: 11 },
    { x: -156, z: 11 },
    { x: -156, z: -151 },
  ],
];

export class TrafficAIManager {
  public readonly agents: TrafficCarAgent[] = [];

  constructor(scene: THREE.Scene) {
    const colors = [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xe2e8f0, 0x14b8a6, 0xf43f5e];
    const bodyGeo = new THREE.BoxGeometry(2.1, 1.35, 4.4);
    const cabinGeo = new THREE.BoxGeometry(1.85, 0.85, 2.2);
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });

    for (let i = 0; i < 8; i++) {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.35, metalness: 0.4 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.95;
      body.castShadow = true;
      const cabin = new THREE.Mesh(cabinGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 }));
      cabin.position.set(0, 1.9, -0.2);

      for (const [wx, wz] of [
        [-1.05, 1.35],
        [1.05, 1.35],
        [-1.05, -1.35],
        [1.05, -1.35],
      ]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.42, wz);
        group.add(w);
      }

      const leftBlinker = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.15, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      leftBlinker.position.set(-0.95, 0.95, 2.22);
      leftBlinker.visible = false;

      const rightBlinker = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.15, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      rightBlinker.position.set(0.95, 0.95, 2.22);
      rightBlinker.visible = false;

      group.add(body, cabin, leftBlinker, rightBlinker);
      const route = ROUTES[i % ROUTES.length];
      const startWp = i % route.length;
      group.position.set(route[startWp].x, 0, route[startWp].z);
      scene.add(group);

      this.agents.push({
        id: `ai_car_${i}`,
        mesh: group,
        waypoints: route,
        wpIndex: (startWp + 1) % route.length,
        speedMs: 11,
        maxSpeedMs: 12 + (i % 3) * 2.5,
        leftBlinker,
        rightBlinker,
        active: true,
      });
    }
  }

  public step(
    dt: number,
    timeOfDayHours: number,
    lights: TrafficLightNode[],
    playerPos: { x: number; z: number }
  ): { closestApproachDist: number; closestPos: { x: number; y: number; z: number }; closestSpeed: number } {
    // Rush hour density (morning 7-10 & evening 17-20 have all 8 cars; night has 3)
    const isRush = (timeOfDayHours >= 7 && timeOfDayHours <= 10) || (timeOfDayHours >= 17 && timeOfDayHours <= 20);
    const isNight = timeOfDayHours < 5.5 || timeOfDayHours > 22;
    const activeTarget = isNight ? 3 : isRush ? 8 : 6;

    let closestDist = 9999;
    let closestPos = { x: 0, y: 0, z: 0 };
    let closestSpeed = 0;

    this.agents.forEach((car, idx) => {
      car.active = idx < activeTarget;
      car.mesh.visible = car.active;
      if (!car.active) return;

      const target = car.waypoints[car.wpIndex];
      const dx = target.x - car.mesh.position.x;
      const dz = target.z - car.mesh.position.z;
      const distToWp = Math.hypot(dx, dz);

      if (distToWp < 6) {
        car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
      }

      // Turn signal blink near corners
      const blinking = distToWp < 24 && Math.floor(performance.now() / 350) % 2 === 0;
      car.leftBlinker.visible = blinking && idx % 2 === 0;
      car.rightBlinker.visible = blinking && idx % 2 === 1;

      let desiredSpeed = car.maxSpeedMs;

      // Stop for red/yellow traffic lights
      for (const tl of lights) {
        if (tl.state !== 'green' && Math.hypot(car.mesh.position.x - tl.x, car.mesh.position.z - tl.z) < 16) {
          desiredSpeed = 0;
          break;
        }
      }

      // Avoid player vehicle obstacle
      const distPlayer = Math.hypot(car.mesh.position.x - playerPos.x, car.mesh.position.z - playerPos.z);
      if (distPlayer < 13) {
        desiredSpeed = 0;
      }
      if (distPlayer < closestDist) {
        closestDist = distPlayer;
        closestPos = { x: car.mesh.position.x, y: car.mesh.position.y, z: car.mesh.position.z };
        closestSpeed = car.speedMs;
      }

      car.speedMs += (desiredSpeed - car.speedMs) * Math.min(1, dt * 3.5);
      const yaw = Math.atan2(dx, dz);
      car.mesh.rotation.y = yaw;
      car.mesh.position.x += Math.sin(yaw) * car.speedMs * dt;
      car.mesh.position.z += Math.cos(yaw) * car.speedMs * dt;
      car.mesh.position.y = getTerrainHeight(car.mesh.position.x, car.mesh.position.z);
    });

    return { closestApproachDist: closestDist, closestPos, closestSpeed };
  }
}
