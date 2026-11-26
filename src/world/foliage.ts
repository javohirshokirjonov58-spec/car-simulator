import * as THREE from 'three';
import { GraphicsSettings, SeasonType } from '../types';
import { getTerrainHeight, isOnAsphaltRoad } from './terrain';

export interface WindShaderUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
}

function attachGpuWindShader(material: THREE.MeshStandardMaterial, uniforms: WindShaderUniforms, heightScale = 1.0): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayAmt = max(0.0, transformed.y) * ${heightScale.toFixed(2)};
        float phase = uTime * 2.1 + position.x * 0.4 + position.z * 0.4;
        #ifdef USE_INSTANCING
          phase += instanceMatrix[3][0] * 0.15 + instanceMatrix[3][2] * 0.15;
        #endif
        transformed.x += sin(phase) * swayAmt * uWindStrength * 0.22;
        transformed.z += cos(phase * 0.85) * swayAmt * uWindStrength * 0.16;`
      );
  };
}

export class FoliageManager {
  public readonly windUniforms: WindShaderUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.6 },
  };

  private treeLods: THREE.LOD[] = [];
  private grassMesh: THREE.InstancedMesh;
  private grassCountMax = 1400;
  private foliageMat: THREE.MeshStandardMaterial;
  private trunkMat: THREE.MeshStandardMaterial;

  constructor(private readonly scene: THREE.Scene) {
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    this.foliageMat = new THREE.MeshStandardMaterial({ color: 0x2e6f35, roughness: 0.8 });
    attachGpuWindShader(this.foliageMat, this.windUniforms, 0.25);

    // Build 4-stage LOD trees (LOD0 -> LOD3) placed around non-road, non-farm zones
    const lod0Geo = new THREE.ConeGeometry(2.6, 7.5, 9);
    const lod1Geo = new THREE.ConeGeometry(2.5, 7.2, 6);
    const lod2Geo = new THREE.ConeGeometry(2.4, 7.0, 4);
    const lod3Geo = new THREE.BoxGeometry(2.2, 6.5, 2.2);
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.52, 3.2, 6);

    let seed = 42;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 110; i++) {
      const tx = (nextRand() - 0.5) * 460;
      const tz = (nextRand() - 0.5) * 460;
      // Avoid roads, farm fields, and river water
      if (isOnAsphaltRoad(tx, tz)) continue;
      if (tx < -90 && tz > 50) continue;
      if (tx > 18 && tx < 78 && tz > 15 && tz < 220) continue;
      if (Math.abs(tx + 160) < 42 && Math.abs(tz + 150) < 42) continue;

      const ty = getTerrainHeight(tx, tz);
      const lod = new THREE.LOD();

      const buildStage = (crownGeo: THREE.BufferGeometry, includeTrunk: boolean) => {
        const g = new THREE.Group();
        if (includeTrunk) {
          const trunk = new THREE.Mesh(trunkGeo, this.trunkMat);
          trunk.position.y = 1.6;
          trunk.castShadow = true;
          g.add(trunk);
        }
        const crown = new THREE.Mesh(crownGeo, this.foliageMat);
        crown.position.y = 5.4;
        crown.castShadow = includeTrunk;
        g.add(crown);
        return g;
      };

      lod.addLevel(buildStage(lod0Geo, true), 0);
      lod.addLevel(buildStage(lod1Geo, true), 45);
      lod.addLevel(buildStage(lod2Geo, false), 110);
      lod.addLevel(buildStage(lod3Geo, false), 220);

      const scale = 0.8 + nextRand() * 0.65;
      lod.position.set(tx, ty, tz);
      lod.scale.setScalar(scale);
      this.treeLods.push(lod);
      this.scene.add(lod);
    }

    // GPU-Instanced grass blades (1 draw call!)
    const bladeGeo = new THREE.ConeGeometry(0.18, 0.95, 3);
    bladeGeo.translate(0, 0.45, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4b8b3b, roughness: 0.85 });
    attachGpuWindShader(grassMat, this.windUniforms, 1.0);

    this.grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, this.grassCountMax);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < this.grassCountMax; i++) {
      const gx = (nextRand() - 0.5) * 440;
      const gz = (nextRand() - 0.5) * 440;
      if (isOnAsphaltRoad(gx, gz) || (gx < -95 && gz > 55)) continue;
      if (gx > 20 && gx < 76 && gz > 15 && gz < 220) continue;
      const gy = getTerrainHeight(gx, gz);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.y = nextRand() * Math.PI * 2;
      dummy.scale.setScalar(0.75 + nextRand() * 0.7);
      dummy.updateMatrix();
      this.grassMesh.setMatrixAt(placed++, dummy.matrix);
    }
    this.grassMesh.count = placed;
    this.grassMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.grassMesh);
  }

  public applySeasonAndSettings(season: SeasonType, settings: GraphicsSettings): void {
    const grassMat = this.grassMesh.material as THREE.MeshStandardMaterial;
    if (season === 'autumn') {
      this.foliageMat.color.setHex(0xb45309);
      grassMat.color.setHex(0x8a7936);
    } else if (season === 'winter') {
      this.foliageMat.color.setHex(0xcbd5e1);
      grassMat.color.setHex(0xdbeafe);
    } else if (season === 'summer') {
      this.foliageMat.color.setHex(0x27672e);
      grassMat.color.setHex(0x4d8c37);
    } else {
      this.foliageMat.color.setHex(0x2e7d32);
      grassMat.color.setHex(0x55a630);
    }

    const ratio = Math.max(0.15, Math.min(1, settings.foliageDensity));
    this.grassMesh.count = Math.floor(this.grassCountMax * ratio * 0.7);
  }

  public update(dt: number, camera: THREE.Camera, windStrength: number, drawDistance: number): { activeChunks: number } {
    this.windUniforms.uTime.value += dt;
    this.windUniforms.uWindStrength.value = windStrength;

    let active = 0;
    for (const lod of this.treeLods) {
      const dist = lod.position.distanceTo(camera.position);
      lod.visible = dist <= drawDistance;
      if (lod.visible) {
        lod.update(camera);
        active++;
      }
    }
    return { activeChunks: Math.max(4, Math.ceil(active / 6)) };
  }
}
