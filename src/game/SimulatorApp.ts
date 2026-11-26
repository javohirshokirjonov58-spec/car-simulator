import * as THREE from 'three';
import { EcsWorld } from '../core/ecs';
import { createInitialGameState, PersistentGameState } from '../core/gameState';
import { telemetry } from '../core/telemetry';
import { i18n } from '../i18n/LocalizationTable';
import { getEffectivePixelRatio } from '../graphics/graphicsSettings';
import { SpatialAudioEngine } from '../audio/audioEngine';
import { InputManager } from '../input/inputManager';
import { SaveManager } from '../save/saveManager';
import {
  applyCollisionDamage,
  createInitialVehicleDynamicState,
  stepVehiclePhysics,
  VehicleDynamicState,
} from '../physics/vehiclePhysics';
import { DriverNeedsState, refuelTank, restDriver, stepDriverNeeds } from '../physics/driverNeeds';
import { resolveEffectiveSurface } from '../physics/surfaces';
import { WorldEnvironment } from '../world/environment';
import { FoliageManager } from '../world/foliage';
import { WorldBuilder } from '../world/worldBuilder';
import { getBaseSurfaceAt, getTerrainHeight, WORLD_SERVICES, WorldLocation } from '../world/terrain';
import { VEHICLE_SPECS } from '../vehicles/vehicleDefinitions';
import { buildVehicleMesh, updateVehicleVisuals, VehicleVisualHandle } from '../vehicles/vehicleMeshBuilder';
import { InteractiveCabinRig } from '../vehicles/cabinRig';
import { CameraRig } from '../vehicles/cameraRig';
import {
  applyCargoImpactDamage,
  generateContractPool,
  settleContractDelivery,
} from '../logistics/contracts';
import {
  createWorldTrafficLights,
  stepTrafficLights,
  TrafficLightNode,
  WORLD_RADARS,
  YhqEnforcer,
} from '../logistics/trafficRules';
import { getEcuPowerMultiplier, getExtraTankLiters } from '../logistics/tuning';
import { collectPassiveDriverIncome, grantXp } from '../logistics/company';
import { checkTractorHpCompatibility, IMPLEMENT_SPECS } from '../farming/implements';
import { runProductionChains, stepLivestock } from '../farming/livestock';
import { BUILDING_COSTS, calculateSolarPassiveIncome } from '../farming/farmEconomy';
import { TrafficAIManager } from '../ai/trafficAI';
import { FarmHelperAI } from '../ai/helperAI';
import { HudRenderer } from '../ui/hud';
import { ModalController } from '../ui/modals';
import { ImplementId, PlaceableBuilding, TransmissionMode, VehicleId, VehicleTelemetry } from '../types';

export class SimulatorApp {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private ecs = new EcsWorld();
  private state: PersistentGameState;

  private environment: WorldEnvironment;
  private foliage: FoliageManager;
  private worldBuilder: WorldBuilder;
  private trafficAI: TrafficAIManager;
  private helperAI = new FarmHelperAI();
  private cabinRig = new InteractiveCabinRig();
  private cameraRig: CameraRig;
  private audio = new SpatialAudioEngine();
  private input = new InputManager();
  private saves = new SaveManager();
  private yhq = new YhqEnforcer();
  private trafficLights: TrafficLightNode[];

  private vehicleVisual!: VehicleVisualHandle;
  private vehiclePhys!: VehicleDynamicState;
  private driverNeeds: DriverNeedsState = { fuelLiters: 95, maxFuelLiters: 95, fatiguePercent: 8 };
  private implementLowered = false;
  private loaderLift = 0;
  private pipeOpen = false;
  private cruiseControlSpeed: number | null = null;
  private headlights: 'off' | 'low' | 'high' | 'fog' = 'low';
  private wipersOn = false;

  private hud: HudRenderer;
  private modals: ModalController;
  private lastFrameMs = performance.now();
  private accumulatorMs = 0;
  private autoSaveTimerSec = 0;
  private soilSyncTimerSec = 0;
  private simTimeSec = 0;
  private running = false;
  private touchToggleState = false;

  constructor(
    canvas: HTMLCanvasElement,
    hudRoot: HTMLElement,
    modalRoot: HTMLElement
  ) {
    this.state = createInitialGameState();
    i18n.setLanguage(this.state.language);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.state.graphics.fov, window.innerWidth / window.innerHeight, 0.25, 1600);
    this.cameraRig = new CameraRig(this.camera, canvas);

