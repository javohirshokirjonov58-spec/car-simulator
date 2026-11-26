import * as THREE from 'three';
import { ImplementId, TuningState, VehicleId } from '../types';

export interface VehicleVisualHandle {
  root: THREE.Group;
  bodyPaintMat: THREE.MeshStandardMaterial;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  headlights: THREE.SpotLight[];
  brakeLightMat: THREE.MeshBasicMaterial;
  auxLightMesh: THREE.Mesh;
  bullbarMesh: THREE.Mesh;
  trailerGroup: THREE.Group;
  implementGroup: THREE.Group;
  loaderArmGroup: THREE.Group;
  harvesterPipe: THREE.Group;
  harvesterReel: THREE.Mesh;
  dirtOverlayMat: THREE.MeshStandardMaterial;
}

export function buildVehicleMesh(vehicleId: VehicleId, tuning: TuningState): VehicleVisualHandle {
  const root = new THREE.Group();
  const bodyPaintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tuning.paintColor),
    roughness: 0.28,
    metalness: 0.45,
  });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.8,
    transparent: true,
    opacity: 0.65,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const rimColor = tuning.rims === 'alloy' ? 0xe2e8f0 : tuning.rims === 'offroad' ? 0xf59e0b : 0x94a3b8;
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.78, roughness: 0.25 });
  const brakeLightMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  const dirtOverlayMat = new THREE.MeshStandardMaterial({
    color: 0x5c4028,
    roughness: 0.98,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];

  const createWheel = (radius: number, width: number, x: number, y: number, z: number, isFront: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    pivot.add(tire, rim);
    root.add(pivot);
    if (isFront) frontWheels.push(pivot);
    else rearWheels.push(pivot);
  };

  // Chassis base
  if (vehicleId === 'semi_truck') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 6.8), chassisMat);
    frame.position.set(0, 0.72, 0.2);
    frame.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.35, 2.8), bodyPaintMat);
    cab.position.set(0, 2.1, -1.55);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.95), glassMat);
    windshield.position.set(0, 2.55, -2.97);
    windshield.rotation.y = Math.PI;
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.55, 1.3), bodyPaintMat);
    sleeper.position.set(0, 2.2, 0.45);
    const mudShell = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.6, 6.6), dirtOverlayMat);
    mudShell.position.set(0, 0.8, 0.1);
    root.add(frame, cab, windshield, sleeper, mudShell);

    createWheel(0.54, 0.36, -1.18, 0.54, -2.0, true);
    createWheel(0.54, 0.36, 1.18, 0.54, -2.0, true);
    createWheel(0.54, 0.48, -1.18, 0.54, 1.6, false);
    createWheel(0.54, 0.48, 1.18, 0.54, 1.6, false);
    createWheel(0.54, 0.48, -1.18, 0.54, 2.9, false);
    createWheel(0.54, 0.48, 1.18, 0.54, 2.9, false);
  } else if (vehicleId === 'pickup_car') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.85, 4.9), bodyPaintMat);
    body.position.set(0, 0.88, 0);
    body.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.9), bodyPaintMat);
    cab.position.set(0, 1.68, -0.35);
    cab.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 1.75), glassMat);
    glass.position.set(0, 1.72, -0.35);
    const mudShell = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 4.95), dirtOverlayMat);
    mudShell.position.set(0, 0.65, 0);
    root.add(body, cab, glass, mudShell);

    createWheel(0.4, 0.28, -0.95, 0.4, -1.55, true);
    createWheel(0.4, 0.28, 0.95, 0.4, -1.55, true);
    createWheel(0.4, 0.28, -0.95, 0.4, 1.55, false);
    createWheel(0.4, 0.28, 0.95, 0.4, 1.55, false);
  } else if (vehicleId === 'tractor') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 2.4), bodyPaintMat);
    hood.position.set(0, 1.35, -1.25);
    hood.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.65, 1.65), glassMat);
    cab.position.set(0, 2.35, 0.45);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 1.85), bodyPaintMat);
    roof.position.set(0, 3.22, 0.45);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.5, 8), chassisMat);
    exhaust.position.set(0.75, 2.35, -0.7);
    const mudShell = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 3.8), dirtOverlayMat);
    mudShell.position.set(0, 0.9, -0.3);
    root.add(hood, cab, roof, exhaust, mudShell);

    createWheel(0.55, 0.36, -0.95, 0.55, -1.65, true);
    createWheel(0.55, 0.36, 0.95, 0.55, -1.65, true);
    createWheel(0.84, 0.52, -1.05, 0.84, 1.15, false);
    createWheel(0.84, 0.52, 1.05, 0.84, 1.15, false);
  } else {
    // Combine Harvester
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.6, 6.2), bodyPaintMat);
    body.position.set(0, 2.1, 0.3);
    body.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 1.8), glassMat);
    cab.position.set(0, 3.1, -2.2);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.8), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
    tank.position.set(0, 3.85, 0.5);
    const mudShell = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.7, 6.25), dirtOverlayMat);
    mudShell.position.set(0, 1.1, 0.3);
    root.add(body, cab, tank, mudShell);

    createWheel(0.82, 0.58, -1.45, 0.82, -1.4, true);
    createWheel(0.82, 0.58, 1.45, 0.82, -1.4, true);
    createWheel(0.55, 0.38, -1.2, 0.55, 2.2, false);
    createWheel(0.55, 0.38, 1.2, 0.55, 2.2, false);
  }

  // Front Loader Arm (for Tractor)
  const loaderArmGroup = new THREE.Group();
  loaderArmGroup.position.set(0, 1.4, -1.3);
  loaderArmGroup.visible = vehicleId === 'tractor';
  const armLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 2.1), chassisMat);
  armLeft.position.set(-0.78, 0, -1.0);
  const armRight = armLeft.clone();
  armRight.position.x = 0.78;
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 0.7), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
  bucket.position.set(0, -0.35, -2.15);
  loaderArmGroup.add(armLeft, armRight, bucket);
  root.add(loaderArmGroup);

  // Combine Unloading Pipe & Reel
  const harvesterPipe = new THREE.Group();
  harvesterPipe.position.set(-1.35, 3.5, 0.4);
  harvesterPipe.visible = vehicleId === 'harvester';
  const pipeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8), chassisMat);
  pipeTube.rotation.z = Math.PI / 2;
  pipeTube.position.x = -2.1;
  harvesterPipe.add(pipeTube);
  root.add(harvesterPipe);

  const harvesterReel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 7.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
  );
  harvesterReel.rotation.z = Math.PI / 2;
  harvesterReel.position.set(0, 1.15, -4.1);
  harvesterReel.visible = vehicleId === 'harvester';
  root.add(harvesterReel);

  // Modular Tuning Parts: Bullbar & Aux Roof LED Lightbar
  const bullbarMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.65, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
  );
  bullbarMesh.position.set(0, 0.9, vehicleId === 'pickup_car' ? -2.55 : -3.15);
  bullbarMesh.visible = tuning.bumper !== 'stock';
  root.add(bullbarMesh);

  const auxLightMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.16, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
  );
  auxLightMesh.position.set(0, vehicleId === 'pickup_car' ? 2.15 : 3.35, vehicleId === 'pickup_car' ? -1.1 : -2.4);
  auxLightMesh.visible = tuning.auxLights;
  root.add(auxLightMesh);

  // Brake Lights
  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 0.1), brakeLightMat);
  brakeBar.position.set(0, 0.9, vehicleId === 'pickup_car' ? 2.48 : 3.6);
  root.add(brakeBar);

  // Real Headlight Spotlights
  const headlights: THREE.SpotLight[] = [];
  for (const sx of [-0.75, 0.75]) {
    const spot = new THREE.SpotLight(0xfffbeb, 0, 75, Math.PI / 5, 0.45, 1.4);
    spot.position.set(sx, 1.1, -2.5);
    spot.target.position.set(sx, 0.2, -26);
    root.add(spot, spot.target);
    headlights.push(spot);
  }

  // Semi-Trailer Group
  const trailerGroup = new THREE.Group();
  const trailerBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.75, 10.5),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 })
  );
  trailerBox.position.set(0, 2.35, 7.6);
  trailerBox.castShadow = true;
  trailerBox.receiveShadow = true;
  const trailerDeck = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.35, 10.5), chassisMat);
  trailerDeck.position.set(0, 0.85, 7.6);
  trailerGroup.add(trailerBox, trailerDeck);
  for (const wz of [9.6, 10.9, 12.2]) {
    for (const wx of [-1.15, 1.15]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 12), tireMat);
      tw.rotation.z = Math.PI / 2;
      tw.position.set(wx, 0.48, wz);
      trailerGroup.add(tw);
    }
  }
  trailerGroup.visible = false;
  root.add(trailerGroup);

  // Agricultural Rear Implement Group
  const implementGroup = new THREE.Group();
  const implBar = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 0.35, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
  );
  implBar.position.set(0, 0.75, 3.6);
  implementGroup.add(implBar);
  implementGroup.visible = false;
  root.add(implementGroup);

  return {
    root,
    bodyPaintMat,
    frontWheels,
    rearWheels,
    headlights,
    brakeLightMat,
    auxLightMesh,
    bullbarMesh,
    trailerGroup,
    implementGroup,
    loaderArmGroup,
    harvesterPipe,
    harvesterReel,
    dirtOverlayMat,
  };
}

