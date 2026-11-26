import { BindType, InputCurveType, InputSettings } from '../types';

export type ActionName =
  | 'throttle'
  | 'brake'
  | 'steerLeft'
  | 'steerRight'
  | 'handbrake'
  | 'clutch'
  | 'shiftUp'
  | 'shiftDown'
  | 'camera'
  | 'lookLeft'
  | 'lookRight'
  | 'wipers'
  | 'headlights'
  | 'horn'
  | 'awd'
  | 'diffLock'
  | 'retarder'
  | 'cruise'
  | 'implementToggle'
  | 'implementLift'
  | 'loaderUp'
  | 'loaderDown'
  | 'interact'
  | 'recover';

export const DEFAULT_INPUT_SETTINGS: InputSettings = {
  curve: 'exponential',
  deadzone: 0.05,
  centeringSpeed: 5.5,
  steeringSensitivity: 1.0,
  mobileMode: 'buttons',
  mobileOpacity: 0.78,
  mobileScale: 1.0,
  ffbStrength: 0.7,
  bindings: {
    throttle: { primary: 'KeyW', secondary: 'ArrowUp', mode: 'hold' },
    brake: { primary: 'KeyS', secondary: 'ArrowDown', mode: 'hold' },
    steerLeft: { primary: 'KeyA', secondary: 'ArrowLeft', mode: 'hold' },
    steerRight: { primary: 'KeyD', secondary: 'ArrowRight', mode: 'hold' },
    handbrake: { primary: 'Space', secondary: 'KeyP', mode: 'hold' },
    clutch: { primary: 'KeyZ', secondary: 'KeyX', mode: 'hold' },
    shiftUp: { primary: 'ShiftLeft', secondary: 'Period', mode: 'press' },
    shiftDown: { primary: 'ControlLeft', secondary: 'Comma', mode: 'press' },
    camera: { primary: 'KeyC', secondary: 'KeyV', mode: 'press' },
    lookLeft: { primary: 'KeyQ', secondary: 'Numpad4', mode: 'hold' },
    lookRight: { primary: 'KeyE', secondary: 'Numpad6', mode: 'hold' },
    wipers: { primary: 'KeyJ', secondary: 'BracketLeft', mode: 'press' },
    headlights: { primary: 'KeyL', secondary: 'KeyH', mode: 'press' },
    horn: { primary: 'KeyK', secondary: 'Numpad0', mode: 'hold' },
    awd: { primary: 'Digit4', secondary: 'KeyU', mode: 'press' },
    diffLock: { primary: 'Digit5', secondary: 'KeyI', mode: 'press' },
    retarder: { primary: 'KeyN', secondary: 'Minus', mode: 'press' },
    cruise: { primary: 'KeyG', secondary: 'Equal', mode: 'press' },
    implementToggle: { primary: 'KeyB', secondary: 'Enter', mode: 'press' },
    implementLift: { primary: 'KeyV', secondary: 'NumpadEnter', mode: 'press' },
    loaderUp: { primary: 'KeyR', secondary: 'PageUp', mode: 'hold' },
    loaderDown: { primary: 'KeyF', secondary: 'PageDown', mode: 'hold' },
    interact: { primary: 'KeyF', secondary: 'KeyO', mode: 'press' },
    recover: { primary: 'Backspace', secondary: 'Delete', mode: 'press' },
  },
};

export function applyInputCurve(rawValue: number, curve: InputCurveType, deadzone: number): number {
  const sign = Math.sign(rawValue);
  const abs = Math.abs(rawValue);
  if (abs <= deadzone) return 0;
  const normalized = Math.min(1, (abs - deadzone) / Math.max(0.01, 1 - deadzone));
  const curved = curve === 'exponential' ? Math.pow(normalized, 1.85) : normalized;
  return sign * curved;
}

export class InputManager {
  private settings: InputSettings = JSON.parse(JSON.stringify(DEFAULT_INPUT_SETTINGS));
  private keysDown = new Set<string>();
  private justPressedActions = new Set<ActionName>();
  private lastTapTime = new Map<string, number>();
  private smoothSteer = 0;

  // Touch / Mobile / Gyro state
  public mobileThrottle = 0;
  public mobileBrake = 0;
  public mobileSteer = 0;
  public mobileLoaderAxis = 0;
  private gyroSteer = 0;
  private isListening = false;

  public getSettings(): InputSettings {
    return this.settings;
  }

  public updateSettings(next: Partial<InputSettings>): void {
    this.settings = { ...this.settings, ...next };
  }

  public rebindAction(action: ActionName, slot: 'primary' | 'secondary', code: string, mode?: BindType): void {
    const existing = this.settings.bindings[action] ?? { primary: '', secondary: '', mode: 'press' };
    this.settings.bindings[action] = {
      ...existing,
      [slot]: code,
      mode: mode ?? existing.mode,
    };
  }

  public attach(): void {
    if (this.isListening || typeof window === 'undefined') return;
    this.isListening = true;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
  }