    this.environment = new WorldEnvironment(this.scene);
    this.foliage = new FoliageManager(this.scene);
    this.worldBuilder = new WorldBuilder(this.scene);
    this.trafficLights = createWorldTrafficLights();
    this.worldBuilder.buildTrafficLights(this.trafficLights);
    this.worldBuilder.syncSoilGrids(this.state.soilGrids);
    this.worldBuilder.syncPlaceableBuildings(this.state.buildings);
    this.trafficAI = new TrafficAIManager(this.scene);

    this.scene.add(this.cabinRig.group);
    this.spawnActiveVehicle(this.state.activeVehicle, this.state.activeImplement, -152, -135);

    this.input.attach();
    this.hud = new HudRenderer(hudRoot, (act) => this.handleHudAction(act), this.input);
    this.modals = new ModalController(modalRoot, this.state, this.input, this.audio, this.saves, {
      onStartMode: (sandbox) => {
        this.state.sandboxMode = sandbox;
        if (sandbox) {
          this.state.company.money = Math.max(this.state.company.money, 250000);
        }
        this.audio.unlock();
        this.hud.updateTutorial(this.state);
        telemetry.track('session_start', { sandbox });
      },
      onSelectVehicle: (vid, impl) => this.switchVehicle(vid, impl),
      onRepairVehicle: () => this.performRepair(),
      onWashVehicle: () => this.performWash(),
      onApplyTuning: () => this.applyCurrentTuning(),
      onAcceptContract: (id) => this.acceptContract(id),
      onRefreshContracts: () => {
        this.state.contracts = generateContractPool(
          this.state.company.level,
          this.state.company.ownedVehicles.includes('semi_truck')
        );
      },
      onApplyGraphics: () => this.applyGraphicsSettings(),
      onSyncWorldEnv: (weather, season, hour) => {
        this.state.weather = weather;
        this.state.season = season;
        this.state.timeOfDayHours = hour;
        this.environment.setWeather(weather);
        this.environment.setSeason(season);
        this.environment.timeOfDayHours = hour;
        this.foliage.applySeasonAndSettings(season, this.state.graphics);
      },
      onPlaceBuilding: (type) => this.placeFarmBuilding(type),
      onSaveSlot: (slotId) => this.saveGame(slotId),
      onLoadSlot: (slotId) => this.loadGame(slotId),
      onLanguageChanged: () => {
        this.hud.renderStaticButtons();
        this.hud.updateTutorial(this.state);
      },
      onMobileSettingsChanged: () => {
        this.touchToggleState = !this.touchToggleState;
        this.hud.setMobileControlsVisible(this.touchToggleState || window.innerWidth < 860);
      },
    });

