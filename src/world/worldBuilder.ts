import * as THREE from 'three';
import { PlaceableBuilding, SeasonType } from '../types';
import { generatePbrSet } from '../graphics/pbrTextures';
import { FARM_FIELDS, DynamicSoilGrid } from '../farming/soilGrid';
import { WORLD_DEPOTS } from '../logistics/contracts';
import { TrafficLightNode, WORLD_RADARS } from '../logistics/trafficRules';
import { getTerrainHeight, WORLD_ROADS, WORLD_SERVICES } from './terrain';

export class WorldBuilder {
  public readonly trafficLightMeshes = new Map<string, { red: THREE.Mesh; yellow: THREE.Mesh; green: THREE.Mesh }>();
  private terrainMat: THREE.MeshStandardMaterial;
  private asphaltMat: THREE.MeshStandardMaterial;
  private fieldCellMeshes: THREE.InstancedMesh[] = [];
  private cropStageMeshes: THREE.InstancedMesh[] = [];
  private placedBuildingGroup = new THREE.Group();
  private placedIds = new Set<string>();

  constructor(private readonly scene: THREE.Scene) {
    const grassPbr = generatePbrSet('grass', 28, 28);
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: grassPbr.map,
      normalMap: grassPbr.normalMap,
      roughnessMap: grassPbr.roughnessMap,
      aoMap: grassPbr.aoMap,
      vertexColors: true,
      roughness: 0.9,
    });

    const asphaltPbr = generatePbrSet('asphalt', 1, 18);
    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltPbr.map,
      normalMap: asphaltPbr.normalMap,
      roughnessMap: asphaltPbr.roughnessMap,
      roughness: 0.82,
      metalness: 0.05,
    });

    this.buildTerrain();
    this.buildRoads();
    this.buildZonesAndLandmarks();
    this.buildServiceStationsAndDepots();
    this.buildFarmFieldVisuals();
    this.scene.add(this.placedBuildingGroup);
  }

  private buildTerrain(): void {
    const geo = new THREE.PlaneGeometry(560, 560, 112, 112);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      // Height-based material vertex tinting (Grass -> Sand -> Rock -> Snow)
      let r = 0.48, g = 0.65, b = 0.36;
      if (y > 23) {
        r = 0.94; g = 0.96; b = 0.99; // Snow peak
      } else if (y > 10) {
        r = 0.56; g = 0.53; b = 0.5; // Mountain rock
      } else if (x > 22 && x < 78 && z > 35 && z < 220) {
        r = 0.84; g = 0.74; b = 0.54; // River sand
      } else if (x < -90 && z > 55) {
        r = 0.42; g = 0.32; b = 0.22; // Rich agro soil valley
      }
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildRoads(): void {
    for (const seg of WORLD_ROADS) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);

      const roadGeo = new THREE.BoxGeometry(seg.width, 0.14, len);
      const road = new THREE.Mesh(roadGeo, this.asphaltMat);
      road.position.set((seg.x1 + seg.x2) / 2, 0.04, (seg.z1 + seg.z2) / 2);
      road.rotation.y = angle;
      road.receiveShadow = true;
      this.scene.add(road);

      // Dashed center lane line
      const dashCount = Math.floor(len / 12);
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const dashGeo = new THREE.PlaneGeometry(0.28, 4.5);
      dashGeo.rotateX(-Math.PI / 2);
      const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < dashCount; i++) {
        const t = (i + 0.5) / dashCount;
        const px = seg.x1 + dx * t;
        const pz = seg.z1 + dz * t;
        const py = getTerrainHeight(px, pz) + 0.13;
        dummy.position.set(px, py, pz);
        dummy.rotation.y = angle;
        dummy.updateMatrix();
        dashes.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(dashes);
    }

    // Mountain incline bridge deck for Qamchiq Pass
    const rampGeo = new THREE.BoxGeometry(12, 0.5, 190);
    const ramp = new THREE.Mesh(rampGeo, this.asphaltMat);
    ramp.position.set(180, 11.8, 145);
    ramp.rotation.x = -Math.atan2(24, 190);
    ramp.receiveShadow = true;
    this.scene.add(ramp);
  }

  private buildZonesAndLandmarks(): void {
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.7 });

    // City skyline blocks (-190..-130, -210..-90)
    const cityBlocks: Array<[number, number, number, number, number]> = [
      [-192, -190, 18, 28, 18],
      [-192, -135, 16, 38, 16],
      [-130, -195, 20, 22, 18],
      [-132, -145, 14, 18, 14],
    ];
    for (const [bx, bz, w, h, d] of cityBlocks) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
      m.position.set(bx, h / 2, bz);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);

      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h * 0.65, d + 0.2), glassMat);
      band.position.set(bx, h * 0.55, bz);
      this.scene.add(band);
    }

    // Industrial warehouses (East)
    const warehouseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const wh = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 14), warehouseMat);
      wh.position.set(205, 5, -185 + i * 28);
      wh.castShadow = true;
      wh.receiveShadow = true;
      this.scene.add(wh);
    }

    // Farm Silo & Barn landmarks
    const siloMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.7, roughness: 0.3 });
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 18, 16), siloMat);
    silo.position.set(-196, 9, 198);
    silo.castShadow = true;
    this.scene.add(silo);

    const barn = new THREE.Mesh(
      new THREE.BoxGeometry(18, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 })
    );
    barn.position.set(-214, 4, 198);
    barn.castShadow = true;
    this.scene.add(barn);

    // Speed Radar Pylons
    for (const r of WORLD_RADARS) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 5.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
      );
      const y = getTerrainHeight(r.x, r.z);
      pole.position.set(r.x + 8, y + 2.6, r.z);
      const camHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.7, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f })
      );
      camHead.position.set(r.x + 8, y + 5.1, r.z);
      this.scene.add(pole, camHead);
    }
  }

  public buildTrafficLights(lights: TrafficLightNode[]): void {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 });
    for (const tl of lights) {
      const group = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6, 8), postMat);
      post.position.y = 3;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), postMat);
      box.position.y = 5.4;

      const red = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      red.position.set(0, 6.0, 0.42);
      const yellow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      yellow.position.set(0, 5.4, 0.42);
      const green = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      green.position.set(0, 4.8, 0.42);

      group.add(post, box, red, yellow, green);
      group.position.set(tl.x + 7.5, getTerrainHeight(tl.x, tl.z), tl.z);
      this.scene.add(group);
      this.trafficLightMeshes.set(tl.id, { red, yellow, green });
    }
  }

  public updateTrafficLightVisuals(lights: TrafficLightNode[]): void {
    for (const tl of lights) {
      const entry = this.trafficLightMeshes.get(tl.id);
      if (!entry) continue;
      entry.red.visible = tl.state === 'red';
      entry.yellow.visible = tl.state === 'yellow';
      entry.green.visible = tl.state === 'green';
    }
  }

  private buildServiceStationsAndDepots(): void {
    // Service Rings & Canopies
    for (const srv of WORLD_SERVICES) {
      const color =
        srv.kind === 'gas'
          ? 0xf59e0b
          : srv.kind === 'rest'
          ? 0x38bdf8
          : srv.kind === 'repair'
          ? 0xef4444
          : 0x06b6d4;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(srv.radius * 0.45, srv.radius * 0.55, 24),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(srv.x, getTerrainHeight(srv.x, srv.z) + 0.16, srv.z);
      this.scene.add(ring);

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.6, 8),
        new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
      );
      canopy.position.set(srv.x, getTerrainHeight(srv.x, srv.z) + 5.6, srv.z);
      canopy.castShadow = true;
      this.scene.add(canopy);
    }

    // Cargo Depots
    for (const dep of WORLD_DEPOTS) {
      const y = getTerrainHeight(dep.x, dep.z);
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(6, 7.5, 24),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(dep.x, y + 0.16, dep.z);
      this.scene.add(pad);
    }
  }

  private buildFarmFieldVisuals(): void {
    const cellGeo = new THREE.PlaneGeometry(7.6, 7.6);
    cellGeo.rotateX(-Math.PI / 2);
    const cellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });

    const cropGeo = new THREE.ConeGeometry(1.1, 2.2, 5);
    cropGeo.translate(0, 1.1, 0);
    const cropMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });

    for (const field of FARM_FIELDS) {
      const total = field.rows * field.cols;
      const soilInst = new THREE.InstancedMesh(cellGeo, cellMat, total);
      soilInst.receiveShadow = true;

      const cropInst = new THREE.InstancedMesh(cropGeo, cropMat, total);
      cropInst.castShadow = false;

      this.fieldCellMeshes.push(soilInst);
      this.cropStageMeshes.push(cropInst);
      this.scene.add(soilInst, cropInst);
    }
  }

  public syncSoilGrids(grids: DynamicSoilGrid[]): void {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    grids.forEach((grid, idx) => {
      const soilInst = this.fieldCellMeshes[idx];
      const cropInst = this.cropStageMeshes[idx];
      if (!soilInst || !cropInst) return;

      grid.cells.forEach((cell, cIdx) => {
        const center = grid.getCellWorldCenter(cell);
        dummy.position.set(center.x, 0.08, center.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        soilInst.setMatrixAt(cIdx, dummy.matrix);

        // Color reflects dynamic soil state + wheel track mud darkening
        if (cell.state === 'unplowed') color.setHex(0x6b5b3e);
        else if (cell.state === 'plowed') color.setHex(0x4a2f18);
        else if (cell.state === 'cultivated') color.setHex(0x5c3d22);
        else if (cell.state === 'seeded') color.setHex(0x694829);
        else if (cell.state === 'fertilized') color.setHex(0x3b2a19);
        else color.setHex(0x7d6b47);

        if (cell.wheelTrackIntensity > 0.1) {
          color.multiplyScalar(1 - cell.wheelTrackIntensity * 0.28);
        }
        soilInst.setColorAt(cIdx, color);

        // Crop visual growth stage
        if (cell.crop && cell.stage) {
          const heightScale =
            cell.stage === 'seed'
              ? 0.15
              : cell.stage === 'sprout'
              ? 0.35
              : cell.stage === 'growing'
              ? 0.65
              : cell.stage === 'flowering'
              ? 0.9
              : cell.stage === 'ripe'
              ? 1.1
              : 0.75;
          dummy.position.set(center.x, 0.08, center.z);
          dummy.scale.set(1.8, heightScale, 1.8);
          dummy.updateMatrix();
          cropInst.setMatrixAt(cIdx, dummy.matrix);

          if (cell.stage === 'ripe') color.setHex(0xeab308);
          else if (cell.stage === 'withered') color.setHex(0x78552b);
          else if (cell.stage === 'flowering') color.setHex(0x84cc16);
          else color.setHex(0x22c55e);
          cropInst.setColorAt(cIdx, color);
        } else {
          dummy.position.set(center.x, -10, center.z);
          dummy.scale.set(0.01, 0.01, 0.01);
          dummy.updateMatrix();
          cropInst.setMatrixAt(cIdx, dummy.matrix);
        }
      });

      soilInst.instanceMatrix.needsUpdate = true;
      if (soilInst.instanceColor) soilInst.instanceColor.needsUpdate = true;
      cropInst.instanceMatrix.needsUpdate = true;
      if (cropInst.instanceColor) cropInst.instanceColor.needsUpdate = true;
    });
  }

  public syncPlaceableBuildings(buildings: PlaceableBuilding[]): void {
    for (const b of buildings) {
      if (this.placedIds.has(b.id)) continue;
      this.placedIds.add(b.id);
      const colors: Record<PlaceableBuilding['type'], number> = {
        barn: 0xb91c1c,
        silo: 0x94a3b8,
        greenhouse: 0x38bdf8,
        solar: 0x1d4ed8,
        mill: 0xd97706,
        bakery: 0xf59e0b,
        cheese_factory: 0xfacc15,
      };
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(10, b.type === 'solar' ? 1.5 : 7, 10),
        new THREE.MeshStandardMaterial({
          color: colors[b.type],
          roughness: b.type === 'greenhouse' ? 0.2 : 0.7,
          transparent: b.type === 'greenhouse',
          opacity: b.type === 'greenhouse' ? 0.72 : 1,
        })
      );
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z) + (b.type === 'solar' ? 0.75 : 3.5), b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.placedBuildingGroup.add(mesh);
    }
  }

  public updateSurfaceWetness(wetness: number, season: SeasonType): void {
    this.asphaltMat.roughness = 0.85 - wetness * 0.65;
    this.asphaltMat.color.setRGB(0.24 - wetness * 0.09, 0.25 - wetness * 0.09, 0.27 - wetness * 0.08);
    if (season === 'winter') {
      this.terrainMat.color.setHex(0xdbeafe);
    } else {
      this.terrainMat.color.setHex(0xffffff);
    }
    this.terrainMat.roughness = 0.92 - wetness * 0.35;
  }
}
