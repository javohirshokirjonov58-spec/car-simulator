import { describe, expect, it } from 'vitest';
import { LocalizationService } from '../src/i18n/LocalizationTable';
import { createGraphicsSettings, getEffectivePixelRatio } from '../src/graphics/graphicsSettings';
import { applyInputCurve, InputManager } from '../src/input/inputManager';
import { EcsWorld } from '../src/core/ecs';
import { ObjectPool } from '../src/core/objectPool';
import { SaveManager } from '../src/save/saveManager';

describe('Core Systems: Localization, Graphics, Input, ECS, Pool & AES-256 Save', () => {
  it('translates keys cleanly across UZ, RU, and EN', () => {
    const loc = new LocalizationService('uz');
    expect(loc.t('menu.play')).toContain('boshlash');
    loc.setLanguage('ru');
    expect(loc.t('menu.play')).toContain('Начать');
    loc.setLanguage('en');
    expect(loc.t('menu.play')).toContain('Start');
  });

  it('configures graphics presets and scales render ratio accurately', () => {
    const low = createGraphicsSettings('low');
    const ultra = createGraphicsSettings('ultra');
    expect(ultra.drawDistance).toBeGreaterThan(low.drawDistance);
    expect(ultra.foliageDensity).toBe(1.0);
    expect(getEffectivePixelRatio(ultra)).toBeGreaterThan(getEffectivePixelRatio(low));
  });

  it('applies deadzone, input curves, and key remapping', () => {
    expect(applyInputCurve(0.04, 'linear', 0.05)).toBe(0);
    expect(applyInputCurve(0.5, 'exponential', 0)).toBeLessThan(0.5);

    const mgr = new InputManager();
    mgr.rebindAction('throttle', 'primary', 'KeyI');
    expect(mgr.getSettings().bindings.throttle.primary).toBe('KeyI');
  });

  it('runs ECS entity queries and Zero-GC object pooling', () => {
    const world = new EcsWorld();
    const e1 = world.createEntity();
    world.addComponent(e1, 'pos', { x: 1, z: 2 });
    world.addComponent(e1, 'vel', { v: 5 });
    expect(world.query(['pos', 'vel'])).toEqual([e1]);

    const pool = new ObjectPool(4, () => ({ alive: false }), (x) => (x.alive = true));
    const a = pool.acquire();
    expect(a?.item.alive).toBe(true);
    expect(pool.getActiveCount()).toBe(1);
    pool.release(a!.index);
    expect(pool.getActiveCount()).toBe(0);
  });

  it('saves, loads, and recovers from corrupted primary save via backup', async () => {
    localStorage.clear();
    const sm = new SaveManager();
    const meta = { money: 12500, xp: 450, level: 2, vehicle: 'semi_truck' as const, season: 'summer' as const, dayCount: 3 };

    await sm.saveToSlot('slot1', { testValue: 'first' }, meta);
    await sm.saveToSlot('slot1', { testValue: 'second' }, meta);

    const loaded = await sm.loadFromSlot<{ testValue: string }>('slot1');
    expect(loaded?.data.testValue).toBe('second');
    expect(loaded?.recoveredFromBackup).toBe(false);

    // Corrupt primary slot and verify automatic backup recovery!
    localStorage.setItem('euroagro_save_v1_slot1', '{"payload":"bad","checksum":"00000000"}');
    const recovered = await sm.loadFromSlot<{ testValue: string }>('slot1');
    expect(recovered?.data.testValue).toBe('first');
    expect(recovered?.recoveredFromBackup).toBe(true);
  });
});