  public detach(): void {
    if (!this.isListening || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    this.isListening = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
    const isFresh = !this.keysDown.has(e.code);
    this.keysDown.add(e.code);

    if (isFresh) {
      const now = performance.now();
      const prev = this.lastTapTime.get(e.code) ?? 0;
      const isDouble = now - prev < 320;
      this.lastTapTime.set(e.code, now);

      for (const [action, bind] of Object.entries(this.settings.bindings)) {
        if (bind.primary === e.code || bind.secondary === e.code) {
          if (bind.mode === 'double') {
            if (isDouble) this.justPressedActions.add(action as ActionName);
          } else {
            this.justPressedActions.add(action as ActionName);
          }
        }
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (this.settings.mobileMode !== 'gyro' || e.gamma === null) return;
    // Gamma tilt -45..45 deg mapped to -1..1
    this.gyroSteer = Math.max(-1, Math.min(1, e.gamma / 35));
  };

  public isActionHeld(action: ActionName): boolean {
    const bind = this.settings.bindings[action];
    if (!bind) return false;
    return this.keysDown.has(bind.primary) || (bind.secondary !== '' && this.keysDown.has(bind.secondary));
  }

  public consumeActionPress(action: ActionName): boolean {
    if (this.justPressedActions.has(action)) {
      this.justPressedActions.delete(action);
      return true;
    }
    return false;
  }

  public triggerActionPress(action: ActionName): void {
    this.justPressedActions.add(action);
  }

  public sampleVehicleAxes(dt: number): {
    throttle: number;
    brake: number;
    steer: number;
    clutch: number;
    handbrake: boolean;
    lookLeft: boolean;
    lookRight: boolean;
    shiftUp: boolean;
    shiftDown: boolean;
  } {
    let rawThrottle = this.isActionHeld('throttle') ? 1 : this.mobileThrottle;
    let rawBrake = this.isActionHeld('brake') ? 1 : this.mobileBrake;
    let rawSteer = (this.isActionHeld('steerLeft') ? 1 : 0) - (this.isActionHeld('steerRight') ? 1 : 0);

    if (Math.abs(this.mobileSteer) > 0.01) {
      rawSteer = -this.mobileSteer;
    } else if (this.settings.mobileMode === 'gyro' && Math.abs(this.gyroSteer) > 0.02) {
      rawSteer = -this.gyroSteer;
    }

    let clutch = this.isActionHeld('clutch') ? 1 : 0;
    let handbrake = this.isActionHeld('handbrake');
    let shiftUp = this.consumeActionPress('shiftUp');
    let shiftDown = this.consumeActionPress('shiftDown');

    // Poll Gamepad / Steering Wheel if connected
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad) {
        if (Math.abs(pad.axes[0] ?? 0) > this.settings.deadzone) {
          rawSteer = -(pad.axes[0] ?? 0);
        }
        const rt = pad.buttons[7]?.value ?? 0;
        const lt = pad.buttons[6]?.value ?? 0;
        if (rt > 0.05) rawThrottle = Math.max(rawThrottle, rt);
        if (lt > 0.05) rawBrake = Math.max(rawBrake, lt);
        if (pad.buttons[0]?.pressed) handbrake = true;
        if (pad.buttons[5]?.pressed) shiftUp = true;
        if (pad.buttons[4]?.pressed) shiftDown = true;
        if ((pad.axes[2] ?? 0) > 0.3) clutch = Math.max(clutch, pad.axes[2]);
      }
    }

    const curvedSteer =
      applyInputCurve(rawSteer, this.settings.curve, this.settings.deadzone) *
      this.settings.steeringSensitivity;

    const targetSteer = Math.max(-1, Math.min(1, curvedSteer));
    const rate = targetSteer === 0 ? this.settings.centeringSpeed : 6.5;
    this.smoothSteer += (targetSteer - this.smoothSteer) * Math.min(1, dt * rate);

    return {
      throttle: Math.max(0, Math.min(1, applyInputCurve(rawThrottle, this.settings.curve, 0.02))),
      brake: Math.max(0, Math.min(1, applyInputCurve(rawBrake, this.settings.curve, 0.02))),
      steer: this.smoothSteer,
      clutch,
      handbrake,
      lookLeft: this.isActionHeld('lookLeft'),
      lookRight: this.isActionHeld('lookRight'),
      shiftUp,
      shiftDown,
    };
  }

  public pulseHaptic(intensity = 0.4, durationMs = 80): void {
    if (this.settings.ffbStrength <= 0.01) return;
    if (typeof navigator === 'undefined') return;
    if (typeof navigator.getGamepads === 'function') {
      const pad = navigator.getGamepads()?.[0] as (Gamepad & { vibrationActuator?: { playEffect: (t: string, p: Record<string, number>) => void } }) | undefined;
      pad?.vibrationActuator?.playEffect?.('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        weakMagnitude: intensity * this.settings.ffbStrength,
        strongMagnitude: intensity * this.settings.ffbStrength,
      });
    }
  }
}
