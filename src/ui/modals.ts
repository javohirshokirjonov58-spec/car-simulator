import { i18n } from '../i18n/LocalizationTable';
import { PersistentGameState } from '../core/gameState';
import { GRAPHICS_PRESETS } from '../graphics/graphicsSettings';
import { ActionName, InputManager } from '../input/inputManager';
import { SpatialAudioEngine } from '../audio/audioEngine';
import { SaveManager } from '../save/saveManager';
import { TUNING_CATALOG } from '../logistics/tuning';
import {
  buyGarage,
  GARAGE_COST,
  getCareerStage,
  HIRE_DRIVER_COST,
  hireAiDriver,
  repayBankLoan,
  takeBankLoan,
  VEHICLE_PRICES,
} from '../logistics/company';
import { BUILDING_COSTS, getSeasonalMarketPrices, MarketPrices, sellCommodity } from '../farming/farmEconomy';
import { getLivestockLabel, tendLivestockPen } from '../farming/livestock';
import { IMPLEMENT_SPECS } from '../farming/implements';
import { VEHICLE_SPECS } from '../vehicles/vehicleDefinitions';
import {
  CropType,
  GraphicsPreset,
  ImplementId,
  Language,
  PlaceableBuilding,
  SeasonType,
  VehicleId,
  VehicleTelemetry,
  WeatherType,
} from '../types';

export interface ModalActions {
  onStartMode(sandbox: boolean): void;
  onSelectVehicle(v: VehicleId, impl: ImplementId): void;
  onRepairVehicle(): void;
  onWashVehicle(): void;
  onApplyTuning(): void;
  onAcceptContract(id: string): void;
  onRefreshContracts(): void;
  onApplyGraphics(): void;
  onSyncWorldEnv(weather: WeatherType, season: SeasonType, hour: number): void;
  onPlaceBuilding(type: PlaceableBuilding['type']): void;
  onSaveSlot(slotId: string): Promise<void>;
  onLoadSlot(slotId: string): Promise<void>;
  onLanguageChanged(): void;
  onMobileSettingsChanged(): void;
}

