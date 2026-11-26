import { i18n } from '../i18n/LocalizationTable';
import { PersistentGameState } from '../core/gameState';
import { InputManager } from '../input/inputManager';
import { WORLD_DEPOTS } from '../logistics/contracts';
import { WORLD_RADARS } from '../logistics/trafficRules';
import { FARM_FIELDS } from '../farming/soilGrid';
import { WORLD_ROADS, WORLD_SERVICES, WorldLocation } from '../world/terrain';
import {
  CameraMode,
  PerformanceStats,
  SoilCell,
  VehicleTelemetry,
} from '../types';

export type HudActionCallback = (
  action:
    | 'contracts'
    | 'garage'
    | 'company'
    | 'farm'
    | 'graphics'
    | 'controls'
    | 'audio'
    | 'save'
    | 'camera'
    | 'trans'
    | 'helper'
    | 'implement'
    | 'service'
    | 'recover'
    | 'tutorial_next'
    | 'tutorial_skip'
) => void;

export class HudRenderer {
  private topLeftCard: HTMLDivElement;
  private topRightCard: HTMLDivElement;
  private bottomLeftCard: HTMLDivElement;
  private bottomRightCard: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private alertEl: HTMLDivElement;
  private serviceEl: HTMLDivElement;
  private tutorialEl: HTMLDivElement;
  private mobileEl: HTMLDivElement;
  private alertTimer = 0;
  private tutorialStep = 0;
  private showMobilePad = false;

  constructor(
    root: HTMLElement,
    private readonly onAction: HudActionCallback,
    private readonly input: InputManager
  ) {
    root.innerHTML = '';

    const topRow = document.createElement('div');
    topRow.className = 'hud-top-row';
    this.topLeftCard = document.createElement('div');
    this.topLeftCard.className = 'glass-card hud-interactive';
    this.topRightCard = document.createElement('div');
    this.topRightCard.className = 'glass-card hud-interactive';
    topRow.append(this.topLeftCard, this.topRightCard);

    const bottomRow = document.createElement('div');
    bottomRow.className = 'hud-bottom-row';
    this.bottomLeftCard = document.createElement('div');
    this.bottomLeftCard.className = 'glass-card minimap-wrap';
    this.bottomRightCard = document.createElement('div');
    this.bottomRightCard.className = 'glass-card cluster-panel';

    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.id = 'minimap-canvas';
    this.minimapCanvas.width = 176;
    this.minimapCanvas.height = 176;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.bottomLeftCard.appendChild(this.minimapCanvas);

    bottomRow.append(this.bottomLeftCard, this.bottomRightCard);

    this.alertEl = document.createElement('div');
    this.alertEl.className = 'alert-banner';

    this.serviceEl = document.createElement('div');
    this.serviceEl.className = 'service-prompt';

    this.tutorialEl = document.createElement('div');
    this.tutorialEl.className = 'glass-card tutorial-card';

    this.mobileEl = document.createElement('div');
    this.mobileEl.className = 'mobile-controls';

    root.append(topRow, this.alertEl, this.tutorialEl, this.serviceEl, this.mobileEl, bottomRow);

    this.showMobilePad = typeof window !== 'undefined' && (window.innerWidth < 860 || 'ontouchstart' in window);
    this.renderStaticButtons();
    this.renderMobileControls();
  }

  public setMobileControlsVisible(v: boolean): void {
    this.showMobilePad = v;
    this.renderMobileControls();
  }

