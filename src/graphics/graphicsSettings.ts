import { GraphicsPreset, GraphicsSettings } from '../types';

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsSettings> = {
  low: {
    preset: 'low',
    textureQuality: 'low',
    shadowQuality: 'low',
    giQuality: 'baked',
    drawDistance: 150,
    foliageDensity: 0.25,
    reflections: 'cubemap',
    volumetrics: 'simple',
    particlesScale: 0.25,
    antiAliasing: 'fxaa',
    postProcessing: 'minimal',
    upscaling: 'fsr3',
    upscalingQuality: 'performance',
    fpsCap: 60,
    vsync: false,
    renderScale: 0.75,
    mirrorQuality: 'off',
    terrainDeformation: 'static',
    motionBlur: 'off',
    fov: 75,
    cameraShake: 0.35,
  },
  medium: {
    preset: 'medium',
    textureQuality: 'medium',
    shadowQuality: 'medium',
    giQuality: 'ssgi',
    drawDistance: 350,
    foliageDensity: 0.5,
    reflections: 'planar',
    volumetrics: '2d',
    particlesScale: 0.5,
    antiAliasing: 'taa',
    postProcessing: 'medium',
    upscaling: 'fsr3',
    upscalingQuality: 'balanced',
    fpsCap: 60,
    vsync: true,
    renderScale: 0.9,
    mirrorQuality: 'low',
    terrainDeformation: 'medium',
    motionBlur: 'off',
    fov: 78,
    cameraShake: 0.5,
  },
  high: {
    preset: 'high',
    textureQuality: 'high',
    shadowQuality: 'high',
    giQuality: 'realtime',
    drawDistance: 750,
    foliageDensity: 0.85,
    reflections: 'ssr_high',
    volumetrics: '3d',
    particlesScale: 1.0,
    antiAliasing: 'smaa',
    postProcessing: 'high',
    upscaling: 'off',
    upscalingQuality: 'quality',
    fpsCap: 60,
    vsync: true,
    renderScale: 1.0,
    mirrorQuality: 'medium',
    terrainDeformation: 'medium',
    motionBlur: 'low',
    fov: 80,
    cameraShake: 0.6,
  },
  ultra: {
    preset: 'ultra',
    textureQuality: 'ultra',
    shadowQuality: 'ultra',
    giQuality: 'ultra',
    drawDistance: 1500,
    foliageDensity: 1.0,
    reflections: 'raytraced',
    volumetrics: 'ultra',
    particlesScale: 1.35,
    antiAliasing: 'tsr',
    postProcessing: 'ultra',
    upscaling: 'dlss',
    upscalingQuality: 'quality',
    fpsCap: 120,
    vsync: false,
    renderScale: 1.15,
    mirrorQuality: 'high',
    terrainDeformation: 'high',
    motionBlur: 'high',
    fov: 82,
    cameraShake: 0.7,
  },
};

export function createGraphicsSettings(preset: GraphicsPreset = 'high'): GraphicsSettings {
  return { ...GRAPHICS_PRESETS[preset] };
}

export function getEffectivePixelRatio(settings: GraphicsSettings): number {
  const upscalingScale =
    settings.upscaling === 'off'
      ? 1.0
      : settings.upscalingQuality === 'quality'
      ? 0.85
      : settings.upscalingQuality === 'balanced'
      ? 0.72
      : 0.58;
  const baseDpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  return Math.max(0.5, Math.min(2.0, baseDpr * settings.renderScale * upscalingScale));
}

export function getShadowMapResolution(settings: GraphicsSettings): number {
  switch (settings.shadowQuality) {
    case 'low':
      return 512;
    case 'medium':
      return 1024;
    case 'high':
      return 2048;
    case 'ultra':
      return 4096;
  }
}
