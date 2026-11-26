import * as THREE from 'three';
import { MirrorQuality, WeatherType } from '../types';

export class InteractiveCabinRig {
  public readonly group = new THREE.Group();
  private steeringWheel: THREE.Group;
  private speedNeedle: THREE.Mesh;
  private rpmNeedle: THREE.Mesh;
  private fuelNeedle: THREE.Mesh;
  private leftWiper: THREE.Mesh;
  private rightWiper: THREE.Mesh;
  private rainDropsGroup = new THREE.Group();

  // Real-time RenderTarget Mirrors
  private leftMirrorCam: THREE.PerspectiveCamera;
  private rightMirrorCam: THREE.PerspectiveCamera;
  private leftMirrorTarget: THREE.WebGLRenderTarget;
  private rightMirrorTarget: THREE.WebGLRenderTarget;
  private leftMirrorMesh: THREE.Mesh;
  private rightMirrorMesh: THREE.Mesh;
  private mirrorFrameCounter = 0;
  private wiperPhase = 0;

  constructor() {
    const dashMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });

    // Dashboard console
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.35, 0.55), dashMat);
    dash.position.set(0, -0.38, -0.62);
    this.group.add(dash);

    // Gauge cluster panel
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.06), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
    cluster.position.set(-0.22, -0.18, -0.42);
    this.group.add(cluster);

    const needleGeo = new THREE.BoxGeometry(0.012, 0.075, 0.01);
    needleGeo.translate(0, 0.032, 0);
    const needleMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    this.speedNeedle = new THREE.Mesh(needleGeo, needleMat);
    this.speedNeedle.position.set(-0.34, -0.18, -0.38);
    this.rpmNeedle = new THREE.Mesh(needleGeo, needleMat);
    this.rpmNeedle.position.set(-0.18, -0.18, -0.38);
    this.fuelNeedle = new THREE.Mesh(needleGeo, new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    this.fuelNeedle.position.set(-0.04, -0.18, -0.38);
    this.group.add(this.speedNeedle, this.rpmNeedle, this.fuelNeedle);

    // Animated Steering Wheel
    this.steeringWheel = new THREE.Group();
    this.steeringWheel.position.set(-0.22, -0.25, -0.28);
    this.steeringWheel.rotation.x = -0.38;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 24), trimMat);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.02), trimMat);
    this.steeringWheel.add(rim, spoke);
    this.group.add(this.steeringWheel);

    // Windshield Wipers + Raindrops on Glass
    const wiperGeo = new THREE.BoxGeometry(0.018, 0.38, 0.015);
    wiperGeo.translate(0, 0.19, 0);
    const wiperMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    this.leftWiper = new THREE.Mesh(wiperGeo, wiperMat);
    this.leftWiper.position.set(-0.35, -0.22, -0.82);
    this.rightWiper = new THREE.Mesh(wiperGeo, wiperMat);
    this.rightWiper.position.set(0.15, -0.22, -0.82);
    this.group.add(this.leftWiper, this.rightWiper);

    const dropGeo = new THREE.CircleGeometry(0.012, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 36; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.position.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.2) * 0.45, -0.81);
      this.rainDropsGroup.add(drop);
    }
    this.rainDropsGroup.visible = false;
    this.group.add(this.rainDropsGroup);

    // Real-time Side Mirrors (RenderTargets)
    this.leftMirrorTarget = new THREE.WebGLRenderTarget(192, 256);
    this.rightMirrorTarget = new THREE.WebGLRenderTarget(192, 256);
    this.leftMirrorCam = new THREE.PerspectiveCamera(48, 192 / 256, 0.5, 220);
    this.rightMirrorCam = new THREE.PerspectiveCamera(48, 192 / 256, 0.5, 220);

    this.leftMirrorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.24),
      new THREE.MeshBasicMaterial({ map: this.leftMirrorTarget.texture })
    );
    this.leftMirrorMesh.position.set(-0.78, 0.02, -0.45);
    this.leftMirrorMesh.rotation.y = 0.25;

    this.rightMirrorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.24),
      new THREE.MeshBasicMaterial({ map: this.rightMirrorTarget.texture })
    );
    this.rightMirrorMesh.position.set(0.86, 0.02, -0.45);
    this.rightMirrorMesh.rotation.y = -0.25;

    this.group.add(this.leftMirrorMesh, this.rightMirrorMesh);
  }

  public update(
    visible: boolean,
    eyeWorldPos: THREE.Vector3,
    headingRad: number,
    steerAngle: number,
    speedKmh: number,
    rpm: number,
    maxRpm: number,
    fuelRatio: number,
    wipersOn: boolean,
    weather: WeatherType,
    dt: number
  ): void {
    this.group.visible = visible;
    if (!visible) return;

    this.group.position.copy(eyeWorldPos);
    this.group.rotation.y = headingRad;

    this.steeringWheel.rotation.z = steerAngle * 2.6;
    this.speedNeedle.rotation.z = 2.0 - Math.min(1, Math.abs(speedKmh) / 140) * 4.0;
    this.rpmNeedle.rotation.z = 2.0 - Math.min(1, rpm / Math.max(1, maxRpm)) * 4.0;
    this.fuelNeedle.rotation.z = 1.4 - Math.max(0, Math.min(1, fuelRatio)) * 2.8;

    const isRaining = weather === 'rain' || weather === 'storm';
    this.rainDropsGroup.visible = isRaining;

    if (wipersOn) {
      this.wiperPhase += dt * 4.2;
      const sweep = Math.sin(this.wiperPhase) * 0.72 - 0.15;
      this.leftWiper.rotation.z = sweep;
      this.rightWiper.rotation.z = sweep;
      // Clear drops near wiper sweep arc
      for (const drop of this.rainDropsGroup.children) {
        drop.visible = Math.abs(Math.sin(this.wiperPhase)) < 0.25 ? Math.random() > 0.7 : false;
      }
    } else {
      this.leftWiper.rotation.z = -1.25;
      this.rightWiper.rotation.z = -1.25;
      for (const drop of this.rainDropsGroup.children) {
        drop.visible = isRaining;
      }
    }
  }

  public renderMirrors(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    vehiclePos: THREE.Vector3,
    headingRad: number,
    mirrorQuality: MirrorQuality,
    cabinVisible: boolean
  ): void {
    const showMirrors = cabinVisible && mirrorQuality !== 'off';
    this.leftMirrorMesh.visible = showMirrors;
    this.rightMirrorMesh.visible = showMirrors;
    if (!showMirrors) return;

    this.mirrorFrameCounter++;
    const skipModulo = mirrorQuality === 'low' ? 3 : mirrorQuality === 'medium' ? 2 : 1;
    if (this.mirrorFrameCounter % skipModulo !== 0) return;

    const prevTarget = renderer.getRenderTarget();
    const backDirX = Math.sin(headingRad);
    const backDirZ = Math.cos(headingRad);
    const rightDirX = Math.cos(headingRad);
    const rightDirZ = -Math.sin(headingRad);

    // Temporarily hide cabin interior so mirrors look cleanly rearward
    const prevCabVis = this.group.visible;
    this.group.visible = false;

    this.leftMirrorCam.position.set(
      vehiclePos.x - rightDirX * 1.45,
      vehiclePos.y + 2.4,
      vehiclePos.z - rightDirZ * 1.45
    );
    this.leftMirrorCam.lookAt(
      this.leftMirrorCam.position.x + backDirX * 25 - rightDirX * 2,
      vehiclePos.y + 1.8,
      this.leftMirrorCam.position.z + backDirZ * 25 - rightDirZ * 2
    );
    renderer.setRenderTarget(this.leftMirrorTarget);
    renderer.render(scene, this.leftMirrorCam);

    this.rightMirrorCam.position.set(
      vehiclePos.x + rightDirX * 1.45,
      vehiclePos.y + 2.4,
      vehiclePos.z + rightDirZ * 1.45
    );
    this.rightMirrorCam.lookAt(
      this.rightMirrorCam.position.x + backDirX * 25 + rightDirX * 2,
      vehiclePos.y + 1.8,
      this.rightMirrorCam.position.z + backDirZ * 25 + rightDirZ * 2
    );
    renderer.setRenderTarget(this.rightMirrorTarget);
    renderer.render(scene, this.rightMirrorCam);

    this.group.visible = prevCabVis;
    renderer.setRenderTarget(prevTarget);
  }

  public dispose(): void {
    this.leftMirrorTarget.dispose();
    this.rightMirrorTarget.dispose();
  }
}