    this.applyGraphicsSettings();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true });

    // Register ECS simulation systems
    this.ecs.registerSystem({
      name: 'WorldTrafficAndAgro',
      update: (dt) => {
        stepTrafficLights(this.trafficLights, dt);
        this.worldBuilder.updateTrafficLightVisuals(this.trafficLights);
        const dtGameHours = dt / 45;
        for (const grid of this.state.soilGrids) {
          grid.stepGrowth(dtGameHours, this.environment.weather, this.environment.season);
        }
        stepLivestock(this.state.livestock, this.state.inventory, dtGameHours);
        const hasMill = this.state.buildings.some((b) => b.type === 'mill');
        const hasBakery = this.state.buildings.some((b) => b.type === 'bakery');
        const hasCheese = this.state.buildings.some((b) => b.type === 'cheese_factory');
        runProductionChains(this.state.inventory, hasMill, hasBakery, hasCheese, dtGameHours);
        this.state.company.money += calculateSolarPassiveIncome(this.state.buildings, dtGameHours);
        collectPassiveDriverIncome(this.state.company, dtGameHours);
      },
    });

    this.modals.open('main');
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    const loop = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(loop);

      const rawDtMs = Math.min(100, now - this.lastFrameMs);
      this.lastFrameMs = now;

      // FPS Cap pacing
      const cap = this.state.graphics.fpsCap;
      if (cap > 0) {
        this.accumulatorMs += rawDtMs;
        const minStep = 1000 / cap;
        if (this.accumulatorMs < minStep * 0.92) return;
        const dt = Math.min(0.05, this.accumulatorMs / 1000);
        this.accumulatorMs = 0;
        this.step(dt);
      } else {
        this.step(Math.max(0.001, rawDtMs / 1000));
      }
    };
    requestAnimationFrame(loop);
  }

  private resize(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(getEffectivePixelRatio(this.state.graphics));
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  private applyGraphicsSettings(): void {
    this.renderer.setPixelRatio(getEffectivePixelRatio(this.state.graphics));
    this.environment.applyGraphicsSettings(this.state.graphics);
    this.foliage.applySeasonAndSettings(this.state.season, this.state.graphics);
    this.camera.far = Math.max(400, this.state.graphics.drawDistance + 250);
    this.camera.updateProjectionMatrix();
    telemetry.track('preset_change', { preset: this.state.graphics.preset });
  }

  private spawnActiveVehicle(vid: VehicleId, impl: ImplementId, x: number, z: number): void {
    if (this.vehicleVisual) {
      this.scene.remove(this.vehicleVisual.root);
    }
    this.state.activeVehicle = vid;
    this.state.activeImplement = impl;
    const spec = VEHICLE_SPECS[vid];
    const tuning = this.state.tuning[vid];

    this.vehicleVisual = buildVehicleMesh(vid, tuning);
    const y = getTerrainHeight(x, z);
    this.vehicleVisual.root.position.set(x, y, z);
    this.scene.add(this.vehicleVisual.root);

    this.vehiclePhys = createInitialVehicleDynamicState(spec.physics, x, y, z);
    const maxFuel = spec.maxFuelLiters + getExtraTankLiters(tuning.tankUpgrade);
    this.driverNeeds.maxFuelLiters = maxFuel;
    this.driverNeeds.fuelLiters = Math.min(maxFuel, this.driverNeeds.fuelLiters || maxFuel);
  }

  private switchVehicle(vid: VehicleId, impl: ImplementId): void {
    const pos =
      vid === 'tractor' || vid === 'harvester'
        ? { x: -175, z: 48 }
        : { x: this.vehiclePhys.x, z: this.vehiclePhys.z };
    this.implementLowered = false;
    this.helperAI.enabled = false;
    this.spawnActiveVehicle(vid, impl, pos.x, pos.z);
  }

  private applyCurrentTuning(): void {
    const vid = this.state.activeVehicle;
    const tuning = this.state.tuning[vid];
    const spec = VEHICLE_SPECS[vid];
    this.driverNeeds.maxFuelLiters = spec.maxFuelLiters + getExtraTankLiters(tuning.tankUpgrade);
    this.driverNeeds.fuelLiters = this.driverNeeds.maxFuelLiters;
    const { x, z, headingRad } = this.vehiclePhys;
    this.spawnActiveVehicle(vid, this.state.activeImplement, x, z);
    this.vehiclePhys.headingRad = headingRad;
  }

  private acceptContract(id: string): void {
    for (const c of this.state.contracts) {
      if (c.status === 'active') c.status = 'available';
    }
    const chosen = this.state.contracts.find((c) => c.id === id);
    if (!chosen) return;
    chosen.status = 'active';
    chosen.elapsedSec = 0;
    this.state.activeContractId = chosen.id;

    // Position truck at contract origin with cargo trailer attached
    const vid: VehicleId = this.state.company.ownedVehicles.includes('semi_truck') || chosen.isHiredDriverJob
      ? 'semi_truck'
      : 'pickup_car';
    this.spawnActiveVehicle(vid, vid === 'semi_truck' ? 'cargo_trailer' : 'none', chosen.origin.x, chosen.origin.z);
    this.vehiclePhys.cargoMassKg = chosen.weightTons * 1000;
    this.vehiclePhys.cargoComHeightOffsetM = chosen.weightTons * 0.032;
    this.hud.showAlert(`📦 ${chosen.cargoName} → ${chosen.destName}`);
  }

  private handleHudAction(act: Parameters<HudRenderer['onAction']>[0]): void {
    if (act === 'contracts' || act === 'garage' || act === 'company' || act === 'farm' || act === 'graphics' || act === 'controls' || act === 'audio' || act === 'save') {
      this.modals.open(act, this.buildTelemetrySnapshot());
    } else if (act === 'camera') {
      this.cameraRig.cycleMode();
    } else if (act === 'trans') {
      const modes: TransmissionMode[] = ['auto', 'semi_auto', 'manual'];
      const next = modes[(modes.indexOf(this.vehiclePhys.powertrain.mode) + 1) % modes.length];
      this.vehiclePhys.powertrain.mode = next;
      this.hud.showAlert(`${i18n.t('hud.transmission')}: ${i18n.t(`trans.${next}`)}`, 2.5);
    } else if (act === 'implement') {
      this.toggleImplement();
    } else if (act === 'helper') {
      const enabled = this.helperAI.toggle();
      this.hud.showAlert(`🤖 Helper AI: ${enabled ? 'ON' : 'OFF'}`, 2.5);
    } else if (act === 'service') {
      this.triggerNearbyService();
    } else if (act === 'recover') {
      this.vehiclePhys.isRolledOver = false;
      this.vehiclePhys.rollAngleDeg = 0;
      this.vehiclePhys.speedMs = 0;
    } else if (act === 'tutorial_skip') {
      this.state.tutorialCompleted = true;
      this.hud.updateTutorial(this.state);
    }
  }

  private toggleImplement(): void {
    const impl = IMPLEMENT_SPECS[this.state.activeImplement];
    if (impl.id === 'none' || impl.id === 'cargo_trailer') return;
    const spec = VEHICLE_SPECS[this.state.activeVehicle];
    const compat = checkTractorHpCompatibility(spec.horsePower, impl);
    if (!compat.compatible) {
      this.hud.showAlert(`⚠️ ${compat.warning}`, 3.5);
      return;
    }
    this.implementLowered = !this.implementLowered;
    if (this.state.activeVehicle === 'harvester') {
      this.pipeOpen = this.implementLowered;
    }
  }

  private performRepair(): void {
    if (this.state.company.money < 350) return;
    this.state.company.money -= 350;
    this.vehiclePhys.health = { engine: 100, transmission: 100, suspension: 100, body: 100, tires: 100 };
    this.vehiclePhys.tires.wear = 100;
    this.vehiclePhys.powertrain.stalled = false;
    this.hud.showAlert('🔧 Vehicle repaired to 100%', 3);
  }

  private performWash(): void {
    if (this.state.company.money < 60) return;
    this.state.company.money -= 60;
    this.vehiclePhys.dirtLevel = 0;
    this.hud.showAlert('🚿 Vehicle pressure washed!', 3);
  }

  private findNearbyService(): WorldLocation | null {
    for (const s of WORLD_SERVICES) {
      if (Math.hypot(this.vehiclePhys.x - s.x, this.vehiclePhys.z - s.z) <= s.radius) {
        return s;
      }
    }
    return null;
  }

  private triggerNearbyService(): void {
    const srv = this.findNearbyService();
    if (!srv) return;
    if (srv.kind === 'gas') {
      const res = refuelTank(this.driverNeeds, 1.35);
      this.state.company.money = Math.max(0, this.state.company.money - res.cost);
      this.hud.showAlert(`⛽ +${Math.round(res.litersAdded)}L (-$${res.cost})`, 3);
    } else if (srv.kind === 'rest') {
      restDriver(this.driverNeeds);
      this.environment.timeOfDayHours = (this.environment.timeOfDayHours + 6) % 24;
      this.hud.showAlert('😴 Rested 6h — Fatigue 0%', 3);
    } else if (srv.kind === 'repair') {
      this.performRepair();
    } else if (srv.kind === 'wash') {
      this.performWash();
    }
  }

  private placeFarmBuilding(type: PlaceableBuilding['type']): void {
    const cost = BUILDING_COSTS[type];
    if (this.state.company.money < cost) return;
    this.state.company.money -= cost;
    const idx = this.state.buildings.length;
    this.state.buildings.push({
      id: `bldg_${Date.now()}_${idx}`,
      type,
      x: -228 + (idx % 4) * 16,
      z: 222 + Math.floor(idx / 4) * 14,
      level: 1,
    });
    this.worldBuilder.syncPlaceableBuildings(this.state.buildings);
  }

  private step(dt: number): void {
    this.simTimeSec += dt;

    // 1. Handle discrete hotkeys
    if (this.input.consumeActionPress('camera')) this.cameraRig.cycleMode();
    if (this.input.consumeActionPress('wipers')) this.wipersOn = !this.wipersOn;
    if (this.input.consumeActionPress('headlights')) {
      const modes: Array<'off' | 'low' | 'high' | 'fog'> = ['off', 'low', 'high', 'fog'];
      this.headlights = modes[(modes.indexOf(this.headlights) + 1) % modes.length];
    }
    if (this.input.consumeActionPress('awd')) this.vehiclePhys.powertrain.awd = !this.vehiclePhys.powertrain.awd;
    if (this.input.consumeActionPress('diffLock')) this.vehiclePhys.powertrain.diffLock = !this.vehiclePhys.powertrain.diffLock;
    if (this.input.consumeActionPress('retarder')) {
      this.vehiclePhys.brakes.retarderLevel = (this.vehiclePhys.brakes.retarderLevel + 1) % 4;
    }
    if (this.input.consumeActionPress('cruise')) {
      this.cruiseControlSpeed = this.cruiseControlSpeed === null ? Math.max(25, Math.abs(this.vehiclePhys.speedMs * 3.6)) : null;
    }
    if (this.input.consumeActionPress('implementToggle')) this.toggleImplement();
    if (this.input.consumeActionPress('interact')) this.triggerNearbyService();
    if (this.input.consumeActionPress('recover')) {
      this.vehiclePhys.isRolledOver = false;
      this.vehiclePhys.rollAngleDeg = 0;
      this.vehiclePhys.powertrain.stalled = false;
    }
    if (this.input.isActionHeld('horn')) this.audio.playHorn();
    if (this.input.isActionHeld('loaderUp')) this.loaderLift = Math.min(1, this.loaderLift + dt * 1.4);
    if (this.input.isActionHeld('loaderDown')) this.loaderLift = Math.max(-0.4, this.loaderLift - dt * 1.4);

    // 2. Sample inputs + Cruise Control + Helper AI
    const axes = this.input.sampleVehicleAxes(dt);
    let throttle = axes.throttle;
    let steer = axes.steer;
    const speedKmh = this.vehiclePhys.speedMs * 3.6;

    if (this.cruiseControlSpeed !== null && axes.brake < 0.05 && axes.throttle < 0.05) {
      throttle = speedKmh < this.cruiseControlSpeed ? 0.52 : 0;
    }

    const activeGrid = this.state.soilGrids[0];
    if (this.helperAI.enabled) {
      const ai = this.helperAI.computeSteeringTarget(
        activeGrid,
        this.state.activeImplement,
        this.vehiclePhys.x,
        this.vehiclePhys.z,
        this.vehiclePhys.headingRad,
        dt
      );
      if (ai.activeOp) {
        throttle = ai.throttle;
        steer = ai.steer;
        this.implementLowered = true;
        if (ai.wageCost > 0) {
          this.state.company.money = Math.max(0, this.state.company.money - ai.wageCost);
        }
      }
    }

    // 3. Physics step
    const spec = VEHICLE_SPECS[this.state.activeVehicle];
    const baseSurface = getBaseSurfaceAt(this.vehiclePhys.x, this.vehiclePhys.z);
    const surface = resolveEffectiveSurface(baseSurface, this.environment.weather, this.environment.season, this.vehiclePhys.y);
    const implSpec = IMPLEMENT_SPECS[this.state.activeImplement];
    const hpCheck = checkTractorHpCompatibility(spec.horsePower, implSpec);

    const outOfFuel = this.driverNeeds.fuelLiters <= 0.01;
    const { lateralG, wheelSlip } = stepVehiclePhysics(
      this.vehiclePhys,
      spec.physics,
      {
        throttle: outOfFuel ? 0 : throttle * hpCheck.speedMultiplier,
        brake: axes.brake,
        steerInput: steer,
        handbrake: axes.handbrake,
        clutch: axes.clutch,
        shiftUp: axes.shiftUp,
        shiftDown: axes.shiftDown,
        ecuMultiplier: getEcuPowerMultiplier(this.state.tuning[this.state.activeVehicle].ecuStage),
        implementDragN: this.implementLowered ? implSpec.dragForceN : 0,
      },
      surface,
      this.vehiclePhys.pitchRad,
      getTerrainHeight,
      dt
    );

    if (wheelSlip > 0.35 || lateralG > 0.65) {
      this.input.pulseHaptic(Math.min(1, lateralG), 60);
    }

    // Keep inside world bounds (-265..265) with collision rebound
    if (Math.abs(this.vehiclePhys.x) > 260 || Math.abs(this.vehiclePhys.z) > 260) {
      const impact = Math.abs(this.vehiclePhys.speedMs);
      this.vehiclePhys.x = Math.max(-258, Math.min(258, this.vehiclePhys.x));
      this.vehiclePhys.z = Math.max(-258, Math.min(258, this.vehiclePhys.z));
      this.vehiclePhys.speedMs *= -0.25;
      const dmg = applyCollisionDamage(this.vehiclePhys, impact, 'front');
      applyCargoImpactDamage(
        this.state.contracts.find((c) => c.id === this.state.activeContractId) ?? null,
        lateralG,
        dmg
      );
    }

    // Driver needs (fuel & fatigue)
    const needsCheck = stepDriverNeeds(
      this.driverNeeds,
      this.vehiclePhys.powertrain.rpm,
      spec.physics.powertrain.maxRpm,
      throttle,
      this.vehiclePhys.cargoMassKg / 1000,
      this.vehiclePhys.pitchRad,
      this.vehiclePhys.speedMs,
      dt
    );
    if (needsCheck.drowsyWarning && Math.floor(this.simTimeSec) % 15 === 0) {
      this.hud.showAlert('😴 Fatigue high! Visit a Rest Stop', 2.5);
    }

    // 4. Farming soil operations + wheel track deformation
    let cellUnder = null;
    for (const grid of this.state.soilGrids) {
      const c = grid.getCellAtWorld(this.vehiclePhys.x, this.vehiclePhys.z);
      if (c) {
        cellUnder = c;
        if (this.state.graphics.terrainDeformation !== 'static' && Math.abs(this.vehiclePhys.speedMs) > 0.5) {
          grid.stampWheelTrack(this.vehiclePhys.x, this.vehiclePhys.z, this.environment.weather);
        }
        if (this.implementLowered && implSpec.operation && Math.abs(this.vehiclePhys.speedMs) > 0.4) {
          const res = grid.applyOperation(
            this.vehiclePhys.x,
            this.vehiclePhys.z,
            implSpec.workingWidthM * 0.75,
            implSpec.operation,
            this.state.selectedCrop,
            this.environment.weather
          );
          if (res.blockedByRain) {
            this.implementLowered = false;
            this.hud.showAlert('🌧️ Rain blocks grain harvesting!', 3);
          } else if (res.harvestedUnits > 0) {
            this.state.inventory[this.state.selectedCrop] += res.harvestedUnits;
            grantXp(this.state.company, res.harvestedUnits * 3);
          }
        }
      }
    }

    this.soilSyncTimerSec += dt;
    if (this.soilSyncTimerSec >= 0.45) {
      this.soilSyncTimerSec = 0;
      this.worldBuilder.syncSoilGrids(this.state.soilGrids);
    }

    // 5. Logistics Contract Progress & YHQ Rules
    const activeCtr = this.state.contracts.find((c) => c.id === this.state.activeContractId && c.status === 'active');
    if (activeCtr) {
      activeCtr.elapsedSec += dt;
      applyCargoImpactDamage(activeCtr, lateralG, 0);
      const distToDest = Math.hypot(this.vehiclePhys.x - activeCtr.dest.x, this.vehiclePhys.z - activeCtr.dest.z);
      if (distToDest < 13 && Math.abs(this.vehiclePhys.speedMs) < 3) {
        const res = settleContractDelivery(activeCtr);
        this.state.company.money += res.payout;
        grantXp(this.state.company, res.xpEarned);
        this.vehiclePhys.cargoMassKg = 0;
        this.vehiclePhys.cargoComHeightOffsetM = 0;
        this.state.activeContractId = null;
        this.audio.playAlertBeep(true);
        this.hud.showAlert(
          `✅ Delivery Complete! +$${res.payout} (+${res.xpEarned} XP)${res.perfectBonus ? ' ★ PERFECT BONUS!' : ''}`,
          5
        );
        telemetry.track('contract_complete', { payout: res.payout, perfect: res.perfectBonus });
        void this.saveGame(SaveManager.AUTO_SLOT);
      }
    }

    const violation = this.yhq.checkViolations(
      this.vehiclePhys.x,
      this.vehiclePhys.z,
      Math.abs(speedKmh),
      this.vehiclePhys.headingRad,
      WORLD_RADARS,
      this.trafficLights,
      this.simTimeSec
    );
    if (violation) {
      this.state.violations.push(violation);
      this.state.company.money = Math.max(0, this.state.company.money - violation.fine);
      this.state.company.driverRating = Math.max(0, this.state.company.driverRating - violation.ratingPenalty);
      this.audio.playAlertBeep(false);
      this.hud.showAlert(`🚨 ${i18n.t(`yhq.${violation.type}`)} (-$${violation.fine})`, 4);
      telemetry.track('violation', { type: violation.type, fine: violation.fine });
    }

    // 6. ECS, Traffic AI, Environment, Foliage, Vehicle Visuals, Camera & Mirrors
    this.ecs.update(dt);
    const trafficInfo = this.trafficAI.step(dt, this.environment.timeOfDayHours, this.trafficLights, {
      x: this.vehiclePhys.x,
      z: this.vehiclePhys.z,
    });
    if (trafficInfo.closestApproachDist < 22 && Math.floor(this.simTimeSec * 4) % 8 === 0) {
      this.audio.playSpatialBurst(
        110,
        0.15,
        trafficInfo.closestPos,
        { x: this.vehiclePhys.x, y: this.vehiclePhys.y, z: this.vehiclePhys.z },
        trafficInfo.closestSpeed - this.vehiclePhys.speedMs
      );
    }

    const envRes = this.environment.step(
      dt,
      { x: this.vehiclePhys.x, y: this.vehiclePhys.y, z: this.vehiclePhys.z },
      1.0,
      this.state.graphics
    );
    this.state.timeOfDayHours = this.environment.timeOfDayHours;
    this.state.dayCount = this.environment.dayCount;
    this.state.season = this.environment.season;
    this.worldBuilder.updateSurfaceWetness(this.environment.wetness, this.environment.season);

    const folRes = this.foliage.update(
      dt,
      this.camera,
      this.environment.windStrength,
      this.state.graphics.drawDistance
    );

    this.vehicleVisual.root.position.set(this.vehiclePhys.x, this.vehiclePhys.y, this.vehiclePhys.z);
    this.vehicleVisual.root.rotation.y = this.vehiclePhys.headingRad;
    updateVehicleVisuals(
      this.vehicleVisual,
      this.vehiclePhys.speedMs,
      this.vehiclePhys.steerAngle,
      axes.brake > 0.1,
      this.headlights,
      this.vehiclePhys.rollAngleDeg,
      this.vehiclePhys.pitchRad,
      this.vehiclePhys.dirtLevel,
      this.state.activeImplement,
      this.implementLowered,
      this.loaderLift,
      this.pipeOpen,
      this.state.tuning[this.state.activeVehicle],
      dt
    );

    const camRes = this.cameraRig.update(
      this.vehicleVisual.root.position,
      this.vehiclePhys.headingRad,
      this.vehiclePhys.speedMs,
      this.vehiclePhys.steerAngle,
      spec.cabinEyeOffset,
      spec.workCamOffset,
      axes.lookLeft,
      axes.lookRight,
      this.state.graphics,
      dt
    );

    this.cabinRig.update(
      this.cameraRig.mode === 'cabin',
      camRes.cabinEyeWorld,
      this.vehiclePhys.headingRad,
      this.vehiclePhys.steerAngle,
      speedKmh,
      this.vehiclePhys.powertrain.rpm,
      spec.physics.powertrain.maxRpm,
      this.driverNeeds.fuelLiters / Math.max(1, this.driverNeeds.maxFuelLiters),
      this.wipersOn,
      this.environment.weather,
      dt
    );

    // 7. Audio & Render + Mirrors
    this.audio.updateTelemetryAudio(
      this.vehiclePhys.powertrain.rpm,
      spec.physics.powertrain.maxRpm,
      throttle,
      speedKmh,
      surface,
      this.environment.weather,
      this.vehiclePhys.powertrain.stalled || outOfFuel
    );

    this.cabinRig.renderMirrors(
      this.renderer,
      this.scene,
      this.vehicleVisual.root.position,
      this.vehiclePhys.headingRad,
      this.state.graphics.mirrorQuality,
      this.cameraRig.mode === 'cabin'
    );
    this.renderer.render(this.scene, this.camera);

    // 8. Telemetry & HUD Update
    const stats = telemetry.recordFrame(
      dt,
      this.renderer.info.render.calls,
      this.renderer.info.render.triangles,
      folRes.activeChunks,
      envRes.pooledParticles
    );
    const telSnapshot = this.buildTelemetrySnapshot(surface);
    this.hud.update(
      dt,
      this.state,
      telSnapshot,
      stats,
      this.cameraRig.mode,
      this.vehiclePhys.powertrain.mode,
      this.findNearbyService(),
      cellUnder,
      this.helperAI.enabled,
      this.implementLowered
    );

    // 9. Auto-Save every 5 minutes (300s)
    this.autoSaveTimerSec += dt;
    if (this.autoSaveTimerSec >= 300) {
      this.autoSaveTimerSec = 0;
      void this.saveGame(SaveManager.AUTO_SLOT);
    }
  }

  private buildTelemetrySnapshot(surfaceOverride?: VehicleTelemetry['surface']): VehicleTelemetry {
    const spec = VEHICLE_SPECS[this.state.activeVehicle];
    return {
      speedKmh: this.vehiclePhys.speedMs * 3.6,
      rpm: this.vehiclePhys.powertrain.rpm,
      maxRpm: spec.physics.powertrain.maxRpm,
      gear: this.vehiclePhys.powertrain.gear,
      clutch: this.vehiclePhys.powertrain.clutch,
      throttle: 0,
      brake: 0,
      steerAngle: this.vehiclePhys.steerAngle,
      fuel: this.driverNeeds.fuelLiters,
      maxFuel: this.driverNeeds.maxFuelLiters,
      fatigue: this.driverNeeds.fatiguePercent,
      engineTemp: 88,
      brakeTemp: this.vehiclePhys.brakes.brakeTemp,
      brakeFade: this.vehiclePhys.brakes.brakeFade,
      absActive: this.vehiclePhys.brakes.absActive,
      retarderLevel: this.vehiclePhys.brakes.retarderLevel,
      engineBrake: this.vehiclePhys.brakes.engineBrake,
      cruiseControlSpeed: this.cruiseControlSpeed,
      awd: this.vehiclePhys.powertrain.awd,
      diffLock: this.vehiclePhys.powertrain.diffLock,
      wipersOn: this.wipersOn,
      headlights: this.headlights,
      turnSignal: 'none',
      surface: surfaceOverride ?? getBaseSurfaceAt(this.vehiclePhys.x, this.vehiclePhys.z),
      tirePressure: this.vehiclePhys.tires.pressureBar,
      dirtLevel: this.vehiclePhys.dirtLevel,
      rollAngleDeg: this.vehiclePhys.rollAngleDeg,
      rolloverWarning: this.vehiclePhys.rolloverWarning,
      isRolledOver: this.vehiclePhys.isRolledOver,
      stalled: this.vehiclePhys.powertrain.stalled,
      health: { ...this.vehiclePhys.health },
      position: { x: this.vehiclePhys.x, y: this.vehiclePhys.y, z: this.vehiclePhys.z },
      headingRad: this.vehiclePhys.headingRad,
    };
  }

  private async saveGame(slotId: string): Promise<void> {
    const serializable = {
      ...this.state,
      soilGrids: this.state.soilGrids.map((g) => ({ fieldId: g.field.id, cells: g.cells })),
    };
    await this.saves.saveToSlot(slotId, serializable, {
      money: this.state.company.money,
      xp: this.state.company.xp,
      level: this.state.company.level,
      vehicle: this.state.activeVehicle,
      season: this.state.season,
      dayCount: this.state.dayCount,
    });
    telemetry.track('save', { slotId });
    this.hud.showAlert(`💾 Saved (${slotId}) AES-256`, 2.2);
  }

  private async loadGame(slotId: string): Promise<void> {
    type SerializedState = Omit<PersistentGameState, 'soilGrids'> & {
      soilGrids: Array<{ fieldId: string; cells: PersistentGameState['soilGrids'][0]['cells'] }>;
    };
    const loaded = await this.saves.loadFromSlot<SerializedState>(slotId);
    if (!loaded) return;
    const d = loaded.data;
    Object.assign(this.state, {
      ...d,
      soilGrids: this.state.soilGrids,
    });
    d.soilGrids?.forEach((savedGrid, i) => {
      if (this.state.soilGrids[i]) {
        this.state.soilGrids[i].cells.splice(0, this.state.soilGrids[i].cells.length, ...savedGrid.cells);
      }
    });
    i18n.setLanguage(this.state.language);
    this.environment.setWeather(this.state.weather);
    this.environment.setSeason(this.state.season);
    this.environment.timeOfDayHours = this.state.timeOfDayHours;
    this.environment.dayCount = this.state.dayCount;
    this.worldBuilder.syncSoilGrids(this.state.soilGrids);
    this.worldBuilder.syncPlaceableBuildings(this.state.buildings);
    this.applyGraphicsSettings();
    this.spawnActiveVehicle(this.state.activeVehicle, this.state.activeImplement, -152, -135);
    this.hud.renderStaticButtons();
    this.hud.showAlert(
      loaded.recoveredFromBackup ? `♻️ Restored from Backup (${slotId})` : `✅ Loaded (${slotId})`,
      3
    );
  }
}