  public renderStaticButtons(): void {
    this.topRightCard.innerHTML = `
      <div class="top-nav-bar">
        <button class="btn btn-primary" data-act="contracts">📦 ${i18n.t('menu.contracts')}</button>
        <button class="btn" data-act="garage">🔧 ${i18n.t('menu.garage')}</button>
        <button class="btn" data-act="company">🏢 ${i18n.t('menu.company')}</button>
        <button class="btn btn-success" data-act="farm">🌾 ${i18n.t('menu.farm')}</button>
        <button class="btn" data-act="camera">🎥 [C]</button>
        <button class="btn" data-act="trans">⚙️ [T]</button>
        <button class="btn" data-act="graphics">🖥️ ${i18n.t('menu.graphics')}</button>
        <button class="btn" data-act="controls">🎮 ${i18n.t('menu.controls')}</button>
        <button class="btn" data-act="audio">🔊 ${i18n.t('menu.audio')}</button>
        <button class="btn" data-act="save">💾 ${i18n.t('menu.save')}</button>
      </div>
      <div id="perf-telemetry-line" class="telemetry-pill" style="margin-top:6px;"></div>
    `;

    this.topRightCard.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-act') as Parameters<HudActionCallback>[0];
        this.onAction(act);
      });
    });
  }

  private renderMobileControls(): void {
    if (!this.showMobilePad) {
      this.mobileEl.style.display = 'none';
      return;
    }
    const cfg = this.input.getSettings();
    this.mobileEl.style.display = 'flex';
    this.mobileEl.style.opacity = String(cfg.mobileOpacity);
    this.mobileEl.style.transform = `scale(${cfg.mobileScale})`;
    this.mobileEl.innerHTML = `
      <div class="touch-cluster">
        <button class="touch-btn" id="m-left">◀</button>
        <button class="touch-btn" id="m-right">▶</button>
      </div>
      <div class="touch-cluster">
        <button class="touch-btn" id="m-impl">⚙</button>
        <button class="touch-btn" id="m-brake" style="border-color:#ef4444;">BRK</button>
        <button class="touch-btn" id="m-gas" style="border-color:#22c55e;">GAS</button>
      </div>
    `;

    const bindHold = (id: string, onDown: () => void, onUp: () => void) => {
      const el = this.mobileEl.querySelector(`#${id}`);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        onDown();
      });
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointerleave', onUp);
      el.addEventListener('pointercancel', onUp);
    };

    bindHold('m-left', () => (this.input.mobileSteer = -1), () => (this.input.mobileSteer = 0));
    bindHold('m-right', () => (this.input.mobileSteer = 1), () => (this.input.mobileSteer = 0));
    bindHold('m-gas', () => (this.input.mobileThrottle = 1), () => (this.input.mobileThrottle = 0));
    bindHold('m-brake', () => (this.input.mobileBrake = 1), () => (this.input.mobileBrake = 0));
    this.mobileEl.querySelector('#m-impl')?.addEventListener('click', () => this.onAction('implement'));
  }

  public showAlert(message: string, durationSec = 4): void {
    this.alertEl.textContent = message;
    this.alertEl.classList.add('visible');
    this.alertTimer = durationSec;
  }

  public updateTutorial(state: PersistentGameState): void {
    if (state.tutorialCompleted) {
      this.tutorialEl.style.display = 'none';
      return;
    }
    this.tutorialEl.style.display = 'block';
    const stepIdx = (this.tutorialStep % 3) + 1;
    const isLast = stepIdx === 3;
    this.tutorialEl.innerHTML = `
      <div style="font-weight:700; color:var(--accent); margin-bottom:4px;">${i18n.t(`tutorial.step${stepIdx}.title`)}</div>
      <div style="font-size:12px; color:#cbd5e1; line-height:1.45; margin-bottom:10px;">${i18n.t(`tutorial.step${stepIdx}.desc`)}</div>
      <div style="display:flex; justify-content:space-between; gap:8px;">
        <button class="btn" id="tut-skip">${i18n.t('tutorial.skip')}</button>
        <button class="btn btn-primary" id="tut-next">${isLast ? i18n.t('tutorial.finish') : i18n.t('tutorial.next')}</button>
      </div>
    `;
    this.tutorialEl.querySelector('#tut-skip')?.addEventListener('click', () => this.onAction('tutorial_skip'));
    this.tutorialEl.querySelector('#tut-next')?.addEventListener('click', () => {
      if (isLast) {
        this.onAction('tutorial_skip');
      } else {
        this.tutorialStep++;
        this.updateTutorial(state);
      }
    });
  }

  public update(
    dt: number,
    state: PersistentGameState,
    tel: VehicleTelemetry,
    stats: PerformanceStats,
    cameraMode: CameraMode,
    transMode: string,
    nearbyService: WorldLocation | null,
    soilCellUnderVehicle: SoilCell | null,
    helperAiActive: boolean,
    implementActive: boolean
  ): void {
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertEl.classList.remove('visible');
    }

    // Performance Telemetry Strip
    const perfLine = this.topRightCard.querySelector('#perf-telemetry-line');
    if (perfLine) {
      const fpsClass = stats.fps >= 58 ? 'stat-good' : stats.fps >= 30 ? 'stat-warn' : 'stat-danger';
      perfLine.innerHTML = `
        <span class="${fpsClass}">${stats.fps} FPS</span>
        <span>${stats.frameTimeMs} ms</span>
        <span>Draws: ${stats.drawCalls}</span>
        <span>Tris: ${(stats.triangles / 1000).toFixed(1)}k</span>
        <span>RAM: ${stats.memoryMb} MB</span>
        <span>Chunks: ${stats.activeChunks}</span>
        <span>Pool: ${stats.pooledActive}</span>
      `;
    }

    // Top-Left Summary & Active Contract / Farm Status
    const contract = state.contracts.find((c) => c.id === state.activeContractId && c.status === 'active');
    const hh = Math.floor(state.timeOfDayHours).toString().padStart(2, '0');
    const mm = Math.floor((state.timeOfDayHours % 1) * 60).toString().padStart(2, '0');
    const contractHtml = contract
      ? `<div style="margin-top:6px; padding-top:6px; border-top:1px solid var(--border); font-size:12px;">
          <b style="color:var(--good);">📦 ${contract.cargoName}</b> (${contract.category.toUpperCase()} • ${contract.weightTons}t)<br/>
          <span>${contract.originName} → ${contract.destName}</span><br/>
          <span>Integrity: <b>${Math.round(contract.cargoIntegrity)}%</b> | Left: <b>${Math.max(0, Math.round(contract.timeLimitSec - contract.elapsedSec))}s</b> | $${contract.reward}</span>
        </div>`
      : `<div style="margin-top:6px; font-size:11px; color:var(--muted);">${i18n.t('hud.no_contract')}</div>`;

    const soilHtml = soilCellUnderVehicle
      ? `<div style="margin-top:6px; font-size:11px; color:#a7f3d0;">
          🌱 Soil: <b>${soilCellUnderVehicle.state}</b> | Crop: <b>${soilCellUnderVehicle.crop ?? '-'}</b> (${soilCellUnderVehicle.stage ?? '-'}) | N:${Math.round(soilCellUnderVehicle.nitrogen)}% H₂O:${Math.round(soilCellUnderVehicle.moisture)}% pH:${soilCellUnderVehicle.ph.toFixed(1)}
        </div>`
      : '';

    this.topLeftCard.innerHTML = `
      <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; font-size:12px;">
        <span>💰 <b style="color:var(--good);">$${state.company.money.toLocaleString()}</b></span>
        <span>⭐ ${i18n.t('hud.level')} <b>${state.company.level}</b> (${state.company.xp} XP)</span>
        <span>🛡️ ${i18n.t('hud.rating')}: <b>${state.company.driverRating}%</b></span>
        <span>🕒 <b>${hh}:${mm}</b> (Day ${state.dayCount})</span>
        <span>🍂 ${i18n.t(`season.${state.season}`)} • ${i18n.t(`weather.${state.weather}`)}</span>
      </div>
      <div style="font-size:11px; color:#cbd5e1; margin-top:4px;">
        🚛 <b>${i18n.t(`vehicle.${state.activeVehicle}`)}</b> • ${i18n.t('hud.camera')}: <b>${i18n.t(`camera.${cameraMode}`)}</b> • ${i18n.t('hud.surface')}: <b>${i18n.t(`surface.${tel.surface}`)}</b>
      </div>
      ${contractHtml}
      ${soilHtml}
    `;

    // Bottom-Right Gauge Cluster
    const fuelPct = Math.round((tel.fuel / Math.max(1, tel.maxFuel)) * 100);
    const gearText = tel.gear === -1 ? 'R' : tel.gear === 0 ? 'N' : String(tel.gear);
    const avgHealth = Math.round(
      (tel.health.engine + tel.health.transmission + tel.health.suspension + tel.health.body + tel.health.tires) / 5
    );

    this.bottomRightCard.innerHTML = `
      <div>
        <div class="speed-readout">${Math.round(Math.abs(tel.speedKmh))}</div>
        <div style="font-size:10px; color:var(--muted);">KM/H • ${Math.round(tel.rpm)} RPM</div>
        <div class="indicators-grid">
          <span class="ind-chip ${tel.absActive ? 'on' : ''}">ABS</span>
          <span class="ind-chip ${tel.awd ? 'info' : ''}">4WD</span>
          <span class="ind-chip ${tel.diffLock ? 'on' : ''}">DIFF</span>
          <span class="ind-chip ${tel.retarderLevel > 0 ? 'info' : ''}">RET:${tel.retarderLevel}</span>
          <span class="ind-chip ${tel.cruiseControlSpeed ? 'info' : ''}">CC</span>
          <span class="ind-chip ${tel.wipersOn ? 'info' : ''}">WIP</span>
          <span class="ind-chip ${tel.headlights !== 'off' ? 'on' : ''}">${tel.headlights.toUpperCase()}</span>
          <span class="ind-chip ${tel.brakeFade > 0.15 ? 'danger' : ''}">BRK:${Math.round(tel.brakeTemp)}°</span>
          <span class="ind-chip ${tel.rolloverWarning ? 'danger' : ''}">ROLL:${Math.round(Math.abs(tel.rollAngleDeg))}°</span>
          <span class="ind-chip ${implementActive ? 'info' : ''}">PTO</span>
          <span class="ind-chip ${helperAiActive ? 'on' : ''}">AI</span>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px; align-items:flex-end;">
        <div style="display:flex; gap:6px; align-items:center;">
          <span style="font-size:10px; color:var(--muted);">${i18n.t(`trans.${transMode}`)}</span>
          <div class="gear-badge">${gearText}</div>
        </div>
        <div style="font-size:11px;">⛽ ${i18n.t('hud.fuel')} (${fuelPct}%)
          <div class="bar-track"><div class="bar-fill" style="width:${fuelPct}%; background:${fuelPct < 20 ? 'var(--danger)' : 'var(--good)'};"></div></div>
        </div>
        <div style="font-size:11px;">😴 ${i18n.t('hud.fatigue')} (${Math.round(tel.fatigue)}%)
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round(tel.fatigue)}%; background:${tel.fatigue > 75 ? 'var(--danger)' : 'var(--accent)'};"></div></div>
        </div>
        <div style="font-size:11px;">🔩 Health (${avgHealth}%) • Dirt ${Math.round(tel.dirtLevel * 100)}%</div>
      </div>
    `;

    // Contextual Service / Recover Prompt
    if (tel.isRolledOver) {
      this.serviceEl.innerHTML = `<button class="btn btn-danger" id="btn-recover">🔄 ${i18n.t('hud.rollover_warn')} — Recover [Backspace]</button>`;
      this.serviceEl.querySelector('#btn-recover')?.addEventListener('click', () => this.onAction('recover'));
    } else if (nearbyService) {
      const label =
        nearbyService.kind === 'gas'
          ? i18n.t('action.refuel')
          : nearbyService.kind === 'rest'
          ? i18n.t('action.rest')
          : nearbyService.kind === 'repair'
          ? i18n.t('action.repair')
          : i18n.t('action.wash');
      this.serviceEl.innerHTML = `<button class="btn btn-warn" id="btn-srv">⚡ [F] ${label}</button>`;
      this.serviceEl.querySelector('#btn-srv')?.addEventListener('click', () => this.onAction('service'));
    } else if (state.activeVehicle === 'tractor' || state.activeVehicle === 'harvester') {
      this.serviceEl.innerHTML = `
        <div style="display:flex; gap:8px;">
          <button class="btn btn-primary" id="btn-impl">⚙️ [B] ${implementActive ? 'Raise/Stop' : 'Engage'} (${state.activeImplement})</button>
          <button class="btn" id="btn-helper">🤖 ${i18n.t('action.helper_ai')}: ${helperAiActive ? 'ON' : 'OFF'}</button>
        </div>`;
      this.serviceEl.querySelector('#btn-impl')?.addEventListener('click', () => this.onAction('implement'));
      this.serviceEl.querySelector('#btn-helper')?.addEventListener('click', () => this.onAction('helper'));
    } else {
      this.serviceEl.innerHTML = '';
    }

    this.drawMinimap(state, tel);
  }

  private drawMinimap(state: PersistentGameState, tel: VehicleTelemetry): void {
    const ctx = this.minimapCtx;
    const size = 176;
    const scale = size / 540;
    const toMap = (v: number) => (v + 270) * scale;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    // Farm fields
    ctx.fillStyle = 'rgba(132, 204, 22, 0.25)';
    for (const f of FARM_FIELDS) {
      ctx.fillRect(toMap(f.originX), toMap(f.originZ), f.cols * f.cellSize * scale, f.rows * f.cellSize * scale);
    }

    // Roads
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    for (const r of WORLD_ROADS) {
      ctx.beginPath();
      ctx.moveTo(toMap(r.x1), toMap(r.z1));
      ctx.lineTo(toMap(r.x2), toMap(r.z2));
      ctx.stroke();
    }

    // Radars (red dots)
    ctx.fillStyle = '#ef4444';
    for (const rad of WORLD_RADARS) {
      ctx.beginPath();
      ctx.arc(toMap(rad.x), toMap(rad.z), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Service stations (amber)
    ctx.fillStyle = '#f59e0b';
    for (const s of WORLD_SERVICES) {
      ctx.fillRect(toMap(s.x) - 2, toMap(s.z) - 2, 4, 4);
    }

    // Depots (green)
    ctx.fillStyle = '#22c55e';
    for (const d of WORLD_DEPOTS) {
      ctx.beginPath();
      ctx.arc(toMap(d.x), toMap(d.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active contract destination marker
    const contract = state.contracts.find((c) => c.id === state.activeContractId && c.status === 'active');
    if (contract) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toMap(tel.position.x), toMap(tel.position.z));
      ctx.lineTo(toMap(contract.dest.x), toMap(contract.dest.z));
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(toMap(contract.dest.x), toMap(contract.dest.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player arrow
    const px = toMap(tel.position.x);
    const pz = toMap(tel.position.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-tel.headingRad);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
