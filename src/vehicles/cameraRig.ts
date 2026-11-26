import * as THREE from 'three';
import { CameraMode, GraphicsSettings } from '../types';
import { getTerrainHeight } from '../world/terrain';

export class CameraRig {
  public mode: CameraMode = 'chase';
  public orbitYaw = 0;
  public orbitPitch = 0.28;
  public orbitDistance = 12;
  public seatHeightOffset = 0;
  public seatForeOffset = 0;
  public freeCamPos = new THREE.Vector3(0, 20, 35);

  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private lookOutBlend = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    domElement.addEventListener('pointerdown', (e) => {
      if (e.button === 0 || e.button === 2) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.orbitYaw -= dx * 0.006;
      this.orbitPitch = Math.max(-0.1, Math.min(1.25, this.orbitPitch + dy * 0.005));
    });
    domElement.addEventListener(
      'wheel',
      (e) => {
        this.orbitDistance = Math.max(5.5, Math.min(28, this.orbitDistance + e.deltaY * 0.01));
      },
      { passive: true }
    );
  }

  public cycleMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'cabin', 'work', 'free'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.mode = next;
    if (next === 'free') {
      this.freeCamPos.copy(this.camera.position);
    }
    return next;
  }

  public update(
    vehiclePos: THREE.Vector3,
    headingRad: number,
    speedMs: number,
    steerAngle: number,
    eyeOffset: { x: number; y: number; z: number },
    workOffset: { x: number; y: number; z: number },
    lookLeft: boolean,
    lookRight: boolean,
    graphics: GraphicsSettings,
    dt: number
  ): { cabinEyeWorld: THREE.Vector3 } {
    const forwardX = -Math.sin(headingRad);
    const forwardZ = -Math.cos(headingRad);
    const rightX = Math.cos(headingRad);
    const rightZ = -Math.sin(headingRad);

    // Cabin eye position (used both for cabin camera & interior rig alignment)
    const targetLookOut = lookLeft ? -1 : lookRight ? 1 : 0;
    this.lookOutBlend += (targetLookOut - this.lookOutBlend) * Math.min(1, dt * 8);

    const cabinEyeWorld = new THREE.Vector3(
      vehiclePos.x +
        rightX * (eyeOffset.x + this.lookOutBlend * 0.45) +
        forwardX * (-eyeOffset.z + this.seatForeOffset),
      vehiclePos.y + eyeOffset.y + this.seatHeightOffset,
      vehiclePos.z +
        rightZ * (eyeOffset.x + this.lookOutBlend * 0.45) +
        forwardZ * (-eyeOffset.z + this.seatForeOffset)
    );

    const speedRatio = Math.min(1, Math.abs(speedMs) / 36);
    const targetFov = graphics.fov + (this.mode === 'chase' ? speedRatio * 10 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    const shakeMag = graphics.cameraShake * speedRatio * 0.045;
    const shakeX = (Math.random() - 0.5) * shakeMag;
    const shakeY = (Math.random() - 0.5) * shakeMag;

    if (this.mode === 'cabin') {
      this.camera.position.set(cabinEyeWorld.x + shakeX, cabinEyeWorld.y + shakeY, cabinEyeWorld.z);
      // Look-into-turn + Q/E rear glance
      const turnLook = steerAngle * 0.45;
      const rearYaw = this.lookOutBlend * 2.2;
      const yaw = headingRad + turnLook + rearYaw;
      const lookX = cabinEyeWorld.x - Math.sin(yaw) * 18;
      const lookZ = cabinEyeWorld.z - Math.cos(yaw) * 18;
      this.camera.lookAt(lookX, cabinEyeWorld.y - 0.25, lookZ);
    } else if (this.mode === 'work') {
      const wx = vehiclePos.x + rightX * workOffset.x + forwardX * -workOffset.z;
      const wz = vehiclePos.z + rightZ * workOffset.x + forwardZ * -workOffset.z;
      this.camera.position.set(wx, vehiclePos.y + workOffset.y, wz);
      this.camera.lookAt(vehiclePos.x - forwardX * 2.2, vehiclePos.y + 0.9, vehiclePos.z - forwardZ * 2.2);
    } else if (this.mode === 'free') {
      this.camera.position.set(
        vehiclePos.x + Math.cos(performance.now() * 0.00035) * 18,
        vehiclePos.y + 9.5,
        vehiclePos.z + Math.sin(performance.now() * 0.00035) * 18
      );
      this.camera.lookAt(vehiclePos.x, vehiclePos.y + 1.5, vehiclePos.z);
    } else {
      // 3rd-person Chase Orbit with ground collision avoidance
      const totalYaw = headingRad + this.orbitYaw;
      const horiz = Math.cos(this.orbitPitch) * this.orbitDistance;
      const camX = vehiclePos.x + Math.sin(totalYaw) * horiz + shakeX;
      const camZ = vehiclePos.z + Math.cos(totalYaw) * horiz;
      const desiredY = vehiclePos.y + 2.2 + Math.sin(this.orbitPitch) * this.orbitDistance + shakeY;
      const minGroundY = getTerrainHeight(camX, camZ) + 1.1;

      this.camera.position.set(camX, Math.max(minGroundY, desiredY), camZ);
      this.camera.lookAt(vehiclePos.x, vehiclePos.y + 1.6, vehiclePos.z);
    }

    return { cabinEyeWorld };
  }
}