export class ModalController {
  private currentModal: string | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly state: PersistentGameState,
    private readonly input: InputManager,
    private readonly audio: SpatialAudioEngine,
    private readonly saves: SaveManager,
    private readonly actions: ModalActions
  ) {}

  public isOpen(): boolean {
    return this.currentModal !== null;
  }

  public close(): void {
    this.currentModal = null;
    this.root.innerHTML = '';
  }

  public open(
    kind:
      | 'main'
      | 'contracts'
      | 'garage'
      | 'company'
      | 'farm'
      | 'graphics'
      | 'controls'
      | 'audio'
      | 'save',
    telemetrySnapshot?: VehicleTelemetry
  ): void {
    this.currentModal = kind;
    if (kind === 'main') this.renderMainMenu();
    else if (kind === 'contracts') this.renderContracts();
    else if (kind === 'garage') this.renderGarage(telemetrySnapshot);
    else if (kind === 'company') this.renderCompany();
    else if (kind === 'farm') this.renderFarm();
    else if (kind === 'graphics') this.renderGraphics();
    else if (kind === 'controls') this.renderControls();
    else if (kind === 'audio') this.renderAudio();
    else if (kind === 'save') this.renderSaveLoad();
  }

  private wrapModal(title: string, bodyHtml: string, closable = true): HTMLElement {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-dialog">
          <div class="modal-header">
            <h2 style="margin:0; font-size:18px;">${title}</h2>
            ${closable ? `<button class="btn" id="modal-close-btn">✕ ${i18n.t('menu.close')}</button>` : ''}
          </div>
          <div id="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
    if (closable) {
      this.root.querySelector('#modal-close-btn')?.addEventListener('click', () => this.close());
    }
    return this.root.querySelector('#modal-body')!;
  }

  private renderMainMenu(): void {
    const langBtns = (['uz', 'ru', 'en'] as Language[])
      .map(
        (l) =>
          `<button class="btn ${this.state.language === l ? 'btn-primary' : ''}" data-lang="${l}">${l.toUpperCase()}</button>`
      )
      .join('');

    const body = this.wrapModal(
      `${i18n.t('app.title')} — v1.0`,
      `
      <p style="color:#cbd5e1; margin-top:0;">${i18n.t('app.subtitle')}</p>
      <div class="field-row">
        <span>🌐 Til / Язык / Language</span>
        <div style="display:flex; gap:6px;">${langBtns}</div>
      </div>
      <div class="modal-grid" style="margin-top:14px;">
        <div class="sub-card">
          <h3 style="margin:0 0 8px 0;">🚛 ${i18n.t('menu.play')}</h3>
          <p style="font-size:12px; color:var(--muted);">Shartnomalar, YHQ radarlar, logistika kompaniyasi va ferma iqtisodiyoti bilan to‘liq karyera.</p>
          <button class="btn btn-primary" id="btn-start-career">${i18n.t('menu.play')}</button>
        </div>
        <div class="sub-card">
          <h3 style="margin:0 0 8px 0;">🌾 ${i18n.t('menu.sandbox')}</h3>
          <p style="font-size:12px; color:var(--muted);">Barcha texnikalar, cheksiz sinov, ob-havo va fasllarni erkin boshqarish.</p>
          <button class="btn btn-success" id="btn-start-sandbox">${i18n.t('menu.sandbox')}</button>
        </div>
      </div>
      <div style="margin-top:14px; font-size:12px; color:var(--muted);">
        W/A/S/D — Gaz/Tormoz/Rul | Space — Qo‘l tormozi | C — Kamera (1-shaxs Kabina / 3-shaxs / Ishchi) | T — Uzatmalar qutisi | Shift/Ctrl — Uzatma | Q/E — Oynadan qarash | J — Dvornik | L — Chiroq | B — Agregat
      </div>
    `,
      false
    );

    body.querySelectorAll('button[data-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        const lang = b.getAttribute('data-lang') as Language;
        this.state.language = lang;
        i18n.setLanguage(lang);
        this.actions.onLanguageChanged();
        this.renderMainMenu();
      });
    });

    body.querySelector('#btn-start-career')?.addEventListener('click', () => {
      this.actions.onStartMode(false);
      this.close();
    });
    body.querySelector('#btn-start-sandbox')?.addEventListener('click', () => {
      this.actions.onStartMode(true);
      this.close();
    });
  }

  private renderContracts(): void {
    const cards = this.state.contracts
      .map(
        (c) => `
      <div class="sub-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <b>${c.cargoName}</b>
          <span class="ind-chip info">${c.category.toUpperCase()}</span>
        </div>
        <div style="font-size:12px; color:#cbd5e1; margin:6px 0;">
          📍 ${c.originName} → ${c.destName}<br/>
          ⚖️ ${c.weightTons} t | 📏 ${c.distanceMeters} m | ⏱️ ${c.timeLimitSec}s<br/>
          💵 <b style="color:var(--good);">$${c.reward}</b> (+${c.xpReward} XP)
        </div>
        <button class="btn ${c.status === 'active' ? 'btn-warn' : 'btn-primary'}" data-ctr="${c.id}" ${
          c.status === 'completed' ? 'disabled' : ''
        }>
          ${c.status === 'active' ? 'Active' : c.status === 'completed' ? 'Completed' : 'Accept Contract'}
        </button>
      </div>`
      )
      .join('');

    const body = this.wrapModal(
      `📦 ${i18n.t('menu.contracts')}`,
      `
      <div style="margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:12px; color:var(--muted);">Fragile, ADR, Heavy & Perishable cargo contracts</span>
        <button class="btn" id="btn-refresh-ctr">🔄 New Contracts</button>
      </div>
      <div class="modal-grid">${cards}</div>
    `
    );

    body.querySelector('#btn-refresh-ctr')?.addEventListener('click', () => {
      this.actions.onRefreshContracts();
      this.renderContracts();
    });
    body.querySelectorAll('button[data-ctr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onAcceptContract(btn.getAttribute('data-ctr')!);
        this.close();
      });
    });
  }

  private renderGarage(tel?: VehicleTelemetry): void {
    const vId = this.state.activeVehicle;
    const t = this.state.tuning[vId];
    const spec = VEHICLE_SPECS[vId];

    const vehCards = (Object.keys(VEHICLE_SPECS) as VehicleId[])
      .map((id) => {
        const owned = this.state.sandboxMode || this.state.company.ownedVehicles.includes(id);
        const price = VEHICLE_PRICES[id];
        return `
        <div class="sub-card">
          <b>${i18n.t(`vehicle.${id}`)}</b>
          <div style="font-size:12px; color:var(--muted); margin:4px 0;">
            ${VEHICLE_SPECS[id].horsePower} HP • Tank ${VEHICLE_SPECS[id].maxFuelLiters}L
          </div>
          ${
            owned
              ? `<button class="btn ${vId === id ? 'btn-success' : 'btn-primary'}" data-sel-v="${id}">${
                  vId === id ? 'Selected' : 'Drive'
                }</button>`
              : `<button class="btn btn-warn" data-buy-v="${id}">Buy $${price.toLocaleString()}</button>`
          }
        </div>`;
      })
      .join('');

    const implOpts = spec.supportedImplements
      .map(
        (im) =>
          `<option value="${im}" ${this.state.activeImplement === im ? 'selected' : ''}>${IMPLEMENT_SPECS[im].name} (${IMPLEMENT_SPECS[im].requiredHp} HP)</option>`
      )
      .join('');

    const healthHtml = tel
      ? `<div style="font-size:12px; display:flex; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
          <span>Engine: <b>${Math.round(tel.health.engine)}%</b></span>
          <span>Trans: <b>${Math.round(tel.health.transmission)}%</b></span>
          <span>Susp: <b>${Math.round(tel.health.suspension)}%</b></span>
          <span>Body: <b>${Math.round(tel.health.body)}%</b></span>
          <span>Tires: <b>${Math.round(tel.health.tires)}%</b></span>
        </div>`
      : '';

    const body = this.wrapModal(
      `🔧 ${i18n.t('menu.garage')}`,
      `
      <div class="modal-grid">${vehCards}</div>
      <div class="sub-card" style="margin-top:12px;">
        <h3 style="margin:0 0 8px 0;">Trailer / Implement & Service</h3>
        ${healthHtml}
        <div class="field-row">
          <span>Attached Trailer / Implement</span>
          <select id="sel-impl">${implOpts}</select>
        </div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button class="btn btn-warn" id="btn-rep">🔧 Repair All ($350)</button>
          <button class="btn btn-primary" id="btn-wash">🚿 Pressure Wash ($60)</button>
        </div>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h3 style="margin:0 0 8px 0;">Modular 3D Tuning (${i18n.t(`vehicle.${vId}`)})</h3>
        <div class="field-row">
          <span>ECU Tuning Stage</span>
          <select id="tun-ecu">
            ${TUNING_CATALOG.ecuStage.map((e) => `<option value="${e.level}" ${t.ecuStage === e.level ? 'selected' : ''}>${e.label} ($${e.cost})</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <span>Fuel Tank</span>
          <select id="tun-tank">
            ${TUNING_CATALOG.tankUpgrade.map((e) => `<option value="${e.level}" ${t.tankUpgrade === e.level ? 'selected' : ''}>${e.label} ($${e.cost})</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <span>Front Bumper</span>
          <select id="tun-bumper">
            ${TUNING_CATALOG.bumper.map((e) => `<option value="${e.id}" ${t.bumper === e.id ? 'selected' : ''}>${e.label} ($${e.cost})</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <span>Wheel Rims</span>
          <select id="tun-rims">
            ${TUNING_CATALOG.rims.map((e) => `<option value="${e.id}" ${t.rims === e.id ? 'selected' : ''}>${e.label} ($${e.cost})</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <span>Roof LED Lightbar ($750)</span>
          <input type="checkbox" id="tun-aux" ${t.auxLights ? 'checked' : ''} />
        </div>
        <div class="field-row">
          <span>Vehicle Paint</span>
          <input type="color" id="tun-paint" value="${t.paintColor}" />
        </div>
        <button class="btn btn-success" id="btn-apply-tuning">Apply Tuning</button>
      </div>
    `
    );

    body.querySelectorAll('button[data-sel-v]').forEach((b) => {
      b.addEventListener('click', () => {
        const vid = b.getAttribute('data-sel-v') as VehicleId;
        const defaultImpl = VEHICLE_SPECS[vid].supportedImplements[1] ?? 'none';
        this.actions.onSelectVehicle(vid, defaultImpl);
        this.renderGarage(tel);
      });
    });

    body.querySelectorAll('button[data-buy-v]').forEach((b) => {
      b.addEventListener('click', () => {
        const vid = b.getAttribute('data-buy-v') as VehicleId;
        const price = VEHICLE_PRICES[vid];
        if (this.state.company.money >= price) {
          this.state.company.money -= price;
          this.state.company.ownedVehicles.push(vid);
          this.actions.onSelectVehicle(vid, VEHICLE_SPECS[vid].supportedImplements[1] ?? 'none');
          this.renderGarage(tel);
        }
      });
    });

    body.querySelector('#sel-impl')?.addEventListener('change', (e) => {
      const impl = (e.target as HTMLSelectElement).value as ImplementId;
      this.actions.onSelectVehicle(this.state.activeVehicle, impl);
    });

    body.querySelector('#btn-rep')?.addEventListener('click', () => {
      this.actions.onRepairVehicle();
      this.close();
    });
    body.querySelector('#btn-wash')?.addEventListener('click', () => {
      this.actions.onWashVehicle();
      this.close();
    });

    body.querySelector('#btn-apply-tuning')?.addEventListener('click', () => {
      t.ecuStage = Number((body.querySelector('#tun-ecu') as HTMLSelectElement).value) as 0 | 1 | 2;
      t.tankUpgrade = Number((body.querySelector('#tun-tank') as HTMLSelectElement).value) as 0 | 1 | 2;
      t.bumper = (body.querySelector('#tun-bumper') as HTMLSelectElement).value as 'stock' | 'heavy' | 'chrome';
      t.rims = (body.querySelector('#tun-rims') as HTMLSelectElement).value as 'steel' | 'alloy' | 'offroad';
      t.auxLights = (body.querySelector('#tun-aux') as HTMLInputElement).checked;
      t.paintColor = (body.querySelector('#tun-paint') as HTMLInputElement).value;
      this.actions.onApplyTuning();
      this.close();
    });
  }

  private renderCompany(): void {
    const c = this.state.company;
    const stage = getCareerStage(c);
    const driversHtml = c.hiredDrivers
      .map(
        (d) =>
          `<div class="field-row"><span>👨‍✈️ ${d.name} (Lvl ${d.skill})</span><span>$${Math.round(d.totalEarned)} earned</span></div>`
      )
      .join('');

    const body = this.wrapModal(
      `🏢 ${i18n.t('menu.company')}`,
      `
      <div class="modal-grid">
        <div class="sub-card">
          <b>Career Stage: ${stage.replace('_', ' ').toUpperCase()}</b>
          <div style="font-size:12px; color:#cbd5e1; margin-top:6px;">
            Balance: <b style="color:var(--good);">$${c.money.toLocaleString()}</b><br/>
            Bank Debt: <b style="color:var(--danger);">$${c.bankLoan.toLocaleString()}</b><br/>
            Garages: <b>${c.garagesOwned}</b> (Max AI Drivers: ${c.garagesOwned * 3})
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            <button class="btn btn-warn" id="btn-loan">🏦 Borrow $25,000</button>
            <button class="btn btn-success" id="btn-repay">💳 Repay $10,000</button>
          </div>
        </div>
        <div class="sub-card">
          <b>Fleet & AI Drivers</b>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin:8px 0;">
            <button class="btn btn-primary" id="btn-buy-garage">🏗️ Buy Garage ($${GARAGE_COST.toLocaleString()})</button>
            <button class="btn btn-success" id="btn-hire-drv">👨‍✈️ Hire AI Driver ($${HIRE_DRIVER_COST.toLocaleString()})</button>
          </div>
          ${driversHtml || '<div style="font-size:12px; color:var(--muted);">Buy a garage to hire passive-income AI truckers.</div>'}
        </div>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <b>Recent YHQ Violations Log</b>
        <div style="font-size:12px; color:var(--muted); margin-top:4px;">
          ${this.state.violations.slice(-5).map((v) => `• ${v.type.toUpperCase()} (-$${v.fine}) — ${v.detail}`).join('<br/>') || 'Clean driving record!'}
        </div>
      </div>
    `
    );

    body.querySelector('#btn-loan')?.addEventListener('click', () => {
      takeBankLoan(c, 25000);
      this.renderCompany();
    });
    body.querySelector('#btn-repay')?.addEventListener('click', () => {
      repayBankLoan(c, 10000);
      this.renderCompany();
    });
    body.querySelector('#btn-buy-garage')?.addEventListener('click', () => {
      buyGarage(c);
      this.renderCompany();
    });
    body.querySelector('#btn-hire-drv')?.addEventListener('click', () => {
      const names = ['Rustam', 'Alisher', 'Sardor', 'Dilshod', 'Timur'];
      hireAiDriver(c, names[c.hiredDrivers.length % names.length]);
      this.renderCompany();
    });
  }

  private renderFarm(): void {
    const prices = getSeasonalMarketPrices(this.state.season, this.state.dayCount);
    const stockItems: Array<keyof MarketPrices> = ['wheat', 'flour', 'bread', 'milk', 'cheese', 'eggs', 'wool', 'corn', 'potato'];

    const marketRows = stockItems
      .map(
        (k) => `
      <div class="field-row">
        <span>${k.toUpperCase()}: <b>${Math.floor(this.state.inventory[k])}</b> ($${prices[k]}/u)</span>
        <button class="btn btn-success" data-sell="${k}">Sell 10</button>
      </div>`
      )
      .join('');

    const penRows = this.state.livestock
      .map(
        (p, idx) => `
      <div class="field-row">
        <span>${getLivestockLabel(p.type)} (${p.count}) • H:${Math.round(p.health)}%</span>
        <button class="btn btn-primary" data-tend="${idx}">Feed/Clean</button>
      </div>`
      )
      .join('');

    const bldgBtns = (Object.keys(BUILDING_COSTS) as PlaceableBuilding['type'][])
      .map(
        (t) =>
          `<button class="btn" data-bldg="${t}">🏗️ ${t.toUpperCase()} ($${BUILDING_COSTS[t].toLocaleString()})</button>`
      )
      .join('');

    const body = this.wrapModal(
      `🌾 ${i18n.t('menu.farm')}`,
      `
      <div class="modal-grid">
        <div class="sub-card">
          <b>Crop Seeding & Environment Control</b>
          <div class="field-row">
            <span>Selected Crop</span>
            <select id="farm-crop">
              ${(['wheat', 'corn', 'cotton', 'potato', 'sunflower'] as CropType[]).map((c) => `<option value="${c}" ${this.state.selectedCrop === c ? 'selected' : ''}>${c.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Season</span>
            <select id="farm-season">
              ${(['spring', 'summer', 'autumn', 'winter'] as SeasonType[]).map((s) => `<option value="${s}" ${this.state.season === s ? 'selected' : ''}>${i18n.t(`season.${s}`)}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Weather</span>
            <select id="farm-weather">
              ${(['clear', 'rain', 'fog', 'snow', 'storm'] as WeatherType[]).map((w) => `<option value="${w}" ${this.state.weather === w ? 'selected' : ''}>${i18n.t(`weather.${w}`)}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Time of Day (${Math.floor(this.state.timeOfDayHours)}:00)</span>
            <input type="range" id="farm-hour" min="0" max="23" step="0.5" value="${this.state.timeOfDayHours}" />
          </div>
        </div>
        <div class="sub-card">
          <b>Livestock Pens</b>
          ${penRows}
        </div>
        <div class="sub-card">
          <b>Silo & Dynamic Seasonal Market</b>
          ${marketRows}
        </div>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <b>Placeable Buildings & Production Chains (Wheat→Mill→Bakery, Milk→Cheese)</b>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">${bldgBtns}</div>
      </div>
    `
    );

    body.querySelector('#farm-crop')?.addEventListener('change', (e) => {
      this.state.selectedCrop = (e.target as HTMLSelectElement).value as CropType;
    });
    const syncEnv = () => {
      const w = (body.querySelector('#farm-weather') as HTMLSelectElement).value as WeatherType;
      const s = (body.querySelector('#farm-season') as HTMLSelectElement).value as SeasonType;
      const h = Number((body.querySelector('#farm-hour') as HTMLInputElement).value);
      this.actions.onSyncWorldEnv(w, s, h);
    };
    body.querySelector('#farm-weather')?.addEventListener('change', syncEnv);
    body.querySelector('#farm-season')?.addEventListener('change', syncEnv);
    body.querySelector('#farm-hour')?.addEventListener('input', syncEnv);

    body.querySelectorAll('button[data-tend]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.getAttribute('data-tend'));
        const cost = tendLivestockPen(this.state.livestock[idx]);
        this.state.company.money = Math.max(0, this.state.company.money - cost);
        this.renderFarm();
      });
    });

    body.querySelectorAll('button[data-sell]').forEach((b) => {
      b.addEventListener('click', () => {
        const item = b.getAttribute('data-sell') as keyof MarketPrices;
        const earned = sellCommodity(this.state.inventory, item, prices, 10);
        this.state.company.money += earned;
        this.renderFarm();
      });
    });

    body.querySelectorAll('button[data-bldg]').forEach((b) => {
      b.addEventListener('click', () => {
        this.actions.onPlaceBuilding(b.getAttribute('data-bldg') as PlaceableBuilding['type']);
        this.renderFarm();
      });
    });
  }

  private renderGraphics(): void {
    const g = this.state.graphics;
    const presetBtns = (['low', 'medium', 'high', 'ultra'] as GraphicsPreset[])
      .map(
        (p) =>
          `<button class="btn ${g.preset === p ? 'btn-primary' : ''}" data-preset="${p}">${p.toUpperCase()}</button>`
      )
      .join('');

    const body = this.wrapModal(
      `🖥️ ${i18n.t('menu.graphics')}`,
      `
      <div class="field-row">
        <span>Graphics Preset (Low / Medium / High / Ultra)</span>
        <div style="display:flex; gap:6px;">${presetBtns}</div>
      </div>
      <div class="modal-grid">
        <div class="sub-card">
          <div class="field-row">
            <span>Upscaling</span>
            <select id="gfx-up">
              ${['off', 'dlss', 'fsr3', 'xess'].map((u) => `<option value="${u}" ${g.upscaling === u ? 'selected' : ''}>${u.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>FPS Cap</span>
            <select id="gfx-fps">
              ${[30, 60, 90, 120, 0].map((f) => `<option value="${f}" ${g.fpsCap === f ? 'selected' : ''}>${f === 0 ? 'Unlimited' : f + ' FPS'}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>V-Sync</span>
            <input type="checkbox" id="gfx-vsync" ${g.vsync ? 'checked' : ''} />
          </div>
          <div class="field-row">
            <span>Render Scale (${Math.round(g.renderScale * 100)}%)</span>
            <input type="range" id="gfx-scale" min="0.5" max="1.5" step="0.1" value="${g.renderScale}" />
          </div>
        </div>
        <div class="sub-card">
          <div class="field-row">
            <span>Cabin Mirror Quality</span>
            <select id="gfx-mirror">
              ${['off', 'low', 'medium', 'high'].map((m) => `<option value="${m}" ${g.mirrorQuality === m ? 'selected' : ''}>${m.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Terrain Deformation</span>
            <select id="gfx-deform">
              ${['static', 'medium', 'high'].map((m) => `<option value="${m}" ${g.terrainDeformation === m ? 'selected' : ''}>${m.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Motion Blur</span>
            <select id="gfx-blur">
              ${['off', 'low', 'high'].map((m) => `<option value="${m}" ${g.motionBlur === m ? 'selected' : ''}>${m.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <span>Camera FOV (${g.fov}°)</span>
            <input type="range" id="gfx-fov" min="60" max="110" step="2" value="${g.fov}" />
          </div>
          <div class="field-row">
            <span>Camera Shake (${Math.round(g.cameraShake * 100)}%)</span>
            <input type="range" id="gfx-shake" min="0" max="1" step="0.1" value="${g.cameraShake}" />
          </div>
        </div>
      </div>
      <div style="margin-top:12px;">
        <button class="btn btn-success" id="btn-apply-gfx">Apply Graphics Settings</button>
      </div>
    `
    );

    body.querySelectorAll('button[data-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = b.getAttribute('data-preset') as GraphicsPreset;
        this.state.graphics = { ...GRAPHICS_PRESETS[p] };
        this.actions.onApplyGraphics();
        this.renderGraphics();
      });
    });

    body.querySelector('#btn-apply-gfx')?.addEventListener('click', () => {
      g.upscaling = (body.querySelector('#gfx-up') as HTMLSelectElement).value as PersistentGameState['graphics']['upscaling'];
      g.fpsCap = Number((body.querySelector('#gfx-fps') as HTMLSelectElement).value) as PersistentGameState['graphics']['fpsCap'];
      g.vsync = (body.querySelector('#gfx-vsync') as HTMLInputElement).checked;
      g.renderScale = Number((body.querySelector('#gfx-scale') as HTMLInputElement).value);
      g.mirrorQuality = (body.querySelector('#gfx-mirror') as HTMLSelectElement).value as PersistentGameState['graphics']['mirrorQuality'];
      g.terrainDeformation = (body.querySelector('#gfx-deform') as HTMLSelectElement).value as PersistentGameState['graphics']['terrainDeformation'];
      g.motionBlur = (body.querySelector('#gfx-blur') as HTMLSelectElement).value as PersistentGameState['graphics']['motionBlur'];
      g.fov = Number((body.querySelector('#gfx-fov') as HTMLInputElement).value);
      g.cameraShake = Number((body.querySelector('#gfx-shake') as HTMLInputElement).value);
      this.actions.onApplyGraphics();
      this.close();
    });
  }

  private renderControls(): void {
    const inp = this.input.getSettings();
    const keyRows = (['throttle', 'brake', 'steerLeft', 'steerRight', 'handbrake', 'clutch', 'camera', 'implementToggle'] as ActionName[])
      .map((act) => {
        const bind = inp.bindings[act];
        return `
        <div class="field-row">
          <span>${act}</span>
          <button class="btn" data-rebind="${act}">${bind.primary} / ${bind.secondary} (${bind.mode})</button>
        </div>`;
      })
      .join('');

    const body = this.wrapModal(
      `🎮 ${i18n.t('menu.controls')}`,
      `
      <div class="modal-grid">
        <div class="sub-card">
          <div class="field-row">
            <span>Input Curve</span>
            <select id="inp-curve">
              <option value="linear" ${inp.curve === 'linear' ? 'selected' : ''}>Linear</option>
              <option value="exponential" ${inp.curve === 'exponential' ? 'selected' : ''}>Exponential</option>
            </select>
          </div>
          <div class="field-row">
            <span>Deadzone (${Math.round(inp.deadzone * 100)}%)</span>
            <input type="range" id="inp-dz" min="0" max="0.2" step="0.01" value="${inp.deadzone}" />
          </div>
          <div class="field-row">
            <span>Centering Speed (${inp.centeringSpeed})</span>
            <input type="range" id="inp-ctr" min="1" max="10" step="0.5" value="${inp.centeringSpeed}" />
          </div>
          <div class="field-row">
            <span>Mobile Mode</span>
            <select id="inp-mob">
              <option value="buttons" ${inp.mobileMode === 'buttons' ? 'selected' : ''}>Touch Buttons</option>
              <option value="wheel" ${inp.mobileMode === 'wheel' ? 'selected' : ''}>Virtual Wheel</option>
              <option value="gyro" ${inp.mobileMode === 'gyro' ? 'selected' : ''}>Gyroscope Tilt</option>
            </select>
          </div>
          <div class="field-row">
            <span>Mobile HUD Opacity (${Math.round(inp.mobileOpacity * 100)}%)</span>
            <input type="range" id="inp-op" min="0.2" max="1" step="0.05" value="${inp.mobileOpacity}" />
          </div>
          <div class="field-row">
            <span>Show On-Screen Touch Pad</span>
            <button class="btn" id="btn-toggle-touch">Toggle Touch UI</button>
          </div>
        </div>
        <div class="sub-card">
          <b>Key Remapping (Click to rebind next key)</b>
          ${keyRows}
        </div>
      </div>
    `
    );

    const saveInputs = () => {
      this.input.updateSettings({
        curve: (body.querySelector('#inp-curve') as HTMLSelectElement).value as 'linear' | 'exponential',
        deadzone: Number((body.querySelector('#inp-dz') as HTMLInputElement).value),
        centeringSpeed: Number((body.querySelector('#inp-ctr') as HTMLInputElement).value),
        mobileMode: (body.querySelector('#inp-mob') as HTMLSelectElement).value as 'buttons' | 'wheel' | 'gyro',
        mobileOpacity: Number((body.querySelector('#inp-op') as HTMLInputElement).value),
      });
      this.actions.onMobileSettingsChanged();
    };
    body.querySelectorAll('select, input').forEach((el) => el.addEventListener('change', saveInputs));

    body.querySelector('#btn-toggle-touch')?.addEventListener('click', () => {
      this.actions.onMobileSettingsChanged();
    });

    body.querySelectorAll('button[data-rebind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-rebind') as ActionName;
        btn.textContent = 'Press any key...';
        const handler = (e: KeyboardEvent) => {
          e.preventDefault();
          this.input.rebindAction(act, 'primary', e.code);
          window.removeEventListener('keydown', handler, true);
          this.renderControls();
        };
        window.addEventListener('keydown', handler, true);
      });
    });
  }

  private renderAudio(): void {
    const a = this.audio.getSettings();
    const body = this.wrapModal(
      `🔊 ${i18n.t('menu.audio')}`,
      `
      <div class="sub-card">
        <div class="field-row"><span>Master Volume</span><input type="range" id="aud-m" min="0" max="1" step="0.05" value="${a.master}" /></div>
        <div class="field-row"><span>Music Volume</span><input type="range" id="aud-mu" min="0" max="1" step="0.05" value="${a.music}" /></div>
        <div class="field-row"><span>SFX & Engine Volume</span><input type="range" id="aud-sfx" min="0" max="1" step="0.05" value="${a.sfx}" /></div>
        <div class="field-row"><span>Voice / Alerts Volume</span><input type="range" id="aud-v" min="0" max="1" step="0.05" value="${a.voice}" /></div>
        <div class="field-row"><span>3D Spatial HRTF Audio</span><input type="checkbox" id="aud-sp" ${a.spatialEnabled ? 'checked' : ''} /></div>
      </div>
    `
    );

    const sync = () => {
      this.audio.applySettings({
        master: Number((body.querySelector('#aud-m') as HTMLInputElement).value),
        music: Number((body.querySelector('#aud-mu') as HTMLInputElement).value),
        sfx: Number((body.querySelector('#aud-sfx') as HTMLInputElement).value),
        voice: Number((body.querySelector('#aud-v') as HTMLInputElement).value),
        spatialEnabled: (body.querySelector('#aud-sp') as HTMLInputElement).checked,
      });
    };
    body.querySelectorAll('input').forEach((i) => i.addEventListener('input', sync));
  }

  private renderSaveLoad(): void {
    const slots = this.saves.listSlots();
    const allIds = [SaveManager.AUTO_SLOT, ...SaveManager.MANUAL_SLOTS];
    const rows = allIds
      .map((id) => {
        const meta = slots.find((s) => s.slotId === id);
        return `
        <div class="sub-card">
          <b>${id === 'autosave' ? '⚡ Auto-Save (5 min)' : `💾 ${id.toUpperCase()}`}</b>
          <div style="font-size:12px; color:var(--muted); margin:6px 0;">
            ${
              meta
                ? `$${meta.money.toLocaleString()} • Lvl ${meta.level} • ${meta.vehicle} • ${meta.encrypted ? 'AES-256 🔒' : 'Encoded'}<br/>${new Date(meta.savedAt).toLocaleString()}`
                : 'Empty slot'
            }
          </div>
          <div style="display:flex; gap:8px;">
            ${id !== 'autosave' ? `<button class="btn btn-primary" data-save="${id}">Save</button>` : ''}
            ${meta ? `<button class="btn btn-success" data-load="${id}">Load</button>` : ''}
          </div>
        </div>`;
      })
      .join('');

    const body = this.wrapModal(
      `💾 ${i18n.t('menu.save')} (AES-256 + Backup)`,
      `<div class="modal-grid">${rows}</div>`
    );

    body.querySelectorAll('button[data-save]').forEach((b) => {
      b.addEventListener('click', async () => {
        await this.actions.onSaveSlot(b.getAttribute('data-save')!);
        this.renderSaveLoad();
      });
    });
    body.querySelectorAll('button[data-load]').forEach((b) => {
      b.addEventListener('click', async () => {
        await this.actions.onLoadSlot(b.getAttribute('data-load')!);
        this.close();
      });
    });
  }
}
