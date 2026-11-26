import * as THREE from 'three';
import { GraphicsSettings, SeasonType, WeatherType } from '../types';
import { ObjectPool } from '../core/objectPool';
import { getShadowMapResolution } from '../graphics/graphicsSettings';

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export class WorldEnvironment {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly moonLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly skyColor = new THREE.Color(0x87ceeb);
  public readonly fog: THREE.FogExp2;

  public timeOfDayHours = 10.5; // 0..24
  public dayCount = 1;
  public season: SeasonType = 'spring';
  public weather: WeatherType = 'clear';
  public windStrength = 0.5;
  public windAngleRad = 0.4;
  public wetness = 0; // 0..1

  private cloudGroup = new THREE.Group();
  private waterMesh: THREE.Mesh;
  private waterGeo: THREE.PlaneGeometry;
  private waterBasePos: Float32Array;
  private puddleMeshes: THREE.Mesh[] = [];

  private particlePool: ObjectPool<WeatherParticle>;
  private particlePoints: THREE.Points;
  private particleGeo: THREE.BufferGeometry;
  private particlePositions: Float32Array;
  private readonly maxParticles = 900;

  private sunOrb: THREE.Mesh;
  private moonOrb: THREE.Mesh;

  constructor(private readonly scene: THREE.Scene) {
    this.fog = new THREE.FogExp2(0x9bc4e2, 0.0018);
    this.scene.fog = this.fog;
    this.scene.background = this.skyColor;

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d32, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.camera.left = -120;
    this.sunLight.shadow.camera.right = 120;
    this.sunLight.shadow.camera.top = 120;
    this.sunLight.shadow.camera.bottom = -120;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.moonLight = new THREE.DirectionalLight(0x8ab4f8, 0.35);
    this.scene.add(this.moonLight);

    // Sun & Moon sky orbs
    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(12, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe599 })
    );
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(8, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    this.scene.add(this.sunOrb, this.moonOrb);

    // 3D Volumetric-style layered clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.82,
    });
    for (let i = 0; i < 24; i++) {
      const cluster = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(12 + (p % 2) * 5, 1), cloudMat);
        puff.position.set((p - 1) * 11, (p % 2) * 3, (p % 3) * 4);
        puff.scale.set(1.6, 0.55, 1.1);
        cluster.add(puff);
      }
      cluster.position.set(
        ((i % 6) - 2.5) * 130 + (i * 19) % 40,
        92 + (i % 3) * 14,
        (Math.floor(i / 6) - 1.5) * 140
      );
      this.cloudGroup.add(cluster);
    }
    this.scene.add(this.cloudGroup);

    // Animated Lake / River water surface with waves & specular reflections
    this.waterGeo = new THREE.PlaneGeometry(55, 220, 18, 42);
    this.waterGeo.rotateX(-Math.PI / 2);
    this.waterBasePos = new Float32Array(this.waterGeo.attributes.position.array);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d6a8a,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.waterMesh.position.set(48, -0.45, 120);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Dynamic road puddles (visible when wet)
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x2a3d4c,
      roughness: 0.06,
      metalness: 0.85,
      transparent: true,
      opacity: 0,
    });
    const puddleCoords: Array<[number, number, number]> = [
      [-158, -120, 3.6],
      [-45, -153, 4.2],
      [75, -157, 3.8],
      [-156, 35, 3.5],
      [15, 14, 4.0],
    ];
    for (const [px, pz, r] of puddleCoords) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), puddleMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(px, 0.05, pz);
      this.puddleMeshes.push(m);
      this.scene.add(m);
    }

    // Zero-GC Weather Particle Pool (Rain / Snow)
    this.particlePool = new ObjectPool<WeatherParticle>(
      this.maxParticles,
      () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }),
      (p) => {
        p.x = 0;
        p.y = 0;
        p.z = 0;
        p.life = 0;
      }
    );
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.35,
      transparent: true,
      opacity: 0.72,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    const res = getShadowMapResolution(settings);
    if (this.sunLight.shadow.mapSize.width !== res) {
      this.sunLight.shadow.mapSize.set(res, res);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.sunLight.castShadow = settings.shadowQuality !== 'low';
    this.cloudGroup.visible = settings.volumetrics !== 'simple';
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
    const pMat = this.particlePoints.material as THREE.PointsMaterial;
    if (w === 'snow') {
      pMat.color.setHex(0xffffff);
      pMat.size = 0.48;
    } else {
      pMat.color.setHex(0xcbd5e1);
      pMat.size = 0.28;
    }
  }

  public setSeason(s: SeasonType): void {
    this.season = s;
    if (s === 'winter' && this.weather === 'rain') {
      this.setWeather('snow');
    }
  }

  public step(
    dt: number,
    playerPos: { x: number; y: number; z: number },
    timeScale: number,
    graphics: GraphicsSettings
  ): { pooledParticles: number } {
    // Advance 24h clock (default: ~1 game hour per 45 real seconds)
    this.timeOfDayHours += (dt * timeScale) / 45;
    if (this.timeOfDayHours >= 24) {
      this.timeOfDayHours -= 24;
      this.dayCount++;
      const seasons: SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];
      if (this.dayCount % 4 === 0) {
        const nextIdx = (seasons.indexOf(this.season) + 1) % seasons.length;
        this.setSeason(seasons[nextIdx]);
      }
    }

    // Solar orbital angle
    const sunAngle = ((this.timeOfDayHours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle) * 180;
    const sunX = Math.cos(sunAngle) * 180;

    this.sunLight.position.set(playerPos.x + sunX, Math.max(12, sunY), playerPos.z + 65);
    this.sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.sunOrb.position.set(playerPos.x + sunX * 1.8, sunY * 1.8, playerPos.z + 110);
    this.sunOrb.visible = sunY > -15;

    this.moonLight.position.set(playerPos.x - sunX, Math.max(20, -sunY), playerPos.z - 65);
    this.moonOrb.position.set(playerPos.x - sunX * 1.8, -sunY * 1.8, playerPos.z - 110);
    this.moonOrb.visible = sunY < 10;

    const daylight = Math.max(0, Math.min(1, Math.sin(sunAngle) * 1.4 + 0.15));
    const weatherDim =
      this.weather === 'storm' ? 0.48 : this.weather === 'rain' ? 0.68 : this.weather === 'fog' ? 0.72 : 1.0;

    this.sunLight.intensity = Math.max(0, daylight * 2.25 * weatherDim);
    this.moonLight.intensity = (1 - daylight) * 0.45;
    this.hemiLight.intensity = 0.25 + daylight * 0.65 * weatherDim;

    // Sky & Fog colors across dawn / noon / sunset / night
    const isTwilight = daylight > 0.05 && daylight < 0.35;
    if (daylight <= 0.05) {
      this.skyColor.setHex(0x0b1324);
    } else if (isTwilight) {
      this.skyColor.setHex(0xd97745);
    } else if (this.weather === 'storm' || this.weather === 'rain') {
      this.skyColor.setHex(0x4b5c6e);
    } else if (this.weather === 'fog') {
      this.skyColor.setHex(0x9aa9b8);
    } else if (this.season === 'winter') {
      this.skyColor.setHex(0xbcd1e6);
    } else {
      this.skyColor.setHex(0x7cc4f5);
    }
    this.fog.color.copy(this.skyColor);

    const baseFog =
      this.weather === 'fog'
        ? 0.011
        : this.weather === 'storm'
        ? 0.0052
        : this.weather === 'snow'
        ? 0.004
        : 0.0014;
    this.fog.density = baseFog * (1500 / Math.max(250, graphics.drawDistance + 150));

    // Drift clouds gently with wind
    const windDx = Math.cos(this.windAngleRad) * this.windStrength * 3.5 * dt;
    const windDz = Math.sin(this.windAngleRad) * this.windStrength * 3.5 * dt;
    for (const c of this.cloudGroup.children) {
      c.position.x += windDx;
      c.position.z += windDz;
      if (c.position.x > 400) c.position.x = -400;
      if (c.position.z > 400) c.position.z = -400;
    }

    // Wetness & puddles update
    const targetWet = this.weather === 'rain' || this.weather === 'storm' ? 1 : 0;
    this.wetness += (targetWet - this.wetness) * Math.min(1, dt * (targetWet > 0 ? 0.35 : 0.1));
    if (this.puddleMeshes.length > 0) {
      const pMat = this.puddleMeshes[0].material as THREE.MeshStandardMaterial;
      pMat.opacity = this.wetness * 0.78;
    }

    // Animated water waves
    const tNow = performance.now() * 0.002;
    const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = this.waterBasePos[i * 3];
      const bz = this.waterBasePos[i * 3 + 2];
      posAttr.setY(i, Math.sin(bx * 0.25 + tNow) * 0.12 + Math.cos(bz * 0.18 + tNow * 1.3) * 0.1);
    }
    posAttr.needsUpdate = true;

    // Rain / Snow pooled particles
    const isPrecip = this.weather === 'rain' || this.weather === 'storm' || this.weather === 'snow';
    const spawnBudget = isPrecip
      ? Math.round((this.weather === 'storm' ? 28 : 16) * graphics.particlesScale)
      : 0;

    for (let s = 0; s < spawnBudget; s++) {
      const acquired = this.particlePool.acquire();
      if (!acquired) break;
      const p = acquired.item;
      p.x = playerPos.x + (Math.random() - 0.5) * 65;
      p.y = playerPos.y + 18 + Math.random() * 14;
      p.z = playerPos.z + (Math.random() - 0.5) * 65;
      p.vx = Math.cos(this.windAngleRad) * this.windStrength * 3;
      p.vy = this.weather === 'snow' ? -3.2 : -22;
      p.vz = Math.sin(this.windAngleRad) * this.windStrength * 3;
      p.life = this.weather === 'snow' ? 4.5 : 1.2;
    }

    let writeIdx = 0;
    this.particlePool.forEachActive((p, idx) => {
      p.life -= dt;
      if (p.life <= 0 || p.y < playerPos.y - 2) {
        this.particlePool.release(idx);
        return;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.particlePositions[writeIdx * 3] = p.x;
      this.particlePositions[writeIdx * 3 + 1] = p.y;
      this.particlePositions[writeIdx * 3 + 2] = p.z;
      writeIdx++;
    });

    this.particleGeo.setDrawRange(0, writeIdx);
    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    return { pooledParticles: writeIdx };
  }
}
