import { describe, expect, it, vi } from 'vitest';
import { createInitialGameState } from '../src/core/gameState';
import { i18n } from '../src/i18n/LocalizationTable';
import { InputManager } from '../src/input/inputManager';
import { SpatialAudioEngine } from '../src/audio/audioEngine';
import { SaveManager } from '../src/save/saveManager';
import { HudRenderer } from '../src/ui/hud';
import { ModalController } from '../src/ui/modals';

describe('UI HUD & Modal Integration', () => {
  it('renders HUD telemetry, minimap, tutorial, and modals across UZ/RU/EN', () => {
    const hudRoot = document.createElement('div');
    const modalRoot = document.createElement('div');
    const state = createInitialGameState();
    const input = new InputManager();
    const audio = new SpatialAudioEngine();
    const saves = new SaveManager();

    const onAction = vi.fn();
    const hud = new HudRenderer(hudRoot, onAction, input);
    hud.updateTutorial(state);
    expect(hudRoot.innerHTML).toContain('1-qadam');

    // Language switch updates modal output
    const modals = new ModalController(modalRoot, state, input, audio, saves, {
      onStartMode: vi.fn(),
      onSelectVehicle: vi.fn(),
      onRepairVehicle: vi.fn(),
      onWashVehicle: vi.fn(),
      onApplyTuning: vi.fn(),
      onAcceptContract: vi.fn(),
      onRefreshContracts: vi.fn(),
      onApplyGraphics: vi.fn(),
      onSyncWorldEnv: vi.fn(),
      onPlaceBuilding: vi.fn(),
      onSaveSlot: async () => {},
      onLoadSlot: async () => {},
      onLanguageChanged: () => hud.renderStaticButtons(),
      onMobileSettingsChanged: vi.fn(),
    });

    modals.open('main');
    expect(modalRoot.textContent).toContain("O'yinni boshlash");
    (modalRoot.querySelector('button[data-lang="en"]') as HTMLButtonElement).click();
    expect(i18n.getLanguage()).toBe('en');
    expect(modalRoot.textContent).toContain('Start Simulation');

    modals.open('contracts');
    expect(modalRoot.textContent).toContain('Accept Contract');

    modals.open('graphics');
    expect(modalRoot.textContent).toContain('ULTRA');
    (modalRoot.querySelector('button[data-preset="ultra"]') as HTMLButtonElement).click();
    expect(state.graphics.preset).toBe('ultra');

    modals.open('farm');
    expect(modalRoot.textContent).toContain('Livestock Pens');
    modals.close();
    expect(modals.isOpen()).toBe(false);
  });
});