export function updateVehicleVisuals(
  v: VehicleVisualHandle,
  speedMs: number,
  steerAngle: number,
  braking: boolean,
  headlightsMode: 'off' | 'low' | 'high' | 'fog',
  rollDeg: number,
  pitchRad: number,
  dirtLevel: number,
  implement: ImplementId,
  implementLowered: boolean,
  loaderLift: number,
  pipeOpen: boolean,
  tuning: TuningState,
  dt: number
): void {
  v.bodyPaintMat.color.set(tuning.paintColor);
  v.bullbarMesh.visible = tuning.bumper !== 'stock';
  (v.bullbarMesh.material as THREE.MeshStandardMaterial).color.setHex(
    tuning.bumper === 'chrome' ? 0xf8fafc : 0x334155
  );
  v.auxLightMesh.visible = tuning.auxLights;
  v.dirtOverlayMat.opacity = Math.min(0.85, dirtLevel);

  // Wheel rotation & front steering
  const wheelSpin = speedMs * dt * 2.1;
  for (const fw of v.frontWheels) {
    fw.rotation.y = steerAngle;
    fw.children[0].rotation.x -= wheelSpin;
    fw.children[1].rotation.x -= wheelSpin;
  }
  for (const rw of v.rearWheels) {
    rw.children[0].rotation.x -= wheelSpin;
    rw.children[1].rotation.x -= wheelSpin;
  }

  // Body roll & pitch
  v.root.rotation.z = THREE.MathUtils.degToRad(-rollDeg);
  v.root.rotation.x = pitchRad;

  // Brake lights & headlights
  v.brakeLightMat.color.setHex(braking ? 0xff1e1e : 0x7f1d1d);
  const spotIntensity =
    headlightsMode === 'high' ? 85 : headlightsMode === 'low' ? 45 : headlightsMode === 'fog' ? 55 : 0;
  for (const spot of v.headlights) {
    spot.intensity = spotIntensity + (tuning.auxLights && headlightsMode !== 'off' ? 28 : 0);
  }

  // Trailer & Implements
  v.trailerGroup.visible = implement === 'cargo_trailer';
  v.implementGroup.visible =
    implement === 'plow' || implement === 'cultivator' || implement === 'seeder' || implement === 'sprayer';
  v.implementGroup.position.y = implementLowered ? -0.22 : 0.35;

  // Tractor front loader arm
  v.loaderArmGroup.rotation.x = loaderLift * 0.55;

  // Combine pipe & reel
  v.harvesterPipe.rotation.y = THREE.MathUtils.lerp(v.harvesterPipe.rotation.y, pipeOpen ? -1.1 : 0, dt * 4);
  if (implement === 'header' && implementLowered) {
    v.harvesterReel.rotation.x -= dt * 6;
  }
}
